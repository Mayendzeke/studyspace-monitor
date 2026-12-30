import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/depth-experience.css", "utf8");
const entry = readFileSync("src/main.tsx", "utf8");

test("Monitor loads the shared family theme after its established visual layers", () => {
  const imports = [...entry.matchAll(/import ["']\.\/([^"']+\.css)["']/g)].map(match => match[1]);
  assert.equal(imports.at(-5), "depth-experience.css");
  assert.equal(imports.at(-4), "responsive-shell-audit.css");
  assert.equal(imports.at(-3), "splash-experience.css");
  assert.equal(imports.at(-2), "studyspace-family-theme.css");
  assert.equal(imports.at(-1), "mobile-native-experience.css");
  assert.match(source, /:root\[data-theme="dark"\]/);
  assert.match(source, /:root\[data-theme="light"\]/);
  assert.match(source, /--ss-depth-card:/);
  assert.match(source, /--ss-depth-inset:/);
});

test("Monitor panels, cards, icon wells and sidebar use separate elevation levels", () => {
  assert.match(source, /\.panel/);
  assert.match(source, /\.stat-card/);
  assert.match(source, /\.settings-card/);
  assert.match(source, /\.stat-icon/);
  assert.match(source, /\.sidebar \.nav-item\.active/);
  assert.match(source, /\.monitor-mobile-bottom-nav/);
});

test("Monitor controls, input wells and pressed states remain tactile in both themes", () => {
  assert.match(source, /box-shadow:var\(--ss-depth-control\)!important/);
  assert.match(source, /box-shadow:var\(--ss-depth-inset\)!important/);
  assert.match(source, /box-shadow:var\(--ss-depth-pressed\)!important/);
  assert.match(source, /:root\[data-theme="light"\]/);
  assert.match(source, /:root\[data-theme="dark"\]/);
});

test("Monitor does not use a blanket blur layer and respects reduced motion", () => {
  assert.doesNotMatch(source, /backdrop-filter\s*:/);
  assert.match(source, /prefers-reduced-motion:reduce/);
  assert.match(source, /transition:none!important/);
});
