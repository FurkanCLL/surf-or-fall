import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({server:{host:'127.0.0.1',port:5280,hmr:false,watch:null}})
await server.listen()
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const [width,height,...shots] = process.argv.slice(2)
  const page = await browser.newPage({viewport:{width:Number(width),height:Number(height)}})
  page.on('console',msg=>{ if (msg.type()==='error') console.error(msg.text()) })
  page.on('pageerror',err=>console.error(err))
  const url = server.resolvedUrls.local[0]
  mkdirSync('test-results',{recursive:true})
  const scene = shots[0] !== 'home'
  await page.goto(url + (scene?'tests/browser/world.html':''),{waitUntil:'networkidle'})
  for (const shot of shots) {
    if (scene) await page.evaluate(args=>window.frameAt(...args),shot.split('-').map(Number))
    await page.screenshot({path:'test-results/'+shot+'-'+width+'.png'})
    console.log(shot, width)
  }
} finally {
  await browser.close()
  await server.close()
}
