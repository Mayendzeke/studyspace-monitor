import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261208190002_studyspace_book_collection_type.sql", import.meta.url), "utf8");

test("book collection categories match the 50/20/30 Study Space library plan", () => {
  assert.match(migration, /collection_type IN \('long_novel', 'short_novel', 'children_story'\)/);
  assert.match(migration, /WHEN reading_length = 'long' THEN 'long_novel'/);
  assert.match(migration, /WHEN education_level = 'Primary' AND age_max <= 12 THEN 'children_story'/);
});
