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

  for (const theme of ['coast', 'alpine', 'desert', 'city', 'sakura', 'aurora']) {
    const result = await page.evaluate(async (theme) => {
      const rate = 32000
      let context
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 18 * rate, rate)
          context = this
        }

        // Only advance time at the checkpoints we set below.
        async resume() {}
      }

      const sound = new window.Sound()
      sound.setVolume(0, 1)
      sound.start(theme)
      if (context) throw Error('Playback started before the first gesture')
      sound.unlock()
      const rider = { speed: 43, lateral: -13, grounded: true }
      sound.tick(rider)

      // Wake on exact audio ticks rather than wall time, so this test runs
      // consistently even with timer throttling or a busy GPU.
      const ticks = []
      for (let i = 1; i < 72; i++) {
        ticks.push(context.suspend(i / 4).then(() => {
          if (i === 40) sound.setVolume(1, 1)
          if (i === 41) sound.cue('jump')
          if (i === 42) sound.cue('land')
          if (i === 43) sound.cue('boost')
          if (i === 44) sound.cue('checkpoint')
          if (i === 48) sound.pause()
          if (i === 50) {
            sound.setVolume(1, 0)
            sound.resume()
          }
          if (i === 56) sound.setVolume(0, 0)
          if (i === 59) sound.stop()
          if (i === 60) {
            sound.setVolume(1, 0)
            sound.cue('click')
          }
          if (i === 62) sound.cue('finish')
          sound.tick(rider)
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
        peak, score: rms(0, 10), paused: rms(12.1, 12.45), wind: rms(13, 14),
        muted: rms(14.3, 14.7), ui: rms(15, 15.2), finish: rms(15.5, 16.4), silence: rms(17.5, 18),
      }
    }, theme)
    console.log(theme, result)
    assert.ok(result.peak < 1, 'Full-volume output should leave headroom')
    for (const key of ['score', 'wind', 'ui', 'finish']) assert.ok(result[key] > 0.001, key)
    for (const key of ['paused', 'muted', 'silence']) assert.ok(result[key] < 0.00001, key)
  }
} finally {
  await browser.close()
}
