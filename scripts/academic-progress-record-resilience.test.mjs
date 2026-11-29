import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/App.tsx", "utf8");
const start = source.indexOf("const loadLearnerRecord = async (learnerId:string) => {");
const end = source.indexOf("\n\n  useEffect(()=>{\n    if(!selectedRecordId)", start);
assert.ok(start >= 0 && end > start, "academic progress learner-record loader must exist");
const loader = source.slice(start, end);

test("academic progress shows available records when one supporting source is unavailable", () => {
  assert.match(loader, /const issues:string\[\]=\[\]/);
  assert.match(loader, /setAssessmentRecords\(/);
  assert.match(loader, /setRecordEvents\(/);
  assert.match(loader, /setLearningMemory\(/);
  assert.doesNotMatch(loader, /if\(failed\)throw failed/);
});

test("class-homework marks survive missing title and session lookups", () => {
  assert.match(loader, /title:definition\?\.title\|\|'Live-class homework'/);
  assert.match(loader, /sessionSubjects\.get\(definition\?\.session_id\|\|''\)\|\|'General'/);
});
