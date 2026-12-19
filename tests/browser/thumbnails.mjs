// Rebuild the map library directly from the playable scenes. Keep Chromium
// at a fixed size so browsing never requires one WebGL context per map.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host:'127.0.0.1', port:5283, hmr:false, watch:null } })
await server.listen()
const browser = await chromium.launch({channel:process.argv[2] || 'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:512,height:288}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{ if (e.type()==='error') errors.push(e.text()) })
  await page.goto(server.resolvedUrls.local[0]+'tests/browser/world.html',{waitUntil:'networkidle'})
  const ids = await page.evaluate(async () => (await import('/src/game/courses.ts')).courses.map(c=>c.id))
  mkdirSync('public/maps',{recursive:true})
  for (const [i,id] of ids.entries()) {
    await page.evaluate(index=>window.frameAt(index),i)
    await page.screenshot({path:`public/maps/${id}.jpg`,quality:88})
    console.log(id)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
