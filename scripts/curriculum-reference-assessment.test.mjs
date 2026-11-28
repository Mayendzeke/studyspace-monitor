import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scheduler = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");
const sources = readFileSync("supabase/migrations/20261128225030_eswatini_authoritative_education_source_registry.sql", "utf8");
const upload = readFileSync("src/components/ContentStudio.tsx", "utf8");
const directory = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");

test("no-notes assessments can use verified Eswatini curriculum references without pretending to quote a syllabus", () => {
  assert.match(scheduler, /from\("curriculum_reference_registry"\)/);
  assert.match(scheduler, /from\("studyspace_curriculum_offerings"\)/);
  assert.match(scheduler, /course_name/);
  assert.match(scheduler, /profileInstitutionId/);
  assert.match(scheduler, /Official catalogue metadata only/);
  assert.match(scheduler, /eq\("verified_status","verified"\)/);
  assert.match(scheduler, /curriculumReferences/);
  assert.match(scheduler, /verified_curriculum_reference_metadata/);
  assert.match(scheduler, /source links and metadata, not the full syllabus text/);
  assert.match(scheduler, /General subject knowledge · not teacher-provided/);
  assert.match(scheduler, /gradeMatches/);
  assert.match(scheduler, /curriculumMatches/);
});

test("Eswatini source registry covers the seven ECESWA programmes and official school register", () => {
  for (const programme of ["EPC","EPSA","JC","EGCSE","IGCSE","EPCSE","LSCA"]) assert.ok(sources.includes("ECESWA " + programme));
  assert.match(sources, /SCHOOLS-LIST-2024\.pdf/);
  assert.match(sources, /examscouncil\.org\.sz/);
  assert.match(sources, /eshec\.org\.sz/);
  assert.match(sources, /learningpassport\.org/);
  assert.match(sources, /verified_status='verified'/);
  assert.match(sources, /third-party mirrors remain pending/i);
});

test("Monitor directory supports verified institutions, curriculum entries and CSV school imports", () => {
  assert.match(directory, /studyspace_institutions/);
  assert.match(directory, /studyspace_curriculum_offerings/);
  assert.match(directory, /importCsv/);
  assert.match(directory, /onConflict:'country,normalized_name'/);
  assert.match(directory, /pending_verification/);
  assert.match(directory, /SCHOOLS-LIST-2024\.pdf/);
  assert.match(directory, /ESHEC-HEI-List-Aug-2026/);
});

test("Monitor past-paper upload stores classification, year, examination authority and source metadata", () => {
  for (const field of ["uploadPaperOrigin","uploadPaperYear","uploadPaperSeries","uploadPaperNumber","uploadPaperAuthority","uploadPaperSourceUrl"]) {
    assert.ok(upload.includes(field), "Missing past-paper metadata field: " + field);
  }
  assert.match(upload, /pending_administrator_verification/);
  assert.match(upload, /metadata:paperMetadata/);
  assert.match(upload, /Official past examination/);
  assert.match(upload, /Educator-prepared paper/);
  assert.match(upload, /Source verification/);
  assert.match(upload, /verified_at/);
  assert.match(upload, /cloudPatch\.metadata=patch\.metadata/);
  assert.match(upload, /from\('studyspace_exam_papers'\)\.insert/);
  assert.match(upload, /paper_kind:paperKind/);
  assert.match(upload, /paper_storage_path:storagePath/);
  assert.match(upload, /verification_status:'pending_review'/);
  assert.match(upload, /visibility:'private'/);
  assert.match(upload, /reviewed_by/);
  assert.match(upload, /uploadPaperCopyrightStatus/);
  assert.match(upload, /rightsAllowed/);
  assert.match(upload, /licensed_for_distribution/);
  assert.match(upload, /visibility:'private'/);
  assert.match(upload, /resource_assignments/);
  assert.match(upload, /updatePaperVisibility/);
  assert.match(upload, /all_learners/);
  assert.match(upload, /assigned_learners/);
});
