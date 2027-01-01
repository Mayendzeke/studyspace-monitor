import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const importer = readFileSync(new URL("../src/components/ReadingRoomBulkImporter.tsx", import.meta.url), "utf8");
const manager = readFileSync(new URL("../src/components/ReadingLibraryManager.tsx", import.meta.url), "utf8");

test("bulk import validates the complete manuscript before database writes", () => {
  assert.match(importer, /validateManifest/);
  assert.match(importer, /at least 10 chapters/);
  assert.match(importer, /minimum is 3,000/);
  assert.match(importer, /generation target maximum is 5,000/);
  assert.match(importer, /minimum is 30,000/);
  assert.match(importer, /at least five complete glossary entries/);
  assert.match(importer, /exactly six questions are required/);
  assert.match(importer, /private answer_key/);
});

test("bulk import is idempotent for chapters and questions", () => {
  assert.match(importer, /onConflict: 'book_id,chapter_number'/);
  assert.match(importer, /onConflict: 'chapter_id,sort_order'/);
});

test("answer keys are saved through the protected RPC and question prompts are published only after key save", () => {
  const keySave = importer.indexOf("save_studyspace_book_question_answer_key");
  const publish = importer.indexOf(".update({ status: 'published'");
  assert.ok(keySave >= 0 && publish > keySave);
  assert.match(importer, /p_answer_key: question.answer_key/);
  assert.match(importer, /p_accepted_answers: question.accepted_answers/);
});

test("legacy Reading Room package format remains supported by the new import workflow", () => {
  const completedBookImporter = readFileSync(new URL("../src/components/ReadingLibraryManuscriptImporter.tsx", import.meta.url), "utf8");
  assert.match(completedBookImporter, /studyspace-reading-room-v1/);
  assert.match(completedBookImporter, /Only draft books can receive an imported manuscript/);
  assert.match(completedBookImporter, /The book remains a draft/);
  assert.match(manager, /ReadingLibraryManuscriptImporter/);
  assert.doesNotMatch(manager, /ReadingRoomBulkImporter/);
});

test("bulk importer does not embed a service-role credential", () => {
  assert.doesNotMatch(importer, /service_role|SUPABASE_SERVICE_ROLE_KEY/i);
});

test("story word counting uses whitespace boundaries rather than literal backslash characters", () => {
  assert.ok(importer.includes("split(/\\s+/)"));
});

test("all target book records are confirmed draft before the first chapter write", () => {
  const preflight = importer.indexOf("bookRows.set(book.slug, bookRow)");
  const firstWrite = importer.indexOf(".upsert({");
  assert.ok(preflight >= 0 && firstWrite > preflight);
  assert.match(importer, /bookRow\.status !== 'draft'/);
});
