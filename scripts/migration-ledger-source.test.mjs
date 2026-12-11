import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const files = readdirSync("supabase/migrations").filter((name) => name.endsWith(".sql"));
const required = [
  "20261108095237_studyspace_age_gate_guardian_verification.sql",
  "20261108095954_studyspace_guardian_invitation_links.sql",
  "20261108100656_studyspace_eswatini_age_calculation.sql",
  "20261108100835_studyspace_in_person_guardian_override.sql",
  "20261108133522_studyspace_terms_v5_backend_alignment.sql",
  "20261108134824_studyspace_connected_school_homework_help_and_cron.sql",
  "20261108135554_studyspace_harden_homework_uploads_and_timer.sql",
  "20261108135646_studyspace_fix_homework_photo_extension_pattern.sql",
  "20261108140011_studyspace_terms_v6_homework_ai_disclosure.sql",
  "20261106051401_studyspace_realtime_classroom_membership.sql",
  "20261108161203_studyspace_realtime_homework_notifications.sql",
  "20261108182736_student_feedback_realtime_inbox.sql",
  "20261108190000_studyspace_guardian_verifications_verified_by_index.sql",
  "20261109012204_studyspace_age9_mia_education_terms_v7.sql",
  "20261109014303_studyspace_terms_v8_gemini_admin_provider_disclosure.sql",
  "20261109060047_studyspace_announcement_creator_index.sql",
  "20261110151719_studyspace_public_self_service_enrolment.sql",
  "20261110201714_studyspace_post_trial_access_pins.sql",
  "20261110202759_studyspace_course_profile_rpc_compatibility.sql",
  "20261110205145_studyspace_profile_setup_dismissal.sql",
  "20261110205311_studyspace_profile_country_save.sql",
  "20261111130107_studyspace_fix_auto_group_subject_aggregation.sql",
  "20261111132915_studyspace_remove_grouped_subject_having_from_auto_groups.sql",
  "20261112203306_studyspace_fix_gamification_rpc_output_ambiguity.sql",
  "20261112203307_studyspace_add_student_access_pin_fk_indexes.sql",
  "20261115192917_studyspace_complete_lab_learning_ecosystem.sql",
  "20261115194857_studyspace_harden_lab_data_security.sql",
  "20261116070440_studyspace_labs_and_document_work.sql",
  "20261116200743_allow_incomplete_learner_education_profile.sql",
  "20261117073500_studyspace_fix_learner_profile_rpc_persistence.sql",
  "20261117073929_studyspace_fix_learner_profile_rpc_persistence_reapply.sql",
  "20261124135558_central_assessment_engine_and_material_approval.sql",
  "20261124135836_assessment_late_completion_tracking.sql",
  "20261124140036_subject_workload_profiles_for_balanced_scheduler.sql",
  "20261124140241_cohort_question_versioning_and_exposure.sql",
  "20261124143115_curriculum_cross_reference_quality_pipeline.sql",
  "20261124150500_literature_text_registry.sql",
  "20261124152000_seed_eswatini_literature_registry.sql",
  "20261125130930_20261124140242_studyspace_48_hour_trial_and_terms_v9.sql",
  "20261125131811_study_material_generation_packs.sql",
  "20261125131816_practice_assessment_requests.sql",
];

const superseded = [
  "20261108115000_studyspace_age_gate_guardian_verification.sql",
  "20261108130000_studyspace_guardian_invitation_links.sql",
  "20261108133000_studyspace_eswatini_age_calculation.sql",
  "20261108140000_studyspace_in_person_guardian_override.sql",
  "20261108150000_studyspace_terms_v5_backend_alignment.sql",
  "20261108153000_studyspace_connected_school_homework_help_and_cron.sql",
  "20261108160000_studyspace_harden_homework_uploads_and_timer.sql",
  "20261108161000_studyspace_fix_homework_photo_extension_pattern.sql",
  "20261108162000_studyspace_terms_v6_homework_ai_disclosure.sql",
  "20261109031500_studyspace_age9_mia_education_terms_v7.sql",
  "20261109043000_studyspace_terms_v8_gemini_admin_provider_disclosure.sql",
  "20261109060200_studyspace_announcement_creator_index.sql",
  "20261115190000_studyspace_labs_and_document_work.sql",
];

