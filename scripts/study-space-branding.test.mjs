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
  assert.match(splashCss, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(splashCss, /studyspace-plinth-rise|studyspace-plinth-sheen/);
  assert.match(splashCss, /prefers-reduced-motion:reduce/);
});

test("MIΛ carries the Λ Consortium product credit", () => {
  assert.match(mia, /MIΛ <span>· Your StudySpace companion<\/span><\/h1><small className="mia-powered-by">Powered by Λ Consortium<\/small>/);
  assert.match(css, /\.mia-powered-by/);
});


const careers = readFileSync(new URL("../src/CareersPage.tsx", import.meta.url), "utf8");
const careersCss = readFileSync(new URL("../src/careers.css", import.meta.url), "utf8");
const careersHtml = readFileSync(new URL("../careers/index.html", import.meta.url), "utf8");
const officialLogo = readFileSync(new URL("../public/favicon.svg", import.meta.url), "utf8");

test("Careers uses the official Study Space logo, wordmark and shared DM Sans typography", () => {
  assert.equal(careers.split('src="/studyspace-monitor/favicon.svg"').length - 1, 3);
  assert.ok(officialLogo.includes("M112 215 256 143 400 215 256 288 112 215Z"));
  assert.ok(careers.includes("<strong>Study Space</strong>"));
  assert.ok(careers.includes('<span className="careers-hero-icon"><img src="/studyspace-monitor/favicon.svg" alt="Study Space" width="56" height="56" /></span>'));
  assert.ok(careersCss.includes(".careers-hero-icon{display:block;width:56px;height:56px;"));
  assert.ok(!careers.includes("GraduationCap"));
  assert.ok(careersCss.includes(".careers-hero-icon img{display:block;width:100%;height:100%;object-fit:contain;"));
  assert.ok(careersCss.includes("font-family:'DM Sans'"));
  assert.ok(careersCss.includes("dm-sans-latin-wght-normal.woff2"));
  assert.ok(!careersCss.includes("fonts.googleapis.com"));
  assert.ok(!careersCss.includes("Inter,ui-sans-serif"));
  assert.ok(careersCss.includes("--careers-page:#0A1931"));
  assert.ok(careersCss.includes("--careers-card:linear-gradient(145deg,#162F50"));
  assert.ok(careersCss.includes("--careers-inset:inset 4px 4px 10px"));
  assert.ok(careersCss.includes("linear-gradient(145deg,#B8ACFF 0%,#927DF5 100%)"));
  assert.ok(careersHtml.includes("apple-touch-icon"));
  assert.ok(careersHtml.includes("Study Space Careers"));
});

test("Careers file picker clears the native input before allowing a replacement document", () => {
  assert.ok(careers.includes("useRef<HTMLInputElement>(null)"));
  assert.ok(careers.includes('inputRef.current.value = ""'));
  assert.ok(careers.includes("onChange(null)"));
});


test("Careers header, hero card and footer render the exact same crisp official logo", () => {
  assert.equal(careers.split('src="/studyspace-monitor/favicon.svg"').length - 1, 3);
  assert.match(careersCss, /\.careers-brand-mark img\{[^}]*box-shadow:none!important/);
  assert.match(careersCss, /\.careers-hero-icon img\{[^}]*box-shadow:none!important/);
  assert.match(careersCss, /\.careers-hero-icon\{display:block;width:40px;height:40px/);
});
