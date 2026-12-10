import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208210000_studyspace_book_publication_comprehension_gate.sql", "utf8");

test("book review and publication require chapter glossary and private question keys", () => {
  assert.match(sql, /v_incomplete_chapters/);
  assert.match(sql, /jsonb_array_length\(coalesce\(c\.glossary/);
  assert.match(sql, /private\.studyspace_book_question_answer_keys/);
  assert.match(sql, /six questions with private answer keys/);
});

test("book publication additionally requires six published questions per chapter", () => {
  assert.match(sql, /v_unpublished_chapters/);
  assert.match(sql, /q\.status = 'published'/);
  assert.match(sql, /Publish six reviewed comprehension questions in every chapter/);
});

test("siSwati language-editor approval remains mandatory", () => {
  assert.match(sql, /new\.language_review_status <> 'approved'/);
  assert.match(sql, /competent siSwati language reviewer/);
});
