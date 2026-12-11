import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261211190000_studyspace_peer_privacy_and_connection_integrity.sql",
  "utf8",
);

test("peer connection UPDATE grants protect participant identity and pair keys", () => {
  assert.match(
    migration,
    /revoke\s+update\s*\(\s*id\s*,\s*requester_id\s*,\s*addressee_id\s*,\s*created_at\s*,\s*pair_high\s*,\s*pair_low\s*\)\s+on\s+table\s+public\.student_connections\s+from\s+authenticated/i,
  );
  assert.match(
    migration,
    /grant\s+update\s*\(\s*status\s*,\s*updated_at\s*\)\s+on\s+table\s+public\.student_connections\s+to\s+authenticated/i,
  );
});

test("only the pending recipient can respond and accepted requests require both peers eligible", () => {
  assert.match(migration, /addressee_id\s*=\s*\(select\s+auth\.uid\(\)\)[\s\S]*?status\s*=\s*'pending'/i);
  assert.match(migration, /status\s+in\s*\('accepted',\s*'rejected'\)/i);
  assert.match(migration, /status\s*=\s*'rejected'[\s\S]*?private\.studyspace_peer_chat_eligible\(requester_id\)/i);
});

test("leaderboard visibility cannot be enabled without separate eligibility", () => {
  assert.match(migration, /if\s+v_visible\s+and\s+not\s+private\.studyspace_leaderboard_eligible\(v_user\)\s+then/i);
  assert.match(migration, /coalesce\(p_is_visible,\s*false\)/i);
});

test("friend public details are limited to visible eligible learners and bounded batches", () => {
  assert.match(migration, /cardinality\(p_learner_ids\)\s*>\s*24/i);
  assert.match(migration, /pref\.is_visible\s+is\s+true/i);
  assert.match(migration, /private\.studyspace_leaderboard_eligible\(p\.id\)/i);
  assert.match(migration, /p\.id\s*<>\s*\(select\s+auth\.uid\(\)\)/i);
});

test("peer search requires an eligible caller and filters ineligible targets", () => {
  assert.match(migration, /private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\)/i);
  assert.match(migration, /private\.studyspace_peer_chat_eligible\(p\.id\)/i);
  assert.match(migration, /extract\(year from age\(timezone\('Africa\/Mbabane', now\(\)\)::date, caller\.date_of_birth\)\) >= 9/i);
  assert.match(migration, /extract\(year from age\(timezone\('Africa\/Mbabane', now\(\)\)::date, p\.date_of_birth\)\) >= 9/i);
  assert.match(migration, /limit\s+15/i);
});


const ageGateMigration = readFileSync(
  "supabase/migrations/20261211210000_studyspace_peer_chat_minimum_age_nine.sql",
  "utf8",
);

test("shared peer-chat eligibility enforces Eswatini-local age 9+ and guardian approval", () => {
  assert.match(ageGateMigration, /create\s+or\s+replace\s+function\s+private\.studyspace_peer_chat_eligible\(p_learner\s+uuid\)/i);
  assert.match(ageGateMigration, /security\s+definer/i);
  assert.match(ageGateMigration, /set\s+search_path\s*=\s*''/i);
  assert.match(ageGateMigration, /timezone\('Africa\/Mbabane',\s*pg_catalog\.now\(\)\)::date/i);
  assert.match(ageGateMigration, /extract\([\s\S]*?pg_catalog\.age\([\s\S]*?p\.date_of_birth\s*\)\s*\)\s*>=\s*9/i);
  assert.match(ageGateMigration, /approval_status\s*=\s*'approved'/i);
  assert.match(ageGateMigration, /consent_given\s*=\s*true/i);
  assert.match(ageGateMigration, /verified_at\s+is\s+not\s+null/i);
});


test("message attachment storage reads require the same live participant authorization", () => {
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+direct_message_attachments_participant_read\s+on\s+storage\.objects/i);
  assert.match(ageGateMigration, /public\.can_message_studyspace_user\(m\.recipient_id\)/i);
  assert.match(ageGateMigration, /public\.can_message_studyspace_user\(m\.sender_id\)/i);
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+studyspace_group_attachment_read\s+on\s+storage\.objects/i);
  assert.match(ageGateMigration, /public\.studyspace_group_peer_eligible\(\(select auth\.uid\(\)\)\)/i);
});

