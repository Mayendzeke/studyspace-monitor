import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const functionsRoot = join(root, "supabase", "functions");
const functionDirectories = readdirSync(functionsRoot, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && existsSync(join(functionsRoot, entry.name, "index.ts")))
  .map(entry => entry.name);

const sources = new Map(functionDirectories.map(name => [
  name,
  readFileSync(join(functionsRoot, name, "index.ts"), "utf8"),
]));

test("learner access gates preserve accepted v8/v9 accounts and allow new v10 accounts", () => {
  const required = [
    "assessment-scheduler",
    "jaas-token",
    "lab-learning-engine",
    "mark-class-homework",
    "mia-assistant",
    "study-material-engine",
    "submit-exercise-attempt",
  ];
  for (const name of required) {
    const source = sources.get(name);
    assert.ok(source, "Missing Edge Function source: " + name);
    for (const version of ["2026-11-09-v8", "2026-11-24-v9", "2026-12-28-v10"]) {
      assert.ok(source.includes(version), name + " must preserve/accept " + version + ".");
    }
  }
});

test("all new learner and guardian flows use Terms v10 while existing consent stays valid", () => {
  const required = [
    "assessment-scheduler",
    "guardian-consent",
    "jaas-token",
    "lab-learning-engine",
    "manage-guardian-verification",
    "mark-class-homework",
    "mia-assistant",
    "study-material-engine",
    "submit-exercise-attempt",
  ];
  for (const name of required) {
    const source = sources.get(name);
    assert.ok(source, "Missing Edge Function source: " + name);
    assert.ok(source.includes("2026-12-28-v10"), name + " must accept the current Terms version.");
  }
});
