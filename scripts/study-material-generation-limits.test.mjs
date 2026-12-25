import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createStudyPackModelInput,
  STUDY_PACK_MODEL_INPUT_LIMIT,
} from "../supabase/functions/study-material-engine/input-bounds.js";

const engine = readFileSync(new URL("../supabase/functions/study-material-engine/index.ts", import.meta.url), "utf8");

test("short source text is passed to the model without unnecessary truncation", () => {
  const source = "Chapter 1: Fractions. A fraction represents part of a whole.";
  const bounded = createStudyPackModelInput(source);
  assert.equal(bounded.text, source);
  assert.equal(bounded.originalLength, source.length);
  assert.equal(bounded.truncated, false);
});

test("long model input is bounded while the full original source remains stored", () => {
  const source = "A".repeat(STUDY_PACK_MODEL_INPUT_LIMIT + 5000);
  const bounded = createStudyPackModelInput(source);
  assert.equal(bounded.text.length, STUDY_PACK_MODEL_INPUT_LIMIT);
  assert.equal(bounded.originalLength, source.length);
  assert.equal(bounded.truncated, true);
  assert.ok(engine.includes("source_text:extractedText"), "the database row must retain the full extract for future evidence checks");
  assert.ok(engine.includes("source_text:modelSource.text"), "the model receives only the bounded source excerpt");
  assert.ok(engine.includes("source_text_truncated:modelSource.truncated"));
});

test("the model is told when it receives only an excerpt and must not imply full-document coverage", () => {
  assert.ok(engine.includes("when source_text_truncated is true"));
  assert.ok(engine.includes("never imply the omitted portions were read"));
  assert.ok(engine.includes("maxTokens:2000"));
});

test("generation emits stage checkpoints without logging learner ids or source document text", () => {
  for (const stage of [
    "learner_authenticated",
    "learner_profile_checked",
    "source_resource_loaded",
    "learner_subject_verified",
    "existing_pack_checked",
    "study_pack_row_prepared",
    "generation_usage_recorded",
    "provider_generation_started",
    "provider_generation_completed",
    "generated_pack_validated",
    "study_pack_saved",
  ]) assert.ok(engine.includes('traceStage("' + stage + '")'), "Missing generation checkpoint " + stage);
  assert.ok(engine.includes('console.error("[study-material-engine] generation_failed"'));
  assert.ok(!engine.includes('console.log("[study-material-engine]",learnerId'));
});
