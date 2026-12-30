import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/studyspace-family-theme.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("family theme is loaded after every other application stylesheet", () => {
  const imports = [...main.matchAll(/import\s+["'](\.\/[^"']+\.css)["'];?/g)].map(match => match[1]);
  assert.ok(imports.includes("./studyspace-family-theme.css"), "main.tsx must import the family theme");
  assert.equal(imports.at(-1), "./studyspace-family-theme.css", "family theme must be the final CSS layer");
});

test("family palette uses the approved midnight navy and Study Space accents", () => {
  assert.match(css, /--ss-family-bg:\s*#0A1931/i);
  assert.match(css, /--ss-family-violet-strong:\s*#927DF5/i);
  assert.match(css, /--ss-family-mint:\s*#70D7B6/i);
  assert.match(css, /--ss-family-platinum:\s*#D9D9D9/i);
});

test("shared theme covers raised panels, recessed fields and tactile controls", () => {
  assert.match(css, /\.stat-card/);
  assert.match(css, /\.settings-card/);
  assert.match(css, /--ss-family-shadow/);
  assert.match(css, /--ss-family-inset/);
  assert.match(css, /\.primary-button/);
  assert.match(css, /\.secondary-button/);
  assert.match(css, /:focus/);
  assert.match(css, /\.mia-history-toggle/);
  assert.match(css, /:hover:not\(:disabled\)/);
});

test("shared theme preserves specialist surfaces and accessibility preferences", () => {
  assert.match(css, /\.mia-message-bubble/);
  assert.match(css, /\.auth-card/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /@media\\(prefers-reduced-motion:reduce\\)\\s*\\{[\\s\\S]*?transform:none!important/);
  assert.match(css, /prefers-reduced-transparency/);
  assert.match(css, /forced-colors/);
  assert.match(css, /@media print/);
});


test("shared app content stays crisp and does not rely on backdrop blur or decorative shimmer", () => {
  assert.ok(css.includes(".app-shell .main-area :where(*)"));
  assert.ok(css.includes("backdrop-filter:none!important"));
  assert.ok(css.includes(".studyspace-splash-glow"));
  assert.ok(css.includes(".student-access-glow"));
  assert.match(css, /--ss-glass-blur:0px/);
  assert.match(css, /--ss-family-shadow-hover:0 13px 26px/);
});


test("all Monitor surfaces and embedded components stay sharp in every app theme", () => {
  assert.ok(css.includes(".app-shell :where(*)"));
  assert.ok(css.includes("backdrop-filter:none!important"));
});


test("Monitor keeps every app screen sharp while preserving the shared 3D material", () => {
  assert.ok(css.includes(".app-shell :where(*)"));
  assert.ok(css.includes("backdrop-filter:none!important"));
  assert.ok(css.includes("ss-game-card::before"));
  assert.ok(css.includes("background:var(--ss-family-card)!important"));
});


test("Monitor removes animated sidebar haze and keeps decorative learning surfaces calm", () => {
  assert.ok(family.includes(".app-shell .sidebar::after"));
  assert.ok(family.includes("display:none!important"));
  assert.ok(family.includes(".learning-studio-orbit i"));
  assert.ok(family.includes("background-image:none!important"));
});
