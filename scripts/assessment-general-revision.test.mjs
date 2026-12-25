import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");

test("learners without notes receive a clearly labelled general-revision assessment", () => {
  assert.match(source, /const hasStudyMaterial=evidenceNotesText\.trim\(\)\.length>=80/);
  assert.match(source, /const provenance=hasStudyMaterial\?materialSourceMode:"general_revision"/);
  assert.match(source, /Create a clearly labelled general revision assessment/);
  assert.match(source, /source_reference must be exactly 'General subject knowledge · not teacher-provided'/);
});

test("general revision does not require quotations from uploaded notes", () => {
  assert.match(source, /const evidenceChecked=hasStudyMaterial\s*\?validateAssessmentEvidenceQuestions/);
  assert.match(source, /:parsed\.questions\.map\(\(question:any\)=>\(\{\.\.\.question,source_evidence:"",source_reference:"General subject knowledge · not teacher-provided"\}\)\)/);
});

test("learner-visible questions and instructions use the selected language", () => {
  assert.match(source, /const targetLanguage=normalizeLanguage\(language\)/);
  assert.match(source, /Write every learner-visible string in "\+targetLanguage/);
  assert.match(source, /instructions in "\+targetLanguage/);
});
