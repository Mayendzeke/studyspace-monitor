import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const splash = readFileSync(new URL("../src/components/SplashScreen.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Monitor splash has one calm composition entrance with a named greeting and daily quote", () => {
  assert.match(splash, /displayName/);
  assert.match(splash, /today\.text/);
  assert.doesNotMatch(splash, /studyspace-splash-glow/);
  assert.match(css, /studyspace-splash-composition-in/);
  assert.doesNotMatch(css, /studyspace-splash-single-rise|studyspace-splash-single-colour|animation-delay:1\.2s|animation-delay:1\.74s|animation-delay:2\.18s/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /drop-shadow\(0 18px 28px/);
});
