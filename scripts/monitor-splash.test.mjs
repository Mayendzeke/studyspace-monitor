import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const splash = readFileSync(new URL("../src/components/SplashScreen.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/splash-experience.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("Monitor restores the full branded splash, named welcome and daily quote", () => {
  for (const fragment of [
    "studyspace-splash-wordmark",
    "studyspace-splash-app-name",
    "HUB",
    "studyspace-splash-divider",
    "studyspace-splash-welcome",
    "today.category",
    "today.text",
    "studyspace-consortium-credit",
    "displayName",
  ]) assert.ok(splash.includes(fragment), "Missing Monitor splash content: " + fragment);

  assert.match(styles, /@keyframes studyspace-splash-tile-rise/);
  assert.match(styles, /studyspace-logo-colour[\s\S]*studyspace-splash-tile-rise/);
  assert.match(styles, /studyspace-logo-cap-top[\s\S]*studyspace-splash-cap-draw/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.ok(main.indexOf("import './splash-experience.css'") > main.indexOf("import './responsive-shell-audit.css'"));
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 10_000)"));
  assert.match(styles, /studyspace-splash-progress-fill 8\.7s/);
});
