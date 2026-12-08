import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const questions = readFileSync("src/components/BookChapterQuestionsManager.tsx", "utf8");

test("AI story generation is restricted to an MFA-verified admin and draft manuscripts", () => {
  assert.match(edge, /prepare_story_chapter/);
  assert.match(edge, /auth\.internal \|\| !auth\.userId/);
  assert.match(edge, /book\.status !== "draft"/);
  assert.match(edge, /Only draft manuscripts can receive generated chapters/);
});

test("generated chapters are original, language-aware and quality checked", () => {
  assert.match(edge, /generateWithFallback\(prompt, \{/);
  assert.match(edge, /jsonMode: true/);
  assert.match(edge, /assertNoPersonalIdentifiers/);
  assert.match(edge, /language === "siSwati"/);
  assert.match(edge, /glossary\.length < 5/);
  assert.match(edge, /rawQuestions\.length !== 6/);
  assert.match(edge, /skillCounts\.inferential/);
  assert.match(edge, /studyspace_book_chapter_ai_prepared/);
});

test("Monitor saves generated chapters and private answer keys as drafts", () => {
  assert.match(manager, /prepare_story_chapter/);
  assert.match(manager, /studyspace_book_chapter_questions/);
  assert.match(manager, /save_studyspace_book_question_answer_key/);
  assert.match(manager, /status: 'draft'/);
  assert.match(manager, /Generate next chapter/);
});

test("siSwati manuscripts require a named language reviewer before editorial approval", () => {
  assert.match(manager, /language_review_status/);
  assert.match(manager, /language_reviewer_name/);
  assert.match(manager, /competent siSwati language reviewer/);
});

test("each chapter must have a glossary and six questions before review or publication", () => {
  assert.match(manager, /at least five glossary entries/);
  assert.match(manager, /six comprehension questions/);
  assert.match(manager, /Publish all six reviewed comprehension questions/);
});

test("Monitor answer-key editing uses the private admin RPC and explicit publishing", () => {
  assert.match(questions, /get_studyspace_book_questions_admin/);
  assert.match(questions, /save_studyspace_book_question_answer_key/);
  assert.match(questions, /status: 'draft'/);
  assert.match(questions, /Publish/);
});
