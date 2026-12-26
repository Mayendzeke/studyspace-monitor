import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
const splashCss=readFileSync(new URL("../src/splash-experience.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const splash=readFileSync(new URL("../src/components/SplashScreen.tsx",import.meta.url),"utf8");
const mfa=readFileSync(new URL("../src/components/AdminMfaGate.tsx",import.meta.url),"utf8");
const helper=readFileSync(new URL("../src/lib/logoTransition.ts",import.meta.url),"utf8");
const mobile=readFileSync(new URL("../src/mobile-experience-polish.css",import.meta.url),"utf8");
const responsive=readFileSync(new URL("../src/responsive-shell-audit.css",import.meta.url),"utf8");

test("Monitor splash preserves the official cap, personalised greeting and daily quote",()=>{
  assert.match(splash,/studyspace-logo-cap-top/);
  assert.match(splash,/displayName/);
  assert.match(splash,/today\.text/);
  assert.match(splashCss,/@keyframes studyspace-splash-cap-draw/);
  assert.match(splashCss,/studyspace-logo-cap-base/);
  assert.doesNotMatch(splashCss,/water-fill|water-filling/i);
});
test("Monitor logo hands off to the persistent sidebar brand, sign-in and MFA positions",()=>{assert.match(css,/studyspace-logo-flight/);assert.match(css,/\.app-shell \.brand-home-link \.brand-logo-image/);assert.ok(responsive.includes("display:none!important"));assert.match(css,/\.auth-screen \.auth-brand \.brand-logo-image/);assert.match(app,/monitor-brand-home-link/);assert.match(app,/className="monitor-sidebar-profile"/);assert.doesNotMatch(app,/<header className="topbar"/);assert.doesNotMatch(app,/monitor-top-profile-button|topbar-brand-home/);assert.match(app,/runLogoHandoff/);assert.match(app,/splashDestinationReady/);assert.match(mfa,/Preparing secure verification/);assert.match(helper,/startViewTransition/);});
test("Monitor sidebar brand sizing and mobile/compact-rail geometry remain consistent",()=>{assert.match(responsive,/\.app-shell \.monitor-sidebar-profile/);assert.ok(responsive.includes("width:40px!important")&&responsive.includes("height:40px!important"));assert.match(responsive,/width:\s*76px/);assert.match(responsive,/width:\s*46px/);assert.match(responsive,/\.monitor-sidebar-profile \.profile-avatar\s*\{[^}]*width:36px!important/s);});
test("Monitor waits for authentication and MFA checks and respects reduced motion",()=>{assert.match(app,/adminCheckComplete/);assert.match(app,/mfaCheckComplete/);assert.match(helper,/prefers-reduced-motion/);});

test("Monitor restores the branded splash composition with its single rounded-square logo tile",()=>{
  for(const required of ["studyspace-splash-logo-stage","studyspace-logo-colour","studyspace-splash-wordmark","studyspace-splash-app-name","HUB","studyspace-splash-divider","studyspace-splash-welcome","studyspace-daily-content","studyspace-daily-content-label","today.category","today.text","studyspace-consortium-credit"]) assert.ok(splash.includes(required),"Missing splash element: "+required);
  assert.match(splash,/displayName/);
  assert.match(splashCss,/studyspace-splash-composition-in/);
  assert.match(splashCss,/studyspace-splash-tile-rise/);
  assert.match(splashCss,/studyspace-splash-cap-draw/);
  assert.match(splashCss,/prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(splashCss,/studyspace-plinth-rise|studyspace-plinth-sheen|backdrop-filter:blur\(18px\)/);
  assert.match(css,/studyspace-logo-flight/);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 10_000)"));
});
