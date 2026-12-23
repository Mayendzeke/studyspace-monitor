import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/components/MiaStudio.tsx", import.meta.url), "utf8");
const messageRenderer = readFileSync(new URL("../src/components/MiaStudioMessageContent.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/mia-studio-premium.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("Monitor MIΛ keeps the educator tools, lesson handoff and missing-material approval workflow", () => {
  for (const activity of ["lesson", "assessment", "schedule", "worksheet", "teaching", "support", "research"]) {
    assert.ok(app.includes("'" + activity + "'") || app.includes('id: "' + activity + '"') || app.includes('id: \' ' + activity), "Expected guided educator activity " + activity);
  }
  assert.match(app, /openLessonInClassroom/);
  assert.match(app, /openHomeworkInClassroom/);
  assert.match(app, /<MissingMaterialsGenerator \/>/);
  assert.match(app, /<details className="mia-materials-disclosure">/);
  assert.match(app, /Prepare missing learner materials/);
  assert.match(app, /educator review/);
  assert.doesNotMatch(app, /mia-capabilities/);
});

test("Monitor MIΛ guided tools stay available on demand and do not crowd active conversations", () => {
  assert.match(app, /const \[toolsOpen, setToolsOpen\] = useState\(false\)/);
  assert.match(app, /className="secondary-button mia-new-chat"/);
  assert.doesNotMatch(app, /className="mia-history-new"/);
  assert.match(app, /className="secondary-button mia-tools-toggle"/);
  assert.match(app, /\(!messages\.length \|\| toolsOpen\)/);
  assert.match(app, /setToolsOpen\(false\)/);
  assert.match(app, /setToolsOpen\(true\)/);
  assert.match(css, /\.mia-guided-launch\{/);
  assert.match(css, /\.mia-chat-main-column/);
});

test("Monitor MIΛ history collapses by default on mobile and overlays the conversation on request", () => {
  assert.match(app, /const \[historyOpen, setHistoryOpen\] = useState\(\(\) => window\.matchMedia/);
  assert.match(app, /syncHistoryForViewport/);
  assert.match(app, /className="mia-history-scrim"/);
  assert.match(css, /history-collapsed\{grid-template-columns:76px minmax\(0,1fr\)/);
  assert.match(css, /@media\(max-width:900px\)/);
  assert.match(css, /position:fixed!important/);
  assert.match(css, /\.mia-workspace\.history-open \.mia-chat-history/);
});

test("Monitor MIΛ assistant responses use a safe structured message renderer", () => {
  assert.match(app, /import MiaStudioMessageContent from '\.\/MiaStudioMessageContent'/);
  assert.match(app, /<MiaStudioMessageContent content=\{item\.content\}\/\s*>/);
  assert.doesNotMatch(messageRenderer, /dangerouslySetInnerHTML/);
  assert.match(messageRenderer, /parsed\.protocol === "https:" \|\| parsed\.protocol === "http:"/);
  for (const feature of ["monitor-mia-md-heading", "monitor-mia-md-table-wrap", "monitor-mia-code-block", "monitor-mia-flowchart-wrap"]) {
    assert.ok(messageRenderer.includes(feature), "Expected structured message feature " + feature);
    assert.ok(css.includes(feature), "Expected visual styling for " + feature);
  }
});

test("Monitor MIΛ keeps the anchored composer and compact mobile workspace without page overflow", () => {
  assert.match(css, /\.mia-workspace\.mia-chat-workspace\{/);
  assert.match(css, /\.mia-message-list\{/);
  assert.match(css, /\.mia-compose\{/);
  assert.match(css, /\.mia-materials-disclosure/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(app, /mia-studio-premium\.css/);
});
