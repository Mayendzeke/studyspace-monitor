import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");

test("queued practice requests override a global language preference for SiSwati subjects", () => {
  assert.match(source, /const language=\/si\\s\*swati\/i\.test\(String\(subject\.name\)\)\?"SiSwati":normalizeLanguage\(request\.language\)/);
  assert.match(source, /language:\/si\\s\*swati\/i\.test\(String\(subject\.name\)\)\?"SiSwati":normalizeLanguage\(body\.language\|\|language\)/);
});

test("weekly, monthly and quarterly scheduled assessments use the subject language", () => {
  assert.match(source, /const itemLanguage=\/si\\s\*swati\/i\.test\(String\(item\.subject_name\)\)\?"SiSwati":language/);
  assert.match(source, /translatedAssessmentInstructions\(itemLanguage\)/);
  assert.match(source, /itemQuestionCount,assessmentTopic,[\s\S]*?itemLanguage,material\.sourceMode/);
  assert.match(source, /\.eq\("language",itemLanguage\)/);
  assert.match(source, /language:itemLanguage/);
});

test("question-bank cohort exposure is separated by subject language", () => {
  assert.match(source, /item\.subject_name,itemLanguage\]/);
});
