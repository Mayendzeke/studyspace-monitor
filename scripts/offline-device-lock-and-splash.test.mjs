import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Monitor splash keeps a single logo shape, the founder greeting and a daily quote",()=>{
  const css=read("src/styles.css");
  const splash=read("src/components/SplashScreen.tsx");
  assert.ok(css.includes("radial-gradient(ellipse at 50% 42%,rgba(119,100,222"));
  assert.match(splash,/<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(splash,/displayName/);
  assert.match(splash,/today\.text/);
  assert.match(css,/studyspace-splash-single-rise/);
  assert.match(css,/studyspace-splash-single-colour/);
  assert.ok(css.includes(".studyspace-splash-logo-stage::before,")&&css.includes("content:none !important;"));
  assert.ok(css.includes(".studyspace-logo-cap-top { animation-duration:.72s !important;"));
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.doesNotMatch(css,/water-fill|water-filling/i);
});


test("Monitor splash removes all extra writing but keeps the founder greeting and daily quote",()=>{
  const splash=read("src/components/SplashScreen.tsx");
  for(const removed of ["studyspace-splash-wordmark","studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-tagline","studyspace-splash-progress","studyspace-consortium-credit"]) assert.ok(!splash.includes(removed));
  assert.match(splash,/studyspace-splash-welcome/);
  assert.match(splash,/studyspace-daily-content/);
});
