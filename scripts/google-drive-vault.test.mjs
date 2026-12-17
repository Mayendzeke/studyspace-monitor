import test from "node:test";
import assert from "node:assert/strict";
import { safeFileName } from "../supabase/functions/_shared/safe-file-name.mjs";

test("preserves ordinary mixed-case PDF filenames", () => {
  assert.equal(safeFileName("The Girl Who Borrowed the Stars.pdf"), "The Girl Who Borrowed the Stars.pdf");
});

test("replaces path separators and control characters without changing letters", () => {
  assert.equal(safeFileName("Study/Space\\Book\u0001.pdf"), "Study_Space_Book_.pdf");
});

test("normalizes unicode and trims surrounding whitespace", () => {
  assert.equal(safeFileName("  Ｓｔｕｄｙ Space.pdf  "), "Study Space.pdf");
});

test("rejects empty, dot, dot-dot, and overlong names", () => {
  assert.equal(safeFileName("  "), "");
  assert.equal(safeFileName("."), "");
  assert.equal(safeFileName(".."), "");
  assert.equal(safeFileName("a".repeat(181)), "");
});
