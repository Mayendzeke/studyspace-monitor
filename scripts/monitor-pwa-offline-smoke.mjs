import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const previewUrl = 'http://127.0.0.1:4174/studyspace-monitor/'

async function waitForPreview(server) {
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('Vite preview exited before it became ready.')
    try {
      const response = await fetch(previewUrl)
      if (response.ok) return
    } catch {
      // The preview server is still starting.
    }
    await delay(400)
  }
  throw new Error('Vite preview did not become ready within 45 seconds.')
}

async function main() {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const server = spawn(command, ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], {
    stdio: 'inherit',
    env: process.env,
  })
  let browser
  try {
    await waitForPreview(server)
    browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      viewport: { width: 1365, height: 900 },
      serviceWorkers: 'allow',
      acceptDownloads: true,
    })
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))

    await page.goto(previewUrl, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(async () => {
      const registration = await navigator.serviceWorker?.getRegistration()
      return Boolean(registration?.active)
    }, null, { timeout: 20_000 })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 20_000 })

    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20_000 })
    await page.getByRole('heading', { name: 'Monitor Offline Workbench' }).waitFor({ state: 'visible', timeout: 15_000 })

    await page.getByLabel('Draft title').fill('Offline revision lesson')
    await page.getByLabel('Draft content').fill('A local-only lesson outline saved while the Monitor app is disconnected.')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await page.getByRole('status').filter({ hasText: 'Draft saved on this device' }).waitFor({ state: 'visible' })

    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20_000 })
    await page.getByRole('heading', { name: 'Monitor Offline Workbench' }).waitFor({ state: 'visible', timeout: 15_000 })
    const savedDraft = page.getByRole('button', { name: /Offline revision lesson/ })
    await savedDraft.waitFor({ state: 'visible' })
    await savedDraft.click()
    assert.equal(await page.getByLabel('Draft title').inputValue(), 'Offline revision lesson')
    assert.match(await page.getByLabel('Draft content').inputValue(), /saved while the Monitor app is disconnected/)

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download all drafts' }).click()
    const download = await downloadPromise
    assert.match(download.suggestedFilename(), /study-space-monitor-offline-drafts\.json$/)

    assert.deepEqual(pageErrors, [], 'The offline Monitor shell must not throw browser runtime errors.')
    console.log('Monitor offline browser smoke passed: service worker controlled the app, offline reload opened the local workbench, a draft survived a second offline restart, and JSON export worked.')
    await context.setOffline(false)
    await context.close()
  } finally {
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
