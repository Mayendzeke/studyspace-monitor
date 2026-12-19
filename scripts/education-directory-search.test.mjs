import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");
const styles = readFileSync("src/components/EducationDirectoryManager.css", "utf8");
const locationMigration = readFileSync("supabase/migrations/20261129012205_enrich_eswatini_institution_campus_locations.sql", "utf8");
const assignmentMigration = readFileSync("supabase/migrations/20261129012257_allow_past_paper_assignment_type.sql", "utf8");
const emrcLocationMigration = readFileSync("supabase/migrations/20261129012804_fix_emrc_normalized_name.sql", "utf8");
const categoryMigration = readFileSync("supabase/migrations/20261129012945_correct_eshec_tvet_categories.sql", "utf8");
const contentStudio = readFileSync("src/components/ContentStudio.tsx", "utf8");

test("Monitor provides a visible, keyboard-submittable school and institution search button", () => {
  assert.match(manager, /<form className="education-directory-search" role="search"/);
  assert.match(manager, /setQuery\(searchInput\.trim\(\)\)/);
  assert.match(manager, /<button type="submit" className="education-directory-search-button"/);
  assert.match(manager, /Search school, college, university, town or region/);
  assert.match(styles, /\.education-directory-search-button/);
});

test("ownership filters distinguish private from non-private EMIS schools", () => {
  assert.match(manager, /ownershipFilter==='private'&&String\(item\.metadata\?\.ownership\|\|'\'\)\.trim\(\)\.toLowerCase\(\)==='private'/);
  assert.match(manager, /ownershipFilter==='non_private'&&String\(item\.metadata\?\.ownership\|\|'\'\)\.trim\(\)\.toLowerCase\(\)==='non_private'/);
  assert.match(manager, /<option value="non_private">Non-private \/ public<\/option>/);
});

test("institution search indexes locality and region fields", () => {
  assert.match(manager, /item\.name,item\.institution_type,item\.region,item\.town,item\.postal_address,item\.telephone,item\.mobile_phone,item\.registration_status/);
  assert.match(manager, /JSON\.stringify\(item\.metadata\|\|\{\}\)/);
});

test("verified Mbabane campus details are recorded for UNESWA and BSA", () => {
  assert.match(locationMigration, /Mbabane Campus \(Health Sciences\)/);
  assert.match(locationMigration, /bsa training centre/i);
  assert.match(locationMigration, /Motshane, Mbabane and Manzini campuses/);
  assert.match(emrcLocationMigration, /Emergency Medical Rescue College/);
  assert.match(emrcLocationMigration, /town='Mbabane/);
});

test("TVET institutions use the official ESHEC TVET category", () => {
  assert.match(categoryMigration, /eswatini college of technology \(ecot\)/);
  assert.match(categoryMigration, /eswatini cooperative development college \(ecodec\)/);
  assert.match(categoryMigration, /simavsheq/);
  assert.match(categoryMigration, /institution_type='tvet'/);
});

test("published past paper assessments use their own assignment type", () => {
  assert.match(contentStudio, /assignment_type:isPastPaperAssignment\?'past_paper':'teacher_assignment'/);
  assert.match(contentStudio, /sourceExam\?\.origin==='official_past_exam'/);
  assert.match(assignmentMigration, /'past_paper'::text/);
});

test("past-paper question sets cannot be distributed before source rights are verified", () => {
  assert.match(contentStudio, /sourceExam\?\.verification_status!=='verified'\|\|!rightsAllowed/);
  assert.match(contentStudio, /cannot be distributed yet/);
});
