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


async function verifyResponsiveShell(context) {
  const htmlResponse = await fetch(previewUrl)
  if (!htmlResponse.ok) throw new Error('Could not inspect the production preview HTML for its compiled styles.')
  const html = await htmlResponse.text()
  const cssUrls = [...html.matchAll(/<link[^>]+href=["']([^"']+\\.css(?:\\?[^"']*)?)["'][^>]*>/g)]
    .map(match => new URL(match[1], previewUrl).href)
  if (cssUrls.length === 0) throw new Error('The Monitor production preview did not expose a compiled stylesheet.')

  const visualPage = await context.newPage()
  const links = cssUrls.map(url => '<link rel="stylesheet" href="' + url + '">').join('')
  const menuItems = Array.from({ length: 18 }, (_, index) =>
    '<button class="nav-item"><span>Workspace section ' + (index + 1) + '</span></button>'
  ).join('')
  await visualPage.setContent(`<!doctype html>
    <html data-theme="dark">
      <head><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head>
      <body><div id="root">
        <div class="app-shell" id="responsive-shell-probe">
          <aside id="monitor-navigation-drawer" class="sidebar glass-panel">
            <div class="brand">
              <button class="brand-home-link monitor-brand-home-link" type="button">
                <span class="brand-mark"><img class="brand-logo-image" src="/studyspace-monitor/favicon.svg" alt=""></span>
                <span class="brand-copy"><strong>Study Space</strong><small>MONITOR</small></span>
              </button>
              <button class="desktop-sidebar-toggle monitor-sidebar-panel-toggle" type="button" aria-label="Collapse left navigation">Toggle</button>
              <button class="icon-button sidebar-close" type="button" aria-label="Close navigation">Close</button>
            </div>
            <div class="nav-label">WORKSPACE</div>
            <nav class="main-nav"><div class="monitor-nav-group">${menuItems}</div></nav>
            <div class="sidebar-bottom">
              <button class="monitor-sidebar-profile" type="button">
                <span class="profile-avatar">AZ</span>
                <span class="profile-copy"><strong>Founder account</strong><small>Full platform authority</small></span>
              </button>
              <button class="nav-item monitor-sidebar-install" type="button"><span>Install Study Space Monitor</span></button>
              <button class="nav-item monitor-sidebar-signout" type="button"><span>Sign out</span></button>
            </div>
          </aside>
          <main class="main-area">
            <header class="topbar" id="legacy-toolbar"><div>Legacy toolbar must stay hidden</div></header>
            <div class="content-wrap">
              <div class="welcome-row">
                <div><div class="eyebrow">WORKSPACE OVERVIEW</div><h1>Study Space Monitor</h1><p class="page-subtitle">A long description to confirm that workspace headings and helper text wrap instead of forcing a narrow screen wider.</p></div>
                <button class="primary-button">Create a new learning resource</button>
              </div>
              <div class="operations-reliability-kpis">
                <article><strong>12</strong><small>Active services</small></article>
                <article><strong>98%</strong><small>Platform reliability</small></article>
                <article><strong>24</strong><small>Pending reviews</small></article>
                <article><strong>7</strong><small>Current operations</small></article>
              </div>
              <div class="operations-reliability-flow">
                <div><strong>Learning resource approvals</strong><small>Long description wraps inside its card.</small></div>
                <div><strong>Student account operations</strong><small>Long description wraps inside its card.</small></div>
                <div><strong>Academic engagement and progress</strong><small>Long description wraps inside its card.</small></div>
                <div><strong>Storage and service health</strong><small>Long description wraps inside its card.</small></div>
              </div>
              <section class="panel">
                <div class="panel-heading"><div><h2>Responsive data register</h2><p>This wide table must scroll within its own container.</p></div><button class="secondary-button">Export register</button></div>
                <div class="table-wrap"><table style="min-width:900px"><thead><tr><th>Institution</th><th>Region</th><th>Level</th><th>Status</th><th>Last updated</th></tr></thead><tbody><tr><td>Eswatini National Learning Institution</td><td>Manzini</td><td>Secondary</td><td>Active</td><td>Today</td></tr></tbody></table></div>
              </section>
            </div>
          </main>
          <nav class="monitor-mobile-bottom-nav" aria-label="Mobile quick navigation">
            <button class="monitor-mobile-bottom-item" type="button"><span>Overview</span></button>
            <button class="monitor-mobile-bottom-item" type="button"><span>Today</span></button>
            <button class="monitor-mobile-bottom-item" type="button"><span>Students</span></button>
            <button class="monitor-mobile-bottom-item" type="button"><span>Messages</span></button>
            <button class="monitor-mobile-bottom-item" type="button"><span>More</span></button>
          </nav>
        </div>
      </div></body>
    </html>`, { waitUntil: 'load' })
  await visualPage.waitForFunction(() => document.styleSheets.length > 0)

  const widths = [320, 360, 375, 390, 430, 480, 600, 760, 761, 768, 820, 1024, 1100, 1101, 1280, 1440, 1920]
  for (const width of widths) {
    const height = width <= 600 ? 844 : width < 1100 ? 768 : 900
    await visualPage.setViewportSize({ width, height })
    await visualPage.evaluate(() => {
      const shell = document.querySelector('#responsive-shell-probe')
      shell.classList.remove('app-shell-sidebar-collapsed')
      document.querySelector('#monitor-navigation-drawer').classList.remove('sidebar-open')
    })
    const expanded = await visualPage.evaluate(() => {
      const shell = document.querySelector('#responsive-shell-probe')
      const sidebar = document.querySelector('#monitor-navigation-drawer')
      const main = document.querySelector('.main-area')
      const dock = document.querySelector('.monitor-mobile-bottom-nav')
      const legacy = document.querySelector('#legacy-toolbar')
      const nav = sidebar.querySelector('.main-nav')
      const table = document.querySelector('.table-wrap')
      const rect = element => {
        const box = element.getBoundingClientRect()
        return { left: box.left, width: box.width, height: box.height }
      }
      return {
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        sidebar: rect(sidebar),
        sidebarPosition: getComputedStyle(sidebar).position,
        main: rect(main),
        dockDisplay: getComputedStyle(dock).display,
        toolbarDisplay: getComputedStyle(legacy).display,
        toolbarHeight: legacy.getBoundingClientRect().height,
        navOverflow: getComputedStyle(nav).overflowY,
        tableOverflow: getComputedStyle(table).overflowX,
        tableClientWidth: table.clientWidth,
        tableScrollWidth: table.scrollWidth,
        profileDisplay: getComputedStyle(sidebar.querySelector('.monitor-sidebar-profile')).display
      }
    })
    assert.ok(expanded.documentWidth <= width + 1, 'Expanded Monitor shell overflows the document at ' + width + 'px: ' + JSON.stringify(expanded))
    assert.ok(expanded.bodyWidth <= width + 1, 'Expanded Monitor shell overflows the body at ' + width + 'px: ' + JSON.stringify(expanded))
    assert.equal(expanded.toolbarDisplay, 'none', 'The old toolbar must be hidden at ' + width + 'px.')
    assert.ok(expanded.toolbarHeight <= 1, 'The removed toolbar must not reserve vertical space at ' + width + 'px.')
    assert.equal(expanded.tableOverflow, 'auto', 'Wide data tables must scroll inside their own container.')
    assert.ok(expanded.tableScrollWidth >= expanded.tableClientWidth, 'The data register should retain its own horizontal scroll area.')

    if (width <= 760) {
      assert.equal(expanded.sidebarPosition, 'fixed', 'The phone sidebar must stay in a drawer layer at ' + width + 'px.')
      assert.equal(expanded.dockDisplay, 'grid', 'The mobile More dock must remain visible at ' + width + 'px.')
      assert.ok(expanded.sidebar.width <= width * .76 + 1, 'Mobile drawer is too wide at ' + width + 'px.')
      await visualPage.evaluate(() => document.querySelector('#monitor-navigation-drawer').classList.add('sidebar-open'))
      const opened = await visualPage.locator('#monitor-navigation-drawer').boundingBox()
      assert.ok(opened && Math.abs(opened.x) <= 1, 'The mobile drawer must open flush with the screen at ' + width + 'px.')
      await visualPage.evaluate(() => document.querySelector('#monitor-navigation-drawer').classList.remove('sidebar-open'))
    } else {
      const expectedExpandedWidth = width <= 1100 ? 230 : 258
      assert.equal(Math.round(expanded.sidebar.width), expectedExpandedWidth, 'Expanded sidebar width is incorrect at ' + width + 'px.')
      assert.equal(Math.round(expanded.main.left), expectedExpandedWidth, 'Expanded workspace offset is incorrect at ' + width + 'px.')
      assert.equal(expanded.dockDisplay, 'none', 'The mobile dock must not float over desktop content at ' + width + 'px.')

      await visualPage.evaluate(() => document.querySelector('#responsive-shell-probe').classList.add('app-shell-sidebar-collapsed'))
      const collapsed = await visualPage.evaluate(() => {
        const sidebar = document.querySelector('#monitor-navigation-drawer')
        const main = document.querySelector('.main-area')
        const profile = sidebar.querySelector('.monitor-sidebar-profile')
        return {
          sidebarWidth: sidebar.getBoundingClientRect().width,
          mainLeft: main.getBoundingClientRect().left,
          mainWidth: main.getBoundingClientRect().width,
          profileCopyDisplay: getComputedStyle(profile.querySelector('.profile-copy')).display,
          avatarWidth: profile.querySelector('.profile-avatar').getBoundingClientRect().width,
          documentWidth: document.documentElement.scrollWidth
        }
      })
      assert.equal(Math.round(collapsed.sidebarWidth), 76, 'Collapsed sidebar width must be 76px at ' + width + 'px.')
      assert.equal(Math.round(collapsed.mainLeft), 76, 'Collapsed workspace must reclaim the expanded sidebar offset at ' + width + 'px.')
      assert.equal(collapsed.profileCopyDisplay, 'none', 'Collapsed profile name must hide cleanly at ' + width + 'px.')
      assert.ok(collapsed.avatarWidth >= 34, 'Collapsed account avatar must remain visible at ' + width + 'px.')
      assert.ok(collapsed.documentWidth <= width + 1, 'Collapsed Monitor shell overflows at ' + width + 'px: ' + JSON.stringify(collapsed))
    }
  }
  await visualPage.close()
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
    await verifyResponsiveShell(context)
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
    assert.match(download.suggestedFilename(), /study-space-monitor-offline-drafts\\.json$/)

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
