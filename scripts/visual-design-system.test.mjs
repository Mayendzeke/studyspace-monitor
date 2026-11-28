import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const glass = readFileSync(new URL("../src/monitor-glass-theme.css", import.meta.url), "utf8");
const entry = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("Monitor loads the approved lavender glassmorphism identity in both themes", () => {
  assert.match(entry, /monitor-glass-theme\.css/);
  assert.match(glass, /Approved Study Space Monitor visual language/);
  assert.match(glass, /rgba\(255,255,255,\.66\)/);
  assert.match(glass, /backdrop-filter:\s*blur\(18px\)/);
  assert.match(glass, /data-theme='dark'/);
  assert.match(glass, /rgba\(43,49,75,\.72\)/);
  assert.doesNotMatch(glass, /neumorph/i);
});

test("Monitor panels, cards and controls use soft glass surfaces and lavender depth", () => {
  assert.match(glass, /\.panel/);
  assert.match(glass, /\.stat-card/);
  assert.match(glass, /\.nav-item\.active/);
  assert.match(glass, /box-shadow:\s*0 10px 30px/);
  assert.match(glass, /prefers-reduced-transparency/);
  assert.match(css, /button:active/);
  assert.match(css, /perspective\(900px\)/);
});

test("Monitor motion and mobile styling remain accessible", () => {
  assert.match(css, /max-width:\s*760px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});
