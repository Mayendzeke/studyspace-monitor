import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scored = readFileSync(
  new URL("../supabase/migrations/20261205120004_studyspace_scored_game_sessions.sql", import.meta.url),
  "utf8",
);
const governance = readFileSync(
  new URL("../supabase/migrations/20261205130000_studyspace_educator_review_and_answer_key_controls.sql", import.meta.url),
  "utf8",
);
const reviewPack = readFileSync(
  new URL("../docs/GAMIFICATION_EDUCATOR_REVIEW.md", import.meta.url),
  "utf8",
);

test("scored-game migration stores no answer key in the public question table or seed data", () => {
  assert.match(scored, /create table if not exists private\.studyspace_game_answer_keys/);
  assert.match(scored, /alter table private\.studyspace_game_answer_keys enable row level security/);
  assert.match(scored, /revoke all on table private\.studyspace_game_answer_keys from public, anon, authenticated/);
  assert.doesNotMatch(scored, /answer_key jsonb not null.*studyspace_game_questions/i);
  assert.doesNotMatch(scored, /insert into public\.studyspace_game_questions/i);
});

test("scoring and letter-guess RPCs read answer keys only from the private store", () => {
  assert.match(scored, /select k\.answer_key into v_answer_key\s+from private\.studyspace_game_answer_keys k/i);
  assert.doesNotMatch(scored, /select q\.answer_key\s+from public\.studyspace_game_questions/i);
  assert.match(scored, /revoke all on function public\.submit_studyspace_game\(uuid, jsonb, integer\) from public, anon/);
  assert.match(scored, /grant execute on function public\.submit_studyspace_game\(uuid, jsonb, integer\) to authenticated/);
});

test("student catalogue and session start require approved content and a private key", () => {
  assert.match(governance, /q\.approval_status = 'approved'/);
  assert.match(governance, /join private\.studyspace_game_answer_keys k on k\.question_id = q\.id/);
  assert.match(governance, /c\.game_mode = 'local_only'/);
});

test("educator review and publication require verified reviewer evidence and MFA admin", () => {
  assert.match(governance, /create table if not exists public\.studyspace_educator_reviewers/);
  assert.match(governance, /create table if not exists public\.studyspace_game_content_reviews/);
  assert.match(governance, /create table if not exists public\.studyspace_game_content_audit/);
  assert.match(governance, /recommendation = 'approve'/);
  assert.match(governance, /v_reviewer_status is distinct from 'verified'/);
  assert.match(governance, /auth\.jwt\(\) ->> 'aal'/);
  assert.match(governance, /private\.studyspace_game_answer_keys/);
});

test("compromised starter content is explicitly retired from educator-facing documents", () => {
  assert.match(reviewPack, /NO GAME QUESTION BANK IS APPROVED FOR RELEASE/);
  assert.match(reviewPack, /compromised/);
  assert.doesNotMatch(reviewPack, /Expected answer \\(reviewer-only\\):/i);
});
