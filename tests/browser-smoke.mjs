import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const root = resolve('dist')
const mime = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.png':'image/png', '.webp':'image/webp',
  '.json':'application/json', '.md':'text/markdown', '.zip':'application/zip'}
const server = process.env.MANDATEWATCH_TEST_URL ? null : createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const filepath = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
  if (!filepath.startsWith(root + sep) || !existsSync(filepath) || !statSync(filepath).isFile()) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {'content-type':mime[extname(filepath)] || 'application/octet-stream'})
  createReadStream(filepath).pipe(res)
})
if (server) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = process.env.MANDATEWATCH_TEST_URL || 'http://127.0.0.1:' + server.address().port + '/'
const proof = JSON.parse(await readFile('verification/studionet.json', 'utf8'))
const risk = JSON.parse(await readFile('verification/risk.json', 'utf8'))
const archive = proof.reports?.find(r => r.verdict === 'COMPLIANT')
assert.ok(archive, 'A finalized reviewed transfer is needed for the end-to-end test')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  for (const width of [1440, 768, 390, 320]) {
    const page = await browser.newPage({ viewport: {width, height:920}, acceptDownloads: true })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('requestfailed', req => console.log('Request failed:', new URL(req.url()).hostname, req.failure()?.errorText))
    await page.goto(base, {waitUntil:'domcontentloaded'})
    await page.getByRole('heading', { name: 'Grants Q4 top-up', exact: true }).waitFor()
    if (process.env.MANDATEWATCH_SCREENSHOT_DIR && width !== 320) {
      await page.screenshot({path:resolve(process.env.MANDATEWATCH_SCREENSHOT_DIR,`mandatewatch-${width}.png`),fullPage:true})
    }
    await page.waitForFunction(() => {
      const hero = document.querySelector('.hero-art img')
      return hero?.complete && hero.naturalWidth > 0 && hero.currentSrc.endsWith('.webp')
    })
    assert.ok(await page.locator('.brand img').evaluate(img => img.complete && img.naturalWidth === 96))
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, width + 'px layout overflows')
    await page.getByRole('link', {name:'Browse cases', exact:true}).click()
    assert.equal(await page.evaluate(() => location.hash), '#review-desk')
    await page.locator('.case-summary').getByText('7,800 USDC', {exact:true}).waitFor()
    await page.getByRole('button', {name:/Safe transfer/}).click()
    await page.getByRole('heading',{name:'Executed treasury transfer'}).waitFor()
    await page.getByRole('button', {name:/^Assessment/}).click()
    await page.getByRole('heading',{name:'Finalized GenLayer record'}).waitFor()
    const download = page.waitForEvent('download')
    await page.getByRole('button', {name:'Export JSON'}).click()
    const file = await download
    const saved = JSON.parse(await readFile(await file.path(), 'utf8'))
    assert.equal(saved.record.id, archive.id)
    assert.equal(saved.chain_id, 61999)
    await page.getByRole('button', {name:'View history'}).click()
    await page.getByRole('heading', {name:'Revision history'}).waitFor({timeout:25000})
    if (width === 1440) {
      await page.getByRole('button', {name:'Verify evidence'}).click()
      await page.waitForFunction(() => {
        const n = document.getElementById('notice')
        return n.dataset.tone === 'error' || n.textContent.includes('fingerprints verified.')
      }, {timeout:45000})
      assert.match(await page.locator('#notice').textContent(), /fingerprints verified/)
      await page.getByRole('link', {name:'Governance',exact:true}).click()
      await page.getByLabel('DAO name or Snapshot space ID').fill('cow.eth')
      await page.getByRole('button', {name:'Search DAOs'}).click()
      await page.getByText('CoW DAO',{exact:true}).waitFor({timeout:25000})
      await page.getByRole('button', {name:'Browse votes'}).first().click()
      await page.locator('#proposals .data-row').first().waitFor({timeout:25000})
      await page.getByRole('link', {name:'Treasury',exact:true}).click()
      await page.getByLabel('Ethereum transaction hash',{exact:true}).first().fill(archive.evidence.transfer.tx)
      await page.getByRole('button',{name:'Inspect transaction'}).click()
      await page.getByRole('button',{name:'Select log'}).first().waitFor({timeout:25000})
      await page.getByRole('button',{name:'Find mandates'}).first().click()
      await page.getByRole('button',{name:'Use candidate'}).first().waitFor({timeout:25000})
      await page.getByRole('button',{name:'Use candidate'}).first().click()
      assert.match(await page.locator('#candidate').inputValue(), /^0x[0-9a-f]{64}$/)
    }
    await page.getByRole('link', {name:'Risk screen',exact:true}).click()
    await page.getByRole('heading', {name:'Treasury risk screen',exact:true}).waitFor()
    if (width === 1440 && risk.cases.length) {
      await page.getByRole('link', {name:'BIP-705 duplicate replay',exact:true}).click()
      await page.getByRole('heading', {name:'Hold for review',exact:true}).waitFor()
      await page.getByText('Report fingerprint verified.',{exact:true}).waitFor()
      assert.ok(await page.locator('#risk-result').getByText('15,600 USDC',{exact:true}).isVisible())
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, width + 'px risk layout overflows')
    assert.deepEqual(errors, [])
    await page.getByRole('link', {name:'Review desk',exact:true}).click()
    if (process.env.MANDATEWATCH_SCREENSHOT_DIR && width !== 320) {
      await page.screenshot({path:resolve(process.env.MANDATEWATCH_SCREENSHOT_DIR,`mandatewatch-${width}.png`),fullPage:true})
    }
    await page.close()
    console.log(width, 'layout, timeline, report export and history passed')
  }
} finally {
  await browser.close()
  if (server) await new Promise(resolve => server.close(resolve))
}
