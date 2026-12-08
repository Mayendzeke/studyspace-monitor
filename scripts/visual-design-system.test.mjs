import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("Monitor retains its enhanced neumorphic identity in both themes", () => {
  assert.match(css, /Study Space enhanced neumorphic layer/);
  assert.match(css, /--raised-hover:/);
  assert.match(css, /data-theme='dark'/);
  assert.match(css, /var\(--raised\)/);
});

test("Monitor cards and controls provide raised, inset and press states", () => {
  assert.match(css, /\.panel/);
  assert.match(css, /box-shadow:\s*var\(--inset\)/);
  assert.match(css, /button:active/);
  assert.match(css, /perspective\(900px\)/);
});

test("Monitor motion and mobile styling remain accessible", () => {
  assert.match(css, /max-width:\s*760px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});


function relativeLuminance(hex) {
  const rgb = hex.replace("#", "").match(/.{2}/g).map(value => parseInt(value, 16) / 255);
  const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("approved light palette meets WCAG AA text contrast", () => {
  assert.ok(contrastRatio("#0A1931", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#5D45C8", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#6B55D0") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#5D45C8") >= 4.5);
});

test("Monitor uses the shared self-hosted DM Sans font without remote font providers", () => {
  assert.match(css, /@font-face\{font-family:'DM Sans'/);
  assert.match(css, /studyspace-website\/assets\/fonts\/dm-sans-latin-wght-normal\.woff2/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|Manrope/);
  assert.match(pwa, /studyspace-shared-brand-fonts/);
});
test("Monitor light and dark palette text accents remain accessible", () => {
  assert.match(css, /--surface:#F4F0EC/);
  assert.match(css, /--purple:#5d45c8/);
  assert.match(css, /--purple:#a99afb/);
  assert.match(css, /linear-gradient\(145deg,#6B55D0,#5d45c8\)/);
});

test("Monitor dark-mode primary buttons retain WCAG AA contrast", () => {
  assert.match(css, /:root\\[data-theme='dark'\\] \\.primary-button\\{background:linear-gradient\\(145deg,#6B55D0,#5d45c8\\);color:#F4F0EC\\}/);
  assert.ok(contrastRatio("#F4F0EC", "#6B55D0") >= 4.5);
});
