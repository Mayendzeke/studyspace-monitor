import test from "node:test";
import assert from "node:assert/strict";
import { validateAssessmentEvidenceQuestions } from "../supabase/functions/assessment-scheduler/question-evidence.js";

const notes = [
  "The Girl Who Borrowed the Stars",
  "Chapter 2: The 1.37-Second Pulse",
  "Amara recorded three ten-minute data logs, noting the exact time, compass bearing, elevation angle and ambient temperature.",
  "Her science teacher taught that excited guesses are cheap and repeatable measurements are gold.",
  "The next morning, Amara explained that the signal was narrowband and repeated every 1.37 seconds before stopping at 9:15 PM.",
  "She and Daniel checked local flight paths, reviewed satellite pass predictions and asked whether any nearby wireless equipment had been installed.",
  "Chapter 3: Patterns in the Noise",
  "Every fourth pulse was slightly taller than the three before it, and then the pattern reset.",
  "Amara and Daniel compared their raw files with public background sky-survey noise profiles.",
  "The signal showed almost no Doppler drift over forty minutes.",
  "Amara asked journalist Peter Kamau not to publish until they had hard proof because the signal was not yet confirmed.",
].join("\n");

const validQuestions = [
  {
    question_type:"short_answer",
    prompt:"Which exact measurement details—time, compass bearing, elevation angle and ambient temperature—did Amara record in her data logs?",
    answer:"The exact time, compass bearing, elevation angle and ambient temperature.",
    source_evidence:"noting the exact time, compass bearing, elevation angle and ambient temperature",
    source_reference:"Chapter 2: The 1.37-Second Pulse",
  },
  {
    question_type:"multiple_choice",
    prompt:"What was the repeated pulse pattern in Amara's signal?",
    options:["Every second pulse was taller","Every fourth pulse was taller","The pulses became steadily weaker","The pulses occurred at random"],
    answer:"Every fourth pulse was taller",
    source_evidence:"Every fourth pulse was slightly taller than the three before it",
    source_reference:"Chapter 3: Patterns in the Noise",
  },
  {
    question_type:"true_false",
    prompt:"Amara and Daniel compared their raw radio files with public sky-survey noise profiles.",
    options:["True","False"],
    answer:"True",
    source_evidence:"compared their raw files with public background sky-survey noise profiles",
    source_reference:"Chapter 3: Patterns in the Noise",
  },
  {
    question_type:"short_answer",
    prompt:"Why did Amara ask Peter Kamau to delay publishing a story about the signal?",
    answer:"The signal had not been confirmed and they still needed hard proof.",
    source_evidence:"not to publish until they had hard proof because the signal was not yet confirmed",
    source_reference:"Chapter 3: Patterns in the Noise",
  },
];

test("accepts a complete new assessment grounded in a real uploaded passage", () => {
  const result=validateAssessmentEvidenceQuestions(validQuestions,notes,4);
  assert.equal(result.length,4);
  assert.ok(result.every(question=>notes.toLowerCase().includes(question.source_evidence.toLowerCase())));
});

test("accepts evidence with harmless punctuation and line-break differences", () => {
  const result=validateAssessmentEvidenceQuestions([{
    ...validQuestions[0],
    source_evidence:"noting the exact time, compass bearing, elevation angle, and ambient temperature",
  }],notes,1);
  assert.equal(result.length,1);
});

test("rejects a plausible but unrelated question even when it cites a real quote", () => {
  assert.throws(()=>validateAssessmentEvidenceQuestions([{
    question_type:"short_answer",
    prompt:"What is the quadratic formula and when should it be used?",
    answer:"…",
    source_evidence:"noting the exact time, compass bearing, elevation angle and ambient temperature",
    source_reference:"Chapter 2: The 1.37-Second Pulse",
  }],notes,1),/does not appear to test the topic/);
});

test("rejects invented evidence and fabricated source references", () => {
  assert.throws(()=>validateAssessmentEvidenceQuestions([{
    ...validQuestions[0],
    source_evidence:"The quadratic formula solves second degree equations using a discriminant",
  }],notes,1),/exact excerpt/);
  assert.throws(()=>validateAssessmentEvidenceQuestions([{
    ...validQuestions[0],
    source_reference:"Chapter 99: The Hidden Formula",
  }],notes,1),/section that is not present/);
});

test("rejects missing evidence, short source text and wrong question counts", () => {
  assert.throws(()=>validateAssessmentEvidenceQuestions([{
    prompt:"Define a linear equation.",
    answer:"…",
    source_reference:"Chapter 2",
  }],notes,1),/exact excerpt/);
  assert.throws(()=>validateAssessmentEvidenceQuestions(validQuestions,"short",4),/not contain enough readable source text/);
  assert.throws(()=>validateAssessmentEvidenceQuestions([],notes,1),/exactly the requested number/);
});
