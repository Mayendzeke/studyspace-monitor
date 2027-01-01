import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");

test("AI chapter generation selects existing chapters under 3,000 words for expansion before appending", () => {
  assert.match(edge, /firstShortChapter = existing\.find/);
  assert.match(edge, /countWords\(row\.body\) < 3000/);
  assert.match(edge, /existingTarget && countWords\(existingTarget\.body\) < 3000/);
  assert.match(edge, /if \(existingTarget && !isRevision\)/);
  assert.match(edge, /if \(!existingTarget && requestedChapterNumber !== nextAvailableChapterNumber\)/);
});

test("chapter expansion targets the 3,000–5,000 word standard and preserves story continuity", () => {
  assert.match(edge, /Target chapter length: approximately/);
  assert.match(edge, /Every chapter must contain 3,000–5,000 words/);
  assert.match(edge, /wordCount < 3000 \|\| wordCount > 5000/);
  assert.match(edge, /Preserve its core characters, events, conflict, resolution, setting and learning lesson/);
  assert.match(edge, /Existing short chapter to expand/);
  assert.match(edge, /Continuity in later chapters that must remain consistent/);
  assert.match(edge, /chapterNumber: requestedChapterNumber, isRevision/);
});

test("Monitor lets the administrator import and manually revise short chapters without AI completion", () => {
  const importer = readFileSync("src/components/ReadingLibraryManuscriptImporter.tsx", "utf8");
  assert.match(manager, /ReadingLibraryManuscriptImporter/);
  assert.match(manager, /Chapter manuscript<textarea/);
  assert.match(manager, /Save chapter/);
  assert.match(importer, /Publication check/);
  assert.doesNotMatch(manager, /shortChapterToExpand|Expand next short chapter|prepare_story_chapter/);
});
