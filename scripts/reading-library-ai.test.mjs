import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const questions = readFileSync("src/components/BookChapterQuestionsManager.tsx", "utf8");
const chapterAction = edge.slice(edge.indexOf('body.action === "prepare_story_chapter"'), edge.indexOf('body.action === "healthcheck"'));

test("chapter generation is restricted to authenticated administrators and draft manuscripts", () => {
  assert.match(edge, /prepare_story_chapter/);
  assert.match(edge, /auth\.internal \|\| !auth\.userId/);
  assert.match(edge, /book\.status !== "draft"/);
});

test("both full-manuscript and next-chapter generation use Gemini Free Tier only", () => {
  assert.match(edge, /generateWithGeminiOnly\(/);
  assert.match(edge, /providerStatus\.gemini\.configured/);
  assert.match(edge, /rawQuestions\.length !== 6/);
  assert.match(chapterAction, /generateWithGeminiOnly\(prompt, \{/);
  assert.doesNotMatch(chapterAction, /generateWithFallback/);
  assert.match(chapterAction, /rawQuestions\.length !== 6/);
});

test("Monitor imports completed manuscripts instead of generating books with AI", () => {
  assert.match(manager, /ReadingLibraryManuscriptImporter/);
  assert.doesNotMatch(manager, /generate_story_draft|Generate draft with Gemini|prepare_story_chapter|Generate next chapter/);
  assert.doesNotMatch(manager, /ReadingLibraryBatchCompleter|ReadingRoomBulkImporter/);
  assert.match(manager, /BookChapterQuestionsManager/);
  assert.match(questions, /get_studyspace_book_questions_admin/);
  assert.match(questions, /save_studyspace_book_question_answer_key/);
});

test("siSwati language review and publication controls remain active", () => {
  assert.match(manager, /language_review_status/);
  assert.match(manager, /language_reviewer_name/);
  assert.match(manager, /Record language review approval/);
  const gate = readFileSync("supabase/migrations/20261210171546_studyspace_book_publication_comprehension_gate.sql", "utf8");
  assert.match(gate, /<> 6/);
  assert.match(gate, /private\.studyspace_book_question_answer_keys/);
});


test("new manuscripts are drafted one substantial chapter at a time for free-tier token limits", () => {
  const draftAction = edge.slice(edge.indexOf('body.action === "generate_story_draft"'), edge.indexOf('body.action === "prepare_story_chapter"'));
  assert.match(draftAction, /const chapterCount = 1/);
  assert.match(draftAction, /plannedChapterCount = collectionType === "long_novel" \? 20 : collectionType === "short_novel" \? 15 : 13/);
  assert.match(draftAction, /targetChapterWords = collectionType === "long_novel" \? 4000 : 3500/);
  assert.ok(draftAction.includes("initialChapterWords < 3000 || initialChapterWords > 5000"));
  assert.match(draftAction, /chapterCount, plannedChapterCount/);
});

test("each sequential chapter targets substantial length and matches the publication gate", () => {
  assert.match(chapterAction, /targetWords = readingLength === "long" \? 4000 : 3500/);
  assert.match(chapterAction, /plannedChapters = readingLength === "long" \? 20 : readingLength === "medium" \? 15 : 13/);
  assert.ok(chapterAction.includes("wordCount < 3000 || wordCount > 5000"));
  assert.match(chapterAction, /maxTokens: 65_536, jsonMode: true, lowThinking: true/);
});
