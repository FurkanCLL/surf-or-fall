// Run with "node tests/browser/sound.mjs" or append a Playwright channel, e.g.
// "chrome". Rendering offline exercises the browser's real mixer without speakers.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { preview } from 'vite'
import { chromium } from 'playwright'

const source = stripTypeScriptTypes(await readFile(new URL('../../src/sound.ts', import.meta.url), 'utf8'))
const channel = process.argv[2] || (existsSync(chromium.executablePath()) ? undefined : 'chrome')
const browser = await chromium.launch({ channel })
const server = await preview({ preview: { host: '127.0.0.1', port: 5291 } })
try {
  const page = await browser.newPage()
  // Resolve the actual production files without running a second game loop.
  await page.goto(server.resolvedUrls.local[0]+'THIRD_PARTY.txt')
  await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type:'text/javascript' }))
    const { Sound } = await import(url)
    URL.revokeObjectURL(url)
    window.Sound = Sound
  }, source)

  // Start once with each recording. The two sources must overlap on the
  // same audio clock, independent of Play, menu, pause or results changes.
  const tested = new Set()
  for (let opener=0;opener<9;opener++) {
    const result = await page.evaluate(async opener => {
      const rate = 16000
      let context, prepare
      const starts = [], filters = []
      const timeout = window.setTimeout.bind(window)
      const random = Math.random
      Math.random = () => (opener+.1)/9
      // Only accelerate the prefetch timer. The real MP3 files and the
      // entire overlap are rendered in full by the browser's audio engine.
      window.setTimeout = (fn,ms,...args) => {
        if (ms>20000) { prepare = fn; return 0 }
        return timeout(fn,ms,...args)
      }
      window.AudioContext = class extends OfflineAudioContext {
        constructor() { super(2, 146*rate, rate); context=this }
        get state() { return 'running' }
        async resume() {}
        createBiquadFilter() {
          const node = super.createBiquadFilter()
          filters.push(node)
          return node
        }
        createBufferSource() {
          const node = super.createBufferSource()
          const play = node.start.bind(node)
          node.start = (...args) => {
            if (node.loop && node.buffer.duration>10) {
              starts.push({duration:node.buffer.duration,start:args[0],channels:node.buffer.numberOfChannels})
            }
            return play(...args)
          }
          return node
        }
      }
      const sound = new window.Sound()
      sound.setVolume(0,1)
      sound.menu()
      if (context) throw Error('Playback started before the first gesture')
      sound.unlock()
      Math.random = random
      const decoded = async count => {
        for(let i=0;i<500 && starts.length<count;i++) await new Promise(done=>timeout(done,20))
        if (starts.length !== count) throw Error('Unexpected deck count '+starts.length)
      }
      await decoded(1)
      const end = starts[0].start + starts[0].duration
      const samples = []
      const actions = [
        [1,()=>{}],[2,()=>sound.start()],[4,()=>sound.pause()],[6,()=>sound.resume()],
        [7,()=>sound.start()],[9,()=>sound.stop()],[11,()=>sound.menu()],[13,()=>sound.start()],
        [end-19,async()=>{ prepare(); await decoded(2) }],
      ]
      const ticks = actions.map(([time,act])=>context.suspend(time).then(async()=>{
        const [low,air]=filters
        samples.push([Math.round(low.gain.value),Math.round(air.frequency.value)])
        await act()
        return OfflineAudioContext.prototype.resume.call(context)
      }))
      const [audio] = await Promise.all([context.startRendering(),...ticks])
      window.setTimeout = timeout
      const left = audio.getChannelData(0)
      let minimum=1,peak=0
      for (let i=Math.floor((starts[1].start-1)*rate);i<(end+2)*rate;i+=rate/4) {
        let sum=0
        for(let j=0;j<rate/4;j++) {
          const x=left[i+j]
          sum+=x*x
          peak=Math.max(peak,Math.abs(x))
        }
        minimum=Math.min(minimum,Math.sqrt(sum/(rate/4)))
      }
      return { starts,samples,minimum,peak,overlap:end-starts[1].start }
    },opener)
    const { starts,samples,minimum,peak,overlap } = result
    assert.equal(starts.length,2)
    assert.equal(starts[0].channels,2)
    assert.ok(overlap>2 && overlap<13)
    assert.ok(minimum>.0001 && peak<1,JSON.stringify(result))
    // Each suspended sample is taken before the action at that time.
    for (const index of [0,1,3,6,7]) {
      assert.ok(samples[index][0]>=3 && samples[index][1]<1550,JSON.stringify(samples))
    }
    for (const index of [2,4,5,8]) {
      assert.ok(samples[index][0]===0 && samples[index][1]>7900,JSON.stringify(samples))
    }
    tested.add(starts[0].duration)
    console.log(opener,'overlap',overlap.toFixed(2),'peak',peak.toFixed(3),'minimum RMS',minimum.toFixed(4))
  }
  assert.equal(tested.size,9)
} finally {
  await browser.close()
  await server.close()
}
