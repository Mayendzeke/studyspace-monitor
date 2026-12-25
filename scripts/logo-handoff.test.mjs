import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const splash=readFileSync(new URL("../src/components/SplashScreen.tsx",import.meta.url),"utf8");
const mfa=readFileSync(new URL("../src/components/AdminMfaGate.tsx",import.meta.url),"utf8");
const helper=readFileSync(new URL("../src/lib/logoTransition.ts",import.meta.url),"utf8");
const mobile=readFileSync(new URL("../src/mobile-experience-polish.css",import.meta.url),"utf8");
const responsive=readFileSync(new URL("../src/responsive-shell-audit.css",import.meta.url),"utf8");
test("Monitor splash retains the pencil-drawn graduation-cap design",()=>{assert.match(splash,/studyspace-logo-cap-top/);assert.match(splash,/studyspace-splash-wordmark">Study Space/);assert.doesNotMatch(splash,/studyspace-splash-app-name|studyspace-splash-divider|studyspace-splash-welcome|studyspace-splash-tagline|studyspace-daily-content|studyspace-consortium-credit/);assert.match(css,/@keyframes studyspace-cap-draw/);assert.doesNotMatch(css,/water-fill|water-filling/i);});
test("Monitor logo hands off to the persistent sidebar brand, sign-in and MFA positions",()=>{assert.match(css,/studyspace-logo-flight/);assert.match(css,/\.app-shell \.brand-home-link \.brand-logo-image/);assert.ok(responsive.includes("display:none!important"));assert.match(css,/\.auth-screen \.auth-brand \.brand-logo-image/);assert.match(app,/monitor-brand-home-link/);assert.match(app,/className="monitor-sidebar-profile"/);assert.doesNotMatch(app,/<header className="topbar"/);assert.doesNotMatch(app,/monitor-top-profile-button|topbar-brand-home/);assert.match(app,/runLogoHandoff/);assert.match(app,/splashDestinationReady/);assert.match(mfa,/Preparing secure verification/);assert.match(helper,/startViewTransition/);});
test("Monitor sidebar brand sizing and mobile/compact-rail geometry remain consistent",()=>{assert.match(responsive,/\.app-shell \.monitor-sidebar-profile/);assert.ok(responsive.includes("width:40px!important")&&responsive.includes("height:40px!important"));assert.match(responsive,/width:\s*76px/);assert.match(responsive,/width:\s*46px/);assert.match(responsive,/\.monitor-sidebar-profile \.profile-avatar\s*\{[^}]*width:36px!important/s);});
test("Monitor waits for authentication and MFA checks and respects reduced motion",()=>{assert.match(app,/adminCheckComplete/);assert.match(app,/mfaCheckComplete/);assert.match(helper,/prefers-reduced-motion/);});


test("Monitor splash preserves the original pencil-drawn logo while retaining the app handoff",()=>{
  assert.match(splash,/className="studyspace-splash-logo-stage"/);
  assert.match(splash,/<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(css,/\.studyspace-splash\{[^}]*radial-gradient\(ellipse at 50% 42%,rgba\(119,100,222/);
  assert.match(css,/studyspace-logo-background-in \.72s cubic-bezier\(\.2,\.8,\.2,1\) \.82s/);
  assert.match(css,/studyspace-logo-cap-top \{[\s\S]*?animation-delay: 1\.58s;/);
  assert.match(css,/@keyframes studyspace-cap-draw/);
  assert.doesNotMatch(css,/studyspace-splash-plinth-rise|studyspace-logo-tile-rise/);
  assert.match(css,/studyspace-logo-flight/);
});

test("Monitor splash presents a single brand label and a minimal loader",()=>{
  assert.match(splash,/studyspace-splash-wordmark">Study Space/);
  assert.match(splash,/className="studyspace-splash-progress"/);
  assert.doesNotMatch(splash,/studyspace-splash-app-name|studyspace-splash-divider|studyspace-splash-welcome|studyspace-splash-tagline|studyspace-daily-content|studyspace-consortium-credit|studyspace-splash-status|studyspace-splash-footnote/);
  assert.match(css,/Minimal splash finish: one logo, one wordmark and one restrained loading line/);
});


test("Monitor splash contains no competing labels or decorative copy below the logo",()=>{
  assert.match(splash,/studyspace-splash-wordmark">Study Space/);
  assert.match(splash,/className="studyspace-splash-progress"/);
  assert.doesNotMatch(splash,/studyspace-splash-app-name|studyspace-splash-divider|studyspace-splash-welcome|studyspace-splash-tagline|studyspace-daily-content|studyspace-consortium-credit|studyspace-splash-status|studyspace-splash-footnote/);
});
