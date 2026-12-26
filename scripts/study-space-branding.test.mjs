import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const auth = readFileSync(new URL("../src/components/AuthGate.tsx", import.meta.url), "utf8");
const splash = readFileSync(new URL("../src/components/SplashScreen.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaStudio.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const splashCss = readFileSync(new URL("../src/splash-experience.css", import.meta.url), "utf8");
const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("Study Space Monitor keeps the approved product and parent-company identity", () => {
  assert.match(app, /Study Space Monitor/);
  assert.match(app, /Study Space, a Λ Consortium company/);
  assert.match(auth, /Study Space Monitor/);
  assert.match(pwa, /name: 'Study Space Monitor'/);
  assert.match(html, /<title>Study Space Monitor<\/title>/);
  assert.doesNotMatch(app, /MΛIN Monitor|MΛIN MONITOR/);
  assert.doesNotMatch(auth, /MΛIN Monitor|MΛIN/);
});

test("Monitor splash shows one calm logo composition, the founder greeting and daily quote", () => {
  assert.match(splash, /studyspace-logo-cap-top/);
  assert.match(splash, /displayName/);
  assert.match(splash, /studyspace-splash-welcome/);
  assert.match(splash, /today\.text/);
  assert.match(splash, /studyspace-daily-content/);
  for (const required of ["studyspace-splash-wordmark", "studyspace-splash-app-name", "HUB", "studyspace-splash-divider", "today.category", "studyspace-consortium-credit", "Powered by Λ Consortium"]) assert.ok(splash.includes(required), "Missing restored splash content: " + required);
  assert.match(splashCss, /studyspace-splash-composition-in/);
  assert.match(splashCss, /studyspace-splash-tile-rise/);
  assert.match(splashCss, /studyspace-splash-cap-draw/);
  assert.match(splashCss, /prefers-reduced-motion:\\s*reduce/);
  assert.doesNotMatch(splashCss, /studyspace-plinth-rise|studyspace-plinth-sheen/);
  assert.match(splashCss, /prefers-reduced-motion:reduce/);
});

test("MIΛ carries the Λ Consortium product credit", () => {
  assert.match(mia, /MIΛ <span>· Your StudySpace companion<\/span><\/h1><small className="mia-powered-by">Powered by Λ Consortium<\/small>/);
  assert.match(css, /\.mia-powered-by/);
});