test("migration files use applied Supabase versions and retain every applied migration", () => {
  for (const file of superseded) assert.ok(!files.includes(file), "Superseded migration version remains: " + file);
  const versions = files.map((file) => file.slice(0, 14));
  assert.equal(new Set(versions).size, versions.length, "Migration version prefixes must be unique.");
  const ledger = JSON.parse(readFileSync("supabase/migrations/applied-versions.json", "utf8"));
  const pendingVersions = (ledger.pending ?? []).map((file) => String(file).slice(0, 14));
  const expected = [...ledger.versions, ...pendingVersions].sort();
  assert.deepEqual(versions.slice().sort(), expected, "Checked-in migration files must match the source-applied ledger plus explicitly reviewed pending migrations.");
  const remoteApplied = (ledger.remoteApplied ?? []).map(String).sort();
  assert.equal(new Set(remoteApplied).size, remoteApplied.length, "Remote-only applied migration versions must be unique.");
  assert.ok(remoteApplied.every((version) => !versions.includes(version) && !pendingVersions.includes(version)), "Remote-only applied migrations must not collide with local source or pending versions.");
  assert.deepEqual(remoteApplied, [
    "20261128141533",
    "20261128141541",
    "20261128142458",
    "20261128223111",
    "20261128223121",
    "20261205222919",
    "20261208121649",
    "20261208121654",
    "20261208121700",
    "20261208122006",
    "20261208122915",
    "20261208123205",
    "20261208125144",
    "20261208130459",
    "20261208131216",
    "20261208140035",
    "20261208140412",
    "20261210171412",
    "20261210171532",
    "20261210171540",
    "20261210171546",
    "20261210173143",
    "20261210174904",
    "20261210181637",
  ], "Record actual hosted versions, including timestamp-mapped source migrations.");
  const mappings = ledger.remoteVersionMappings ?? {};
  assert.ok(Object.keys(mappings).length > 0, "The migration ledger must retain source-to-remote mappings.");
  assert.equal(new Set(Object.values(mappings)).size, Object.keys(mappings).length, "Each source migration must map to a unique remote version.");
  for (const [sourceVersion, remoteVersion] of Object.entries(mappings)) {
    assert.ok(ledger.versions.includes(sourceVersion), "Mapped source version is missing from applied versions: " + sourceVersion);
    assert.ok(remoteApplied.includes(remoteVersion), "Mapped remote version is missing from remoteApplied: " + remoteVersion);
  }
  const latestRecordedVersion = [...ledger.versions, ...remoteApplied].sort().at(-1);
  assert.equal(latestRecordedVersion, "20261210210000", "Migration source ledger must reflect the latest checked-in migration version.");
  assert.ok(pendingVersions.every((version) => version > latestRecordedVersion), "New pending migrations must follow the latest recorded migration version.");
});

const realtimeMigrations = [
  ["20261106051401_studyspace_realtime_classroom_membership.sql", "class_session_members"],
  ["20261108161203_studyspace_realtime_homework_notifications.sql", "exercise_assignments"],
  ["20261108182736_student_feedback_realtime_inbox.sql", "student_feedback"],
];

test("all Realtime publication migrations are present and idempotent", () => {
  for (const [file, table] of realtimeMigrations) {
    assert.ok(files.includes(file), "Missing Realtime migration source: " + file);
    const sql = readFileSync("supabase/migrations/" + file, "utf8");
    assert.match(sql, /\bif\s+not\s+exists\b/i, file + " must guard against duplicate publication entries.");
    assert.match(sql, /pg_publication_tables/i, file + " must inspect the current publication.");
    assert.ok(
      sql.toLowerCase().includes("alter publication supabase_realtime add table public." + table),
      file + " must publish public." + table + ".",
    );
  }
});


test("every Edge Function has checked-in source and explicit JWT configuration", () => {
  const config = readFileSync("supabase/config.toml", "utf8");
  const directories = readdirSync("supabase/functions", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"));
  for (const entry of directories) {
    const name = entry.name;
    const source = readFileSync("supabase/functions/" + name + "/index.ts", "utf8");
    assert.ok(source.trim().length > 0, "Missing Edge Function source: " + name);
    assert.match(config, new RegExp("\\[functions\\." + name + "\\]\\s*\\nverify_jwt\\s*=\\s*(true|false)"), "Missing explicit JWT configuration: " + name);
  }
});


test("Reading Room gives active learners all published books without age or education-level visibility gates", () => {
  const sql = readFileSync("supabase/migrations/20261210190000_studyspace_reading_library_all_ages.sql", "utf8");
  assert.match(sql, /status\s*=\s*'published'/i);
  assert.match(sql, /is_active_studyspace_learner\(\)/i);
  assert.match(sql, /to\s+authenticated/i);
  assert.doesNotMatch(sql, /audience_levels|audience_grades|age_min|age_max|education_level/i);
  assert.match(sql, /studyspace_book_chapters/i);
  assert.match(sql, /studyspace_book_chapter_questions/i);
});
