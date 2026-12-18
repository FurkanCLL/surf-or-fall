// Run "npm run build" first, then "node tests/browser/game.mjs".
// Keep the game clock untouched so the complete ride exercises real frame timing.
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 5288 } })
const errors = []
mkdirSync('test-results',{recursive:true})
let browser
try {
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({
    channel: process.argv[2] || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  // Keep the software renderer light. Begin with no saved runs or map selection.
  const page = await browser.newPage({
    viewport: { width: 720, height: 405 },
    storageState: {
      cookies: [],
      origins: [{
        origin: new URL(url).origin,
        localStorage: [{ name: 'websurf.v1.settings', value: JSON.stringify({ quality: 'Low', muted: true }) }],
      }],
    },
  })
  page.on('pageerror', e => errors.push(e.stack ?? e.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('requestfailed', r => errors.push(r.url() + ' ' + r.failure()?.errorText))
  const text = id => page.locator('#' + id).textContent()
  const press = key => page.keyboard.press(key)
  const elapsed = async () => {
    const [minutes, seconds] = (await text('timer')).split(':')
    return Number(minutes) * 60 + Number(seconds)
  }
  const progress = () => page.locator('#fill').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a)
  const record = () => page.evaluate(() => JSON.parse(localStorage.getItem('websurf.v1.sunset-bay')))

  await page.goto(url, { waitUntil: 'networkidle' })
  assert.deepEqual(errors, [])
  assert.ok(await page.locator('#failure').isHidden(), 'WebGL 2 unavailable')
  assert.ok(await page.locator('#world').isVisible())
  assert.ok(await page.locator('#surf').isVisible())
  assert.equal(await text('title'), 'Sunset Bay')
  assert.equal(await record(), null)

  // Dive while steering right to hit the first pad. Neither key alone reaches it.
  await press('Space')
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  await page.locator('#hud').waitFor()
  assert.equal(await text('run-name'), 'Sunset Bay')
  assert.equal(await text('run-check'), 'Checkpoint 0 / 3')
  await page.locator('#hint.boost').waitFor({ timeout: 15_000 })
  await page.screenshot({path:'test-results/boost.png'})
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await press('Escape')
  await page.locator('#paused').waitFor()
  const frozen = await elapsed()
  const distance = await progress()
  assert.ok(frozen > 2 && distance > .06)
  assert.ok(Number(await text('speed')) > 120, 'Expected a boosted speed')
  await wait(500)
  assert.equal(await elapsed(), frozen)
  assert.equal(await progress(), distance)

  await press('Escape')
  await page.locator('#paused').waitFor({ state: 'hidden' })
  await page.waitForFunction(t => document.querySelector('#timer').textContent !== t, await text('timer'))
  assert.ok(await elapsed() > frozen)
  assert.ok(await progress() > distance)
  assert.equal(await record(), null, 'A partial run must not set a record')

  // From here to the finish the browser receives no further keyboard or mouse input.
  const start = performance.now()
  await press('r')
  assert.ok(await elapsed() < frozen)
  assert.ok(await progress() < distance)
  console.log('Keyboard launch, steering, boost, pause, resume and restart passed')
  for (let n = 1; n <= 3; n++) {
    await page.locator('#run-check').filter({ hasText: 'Checkpoint ' + n + ' / 3' }).waitFor({
      state: 'attached', timeout: 45_000,
    })
  }
  await page.locator('#results').waitFor({ timeout: 45_000 })
  const wallTime = (performance.now() - start) / 1000
  const best = await record()
  assert.ok(best.time > 35 && best.time < 42)
  assert.ok(wallTime >= best.time - .2, 'The run finished faster than real time')
  assert.equal(best.splits.length, 3)
  assert.ok(best.splits.every((s, i) => s > (best.splits[i - 1] ?? 0) && s < best.time))
  assert.equal(best.trail.length, 562, 'Expected 281 ghost samples for the 1,120 m course')
  assert.equal(await text('result-name'), 'Sunset Bay')
  assert.equal(await text('record'), 'First personal best')
  assert.equal(await text('boosts'), '0 / 8')
  assert.equal(await text('medal'), 'Bronze')
  assert.equal(await text('target'), 'Silver at 00:35.000')
  const total = await text('total')
  await page.screenshot({path:'test-results/finish.png',animations:'disabled'})
  assert.equal(total, '00:' + best.time.toFixed(3))
  console.log('Hands-free Sunset Bay', total, 'in', wallTime.toFixed(1), 'seconds of wall time')

  // Advance from results, quit the second ride, then reopen the first saved best.
  await page.locator('#advance').click()
  await page.locator('#hud').waitFor()
  assert.equal(await text('run-name'), 'Snowline')
  await press('p')
  await page.locator('#quit').click()
  assert.equal(await text('title'), 'Snowline')
  assert.ok(await page.locator('#personal').isHidden())
  await page.locator('#prev').click()
  assert.equal(await text('personal'), total)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await text('title'), 'Sunset Bay')
  assert.ok(await page.locator('#personal').isVisible())
  assert.equal(await text('personal'), total)
  assert.deepEqual(await record(), best)
  // Loading the saved line into a second run must not erase the original record.
  await page.locator('#options').click()
  await page.locator('#ghost').check()
  await press('Escape')
  await page.locator('#surf').click()
  await page.waitForFunction(()=>document.querySelector('#timer').textContent >= '00:01.')
  await page.screenshot({path:'test-results/line.png'})
  await press('p')
  await page.locator('#quit').click()
  assert.deepEqual(await record(), best)
  assert.deepEqual(errors, [])
  console.log('Results, next map, exit, personal best and reload passed')
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  await server.close()
}
