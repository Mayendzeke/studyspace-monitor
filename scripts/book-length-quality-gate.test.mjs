import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const initialGate = readFileSync("supabase/migrations/20261214140000_reading_room_answer_marking_and_3000_word_release_gate.sql", "utf8");
const regexFix = readFileSync("supabase/migrations/20261214141000_reading_room_word_count_regex_fix.sql", "utf8");
const triggerMigration = readFileSync("supabase/migrations/20261210181637_studyspace_book_length_quality_gate.sql", "utf8");

test("manuscripts need at least ten chapters and 30,000 words before review", () => {
  assert.match(initialGate, /v_chapters < 10/);
  assert.match(initialGate, /v_total_words < 30000/);
  assert.match(initialGate, /30,000 words/);
});

test("every chapter independently needs at least 3,000 words", () => {
  assert.match(initialGate, /v_short_chapters > 0/);
  assert.match(initialGate, /< 3000/);
  assert.match(initialGate, /Every chapter must contain at least 3,000 words/);
});

test("the final database word counter uses whitespace classes and retains the publication trigger", () => {
  assert.match(regexFix, /\[\[:space:\]\]\+/);
  assert.match(triggerMigration, /before insert or update of status/i);
  assert.ok(triggerMigration.includes("private.guard_studyspace_book_length"));
  assert.match(triggerMigration, /studyspace_books_z_length_guard/);
});

test("Monitor generation, expansion and review controls use the same 3,000-word minimum", () => {
  const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
  const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
  assert.match(manager, /30,000 words/);
  assert.match(manager, /at least 3,000 words in every chapter/);
  assert.match(edge, /Every chapter must contain 3,000–5,000 words/);
  assert.match(edge, /wordCount < 3000 \|\| wordCount > 5000/);
});
