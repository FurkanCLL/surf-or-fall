import type { Rider, Theme } from './game/types'

type Cue = 'click' | 'jump' | 'perfect' | 'boost' | 'land' | 'fall' | 'finish'
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const unit = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

// Prepare a small instrument bank once during the static preview. No device or
// playback context is involved. Each note then costs one buffer voice.
function* instruments() {
  const tau = 2 * Math.PI
  const sin = Math.sin
  const exp = Math.exp
  let seed = 0x7ae2
  function noise() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return seed / 2147483648
  }
  // Pitched samples have no significant partials above 4 kHz. Keep the extra
  // bandwidth for percussion and wind. Yield every few milliseconds on mobile.
  function* sample(seconds: number, render: (time: number, side: number) => number, rate = 12000, channels = 1) {
    const buffer = new AudioBuffer({ numberOfChannels: channels, length: Math.round(seconds * rate), sampleRate: rate })
    for (let side = 0; side < buffer.numberOfChannels; side++) {
      const data = buffer.getChannelData(side)
      for (let i = 0; i < data.length; i++) {
        data[i] = render(i / rate, side)
        if (i % 2048 === 2047) yield
      }
    }
    return buffer
  }

  // Loop points fall on whole cycles for all six strings. A small pitch spread
  // on either side keeps the centre free for the bass, drums and lead.
  const pad = yield* sample(2, (t, side) => {
    const p = tau * t
    const a = p * (side ? 221 : 219)
    const b = p * (side ? 218.5 : 221.5)
    const c = p * (side ? 219.5 : 220.5)
    return 0.21 * (sin(a) + sin(b) + sin(c) + 0.46 * sin(2 * b) + 0.3 * sin(3 * a) +
      0.22 * sin(4 * c) + 0.14 * sin(5 * b) + 0.09 * sin(7 * c))
  }, 8000, 2)
  const bass = yield* sample(0.5, t => {
    const p = tau * 220 * t
    return Math.tanh(1.05 * sin(p) + 0.36 * sin(2 * p) + 0.14 * sin(3 * p))
  })

  // Synthetic hammer, wire and glass have different partials and decay rates.
  // The hammer starts bright and leaves a pair of quietly beating strings.
  const felt = yield* sample(3.2, t => {
    const p = tau * 220 * t
    return (0.32 * sin(p) + 0.27 * sin(p * 1.0024)) * exp(-1.6 * t) +
      0.25 * sin(p * 2.001) * exp(-2.2 * t) + 0.13 * sin(p * 3.005) * exp(-3.9 * t) +
      0.07 * sin(p * 4.01) * exp(-5.4 * t) + 0.038 * noise() * exp(-53 * t)
  })
  const prism = yield* sample(3, t => {
    const p = tau * 220 * t
    return 0.48 * sin(p + 0.82 * sin(p * 2.01) * exp(-5 * t)) * exp(-1.4 * t) +
      0.15 * sin(p * 2.005) * exp(-2.2 * t) + 0.06 * sin(p * 4.19) * exp(-6 * t)
  })
  const reed = yield* sample(2.4, t => {
    const p = tau * 220 * t + 0.18 * sin(31 * t)
    return (0.42 * sin(p) + 0.16 * sin(p * 0.996) + 0.21 * sin(p * 1.997) + 0.12 * sin(3 * p)) *
      exp(-1.1 * t) * (1 - exp(-22 * t))
  })
  // A low thump, an air pocket and the dry transient all have separate tails.
  const kick = yield* sample(0.5, t => {
    const phase = tau * (53 * t + 2.45 * (1 - exp(-64 * t)))
    return Math.tanh(1.4 * sin(phase) + 0.36 * sin(phase * 2)) * exp(-10 * t) + noise() * 0.12 * exp(-260 * t)
  }, 24000)
  const rim = yield* sample(0.15, t => sin(3450 * t) * exp(-42 * t) * 0.36 + noise() * exp(-95 * t) * 0.62, 24000)
  const air = yield* sample(4, noise, 24000)
  return { pad, bass, felt, prism, reed, kick, rim, air }
}

type Bank = ReturnType<typeof instruments> extends Generator<void, infer T> ? T : never
let build = instruments()
let samples: Bank | undefined
let warming = false

// A very early gesture can finish the current work synchronously. Successive
// map changes and retries share the same immutable sample buffers.
function prepare(deadline: number) {
  while (!samples && performance.now() < deadline) {
    const item = build.next()
    // A generator closed by an allocation error cannot yield a bank again.
    // Never spin on an exhausted generator during the first gesture.
    if (item.done) {
      if (!item.value) throw new Error('Audio buffers unavailable')
      samples = item.value
    }
  }
}

