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
        localStorage: [{ name: 'surf-or-fall.v1.settings', value: JSON.stringify({ quality: 'Low', volume: 0, music: 0 }) }],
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
  // Read only the rendered progress bar. No simulation hooks or accelerated clock.
  const bar = page.getByRole('progressbar')
  const progress = () => bar.evaluate(el => Number(getComputedStyle(el).getPropertyValue('--fraction')))
  const atStation = meters => page.waitForFunction(fraction => {
    const style = getComputedStyle(document.querySelector('#progress'))
    return Number(style.getPropertyValue('--fraction')) >= fraction
  }, meters / 1120, { timeout: 22_000 })
  const record = () => page.evaluate(() => JSON.parse(localStorage.getItem('surf-or-fall.v1.play.sunset-bay')))

  await page.goto(url, { waitUntil: 'networkidle' })
  assert.deepEqual(errors, [])
  assert.ok(await page.locator('#failure').isHidden(), 'WebGL 2 unavailable')
  assert.ok(await page.locator('#world').isVisible())
  assert.ok(await page.locator('#surf').isVisible())
  assert.equal(await text('title'), 'Islands')
  assert.equal(await record(), null)

  // Steer right near the approach to catch the first pad at 83 m for a clear speed step.
  await press('Space')
  await page.locator('#hud').waitFor()
  assert.equal(await text('run-name'), 'Islands')
  assert.ok(await bar.isVisible())
  assert.equal(await page.locator('#hud :is(#gap-cue,#hint,#run-check,#split,#jump)').count(),0)
  await atStation(68)
  await page.keyboard.down('d')
  await atStation(87)
  await page.screenshot({path:'test-results/boost.png'})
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

  await page.locator('#pause').click()
  await page.locator('#resume').click()
  await press('Space')
  assert.ok(await page.locator('#paused').isHidden())
  assert.equal(await page.evaluate(()=>document.activeElement.id),'hud')

  // Jump one gap, pass the first gate, then miss a later transfer. Both
  // the clock and the position must rewind to zero without setting a record.
  await press('r')
  assert.ok(await elapsed() < frozen)
  assert.ok(await progress() < distance)
  await atStation(146)
  await press('Space')
  await atStation(382)
  assert.doesNotMatch(await page.locator('#hud').innerText(),/gap|jump|checkpoint|missed|try again/i)
  await page.locator('#wipe').waitFor({timeout:4000})
  assert.ok(await page.locator('#attempt').innerText())
  await page.screenshot({path:'test-results/game-over.png'})
  await page.waitForFunction(() => {
    const style = getComputedStyle(document.querySelector('#progress'))
    return Number(style.getPropertyValue('--fraction')) < .03
  }, null, {timeout: 6000})
  assert.ok(await elapsed() < 1)
  assert.ok(await progress() < .03)
  assert.equal(await record(),null)
  console.log('Steering, boost, pause, recovery and restart passed')

  // Approach each takeoff using the course's actual lip positions. Test
  // one midair tap as well, without depending on text overlays.
  await press('r')
  const start = performance.now()
  const takeoffs = [155,382,643,956]
  for (const [gap,edge] of takeoffs.entries()) {
    await atStation(edge - 9)
    await press('Space')
    if(gap===0) {
      await wait(340)
      await press('Space')
    }
  }
  await page.locator('#results').waitFor({timeout:17000})
  const wallTime = (performance.now() - start) / 1000
  const best = await record()
  assert.ok(best.time > 31 && best.time < 42)
  assert.ok(wallTime >= best.time - .2, 'The run finished faster than real time')
  assert.equal(best.splits.length, 3)
  assert.ok(best.splits.every((s, i) => s > (best.splits[i - 1] ?? 0) && s < best.time))
  assert.equal(best.trail.length, 562, 'Expected 281 ghost samples for the 1,120 m course')
  assert.equal(await text('result-name'), 'Islands')
  assert.equal(await text('record'), 'First personal best')
  assert.equal(await text('boosts'), '0 / 8')
  assert.equal(await text('falls'),'0')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'advance')
  assert.equal(await text('next-name'),'Mountains')
  const total = await text('total')
  await page.screenshot({path:'test-results/finish.png',animations:'disabled'})
  assert.equal(total, '00:' + best.time.toFixed(3))
  await page.setViewportSize({width:1366,height:768})
  await page.screenshot({path:'test-results/finish-desktop.png',animations:'disabled'})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'test-results/finish-mobile.png',animations:'disabled'})
  await page.setViewportSize({width:720,height:405})
  console.log('Play Islands', total, 'in', wallTime.toFixed(1), 'seconds of wall time')

  // Advance from results, quit the second ride, then reopen the first saved best.
  await page.locator('#advance').click()
  await page.locator('#hud').waitFor()
  assert.equal(await text('run-name'), 'Mountains')
  await press('p')
  await page.locator('#quit').click()
  assert.equal(await text('title'), 'Mountains')
  assert.ok(await page.locator('#personal').isHidden())
  await page.locator('#prev').click()
  assert.equal(await text('personal'), total)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await text('title'), 'Islands')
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
  assert.equal(await page.title(),'Surf or Fall')
  console.log('Results, next map, exit, personal best and reload passed')

  // The spectator must start the next ride without storing the faster bot time.
  await page.locator('label[for=view]').click()
  assert.equal(await text('launch'),'Watch')
  await page.locator('#surf').click()
  await page.locator('#hud.watching').waitFor()
  await wait(4100)
  await page.screenshot({path:'test-results/watch.png'})
  await page.locator('#run-name').filter({hasText:'Mountains'}).waitFor({state:'attached',timeout:60000})
  assert.ok(await page.locator('#results').isHidden())
  assert.deepEqual(await record(),best)
  assert.equal(await page.title(),'Surf or Fall')
  await press('Escape')
  await page.locator('#skip').click()
  assert.equal(await text('run-name'),'Canyon')
  await press('p')
  await page.locator('#quit').click()
  // Follow the entire canal route, including the transfers after the last
  // bridge. Spectators advance to Paper World without saving a score.
  await page.locator('#maps').click()
  await page.locator('.card').filter({hasText:'Venice'}).click()
  await page.locator('#surf').click()
  assert.equal(await text('run-name'),'Venice')
  await wait(4200)
  await page.screenshot({path:'test-results/canal-run.png'})
  await page.locator('#run-name').filter({hasText:'Paper World'}).waitFor({state:'attached',timeout:110000})
  assert.ok(await page.locator('#results').isHidden())
  assert.equal(await page.evaluate(()=>localStorage.getItem('surf-or-fall.v1.wide.venice')),null)
  await press('Escape')
  await page.locator('#skip').click()
  assert.equal(await text('run-name'),'Clockwork')
  await press('Escape')
  await page.locator('#skip').click()
  assert.equal(await text('run-name'),'Islands')
  await press('p')
  await page.locator('#quit').click()
  console.log('Venice completed to Paper World, skipped Clockwork and wrapped to Islands in View')
  assert.deepEqual(errors, [])
  console.log('Unscored View, playlist advance and manual skip passed')
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  await server.close()
}
