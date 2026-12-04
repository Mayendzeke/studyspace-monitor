import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/components/OperationsCenterPage.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261205000100_monitor_enterprise_operations_data_plane.sql", import.meta.url), "utf8");

test("department accounts enter Monitor through database-backed RBAC", () => {
  assert.match(app, /main_has_permission', \{ required_permission: 'monitor\.access' \}/);
  assert.match(app, /main_is_founder/);
  assert.match(app, /isFounder \|\| item\.label === 'Operations Center'/);
  assert.match(app, /page === 'Operations Center' && <OperationsCenterPage \/>/);
  assert.match(app, /isFounder && page === 'Access control'/);
  assert.match(app, /if \(!isFounder && next !== 'Operations Center'\) return/);
});

test("Operations Center has real module permission checks and persistent records", () => {
  for (const module of ["security", "telemetry", "infrastructure", "ai", "analytics", "finance", "hr", "deployments", "recovery", "integrations"]) {
    assert.ok(page.includes("key: '" + module + "'"), "missing module " + module);
  }
  assert.match(page, /main_has_permission/);
  assert.match(page, /from\('monitor_operations_records'\)/);
  assert.match(page, /\.insert\(/);
  assert.match(page, /GitHub Actions/);
  assert.match(page, /platform audit feed/);
  assert.match(page, /Module access is checked by database RPCs and RLS/);
});

test("database operations records are module-scoped and audited", () => {
  assert.match(migration, /alter table public\.monitor_operations_records enable row level security/i);
  assert.match(migration, /monitor_operations_records_read/);
  assert.match(migration, /monitor_operations_records_insert/);
  assert.match(migration, /monitor_operations_records_update/);
  assert.match(migration, /monitor_operations_records_delete/);
  assert.match(migration, /monitor_operations_audit_write/);
  assert.match(migration, /revoke all on function public\.main_has_permission\(text\) from public,anon/i);
});

test("Monitor sidebar follows the Student fixed-logo, three-dot and bottom-toggle interaction", () => {
  assert.match(app, /sidebar-utility-row/);
  assert.match(app, /sidebar-more-button/);
  assert.match(app, /sidebar-bottom-toggle/);
  assert.match(app, /brand-home-link/);
  assert.match(css, /\.app-shell\.app-shell-sidebar-collapsed \.brand-copy/);
  assert.match(css, /\.sidebar-more-popover/);
  assert.match(css, /\.sidebar-bottom-toggle/);
  assert.match(css, /@media\(max-width:760px\)/);
});
