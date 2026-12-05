import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const supabaseConfig = readFileSync(new URL('../src/lib/supabase.ts', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const authGateSource = readFileSync(new URL('../src/components/AuthGate.tsx', import.meta.url), 'utf8')

test('Monitor persists browser sessions and refreshes tokens', () => {
  assert.match(supabaseConfig, /persistSession:\s*true/)
  assert.match(supabaseConfig, /autoRefreshToken:\s*true/)
})

test('temporary access-check failures never sign the user out', () => {
  const start = appSource.indexOf('const verifyActiveAccess = async () =>')
  const end = appSource.indexOf('\n    const interval =', start)
  assert.notEqual(start, -1, 'active access verification effect must exist')
  assert.notEqual(end, -1, 'active access verification effect must be complete')
  const verifier = appSource.slice(start, end)
  assert.doesNotMatch(verifier, /auth\.signOut\s*\(/)
  assert.match(verifier, /profileError\s*\|\|\s*accessError/)
  assert.match(verifier, /setAdminAllowed\(false\)/)
})

test('a retained session has a retry screen instead of requesting credentials again', () => {
  assert.match(appSource, /if \(!session\) return <AuthGate mode="signin"/)
  assert.match(appSource, /if \(!adminAllowed\) return <AuthGate mode="access"/)
  assert.match(authGateSource, /mode === 'access'/)
  assert.match(authGateSource, /Retry access check/)
})
