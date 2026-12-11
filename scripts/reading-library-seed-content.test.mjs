import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/migrations/20261208140035_studyspace_first_original_literature_batch.sql", import.meta.url), "utf8");

test("the first original literature batch contains four age-banded English works", () => {
  for (const slug of ["the-river-remembers","the-lantern-ledger","tiko-and-the-rain-drum","nala-and-the-wind-map"]) {
    assert.ok(sql.includes("'" + slug + "'"), "Missing seeded work: " + slug);
  }
  assert.match(sql, /'English'/);
  assert.match(sql, /'Primary'/);
  assert.match(sql, /'Secondary High'/);
});

test("all manuscripts enter review only after the complete chapter set is inserted", () => {
  const chapterInsert = sql.indexOf("INSERT INTO public.studyspace_book_chapters");
  const reviewUpdate = sql.indexOf("SET status='in_review'");
  assert.ok(chapterInsert >= 0 && reviewUpdate > chapterInsert);
  assert.match(sql, /ON CONFLICT \(book_id,chapter_number\) DO NOTHING/);
  assert.match(sql, /status,version,\s*created_at,updated_at/);
});

test("question prompts are staged as drafts and keys are stored in the private schema before publication", () => {
  const questionInsert = sql.indexOf("INSERT INTO public.studyspace_book_chapter_questions");
  const keyInsert = sql.indexOf("INSERT INTO private.studyspace_book_question_answer_keys");
  const publishUpdate = sql.indexOf("UPDATE public.studyspace_book_chapter_questions");
  assert.ok(questionInsert >= 0 && keyInsert > questionInsert && publishUpdate > keyInsert);
  assert.match(sql, /'draft',now\(\),now\(\)/);
  assert.match(sql, /SET status='published'/);
  assert.match(sql, /ON CONFLICT \(question_id\) DO UPDATE/);
});

test("seeded content includes science, financial literacy, cooperation, vocabulary and comprehension", () => {
  for (const phrase of ["turbidity","erosion","revenue","profit","vibration","forecast","question_type","learning_outcomes"]) {
    assert.ok(sql.toLowerCase().includes(phrase), "Missing curriculum concept: " + phrase);
  }
});

test("question skill values match the supported reading assessment taxonomy", () => {
  assert.doesNotMatch(sql, /'theme'/);
  for (const skill of ["literal","inferential","vocabulary","critical_thinking"]) {
    assert.ok(sql.includes("'" + skill + "'"));
  }
});
