import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')

test('Monitor document table is private to an AAL2 Founder and read-only from the browser', () => {
  const sql = read('supabase/migrations/20261210200000_studyspace_monitor_documents_private.sql')
  assert.match(sql, /create table public\.studyspace_monitor_documents/i)
  assert.match(sql, /enable row level security/i)
  assert.match(sql, /force row level security/i)
  assert.match(sql, /revoke all .* from public, anon, authenticated/i)
  assert.match(sql, /grant select .* to authenticated/i)
  assert.match(sql, /auth\.jwt\(\).*aal.*aal2/i)
  assert.match(sql, /main_is_founder\(\)/i)
  assert.match(sql, /to authenticated/i)
  assert.doesNotMatch(sql, /to anon/i)
  assert.doesNotMatch(sql, /create policy[\s\S]*?for\s+(insert|update|delete)/i)
})

test('Documents is visible and rendered only in the existing Founder workspace', () => {
  const app = read('src/App.tsx')
  assert.match(app, /type Page[\s\S]*?['"]Documents['"]/)
  assert.match(app, /\{ label: ['"]Documents['"], icon: FileText \}/)
  assert.match(app, /title:\s*['"]OWNER['"]/)
  assert.match(app, /isFounder && page === ['"]Documents['"]/)
  assert.match(app, /if \(!isFounder && next !== ['"]Operations Center['"]\) return/)
})

test('Documents page reads private Supabase content and preserves draft status in previews and downloads', () => {
  const page = read('src/components/MonitorDocumentsPage.tsx')
  assert.match(page, /studyspace_monitor_documents/)
  assert.match(page, /Draft — legal review required/)
  assert.match(page, /Unverified — owner evidence required/)
  assert.match(page, /Blank template/)
  assert.match(page, /URL\.createObjectURL/)
  assert.match(page, /download/)
  assert.match(page, /Preview|preview/i)
  assert.match(page, /catch\\s*\\{/)
  assert.doesNotMatch(page, /github\.com|raw\.githubusercontent\.com/i)
})
