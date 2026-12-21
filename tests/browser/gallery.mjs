// Compare the three routes in each family side by side. Capture through
// the real camera at a high jump and in a low turn as well as in portrait.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server=await createServer({server:{host:'127.0.0.1',port:5285,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',entry=>{if(entry.type()==='error')errors.push(entry.text())})
  await page.goto(server.resolvedUrls.local[0]+'tests/browser/world.html',{waitUntil:'networkidle'})
  const rows=await page.evaluate(async()=>{
    const {courses}=await import('/src/game/courses.ts')
    const themes=[...new Set(courses.map(c=>c.theme))]
    return themes.flatMap(theme=>courses.filter(c=>c.theme===theme).map(course=>{
      const jumps=course.gaps.map(gap=>(gap.start+gap.end)/2)
      const high=jumps.sort((a,b)=>course.frame(b).y-course.frame(a).y)[0]
      let low=Infinity,turn=0
      for(let s=80;s<course.length-90;s+=10) {
        const f=course.frame(s)
        if(f.y<low && !course.gaps.some(g=>s>=g.start && s<g.end)) {
          low=f.y
          turn=s
        }
      }
      return {index:courses.indexOf(course),name:course.name,high,turn}
    }))
  })
  assert.equal(rows.length,23)
  mkdirSync('test-results',{recursive:true})
  const grid=await browser.newPage()
  const modes=process.argv.slice(2)
  for(const mode of modes.length?modes:['high','turn','portrait','preview']){
    const portrait=mode==='portrait' || mode==='phone'
    const width=mode==='phone'?390:portrait?212:420
    const height=mode==='phone'?844:portrait?386:236
    await page.setViewportSize({width,height})
    // The full phone check includes safe spacing below the actual game title.
    const phone=mode==='phone' ? await browser.newPage({
      viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce',
    }) : null
    if(phone)await phone.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
    const frames=[]
    for(const entry of rows) {
      if(phone) {
        await phone.locator('#maps').tap()
        await phone.locator('.card').nth(entry.index).tap()
        assert.equal(await phone.locator('#title').textContent(),entry.name)
      } else await page.evaluate(([i,s])=>window.frameAt(i,s),[entry.index,entry[mode]??-1])
      const data=await (phone??page).screenshot({type:'jpeg',quality:90})
      frames.push('<section><img src="data:image/jpeg;base64,'+data.toString('base64')+'"><b>'+entry.name+'</b></section>')
    }
    await phone?.close()
    const columns=portrait?8:3
    await grid.setViewportSize({width:columns*width,height:Math.ceil(frames.length/columns)*height})
    await grid.setContent(`<style>body{display:grid;grid-template-columns:repeat(${columns},1fr);margin:0}section{position:relative}img{display:block}b{position:absolute;bottom:0;left:0;right:0;padding:17px 12px 9px;color:white;font:italic 900 17px Arial;background:linear-gradient(transparent,#071529bc)}</style>`+frames.join(''))
    if(phone) {
      await grid.addStyleTag({content:'b{display:none}body{zoom:.5}'})
      await grid.setViewportSize({width:width*columns/2,height:Math.round(height*1.5)})
    }
    await grid.screenshot({path:'test-results/'+mode+'-grid.png'})
    console.log(mode,frames.length)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
