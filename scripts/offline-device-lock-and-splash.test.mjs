import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Monitor splash keeps the fog background and raises the rounded-square logo tile before cap drawing", () => {
  const css = read("src/styles.css");
  const refinementAt = css.lastIndexOf("Splash refinement: the rounded logo tile itself");
  assert.ok(refinementAt >= 0, "the revised single-tile splash sequence must exist");
  const refinement = css.slice(refinementAt);
  assert.match(css, /background:radial-gradient\(ellipse at 50% 42%,rgba\(119,100,222/);
  assert.match(refinement, /\.studyspace-splash-logo-stage::before,[\s\S]*?content:none!important/);
  assert.match(refinement, /studyspace-logo-colour\{[\s\S]*?animation:studyspace-logo-tile-rise/);
  assert.match(refinement, /@keyframes studyspace-logo-tile-rise/);
  assert.match(refinement, /studyspace-logo-cap-top\{[\s\S]*?1\.48s/);
  assert.match(refinement, /studyspace-logo-cap-base\{[\s\S]*?2\.42s/);
  assert.match(refinement, /studyspace-logo-cap-tassel\{[\s\S]*?3\.28s/);
  assert.match(refinement, /prefers-reduced-motion:reduce[\s\S]*?studyspace-logo-cap-top[\s\S]*?stroke-dashoffset:0/);
});

test("Monitor offline device lock requires a platform authenticator and verifies its assertion locally", () => {
  const lock = read("src/lib/offlineDeviceUnlock.ts");
  const ui = read("src/components/OfflineDeviceLock.tsx");
  assert.match(lock, /authenticatorAttachment:\s*"platform"/);
  assert.match(lock, /userVerification:\s*"required"/);
  assert.match(lock, /getPublicKey\?\./);
  assert.match(lock, /crypto\.subtle\.verify/);
  assert.match(lock, /authenticatorData\[32\]\s*&\s*0x04/);
  assert.match(lock, /studyspace:\$\{appId\}:offline-device-unlock/);
  assert.match(ui, /verifyOfflineDeviceUnlock\(appId, userId\)/);
  assert.match(ui, /private key and screen-lock secret stay with your device/);
});

test("Monitor disconnected mode is limited to a previously verified Founder local workbench", () => {
  const app = read("src/App.tsx");
  const identity = read("src/lib/monitorOfflineIdentity.ts");
  const workspace = read("src/components/MonitorOfflineWorkspace.tsx");
  const vite = read("vite.config.ts");
  assert.match(app, /readVerifiedMonitorOfflineIdentity\(\)/);
  assert.match(app, /saveVerifiedMonitorOfflineIdentity\(session\.user\.id\)/);
  assert.match(app, /adminAllowed \|\| !mfaVerified \|\| !founderCheckComplete \|\| !isFounder/);
  assert.match(app, /<OfflineDeviceLock appId="monitor"/);
  assert.match(app, /MonitorOfflineWorkspace key=\{offlineIdentity\.userId\}[^>]*ownerId=\{offlineIdentity\.userId\}/);
  assert.match(identity, /mfaVerified: true/);
  assert.match(workspace, /storageKey\(ownerId\)/);
  assert.match(vite, /MiaStudio.*mia-studio/);
});
