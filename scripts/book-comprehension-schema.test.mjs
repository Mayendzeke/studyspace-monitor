import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208130459_studyspace_book_comprehension_engine.sql", "utf8");

test("public comprehension prompts do not contain answer keys", () => {
  const publicTable = sql.split("create table public.studyspace_book_chapter_questions")[1].split("create index")[0];
  assert.doesNotMatch(publicTable, /answer_key/i);
  assert.match(sql, /create table private\.studyspace_book_question_answer_keys/);
  assert.match(sql, /revoke all on private\.studyspace_book_question_answer_keys from public, anon, authenticated/);
});

test("questions are age-, level-, publication- and subscription-gated", () => {
  assert.match(sql, /public\.is_active_studyspace_learner\(\)/);
  assert.match(sql, /b\.status = 'published'/);
  assert.match(sql, /p\.education_level = any\(b\.audience_levels\)/);
  assert.match(sql, /between b\.age_min and b\.age_max/);
});

test("only MFA-verified admins can save answer keys and only learners can submit answers", () => {
  assert.match(sql, /public\.is_studyspace_admin\(\)/);
  assert.match(sql, /An MFA-verified Study Space administrator is required/);
  assert.match(sql, /public\.is_active_studyspace_learner\(\)/);
  assert.match(sql, /submit_studyspace_book_answer/);
});

test("attempts are learner-owned and comprehension awards no XP", () => {
  assert.match(sql, /learner_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /no XP is awarded/);
});

test("comprehension submissions use an allowlisted rate-limit action and admins can audit attempts", () => {
  assert.match(sql, /'book_question_submit'/);
  assert.match(sql, /studyspace_book_attempts_admin_read/);
});

test("a question cannot be published without its private answer key", () => {
  assert.match(sql, /require_book_question_answer_key_before_publish/);
  assert.match(sql, /before insert or update of status/);
});
