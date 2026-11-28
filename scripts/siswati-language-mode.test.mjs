import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mia = readFileSync("supabase/functions/mia-assistant/index.ts", "utf8");
const scheduler = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");
const chat = readFileSync("src/components/MiaChat.tsx", "utf8");

test("MIΛ activates a strict SiSwati-only mode for SiSwati learning activity", () => {
  assert.match(mia, /siswatiActivityPattern/);
  assert.match(mia, /STRICT SISWATI ACTIVITY MODE IS ACTIVE/);
  assert.match(mia, /every learner-facing word in SiSwati/i);
  assert.match(mia, /learningLanguage: siswatiActivity \? "SiSwati"/);
});

test("assessment generation keeps every learner-visible field in SiSwati", () => {
  assert.match(scheduler, /STRICT SISWATI-ONLY ASSESSMENT MODE/);
  assert.match(scheduler, /question prompts, multiple-choice options, matching pairs/);
  assert.match(scheduler, /source_evidence as an exact excerpt in the original language/);
});

test("MIΛ chat UI changes guidance and composer controls into SiSwati", () => {
  assert.match(chat, /function isSiSwatiActivity/);
  assert.match(chat, /setSiswatiMode\(isSiSwatiActivity\(value\)\)/);
  assert.match(chat, /Buyela eStudySpace/);
  assert.match(chat, /Bhalela MIΛ ngaloko lokufundzako/);
  assert.match(chat, /Kusetjentiswa ekufundzeni kuphela/);
});