function warmup() {
  if (warming || !globalThis.AudioBuffer) return
  warming = true
  function advance() {
    try {
      prepare(performance.now() + 5)
      if (!samples) setTimeout(advance, 12)
    } catch {
      // Some browsers only allow allocation after a gesture. Retry once
      // with a fresh generator when unlock has created the context.
      build = instruments()
    }
  }
  setTimeout(advance, 0)
}

type Bus = { level: GainNode; voices: Set<AudioScheduledSourceNode>; closing: boolean }
function gain(output: AudioNode, value = 1) {
  const node = output.context.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}

function bus(output: AudioNode): Bus {
  return { level: gain(output), voices: new Set(), closing: false }
}

function play(bus: Bus, source: AudioScheduledSourceNode, time: number, duration?: number) {
  bus.voices.add(source)
  source.onended = () => {
    source.disconnect()
    bus.voices.delete(source)
    if (bus.closing && !bus.voices.size) bus.level.disconnect()
  }
  source.start(time)
  if (duration !== undefined) source.stop(time + duration)
}

// Stop queued as well as sounding notes. A short fade removes the discontinuity.
function release(bus: Bus) {
  const now = bus.level.context.currentTime
  bus.closing = true
  bus.level.gain.setTargetAtTime(0, now, 0.008)
  for (const voice of bus.voices) voice.stop(now + 0.055)
  if (!bus.voices.size) bus.level.disconnect()
}

function pan(output: AudioNode, position: number) {
  const stereo = output.context.createStereoPanner()
  stereo.pan.value = position
  stereo.connect(output)
  return stereo
}

function strike(bus: Bus, sample: AudioBuffer, time: number, volume: number, rate: number,
  length: number, position = 0, output: AudioNode = bus.level, attack = 0.002, loop = false) {
  const ctx = output.context
  const source = ctx.createBufferSource()
  source.buffer = sample
  source.loop = loop
  source.playbackRate.value = rate
  const level = gain(position ? pan(output, position) : output, 0)
  const duration = loop ? length : Math.min(length, sample.duration / rate)
  level.gain.setValueAtTime(0, time)
  level.gain.linearRampToValueAtTime(volume, time + Math.min(attack, duration * 0.25))
  level.gain.setValueAtTime(volume, time + duration * (loop ? 0.66 : 0.72))
  level.gain.linearRampToValueAtTime(0, time + duration)
  source.connect(level)
  play(bus, source, time, duration)
}

function noise(buffer: AudioBuffer, output: AudioNode, frequency: number, rate = 1) {
  const ctx = output.context
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.playbackRate.value = rate
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = 0.8
  source.connect(filter).connect(output)
  return { source, filter }
}

// Wind and jump envelopes remain independent of music playback.
function sweep(bus: Bus, air: AudioBuffer, time: number, from: number, to: number,
  volume: number, duration: number, attack: number, position = 0) {
  const level = gain(position ? pan(bus.level, position) : bus.level, 0)
  const { source, filter } = noise(air, level, from)
  level.gain.setValueAtTime(0, time)
  level.gain.linearRampToValueAtTime(volume, time + attack)
  level.gain.exponentialRampToValueAtTime(0.00001, time + duration)
  filter.frequency.setValueAtTime(from, time)
  filter.frequency.exponentialRampToValueAtTime(to, time + Math.max(attack, duration * 0.65))
  play(bus, source, time, duration)
}

function makeMixer(ctx: AudioContext, fx: number, music: number) {
  const effects = bus(ctx.destination)
  effects.level.gain.value = fx
  const soundtrack = gain(ctx.destination, music)
  prepare(Infinity)
  const bank = samples!
  return { ctx, effects, soundtrack, bank }
}

type Mixer = ReturnType<typeof makeMixer>

type Track = Theme | 'title'

// Read just the selected track. The offline edition holds base64 blocks
// outside the JS module, so it can play without a server or file requests.
async function readTrack(track: Track, signal: AbortSignal) {
  const block = document.getElementById('music-'+track)
  if (block) {
    const bytes = atob(block.textContent!)
    const data = new Uint8Array(bytes.length)
    for (let i=0; i<data.length; ++i) data[i] = bytes.charCodeAt(i)
    return data.buffer
  }
  const response = await fetch('./music/'+track+'.mp3',{signal})
  if (!response.ok) throw new Error('Could not load '+track)
  return response.arrayBuffer()
}

// One source per active piece. Decode from the original stereo recording
// and use the audio clock to retain position through pause and mute.
class Music {
  private name?: Track
  private audio?: AudioBuffer
  private request?: AbortController
  private playing?: { source: AudioBufferSourceNode; fade: GainNode; start: number }
  private offset = 0
  private active = false

  private readonly mixer: Mixer
  constructor(mixer: Mixer) { this.mixer = mixer }

