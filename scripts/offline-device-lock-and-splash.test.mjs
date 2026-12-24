import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Monitor splash preserves its fog background and layers a 3D rounded-square before the cap drawing", () => {
  const css = read("src/styles.css");
  const splash = read("src/components/SplashScreen.tsx");
  assert.match(css, /\.studyspace-splash\{[^}]*radial-gradient\(ellipse at 50% 42%,rgba\(119,100,222/);
  assert.match(splash, /<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(splash, /className="studyspace-logo-cap-top"/);
  assert.match(css, /\.studyspace-splash-logo-stage::before/);
  assert.match(css, /@keyframes studyspace-plinth-rise/);
  assert.match(css, /perspective:\s*1100px/);
  assert.match(css, /studyspace-logo-background-in \.72s[^}]*\.82s/);
  assert.match(css.slice(css.lastIndexOf(".studyspace-logo-cap-top")), /animation-duration:\s*\.82s;\s*animation-delay:\s*1\.58s/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.doesNotMatch(css, /water-fill|water-filling/i);
});
