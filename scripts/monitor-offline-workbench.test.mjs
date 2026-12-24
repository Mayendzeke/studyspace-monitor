import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const app = read('src/App.tsx')
const offline = read('src/components/MonitorOfflineWorkspace.tsx')
const pwa = read('vite.config.ts')
const installer = read('src/main.tsx')
const deviceLock = read('src/components/OfflineDeviceLock.tsx')
const deviceUnlock = read('src/lib/offlineDeviceUnlock.ts')
const offlineIdentity = read('src/lib/monitorOfflineIdentity.ts')

test('Monitor returns to a local-only offline workbench before live admin authentication gates', () => {
  assert.match(app, /const \[isOnline, setIsOnline\] = useState\(/)
  assert.match(app, /window\.addEventListener\(["']offline["'], updateOnline\)/);
  assert.match(app, /window\.addEventListener\(["']online["'], updateOnline\)/);
  assert.match(app, /const offlineIdentity = readVerifiedMonitorOfflineIdentity\(\)/)
  assert.match(app, /<OfflineDeviceLock appId="monitor" userId=\{offlineIdentity\?\.userId \?\? null\}/)
  assert.match(app, /<MonitorOfflineWorkspace key=\{offlineIdentity\.userId\} theme=\{theme\} offline ownerId=\{offlineIdentity\.userId\}/)
  assert.ok(app.indexOf('if (!isOnline) {') < app.indexOf('if (!splashElapsed || !splashDestinationReady)'))
  assert.match(offline, /onClick=\{onReconnect\}/)
});

test('Monitor remembers offline identity only after active Founder verification and clears it on sign-out', () => {
  assert.match(app, /saveVerifiedMonitorOfflineIdentity\(session\.user\.id\)/)
  assert.match(app, /adminAllowed \|\| !mfaVerified \|\| !founderCheckComplete \|\| !isFounder/);
  assert.match(app, /event === 'SIGNED_OUT'\) clearVerifiedMonitorOfflineIdentity\(\)/)
  assert.match(offlineIdentity, /role: "founder"/)
  assert.match(offlineIdentity, /mfaVerified: true/)
  assert.match(offlineIdentity, /localStorage\.removeItem\(KEY\)/)
});

test('Monitor offline drafts are scoped to the previously verified account and remain local-only', () => {
  assert.match(offline, /studyspace-monitor-offline-drafts-v1:/)
  assert.match(offline, /storageKey\(ownerId: string\)/)
  assert.match(offline, /window\.localStorage\.setItem\(storageKey\(ownerId\)/)
  assert.match(offline, /readDrafts\(ownerId\)/)
  assert.match(offline, /Do not enter learner names, contact details, passwords/)
  assert.match(offline, /does not sync to the cloud/)
  assert.doesNotMatch(offline, /supabase|functions\.invoke|fetch\(/)
});

test('Monitor exposes device unlock setup only from its signed-in, MFA-protected online workbench', () => {
  assert.match(offline, /<OfflineDeviceLockSetup appId="monitor" userId=\{ownerId\}/)
  assert.match(app, /page === 'Offline Workbench' && session\?\.user\.id && <MonitorOfflineWorkspace key=/);
});

test('Monitor offline access requires platform user verification and verifies the signature locally', () => {
  assert.match(deviceLock, /setLocked\(true\)/)
  assert.match(deviceLock, /await verifyOfflineDeviceUnlock\(appId, userId\)/)
  assert.match(deviceUnlock, /authenticatorAttachment:\s*"platform"/)
  assert.match(deviceUnlock, /userVerification:\s*"required"/)
  assert.match(deviceUnlock, /crypto\.subtle\.verify/)
});

test('Monitor PWA caches the app shell while excluding MIΛ assistant code', () => {
  assert.match(pwa, /registerType: 'autoUpdate'/)
  assert.match(pwa, /display: 'standalone'/)
  assert.match(pwa, /navigateFallback: '\/studyspace-monitor\/index\.html'/)
  assert.match(pwa, /cleanupOutdatedCaches: true/)
  assert.match(pwa, /maximumFileSizeToCacheInBytes: 8 \* 1024 \* 1024/)
  assert.match(pwa, /MiaStudio/)
  assert.match(installer, /registerSW\(\{ immediate: true \}\)/)
});

test('Monitor offline workbench is Founder-only and explains local-only capabilities', () => {
  assert.match(app, /label: 'Offline Workbench'/)
  assert.match(app, /page === 'Offline Workbench' && session\?\.user\.id && <MonitorOfflineWorkspace key=/);
  assert.match(app, /Offline Workbench/)
  assert.match(offline, /Local-only storage/)
});
