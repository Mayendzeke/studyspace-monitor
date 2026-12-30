import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261204223214_main_monitor_rbac_foundation.sql", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const accessControl = readFileSync(new URL("../src/components/AccessControlPage.tsx", import.meta.url), "utf8");
const staffFunction = readFileSync(new URL("../supabase/functions/manage-monitor-staff/index.ts", import.meta.url), "utf8");

test("Study Space Monitor defines a permission registry and assignable department roles", () => {
  for (const table of ["main_roles", "main_permissions", "main_role_permissions", "main_user_roles"]) {
    assert.match(migration, new RegExp("create table if not exists public\\." + table));
  }
  for (const role of ["founder_ceo", "coo", "cto", "security_officer", "devops", "support", "finance", "hr", "data_analytics", "ai_engineer", "school_success", "content_team", "marketing", "sales", "compliance"]) {
    assert.ok(migration.includes("('" + role + "'"), "role must be registered: " + role);
  }
});

test("Study Space Monitor authorizes actions through backend permission checks", () => {
  assert.match(migration, /create or replace function public\.main_has_permission/);
  assert.match(migration, /auth\.jwt\(\)->>'aal'/);
  assert.match(migration, /errcode='42501'/);
  assert.match(migration, /create policy main_user_roles_manage[\s\S]*main_has_permission\('roles\.manage'\)/);
  assert.match(migration, /create or replace function public\.main_bootstrap_founder[\s\S]*auth\.role\(\).*service_role/);
  assert.match(migration, /Only the active Founder can assign Founder access/);
});

test("Study Space Monitor dashboard launchers navigate only to implemented workspaces", () => {
  for (const page of ["Learners", "Today's Session", "Learning materials", "Content Studio", "Academic progress", "Subscriptions"]) {
    assert.ok(app.includes("navigate('" + page + "')") || app.includes('navigate("' + page + '")'), "workspace launcher must navigate to " + page);
  }
  assert.match(app, /STUDY SPACE MONITOR · OVERVIEW/);
  assert.doesNotMatch(app, /Sparkles|✨/);
  assert.match(app, /Study Space Monitor/);
});

test("Study Space Monitor keeps its neumorphic light and dark theme across responsive layouts", () => {
  assert.match(css, /--raised:/);
  assert.match(css, /data-theme='dark'/);
  assert.match(css, /\.command-workspaces-grid/);
  assert.match(css, /max-width:760px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(manifest, /name: 'Study Space Monitor'/);
});

test("Monitor staff invitations show actionable validation and account-conflict messages", () => {
  assert.match(accessControl, /typeof response\.clone === 'function'/);
  assert.doesNotMatch(accessControl, /context instanceof Response/);
  assert.match(accessControl, /new URL\(window\.location\.pathname,\s*window\.location\.origin\)/);
  assert.match(accessControl, /Enter a valid work email address/);
  assert.match(accessControl, /Learner and Founder accounts cannot be converted into staff accounts/);
  assert.match(accessControl, /role\.role_key!==['"]founder_ceo['"]/);
  assert.match(staffFunction, /new URL\(configuredOrigin\)\.origin/);
  assert.match(staffFunction, /safeRedirectTo = target\.toString\(\)/);
  assert.match(staffFunction, /ACCOUNT_ALREADY_REGISTERED/);
  assert.match(staffFunction, /INVALID_REDIRECT/);
  assert.match(staffFunction, /Learner and Founder accounts cannot be converted into staff accounts/);
});
