import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205220941_20261205120004_studyspace_scored_game_sessions.sql", import.meta.url),
  "utf8",
);
const governance = readFileSync(
  new URL("../supabase/migrations/20261205220948_20261205130000_studyspace_educator_review_and_answer_key_controls.sql", import.meta.url),
  "utf8",
);

test("game question and session tables are protected from direct browser access", () => {
  for (const table of ["studyspace_game_catalog", "studyspace_game_questions", "studyspace_game_sessions"]) {
    assert.match(migration, new RegExp("alter table public\\." + table + " enable row level security"));
    assert.match(migration, new RegExp("revoke all on public\\." + table + " from public, anon, authenticated"));
  }
});

test("public question records contain prompts only and no starter answer bank", () => {
  const table = migration.match(/create table if not exists public\.studyspace_game_questions \(([\s\S]*?)\n\);/i)?.[1] || "";
  assert.ok(table, "Public question table definition must exist.");
  assert.doesNotMatch(table, /answer_key/i);
  assert.doesNotMatch(migration, /insert into public\.studyspace_game_questions/i);
  assert.match(migration, /create table if not exists private\.studyspace_game_answer_keys/);
  assert.match(migration, /revoke all on table private\.studyspace_game_answer_keys from public, anon, authenticated/);
});

test("scored games use server-issued challenges and keep answer keys out of start responses", () => {
  assert.match(migration, /returns table \(session_id uuid, game_key text, challenge jsonb, expires_at timestamptz\)/);
  assert.match(migration, /q\.challenge/);
  assert.match(migration, /private\.studyspace_game_answer_keys/);
  assert.match(migration, /not q\.needs_educator_review/);
  assert.match(migration, /v_learner_age between q\.min_age and q\.max_age/);
  assert.ok(migration.includes("age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)"));
  const start = migration.slice(migration.indexOf("create or replace function public.start_studyspace_game"), migration.indexOf("revoke all on function public.start_studyspace_game"));
  assert.ok(start.includes("join private.studyspace_game_answer_keys k"));
  assert.ok(start.includes("returns table (session_id uuid, game_key text, challenge jsonb, expires_at timestamptz)"));
});

test("game submission validates an owned live session, caps input, and is idempotent", () => {
  assert.match(migration, /s\.learner_id = v_user/);
  assert.match(migration, /for update/);
  assert.match(migration, /v_session\.status = 'completed'/);
  assert.match(migration, /p_duration_seconds not between 1 and 3600/);
  assert.match(migration, /octet_length\(p_answer::text\) > 4096/);
  assert.match(migration, /q\.is_active and q\.approval_status = 'approved'/);
});

test("XP remains server-authoritative in the existing ledger with a daily cap", () => {
  assert.match(migration, /'game_completed'/);
  assert.match(migration, /student_xp_events/);
  assert.match(migration, /v_xp_today < 100/);
  assert.match(migration, /'game-session:' \|\| v_session\.id::text/);
  assert.match(migration, /record_studyspace_daily_activity/);
  assert.match(migration, /evaluate_studyspace_badges/);
});

test("catalog retains all twelve scored and two local-only game definitions", () => {
  for (const game of ["target_24","mental_math_sprint","number_sequence_runner","grid_match","the_rescue","word_snap","context_clues","spelling_bee","time_anchor","who_am_i","memory_match","science_sorter","digital_charades","taboo_trivia"]) {
    assert.ok(migration.includes("('" + game + "'"), "Missing game: " + game);
  }
  assert.match(migration, /'local_only'/);
  assert.match(governance, /c\.game_mode = 'local_only'/);
});

test("question publication requires educator approval and a private answer key", () => {
  assert.match(governance, /submit_studyspace_game_question_for_review/);
  assert.match(governance, /review_evidence_reference text not null/);
  assert.ok(governance.includes("grant insert (game_key, challenge, max_points"));
  assert.match(governance, /approval_status = 'draft' and is_active = false and needs_educator_review = true/);
  assert.match(governance, /q\.approval_status = 'approved'/);
  assert.match(governance, /join private\.studyspace_game_answer_keys k on k\.question_id = q\.id/);
  assert.match(governance, /recommendation = 'approve'/);
  assert.match(governance, /v_reviewer_status is distinct from 'verified'/);
  assert.match(governance, /q\.min_age >= r\.minimum_age and q\.max_age <= r\.maximum_age/);
});

test("answer-key administration is MFA-gated and never returns key material", () => {
  const save = governance.slice(governance.indexOf("create or replace function public.save_studyspace_game_answer_key"), governance.indexOf("revoke all on function public.save_studyspace_game_answer_key"));
  assert.match(save, /auth\.jwt\(\) ->> 'aal'/);
  assert.match(save, /p\.role = 'admin' and p\.account_status = 'active'/);
  assert.match(save, /insert into private\.studyspace_game_answer_keys/);
  assert.match(save, /returns boolean/);
  assert.doesNotMatch(save, /returns jsonb|returns table/i);
});

test("The Rescue reveals only server-validated letters and enforces a six-miss limit", () => {
  assert.match(migration, /create or replace function public\.guess_studyspace_game_letter/);
  assert.match(migration, /returns table \(masked_word text/);
  assert.match(migration, /letter_guesses text\[\] not null default '\{\}'/);
  assert.match(migration, /v_wrong >= 6 and not v_solved/);
  assert.match(migration, /Finish the letter challenge before submitting/);
  assert.match(migration, /'game_guess', 60, 60/);
});

test("game challenges support a seven-day offline submission window and age filtering", () => {
  assert.match(migration, /interval '7 days'/);
  assert.match(migration, /min_age integer not null default 9/);
  assert.match(migration, /max_age integer not null default 120/);
  assert.match(migration, /v_learner_age between q\.min_age and q\.max_age/);
});

test("scored-game migration does not publish any starter question content", () => {
  assert.doesNotMatch(migration, /insert into public\.studyspace_game_questions/i);
  assert.match(governance, /approval_status text not null default 'draft'/);
  assert.match(governance, /approval_status = 'approved'/);
});

test("daily game XP cap is concurrency-safe and game activity does not inflate assessment totals", () => {
  assert.match(migration, /hashtextextended\(v_user::text \|\| ':game-xp:' \|\| v_local_date::text, 0\)/);
  assert.match(migration, /record_studyspace_daily_activity\(v_user, v_local_date, 0, 0, 0, 0\)/);
  assert.match(migration, /v_xp_today < 100/);
});
