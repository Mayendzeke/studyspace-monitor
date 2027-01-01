import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const batch = readFileSync("src/components/ReadingLibraryBatchCompleter.tsx", "utf8");
const batchCss = readFileSync("src/components/reading-library-batch-completer.css", "utf8");
const provider = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");
const index = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const monitorStyles = readFileSync("src/styles.css", "utf8");

test("Reading Library no longer exposes AI chapter completion in the book workflow", () => {
  assert.match(manager, /ReadingLibraryManuscriptImporter/);
  assert.doesNotMatch(manager, /ReadingLibraryBatchCompleter|<ReadingLibraryBatchCompleter/);
  assert.doesNotMatch(manager, /generate_story_draft|prepare_story_chapter|Generate draft with Gemini|Generate next chapter/);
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


test("non-2xx Edge Function errors display the server JSON body and HTTP status", () => {
  assert.match(batch, /async function responseError/);
  assert.match(batch, /value\.context\.clone\(\)\.json\(\)/);
  assert.match(batch, /await responseError\(invokeError\)/);
  assert.match(batch, /statusFallback/);
});

test("temporary Gemini provider outages receive up to three bounded retries without quota retries or paid fallback", () => {
  assert.ok(provider.includes("const maxAttempts = 3"));
  assert.ok(provider.includes("[502, 503, 504]"));
  assert.ok(provider.includes("Math.pow(2, attempt)"));
  assert.ok(provider.includes("retrying with bounded backoff"));
  assert.ok(!provider.includes("[429"));
  const geminiOnlyStart = provider.indexOf("export async function generateWithGeminiOnly");
  const geminiOnly = provider.slice(geminiOnlyStart);
  assert.match(geminiOnly, /await callGemini\(prompt, config\)/);
  assert.doesNotMatch(geminiOnly, /generateWithFallback|callGemma/);
});

test("Reading Library batch surfaces use explicit light and dark theme tokens", () => {
  assert.match(monitorStyles, /--surface-soft:\s*#EAE5DF/);
  assert.match(monitorStyles, /--surface-soft:#142B4A/);
  assert.match(monitorStyles, /--surface:#0A1931/);
  assert.match(batchCss, /background:var\(--surface-soft\)/);
  assert.doesNotMatch(batchCss, /surface-soft,#f3f5f9|surface-soft,#e9edf4/);
});


test("long chapter generation uses a bounded 115-second Gemini budget within the Supabase Free wall-clock limit", () => {
  assert.match(provider, /GEMINI_REQUEST_BUDGET_MS = 115_000/);
  assert.match(provider, /const deadline = Date\.now\(\) \+ requestBudgetMs/);
  assert.match(provider, /const remainingMs = Math\.floor\(deadline - Date\.now\(\)\)/);
  assert.match(provider, /signal: AbortSignal\.timeout\(remainingMs\)/);
  assert.doesNotMatch(provider, /AbortSignal\.timeout\(60000\)/);
  assert.match(provider, /const requestBudgetMs = Math\.max\(10_000, Math\.min\(GEMINI_REQUEST_BUDGET_MS/);
  assert.match(provider, /Math\.round\(requestBudgetMs \/ 1000\)/);
  assert.match(provider, /requestBudgetMs: Math\.max\(10_000, Math\.min\(GEMINI_REQUEST_BUDGET_MS/);
  assert.match(provider, /nothing was saved; resume the batch/i);
});

test("Reading Library tells the Founder to keep the page open during longer chapter generation", () => {
  assert.match(batch, /Keep this page open/);
  assert.match(batch, /Keep this page open/);
  assert.match(batch, /private checkpoint/);
  assert.match(batch, /Gemini Free Tier/);
});


test("book chapter generation has sufficient response budget and diagnoses output truncation", () => {
  assert.match(provider, /Math\.min\(65_536/);
  assert.match(provider, /thinkingConfig: \{ thinkingLevel: "LOW" \}/);
  assert.match(index, /maxTokens: 65_536, jsonMode: true, lowThinking: true/);
  assert.match(provider, /finishReason === "MAX_TOKENS"/);
  assert.match(provider, /usageMetadata\?\.thoughtsTokenCount/);
  assert.match(provider, /Nothing was saved/);
});

test("Gemini output-token truncation is classified as invalid output rather than provider outage", () => {
  const start = index.indexOf("const recordProviderEvent");
  const end = index.indexOf("const { error } = await admin.from", start);
  const classifier = index.slice(start, end);
  assert.match(classifier, /MAX_TOKENS\|output\[- \]token limit\|reached its output-token limit/i);
  assert.match(classifier, /\? "invalid_output"/);
  assert.ok(classifier.indexOf("MAX_TOKENS") < classifier.indexOf('"provider_unavailable"'));
});


test("bulk Reading Library completion uses separate resumable Gemini sections and a private checkpoint", () => {
  assert.match(batch, /prepare_story_chapter_part/);
  assert.match(batch, /complete_story_chapter_generation_session/);
  assert.ok(batch.includes("action: 'prepare_story_chapter_part'") && batch.includes('sessionId }'));
  assert.match(batch, /completedParts/);
  assert.match(batch, /private sections/);
  assert.match(index, /maximumParts = 6/);
  assert.match(index, /maxTokens: 16_384, requestBudgetMs: 55_000/);
  assert.match(index, /studyspace_book_chapter_generation_sessions/);
  assert.match(index, /status: isReady \? "prepared" : "in_progress"/);
  assert.match(index, /status: "saved"/);
});

test("chapter sections remain private until the combined chapter meets the publication-quality floor", () => {
  assert.match(index, /completeWordCount >= 3000 && completeWordCount <= 5000/);
  assert.ok(index.includes("if (isReady && preparedOutput)"));
  assert.match(index, /glossary.length < 5/);
  assert.match(index, /rawQuestions.length !== 6/);
  assert.match(index, /prepared_output/);
  assert.match(index, /Private section .* saved/);
  assert.match(batch, /saveGeneratedChapter\(book, target, preparedChapter\)/);
  const migration = readFileSync("supabase/migrations/20261219100916_studyspace_resumable_book_chapter_generation.sql", "utf8");
  assert.match(migration, /private\.studyspace_book_chapter_generation_sessions/);
  assert.match(migration, /alter table .* enable row level security/i);
  assert.match(migration, /revoke all on table .* from public, anon, authenticated/i);
  assert.match(migration, /grant all on table .* to service_role/i);
});
