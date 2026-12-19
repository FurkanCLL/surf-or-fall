import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

// Exercise the actual offline export with network disabled, including the
// smaller touch layout. The hosted version is covered separately by game.mjs.
const browser = await chromium.launch({ channel:process.argv[2] || 'chrome',args:['--enable-unsafe-swiftshader'] })
const errors = []
const url = pathToFileURL('Surf-or-Fall.html').href
const names = [
  'Lighthouse Bay', 'First Snow', 'Red Rock', 'Neon Pier', 'Cherry Hill', 'North Star',
  'High Tide', 'Eagle Peak', 'Dust Devil', 'Midnight Market', 'Temple Trail', 'Thin Ice',
  'Storm Surge', 'Last Lift', 'Rattlesnake', 'Rush Hour', 'Samurai Bridge', 'Northern Lights',
  'Sky Kingdom', 'Firefly Forest',
]
mkdirSync('test-results',{recursive:true})
async function open(width,height,touch=false) {
  const page = await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,isMobile:touch})
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type()==='error') errors.push(e.text()) })
  page.on('request',r=>{if(r.url().startsWith('http')) errors.push(r.url())})
  await page.goto(url,{waitUntil:'networkidle'})
  assert.deepEqual(errors,[])
  await page.locator('#surf').waitFor()
  return page
}
async function shot(page,name) {
  await page.screenshot({path:'test-results/'+name+'.png',animations:'disabled'})
}

