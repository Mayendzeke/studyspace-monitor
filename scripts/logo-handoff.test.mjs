import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
const splashCss=css.slice(css.lastIndexOf("/* One calm entrance"));
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const splash=readFileSync(new URL("../src/components/SplashScreen.tsx",import.meta.url),"utf8");
const mfa=readFileSync(new URL("../src/components/AdminMfaGate.tsx",import.meta.url),"utf8");
const helper=readFileSync(new URL("../src/lib/logoTransition.ts",import.meta.url),"utf8");
const mobile=readFileSync(new URL("../src/mobile-experience-polish.css",import.meta.url),"utf8");
const responsive=readFileSync(new URL("../src/responsive-shell-audit.css",import.meta.url),"utf8");
test("Monitor splash preserves the cap, personalised greeting and daily quote",()=>{
  assert.match(splash,/studyspace-logo-cap-top/);
  assert.match(splash,/displayName/);
  assert.match(splash,/today\.text/);
  assert.match(css,/@keyframes studyspace-cap-draw/);
  assert.doesNotMatch(css,/water-fill|water-filling/i);
});
test("Monitor logo hands off to the persistent sidebar brand, sign-in and MFA positions",()=>{assert.match(css,/studyspace-logo-flight/);assert.match(css,/\.app-shell \.brand-home-link \.brand-logo-image/);assert.ok(responsive.includes("display:none!important"));assert.match(css,/\.auth-screen \.auth-brand \.brand-logo-image/);assert.match(app,/monitor-brand-home-link/);assert.match(app,/className="monitor-sidebar-profile"/);assert.doesNotMatch(app,/<header className="topbar"/);assert.doesNotMatch(app,/monitor-top-profile-button|topbar-brand-home/);assert.match(app,/runLogoHandoff/);assert.match(app,/splashDestinationReady/);assert.match(mfa,/Preparing secure verification/);assert.match(helper,/startViewTransition/);});
test("Monitor sidebar brand sizing and mobile/compact-rail geometry remain consistent",()=>{assert.match(responsive,/\.app-shell \.monitor-sidebar-profile/);assert.ok(responsive.includes("width:40px!important")&&responsive.includes("height:40px!important"));assert.match(responsive,/width:\s*76px/);assert.match(responsive,/width:\s*46px/);assert.match(responsive,/\.monitor-sidebar-profile \.profile-avatar\s*\{[^}]*width:36px!important/s);});
test("Monitor waits for authentication and MFA checks and respects reduced motion",()=>{assert.match(app,/adminCheckComplete/);assert.match(app,/mfaCheckComplete/);assert.match(helper,/prefers-reduced-motion/);});


test("Monitor splash has one dimensional logo composition and keeps greeting and quote",()=>{
  assert.match(splash,/className="studyspace-splash-logo-stage"/);
  assert.match(splash,/<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(splash,/studyspace-splash-welcome/);
  assert.match(splash,/studyspace-daily-content/);
  assert.match(splashCss,/studyspace-splash-composition-in/);
  assert.doesNotMatch(splashCss,/studyspace-splash-single-rise|studyspace-splash-single-colour|animation-delay/);
  assert.doesNotMatch(splashCss,/studyspace-plinth-rise|studyspace-plinth-sheen/);
  assert.match(css,/studyspace-logo-flight/);
});

test("Monitor splash contains no extra wordmark, divider, slogan or loader",()=>{
  for(const removed of ["studyspace-splash-wordmark","studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-tagline","studyspace-splash-progress","studyspace-consortium-credit"]) assert.ok(!splash.includes(removed));
  assert.match(splash,/studyspace-splash-welcome/);
  assert.match(splash,/studyspace-daily-content/);
});
