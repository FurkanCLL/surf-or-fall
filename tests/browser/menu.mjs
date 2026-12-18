import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

// Exercise the actual offline export with network disabled, including the
// smaller touch layout. The hosted version is covered separately by game.mjs.
const browser = await chromium.launch({ channel:process.argv[2] || 'chrome',args:['--enable-unsafe-swiftshader'] })
const errors = []
const url = pathToFileURL('WebSurf.html').href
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
  await shot(page,'menu')
  await click('maps')
  await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete))
  assert.equal(await page.locator('.card').count(),18)
  assert.ok(await page.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth===512)))
  await shot(page,'library')
  for (const grade of ['Easy','Medium','Hard']) {
    await page.getByRole('button',{name:grade,exact:true}).click()
    assert.equal(await page.locator('.card').count(),6)
  }
  await page.locator('.card').filter({hasText:'Black Diamond'}).click()
  assert.equal(await page.locator('#title').textContent(),'Black Diamond')
  await shot(page,'diamond')
  await click('help')
  await shot(page,'controls')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#controls').isHidden())
  await click('mute')
  assert.equal(await page.locator('#mute').getAttribute('aria-label'),'Unmute')
  await click('options')
  await page.locator('#quality').selectOption('Low')
  await page.locator('#motion').uncheck()
  await page.locator('#ghost').check()
  await page.locator('#fov').focus()
  await page.keyboard.press('ArrowRight')
  await shot(page,'settings')
  await page.keyboard.press('Escape')
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await page.locator('#title').textContent(),'Black Diamond')
  assert.equal(await page.locator('#quality').inputValue(),'Low')
  assert.equal(await page.locator('#fov').inputValue(),'79')
  assert.ok(!await page.locator('#motion').isChecked())
  assert.ok(await page.locator('#ghost').isChecked())
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#title').textContent(),'Viper Canyon')
  await page.close()
  console.log('Offline launch, all 18 previews, difficulty filters, selection and settings passed')

  const mobile = await open(390,844,true)
  const tap = id => mobile.locator('#'+id).tap()
  await shot(mobile,'mobile')
  await tap('maps')
  await shot(mobile,'mobile-maps')
  await mobile.locator('.card').nth(4).tap()
  assert.equal(await mobile.locator('#title').textContent(),'Bloom')
  await tap('surf')
  await mobile.locator('#pad').waitFor()
  // Keep the stick off-centre, then release it and verify automatic recentering.
  const pad = await mobile.locator('#pad').boundingBox()
  const touch = await mobile.context().newCDPSession(mobile)
  const x = pad.x+pad.width/2
  const y = pad.y+pad.height/2
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+23,y:y-18}]})
  assert.notEqual(await mobile.locator('#stick').evaluate(e=>e.style.transform),'')
  await shot(mobile,'mobile-ride')
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await mobile.waitForFunction(()=>!document.querySelector('#stick').style.transform)
  await tap('jump')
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
  assert.equal(await mobile.locator('#title').textContent(),'Skyline')
  assert.deepEqual(errors,[])
  console.log('Touch selection, steering, jump, pause, nested settings and rotation passed')
} finally {
  if(errors.length) console.error(errors)
  await browser.close()
}
