import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261210181637_studyspace_book_length_quality_gate.sql", "utf8");

test("manuscripts need at least ten chapters and 12,500 words before review", () => {
  assert.match(sql, /v_chapters < 10/);
  assert.match(sql, /v_total_words < 12500/);
  assert.match(sql, /12,500 words/);
});

test("every chapter independently needs at least 1,000 words", () => {
  assert.match(sql, /v_short_chapters > 0/);
  assert.match(sql, /< 1000/);
  assert.match(sql, /Every chapter must contain at least 1,000 words/);
});

test("the length guard is applied to manuscript status transitions", () => {
  assert.match(sql, /before insert or update of status/i);
  assert.match(sql, /private\.guard_studyspace_book_length/);
  assert.match(sql, /studyspace_books_z_length_guard/);
});

test("short published manuscripts are returned to draft, not deleted", () => {
  assert.match(sql, /set status = 'draft'/);
  assert.match(sql, /where status = 'published'/);
  assert.match(sql, /12,500-word standard/);
});


test("Monitor shows manuscript progress and blocks review before the full-book threshold", () => {
  const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
  assert.match(manager, /20 chapters/);
  assert.match(manager, /15 chapters/);
  assert.match(manager, /13 chapters/);
  assert.match(manager, /12,500 words/);
  assert.match(manager, /at least 1,000 words in every chapter/);
  assert.match(manager, /Opening chapter 1 of/);
});
