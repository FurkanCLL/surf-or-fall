import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Sound } from '../src/sound'

// No DOM or audio device should be required for a race to run silently.
function playWithoutAudio() {
  const sound = new Sound()
  sound.setVolume(0.5, 0)
  sound.unlock()
  sound.start('sakura')
  sound.cue('jump')
  sound.tick({
    s: 5, speed: 30, offset: 0, lateral: 2, height: 45, peak: 30, elapsed: 0.1,
    grounded: false, finished: false, boosts: 0, checkpoint: 0,
  })
  sound.pause()
  sound.resume()
  sound.cue('finish')
  sound.stop()
}

test('a missing or blocked audio device does not interrupt gameplay', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  try {
    Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: undefined })
    assert.doesNotThrow(playWithoutAudio)
    class BlockedAudio {
      constructor() { throw new Error('Audio unavailable') }
    }
    Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: BlockedAudio })
    assert.doesNotThrow(playWithoutAudio)
  } finally {
    if (saved) Object.defineProperty(globalThis, 'AudioContext', saved)
    else Reflect.deleteProperty(globalThis, 'AudioContext')
  }
})
