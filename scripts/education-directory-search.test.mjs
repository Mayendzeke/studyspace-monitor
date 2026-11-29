import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");
const styles = readFileSync("src/components/EducationDirectoryManager.css", "utf8");
const locationMigration = readFileSync("supabase/migrations/20261129120000_enrich_eswatini_institution_campus_locations.sql", "utf8");
const assignmentMigration = readFileSync("supabase/migrations/20261129122000_allow_past_paper_assignment_type.sql", "utf8");
const emrcLocationMigration = readFileSync("supabase/migrations/20261129123000_add_emrc_mbabane_historical_location.sql", "utf8");
const contentStudio = readFileSync("src/components/ContentStudio.tsx", "utf8");

test("Monitor provides a visible, keyboard-submittable school and institution search button", () => {
  assert.match(manager, /<form className="education-directory-search" role="search"/);
  assert.match(manager, /setQuery\(searchInput\.trim\(\)\)/);
  assert.match(manager, /<button type="submit" className="education-directory-search-button"/);
  assert.match(manager, /Search school, college, university, town or region/);
  assert.match(styles, /\.education-directory-search-button/);
});

test("institution search indexes locality and region fields", () => {
  assert.match(manager, /item\.name,item\.institution_type,item\.region,item\.town,item\.registration_status/);
});

test("verified Mbabane campus details are recorded for UNESWA and BSA", () => {
  assert.match(locationMigration, /Mbabane Campus \(Health Sciences\)/);
  assert.match(locationMigration, /bsa training centre/i);
  assert.match(locationMigration, /Motshane, Mbabane and Manzini campuses/);
  assert.match(emrcLocationMigration, /Emergency Medical Rescue College/);
  assert.match(emrcLocationMigration, /town='Mbabane/);
});

test("published past paper assessments use their own assignment type", () => {
  assert.match(contentStudio, /assignment_type:isPastPaperAssignment\?'past_paper':'teacher_assignment'/);
  assert.match(assignmentMigration, /'past_paper'::text/);
});

test("past-paper question sets cannot be distributed before source rights are verified", () => {
  assert.match(contentStudio, /sourceExam\?\.verification_status!=='verified'\|\|!rightsAllowed/);
  assert.match(contentStudio, /cannot be distributed yet/);
});
