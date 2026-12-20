import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");
const identityMigration = readFileSync("supabase/migrations/20261219205446_emis_legacy_source_identity_bridge.sql", "utf8");
const sourceMismatchMigration = readFileSync("supabase/migrations/20261220173754_emis_source_mismatch_server_guard.sql", "utf8");

test("Monitor can fetch the official EMIS PDF automatically and retain manual PDF and CSV fallbacks", () => {
  assert.match(source, /import \* as pdfjs from 'pdfjs-dist'/);
  assert.match(source, /readEmisSchoolPdf/);
  assert.match(source, /pdf\.numPages/);
  assert.match(source, /school_code:row\.code\|\|null/);
  assert.match(source, /verification_status:'verified'/);
  assert.match(source, /Check latest Ministry source/);
  assert.match(source, /Upload PDF/);
  assert.match(source, /Import reconciliation CSV/);
  assert.match(source, /studyspace_institutions/);
});

test("EMIS import preserves source provenance and all published postal and contact fields", () => {
  assert.match(source, /source_title:'Eswatini Schools List 2023\/2024'/);
  assert.match(source, /source_version:'2023\/2024'/);
  assert.ok(source.includes("metadata:{...(existing?.metadata||{}),dataset:'emis_school_directory'"));
  assert.match(source, /source_year:'2023\/2024'/);
  assert.match(source, /postal_address:row\.postalAddress/);
  assert.match(source, /telephone:row\.telephone/);
  assert.match(source, /mobile_phone:row\.cellPhone/);
  assert.match(source, /postalAddress:string\|null/);
  assert.match(source, /cellPhone:string\|null/);
  assert.match(source, /xOf\(\/telephone\/i\)/);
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

test("Monitor explains the official EMIS school register source and operating-status limitation", () => {
  assert.match(source, /Check latest Ministry source/);
  assert.match(source, /993-school national summary/);
  assert.match(source, /993-school national summary/);
  assert.match(source, /2025 EMIS 16th-Day Survey reports 986 primary and secondary schools/);
  assert.match(source, /current operating status/);
  assert.doesNotMatch(source, /Convert the PDF list to CSV first/);
});

test("the PDF importer accepts only the full 993-record EMIS baseline", () => {
  assert.match(source, /EXPECTED_EMIS_SCHOOL_COUNT=993/);
  assert.match(source, /rows\.length!==EXPECTED_EMIS_SCHOOL_COUNT/);
  assert.match(source, /No records were imported/);
});

test("institution writes leave the generated normalized-name key to PostgreSQL and retain source identity", () => {
  assert.match(source, /name:institutionNameValue,institution_type:institutionType/);
  assert.ok(source.includes("name,institution_type:level,region:row.region"));
  assert.ok(source.includes("name,institution_type:type,region:regionValue"));
  assert.ok(source.includes("source_identity:row.code||null"));
  assert.ok(source.includes("source_identity:(isSchool||isCandidate)?(sourceIdentity||null):null"));
  assert.ok(source.includes("normalizeInstitutionName(name)+(row.code?' [emis:'+row.code.toLowerCase()+']':'')"));
  assert.ok(source.includes("sourceNormalizedName+' [emis:'+sourceIdentity.toLowerCase()+']"));
  assert.doesNotMatch(source, /normalized_name:[^,}]+,institution_type:/);
});

test("un-numbered official school rows are retained without inventing school codes", () => {
  assert.match(source, /looksLikeSchoolName/);
  assert.ok(source.includes("else if(values[1]&&looksLikeSchoolName){"));
  assert.match(source, /row\.code\|\|null/);
});

test("official names are searchable while present-day operating status remains explicit", () => {
  assert.match(source, /verification_status:'verified'/);
  assert.match(source, /current operating status is not individually confirmed/);
  assert.match(source, /active_status_individually_confirmed:false/);
});

test("import progress does not incorrectly label the source-verified school names as pending", () => {
  assert.match(source, /Saving all .*verified EMIS name records/);
  assert.match(source, /School names and levels are verified/);
  assert.match(source, /records\.length\+' of '\+EXPECTED_EMIS_SCHOOL_COUNT\+' official EMIS school names imported/);
  assert.match(source, /verification_status:isCandidate\?'needs_review':'pending_verification'/);
});

test("repeated PDF column headers are skipped and do not pollute school names", () => {
  assert.ok(source.includes("if(/sch\\.?\\s*code/i.test(heading)&&/sch\\.?\\s*name/i.test(heading))continue"));
  assert.ok(source.includes("const section=parseEmisSectionHeading(heading)"));
  assert.ok(source.includes("else if(values[1]&&looksLikeSchoolName){"));
});

test("unclassified private PDF entries remain in the raw unique-row total and stop the all-or-nothing import", () => {
  assert.match(source, /if\(currentOwnership==='private'&&!privateLevel\)unresolvedPrivateRows\.push/);
  assert.match(source, /educationLevel:rowEducationLevel,ownership:currentOwnership/);
  assert.match(source, /parsed\.unresolvedPrivateRows\.length>0/);
  assert.match(source, /No records were imported/);
});

test("section headings are skipped before parsing table cells so singular labels are not schools", () => {
  assert.ok(source.includes("currentOwnership=section.ownership\n        continue\n      }\n      const values=cells(line)"));
});

test("the EMIS audit CSV preserves every row and supports an explicit 993-row inclusion review", () => {
  assert.match(source, /buildEmisReconciliationCsv/);
  assert.match(source, /include_in_993_register/);
  assert.match(source, /selectedCsvRows=candidateImportMode\?candidateCsvRows:includeInRegisterIndex>=0/);
  assert.match(source, /include_in_993_register:isCandidate\?inclusionDecision:includeInRegisterIndex>=0\?true:null/);
  assert.match(source, /Download reconciliation CSV/);
  assert.match(source, /school_code:schoolCode\|\|null/);
  assert.match(source, /source_display_name:sourceDisplayNameIndex/);
  assert.match(source, /dataset:isCandidate\?'emis_school_directory_candidates'/);
  assert.match(source, /value\.replace\(\/\^\\uFEFF\/,''\)/);
});

test("EMIS school codes with three digits are preserved as four-character codes", () => {
  assert.ok(source.includes("padStart(4,\"0\")"));
  assert.ok(source.includes("padStart(4,\"0\")"));
});

test("the existing ECESWA-verified Setsembiso record is reconciled instead of duplicated", () => {
  assert.ok(source.includes("row.code==='0244'?\"Setsembiso Sebunye Bahá'í High School\":row.name.trim()"));
  assert.match(source, /source_display_name:row\.name/);
});

test("EMIS refresh preserves existing institution aliases and linked exam-centre metadata", () => {
  assert.ok(source.includes("institutionForNormalizedName(normalizedName,institutions)"));
  assert.ok(source.includes("...(existing?.metadata||{})"));
  assert.ok(source.includes("source_display_name:row.name"));
  assert.ok(source.includes("select('id,name,normalized_name,institution_type"));
});

test("the 1,006-row EMIS candidate CSV preserves every source row with a stable source identity", () => {
  assert.match(source, /source_row_id/);
  assert.match(source, /import_candidate_for_review/);
  assert.match(source, /EMIS-2023-24-/);
  assert.match(source, /rows\.map\(\(row,index\)=>/);
  assert.match(source, /sourceIdentity=schoolCode\|\|sourceRowId/);
  assert.match(source, /sourceNormalizedName\+' \[emis:'/);
});

test("the candidate import requires all 1,006 rows and keeps them needs_review", () => {
  assert.match(source, /candidateImportMode/);
  assert.match(source, /rows\.length!==1007\|\|candidateCsvRows\.length!==1006/);
  assert.match(source, /primary!==674\|\|high!==329\|\|college!==1\|\|other!==2/);
  assert.match(source, /normalizeEmisCandidateType/);
  assert.match(source, /1 college, 2 unclassified/);
  assert.match(source, /verification_status:isCandidate\?'needs_review':'pending_verification'/);
  assert.match(source, /dataset:isCandidate\?'emis_school_directory_candidates'/);
  assert.match(source, /Imported.*EMIS source candidates into the review queue/);
  assert.match(source, /No candidate is verified or published to learners until the MFA-protected finalisation RPC/);
  assert.match(source, /include_in_993_register:isCandidate\?inclusionDecision/);
});

test("same-named candidates in different regions remain separate and are not learner-verified", () => {
  assert.match(source, /generated database column/);
  assert.match(source, /generated key keeps separate EMIS source rows distinct/);
  assert.match(source, /source_normalized_name:sourceNormalizedName/);
  assert.match(source, /Do not mark verified or publish to learners/);
  assert.match(source, /active_status_individually_confirmed:false/);
});


test("EMIS normalized names are generated by the database and are unique by source identity", () => {
  assert.match(identityMigration, /GENERATED ALWAYS AS/);
  assert.ok(identityMigration.includes("metadata->>'school_code'"));
  assert.ok(identityMigration.includes("metadata->>'source_row_id'"));
  assert.ok(identityMigration.includes("metadata->>'source_identity'"));
  assert.ok(identityMigration.includes("eswatini_emis_school_list"));
  assert.ok(identityMigration.includes("emis_school_code"));
  assert.ok(identityMigration.includes("UNIQUE (country, normalized_name)"));
  assert.ok(source.includes("source_identity:row.code||null"));
  assert.ok(source.includes("source_identity:(isSchool||isCandidate)?(sourceIdentity||null):null"));
});


test("the review workbench exports all 1,006 staged candidates with existing decisions and source fields", () => {
  assert.match(source, /function buildEmisCandidateReviewCsv\(rows:Institution\[\]\)/);
  assert.match(source, /const headers=\['source_row_id','school_code','name','source_display_name','institution_type'/);
  assert.match(source, /decision===true\?'yes':decision===false\?'no':''/);
  assert.match(source, /study-space-emis-1006-row-review\.csv/);
  assert.match(source, /candidates\.length!==1006/);
  assert.match(source, /Download 1,006-row review sheet/);
});

test("an administrator can record a single EMIS row decision using the same MFA-protected batch RPC", () => {
  assert.match(source, /applyCandidateBatchDecision=async\(include:boolean,rows:Institution\[\]=filteredCandidateRows\)/);
  assert.match(source, /applyCandidateBatchDecision\(true,\[item\]\)/);
  assert.match(source, /applyCandidateBatchDecision\(false,\[item\]\)/);
  assert.match(source, /batchReviewNote\.trim\(\)\.length<5/);
  assert.match(source, /review_studyspace_emis_candidates_batch/);
  assert.match(source, /Decision: include/);
  assert.match(source, /Decision: exclude/);
  assert.match(source, /Undecided/);
});

test("EMIS review progress separates source composition from accepted-school totals", () => {
  assert.match(source, /primarySource/);
  assert.match(source, /highSource/);
  assert.match(source, /collegeSource=candidates\.filter/);
  assert.match(source, /unclassified=candidates\.filter/);
  assert.match(source, /EMIS_2024_REGION_SUMMARY/);
  assert.match(source, /candidateRegionReconciliation/);
  assert.match(source, /verifiedEmisEntries/);\n  assert.match(source, /reconciliationTotals/);\n  assert.match(source, /1,005 named EMIS entries/);
  assert.match(source, /Comparing the Ministry’s 2023 and 2024 summaries with its detailed named-school tables/);
  assert.match(source, /Summary 2023 P \/ H/);
  assert.match(source, /Summary 2024 P \/ H/);
  assert.match(source, /detailed named-school list without a year column/);
  assert.match(source, /Open the Ministry source PDF/);
  assert.match(source, /674 primary-school names/);
  assert.match(source, /328 high \/ secondary names/);
});


test("batch EMIS review only changes undecided rows while individual controls can amend a prior choice", () => {
  assert.match(source, /include_in_993_register!==true&&item\.metadata\?\.include_in_993_register!==false/);
  assert.match(source, /individual row controls to deliberately change one/);
  assert.match(source, /applyCandidateBatchDecision\(true,\[item\]\)/);
  assert.match(source, /applyCandidateBatchDecision\(false,\[item\]\)/);
});


test("the EMIS reconciliation view compares the published 2023 and 2024 summary totals against unyearmarked detailed rows",()=>{
  assert.match(source,/Hhohho',publicPrimary2023:162,publicHigh2023:73,privatePrimary2023:19,privateHigh2023:7/);
  assert.match(source,/Lubombo',publicPrimary2023:133,publicHigh2023:68,privatePrimary2023:5,privateHigh2023:3/);
  assert.match(source,/Manzini',publicPrimary2023:168,publicHigh2023:75,privatePrimary2023:38,privateHigh2023:23/);
  assert.match(source,/Shiselweni',publicPrimary2023:142,publicHigh2023:70,privatePrimary2023:2,privateHigh2023:4/);
  assert.match(source,/Summary 2023 P \/ H/);
  assert.match(source,/Summary 2024 P \/ H/);
  assert.match(source,/one detailed named-school list without a year column/);
  assert.ok(source.includes("detailed Ministry list contains 674 primary and 328 high \/ secondary names"));
  assert.match(source,/no school is excluded automatically/i);
  assert.match(source,/sourceMismatchTotal/);
  assert.match(source,/canFinalizeEmisRegister=candidateReviewCounts\.total===1006/);
});

test("a source entry explicitly named Metropolitan College is classified outside primary and high-school totals",()=>{
  assert.match(source,/normalizeEmisCandidateType/);
  assert.match(source,/normalized==='other'&&/);
  assert.match(source,/return normalized==='other'&&/);
  assert.match(source,/collegeSource=candidates\.filter/);
});


test("source reconciliation flags are preserved in the 1,006-row review export",()=>{
  assert.match(source,/source_reconciliation_status/);
  assert.match(source,/source_reconciliation_reason/);
  assert.match(source,/metadata\.source_reconciliation_status/);
  assert.match(source,/metadata\.source_reconciliation_reason/);
});

test("source mismatch candidates are excluded from bulk include/exclude groups and cannot be included individually",()=>{
  assert.match(source,/source_reconciliation_status!=='not_found_in_ministry_pdf'/);
  assert.match(source,/blockedInclude=include&&rows\.some/);
  assert.match(source,/item\.metadata\?\.source_reconciliation_status==='not_found_in_ministry_pdf'/);
  assert.match(source,/Source mismatch — not in the Ministry PDF/);
  assert.match(source,/education-directory-source-mismatch/);
  assert.match(source,/An administrator must verify it against another authoritative register before it can be included/);
});

test("source mismatch decisions must be resolved before the 993-row finalisation gate unlocks",()=>{
  assert.match(source,/sourceMismatchUndecided/);
  assert.match(source,/candidateReviewCounts\.sourceMismatchUndecided===0/);
});

test("CSV re-import preserves existing source reconciliation flags when columns are blank or absent",()=>{
  assert.match(source,/sourceReconciliationStatusIndex/);
  assert.match(source,/sourceReconciliationReasonIndex/);
  assert.match(source,/existing\?\.metadata\?\.source_reconciliation_status/);
  assert.match(source,/existing\?\.metadata\?\.source_reconciliation_reason/);
  assert.match(source,/historicalEmisSourceStatusIndex/);
  assert.match(source,/existing\?\.metadata\?\.historical_emis_source_url/);
});


test("the database batch RPC rejects include decisions for source-mismatched candidates",()=>{
  assert.match(sourceMismatchMigration,/p_include is true and exists/);
  assert.match(sourceMismatchMigration,/source_reconciliation_status' = 'not_found_in_ministry_pdf'/);
  assert.match(sourceMismatchMigration,/A source-mismatched candidate cannot be included/);
  assert.match(sourceMismatchMigration,/is_studyspace_admin/);
});

test("the database finaliser blocks unresolved source mismatches before changing any institution",()=>{
  assert.match(sourceMismatchMigration,/v_unresolved_source_mismatches/);
  assert.match(sourceMismatchMigration,/include_in_993_register' is distinct from 'false'/);
  assert.match(sourceMismatchMigration,/if v_unresolved_source_mismatches > 0 then/);
  assert.match(sourceMismatchMigration,/No institutions were changed/);
});


test("historical Ministry evidence is presented separately from current 2023/2024 register confirmation",()=>{
  assert.match(source,/Historical Ministry record: listed in the 2011 pay-code register as code 9005/);
  assert.match(source,/historical_emis_source_url/);
  assert.match(source,/does not confirm inclusion in the 2023\/2024 list or current operation/);
});
