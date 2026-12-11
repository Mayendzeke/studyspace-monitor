import assert from "node:assert/strict";

const apiUrl = process.env.API_URL;
const anonKey = process.env.ANON_KEY;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

for (const [name, value] of [["API_URL", apiUrl], ["ANON_KEY", anonKey], ["SERVICE_ROLE_KEY", serviceRoleKey]]) {
  if (!value) throw new Error("Missing local Supabase environment variable: " + name);
}

async function api(path, { method = "GET", key = anonKey, token = key, body, headers = {} } = {}) {
  const response = await fetch(apiUrl + path, {
    method,
    headers: {
      apikey: key,
      Authorization: "Bearer " + token,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { response, data, text };
}

async function rpc(name, token, body = {}) {
  const result = await api("/rest/v1/rpc/" + name, { method: "POST", token, body });
  if (!result.response.ok) {
    throw new Error(name + " failed with HTTP " + result.response.status + ": " + String(result.text).slice(0, 500));
  }
  return result.data;
}

const email = "gamification-" + crypto.randomUUID() + "@example.invalid";
const password = "StudySpace-QA-" + crypto.randomUUID() + "-A9!";
let userId;

try {
  const created = await api("/auth/v1/admin/users", {
    method: "POST",
    key: serviceRoleKey,
    token: serviceRoleKey,
    body: {
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Study Space Integration Learner", preferred_name: "Integration Learner" },
    },
  });
  if (!created.response.ok || !created.data?.id) {
    throw new Error("Local Auth user creation failed with HTTP " + created.response.status + ": " + String(created.text).slice(0, 500));
  }
  userId = created.data.id;

  const now = new Date();
  const profile = await api("/rest/v1/profiles", {
    method: "POST",
    key: serviceRoleKey,
    token: serviceRoleKey,
    headers: { Prefer: "return=minimal" },
    body: {
      id: userId,
      role: "learner",
      account_status: "active",
      preferred_name: "Integration Learner",
      full_name: "Study Space Integration Learner",
      institution: "Study Space QA School",
      date_of_birth: "2000-01-01",
      terms_accepted_at: now.toISOString(),
      terms_version: "2026-11-24-v9",
      subscription_tier: null,
      subscription_expires_at: null,
      trial_started_at: new Date(now.getTime() - 60 * 60 * 1000).toISOString(),
      trial_expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  if (!profile.response.ok) {
    throw new Error("Local learner profile creation failed with HTTP " + profile.response.status + ": " + String(profile.text).slice(0, 500));
  }

  const signedIn = await api("/auth/v1/token?grant_type=password", {
    method: "POST",
    key: anonKey,
    token: anonKey,
    body: { email, password },
  });
  if (!signedIn.response.ok || !signedIn.data?.access_token || signedIn.data?.user?.id !== userId) {
    throw new Error("Local Auth password sign-in failed with HTTP " + signedIn.response.status + ": " + String(signedIn.text).slice(0, 500));
  }
  const learnerToken = signedIn.data.access_token;

  const catalogue = await rpc("get_studyspace_game_catalog", learnerToken);
  assert.equal(catalogue.length, 4, "Authenticated learner should receive two reviewed scored games and two local-only games.");

  const fullCatalogue = await rpc("get_studyspace_game_catalog_with_availability", learnerToken);
  assert.equal(fullCatalogue.length, 14, "Learner catalogue should show all active game entries with availability state.");
  const availability = new Map(fullCatalogue.map(game => [game.game_key, game.has_approved_content]));
  assert.equal(availability.get("mental_math_sprint"), true, "Approved age-eligible scored content must be available.");
  assert.equal(availability.get("the_rescue"), true, "The adult QA learner must be eligible for the approved Rescue round.");
  assert.equal(availability.get("target_24"), false, "Revision-requested content must not be marked available.");
  assert.equal(availability.get("science_sorter"), false, "Rejected content must not be marked available.");
  assert.equal(availability.get("digital_charades"), true, "Local-only games remain available without scored questions.");
  assert.ok(!JSON.stringify(fullCatalogue).includes("answer_key"), "Availability response must never expose answer material.");

  const questionRead = await api("/rest/v1/studyspace_game_questions?select=id", { token: learnerToken });
  assert.ok(questionRead.response.ok && Array.isArray(questionRead.data) && questionRead.data.length === 0,
    "Learner RLS must hide all educator-only question rows.");
  const sessionRead = await api("/rest/v1/studyspace_game_sessions?select=id", { token: learnerToken });
  assert.ok(sessionRead.response.status === 401 || sessionRead.response.status === 403,
    "Learner must not read game sessions directly.");
  const answerRead = await api("/rest/v1/studyspace_game_answer_keys?select=question_id", {
    token: learnerToken, headers: { "Accept-Profile": "private" },
  });
  assert.ok(answerRead.response.status === 401 || answerRead.response.status === 403 || answerRead.response.status === 404 || answerRead.response.status === 406 || (answerRead.response.status === 200 && Array.isArray(answerRead.data) && answerRead.data.length === 0),
    "Private answer store must not be exposed through the Data API.");

  const started = await rpc("start_studyspace_game", learnerToken, {
    p_game_key: "mental_math_sprint",
    p_client_request_id: crypto.randomUUID(),
  });
  const session = Array.isArray(started) ? started[0] : started;
  assert.ok(session?.session_id, "Game start must return an owned server-issued session.");
  assert.equal(session.game_key, "mental_math_sprint");
  assert.ok(!JSON.stringify(session.challenge).includes("answer_key"), "Challenge response must not expose its answer key.");

  const replayed = await rpc("start_studyspace_game", learnerToken, {
    p_game_key: "mental_math_sprint",
    p_client_request_id: crypto.randomUUID(),
  });
  const replaySession = Array.isArray(replayed) ? replayed[0] : replayed;
  assert.ok(replaySession?.session_id, "Replay must return a fresh server-issued session.");
  assert.notEqual(replaySession.challenge.prompt, session.challenge.prompt,
    "A replay must select a previously unused approved question while the pool has one.");

  const answer = session.challenge.prompt.includes("17 × 6 + 8") ? 110 : 67;

  const submitted = await rpc("submit_studyspace_game", learnerToken, {
    p_session_id: session.session_id,
    p_answer: answer,
    p_duration_seconds: 12,
  });
  const result = Array.isArray(submitted) ? submitted[0] : submitted;
  assert.equal(result.score, result.max_score, "Correct answer must receive the server score.");
  assert.equal(result.xp_awarded, 10, "Correct answer must receive server-awarded XP.");

  const retried = await rpc("submit_studyspace_game", learnerToken, {
    p_session_id: session.session_id,
    p_answer: answer,
    p_duration_seconds: 12,
  });
  const retryResult = Array.isArray(retried) ? retried[0] : retried;
  assert.equal(retryResult.xp_awarded, 10, "Retry must return the original award without duplicating XP.");

  const summary = await rpc("get_studyspace_gamification_summary", learnerToken);
  const summaryRow = Array.isArray(summary) ? summary[0] : summary;
  assert.equal(Number(summaryRow.total_xp), 10, "XP ledger must reflect exactly one game award.");
  assert.equal(summaryRow.level, 1, "Existing level formula must remain authoritative.");

  const badges = await rpc("get_studyspace_my_badges", learnerToken);
  assert.ok(badges.some(badge => badge.badge_key === "first_steps"), "First Steps badge must be awarded by the server.");

  const defaultVisibility = await rpc("get_studyspace_leaderboard_visibility", learnerToken);
  assert.equal(defaultVisibility, false, "Leaderboard must be hidden by default.");
  const optedIn = await rpc("set_studyspace_leaderboard_visibility", learnerToken, { p_is_visible: true });
  assert.equal(optedIn, true, "Verified adult learner must be able to opt in.");
  const visibilityAfterOptIn = await rpc("get_studyspace_leaderboard_visibility", learnerToken);
  assert.equal(visibilityAfterOptIn, true, "The adult learner's opt-in preference must persist.");
  const leaderboard = await rpc("get_studyspace_leaderboard", learnerToken);
  assert.ok(
    Array.isArray(leaderboard) && leaderboard.some(entry => entry.display_name === "Integration Learner"),
    "Opted-in adult learner should appear on the local leaderboard; received " + JSON.stringify(leaderboard),
  );
  const row = leaderboard.find(entry => entry.display_name === "Integration Learner");
  assert.deepEqual(
    Object.keys(row).sort(),
    ["institution", "level", "rank", "total_xp", "display_name"].sort(),
    "Leaderboard must return only the approved public display fields.",
  );

  console.log("Local Supabase Auth/PostgREST integration passed: authenticated catalogue, private-table denial, server-issued game session, answer verification, idempotent XP, badge award and privacy-limited opt-in leaderboard.");
} finally {
  if (userId) {
    await api("/auth/v1/admin/users/" + userId, {
      method: "DELETE",
      key: serviceRoleKey,
      token: serviceRoleKey,
    }).catch(() => {});
  }
}
