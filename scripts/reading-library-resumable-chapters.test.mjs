import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const provider = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");
const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261219120000_studyspace_resumable_book_chapter_generation.sql", "utf8");

test("Gemini chapter sections have bounded per-request time without changing the global Free-plan ceiling", () => {
  assert.match(provider, /GEMINI_REQUEST_BUDGET_MS = 115_000/);
  assert.match(provider, /requestBudgetMs\?: number/);
  assert.match(provider, /Math\\.min\\(GEMINI_REQUEST_BUDGET_MS, Math\\.floor\\(options\\.requestBudgetMs/);
  assert.match(edge, /maxTokens: 16_384, requestBudgetMs: 55_000/);
  assert.match(edge, /lowThinking: true/);
});

test("chapter generation checkpoints are isolated from public and learner-accessible schemas", () => {
  assert.match(migration, /create table if not exists private\\.studyspace_book_chapter_generation_sessions/);
  assert.match(migration, /requested_by uuid not null references auth\\.users/);
  assert.match(migration, /status in \\('in_progress', 'prepared', 'saved', 'abandoned'\\)/);
  assert.match(migration, /alter table private\\.studyspace_book_chapter_generation_sessions enable row level security/i);\n  assert.match(migration, /revoke all on table private\\.studyspace_book_chapter_generation_sessions from public, anon, authenticated/i);
  assert.match(migration, /grant all on table private\\.studyspace_book_chapter_generation_sessions to service_role/i);
});

test("the server resumes only the requesting MFA administrator's own unfinished session", () => {
  assert.match(edge, /auth\\.internal \\|\\| !auth\\.userId/);
  assert.match(edge, /eq\\(\"requested_by\", auth\\.userId\\)/);
  assert.match(edge, /status === \"prepared\" && session\\.prepared_output/);
  assert.match(edge, /expires_at/);
  assert.match(edge, /status: \"abandoned\"/);
});

test("no partial chapter segment is written into the published Reading Library tables", () => {
  const actionStart = edge.indexOf('body.action === "prepare_story_chapter_part"');
  const actionEnd = edge.indexOf('body.action === "complete_story_chapter_generation_session"', actionStart);
  const action = edge.slice(actionStart, actionEnd);
  assert.match(action, /studyspace_book_chapter_generation_sessions/);
  assert.doesNotMatch(action, /from\\(\"studyspace_book_chapters\"\\)\\.insert/);
  assert.doesNotMatch(action, /status: \"published\"/);
  assert.match(action, /completeWordCount >= 3000 && completeWordCount <= 5000/);
});
