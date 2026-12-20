import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Sound } from '../src/sound'

// No DOM or audio device should be required for a race to run silently.
function playWithoutAudio() {
  const sound = new Sound()
  sound.setVolume(0.5, 0)
  sound.menu()
  sound.unlock()
  sound.menu()
  sound.start()
  sound.cue('jump')
  sound.cue('perfect')
  sound.cue('fall')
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

test('a failed sample allocation cannot hang or repeatedly open audio devices', async () => {
  const context = Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  const buffer = Object.getOwnPropertyDescriptor(globalThis,'AudioBuffer')
  let opened = 0, closed = 0
  class LimitedDevice {
    constructor() { opened++ }
    createGain() { return { gain: {value:0}, connect() {} } }
    createBiquadFilter() {
      return { frequency:{value:0}, Q:{value:0}, gain:{value:0}, connect:(target:unknown)=>target }
    }
    async close() { closed++ }
  }
  class BlockedBuffer {
    constructor() { throw new Error('Allocation blocked') }
  }
  try {
    Object.defineProperty(globalThis,'AudioContext',{ configurable:true, value:LimitedDevice })
    Object.defineProperty(globalThis,'AudioBuffer',{ configurable:true, value:BlockedBuffer })
    const sound = new Sound()
    sound.menu()
    await new Promise(resolve => setTimeout(resolve,20))
    sound.unlock()
    sound.unlock()
    sound.start()
    assert.deepEqual([opened,closed],[1,1])
  } finally {
    for (const [key,descriptor] of [['AudioContext',context],['AudioBuffer',buffer]] as const) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor)
      else Reflect.deleteProperty(globalThis,key)
    }
  }
})
