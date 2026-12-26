import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Monitor splash restores the full branded welcome, founder greeting and daily inspiration",()=>{
  const splash=read("src/components/SplashScreen.tsx");
  const styles=read("src/splash-experience.css");
  const main=read("src/main.tsx");
  assert.ok(read("src/styles.css").includes("radial-gradient(ellipse at 50% 42%,rgba(119,100,222"));
  for(const required of ["studyspace-splash-logo-stage","studyspace-logo-colour","studyspace-splash-wordmark","studyspace-splash-app-name","HUB","studyspace-splash-divider","studyspace-splash-welcome","studyspace-daily-content","studyspace-daily-content-label","today.category","today.text","studyspace-consortium-credit","displayName"]) assert.ok(splash.includes(required),"Missing restored splash content: "+required);
  assert.match(styles,/@keyframes studyspace-splash-composition-in/);
  assert.match(styles,/@keyframes studyspace-splash-tile-rise/);
  assert.match(styles,/@keyframes studyspace-splash-cap-draw/);
  assert.match(styles,/prefers-reduced-motion:\s*reduce/);
  assert.ok(main.indexOf("import './splash-experience.css'") > main.indexOf("import './responsive-shell-audit.css'"));
  assert.match(read("src/App.tsx"), /setTimeout\(\(\) => setSplashDelayElapsed\(true\), 10_000\)/);
  assert.match(styles,/studyspace-splash-progress-fill 8\.7s/);
  assert.ok(splash.includes("studyspace-logo-cap-top"));
});

test("Monitor keeps the real single-tile logo, and reduced motion removes animation without hiding its content",()=>{
  const styles=read("src/splash-experience.css");
  const splash=read("src/components/SplashScreen.tsx");
  assert.equal((splash.match(/<rect className="studyspace-logo-colour"/g)||[]).length,1);
  assert.doesNotMatch(splash,/studyspace-splash-plinth|second-logo-base/i);
  assert.match(styles,/\.studyspace-logo-colour[\s\S]*?animation:studyspace-splash-tile-rise/);
  assert.match(styles,/\.studyspace-logo-cap-top,[\s\S]*?animation:studyspace-splash-cap-draw/);
  assert.match(styles,/studyspace-splash-credit-in/);
  assert.match(styles,/studyspace-splash-copy-in/);
});
