import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");

test("selecting a manuscript opens a blank next-chapter editor", () => {
  const start = manager.indexOf("function selectBook");
  const end = manager.indexOf("useEffect", start);
  const selectBook = manager.slice(start, end);
  assert.match(selectBook, /setChapterNumber\(sorted\.length/);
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
