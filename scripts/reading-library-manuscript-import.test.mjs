import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manager = readFileSync(new URL('../src/components/ReadingLibraryManager.tsx', import.meta.url), 'utf8')
const importer = readFileSync(new URL('../src/components/ReadingLibraryManuscriptImporter.tsx', import.meta.url), 'utf8')
const pdfRuntime = readFileSync(new URL('../src/lib/pdfjsRuntime.ts', import.meta.url), 'utf8')
const sourceMigration = readFileSync(new URL('../supabase/migrations/20270101140237_studyspace_book_source_manuscript_storage.sql', import.meta.url), 'utf8')

test('Reading Library uses finished-manuscript import instead of in-app book generation', () => {
  assert.match(manager, /ReadingLibraryManuscriptImporter/)
  assert.doesNotMatch(manager, /generateStoryDraft|generateChapter|generate_story_draft|prepare_story_chapter|ReadingLibraryBatchCompleter/)
  assert.match(importer, /No Gemini or Gemma generation is used here/)
})

test('manuscript importer supports the agreed document and package formats', () => {
  for (const extension of ['pdf', 'docx', 'txt', 'md', 'json', 'zip']) assert.ok(importer.includes(extension))
  assert.match(importer, /studyspace-book-package-v1/)
  assert.match(importer, /studyspace-reading-room-v1/)
  assert.match(importer, /pdfjsRuntime/)
  assert.ok(pdfRuntime.includes('pdf.worker.min.mjs?url'))
  assert.match(importer, /mammoth/)
  assert.match(importer, /jszip/)
})

test('source manuscripts are stored privately and answer keys use the protected RPC', () => {
  assert.match(importer, /studyspace-resources/)
  assert.match(importer, /save_studyspace_book_question_answer_key/)
  assert.match(importer, /source_storage_path/)
  assert.match(manager, /at least 3,000 words in every chapter/)
})

test('source-file metadata is isolated from the learner-facing book catalogue', () => {
  assert.match(sourceMigration, /create table if not exists public\.studyspace_book_source_files/i)
  assert.match(sourceMigration, /enable row level security/i)
  assert.match(sourceMigration, /public\.is_studyspace_admin\(\)/)
  assert.match(sourceMigration, /b\.status = 'draft'/)
  assert.equal((sourceMigration.match(/source_uploaded_by = auth\.uid\(\)/g) || []).length, 2)
  assert.match(sourceMigration, /revoke all on public\.studyspace_book_source_files from public, anon/i)
  assert.doesNotMatch(sourceMigration, /alter table public\.studyspace_books/i)
})
