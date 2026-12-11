import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/migrations/20261208140412_repair_reading_question_answer_key_seed.sql", import.meta.url), "utf8");

test("question rows are inserted before private answer keys in a later SQL statement", () => {
  const promptInsert = sql.indexOf("INSERT INTO public.studyspace_book_chapter_questions");
  const answerInsert = sql.indexOf("INSERT INTO private.studyspace_book_question_answer_keys");
  const publish = sql.indexOf("UPDATE public.studyspace_book_chapter_questions");
  assert.ok(promptInsert >= 0 && answerInsert > promptInsert && publish > answerInsert);
  assert.doesNotMatch(sql, /WITH question_seed[\s\S]*new_questions AS/);
});

test("only questions belonging to the four seeded books are affected", () => {
  for (const slug of ["the-river-remembers","the-lantern-ledger","tiko-and-the-rain-drum","nala-and-the-wind-map"]) {
    assert.ok(sql.includes("'" + slug + "'"));
  }
  assert.match(sql, /b\.slug IN/);
});

test("private answer keys exist before learner-facing prompts are published", () => {
  assert.match(sql, /EXISTS \([\s\S]*?FROM private\.studyspace_book_question_answer_keys k[\s\S]*?WHERE k\.question_id=q\.id/);
  assert.match(sql, /SET status='published'/);
  assert.match(sql, /ON CONFLICT \(question_id\) DO UPDATE/);
});
