import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/components/OperationsCenterPage.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Operations Center is visible only to the Founder permission holder", () => {
  assert.match(app, /item\.label!=='Operations Center'\|\|canManageRoles/);
  assert.match(app, /page === 'Operations Center' && canManageRoles && <OperationsCenterPage \/>/);
  assert.match(app, /labels:\["Overview","Operations Center"/);
});

test("Operations Center uses read-only checks against existing Study Space data", () => {
  for (const table of ["profiles", "study_sessions", "audit_events", "student_timetable_entries", "exercise_assignments", "main_roles", "main_permissions"]) {
    assert.ok(page.includes("from('" + table + "')"), "missing read-only probe for " + table);
  }
  assert.match(page, /head: true/);
  assert.match(page, /Read-only checks against the current Study Space database/);
  assert.match(page, /not yet connected/);
  assert.match(page, /Integration pending/);
  assert.match(page, /does not expose secrets, mutate records or bypass Row Level Security/);
});

test("Operations Center remains responsive and uses existing neumorphic tokens", () => {
  assert.match(css, /\.operations-probe-grid/);
  assert.match(css, /\.operations-integration-grid/);
  assert.match(css, /@media\(max-width:760px\).*operations-probe-grid/s);
});
