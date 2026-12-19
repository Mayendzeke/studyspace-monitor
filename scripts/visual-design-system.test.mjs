import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const navCss = readFileSync(new URL("../src/navigation-experience.css", import.meta.url), "utf8");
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


test("Monitor topbar, headings and controls wrap at narrow widths instead of overlapping", () => {
  assert.match(css, /Cross-screen layout hardening/);
  assert.match(css, /\.topbar\s*\{[^}]*height:auto/s);
  assert.match(css, /\.topbar-actions\s*\{[^}]*flex-wrap:wrap/s);
  assert.match(css, /\.toolbar-context strong\s*\{[^}]*white-space:normal/s);
  assert.match(css, /\.welcome-row,\.panel-heading\s*\{[^}]*flex-wrap:wrap/s);
  assert.match(css, /overflow-wrap:anywhere/);
  assert.match(css, /@media\(max-width:480px\)/);
});

test("Education Directory exposes the complete EMIS school baseline and a high-school-only filter", () => {
  const directory = readFileSync(new URL("../src/components/EducationDirectoryManager.tsx", import.meta.url), "utf8");
  assert.match(directory, /EXPECTED_EMIS_SCHOOL_COUNT=993/);
  assert.match(directory, /EXPECTED_EMIS_HIGH_SCHOOL_COUNT=323/);
  assert.match(directory, /EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT=670/);
  assert.match(directory, /value="secondary_school">High schools/);
  assert.match(directory, /Import from official source \(all 993 schools\)/);
  assert.match(directory, /remainingHighSchoolNames/);
  assert.match(directory, /counts above are current directory entries, not a claim that they have all been matched or re-verified/);
  assert.match(directory, /full official EMIS register has been imported and reconciled/);
  assert.match(directory, /detailed Ministry tables contain 1,006 source candidates, while the summary states 993/);
  assert.match(directory, /officialSchoolInstitutions=schoolInstitutions\.filter/);
  assert.match(directory, /officialSchoolInstitutions\.length\?officialSchoolInstitutions:nonCandidateSchoolInstitutions/);
  assert.match(directory, /primarySchoolRows=rows\.filter\(row=>row\.educationLevel==='primary_school'\)/);
  assert.match(directory, /highSchoolRows=rows\.filter\(row=>row\.educationLevel==='secondary_school'\)/);
  assert.match(directory, /primarySchoolRows!==EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT/);
  assert.match(directory, /highSchoolRows!==EXPECTED_EMIS_HIGH_SCHOOL_COUNT/);
  assert.match(directory, /No records were imported/);
  assert.match(directory, /import_candidate_for_review/);
  assert.match(directory, /Imported.*EMIS source candidates into the review queue/);
  assert.match(directory, /No candidate is verified or published to learners until the MFA-protected finalisation RPC/);
  assert.match(directory, /finalize_studyspace_emis_national_register/);
  assert.match(directory, /nonCandidateSchoolInstitutions/);
  assert.match(directory, /schoolCoverage=officialSchoolInstitutions.length\?officialSchoolInstitutions:nonCandidateSchoolInstitutions/);
  assert.match(directory, /EMIS source candidates awaiting review/);
  assert.match(directory, /verification_status:isCandidate/);
  assert.match(directory, /item\.metadata\?\.dataset===/);
  assert.match(directory, /disabled=\{busy\|\|item\.metadata\?\.dataset===/);
  assert.match(directory, /including '\+highSchoolRows\+' high schools and '\+primarySchoolRows\+'/);
});


test("collapsed Monitor navigation preserves the available content width", () => {
  assert.match(css, /\.app-shell\.app-shell-sidebar-collapsed > \.main-area\s*\{\s*width:calc\(100% - 76px\)/);
  assert.match(css, /@media\(max-width:760px\)\s*\{\s*\.app-shell\.app-shell-sidebar-collapsed > \.main-area \{ width:100%; \}/);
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
