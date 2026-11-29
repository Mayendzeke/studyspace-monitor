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

test("EMIS import preserves region and school level from the official section headings", () => {
  assert.match(source, /currentRegion/);
  assert.match(source, /currentEducationLevel/);
  assert.match(source, /currentOwnership/);
  assert.match(source, /region:row\.region/);
  assert.match(source, /institution_type:level/);
  assert.match(source, /education_level:level/);
  assert.match(source, /ownership:row\.ownership/);
});

test("Monitor explains that the official EMIS PDF can be uploaded directly and is historical", () => {
  assert.match(source, /Upload the PDF directly/);
  assert.match(source, /no CSV conversion is needed/);
  assert.match(source, /historical baseline/);
  assert.match(source, /latest Ministry register/);
  assert.doesNotMatch(source, /Convert the PDF list to CSV first/);
});