  private fadeOut(duration: number) {
    if (!this.playing) return
    const {source,fade,start} = this.playing
    const now = this.mixer.ctx.currentTime
    this.offset = Math.max(0, now-start) % source.buffer!.duration
    fade.gain.cancelScheduledValues(now)
    fade.gain.setTargetAtTime(0,now,duration/6)
    source.stop(now+duration)
    this.playing = undefined
  }

  select(track: Track | undefined, active: boolean) {
    if (this.name!==track) {
      this.request?.abort()
      this.request = undefined
      this.fadeOut(.48)
      this.audio = undefined
      this.offset = 0
      this.name = track
    }
    this.active = active
    if (!track || !active) {
      this.fadeOut(.07)
      return
    }
    if (this.playing || this.request) return
    if (this.audio) this.play(this.audio)
    else {
      const request = new AbortController()
      this.request = request
      // A click can unlock the title and launch a course in the same frame.
      // Let the final choice settle before starting an audio request.
      setTimeout(() => {
        if (request.signal.aborted) return
        readTrack(track,request.signal)
          .then(data => this.mixer.ctx.decodeAudioData(data))
          .then(buffer => {
            if (request.signal.aborted) return
            this.audio = buffer
            if (this.active) this.play(buffer)
          })
          .catch(() => {
            // A missing song must never stop steering, effects or the clock.
          })
          .finally(() => { if (this.request===request) this.request = undefined })
      }, 50)
    }
  }

  private play(buffer: AudioBuffer) {
    const {ctx,soundtrack} = this.mixer
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const fade = gain(soundtrack,0)
    source.connect(fade)
    const now = ctx.currentTime
    fade.gain.setTargetAtTime(.9, now, this.offset ? .035 : .16)
    source.onended = () => { source.disconnect(); fade.disconnect() }
    source.start(now,this.offset)
    this.playing = {source,fade,start:now-this.offset}
  }
}

function breeze(bus: Bus, bank: Bank, frequency: number, rate: number, position: number) {
  const level = gain(pan(bus.level, position), 0)
  const { source, filter } = noise(bank.air, level, frequency, rate)
  filter.Q.value = 1.2
  play(bus, source, bus.level.context.currentTime)
  return { gain: level.gain, cutoff: filter.frequency }
}

class Motion {
  readonly bus: Bus
  private readonly left
  private readonly right
  private readonly slide
  private readonly low
  private lastTick = -1
  private speed = 0

  constructor(mixer: Mixer) {
    this.bus = bus(mixer.effects.level)
    this.left = breeze(this.bus, mixer.bank, 350, 0.73, -0.84)
    this.right = breeze(this.bus, mixer.bank, 390, 0.95, 0.84)
    this.slide = breeze(this.bus, mixer.bank, 800, 1.18, 0)
    this.low = breeze(this.bus, mixer.bank, 110, 0.61, 0)
  }

  tick(rider: Rider) {
    const now = this.bus.level.context.currentTime
    const dt = now - this.lastTick
    if (dt < 0.025) return
    this.lastTick = now

    // Air pressure grows with speed. The outside ear catches the gust first
    // on a carve. Shortly after acceleration the rush settles back down.
    const speed = unit(rider.speed / 55)
    const turn = Math.max(-1, Math.min(1, rider.lateral / 16))
    const surge = Math.max(0, speed - this.speed)
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 2.6))
    const gust = 0.92 + 0.08 * Math.sin(now * 3.2) + 0.04 * Math.sin(now * 8.7)
    const air = (speed * speed * 0.058 + surge * 0.09) * gust * (rider.grounded ? 1 : 1.28)
    this.left.gain.setTargetAtTime(air * (1 + turn * 0.55), now, 0.096)
    this.right.gain.setTargetAtTime(air * (1 - turn * 0.55), now, 0.096)
    this.left.cutoff.setTargetAtTime(140 + 510 * speed * gust, now, 0.14)
    this.right.cutoff.setTargetAtTime(200 + 540 * speed * gust, now, 0.14)
    this.low.gain.setTargetAtTime(speed * 0.112, now, 0.1)
    this.low.cutoff.setTargetAtTime(75 + 62 * speed * gust, now, 0.17)
    this.slide.gain.setTargetAtTime(rider.grounded ? speed * (0.012 + Math.abs(turn) * 0.034) : 0, now, 0.028)
    this.slide.cutoff.setTargetAtTime(720 + speed * 820 + Math.abs(turn) * 1420, now, 0.055)
  }
}

export class Sound {
  private mixer?: Mixer
  private unavailable = false
  private score?: Music
  private motion?: Motion
  private result?: Bus
  private theme?: Theme
  private title = false
  private paused = false
  private effects = 0.55
  private music = 0.42

