import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/mobile-experience-polish.css", import.meta.url), "utf8");
const responsive = readFileSync(new URL("../src/responsive-shell-audit.css", import.meta.url), "utf8");

test("Monitor panel control and official home brand sit together in the sidebar row", () => {
  assert.match(app, /monitor-brand-home-link/);
  assert.match(app, /className="desktop-sidebar-toggle monitor-sidebar-panel-toggle"/);
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(app, /className="monitor-sidebar-profile"/);
  assert.match(app, /monitor-sidebar-panel-toggle/);
  assert.match(app, /<PanelLeftClose size=\{18\}/);
  assert.match(app, /className="icon-button sidebar-close"/);
  assert.match(app, /aria-label="Close navigation"/);
  assert.match(app, /<ChevronLeft size=\{20\}/);
  assert.doesNotMatch(app, /className="desktop-sidebar-toggle sidebar-bottom-toggle"/);
  assert.match(styles, /\.app-shell>\.sidebar>\.brand>\.monitor-sidebar-panel-toggle/);
});

test("Monitor mobile drawer stays narrower than the viewport and preserves independent navigation scrolling", () => {
  assert.match(responsive, /width:min\(270px,76vw\)!important/);
  assert.match(responsive, /max-height:100dvh!important/);
  assert.match(responsive, /overflow:hidden!important/);
  assert.match(responsive, /\.app-shell > \.sidebar > \.main-nav\s*\{[\s\S]*?overflow-y:auto!important/);
});

test("Monitor reserves space for the floating dock without adding a second empty footer region", () => {
  assert.match(responsive, /padding:0 0 calc\(92px \+ env\(safe-area-inset-bottom\)\)!important/);
  assert.match(responsive, /\.app-shell > \.main-area > \.content-wrap\s*\{[\s\S]*?padding:16px 12px 22px!important/);
  assert.match(app, /className="monitor-mobile-bottom-nav"/);
});

test("Monitor mobile workspace uses native page scrolling instead of a clipped fixed-height root", () => {
  assert.match(styles, /html,body,#root\{height:auto!important;min-height:100%!important\}/);
  assert.match(styles, /html\{overflow-x:clip!important;overflow-y:auto!important/);
  assert.match(styles, /body\{min-height:100dvh!important;overflow-x:clip!important;overflow-y:visible!important\}/);
  assert.match(styles, /#root\{min-height:100dvh!important;overflow:visible!important\}/);
  assert.match(styles, /\.app-shell\{display:block!important;position:relative!important;height:auto!important;min-height:100dvh!important/);
  assert.match(styles, /\.app-shell>\.main-area\{[^}]*height:auto!important;[^}]*overflow:visible!important/);
});

test("Monitor drawer and install help share one balanced scroll lock", () => {
  assert.match(app, /if \(!mobileOpen && !installHelpOpen\) return/);
  assert.equal((app.match(/document\.body\.style\.overflow = 'hidden'/g) ?? []).length, 1);
  assert.equal((app.match(/document\.body\.style\.overflow = previousOverflow/g) ?? []).length, 1);
});
