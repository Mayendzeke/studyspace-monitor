import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const source = read("supabase/functions/mia-assistant/index.ts");
const scheduler = read("supabase/functions/assessment-scheduler/index.ts");
const provider = read("supabase/functions/mia-assistant/provider.ts");
const assessmentProvider = read("supabase/functions/assessment-scheduler/ai-provider.ts");

test("MIΛ rejects legacy direct test-generation requests and routes learners to Study & Exams", () => {
  assert.match(source, /body\.action === "generate_topic_test"/);
  assert.match(source, /return json\(410/);
  assert.match(source, /central assessment engine creates, saves, marks and tracks/);
  assert.doesNotMatch(source, /if \(action === "generate_topic_test"\)/);
  assert.doesNotMatch(source, /mia_topic_test/);
});

test("the central scheduler validates registered subjects and creates stored learner assessments", () => {
  assert.match(scheduler, /subjects\.find/);
  assert.match(scheduler, /generateQuestions/);
  assert.match(scheduler, /multiple_choice/);
  assert.match(scheduler, /true_false/);
  assert.match(scheduler, /short_answer/);
  assert.match(scheduler, /fill_blank/);
  assert.match(scheduler, /matching/);
  assert.match(scheduler, /exercise_questions/);
  assert.match(scheduler, /exercise_answer_keys/);
  assert.match(scheduler, /assignment_type:"practice"/);
  assert.match(scheduler, /assignment_type:"scheduled_assessment"/);
  assert.match(scheduler, /normalizeAssessmentDifficulty/);
  assert.match(scheduler, /status:"processing"/);
  assert.match(scheduler, /claimError\?\.code==="23505"/);
  assert.match(scheduler, /retry_practice_request/);
  assert.match(scheduler, /limit\(batchSize\)/);
  assert.match(scheduler, /dueCandidates\.slice\(0,1\)/);
  assert.match(scheduler, /status:"scheduled",updated_at:new Date\(\)\.toISOString\(\)/);
  assert.match(scheduler, /staleGeneratedBefore/);
});

test("MIΛ learning replies stay bounded and keep the configured provider fallback", () => {
  assert.match(source, /maximum 1200 characters/);
  assert.match(provider, /Math\.min\(3000/);
  assert.match(provider, /MIΛ’s primary learning model was temporarily unavailable/);
  assert.match(assessmentProvider, /GEMINI_MODEL = "gemini-3.8-flash"/);
  assert.match(assessmentProvider, /GEMMA_MODEL = "@cf\/google\/gemma-4-26b-a4b-it"/);
  assert.match(assessmentProvider, /generateWithFallback/);
  assert.doesNotMatch(assessmentProvider, /Qwen 3\.8/);
});
