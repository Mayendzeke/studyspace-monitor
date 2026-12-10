import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const ageMigration = readFileSync("supabase/migrations/20261208150000_studyspace_reading_age_range_default.sql", "utf8");

test("selecting a manuscript opens a blank next-chapter editor", () => {
  const start = manager.indexOf("function selectBook");
  const end = manager.indexOf("useEffect", start);
  const selectBook = manager.slice(start, end);
  assert.match(selectBook, /const nextChapter = sorted\.length \? Math\.max\(\.\.\.sorted\.map\(chapter => chapter\.chapter_number\)\) \+ 1 : 1/);
  assert.match(selectBook, /setChapterNumber\(nextChapter\)/);
  assert.match(selectBook, /setChapterTitle\(''\)/);
  assert.match(selectBook, /setChapterBody\(''\)/);
});

test("the chapter panel exposes a dedicated new-chapter action", () => {
  assert.match(manager, /function startNewChapter\(\)/);
  assert.match(manager, /onClick=\{startNewChapter\}/);
});

test("the default reading age range supports learners aged nine and above, including adult learners", () => {
  assert.match(manager, /age_max:\s*120/);
});

test("the database default reading age range includes adult learners", () => {
  assert.match(ageMigration, /alter column age_max set default 120/i);
});

test("the review queue exposes pending manuscripts and one-step approval", () => {
  assert.match(manager, /Needs review/);
  assert.match(manager, /books\.filter\(book => book\.status === 'in_review'\)/);
  assert.match(manager, /changeStatus\('approved', book\.id\)/);
  assert.match(manager, /Review details/);
});

test("quick approval keeps the independent siSwati language-review gate", () => {
  assert.match(manager, /const languageReady = book\.language !== 'siSwati' \|\| book\.language_review_status === 'approved'/);
  assert.match(manager, /status === 'approved' \|\| status === 'published'.*targetBook\.language === 'siSwati'/);
});
