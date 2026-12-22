import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/components/OperationsCenterPage.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261204225923_monitor_enterprise_operations_data_plane.sql", import.meta.url), "utf8");
const staffIdentity = readFileSync(new URL("../supabase/migrations/20261204230123_monitor_staff_profile_identity.sql", import.meta.url), "utf8");
const staffGuard = readFileSync(new URL("../supabase/migrations/20261204230150_monitor_founder_staff_role_guard.sql", import.meta.url), "utf8");
const activationGuard = readFileSync(new URL("../supabase/migrations/20261204230300_monitor_enforce_active_staff_identity.sql", import.meta.url), "utf8");
const staffFunction = readFileSync(new URL("../supabase/functions/manage-monitor-staff/index.ts", import.meta.url), "utf8");
const accessPage = readFileSync(new URL("../src/components/AccessControlPage.tsx", import.meta.url), "utf8");
const telemetryMigration = readFileSync(new URL("../supabase/migrations/20261204230436_monitor_live_telemetry_bi_finance_hr.sql", import.meta.url), "utf8");
const departmentMigration = readFileSync(new URL("../supabase/migrations/20261204230554_monitor_department_workspaces.sql", import.meta.url), "utf8");
const telemetryHardening = readFileSync(new URL("../supabase/migrations/20261204230824_monitor_telemetry_input_hardening.sql", import.meta.url), "utf8");
const founderInheritance = readFileSync(new URL("../supabase/migrations/20261204231020_monitor_founder_permission_inheritance.sql", import.meta.url), "utf8");
const infrastructureMigration = readFileSync(new URL("../supabase/migrations/20261204231312_monitor_infrastructure_metrics.sql", import.meta.url), "utf8");
const integrationMigration = readFileSync(new URL("../supabase/migrations/20261205060743_monitor_real_integrations_ai_telemetry.sql", import.meta.url), "utf8");
const telemetryReadScope = readFileSync(new URL("../supabase/migrations/20261205061520_monitor_platform_telemetry_read_scope.sql", import.meta.url), "utf8");
const allAiTelemetry = readFileSync(new URL("../supabase/migrations/20261205061839_monitor_all_ai_provider_telemetry.sql", import.meta.url), "utf8");
const momoFinanceBridge = readFileSync(new URL("../supabase/migrations/20261205062653_monitor_momo_finance_ledger_bridge.sql", import.meta.url), "utf8");
const financeProtection = readFileSync(new URL("../supabase/migrations/20261205062718_monitor_finance_verified_receipt_protection.sql", import.meta.url), "utf8");
const subscriptionIncomeGuard = readFileSync(new URL("../supabase/migrations/20261205064456_monitor_subscription_income_server_guard.sql", import.meta.url), "utf8");
const subscriptionCategoryGuard = readFileSync(new URL("../supabase/migrations/20261205064558_monitor_finance_subscription_category_guard.sql", import.meta.url), "utf8");
const financeEntitlements = readFileSync(new URL("../supabase/migrations/20261205064808_monitor_finance_subscription_entitlements.sql", import.meta.url), "utf8");
const financeReconciliation = readFileSync(new URL("../supabase/migrations/20261205064900_monitor_finance_payment_audit_reconciliation.sql", import.meta.url), "utf8");
const verifiedEventMatch = readFileSync(new URL("../supabase/migrations/20261205065117_monitor_finance_verified_event_match.sql", import.meta.url), "utf8");
const verifiedActorMatch = readFileSync(new URL("../supabase/migrations/20261205065155_monitor_finance_verified_actor_match.sql", import.meta.url), "utf8");
const refundControls = readFileSync(new URL("../supabase/migrations/20261205065530_monitor_finance_founder_refund_controls.sql", import.meta.url), "utf8");
const learnerAccountFunction = readFileSync(new URL("../supabase/functions/manage-learner-account/index.ts", import.meta.url), "utf8");
const sharedAiTelemetry = readFileSync(new URL("../supabase/functions/_shared/ai-telemetry.ts", import.meta.url), "utf8");
const integrationFunction = readFileSync(new URL("../supabase/functions/monitor-enterprise-integrations/index.ts", import.meta.url), "utf8");
const deployWorkflow = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
const backupWorkflow = readFileSync(new URL("../.github/workflows/backup.yml", import.meta.url), "utf8");
const storageBackupScript = readFileSync(new URL("../scripts/backup-storage.mjs", import.meta.url), "utf8");
const storageRestoreScript = readFileSync(new URL("../scripts/restore-storage.mjs", import.meta.url), "utf8");
const backupRunbook = readFileSync(new URL("../docs/BACKUP_RECOVERY.md", import.meta.url), "utf8");
const preMfaRoleCheck = readFileSync(new URL("../supabase/migrations/20261205070846_monitor_founder_pre_mfa_access_check.sql", import.meta.url), "utf8");
const founderIdentityMigration = readFileSync(new URL("../supabase/migrations/20261205083300_monitor_founder_identity_independent_of_mfa.sql", import.meta.url), "utf8");

