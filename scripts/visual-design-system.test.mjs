import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const navCss = readFileSync(new URL("../src/navigation-experience.css", import.meta.url), "utf8");
const responsiveShell = readFileSync(new URL("../src/responsive-shell-audit.css", import.meta.url), "utf8");
const premium = readFileSync(new URL("../src/monitor-premium-3d.css", import.meta.url), "utf8");

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("Monitor retains its enhanced neumorphic identity in both themes", () => {
  assert.match(css, /Study Space enhanced neumorphic layer/);
  assert.match(css, /--raised-hover:/);
  assert.match(css, /data-theme='dark'/);
  assert.match(css, /var\(--raised\)/);
});

test("Monitor cards and controls provide raised, inset and press states", () => {
  assert.match(css, /\.panel/);
  assert.match(css, /box-shadow:\s*var\(--inset\)/);
  assert.match(css, /button:active/);
  assert.match(css, /perspective\(900px\)/);
});

test("Monitor motion and mobile styling remain accessible", () => {
  assert.match(css, /max-width:\s*760px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});

test("Monitor typography is self-hosted and consistent across the Study Space family", () => {
  assert.ok(css.includes("@font-face{font-family:'DM Sans'"));
  assert.ok(css.includes("studyspace-website/assets/fonts/dm-sans-latin-wght-normal.woff2"));
  assert.doesNotMatch(css, /fonts\.googleapis\.com|Manrope/);
});


function relativeLuminance(hex) {
  const rgb = hex.replace("#", "").match(/.{2}/g).map(value => parseInt(value, 16) / 255);
  const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("Monitor light and dark palettes meet WCAG AA text contrast", () => {
  assert.match(css, /--surface:#F4F0EC/);
  assert.match(css, /--purple:#5d45c8/);
  assert.match(css, /--mint: #1C745D/);
  assert.match(css, /linear-gradient\(145deg,#6B55D0,#5d45c8\)/);
  assert.match(css, /--surface:#0A1931/);
  assert.match(css, /--purple:#927df5/);
  assert.ok(contrastRatio("#0A1931", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#5D45C8", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#1C745D", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#6B55D0") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#5D45C8") >= 4.5);
  assert.ok(contrastRatio("#927DF5", "#0A1931") >= 4.5);
});


test("Monitor removes the top toolbar and keeps its content resilient at narrow widths", () => {
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(responsiveShell, /\.app-shell > \.main-area > \.topbar\s*\{\s*display:none!important/s);
  assert.match(responsiveShell, /\.app-shell > \.main-area > \.content-wrap/);
  assert.match(responsiveShell, /\.content-wrap \[class\*="grid"\] > \*/);
  assert.match(responsiveShell, /overflow-wrap:anywhere/);
  assert.match(responsiveShell, /@media \(max-width:760px\)/);
  assert.match(responsiveShell, /@media \(max-width:480px\)/);
  assert.match(responsiveShell, /@media \(max-width:360px\)/);
});

test("Education Directory exposes approved EMIS names, school filters and source-verification safeguards", () => {
  const directory = readFileSync(new URL("../src/components/EducationDirectoryManager.tsx", import.meta.url), "utf8");
  assert.match(directory, /EXPECTED_EMIS_SCHOOL_COUNT=993/);
  assert.match(directory, /EXPECTED_EMIS_HIGH_SCHOOL_COUNT=323/);
  assert.match(directory, /EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT=670/);
  assert.match(directory, /value="secondary_school">High schools/);
  assert.match(directory, /value="primary_school">Primary schools/);
  assert.match(directory, /Ministry-listed school directory · existence verification/);
  assert.match(directory, /verifiedEmisEntries/);
  assert.match(directory, /Refresh approved directory/);
  assert.match(directory, /Check latest Ministry source/);
  assert.match(directory, /1,005 Ministry-listed entries/);
  assert.match(directory, /Wisdom Academy High, code 9005/);
  assert.match(directory, /current operation/);
  assert.match(directory, /993-school national summary/);
  assert.match(directory, /officialSchoolInstitutions=schoolInstitutions/);
  assert.ok(directory.includes("metadata?.existence_verified===true"));
  assert.match(directory, /sourceMismatchTotal/);
  assert.match(directory, /Only import a future replacement source/);
});
test("collapsed Monitor navigation reclaims the sidebar width and keeps the desktop dock hidden", () => {
  assert.match(responsiveShell, /\.app-shell\.app-shell-sidebar-collapsed > \.main-area\s*\{[^}]*width:calc\(100% - 76px\)!important;[^}]*margin-left:76px!important/s);
  assert.match(responsiveShell, /\.app-shell\.app-shell-sidebar-collapsed > \.sidebar\s*\{[^}]*width:76px!important/s);
  assert.match(responsiveShell, /@media \(min-width:761px\) and \(max-width:1100px\)/);
  assert.match(responsiveShell, /@media \(max-width:760px\)[\s\S]*?\.app-shell > \.main-area\s*\{[^}]*margin:0!important/s);
});

test("Monitor sidebar is a single scrollable menu with a stable footer", () => {
  assert.match(navCss, /\.sidebar > \.main-nav\s*\{[^}]*flex:\s*1 1 auto/s);
  assert.match(navCss, /overflow-y:\s*auto/);
  assert.match(navCss, /\.sidebar > \.sidebar-bottom\s*\{[^}]*flex:\s*0 0 auto/s);
  assert.doesNotMatch(app, /Workspace menu|sidebarMoreOpen/);
  assert.match(app, /aria-label="Monitor navigation"/);
});

test("Monitor floating navigation respects five-item layout and safe-area spacing", () => {
  assert.match(navCss, /grid-template-columns:\s*repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(navCss, /env\(safe-area-inset-bottom\)/);
  assert.match(app, /monitor-mobile-bottom-nav/);
  assert.match(app, /aria-controls="monitor-navigation-drawer"/);
});

test("Monitor navigation labels and workspace content cannot force horizontal overflow", () => {
  assert.match(navCss, /overflow-wrap:\s*anywhere/);
  assert.match(navCss, /\.content-wrap \[class\*="grid"\]/);
  assert.match(navCss, /min-width:\s*0;/);
  assert.match(navCss, /\.education-directory-row/);
  assert.match(navCss, /flex-wrap:\s*wrap/);
});


test("Monitor 3D finish covers input surfaces, icon wells and MIΛ controls", () => {
  for (const rule of [
    'input:not([type="checkbox"]):not([type="radio"]):not([type="range"])',
    'select,textarea',
    'inset 3px 3px 9px rgba(0,0,0,.28)',
    '.icon-button',
    '.mia-history-toggle',
    '.mia-message-avatar',
    '.mia-page .mia-compose textarea',
    'prefers-reduced-motion:reduce',
  ]) {
    assert.ok(premium.includes(rule), "Missing Monitor 3D control treatment: " + rule);
  }
});


test("Monitor loads the shared family-wide material system after the 3D foundation", () => {
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const material = readFileSync(new URL("../src/studyspace-visual-system.css", import.meta.url), "utf8");
  assert.ok(main.indexOf("import './studyspace-visual-system.css'") > main.indexOf("import './monitor-premium-3d.css'"));
  assert.match(material, /--ss-glass-blur:10px/);
  assert.match(material, /--ss-radius-card:18px/);
  assert.match(material, /--ss-neo-raised/);
});

test("Monitor keeps neumorphism dominant and glass restrained to the app chrome", () => {
  const material = readFileSync(new URL("../src/studyspace-visual-system.css", import.meta.url), "utf8");
  assert.ok(material.includes("backdrop-filter:blur(var(--ss-glass-blur)) saturate(1.22)!important"));
  assert.ok(material.includes("backdrop-filter:blur(8px) saturate(1.12)!important"));
  assert.match(material, /:root\[data-theme="light"\] \.topbar/);
  assert.match(material, /:root\[data-theme="light"\] \.sidebar/);
  assert.match(material, /\.panel,.stat-card,.settings-card/);
  assert.match(material, /prefers-reduced-transparency:reduce/);
});
