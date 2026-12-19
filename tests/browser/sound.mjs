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

  const tracks = new Set()
  for (const theme of ['title','coast','alpine','desert','city','sakura','aurora','cloud','grove']) {
    const result = await page.evaluate(async theme => {
      const rate = 24000
      let context
      const starts = []
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 12 * rate, rate)
          context = this
        }
        async resume() {}
        createBufferSource() {
          const node = super.createBufferSource()
          const play = node.start.bind(node)
          node.start = (...args) => {
            if (node.loop && node.buffer.duration > 10) {
              starts.push({duration:node.buffer.duration, offset:args[1], channels:node.buffer.numberOfChannels})
            }
            return play(...args)
          }
          return node
        }
      }
      const sound = new window.Sound()
      sound.setVolume(0,1)
      if (theme==='title') sound.menu('coast')
      else sound.start(theme)
      if (context) throw Error('Playback started before the first gesture')
      sound.unlock()
      // Let the MP3 decode before starting the audio clock.
      for (let i=0; i<500 && !starts.length; i++) await new Promise(done=>setTimeout(done,20))
      if (starts.length !== 1) throw Error('Could not decode '+theme)
      const ticks = []
      const rider = {speed:18,lateral:4,grounded:true}
      for (let i=1;i<48;i++) {
        ticks.push(context.suspend(i/4).then(()=>{
          if (i===6 && theme==='title') sound.menu('city')
          if (i===12) sound.pause()
          if (i===16) sound.resume()
          if (i===23) sound.setVolume(1,0)
          if (i===28) rider.speed=54
          if (i===32) sound.cue('boost')
          if (i===35) sound.cue('jump')
          if (i===37) sound.cue('perfect')
          if (i===39) sound.cue('fall')
          if (i===42) sound.stop()
          sound.tick(rider)
          return OfflineAudioContext.prototype.resume.call(context)
        }))
      }
      const [audio] = await Promise.all([context.startRendering(),...ticks])
      const left = audio.getChannelData(0)
      const right = audio.getChannelData(1)
      const rms = (start,end) => {
        let sum = 0
        for (let i=start*rate;i<end*rate;i++) sum += left[i]**2+right[i]**2
        return Math.sqrt(sum/(2*rate*(end-start)))
      }
      return {
        starts, music:rms(.5,2.95), paused:rms(3.2,3.8), resumed:rms(4.5,5.6),
        slow:rms(6.5,7), fast:rms(7.5,8), boost:rms(8,8.5), stopped:rms(11.5,12),
      }
    },theme)
    assert.equal(result.starts.length,2,'Only pause and resume should interrupt playback')
    assert.ok(result.starts[1].offset > 2.9)
    assert.equal(result.starts[0].channels,2)
    assert.ok(result.music>.001 && result.resumed>.001)
    assert.ok(result.stopped<.00001 && result.paused<.00001)
    if (theme!=='title') assert.ok(result.fast > result.slow*1.5 && result.boost>.001)
    tracks.add(result.music.toFixed(6))
    console.log(theme,Math.round(result.starts[0].duration)+'s', 'stereo loop and resume passed')
  }
  assert.equal(tracks.size,9,'The title and eight rides should be distinct')
} finally {
  await browser.close()
  await server.close()
}
