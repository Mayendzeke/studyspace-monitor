import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208130000_studyspace_game_xp_half_settlement.sql", "utf8").toLowerCase();
const submit = sql.slice(sql.indexOf("create or replace function public.submit_studyspace_game"), sql.indexOf("revoke all on function public.submit_studyspace_game"));

test("raw game XP is server-only and tied to one verified game session", () => {
  assert.match(sql, /studyspace_game_xp_raw_events/);
  assert.match(sql, /session_id uuid not null unique/);
  assert.match(sql, /raw_points integer not null check \(raw_points between 1 and 10\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.studyspace_game_xp_raw_events, public\.studyspace_game_xp_settlements from anon, authenticated/);
});

test("the cumulative 50 percent conversion is per learner, serialized and idempotent", () => {
  assert.match(sql, /hashtextextended\(p_learner_id::text \|\| ':studyspace-game-xp-half-settlement'/);
  assert.match(sql, /floor\(v_raw_total::numeric \/ 2\)/);
  assert.match(sql, /greatest\(0, v_target - v_previous\)/);
  assert.match(sql, /game-half-credit:' \|\| v_event_target::text/);
  assert.match(sql, /on conflict \(learner_id, event_key\) do nothing/);
});

test("scored submissions accumulate raw points and return only newly credited XP", () => {
  assert.match(submit, /sum\(e\.raw_points\)/);
  assert.match(submit, /studyspace_game_xp_raw_events/);
  assert.match(submit, /private\.settle_studyspace_game_xp\(v_user\)/);
  assert.match(submit, /converted_xp_awarded = v_credit_delta::integer/);
  assert.match(submit, /v_session\.converted_xp_awarded/);
  assert.doesNotMatch(submit, /insert into public\.student_xp_events/);
});
