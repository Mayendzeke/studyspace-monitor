import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scored = readFileSync(
  new URL("../supabase/migrations/20261205220941_20261205120004_studyspace_scored_game_sessions.sql", import.meta.url),
  "utf8",
);
const governance = readFileSync(
  new URL("../supabase/migrations/20261205220948_20261205130000_studyspace_educator_review_and_answer_key_controls.sql", import.meta.url),
  "utf8",
);
const reviewPack = readFileSync(
  new URL("../docs/GAMIFICATION_EDUCATOR_REVIEW.md", import.meta.url),
  "utf8",
);
const monitor = readFileSync(
  new URL("../src/components/GameContentGovernancePage.tsx", import.meta.url),
  "utf8",
);

test("scored-game migration stores no answer key in the public question table or seed data", () => {
  assert.match(scored, /create table if not exists private\.studyspace_game_answer_keys/);
  assert.match(scored, /alter table private\.studyspace_game_answer_keys enable row level security/);
  assert.match(scored, /revoke all on table private\.studyspace_game_answer_keys from public, anon, authenticated, service_role/);
  assert.doesNotMatch(scored, /answer_key jsonb not null.*studyspace_game_questions/i);
  assert.doesNotMatch(scored, /insert into public\.studyspace_game_questions/i);
});

test("scoring and letter-guess RPCs read answer keys only from the private store", () => {
  assert.match(scored, /select k\.answer_key into v_answer_key\s+from private\.studyspace_game_answer_keys k/i);
  assert.doesNotMatch(scored, /select q\.answer_key\s+from public\.studyspace_game_questions/i);
  assert.match(governance, /drop column if exists answer_key/);
  assert.match(governance, /challenge=jsonb_build_object\('retired_content_scrubbed',true\)/);
  assert.match(governance, /validate constraint studyspace_game_questions_no_answer_material_check/);
  assert.match(governance, /revoke all on table private\.studyspace_game_answer_keys from public, anon, authenticated, service_role/);
  assert.ok(governance.includes('revoke all on function public.submit_studyspace_game(uuid,jsonb,integer) from public, anon'));
  assert.ok(governance.includes('grant execute on function public.submit_studyspace_game(uuid,jsonb,integer) to authenticated'));
  assert.ok(governance.includes('revoke all on function public.guess_studyspace_game_letter(uuid,text) from public, anon'));
});

test("student catalogue and session start require approved content and a private key", () => {
  assert.match(governance, /q\.approval_status = 'approved'/);
  assert.match(governance, /join private\.studyspace_game_answer_keys k on k\.question_id = q\.id/);
  assert.match(governance, /studyspace_game_questions_no_answer_material_check/);
  assert.match(scored, /p_letter !~ '\^\[a-zA-Z\]\$'/);
  assert.match(scored, /v_word !~ '\^\[a-z\]\+\$'/);
  assert.match(governance, /c\.game_mode = 'local_only'/);
});

test("educator review and publication require verified reviewer evidence and MFA admin", () => {
  assert.match(governance, /create table if not exists public\.studyspace_educator_reviewers/);
  assert.match(governance, /create table if not exists public\.studyspace_game_content_reviews/);
  assert.match(governance, /create table if not exists public\.studyspace_game_content_audit/);
  assert.match(governance, /recommendation = 'approve'/);
  assert.match(governance, /v_reviewer_status is distinct from 'verified'/);
  assert.match(governance, /auth\.jwt\(\) ->> 'aal'/);
  assert.match(governance, /review_evidence_reference text not null/);
  assert.match(governance, /review_status='superseded'/);
});

test("compromised starter content is retired and educator documents contain no answer key", () => {
  assert.match(governance, /public-starter-bank-retired-v1/);
  assert.match(governance, /drop column if exists answer_key/);
  assert.match(reviewPack, /NO GAME QUESTION BANK IS APPROVED FOR RELEASE/);
  assert.match(reviewPack, /compromised/);
  assert.doesNotMatch(reviewPack, /Expected answer \(reviewer-only\):/i);
});

test("Monitor has a secure Founder workflow and cannot directly change publication state", () => {
  assert.match(governance, /grant insert \(game_key, challenge/);
  assert.match(governance, /grant update \(game_key, challenge/);
  assert.match(governance, /submit_studyspace_game_question_for_review/);
  assert.match(governance, /verify_studyspace_educator_reviewer/);
  assert.match(governance, /set_studyspace_game_question_review_outcome/);
  assert.match(governance, /retire_studyspace_game_question/);
  assert.doesNotMatch(governance, /grant select, insert, update, delete on public\.studyspace_game_questions/);
  assert.doesNotMatch(governance, /grant select, insert, update, delete on public\.studyspace_educator_reviewers/);
  assert.doesNotMatch(governance, /grant select, insert, update, delete on public\.studyspace_game_content_reviews/);
  assert.match(monitor, /Governance audit trail/);
  assert.doesNotMatch(monitor, /select\(['\"][^'\"]*answer_key/i);
  assert.doesNotMatch(monitor, /from\(['\"]studyspace_game_answer_keys['\"]\)/);
  assert.match(monitor, /review_evidence_reference:reviewEvidence\.trim\(\)/);
  assert.match(monitor, /submit_studyspace_game_question_for_review/);
  assert.doesNotMatch(monitor, /approval_status:nextStatus/);
});

test("private answer keys are frozen during review and erased on rejection or retirement", () => {
  assert.match(governance, /q\.id = p_question_id and q\.approval_status in \('draft','changes_requested'\)/);
  assert.match(governance, /if p_outcome='rejected' then delete from private\.studyspace_game_answer_keys/);
  assert.match(governance, /delete from private\.studyspace_game_answer_keys where question_id=p_question_id/);
});