test("notification content and idempotency fields are immutable to authenticated clients", () => {
  assert.match(ageGateMigration, /revoke\\s+insert,\\s*update,\\s*delete\\s+on\\s+table\\s+public\\.studyspace_notifications\\s+from\\s+authenticated/i);
  assert.match(ageGateMigration, /revoke\\s+insert\\s*\\([\\s\\S]*?event_key[\\s\\S]*?read_at\\s*\\)\\s+on\\s+table\\s+public\\.studyspace_notifications\\s+from\\s+authenticated/i);
  assert.match(ageGateMigration, /revoke\\s+update\\s*\\([\\s\\S]*?event_key[\\s\\S]*?read_at\\s*\\)\\s+on\\s+table\\s+public\\.studyspace_notifications\\s+from\\s+authenticated/i);
  assert.match(ageGateMigration, /grant\\s+update\\s*\\(\\s*read_at\\s*\\)\\s+on\\s+table\\s+public\\.studyspace_notifications\\s+to\\s+authenticated/i);
});


test("friend-request pair keys are generated server-side and constrained to participants", () => {
  assert.match(ageGateMigration, /create\s+or\s+replace\s+function\s+public\.set_studyspace_connection_pair_keys/i);
  assert.match(ageGateMigration, /new\.pair_low\s*:=\s*least\(new\.requester_id,\s*new\.addressee_id\)/i);
  assert.match(ageGateMigration, /new\.pair_high\s*:=\s*greatest\(new\.requester_id,\s*new\.addressee_id\)/i);
  assert.match(ageGateMigration, /before\s+insert\s+on\s+public\.student_connections/i);
  assert.match(ageGateMigration, /alter\s+column\s+pair_low\s+set\s+not\s+null/i);
  assert.match(ageGateMigration, /alter\s+column\s+pair_high\s+set\s+not\s+null/i);
  assert.match(ageGateMigration, /add\s+constraint\s+student_connections_pair_keys_match_participants/i);
  assert.match(ageGateMigration, /pair_low\s*=\s*least\(requester_id,\s*addressee_id\)/i);
  assert.match(ageGateMigration, /pair_high\s*=\s*greatest\(requester_id,\s*addressee_id\)/i);
});


test("group rosters and message receipts exclude peers who fail the shared eligibility gate", () => {
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+studyspace_group_members_view/i);
  assert.match(ageGateMigration, /private\.studyspace_peer_chat_eligible\(learner_id\)/i);
  assert.match(ageGateMigration, /create\s+or\s+replace\s+function\s+public\.get_studyspace_group_members/i);
  assert.match(ageGateMigration, /private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\)/i);
  assert.match(ageGateMigration, /private\.studyspace_peer_chat_eligible\(p\.id\)/i);
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+studyspace_group_receipts_view/i);
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+studyspace_group_receipts_write/i);
  assert.match(ageGateMigration, /drop\s+policy\s+if\s+exists\s+studyspace_group_receipts_update/i);
});


test("group roster and receipt reads require an eligible viewer", () => {
  const roster = ageGateMigration.slice(
    ageGateMigration.indexOf("create policy studyspace_group_members_view"),
    ageGateMigration.indexOf("drop policy if exists studyspace_group_receipts_update"),
  );
  const receipts = ageGateMigration.slice(
    ageGateMigration.indexOf("create policy studyspace_group_receipts_view"),
    ageGateMigration.indexOf("drop policy if exists studyspace_group_receipts_write"),
  );
  assert.match(roster, /private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\)/i);
  assert.match(roster, /private\.studyspace_peer_chat_eligible\(learner_id\)/i);
  assert.match(receipts, /private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\)/i);
  assert.match(receipts, /public\.is_studyspace_group_member\(gm\.group_id,\s*\(select auth\.uid\(\)\)\)/i);
});


test("group-based presence visibility requires eligible viewer and target", () => {
  const presence = ageGateMigration.slice(
    ageGateMigration.indexOf("create policy studyspace_user_presence_read"),
    ageGateMigration.indexOf("-- Notifications are created by the private SECURITY DEFINER emitter"),
  );
  assert.match(presence, /private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\)/i);
  assert.match(presence, /private\.studyspace_peer_chat_eligible\(user_id\)/i);
  assert.match(presence, /public\.can_message_studyspace_user\(user_id\)/i);
});


test("public friend profile details require an eligible caller", () => {
  const profileDetails = ageGateMigration.slice(
    ageGateMigration.indexOf("create or replace function public.get_studyspace_friend_public_details"),
    ageGateMigration.indexOf("-- Pair keys are used by the unique-pair index"),
  );
  assert.match(profileDetails, /if not private\.studyspace_peer_chat_eligible\(\(select auth\.uid\(\)\)\) then\s+return;/i);
  assert.match(profileDetails, /pref\.is_visible is true/i);
  assert.match(profileDetails, /private\.studyspace_leaderboard_eligible\(p\.id\)/i);
});
