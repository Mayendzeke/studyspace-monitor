import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const provider = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");
const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261219100916_studyspace_resumable_book_chapter_generation.sql", "utf8");

test("Gemini chapter sections have bounded per-request time without changing the global Free-plan ceiling", () => {
  assert.ok(provider.includes("GEMINI_REQUEST_BUDGET_MS = 115_000"));
  assert.ok(provider.includes("requestBudgetMs?: number"));
  assert.ok(provider.includes("Math.min(GEMINI_REQUEST_BUDGET_MS, Math.floor(options.requestBudgetMs"));
  assert.ok(edge.includes("maxTokens: 16_384, requestBudgetMs: 55_000"));
  assert.ok(edge.includes("lowThinking: true"));
});

test("chapter generation checkpoints are isolated from public and learner-accessible schemas", () => {
  assert.ok(migration.includes("create table if not exists private.studyspace_book_chapter_generation_sessions"));
  assert.ok(migration.includes("requested_by uuid not null references auth.users"));
  assert.ok(migration.includes("status in ('in_progress', 'prepared', 'saved', 'abandoned')"));
  assert.ok(migration.includes("alter table private.studyspace_book_chapter_generation_sessions enable row level security"));
  assert.ok(migration.includes("revoke all on table private.studyspace_book_chapter_generation_sessions from public, anon, authenticated"));
  assert.ok(migration.includes("grant all on table private.studyspace_book_chapter_generation_sessions to service_role"));
});

test("the server resumes only the requesting MFA administrator's own unfinished session", () => {
  assert.ok(edge.includes("sessionId?: unknown"));\n  assert.ok(edge.includes("auth.internal || !auth.userId"));
  assert.ok(edge.includes('eq("requested_by", auth.userId)'));
  assert.ok(edge.includes('session.status === "prepared" && session.prepared_output'));
  assert.ok(edge.includes("expires_at"));
  assert.ok(edge.includes('status: "abandoned"'));
});

test("no partial chapter segment is written into the published Reading Library tables", () => {
  const actionStart = edge.indexOf('body.action === "prepare_story_chapter_part"');
  const actionEnd = edge.indexOf('body.action === "complete_story_chapter_generation_session"', actionStart);
  const action = edge.slice(actionStart, actionEnd);
  assert.ok(action.includes("studyspace_book_chapter_generation_sessions"));
  assert.ok(!action.includes('.from("studyspace_book_chapters").insert'));
  assert.ok(!action.includes('status: "published"'));
  assert.ok(action.includes("completeWordCount >= 3000 && completeWordCount <= 5000"));
});


test("chapter checkpoints are queryable by the server-side Supabase client but never by browser roles", () => {
  const edge = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
  const migration = readFileSync("supabase/migrations/20261219123000_studyspace_chapter_generation_checkpoint_public_rest.sql", "utf8");
  assert.ok(edge.includes('admin.from("studyspace_book_chapter_generation_sessions")'));
  assert.ok(migration.includes("alter table private.studyspace_book_chapter_generation_sessions set schema public"));
  assert.ok(migration.includes("alter table public.studyspace_book_chapter_generation_sessions enable row level security"));
  assert.ok(migration.includes("revoke all on table public.studyspace_book_chapter_generation_sessions from public, anon, authenticated"));
  assert.ok(migration.includes("grant all on table public.studyspace_book_chapter_generation_sessions to service_role"));
});
