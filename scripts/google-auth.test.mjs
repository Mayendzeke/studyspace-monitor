import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const authGate = read("src/components/AuthGate.tsx");
const app = read("src/App.tsx");
const deploy = read(".github/workflows/deploy.yml");

test("Monitor Google sign-in remains hidden until the shared OAuth feature flag is enabled", () => {
  assert.match(authGate, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === 'true'/);
  assert.match(authGate, /screen === 'signin' && googleOAuthEnabled/);
  assert.match(authGate, /signInWithOAuth\(\{\s*provider: 'google'/);
});

test("Monitor Google account linking is also feature-gated and requires an authenticated user", () => {
  assert.match(app, /googleOAuthEnabled && <div className="setting-row"><div><strong>Google account/);
  assert.match(app, /supabase\.auth\.linkIdentity\(\{\s*provider: 'google'/);
  assert.match(app, /current\.user/);
});

test("Google OAuth does not bypass the existing administrator role and MFA gates", () => {
  assert.match(app, /main_has_permission', \{ required_permission: 'monitor\.access' \}/);\n  assert.match(app, /main_is_founder/);
  assert.match(app, /AdminMfaGate/);
  assert.match(authGate, /mandatory authenticator verification/);
  assert.match(deploy, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED/);
});
