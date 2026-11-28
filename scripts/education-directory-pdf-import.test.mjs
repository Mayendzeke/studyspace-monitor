import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");

test("Monitor can import the official EMIS PDF directly instead of requiring a manual CSV conversion", () => {
  assert.match(source, /import \* as pdfjs from 'pdfjs-dist'/);
  assert.match(source, /readEmisSchoolPdf/);
  assert.match(source, /pdf\.numPages/);
  assert.match(source, /school_code:row\.code/);
  assert.match(source, /verification_status:'pending_verification'/);
  assert.match(source, /Import official PDF/);
  assert.match(source, /studyspace_institutions/);
});

test("EMIS import preserves the school source and does not import telephone numbers", () => {
  assert.match(source, /source_title:'Eswatini Schools List 2023\/2024'/);
  assert.match(source, /source_version:'2023\/2024'/);
  assert.match(source, /inkhundla:row\.inkhundla/);
  assert.match(source, /urban_rural:row\.urbanRural/);
  assert.doesNotMatch(source, /telephone:row\.|cell_phone:row\./);
});
