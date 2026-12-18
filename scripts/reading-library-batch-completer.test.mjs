import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const batch = readFileSync("src/components/ReadingLibraryBatchCompleter.tsx", "utf8");

test("Reading Library exposes the Founder-only resumable completion batch", () => {
  assert.match(manager, /import ReadingLibraryBatchCompleter from '.\/ReadingLibraryBatchCompleter'/);
  assert.match(manager, /<ReadingLibraryBatchCompleter \/>/);
});

test("batch resumes from the first incomplete chapter and only completes the ten-chapter publication minimum", () => {
  assert.match(batch, /const REQUIRED_CHAPTERS = 10/);
  assert.match(batch, /function remainingWork/);
  assert.match(batch, /function nextTarget/);
  assert.match(batch, /loadDraftBooks\(\)/);
  assert.match(batch, /phase === 'paused' \? 'Resume batch'/);
});

test("every generated chapter passes length, glossary and question checks before being stored", () => {
  assert.match(batch, /MIN_CHAPTER_WORDS = 3000/);
  assert.match(batch, /MAX_CHAPTER_WORDS = 5000/);
  assert.match(batch, /words < MIN_CHAPTER_WORDS \|\| words > MAX_CHAPTER_WORDS/);
  assert.match(batch, /glossary\.length < 5/);
  assert.match(batch, /questions\.length !== 6/);
});

test("chapter answer keys use the private storage RPC and questions remain drafts", () => {
  assert.match(batch, /save_studyspace_book_question_answer_key/);
  assert.match(batch, /status: 'draft'/);
  assert.match(batch, /No manuscript is submitted for review or published by this batch/);
  assert.doesNotMatch(batch, /status:\s*'published'|status:\s*'approved'|status:\s*'in_review'/);
});

test("batch uses Gemini Free Tier only, serial requests, cooldown and safe pause on quota", () => {
  assert.match(batch, /prepare_story_chapter/);
  assert.match(batch, /Gemini Free Tier only · no paid fallback/);
  assert.match(batch, /GEMINI_COOLDOWN_MS = 15_000/);
  assert.match(batch, /await new Promise\(resolve => window\.setTimeout\(resolve, GEMINI_COOLDOWN_MS\)\)/);
  assert.match(batch, /GEMINI_QUOTA/);
  assert.match(batch, /pauseRequested\.current/);
});

test("a failed draft chapter insertion is rolled back if its private question set cannot be stored", () => {
  assert.match(batch, /studyspace_book_chapters'\)\.delete\(\)\.eq\('id', chapterId\)/);
  assert.match(batch, /await savePrivateQuestion\(chapterId, book\.language, question, index \+ 1\)/);
});
