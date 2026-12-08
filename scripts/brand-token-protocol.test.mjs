import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

// Keep Monitor on the same locally hosted Study Space font family as Student and the public website.

test("Monitor exposes the shared StudySpace brand and typography tokens", () => {
  assert.match(css, /--brand-primary:\s*var\(--purple\)/);
  assert.match(css, /--brand-primary-strong:\s*var\(--purple-dark\)/);
  assert.match(css, /--brand-secondary:\s*var\(--mint\)/);
  assert.match(css, /--font-body:\s*'DM Sans'/);
  assert.match(css, /--font-display:\s*'DM Sans'/);
  assert.match(css, /font-family:\s*var\(--font-body\)/);
  assert.ok(css.includes("@font-face{font-family:'DM Sans'"));
  assert.ok(css.includes("studyspace-website/assets/fonts/dm-sans-latin-wght-normal.woff2"));
  assert.doesNotMatch(css, /fonts\.googleapis\.com|Manrope/);
});

test("Monitor uses the approved purple brand accent in both themes", () => {
  assert.match(css, /--purple:\s*#5d45c8/);
  assert.match(css, /--purple-dark:\s*#5d45c8/);
  assert.match(css, /--purple:\s*#927df5/);
});
