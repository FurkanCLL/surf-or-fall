import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

// Use real course lighting and the original crest. No menus or HUD in the link card.
const server = await createServer({server:{host:'127.0.0.1',port:5284,hmr:false,watch:null}})
await server.listen()
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.goto(server.resolvedUrls.local[0]+'tests/browser/world.html',{waitUntil:'networkidle'})
  await page.evaluate(async()=>{
    const logo=new Image()
    logo.src='/surf-or-fall.webp'
    await logo.decode()
    logo.style.cssText='position:fixed;left:8%;top:9%;width:61%;filter:drop-shadow(0 6px 1px #041e47) drop-shadow(0 10px 24px #082a4e66)'
    document.body.append(logo)
  })
  await page.screenshot({path:'public/share.jpg',quality:90})

  // Small favicons use the wave alone. Home-screen icons have room for the wordmark.
  const ico=[]
  for(const size of [16,32,48,180,192,512,512]) {
    const maskable=size===512 && ico.length===6
    await page.setViewportSize({width:size,height:size})
    await page.evaluate(async ({size,maskable})=>{
      const tiny=size<=48
      document.body.replaceChildren()
      const logo=new Image()
      logo.src=tiny?'/wave.svg':'/surf-or-fall.webp'
      await logo.decode()
      document.body.style.cssText='height:100vh;display:grid;place-items:center;background:'+
        (tiny?'transparent':'radial-gradient(ellipse at 42% 42%,#198d9e,#075080 46%,#04204a 83%)')
      logo.style.cssText='width:'+(tiny?100:maskable?74:94)+'%;'+(tiny?'':'filter:drop-shadow(0 0.9vw 0.6vw #031937)')
      document.body.append(logo)
    },{size,maskable})
    const png=await page.screenshot({omitBackground:true})
    if(size>=180) writeFileSync('public/'+(maskable?'maskable-512':size===180?'apple-touch-icon':'icon-'+size)+'.png',png)
    ico.push(png)
  }
  // An ICO directory followed by three PNG frames.
  const head=Buffer.alloc(54)
  head.writeUInt16LE(1,2)
  head.writeUInt16LE(3,4)
  let offset=head.length
  for(const [i,n] of [16,32,48].entries()) {
    const start=6+i*16
    head[start]=head[start+1]=n
    head.writeUInt16LE(1,start+4)
    head.writeUInt16LE(32,start+6)
    head.writeUInt32LE(ico[i].length,start+8)
    head.writeUInt32LE(offset,start+12)
    offset+=ico[i].length
  }
  writeFileSync('public/favicon.ico',Buffer.concat([head,...ico.slice(0,3)]))
} finally {
  await browser.close()
  await server.close()
}
