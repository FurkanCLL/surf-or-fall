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
  'Islands','Mountains','Canyon','Downtown','Cherry Blossoms','Arctic','Brick Bay',
  'Harbor','Ski Resort','Desert','Tokyo','Temples','Glacier','Sky Castle','Golden Fields','Windvale',
  'Wind Farm','Alps','Badlands','Metro','Kyoto','Observatory','Mushrooms','Venice','Paper World','Clockwork',
]
mkdirSync('test-results',{recursive:true})
async function open(width,height,touch=false) {
  const page = await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,isMobile:touch})
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type()==='error') errors.push(e.text()) })
  page.on('request',r=>{if(r.url().startsWith('http')) errors.push(r.url())})
  // Identify the two stereo WAVs by duration on the real playback path.
  await page.addInitScript(()=>{
    window.clips=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(this.buffer?.numberOfChannels===2) {
        const ms=Math.round(this.buffer.duration*1000)
        if(ms===480 || ms===680)window.clips.push(ms)
      }
      return start.apply(this,args)
    }
  })
  await page.goto(url,{waitUntil:'networkidle'})
  assert.deepEqual(errors,[])
  await page.locator('#surf').waitFor()
  return page
}
async function checkFooter(page,touch) {
  const links=await page.locator('#settings footer button:visible').evaluateAll(nodes=>nodes.map(el=>{
    const r=el.getBoundingClientRect()
    return Math.round(r.y+r.height/2)
  }))
  assert.equal(links.length,touch ? 4 : 3)
  assert.equal(new Set(links).size,touch ? 2 : 1)
  assert.equal(links[0],links[1])
}

async function checkBrand(page) {
  const mark=await page.locator('.brand').boundingBox()
  assert.ok(Math.abs(mark.x+mark.width/2-page.viewportSize().width/2)<1)
}

