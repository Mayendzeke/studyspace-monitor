import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const endpoint = readFileSync("supabase/functions/fetch-emis-school-directory/index.ts", "utf8");
const manager = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");
const workflow = readFileSync(".github/workflows/deploy.yml", "utf8");

test("official EMIS retrieval uses a fixed Ministry PDF URL and never accepts arbitrary URLs", () => {
  assert.match(endpoint, /const EMIS_SOURCE_URL = "https:\/\/www\.emis\.co\.sz\/wp-content\/uploads\/2025\/04\/SCHOOLS-LIST-2024\.pdf"/);
  assert.match(endpoint, /MAX_PDF_BYTES/);
  assert.match(endpoint, /source\.arrayBuffer\(\)/);
  assert.match(endpoint, /application\/pdf/);
  assert.doesNotMatch(endpoint, /body\.url|body\.sourceUrl/);
});

test("official source retrieval requires an authenticated active MFA administrator", () => {
  assert.match(endpoint, /auth\.getUser\(token\)/);
  assert.match(endpoint, /getAuthenticatorAssuranceLevel\(token\)/);
  assert.match(endpoint, /assurance\.currentLevel !== "aal2"/);
  assert.match(endpoint, /actor\?\.role !== "admin"/);
  assert.match(endpoint, /actor\?\.account_status !== "active"/);
  assert.match(endpoint, /Access-Control-Allow-Origin/);
});

test("Monitor offers a one-click source fetch and keeps manual PDF and CSV fallbacks", () => {
  assert.match(manager, /importOfficialEmisPdf/);
  assert.match(manager, /functions\.invoke\('fetch-emis-school-directory'/);
  assert.match(manager, /Import from official source/);
  assert.match(manager, /Upload PDF/);
  assert.match(manager, /Import CSV/);
});

test("the deployment workflow type-checks the official EMIS fetch Edge Function", () => {
  assert.match(workflow, /deno check supabase\/functions\/fetch-emis-school-directory\/index\.ts/);
});

test("the directory UI pages all institutions beyond the 1,000-row API limit", () => {
  assert.match(manager, /\.range\(0,999\)/);
  assert.match(manager, /\.range\(1000,1999\)/);
  assert.match(manager, /setInstitutions\(\[\.\.\.\(a\.data\|\|\[\]\),\.\.\.\(a2\.data\|\|\[\]\)\]\)/);
});
