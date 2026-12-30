import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const responsive = readFileSync(new URL("../src/responsive-shell-audit.css", import.meta.url), "utf8");
const mobile = readFileSync(new URL("../src/mobile-experience-polish.css", import.meta.url), "utf8");
const mobileNative = readFileSync(new URL("../src/mobile-native-experience.css", import.meta.url), "utf8");
const familyTheme = readFileSync(new URL("../src/studyspace-family-theme.css", import.meta.url), "utf8");

test("Monitor has no main-area toolbar at any viewport and has one sidebar brand", () => {
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(app, /monitor-brand-home-link/);
  assert.match(app, /src=\{import\.meta\.env\.BASE_URL \+ "favicon\.svg"\}/);
  assert.match(responsive, /\.app-shell > \.main-area > \.topbar\s*\{\s*display:none!important/s);
  assert.match(main, /responsive-shell-audit\.css/);
});

test("Monitor account profile is inside the sidebar and remains accessible when collapsed", () => {
  const sidebarStart = app.indexOf('<aside id="monitor-navigation-drawer"');
  const sidebarEnd = app.indexOf("</aside>", sidebarStart);
  const sidebar = app.slice(sidebarStart, sidebarEnd);
  assert.ok(sidebar.includes("monitor-sidebar-profile"));
  assert.ok(sidebar.indexOf("monitor-sidebar-profile") > sidebar.indexOf("sidebar-bottom"));
  assert.match(responsive, /\.app-shell-sidebar-collapsed > \.sidebar \.monitor-sidebar-profile/);
  assert.match(responsive, /\.monitor-sidebar-profile \.profile-copy\s*\{\s*display:none!important/s);
});

test("Monitor notifications live in Settings rather than a separate navigation shortcut", () => {
  assert.doesNotMatch(app, /monitor-sidebar-notifications/);
  assert.match(app, /function SettingsPage/);
  const settingsIndex = app.indexOf("function SettingsPage");
  assert.ok(app.indexOf("<NotificationCenter />", settingsIndex) > settingsIndex);
  assert.ok(app.indexOf("<NotificationPreferencesPanel />", settingsIndex) > settingsIndex);
});

test("Monitor expanded and collapsed desktop layouts reclaim the correct sidebar width", () => {
  assert.match(responsive, /width:calc\(100% - 258px\)!important/);
  assert.match(responsive, /margin:0 0 0 258px!important/);
  assert.match(responsive, /width:calc\(100% - 76px\)!important/);
  assert.match(responsive, /margin-left:76px!important/);
  assert.match(responsive, /@media \(min-width:761px\) and \(max-width:1100px\)/);
});

test("Monitor mobile uses an all-sections bottom sheet and five direct touch tabs", () => {
  assert.ok(mobileNative.includes("max-height:min(82dvh,760px)"));
  assert.ok(mobileNative.includes("inset:auto 0 0 0"));
  assert.ok(mobileNative.includes("env(safe-area-inset-bottom)"));
  assert.ok(mobileNative.includes("min-height:52px!important"));
  assert.ok(familyTheme.includes("font-size:16px!important"));
  assert.match(responsive, /overflow-y:auto!important/);
  assert.ok(responsive.includes("480px"));
  assert.ok(responsive.includes("360px"));
  assert.match(app, /className="monitor-mobile-app-bar"/);
  assert.match(app, /className="monitor-mobile-sections"/);
  assert.ok(!app.slice(app.indexOf('className="monitor-mobile-bottom-nav"'), app.indexOf("{installHelpOpen &&")).includes("<span>More</span>"));
});

test("Monitor content, data tables and controls cannot force a narrow viewport to overflow", () => {
  assert.match(responsive, /min-width:0!important/);
  assert.match(responsive, /overflow-wrap:anywhere/);
  assert.match(responsive, /overflow-x:auto/);
  assert.match(responsive, /max-width:100%/);
  assert.match(responsive, /min-width:280px/);
  assert.match(responsive, /prefers-reduced-motion:reduce/);
});


test("Monitor mobile uses five core founder destinations and a separate all-sections sheet", () => {
  assert.match(app, /label:"Home",page:"Overview"/);
  assert.match(app, /label:"Learners",page:"Learners"/);
  assert.match(app, /label:"Today",page:"Today's Session"/);
  assert.match(app, /label:"MIΛ",page:"MIΛ"/);
  assert.match(app, /label:"Profile",page:"Settings"/);
  assert.match(app, /className="monitor-mobile-app-bar"/);
  assert.match(app, /className="monitor-mobile-sections"/);
  assert.ok(!app.slice(app.indexOf('className="monitor-mobile-bottom-nav"'), app.indexOf("{installHelpOpen &&")).includes("<span>More</span>"));
});
test("Monitor bottom-sheet navigation, install banner and touch forms use native mobile sizing", () => {
  assert.ok(mobileNative.includes("max-height:min(82dvh,760px)"));
  assert.ok(mobileNative.includes("min-height:52px!important"));
  assert.ok(familyTheme.includes("font-size:16px!important"));
  assert.ok(mobileNative.includes("env(safe-area-inset-bottom)"));
  assert.match(app, /className="mobile-install-banner"/);
  assert.ok(app.includes("!isStandalone && !installBannerDismissed"));
  assert.ok(app.includes('installPrompt ? "Install" : "Steps"'));
});
test("Monitor shared material does not blur the mobile workspace", () => {
  assert.ok(familyTheme.includes("backdrop-filter:none;"));
  assert.ok(familyTheme.includes("html body #root .app-shell :where(*)"));
  assert.ok(mobileNative.includes("backdrop-filter:none!important"));
});

test("mobile-only header and install banner stay hidden on desktop", () => {
  assert.match(mobileNative, /^\/\* These elements are mobile chrome only[\s\S]*?\.monitor-mobile-app-bar,\s*\.mobile-install-banner\s*\{\s*display:none!important;\s*\}/);
  assert.match(mobileNative, /@media\s*\(max-width:760px\)[\s\S]*?\.app-shell>\.monitor-mobile-app-bar[\s\S]*?display:flex!important/);
  assert.match(mobileNative, /@media\s*\(max-width:760px\)[\s\S]*?\.app-shell \.mobile-install-banner[\s\S]*?display:flex!important/);
});
