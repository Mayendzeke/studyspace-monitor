import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const iconRenderer = readFileSync(new URL('../src/icons/index.tsx', import.meta.url), 'utf8')
const iconCss = readFileSync(new URL('../src/icons/icons.css', import.meta.url), 'utf8')
const tile = readFileSync(new URL('../src/icons/StudyTile.tsx', import.meta.url), 'utf8')
const vite = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
const tsconfig = readFileSync(new URL('../tsconfig.app.json', import.meta.url), 'utf8')

test('all lucide-compatible imports use the first-party Study Space icon family', () => {
  assert.ok(vite.includes('fileURLToPath(new URL("./src/icons/index.tsx", import.meta.url))'))
  assert.match(tsconfig, /"lucide-react":\s*\["\.\/src\/icons\/index\.tsx"\]/)
  assert.match(iconRenderer, /data-studyspace-icon="line"/)
  assert.match(iconRenderer, /className \? `ss-icon/)
})

test('line icons share a rounded single-colour stroke without the internal colour wash', () => {
  assert.match(iconRenderer, /viewBox="0 0 24 24"/)
  assert.match(iconRenderer, /strokeWidth = 1\.8/)
  assert.match(iconRenderer, /strokeLinecap="round"/)
  assert.match(iconRenderer, /strokeLinejoin="round"/)
  assert.match(iconRenderer, /stroke=\{color \?\? "currentColor"\}/)
  assert.doesNotMatch(iconRenderer, /shape\.w|ss-icon-wash|opacity=\{0\.32\}/)
  assert.match(iconCss, /\.ss-icon/)
  assert.match(iconCss, /fill:\s*none/)
  assert.match(iconCss, /stroke:\s*currentColor/)
})

test('branded game tiles retain their colour frame but no secondary inner wash', () => {
  assert.match(tile, /className \? `ss-tile/)
  assert.doesNotMatch(tile, /tile\.w|fillOpacity="\.24"/)
})