test("department accounts enter Monitor through database-backed RBAC", () => {
  assert.match(app, /main_has_active_monitor_role/);
  assert.match(app, /main_is_founder/);
  assert.match(preMfaRoleCheck, /main_has_active_monitor_role/);
  assert.match(preMfaRoleCheck, /p\.account_status='active'/);
  assert.match(preMfaRoleCheck, /permission\.permission_key='monitor\.access'/);
  assert.doesNotMatch(preMfaRoleCheck, /aal2/);
  assert.match(founderIdentityMigration, /r\.role_key='founder_ceo'/);
  assert.match(founderIdentityMigration, /profile\.role='admin'/);
  assert.doesNotMatch(founderIdentityMigration, /jwt\(\)->>'aal'/);
  assert.match(app, /setAdminName\('Mr Zwane'\)/);
  assert.match(app, /main_is_founder/);
  assert.match(app, /isFounder \|\| item\.label === 'Operations Center'/);
  assert.match(app, /page === 'Operations Center' && <OperationsCenterPage \/>/);
  assert.match(app, /isFounder && page === 'Access control'/);
  assert.match(app, /if \(!isFounder && next !== 'Operations Center'\) return/);
});

test("Operations Center has real module permission checks and persistent records", () => {
  for (const module of ["security", "telemetry", "reliability", "infrastructure", "ai", "analytics", "finance", "hr", "deployments", "recovery", "integrations"]) {
    assert.ok(page.includes("key: '" + module + "'"), "missing module " + module);
  }
  assert.match(page, /main_has_permission/);
  assert.match(page, /from\('monitor_operations_records'\)/);
  assert.match(page, /\.insert\(/);
  assert.match(page, /GitHub Actions/);
  assert.match(page, /platform audit feed/);
  assert.match(page, /Module access is checked by database RPCs and RLS/);
});

test("database operations records are module-scoped and audited", () => {
  assert.match(migration, /alter table public\.monitor_operations_records enable row level security/i);
  assert.match(migration, /monitor_operations_records_read/);
  assert.match(migration, /monitor_operations_records_insert/);
  assert.match(migration, /monitor_operations_records_update/);
  assert.match(migration, /monitor_operations_records_delete/);
  assert.match(migration, /monitor_operations_audit_write/);
  assert.match(migration, /revoke all on function public\.main_has_permission\(text\) from public,anon/i);
});

test("Monitor sidebar uses grouped destinations and a single mobile More drawer", () => {
  assert.match(app, /<nav className="main-nav"/);
  assert.match(app, /monitor-mobile-bottom-nav/);
  assert.match(app, /aria-label="Monitor navigation"/);
  for (const group of ["HOME","PEOPLE","ACADEMICS","INSIGHTS","MESSAGES","ADMIN"]) assert.ok(app.includes('title:"'+group+'"'), "Missing navigation group: "+group);
  assert.match(app, /aria-controls="monitor-navigation-drawer"/);
  assert.doesNotMatch(app, /sidebar-utility-row|sidebar-more-button|Workspace menu/);
  assert.match(app, /className="desktop-sidebar-toggle monitor-sidebar-panel-toggle"/);
  assert.match(app, /<PanelLeftClose size=\{18\}/);
  assert.match(app, /aria-label="Close navigation"/);
  assert.match(app, /<ChevronLeft size=\{20\}/);
  assert.doesNotMatch(app, /className="desktop-sidebar-toggle sidebar-bottom-toggle"/);
  assert.match(css, /\.app-shell\.app-shell-sidebar-collapsed \.brand-copy/);
  assert.match(css, /@media\(max-width:760px\)/);
});

test("Founder controls staff invitations, role changes and account activation", () => {
  assert.match(staffIdentity, /'staff'::text/);
  assert.match(staffGuard, /target_profile_role is distinct from 'staff'/);
  assert.match(staffGuard, /Only the active Founder can assign department roles/);
  assert.match(activationGuard, /profile\.account_status='active'/);
  assert.match(staffFunction, /main_is_founder/);
  assert.match(staffFunction, /getAuthenticatorAssuranceLevel/);
  assert.match(staffFunction, /inviteUserByEmail/);
  assert.match(staffFunction, /monitor_staff_account_deactivated/);
  assert.match(accessPage, /manage-monitor-staff/);
  assert.match(accessPage, /Invite and activate staff/);
  assert.match(accessPage, /Deactivate/);
});

test("Live SOC ingestion, telemetry, AI health, BI, Finance and HR are backed by database sources", () => {
  assert.match(telemetryMigration, /monitor_bridge_audit_event/);
  assert.match(telemetryMigration, /monitor_client_telemetry/);
  assert.match(telemetryMigration, /monitor_capture_client_telemetry/);
  assert.match(telemetryMigration, /monitor_ai_health_summary/);
  assert.match(telemetryMigration, /monitor_bi_summary/);
  assert.match(telemetryMigration, /monitor_finance_entries/);
  assert.match(telemetryMigration, /monitor_hr_staff_records/);
  assert.match(page, /<TelemetryPanel \/>/);
  assert.match(page, /<ReliabilityPanel \/>/);
  assert.match(page, /monitor_platform_job_runs/);
  assert.match(page, /monitor_platform_reliability_events/);
  assert.match(page, /<AiHealthPanel canManage=\{canManage\} \/>/);
  assert.match(page, /<BusinessIntelligencePanel \/>/);
  assert.match(page, /<FinanceLedgerPanel canManage=\{canManage\} \/>/);
  assert.match(page, /<HrStaffPanel canManage=\{canManage\} \/>/);
  assert.match(page, /<InfrastructurePanel \/>/);
});

test("All department roles have a scoped Operations Center workspace", () => {
  for (const module of ["operations", "support", "schools", "content", "growth", "commercial"]) {
    assert.ok(page.includes("key: '" + module + "'"), "missing department workspace " + module);
  }
  assert.match(departmentMigration, /monitor_operations_records_module_check/);
  assert.match(departmentMigration, /main_has_permission\('commercial.manage'\)/);
  assert.match(departmentMigration, /main_has_permission\('support.view'\)/);
});

test("Founder has every current and future permission while telemetry remains low-risk", () => {
  assert.match(founderInheritance, /cross join public\.main_permissions/);
  assert.match(founderInheritance, /main_permissions_founder_default_grant/);
  assert.match(telemetryHardening, /Unknown Monitor route/);
  assert.match(telemetryHardening, /safe_detail := case p_event_type/);
  assert.match(telemetryHardening, /Runtime exception/);
  assert.doesNotMatch(telemetryHardening, /values\(auth\.uid\(\),p_event_type,p_route,p_duration_ms,nullif/);
});

test("Infrastructure workspace reads real aggregate PostgreSQL metrics", () => {
  assert.match(infrastructureMigration, /monitor_infrastructure_summary/);
  assert.match(infrastructureMigration, /pg_database_size/);
  assert.match(infrastructureMigration, /pg_stat_database/);
  assert.match(infrastructureMigration, /pg_stat_activity/);
  assert.match(page, /monitor_infrastructure_summary/);
  assert.match(page, /Buffer cache hit/);
  assert.match(page, /Active DB sessions/);
  assert.match(page, /Provider infrastructure metrics/);
});

test("Provider credentials are Vault-backed and integrations report only verified provider data", () => {
  assert.match(integrationMigration, /vault\.create_secret/);
  assert.match(integrationMigration, /vault\.update_secret/);
  assert.match(integrationMigration, /monitor_get_integration_secret/);
  assert.match(integrationMigration, /service_role/);
  assert.match(integrationFunction, /monitor_store_integration_secret/);
  assert.match(integrationFunction, /analytics\/endpoints\/metrics/);
  assert.match(integrationFunction, /analytics\/endpoints\/logs/);
  assert.match(integrationFunction, /database\/backups/);
  assert.ok(integrationFunction.includes('"/actions/workflows/"+workflow+"/dispatches'));
  assert.match(integrationFunction, /workflow="deploy\.yml"/);
  assert.match(integrationFunction, /workflow="backup\.yml"/);
  assert.match(integrationFunction, /main_is_founder/);
  assert.match(integrationFunction, /crypto_box_seal/);
  assert.match(integrationFunction, /configure_backup/);
  assert.match(integrationFunction, /backupSecretsConfigured/);
  assert.match(integrationFunction, /currentLevel !== "aal2"/);
  assert.doesNotMatch(integrationFunction, /console\.log\([^\n]*token/i);
});

test("AI health telemetry records real request outcomes without learner identifiers", () => {
  assert.match(integrationMigration, /monitor_ai_provider_events/);
  assert.match(integrationMigration, /monitor_ai_provider_summary/);
  assert.match(integrationMigration, /duration_ms/);
  assert.match(integrationMigration, /fallback_used/);
  assert.doesNotMatch(integrationMigration, /actor_id uuid/);
  assert.match(integrationMigration, /return new;/);
  assert.match(integrationMigration, /security-relevant audit stream/);
});

test("GitHub deployment dispatch can deploy a verified commit SHA", () => {
  assert.match(deployWorkflow, /workflow_dispatch:/);
  assert.match(deployWorkflow, /target_sha/);
  assert.match(deployWorkflow, /inputs\.target_sha/);
  assert.match(deployWorkflow, /monitor-enterprise-integrations/);
});

test("SOC contains security-relevant audit events rather than every routine product event", () => {
  assert.match(integrationMigration, /event_key !~/);
  assert.match(integrationMigration, /account_enrolled/);
  assert.match(integrationMigration, /password_reset/);
  assert.match(integrationMigration, /security-relevant audit stream/);
  assert.match(page, /Incident & security records/);
});

test("Disaster recovery creates encrypted database and Storage backups from live project sources", () => {
  assert.match(backupWorkflow, /schedule:/);
  assert.match(backupWorkflow, /SUPABASE_DB_URL/);
  assert.match(backupWorkflow, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(backupWorkflow, /BACKUP_AGE_RECIPIENT/);
  assert.match(backupWorkflow, /supabase db dump/);
  assert.match(backupWorkflow, /auth_and_vault\.sql/);
  assert.match(backupWorkflow, /SHA256SUMS/);
  assert.match(backupWorkflow, /age --recipient/);
  assert.match(backupWorkflow, /retention-days: 7/);
  assert.match(backupWorkflow, /contents: write/);
  assert.match(backupWorkflow, /gh release create/);
  assert.match(backupWorkflow, /split -b 1800M/);
  assert.match(backupRunbook, /ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated/);
  assert.match(backupRunbook, /ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated/);
  assert.match(backupRunbook, /ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated/);
  assert.match(integrationFunction, /backupReleases/);
  assert.match(integrationFunction, /releaseMatchesLatestRun/);
  assert.match(integrationFunction, /backupPublished/);
  assert.match(page, /Encrypted recovery releases/);
  assert.match(storageBackupScript, /storage\/v1\/bucket/);
  assert.match(storageBackupScript, /storage\/v1\/object\/list/);
  assert.match(storageBackupScript, /storage\/v1\/object/);
  assert.match(storageRestoreScript, /expectedProjectRef\s*=\s*"ndzdyjlufxlnkdktgntr"/);
  assert.match(storageRestoreScript, /Refusing Storage restore/);
  assert.match(storageRestoreScript, /x-upsert/);
  assert.match(storageRestoreScript, /file_size_limit/);
  assert.match(page, /Encrypted GitHub Releases/);
  assert.match(page, /check_recovery/);
  assert.match(page, /run_backup/);
});

test("Telemetry department can read only the platform log stream it is assigned", () => {
  assert.match(telemetryReadScope, /main_has_permission\('telemetry\.view'\)/);
  assert.match(telemetryReadScope, /check_type='logs'/);
  assert.match(integrationFunction, /check_platform_logs/);
  assert.match(integrationFunction, /check_infrastructure/);
  assert.match(integrationFunction, /analytics\/endpoints\/logs/);
  assert.match(page, /Supabase server & platform logs/);
  assert.match(page, /monitor_client_telemetry/);
});

test("AI health telemetry covers every active provider execution path without learner content", () => {
  for (const functionName of ["mia-assistant","mia-monitor-assistant","generate-homework","generate-lesson-recap","lab-learning-engine","study-material-engine","process-homework-fallbacks"]) {
    assert.ok(allAiTelemetry.includes("'" + functionName + "'"), "missing telemetry function " + functionName);
    const source = readFileSync(new URL("../supabase/functions/" + functionName + "/index.ts", import.meta.url), "utf8");
    assert.match(source, /recordProviderEvent|recordAiProviderEvent/);
  }
  assert.match(sharedAiTelemetry, /duration_ms/);
  assert.match(sharedAiTelemetry, /fallback_used/);
  assert.doesNotMatch(sharedAiTelemetry, /actor_id|prompt|response_text/i);
});

test("Verified MTN MoMo subscription audits create immutable real finance income entries", () => {
  assert.match(learnerAccountFunction, /learner_subscription_activated/);
  assert.match(learnerAccountFunction, /payment_transaction_reference/);
  assert.match(momoFinanceBridge, /monitor_sync_verified_subscription_payment/);
  assert.match(momoFinanceBridge, /payment_amount_emalangeni/);
  assert.match(momoFinanceBridge, /payment_reference/);
  assert.match(momoFinanceBridge, /'Subscription income'/);
  assert.match(momoFinanceBridge, /on conflict do nothing/);
  assert.match(financeProtection, /not like 'momo:%'/);
  assert.match(subscriptionCategoryGuard, /lower\(btrim\(category\)\) not like '%subscription%'/);
  assert.match(financeEntitlements, /monitor_finance_subscription_summary/);
  assert.match(financeReconciliation, /unverified_active_assignments/);
  assert.match(verifiedEventMatch, /payment_reference/);
  assert.match(verifiedEventMatch, /payment_transaction_reference/);
  assert.match(verifiedEventMatch, /p.student_id/);
  assert.match(verifiedActorMatch, /payment_verified_by/);
  assert.match(verifiedActorMatch, /e.actor_id/);
  assert.match(refundControls, /main_is_founder/);
  assert.match(refundControls, /documented reason/);
  assert.match(page, /Refunds require Founder approval/);
  assert.match(page, /Active plans without payment audit/);
  assert.match(page, /Verified MTN MoMo payment events/);
  assert.match(page, /Verified MTN MoMo receipts are immutable/);
  assert.match(page, /Verified subscription receipts will appear automatically/);
});
