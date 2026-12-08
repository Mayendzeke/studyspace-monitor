import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql=readFileSync("supabase/migrations/20261208140000_studyspace_annual_school_awards.sql","utf8").toLowerCase();
const ui=readFileSync("src/components/AnnualSchoolAwardsManager.tsx","utf8");

test("annual awards snapshot the top five learners per verified Eswatini school at the 19 December cutoff",()=>{
  assert.match(sql,/row_number\(\) over \(\s*partition by e\.school_institution_id/);
  assert.match(sql,/order by e\.xp_total_snapshot desc/);
  assert.match(sql,/make_timestamptz\(p_year,12,19,23,59,59,'africa\/mbabane'\)/);
  assert.match(sql,/award_rank <= 5/);
  assert.match(sql,/verified_emis_schools/);
  assert.match(sql,/v_verified_school_count < 993/);
  assert.ok(sql.includes("if v_code !~ '^[A-F0-9]{20}$' then"));
});

test("the award schedule and prize benefits match the agreed 20 December policy",()=>{
  assert.match(sql,/5 22 19-30 12 \*/);
  assert.match(sql,/when r\.award_rank = 5 then 100 else 50 end/);
  assert.match(sql,/when 1 then 6 when 2 then 3 when 3 then 1 else 0 end/);
  assert.match(sql,/award_expires_at/);
});

test("QR codes are hashed, account-bound, expiring and single-use",()=>{
  assert.match(sql,/gen_random_bytes\(16\)/);
  assert.match(sql,/md5\(v_code\)/);
  assert.match(sql,/code_expires_at > v_now/);
  assert.match(sql,/redeemed_at is null/);
  assert.match(sql,/v_award\.learner_id <> v_actor/);
  assert.match(sql,/award_expires_at > v_now/);
  assert.match(sql,/revoke all on public\.studyspace_annual_school_awards from anon, authenticated/);
});

test("Monitor exposes the annual award run, school completeness gate and QR redemption",()=>{
  assert.match(ui,/run_studyspace_annual_school_awards/);
  assert.match(ui,/993/);
  assert.match(ui,/redeem_studyspace_annual_school_award/);
  assert.match(ui,/BarcodeDetector/);
  assert.match(ui,/20-character one-time code/);
});

test("profile XP, awards and avatars are shared only after an explicit learner opt-in",()=>{
  assert.match(sql,/set_studyspace_leaderboard_visibility/);
  assert.match(sql,/get_studyspace_friend_public_details/);
  assert.match(sql,/is_visible = true/);
  assert.match(sql,/studyspace_avatars_visible_profiles_read/);
  assert.match(sql,/avatar_path else null/);
});
/i);
});

test("the award schedule and prize benefits match the agreed 20 December policy",()=>{
  assert.match(sql,/5 22 19-30 12 \*/);
  assert.match(sql,/when r\.award_rank = 5 then 100 else 50 end/);
  assert.match(sql,/when 1 then 6 when 2 then 3 when 3 then 1 else 0 end/);
  assert.match(sql,/award_expires_at/);
});

test("QR codes are hashed, account-bound, expiring and single-use",()=>{
  assert.match(sql,/gen_random_bytes\(16\)/);
  assert.match(sql,/md5\(v_code\)/);
  assert.match(sql,/code_expires_at > v_now/);
  assert.match(sql,/redeemed_at is null/);
  assert.match(sql,/v_award\.learner_id <> v_actor/);
  assert.match(sql,/award_expires_at > v_now/);
  assert.match(sql,/revoke all on public\.studyspace_annual_school_awards from anon, authenticated/);
});

test("Monitor exposes the annual award run, school completeness gate and QR redemption",()=>{
  assert.match(ui,/run_studyspace_annual_school_awards/);
  assert.match(ui,/993/);
  assert.match(ui,/redeem_studyspace_annual_school_award/);
  assert.match(ui,/BarcodeDetector/);
  assert.match(ui,/20-character one-time code/);
});

test("profile XP, awards and avatars are shared only after an explicit learner opt-in",()=>{
  assert.match(sql,/set_studyspace_leaderboard_visibility/);
  assert.match(sql,/get_studyspace_friend_public_details/);
  assert.match(sql,/is_visible = true/);
  assert.match(sql,/studyspace_avatars_visible_profiles_read/);
  assert.match(sql,/avatar_path else null/);
});

test("school and institution details in peer discovery are hidden unless the learner opts in",()=>{
  assert.match(sql,/create or replace function public\.get_studyspace_friend_suggestions/);
  assert.match(sql,/create or replace function public\.search_studyspace_learners/);
  assert.match(sql,/case when coalesce\(pref\.is_visible,false\) then coalesce\(p\.institution,''\) else '' end/);
  assert.match(sql,/case when coalesce\(pref\.is_visible,false\) then coalesce\(p\.institution_type,''\) else '' end/);
});
