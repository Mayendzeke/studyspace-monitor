import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("book editorial review records require a verified educator, MFA Founder and evidence", () => {
  const sql = read("supabase/migrations/20261211212649_studyspace_book_editorial_review_records.sql");
  assert.match(sql, /create table if not exists public\.studyspace_book_editorial_reviews/i);
  assert.match(sql, /alter table public\.studyspace_book_editorial_reviews enable row level security/i);
  assert.match(sql, /role\s*=\s*'admin'/i);
  assert.match(sql, /auth\.jwt\(\)\s*->>\s*'aal'\)\s*=\s*'aal2'/i);
  assert.match(sql, /v_reviewer\.status\s*<>\s*'verified'/i);
  assert.match(sql, /evidence_reference/i);
  assert.match(sql, /review_scope in \('manuscript','assessment'\)/i);
  assert.match(sql, /record_studyspace_book_editorial_review/i);
  assert.doesNotMatch(sql, /update\s+public\.studyspace_books/i);
  assert.doesNotMatch(sql, /update\s+public\.studyspace_book_chapter_questions/i);
});

test("Monitor exposes the Founder-only book editorial review workspace without auto-publishing", () => {
  const app = read("src/App.tsx");
  const page = read("src/components/BookEditorialReviewPage.tsx");
  assert.match(app, /Book Editorial Review/);
  assert.match(app, /<BookEditorialReviewPage\s*\/>/);
  assert.match(page, /record_studyspace_book_editorial_review/);
  assert.match(page, /verified educators/);
  assert.match(page, /The book status has not been changed/);
});

test("pending reading-library content migrations cannot rewrite manuscripts already in editorial review", () => {
  const paths = [
    "supabase/migrations/20261211190000_expand_river_remembers_chapters.sql",
    "supabase/migrations/20261211200000_complete_river_remembers_editorial_expansion.sql",
    "supabase/migrations/20261212040000_studyspace_expand_river_remembers_chapters_1_to_3.sql",
    "supabase/migrations/20261212050000_studyspace_expand_river_remembers_chapters_4_to_5.sql",
    "supabase/migrations/20261212060000_studyspace_expand_nala_wind_map_chapters_1_to_2.sql",
    "supabase/migrations/20261212070000_studyspace_expand_lantern_ledger_and_tiko_chapters.sql",
    "supabase/migrations/20261212080000_studyspace_add_lantern_tiko_chapters_4.sql",
    "supabase/migrations/20261212090000_studyspace_add_nala_chapter_3_and_river_chapter_9.sql",
    "supabase/migrations/20261212100000_studyspace_add_lantern_chapter_6_and_tiko_chapter_5.sql",
    "supabase/migrations/20261212110000_studyspace_add_nala_chapter_4_and_river_chapter_10.sql",
  ];
  for (const path of paths) {
    const sql = read(path);
    assert.match(sql, /status\s*=\s*'draft'/i, path + " must skip books that have advanced beyond draft.");
  }
});
