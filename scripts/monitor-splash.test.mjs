import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const splash = readFileSync(new URL("../src/components/SplashScreen.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const splashCss = css.slice(css.lastIndexOf("/* One calm entrance"));
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("Monitor splash has one calm composition entrance with a named greeting and daily quote", () => {
  assert.match(splash, /displayName/);
  assert.match(splash, /today\.text/);
  assert.doesNotMatch(splash, /studyspace-splash-glow/);
  assert.match(splashCss, /studyspace-splash-composition-in/);
  assert.doesNotMatch(splashCss, /studyspace-splash-single-rise|studyspace-splash-single-colour|animation-delay/);
  assert.match(splashCss, /prefers-reduced-motion:reduce/);
  assert.match(splashCss, /drop-shadow\(0 18px 28px/);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 1400)"));
});
