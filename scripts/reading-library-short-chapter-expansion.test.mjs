import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");

test("AI chapter generation selects existing short chapters for expansion before appending", () => {
  assert.match(edge, /firstShortChapter = existing\.find/);
  assert.match(edge, /countWords\(row\.body\) < 1000/);
  assert.match(edge, /existingTarget && countWords\(existingTarget\.body\) < 1000/);
  assert.match(edge, /if \(existingTarget && !isRevision\)/);
  assert.match(edge, /if \(!existingTarget && requestedChapterNumber !== nextAvailableChapterNumber\)/);
});

test("chapter expansion preserves story continuity and returns a revision flag", () => {
  assert.match(edge, /Preserve its core characters, events, conflict, resolution, setting and learning lesson/);
  assert.match(edge, /Existing short chapter to expand/);
  assert.match(edge, /Continuity in later chapters that must remain consistent/);
  assert.match(edge, /chapterNumber: requestedChapterNumber, isRevision/);
  assert.match(edge, /is_revision: isRevision/);
});

test("Monitor updates the existing short chapter without deleting its private comprehension questions", () => {
  assert.match(manager, /shortChapterToExpand = chapters\.find/);
  assert.match(manager, /chapterNumber: shortChapterToExpand\.chapter_number/);
  assert.match(manager, /if \(data\.isRevision && shortChapterToExpand\?\.id\)/);
  assert.match(manager, /\.update\(\{/);
  assert.match(manager, /existing six comprehension questions remain attached/);
  assert.match(manager, /Expand next short chapter/);
});
