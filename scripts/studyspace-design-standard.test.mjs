import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const brandStyles = readFileSync(new URL("../src/brand-home-link.css", import.meta.url), "utf8");
const appStyles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const standard = readFileSync(new URL("../STUDYSPACE_DEVELOPMENT_STANDARD.md", import.meta.url), "utf8");
const pullRequest = readFileSync(new URL("../.github/pull_request_template.md", import.meta.url), "utf8");

test("Monitor keeps the official home brand and account profile in the sidebar", () => {
  assert.ok(app.includes('className="monitor-brand-home-link"'));
  assert.ok(app.includes('className="monitor-sidebar-profile"'));
  assert.ok(app.includes("Go to Study Space Monitor home"));
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.doesNotMatch(app, /topbar-brand-home|monitor-top-profile-button|monitor-sidebar-notifications/);
  assert.ok(app.includes("<NotificationCenter />"));
  assert.ok(app.includes("<NotificationPreferencesPanel />"));
  assert.ok(appStyles.includes(".app-shell .brand-home-link .brand-logo-image"));
  assert.ok(brandStyles.includes(".brand-home-link:focus-visible"));
});

test("the uniform Study Space visual standard is part of the repository release process", () => {
  assert.ok(standard.includes("Mandatory design and experience rule"));
  assert.ok(standard.includes("Every development change, bug fix, refactor, integration, and upgrade"));
  assert.ok(pullRequest.includes("STUDYSPACE_DEVELOPMENT_STANDARD.md"));
  assert.ok(pullRequest.includes("Desktop and mobile layouts have been checked"));
  assert.ok(pullRequest.includes("Light and dark themes have been checked"));
});
