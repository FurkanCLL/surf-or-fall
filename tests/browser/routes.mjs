// Sample an entire route in order so repeated props and empty runouts
// are visible together. The render clock can move while the rider stays put.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const server=await createServer({server:{host:'127.0.0.1',port:5286,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:400,height:225}})
  const grid=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(server.resolvedUrls.local[0]+'tests/browser/world.html',{waitUntil:'networkidle'})
  await page.evaluate(()=>{window.collectFrames=true})
  const rows=await page.evaluate(async()=>(await import('/src/game/courses.ts')).courses.map((course,index)=>{
    const {id,name,length,frame}=course
    const jumps=course.gaps.map(gap=>(gap.start+gap.end)/2)
    const high=jumps.sort((a,b)=>frame(b).y-frame(a).y)[0]
    let low=60
    for(let s=64;s<length-75;s+=4)if(frame(s).y<frame(low).y && !course.gaps.some(g=>s>=g.start && s<=g.end))low=s
    return {id,index,name,length,high,low}
  }))
  const out='test-results/routes/'
  mkdirSync(out,{recursive:true})
  const args=process.argv.slice(2)
  const finishOnly=args.includes('finish')
  const plates=[]
  async function sheet(frames,name) {
    await grid.setViewportSize({width:1200,height:Math.ceil(frames.length/3)*225})
    await grid.setContent('<style>body{display:grid;grid-template-columns:repeat(3,400px);background:#05122a;margin:0}section{position:relative}img{display:block;width:100%}b{position:absolute;bottom:0;left:0;padding:4px 8px;color:white;font:700 12px Arial;background:#071529bb}</style>'+frames.join(''))
    await grid.screenshot({path:out+name+'.jpg',quality:92})
  }
  for(const {id,index,name,length,high,low} of rows){
    if(args.length && !finishOnly && !args.includes(String(index)))continue
    const frames=[]
    const stations=finishOnly?[length-8]:[-1,...Array.from({length:10},(_,j)=>Math.round(length*(j+.55)/10)),
      Math.round(high),low,length-65,length-8].sort((a,b)=>a-b)
    // Substitute another point for an extreme already covered by the regular sweep.
    if(!finishOnly){
      for(let j=1;j<stations.length;j++)if(stations[j]-stations[j-1]<6)stations[j-1]=Math.round((stations[j-2]+stations[j])/2)
      stations.sort((a,b)=>a-b)
    }
    for(const s of stations){
      const data=await page.evaluate(([i,d])=>window.frameAt(i,d),[index,s])
      const frame='<section><img src="'+data+'"><b>'+name+(s<0?'':' · '+s+' m')+'</b></section>'
      frames.push(frame)
      if(s===length-8)plates.push(frame)
    }
    if(!finishOnly)await sheet(frames,String(index))
    // Sample the approaches flagged in review, including the frames
    // immediately before and after the apparent silhouette overlaps.
    const checks={'viper-canyon':[1714],overdrive:[2275],eventide:[419,688]}
    if(!finishOnly && checks[id])for(const centre of checks[id]){
      const strip=[]
      for(let j=-7;j<=7;j++){
        const s=centre+4*j
        const data=await page.evaluate(([i,d])=>window.frameAt(i,d),[index,s])
        strip.push('<section><img src="'+data+'"><b>'+name+' · '+s+' m</b></section>')
      }
      await sheet(strip,'approach-'+centre)
    }
    if(index===1 && !finishOnly){
      const sequence=[]
      for(const fall of [0,1,2]){
        const samples=new Set()
        for(const clock of [0,.12,.24,.36,.48,.60]){
          const data=await page.evaluate(([n,t])=>window.waterAt(n,t),[fall,clock])
          samples.add(data)
          sequence.push('<section><img src="'+data+'"><b>'+clock+' s</b></section>')
        }
        assert.equal(samples.size,6,'Waterfall '+fall+' stopped moving')
      }
      await sheet(sequence,'falls')
    }
    console.log(name)
  }
  if(plates.length===rows.length)await sheet(plates,'finish')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
