import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const responsive = readFileSync(new URL("../src/responsive-shell-audit.css", import.meta.url), "utf8");
const mobile = readFileSync(new URL("../src/mobile-experience-polish.css", import.meta.url), "utf8");

test("Monitor has no main-area toolbar at any viewport and has one sidebar brand", () => {
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(app, /className="monitor-brand-home-link"/);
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

test("Monitor mobile uses a scrollable drawer, a compact More dock and safe-area spacing", () => {
  assert.match(responsive, /width:min\(270px,76vw\)!important/);
  assert.match(responsive, /overflow-y:auto!important/);
  assert.match(responsive, /padding:0 0 calc\(92px \+ env\(safe-area-inset-bottom\)\)!important/);
  assert.match(responsive, /@media \(max-width:480px\)/);
  assert.match(responsive, /@media \(max-width:360px\)/);
  assert.match(mobile, /monitor-mobile-bottom-nav/);
  assert.match(app, /<span>More<\/span>/);
});

test("Monitor content, data tables and controls cannot force a narrow viewport to overflow", () => {
  assert.match(responsive, /min-width:0!important/);
  assert.match(responsive, /overflow-wrap:anywhere/);
  assert.match(responsive, /overflow-x:auto/);
  assert.match(responsive, /max-width:100%/);
  assert.match(responsive, /min-width:320px/);
  assert.match(responsive, /prefers-reduced-motion:reduce/);
});