async function checkScroll(page,id) {
  await page.locator('#'+id).click()
  const article=page.locator('#article')
  await article.evaluate(node=>{node.scrollTop=node.scrollHeight})
  assert.ok(await article.evaluate(node=>node.scrollTop>0 &&
    node.getBoundingClientRect().top>=node.previousElementSibling.getBoundingClientRect().bottom-.5))
  await shot(page,id+'-scroll')
  await page.locator('#policy [data-close]').click()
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
  assert.equal(await page.locator('#surf kbd').count(),0)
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
  assert.equal(await page.locator('#map-grid li:first-child button').innerText(),'Random')
  await page.waitForFunction(()=>window.clips.includes(480),null,{timeout:3500})
  assert.equal(await page.evaluate(()=>window.clips.includes(680)),false)
  await click('shuffle')
  const picked = await page.locator('#title').textContent()
  assert.notEqual(picked,names[0])
  assert.ok(await page.locator('#shuffle-off').isVisible())
  await click('next')
  assert.notEqual(await page.locator('#title').textContent(),picked)
  await click('prev')
  assert.equal(await page.locator('#title').textContent(),picked)
  await page.locator('label[for=view]').click()
  await click('surf')
  await click('pause')
  await click('skip')
  assert.deepEqual(await page.evaluate(()=>window.clips.slice(-3)),[680,480,480])
  assert.notEqual(await page.locator('#run-name').textContent(),picked)
  await click('pause')
  await click('quit')
  assert.ok(await page.locator('#shuffle-off').isVisible())
  await page.locator('label[for=play]').click()
  await click('maps')
  assert.equal(await page.locator('#shuffle').getAttribute('aria-pressed'),'true')
  for (const grade of ['Easy','Medium','Hard']) {
    await page.getByRole('button',{name:grade,exact:true}).click()
    assert.equal(await page.locator('.card').count(),grade==='Easy' ? 7 : grade==='Medium' ? 9 : 10)
  }
  await page.locator('.card').filter({hasText:'Alps'}).click()
  assert.equal(await page.locator('#title').textContent(),'Alps')
  assert.ok(await page.locator('#shuffle-off').isHidden())
  await shot(page,'last-lift')
  await click('help')
  assert.ok(await page.locator('#keys').isVisible())
  assert.deepEqual(await page.locator('#keys kbd').allTextContents(),['A','D','Space','Space','R','Esc'])
  assert.equal(await page.locator('#controls p').count(),0)
  await shot(page,'controls')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#controls').isHidden())
  await click('options')
  await checkFooter(page,false)
  await click('artist')
  await page.locator('#tracks').filter({hasText:'Nihilore'}).waitFor()
  const titles=await page.locator('#tracks ol a').allTextContents()
  assert.equal(titles.length,9)
  assert.ok(titles.includes('Motion Blur') && titles.includes('Panthalassa'))
  assert.ok(titles.every(t=>!t.includes(' \u2014 ')))
  await shot(page,'soundtrack')
  await page.locator('#credits [data-close]').click()
  for (const id of ['privacy','terms']) {
    await click(id)
    assert.equal(await page.locator('#policy-heading').innerText().then(s=>s.toLowerCase()),id==='privacy'?'privacy policy':'terms of use')
    assert.ok(await page.locator('#article a[href="https://github.com/FurkanCLL"]').count())
    await page.locator('#policy [data-close]').click()
    assert.ok(await page.locator('#settings').isVisible())
  }
  await page.locator('#quality').selectOption('Low')
  await page.locator('#motion').uncheck()
  await page.locator('#ghost').check()
  await page.locator('#fps').check()
  await page.locator('#fov').focus()
  await page.keyboard.press('ArrowRight')
  await checkScroll(page,'terms')
  await shot(page,'settings')
  await page.keyboard.press('Escape')
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await page.locator('#title').textContent(),'Alps')
  assert.equal(await page.locator('#quality').inputValue(),'Low')
  assert.equal(await page.locator('#fov').inputValue(),'79')
  assert.ok(!await page.locator('#motion').isChecked())
  assert.ok(await page.locator('#ghost').isChecked())
  assert.ok(await page.locator('#fps').isChecked())
  assert.ok(await page.locator('#fps-meter').isHidden())
  await click('surf')
  await page.locator('#fps-meter').waitFor({state:'visible',timeout:3000})
  assert.match(await page.locator('#fps-meter').textContent(),/^\d+ FPS$/)
  await click('pause')
  await click('quit')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#title').textContent(),'Badlands')
  await page.close()
  console.log('Offline launch, all 26 previews, difficulty filters, selection and settings passed')

  const mobile = await open(390,844,true)
  assert.equal(await mobile.locator('#fov').inputValue(),'88')
  const tap = id => mobile.locator('#'+id).tap()
  await checkBrand(mobile)
  await shot(mobile,'mobile')
  assert.equal(await mobile.locator('header button:visible').count(),1)
  assert.ok((await mobile.locator('.brand').boundingBox()).width>270)
  await tap('options')
  await shot(mobile,'mobile-settings')
  assert.equal(await mobile.locator('#settings input[type=checkbox]').count(),3)
  await checkFooter(mobile,true)
  await checkScroll(mobile,'privacy')
  await tap('touch-help')
  assert.ok(await mobile.locator('#gestures').isVisible())
  await shot(mobile,'mobile-help')
  await mobile.locator('#controls [data-close]').tap()
  await mobile.locator('#settings [data-close]').tap()
  await tap('maps')
  await shot(mobile,'mobile-maps')
  await mobile.locator('.card').filter({hasText:'Wind Farm'}).tap()
  assert.equal(await mobile.locator('#title').textContent(),'Wind Farm')
  await tap('surf')
  await mobile.locator('#hud').waitFor()
  assert.equal(await mobile.locator('#jump').count(),0)
  assert.equal(await mobile.evaluate(()=>window.clips.at(-1)),680)
  // Invisible touch steering: no stick overlay should exist in the DOM.
  assert.equal(await mobile.locator('#pad').count(),0)
  const touch = await mobile.context().newCDPSession(mobile)
  const x = 170, y = 520
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+35,y:y-22}]})
  await shot(mobile,'mobile-ride')
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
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
  const landscapeMark = await mobile.locator('.brand').boundingBox()
  assert.ok(landscapeMark.x < mobile.viewportSize().width * 0.15)
  await shot(mobile,'landscape')
  await tap('prev')
  assert.equal(await mobile.locator('#title').textContent(),'Windvale')
  await mobile.locator('label[for=view]').tap()
  await tap('maps')
  await mobile.locator('.card').filter({hasText:'Clockwork'}).tap()
  await shot(mobile,'clockwork-menu')
  await mobile.setViewportSize({width:390,height:844})
  await shot(mobile,'clockwork-portrait')
  await mobile.setViewportSize({width:844,height:390})
  assert.equal(await mobile.locator('#title').textContent(),'Clockwork')
  await tap('surf')
  assert.equal(await mobile.locator('#pad').count(),0)
  await tap('pause')
  await tap('skip')
  assert.equal(await mobile.locator('#run-name').textContent(),'Islands')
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
