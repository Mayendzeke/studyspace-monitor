import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261222111322_studyspace_require_formal_book_reviews_for_approval.sql", "utf8");
const manager = readFileSync("src/components/ReadingLibraryManager.tsx", "utf8");
const editorial = readFileSync("src/components/BookEditorialReviewPage.tsx", "utf8");

test("database approval and publication transitions require both latest formal educator decisions", () => {
  assert.match(migration, /create or replace function private\.guard_studyspace_book_publication/i);
  assert.match(migration, /latest verified educator reviews for both the manuscript and assessment set must recommend approval/i);
  assert.match(migration, /distinct on \(review_scope\)/i);
  assert.match(migration, /order by review_scope, reviewed_at desc, created_at desc, id desc/i);
  assert.match(migration, /latest\.recommendation = 'approve'/i);
  assert.match(migration, /new\.status in \('approved','published'\) and v_status_transition/i);
  assert.match(migration, /Only a manuscript in review can be approved/i);
  assert.match(migration, /Only an approved manuscript can be published/i);
});

test("the Reading Library manager blocks approval when a formal scope is missing or not approved", () => {
  assert.match(manager, /studyspace_book_editorial_reviews\(id,review_scope,recommendation,reviewed_at,created_at\)/);
  assert.match(manager, /function latestBookReview/);
  assert.match(manager, /latestBookReview\(book,'manuscript'\)\?\.recommendation === 'approve'/);
  assert.match(manager, /latestBookReview\(book,'assessment'\)\?\.recommendation === 'approve'/);
  assert.match(manager, /Formal educator approval is required for both the complete manuscript and the 60-question assessment set/);
  assert.match(manager, /disabled=\{busy \|\| !languageReady \|\| !formalReviewsReady\}/);
});

test("the formal review workspace requires signed evidence and does not change book status", () => {
  assert.match(editorial, /Evidence reference/);
  assert.match(editorial, /Signed review document ID, dated email\/thread reference/);
  assert.match(editorial, /The book status has not been changed/);
  assert.match(editorial, /Only books currently in editorial review can receive a new review record/);
});
