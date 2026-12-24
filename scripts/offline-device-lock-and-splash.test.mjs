import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Monitor splash retains the original fog background and pencil-drawn rounded-square logo", () => {
  const css = read("src/styles.css");
  const splash = read("src/components/SplashScreen.tsx");
  assert.match(css, /\.studyspace-splash\{[^}]*radial-gradient\(ellipse at 50% 42%,rgba\(119,100,222/);
  assert.match(splash, /<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(splash, /className="studyspace-logo-cap-top"/);
  assert.match(css, /\.studyspace-logo-colour\{opacity:0;animation:studyspace-logo-background-in \.8s ease-out 2\.95s forwards\}/);
  assert.match(css, /\.studyspace-logo-cap-top\{animation-delay:\.22s\}/);
  assert.match(css, /@keyframes studyspace-cap-draw/);
  assert.doesNotMatch(css, /studyspace-splash-plinth-rise|studyspace-logo-tile-rise/);
});
