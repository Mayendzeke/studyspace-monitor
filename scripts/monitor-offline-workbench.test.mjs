import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const app = read('src/App.tsx')
const offline = read('src/components/MonitorOfflineWorkspace.tsx')
const pwa = read('vite.config.ts')
const installer = read('src/main.tsx')

test('Monitor switches to the local-only workbench before cloud authentication gates while offline', () => {
  assert.match(app, /const \[isOnline, setIsOnline\] = useState\(/)
  assert.match(app, /window\.addEventListener\("offline", handleOffline\)/)
  assert.match(app, /window\.addEventListener\("online", handleOnline\)/)
  assert.match(app, /if \(!isOnline\) return <MonitorOfflineWorkspace/)
  assert.ok(app.indexOf('if (!isOnline) return <MonitorOfflineWorkspace') < app.indexOf('if (!splashElapsed || !splashDestinationReady)'))
})

test('offline drafts are persisted only on-device and are not sent to Supabase automatically', () => {
  assert.match(offline, /studyspace-monitor-offline-drafts-v1/)
  assert.match(offline, /window\.localStorage\.setItem\(STORAGE_KEY/)
  assert.match(offline, /Do not enter learner names, contact details, passwords/)
  assert.match(offline, /does not sync to the cloud/)
  assert.doesNotMatch(offline, /supabase|functions\.invoke|fetch\(/)
})

test('offline workbench exposes save, edit, delete, search, copy and export actions', () => {
  for (const pattern of [/onClick=\{saveDraft\}/, /onClick=\{deleteDraft\}/, /onClick=\{startNewDraft\}/, /onChange=\{event => setSearch\(/, /onClick=\{exportAll\}/, /onClick=\{exportCurrent\}/, /onClick=\{\(\) => void copyCurrent\(\)\}/]) assert.match(offline, pattern)
})

test('Monitor PWA precaches the app shell and remains installable', () => {
  assert.match(pwa, /registerType: 'autoUpdate'/)
  assert.match(pwa, /display: 'standalone'/)
  assert.match(pwa, /navigateFallback: '\/studyspace-monitor\/index\.html'/)
  assert.match(pwa, /cleanupOutdatedCaches: true/)
  assert.match(pwa, /maximumFileSizeToCacheInBytes: 8 \* 1024 \* 1024/)
  assert.match(installer, /registerSW\(\{ immediate: true \}\)/)
})

test('Monitor exposes the offline workbench to its Founder and explains install/offline boundaries', () => {
  assert.match(app, /label: 'Offline Workbench'/)
  assert.match(app, /page === 'Offline Workbench' && <MonitorOfflineWorkspace/)
  assert.match(app, /app shell and Offline Workbench are available offline/)
})
