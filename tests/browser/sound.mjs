// Run with "node tests/browser/sound.mjs" or append a Playwright channel, e.g.
// "chrome". Rendering offline exercises the browser's real mixer without speakers.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { chromium } from 'playwright'

const source = stripTypeScriptTypes(await readFile(new URL('../../src/sound.ts', import.meta.url), 'utf8'))
const channel = process.argv[2] || (existsSync(chromium.executablePath()) ? undefined : 'chrome')
const browser = await chromium.launch({ channel })
try {
  const page = await browser.newPage()
  await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const { Sound } = await import(url)
    URL.revokeObjectURL(url)
    window.Sound = Sound
  }, source)

  const tracks = new Set()
  for (const theme of ['coast', 'alpine', 'desert', 'city', 'sakura', 'aurora', 'cloud', 'grove']) {
    const result = await page.evaluate(async (theme) => {
      const rate = 32000
      let context
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 25 * rate, rate)
          context = this
        }

        // Only advance time at the checkpoints we set below.
        async resume() {}
      }

      // Step the score timer against audio time. In the static menu no game
      // frame calls tick(), so the interval is the only source of new notes.
      const timers = new Set()
      let starts = 0
      window.setInterval = handler => {
        timers.add(handler)
        starts++
        return handler
      }
      window.clearInterval = handler => timers.delete(handler)
      const sound = new window.Sound()
      sound.setVolume(0, 1)
      sound.menu(theme)
      if (context) throw Error('Playback started before the first gesture')
      const before = performance.now()
      sound.unlock()
      const startupMs = Math.round(performance.now() - before)
      const rider = { speed: 43, lateral: -13, grounded: true }

      // Wake on exact audio ticks rather than wall time, so this test runs
      // consistently even with timer throttling or a busy GPU.
      const ticks = []
      for (let i = 1; i < 100; i++) {
        ticks.push(context.suspend(i / 4).then(() => {
          if (i === 2 || i === 6) sound.menu(theme)
          if (i === 9) sound.menu('city')
          if (i === 12) {
            if (starts !== 1) throw Error('Repeated menu calls restarted the title')
            sound.start(theme)
          }
          if (i === 52) sound.setVolume(1, 1)
          if (i === 53) sound.cue('jump')
          if (i === 54) sound.cue('land')
          if (i === 55) sound.cue('boost')
          if (i === 56) sound.cue('checkpoint')
          if (i === 57) sound.cue('perfect')
          if (i === 58) sound.cue('double')
          if (i === 59) sound.cue('fall')
          if (i === 60) sound.pause()
          if (i === 62) {
            sound.setVolume(1, 0)
            sound.resume()
            rider.speed = 16
          }
          if (i === 66) rider.speed = 51
          if (i === 70) {
            rider.speed = 0
            rider.grounded = false
          }
          if (i === 72) sound.cue('perfect')
          if (i === 75) sound.cue('double')
          if (i === 78) sound.cue('fall')
          if (i === 81) sound.setVolume(0, 0)
          if (i === 83) {
            sound.stop()
            sound.setVolume(0, 1)
            sound.menu(theme)
            sound.start(theme)
            sound.pause()
            sound.resume()
            sound.stop()
          }
          if (i === 86) {
            sound.setVolume(1, 0)
            sound.cue('click')
          }
          if (i === 88) sound.cue('finish')
          const expected = i < 60 ? 1 : 0
          if (timers.size !== expected) throw Error('Score timer count at tick ' + i + ': ' + timers.size)
          for (const advance of timers) advance()
          if (i >= 12) sound.tick(rider)
          return OfflineAudioContext.prototype.resume.call(context)
        }))
      }

      const [audio] = await Promise.all([context.startRendering(), ...ticks])
      const left = audio.getChannelData(0)
      const right = audio.getChannelData(1)
      function rms(start, end) {
        let energy = 0
        for (let i = start * rate; i < end * rate; i++) energy += left[i] ** 2 + right[i] ** 2
        return Math.sqrt(energy / (2 * rate * (end - start)))
      }
      let peak = 0
      for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
      return {
        startupMs, peak, menu: rms(2, 3), score: rms(3.2, 13), paused: rms(15.1, 15.45),
        slow: rms(16, 16.5), fast: rms(17, 17.5), perfect: rms(18, 18.4), double: rms(18.75, 19.15),
        fall: rms(19.5, 20), muted: rms(20.55, 20.7), ui: rms(21.5, 21.7),
        finish: rms(22, 23), silence: rms(24, 25),
      }
    }, theme)
    console.log(theme, 'peak', result.peak.toFixed(3), 'first gesture', result.startupMs, 'ms')
    tracks.add(result.score.toFixed(5))
    assert.ok(result.peak < 1, 'Full-volume output should leave headroom')
    assert.ok(result.fast > result.slow * 1.5, 'Wind should respond to speed')
    for (const key of ['menu', 'score', 'fast', 'double', 'perfect', 'fall', 'ui', 'finish']) assert.ok(result[key] > 0.001, key)
    for (const key of ['paused', 'muted', 'silence']) assert.ok(result[key] < 0.00001, key)
  }
  assert.equal(tracks.size, 8, 'All eight ride scores should produce distinct audio')
} finally {
  await browser.close()
}
