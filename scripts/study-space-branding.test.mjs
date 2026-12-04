import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const auth = readFileSync(new URL("../src/components/AuthGate.tsx", import.meta.url), "utf8");
const splash = readFileSync(new URL("../src/components/SplashScreen.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaStudio.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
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

test("Monitor splash reveals the cap, then colour, then Hub and parent credit", () => {
  assert.match(splash, /studyspace-logo-cap-top/);
  assert.match(splash, /studyspace-splash-app-name">HUB/);
  assert.match(splash, /Powered by Λ Consortium/);
  const draw = css.indexOf(".studyspace-logo-cap-tassel");
  const colour = css.indexOf(".studyspace-logo-colour");
  const wordmark = css.indexOf(".studyspace-splash-wordmark");
  const appName = css.indexOf(".studyspace-splash-app-name");
  assert.ok(draw >= 0 && colour > draw && wordmark > colour && appName > wordmark);
});

test("MIΛ carries the Λ Consortium product credit", () => {
  assert.match(mia, /MIΛ <span>· Your StudySpace companion<\/span><\/h1><small className="mia-powered-by">Powered by Λ Consortium<\/small>/);
  assert.match(css, /\.mia-powered-by/);
});
