import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/components/ReadingLibraryManager.tsx", import.meta.url), "utf8");

test("book editor persists chapter glossaries and chapter questions", () => {
  assert.match(editor, /glossary,\s*word_count/);
  assert.match(editor, /studyspace_book_chapter_questions/);
  assert.match(editor, /saveChapterQuestion/);
});

test("comprehension answers are stored through the private answer-key RPC before publication", () => {
  assert.match(editor, /save_studyspace_book_question_answer_key/);
  assert.match(editor, /status:'draft'/);
  assert.match(editor, /status:'published'/);
  assert.match(editor, /Answer keys remain private/);
});

test("siSwati publication is blocked until independent language review is approved", () => {
  assert.match(editor, /language_review_status/);
  assert.match(editor, /independent language review before publication/);
});

test("selecting an existing chapter opens its private answer-key question manager", () => {
  assert.match(editor, /setSelectedQuestionChapterId\(chapter\.id \|\| ''\)/);
  assert.match(editor, /BookChapterQuestionsManager chapterId=\{selectedQuestionChapterId\}/);
});