  // Only a gesture creates a context. menu() or start() can arrive earlier,
  // in which case the requested song is ready to start on the first tap.
  unlock() {
    if (this.unavailable || !globalThis.AudioContext || !globalThis.AudioBuffer) return
    let opening: AudioContext | undefined
    try {
      if (!this.mixer) {
        opening = new AudioContext()
        this.mixer = makeMixer(opening, this.effects, this.music)
        this.score = new Music(this.mixer)
      }
      if (this.mixer.ctx.state !== 'running') void this.mixer.ctx.resume().catch(() => {})
      this.sync()
    } catch {
      // Do not open a new device on every key press if setup was refused.
      this.unavailable = true
      if (opening) void opening.close().catch(() => {})
    }
  }

  setVolume(effects: number, music: number) {
    this.effects = unit(effects)
    this.music = unit(music)
    if (!this.mixer) return
    const { ctx, effects: fx, soundtrack } = this.mixer
    fx.level.gain.setTargetAtTime(this.effects, ctx.currentTime, 0.012)
    soundtrack.gain.setTargetAtTime(this.music, ctx.currentTime, 0.012)
    this.sync()
  }

  private sync() {
    if (!this.mixer || !this.theme) return
    this.score?.select(this.title ? 'title' : this.theme,!this.paused && this.music > 0)
    if (this.paused || !this.effects || this.title) {
      if (this.motion) release(this.motion.bus)
      this.motion = undefined
    } else this.motion ??= new Motion(this.mixer)
  }

  menu(theme: Theme) {
    warmup()
    if (!this.title) this.stop()
    this.theme = theme
    this.title = true
    this.resume()
  }

  start(theme: Theme) {
    // Restarting the run should not restart the music or fetch it twice.
    if (this.theme===theme && !this.title) {
      this.resume()
      return
    }
    this.stop()
    // A very quick retry can arrive during the previous finish fanfare.
    if (this.result) release(this.result)
    this.result = undefined
    this.theme = theme
    this.resume()
  }

  pause() {
    this.paused = true
    this.sync()
  }

  resume() {
    this.paused = false
    this.sync()
  }

  stop() {
    this.pause()
    this.theme = undefined
    this.title = false
    this.score?.select(undefined,false)
  }

  tick(rider: Rider) {
    this.motion?.tick(rider)
  }

  cue(name: Cue) {
    if (!this.mixer || !this.effects) return
    const { ctx, bank } = this.mixer
    const time = ctx.currentTime
    // UI and result tones can ring over a scene cut. Other cues fade on pause.
    if (name === 'finish') this.result ??= bus(this.mixer.effects.level)
    const effects = name === 'click' ? this.mixer.effects : name === 'finish' ? this.result : this.motion?.bus
    if (!effects) return
    if (name === 'click') {
      strike(effects, bank.rim, time, 0.115, 1.22, 0.09)
      strike(effects, bank.felt, time, 0.086, 2.2, 0.1)
    } else if (name === 'land') {
      strike(effects, bank.kick, time, 0.12, 1.26, 0.19)
      sweep(effects, bank.air, time, 1270, 340, 0.14, 0.27, 0.012)
    } else if (name === 'jump') {
      sweep(effects, bank.air, time, 300, 2040, 0.143, 0.38, 0.071, -0.28)
      sweep(effects, bank.air, time + 0.027, 460, 1630, 0.095, 0.27, 0.064, 0.38)
    } else if (name === 'fall') {
      sweep(effects, bank.air, time, 1590, 110, 0.22, 0.68, 0.16)
      const drop = ctx.createBufferSource()
      drop.buffer = bank.bass
      drop.playbackRate.setValueAtTime(0.89, time)
      drop.playbackRate.exponentialRampToValueAtTime(0.18, time + 0.43)
      const level = gain(effects.level, 0)
      level.gain.linearRampToValueAtTime(0.093, time + 0.05)
      level.gain.linearRampToValueAtTime(0, time + 0.5)
      drop.connect(level)
      play(effects, drop, time, 0.5)
    } else if (name === 'boost') {
      sweep(effects, bank.air, time, 230, 2680, 0.21, 0.67, 0.15)
      strike(effects, bank.kick, time, 0.138, 0.79, 0.38)
      strike(effects, bank.reed, time, 0.134, hz(55) / 220, 0.63)
    } else {
      const finish = name === 'finish'
      if (name === 'perfect') sweep(effects, bank.air, time, 300, 2250, 0.145, 0.42, 0.076)
      const notes = finish ? [48, 55, 60, 64, 67, 74, 79] : [72, 76, 79]
      notes.forEach((note, i) => {
        const when = time + i * (finish ? 0.095 : 0.052)
        const rate = hz(note) / 220
        strike(effects, bank.prism, when, finish ? 0.12 : 0.095, rate, 1.2, i % 2 ? 0.25 : -0.25)
        if (finish && i < 4) strike(effects, bank.pad, when, 0.076, rate, 1.4, 0, effects.level, 0.16, true)
      })
    }
  }
}
