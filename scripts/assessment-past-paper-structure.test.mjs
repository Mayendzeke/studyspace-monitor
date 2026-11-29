import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");

test("MIΛ retrieves only approved, rights-cleared official papers for the learner's subject", () => {
  assert.match(source, /from\("studyspace_exam_papers"\)[\s\S]*?eq\("paper_kind","past_examination"\)/);
  assert.match(source, /eq\("verification_status","approved"\)\.in\("copyright_status",allowedPaperRights\)/);
  assert.match(source, /gradeMatches\(paper\.grade_or_form,profile\.grade\)/);
  assert.match(source, /same\(paper\.course_name,profile\.course\)/);
});

test("MIΛ learns structural patterns from approved interactive paper questions", () => {
  assert.match(source, /from\("exercise_sets"\)[\s\S]*?eq\("review_status","approved"\)\.eq\("is_published",true\)/);
  assert.match(source, /from\("exercise_questions"\)[\s\S]*?select\("exercise_set_id,question_type,points,topic"\)/);
  assert.match(source, /Observed question-type distribution/);
  assert.match(source, /Total marks represented in the approved sample/);
  assert.match(source, /Common topic labels/);
});

test("original MIΛ questions use past-paper structure without copying historical questions", () => {
  assert.match(source, /examStructureGuidance:string=""/);
  assert.match(source, /Do not copy or closely paraphrase past-paper questions, answers, or marking schemes/);
  assert.match(source, /verified_past_paper_structure:examStructureGuidance/);
  assert.match(source, /material\.examStructureGuidance/);
  assert.match(source, /create new questions and never reproduce the source paper/);
});