try {
  const page = await open(1440,900)
  const click = id => page.locator('#'+id).click()
  assert.equal(await page.title(),'Surf or Fall')
  assert.ok(await page.locator('.brand img').evaluate(img=>img.complete && img.naturalWidth>0))
  assert.doesNotMatch(await page.locator('#home').innerText(),/\bkm\b/i)
  // The switch belongs in the action row and must be usable from the keyboard.
  const maps = await page.locator('#maps').boundingBox()
  const mode = await page.locator('#mode').boundingBox()
  assert.ok(mode.x >= maps.x + maps.width - 1 && Math.abs(mode.y - maps.y) < 14)
  await shot(page,'menu')
  await page.locator('#play').focus()
  await page.keyboard.press('ArrowRight')
  assert.ok(await page.locator('#view').isChecked())
  assert.equal(await page.locator('#title').textContent(),names[0])
  await page.keyboard.press('ArrowLeft')
  assert.ok(await page.locator('#play').isChecked())
  await click('maps')
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.card img')).every(i=>i.complete))
  assert.deepEqual(await page.locator('.card > b').allTextContents(),names)
  assert.doesNotMatch(await page.locator('#map-grid').innerText(),/\bkm\b/i)
  assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('.card img')).every(i=>i.naturalWidth===512)))
  await shot(page,'library')
  for (const grade of ['Easy','Medium','Hard']) {
    await page.getByRole('button',{name:grade,exact:true}).click()
    assert.equal(await page.locator('.card').count(),grade==='Easy' ? 6 : 7)
  }
  await page.locator('.card').filter({hasText:'Last Lift'}).click()
  assert.equal(await page.locator('#title').textContent(),'Last Lift')
  await shot(page,'last-lift')
  await click('help')
  assert.ok(await page.locator('#keys').isVisible())
  assert.deepEqual(await page.locator('#keys kbd').allTextContents(),['W','A','S','D','Space','Space','R','Esc'])
  assert.equal(await page.locator('#controls p').count(),0)
  await shot(page,'controls')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#controls').isHidden())
  await click('mute')
  assert.equal(await page.locator('#mute').getAttribute('aria-label'),'Unmute')
  await click('options')
  await click('artist')
  await page.locator('#tracks').filter({hasText:'Nihilore'}).waitFor()
  await page.locator('#credits [data-close]').click()
  await page.locator('#quality').selectOption('Low')
  await page.locator('#motion').uncheck()
  await page.locator('#ghost').check()
  await page.locator('#fov').focus()
  await page.keyboard.press('ArrowRight')
  await shot(page,'settings')
  await page.keyboard.press('Escape')
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await page.locator('#title').textContent(),'Last Lift')
  assert.equal(await page.locator('#quality').inputValue(),'Low')
  assert.equal(await page.locator('#fov').inputValue(),'79')
  assert.ok(!await page.locator('#motion').isChecked())
  assert.ok(await page.locator('#ghost').isChecked())
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#title').textContent(),'Rattlesnake')
  await page.close()
  console.log('Offline launch, all 20 previews, difficulty filters, selection and settings passed')

  const mobile = await open(390,844,true)
  const tap = id => mobile.locator('#'+id).tap()
  await shot(mobile,'mobile')
  await tap('help')
  assert.ok(await mobile.locator('#gestures').isVisible())
  await shot(mobile,'mobile-help')
  await mobile.locator('#controls [data-close]').tap()
  await tap('maps')
  await shot(mobile,'mobile-maps')
  await mobile.locator('.card').filter({hasText:'Storm Surge'}).tap()
  assert.equal(await mobile.locator('#title').textContent(),'Storm Surge')
  await tap('surf')
  await mobile.locator('#hud').waitFor()
  assert.equal(await mobile.locator('#jump').count(),0)
  // Use one contact in the middle of the scene, away from the old joystick.
  const touch = await mobile.context().newCDPSession(mobile)
  const x = 170, y = 520
  const pad = mobile.locator('#pad')
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+35,y:y-22}]})
  await pad.waitFor({timeout:2000})
  const bounds = await pad.boundingBox()
  assert.ok(Math.abs(bounds.x+bounds.width/2-x)<12 && Math.abs(bounds.y+bounds.height/2-y)<12)
  await shot(mobile,'mobile-ride')
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await pad.waitFor({state:'hidden',timeout:2000})
  // Cross the first gap with one tap. The next 72 m transfer needs a second
  // tap near the apex. Crossing 330 m proves both inputs landed successfully.
  const atStation = meters => mobile.waitForFunction(fraction => {
    const style = getComputedStyle(document.querySelector('#progress'))
    return Number(style.getPropertyValue('--fraction')) >= fraction
  }, meters/2020, {timeout:14000})
  for (const station of [109,237,270]) {
    await atStation(station)
    await mobile.touchscreen.tap(x,y)
  }
  await atStation(330)
  assert.doesNotMatch(await mobile.locator('#hud').innerText(),/jump|gap|checkpoint/i)
  await tap('pause')
  await mobile.locator('#paused').waitFor()
  await tap('pause-settings')
  await mobile.locator('#settings [data-close]').tap()
  assert.ok(await mobile.locator('#paused').isVisible())
  await tap('resume')
  await mobile.setViewportSize({width:844,height:390})
  await shot(mobile,'landscape-ride')
  await tap('pause')
  await shot(mobile,'landscape-paused')
  await tap('quit')
  await shot(mobile,'landscape')
  await tap('prev')
  assert.equal(await mobile.locator('#title').textContent(),'Thin Ice')
  await mobile.locator('label[for=view]').tap()
  await tap('maps')
  await mobile.locator('.card').filter({hasText:'Firefly Forest'}).tap()
  await shot(mobile,'firefly-menu')
  await tap('surf')
  assert.ok(await pad.isHidden())
  await tap('pause')
  await tap('skip')
  assert.equal(await mobile.locator('#run-name').textContent(),'Lighthouse Bay')
  assert.equal(await mobile.title(),'Surf or Fall')
  await tap('pause')
  await tap('quit')
  assert.ok(await mobile.locator('#personal').isHidden())
  assert.deepEqual(errors,[])
  console.log('Single-touch steering, tap, double jump, pause, settings and rotation passed')
} finally {
  if(errors.length) console.error(errors)
  await browser.close()
}
