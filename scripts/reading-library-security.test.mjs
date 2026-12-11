import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208121649_studyspace_original_reading_library.sql", "utf8").toLowerCase();

test("original reading library tables are RLS protected", () => {
  for (const table of ["studyspace_books", "studyspace_book_chapters", "studyspace_book_progress", "studyspace_book_audit"]) {
    assert.match(sql, new RegExp("alter table public\\." + table + " enable row level security"));
  }
  assert.match(sql, /revoke all on public\.studyspace_books, public\.studyspace_book_chapters, public\.studyspace_book_versions, public\.studyspace_book_progress, public\.studyspace_book_audit from anon/);
});

test("published books and chapters are filtered by learner eligibility in the database", () => {
  assert.match(sql, /status = 'published'[\s\S]*?p\.role = 'learner'[\s\S]*?p\.account_status = 'active'[\s\S]*?p\.education_level = any/);
  assert.match(sql, /cardinality\(studyspace_books\.audience_grades\) = 0 or p\.grade = any/);
  assert.match(sql, /studyspace_book_chapters_learner_read_published[\s\S]*?b\.status = 'published'[\s\S]*?p\.education_level = any/);
});

test("learner progress is owner-scoped and manuscript publication requires editorial approval", () => {
  assert.match(sql, /learner_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /only a manuscript in review can be approved/);
  assert.match(sql, /only an approved manuscript can be published/);
  assert.match(sql, /a manuscript must contain at least one chapter/);
  assert.match(sql, /studyspace_book_audit/);
});

test("manuscript and chapter edits preserve immutable full-content snapshots", () => {
  assert.match(sql, /create table if not exists public\.studyspace_book_versions/);
  assert.match(sql, /snapshot jsonb not null/);
  assert.match(sql, /private\.snapshot_studyspace_book_before_change/);
  assert.match(sql, /before update on public\.studyspace_books/);
  assert.match(sql, /before insert or update or delete on public\.studyspace_book_chapters/);
  assert.match(sql, /studyspace_book_versions_admin_read/);
});
