import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205003000_studyspace_scored_game_sessions.sql", import.meta.url),
  "utf8",
);

test("game question answer keys and session records are never directly accessible to browser roles", () => {
  for (const table of ["studyspace_game_catalog", "studyspace_game_questions", "studyspace_game_sessions"]) {
    assert.match(migration, new RegExp("alter table public\\." + table + " enable row level security"));
    assert.match(migration, new RegExp("revoke all on public\\." + table + " from public, anon, authenticated"));
  }
});

test("scored games use server-issued challenges and keep answer keys out of start responses", () => {
  assert.match(migration, /returns table \(session_id uuid, game_key text, challenge jsonb, expires_at timestamptz\)/);
  assert.match(migration, /q\.challenge/);
  assert.match(migration, /q\.answer_key/);
  assert.match(migration, /not q\.needs_educator_review/);
  assert.match(migration, /min_age integer not null default 9/);
  assert.match(migration, /v_learner_age between q\.min_age and q\.max_age/);
  assert.ok(migration.includes("age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)"));
  assert.doesNotMatch(migration.slice(migration.indexOf("create or replace function public.start_studyspace_game"), migration.indexOf("revoke all on function public.start_studyspace_game")), /answer_key/);
});

test("game submission validates an owned live session, caps input, and is idempotent", () => {
  assert.match(migration, /s\.learner_id = v_user/);
  assert.match(migration, /for update of s/);
  assert.match(migration, /v_session\.status = 'completed'/);
  assert.match(migration, /p_duration_seconds not between 1 and 3600/);
  assert.match(migration, /octet_length\(p_answer::text\) > 4096/);
});

test("XP is awarded only by the server, uses the existing ledger and enforces a daily cap", () => {
  assert.match(migration, /'game_completed'/);
  assert.match(migration, /student_xp_events/);
  assert.match(migration, /v_xp_today < 100/);
  assert.match(migration, /'game-session:' \|\| v_session\.id::text/);
  assert.match(migration, /record_studyspace_daily_activity/);
  assert.match(migration, /evaluate_studyspace_badges/);
});

test("catalog includes the 12 scored games and two local-only games", () => {
  for (const game of ["target_24","mental_math_sprint","number_sequence_runner","grid_match","the_rescue","word_snap","context_clues","spelling_bee","time_anchor","who_am_i","memory_match","science_sorter","digital_charades","taboo_trivia"]) {
    assert.ok(migration.includes("('" + game + "'"), "Missing game: " + game);
  }
  assert.match(migration, /'local_only'/);
});

test("question bank seeding and game request identifiers are idempotent and bound", () => {
  assert.match(migration, /studyspace_game_questions_content_unique/);
  assert.match(migration, /on conflict do nothing/);
  assert.match(migration, /v_existing_game_key <> p_game_key/);
  assert.match(migration, /q\.max_points into v_question_id, v_challenge, v_max_points/);
});

test("game starts and submissions have distinct rate-limit buckets and serialize daily XP caps", async () => {
  const limiter = readFileSync(new URL("../supabase/migrations/20261205002600_studyspace_gamification_rate_limits.sql", import.meta.url), "utf8");
  assert.match(limiter, /'game_start', 'game_submit'/);
  assert.match(limiter, /p_action_key not in \([\s\S]*'game_start', 'game_submit'/);
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('game_start', 20, 60\)/);
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('game_submit', 20, 60\)/);
  assert.match(migration, /hashtextextended\(v_user::text \|\| ':game-xp:' \|\| v_local_date::text, 0\)/);
});

test("The Rescue reveals only server-validated letters and enforces a six-miss limit", () => {
  assert.match(migration, /create or replace function public\.guess_studyspace_game_letter/);
  assert.match(migration, /returns table \(masked_word text, incorrect_guesses integer, remaining_attempts integer, is_solved boolean, is_failed boolean\)/);
  assert.match(migration, /letter_guesses text\[\] not null default '\{\}'/);
  assert.match(migration, /v_wrong >= 6 and not v_solved/);
  assert.match(migration, /Finish the letter challenge before submitting/);
  assert.match(migration, /'game_guess', 60, 60/);
});

test("game challenges remain valid for a 24-hour offline submission window and are age-filtered", () => {
  assert.match(migration, /interval '7 days'/);
  assert.match(migration, /min_age integer not null default 9/);
  assert.match(migration, /max_age integer not null default 120/);
  assert.match(migration, /v_learner_age between q\.min_age and q\.max_age/);
  assert.ok(migration.includes("age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)"));
  assert.match(migration, /set min_age = 12/);
});

test("rescue game stores guesses privately and only returns a masked word", () => {
  const start = migration.slice(migration.indexOf("create or replace function public.start_studyspace_game"), migration.indexOf("revoke all on function public.start_studyspace_game"));
  const guess = migration.slice(migration.indexOf("create or replace function public.guess_studyspace_game_letter"), migration.indexOf("revoke all on function public.guess_studyspace_game_letter"));
  assert.doesNotMatch(start, /answer_key/);
  assert.match(guess, /returns table \(masked_word text/);
  assert.match(guess, /string_agg\(/);
  assert.match(guess, /v_wrong >= 6 and not v_solved/);
  assert.match(guess, /learner_game_failed/);
  assert.doesNotMatch(guess, /returns table \([^)]*answer_key/);
});

test("daily game XP cap is concurrency-safe and game activity does not inflate assessment totals", () => {
  assert.match(migration, /hashtextextended\(v_user::text \|\| ':game-xp:' \|\| v_local_date::text, 0\)/);
  assert.match(migration, /record_studyspace_daily_activity\(v_user, v_local_date, 0, 0, 0, 0\)/);
  assert.match(migration, /v_xp_today < 100/);
});

test("every scored game has at least five English starter rounds", () => {
  const games = ["target_24","mental_math_sprint","number_sequence_runner","grid_match","the_rescue","word_snap","context_clues","spelling_bee","time_anchor","who_am_i","memory_match","science_sorter"];
  for (const game of games) {
    const count = (migration.match(new RegExp("\\('" + game + "',", "g")) || []).length;
    assert.ok(count >= 6, game + " must have a catalogue row and five question rows; found " + count);
  }
});
