import type { Rider, Theme } from './game/types'

type Cue = 'click' | 'jump' | 'double' | 'perfect' | 'boost' | 'checkpoint' | 'land' | 'fall' | 'finish'
type Lead = 'felt' | 'harp' | 'prism' | 'reed' | 'lute' | 'brass'
type Part = Theme | 'title'
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const unit = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

// The first note is the bass. Inversions keep common tones in place when
// the chord changes so the strings don't jump an octave every bar.
const voicings: Record<string, number[]> = {
  C: [36, 48, 55, 62, 64], E: [40, 48, 55, 60, 67], F: [41, 48, 55, 57, 64],
  G: [43, 50, 55, 59, 64], A: [33, 48, 52, 59, 62], D: [38, 50, 57, 60, 65],
  g: [43, 50, 55, 60, 62], f: [41, 48, 53, 60, 67], e: [40, 50, 55, 59, 64],
  a: [33, 48, 52, 55, 60], d: [38, 53, 57, 60, 64], b: [35, 50, 55, 59, 62],
  B: [34, 50, 53, 57, 60], s: [38, 50, 55, 57, 62], m: [40, 52, 56, 59, 62],
}
const pitches: Record<string, number> = {
  c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72, D: 74, E: 76, F: 77, G: 79, x: 68, y: 70,
}

// The drums, bass and second plucked voice use a sixteenth-note grid.
// A dot is a rest. Bass intervals are in scale degrees, plucks index the voicing.
const grooves = {
  tide:   ['k.....k...k.....', '....s.......s..r', '..h...h..h....o.', '1.....1...8..5..', '....2..3..1..4..'],
  breaks: ['k.....k..k....k.', '....s......rs...', '..h.h..hh.h...o.', '1..8..5..1....5.', '..3..4..2..3.1..'],
  climb:  ['k.........k.....', '........s......r', '....h..h....h...', '1.........5..8..', '1..2..3..4..3..2'],
  sand:   ['k..k......k..k..', '....r...s...r...', '..h..h.h.hh...h.', '1.....5...1..8..', '..3...2.1..2..4.'],
  metro:  ['k...k...k...k...', '....s.......s...', '..o...o...o...oh', '..1..15...8..51.', '..3...2...3...4.'],
  garden: ['k.....k.........', '........r.....r.', '...h..h...h....h', '1...........5...', '1...2.4...3..2..'],
  frost:  ['k...............', '........s.......', '......h.......h.', '1.........8.....', '1.....3.....4...'],
  sky:    ['k......kk....k..', '....s.....r.s...', '..h.h.h...oh..h.', '1..5...81....5..', '1.2.3.4...3.4.2.'],
  woods:  ['k....k....k.....', '...r....s....r..', '..h..h..h..h..h.', '1....8....5.....', '3..2..4..3..1...'],
}

interface Song {
  bpm: number
  key: number
  lead: Lead
  groove: keyof typeof grooves
  changes: string
  melody: string[]
}

// Original A and B phrases. Lowercase starts at middle C, uppercase an octave
// higher. Each cell is an eighth note, with hyphens holding the previous pitch.
const songs: Record<Part, Song> = {
  // Afterglow · title
  title: {
    bpm: 86, key: 3, lead: 'felt', groove: 'tide', changes: 'FECgFdAe' + 'agFEdsGC',
    melody: [
      'a--g.e-g', 'C---..ge', 'd--e...g', 'D--C-g..', '.a-.g-e-', 'f---.a-C', 'b--a-.g-', 'e----...',
      'E--D-C.g', '..D--b.g', 'a--C.g--', 'e--.g-C-', 'a---g-fe', 'd--.g-a-', 'b-.D--g-', 'e-----..',
    ],
  },
  // Rip current · syncopated keys and skipping garage drums
  coast: {
    bpm: 116, key: 2, lead: 'harp', groove: 'breaks', changes: 'FCaGFEag' + 'dEFGaeFg',
    melody: [
      'C-.a-g.e', '.g--.e-g', 'a-.C-.E-', 'D---.b.g', 'C-.a-g.e', 'g--.e-g-', 'a--.D-C-', 'g---..ed',
      'f-.a.C-a', 'g--.C-E-', '.C-.a-g-', 'b---.D--', 'E-C-a-.C', '.b--g-e-', 'a-.g.e-g', 'd----...',
    ],
  },
  // North pass · open fifths and bowed strings
  alpine: {
    bpm: 98, key: -2, lead: 'reed', groove: 'climb', changes: 'CbgFaGfC' + 'dFsGFaGC',
    melody: [
      'g---..CD', 'b---.g--', 'd-.g---a', 'C-----..', 'e--a-.b-', 'D----.b-', 'C---g---', 'e-----..',
      'f--.a-C-', 'E---.D-C', 'a---.g--', 'b-----g-', 'a-C--.ga', 'e---.C--', 'D--b.g--', 'C-----..',
    ],
  },
  // Mirage · borrowed flat seventh and hand drums
  desert: {
    bpm: 107, key: -1, lead: 'lute', groove: 'sand', changes: 'aBameFam' + 'dBafDedm',
    melody: [
      'a-.e-a.b', 'y---a.f-', 'e-a.C-b-', 'x---.e..', 'g--e.b-g', 'a.C-.ag-', 'e-a-a-bC', 'b-.x-e..',
      'd-f.a--C', 'y--.a-f-', 'e--a.b-C', 'g--.a.g-', 'f-a.C-a-', 'b---g-e-', 'f-.a-.fe', 'x----.e-',
    ],
  },
  // Last train · sidechained pads, octave bass
  city: {
    bpm: 124, key: 4, lead: 'brass', groove: 'metro', changes: 'AeFGaCFd' + 'FGeaFdsG',
    melody: [
      'e-.a-.b-', '..D-b-g-', 'C-.a-.C-', '.b-.g.d-', 'e-.a-.b-', '..E-D-C-', 'a--.g-e-', 'f---.d..',
      'a..C-.E-', 'D-.g-.b-', 'g..b-.D-', 'C---.a--', 'a..C-.E-', 'F-.E-.C-', 'D-.a-.g-', 'b----...',
    ],
  },
  // Paper boats · suspended pentatonic phrases
  sakura: {
    bpm: 94, key: 5, lead: 'harp', groove: 'garden', changes: 'sdCagFEs' + 'FCsgaCdG',
    melody: [
      'd--.g-aC', 'a--.g-e-', 'g--.e.d-', 'c----...', 'g.a-D--C', 'a--.g-e-', 'd-e-g---', 'd----...',
      'a--C.a-g', 'e.g-C---', 'D---.C-a', 'g----.ed', 'a-C-E---', 'D-.C-.g-', 'a--.e-g-', 'd-----..',
    ],
  },
  // Polar light · slow glass echoes
  aurora: {
    bpm: 76, key: 1, lead: 'prism', groove: 'frost', changes: 'AeFsdgeA' + 'FGeAdFea',
    melody: [
      'e-----b-', 'D---..g-', 'a--.C---', 'd-----..', '..a-g--e', 'd---..C-', 'b---g---', 'e-----..',
      'C--.E---', 'D---..b-', 'g--.b---', 'a----.e-', 'f---..C-', 'a---.g--', 'e--.b---', 'a-----..',
    ],
  },
  // Updraft · a bright, fast half-time break
  cloud: {
    bpm: 140, key: 0, lead: 'felt', groove: 'sky', changes: 'CgFaCFGg' + 'aGeFCdsG',
    melody: [
      'G--E.D-C', 'D--.g---', 'a-C-.a-g', 'e--.a-b-', 'C--E.G-E', 'C--.a-g-', 'D-b-g-.b', 'C---.g..',
      'a--.C-D-', 'b-.g-.b-', 'e--.g-b-', 'C----.ga', 'E--G.E-D', 'C-.a-.f-', 'd-g-a-.C', 'D----...',
    ],
  },
  // Lantern field · displaced accents and distant wooden flutes
  grove: {
    bpm: 89, key: -3, lead: 'prism', groove: 'woods', changes: 'daBedagd' + 'fCgAdBfs',
    melody: [
      '.a--f-e-', 'c---.e.a', 'y--a-.f-', 'e-----..', '.f--a-C-', 'e---.g.a', 'd--g-.C-', 'a-----..',
      'f--.g-a-', 'E---D-C-', 'g--.C-D-', 'a-----e-', 'f--.a-C-', 'y--.f-d-', 'c-f-g-a-', 'd-----..',
    ],
  },
}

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
  const harp = yield* sample(2.4, t => {
    const p = tau * 220 * t
    const string = p + 0.42 * (1 - exp(-53 * t))
    return 0.42 * sin(string) * exp(-2.3 * t) + 0.28 * sin(2 * string) * exp(-3.7 * t) +
      0.16 * sin(3.003 * string) * exp(-5 * t) + 0.12 * sin(5.017 * string) * exp(-9 * t) +
      0.09 * (sin(7.025 * string) + noise()) * exp(-38 * t)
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
  // Two strings a few cents apart and a short pitch scoop on the attack.
  const lute = yield* sample(2, t => {
    const p = tau * (220 * t - 0.36 * (1 - exp(-26 * t))) + 0.14 * sin(24 * t)
    return 0.24 * (sin(p) + sin(p * 1.004)) * exp(-2.2 * t) +
      (0.24 * sin(2 * p) + 0.18 * sin(3 * p) + 0.16 * sin(4.01 * p)) * exp(-3.8 * t) +
      0.13 * (sin(6 * p) + sin(7 * p)) * exp(-8 * t)
  })
  const brass = yield* sample(2, t => {
    const p = tau * 220 * t + 0.4 * exp(-33 * t)
    const filter = 1.2 * exp(-5.3 * t)
    return 0.26 * (sin(p - filter * sin(p)) + sin(1.007 * p - filter * sin(1.007 * p)) +
      sin(0.994 * p - filter * sin(0.994 * p))) * exp(-1.45 * t)
  })

  // A low thump, an air pocket and the dry transient all have separate tails.
  const kick = yield* sample(0.5, t => {
    const phase = tau * (53 * t + 2.45 * (1 - exp(-64 * t)))
    return Math.tanh(1.4 * sin(phase) + 0.36 * sin(phase * 2)) * exp(-10 * t) + noise() * 0.12 * exp(-260 * t)
  }, 24000)
  const drum = yield* sample(0.53, t => {
    const p = tau * (123 * t + 0.6 * (1 - exp(-70 * t)))
    return 0.52 * sin(p) * exp(-9 * t) + 0.29 * sin(1.59 * p) * exp(-16 * t) +
      0.33 * (noise() + sin(3.43 * p)) * exp(-94 * t)
  }, 24000)
  let last = 0
  let body = 0
  const snare = yield* sample(0.38, t => {
    body += 0.8 * (noise() - body)
    const crack = body - last
    last += 0.34 * crack
    const clap = t < 0.022 ? exp(-240 * (t % 0.011)) : exp(-19 * (t - 0.022))
    return 0.36 * sin(tau * (175 * t + 0.24 * (1 - exp(-62 * t)))) * exp(-24 * t) +
      0.5 * crack * clap + body * 0.17 * exp(-13 * t)
  }, 24000)
  const rim = yield* sample(0.15, t => sin(3450 * t) * exp(-42 * t) * 0.36 + noise() * exp(-95 * t) * 0.62, 24000)
  const shaker = yield* sample(0.34, t => {
    const value = noise()
    const high = value - last
    last = value
    return 0.4 * high * exp(-16 * t)
  }, 24000)
  const air = yield* sample(4, noise, 24000)
  return { pad, bass, felt, harp, prism, reed, lute, brass, kick, drum, snare, rim, shaker, air }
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

// Convolution needs the device's sample rate, known only after unlock. Reuse
// the noise buffer for a diffuse stereo tail and roll off high frequencies.
function impulse(ctx: AudioContext, air: AudioBuffer) {
  const hall = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.92), ctx.sampleRate)
  const noise = air.getChannelData(0)
  const decay = Math.exp(-2.68 / ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const data = hall.getChannelData(side)
    let tail = 1
    let room = 0
    const delay = Math.round((0.027 + side * 0.008) * ctx.sampleRate)
    for (let i = delay; i < data.length; i++) {
      const sample = noise[(2 * i + side) % noise.length]
      room += 0.28 * (sample - room)
      data[i] = (room + 0.09 * sample) * tail
      tail *= decay
    }
  }
  return hall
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

// These sweeps double as soft cymbal washes at changes of musical section.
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
  return { ctx, effects, soundtrack, bank, hall: impulse(ctx, bank.air) }
}

type Mixer = ReturnType<typeof makeMixer>

// The lead, echo and chords share one room per active score. Keep the low end
// and drums dry. Two quieter, hard-panned taps answer the lead in tempo.
function space(bus: Bus, hall: AudioBuffer, step: number) {
  const ctx = bus.level.context
  const room = ctx.createConvolver()
  room.buffer = hall
  room.connect(gain(bus.level, 0.51))
  const chords = gain(bus.level)
  chords.connect(room)
  const melody = gain(chords)
  for (const side of [-1, 1]) {
    const delay = ctx.createDelay(1.5)
    delay.delayTime.value = step * (side < 0 ? 3 : 6)
    melody.connect(delay).connect(gain(pan(chords, side * 0.78), side < 0 ? 0.27 : 0.13))
  }
  return { chords, melody, strings: gain(chords) }
}

class Music {
  theme: Theme
  private readonly song: Song
  private readonly bank: Bank
  private readonly bus: Bus
  private readonly room
  private readonly step: number
  private readonly origin: number
  private readonly title: boolean
  private readonly timer: ReturnType<typeof setInterval>
  private next: number
  private refresh = true

  constructor(mixer: Mixer, theme: Theme, title: boolean, first: number) {
    this.theme = theme
    this.title = title
    this.song = songs[title ? 'title' : theme]
    this.bank = mixer.bank
    this.bus = bus(mixer.soundtrack)
    this.step = 15 / this.song.bpm
    this.room = space(this.bus, mixer.hall, this.step)
    this.origin = mixer.ctx.currentTime + 0.03 - first * this.step
    this.next = first
    this.schedule()
    // The title screen has no animation loop. Its clock must also work while
    // choosing a map or while a settings dialog covers the game.
    this.timer = setInterval(() => this.schedule(), 150)
  }

  schedule() {
    const now = this.bus.level.context.currentTime
    const first = Math.ceil((now - this.origin) / this.step)
    if (this.next < first) {
      this.next = first
      this.refresh = true
    }
    while (this.origin + this.next * this.step < now + 0.62) {
      this.arrange(this.next, this.origin + this.next * this.step)
      this.refresh = false
      this.next++
    }
  }

  private arrange(index: number, time: number) {
    const { changes, key, groove, melody, lead } = this.song
    const slot = index % 16
    const bar = Math.floor(index / 16) % changes.length
    const section = Math.floor(index / (16 * 8)) % 4
    const within = bar % 8
    const chord = voicings[changes[bar]]
    const step = this.step
    const bank = this.bank
    const [kick, snare, hats, low, pluck] = grooves[groove]
    const quiet = section === 2 && within < 4
    const acoustic = groove === 'sand' || groove === 'woods' || groove === 'garden'
    const dance = groove === 'metro' || groove === 'sky' || groove === 'breaks'
    const lift = section === 1 || section === 3
    const intro = this.title && section === 0 && within < 4
    const fill = within === 7 && slot >= 12
    const swing = groove === 'breaks' || groove === 'tide' ? 0.13 : 0
    const hit = time + (slot % 2 ? swing * step : 0)

    // Start with a chord on any resume, even in the middle of a phrase.
    if (slot === 0 || this.refresh) {
      for (let i = 1; i < chord.length; i++) {
        const length = (16 - slot) * step + 0.92
        const level = acoustic ? 0.055 : dance ? 0.09 : 0.1
        strike(this.bus, bank.pad, time, lift ? 1.18 * level : level, hz(chord[i] + key) / 220,
          length, 0, this.room.strings, 0.48, true)
        if (intro || quiet || (within % 2 === 0 && i < 4)) {
          strike(this.bus, bank.felt, time + 0.028 * i, 0.073, hz(chord[i] + key) / 220,
            length, (i - 2) * 0.18, this.room.chords)
        }
      }
      if (within === 7) sweep(this.bus, bank.air, time, 530, 4200, 0.055, 17 * step, 15.9 * step)
    }

    // Sustain the sub during the break and let the kick lead on the downbeat.
    if (low[slot] !== '.' || this.refresh) {
      const bass = chord[0] + key + (low[slot] === '8' ? 12 : low[slot] === '5' ? 7 : 0)
      const next = low.slice(slot + 1).search(/[158]/)
      const duration = (next < 0 ? 16 - slot : next + 1) * step
      strike(this.bus, bank.bass, hit + (kick[slot] === 'k' ? 0.06 : 0), quiet || intro ? 0.105 : 0.131,
        hz(bass) / 220, duration * 0.92, 0, this.bus.level, 0.034, true)
    }

    // The map chosen behind the title screen colours its answering voice.
    // Keeping the same bar position avoids restarting the intro on each click.
    if (pluck[slot] !== '.' && !quiet && (lift || slot < 9 || within % 2)) {
      const instrument = this.title ? songs[this.theme].lead : lead === 'harp' ? 'felt' : 'harp'
      const high = section === 3 || groove === 'garden' || groove === 'climb'
      const note = chord[Number(pluck[slot])] + key + (high ? 12 : 0)
      strike(this.bus, bank[instrument], hit, slot % 2 ? 0.092 : 0.124,
        hz(note) / 220, step * 5, slot % 3 ? -0.5 : 0.42, this.room.chords)
    }

    const phrase = melody[bar]
    const beat = slot / 2
    if (Number.isInteger(beat) && pitches[phrase[beat]]) {
      const note = pitches[phrase[beat]] + key
      let length = 1
      while (phrase[beat + length] === '-') length++
      const duration = step * (length * 2 + 2.3)
      const solo = quiet ? 'felt' : lead
      const emphasis = beat % 2 ? 0.184 : 0.229
      strike(this.bus, bank[solo], time, emphasis, hz(note) / 220, duration, -0.06, this.room.melody)
      if (lift || (slot === 0 && this.title)) {
        const echo = section === 3 ? 'prism' : 'reed'
        strike(this.bus, bank[echo], time + 0.025, 0.098, hz(note - 12) / 220,
          duration + 0.26, 0.29, this.room.chords)
      }
    }

    if (quiet || intro) return
    // Leave room for the first melody and vary the snare turnaround every
    // eight bars. The hat velocities follow the uneven strokes of a shaker.
    const soft = this.title || groove === 'garden' || groove === 'frost'
    if (kick[slot] === 'k' && (!fill || lift)) {
      strike(this.bus, acoustic ? bank.drum : bank.kick, time, soft ? 0.179 : 0.33, acoustic ? 0.76 : 1, 0.49)
      // Duck the pad on downbeats without pulling down the lead or reverb.
      if (dance) {
        const amount = this.room.strings.gain
        amount.setValueAtTime(1, time)
        amount.linearRampToValueAtTime(groove === 'metro' ? 0.13 : 0.44, time + 0.022)
        amount.linearRampToValueAtTime(1, time + step * 1.9)
      }
    }
    if (snare[slot] === 's') {
      if (acoustic) {
        strike(this.bus, bank.drum, time, 0.18, slot === 4 ? 1.7 : 1.43, 0.32, 0.2, this.room.chords)
      } else {
        const accent = slot === 4 ? 1 : 0.86
        strike(this.bus, bank.snare, time + 0.009, accent * (soft ? 0.074 : 0.126), lift ? 1.05 : 0.96, 0.36)
      }
    } else if (snare[slot] === 'r' || (fill && lift && slot !== 14)) {
      strike(this.bus, bank.rim, hit, 0.115, 0.78 + 0.018 * slot, 0.14, 0.33, this.room.chords)
    }
    if (hats[slot] !== '.' && (within !== 0 || lift)) {
      strike(this.bus, bank.shaker, hit, slot % 2 ? 0.048 : 0.081, 0.92 + slot % 3 * 0.074,
        hats[slot] === 'o' ? 0.24 : 0.067, -0.36)
    }
  }

  stop() {
    clearInterval(this.timer)
    release(this.bus)
    return Math.max(0, Math.ceil((this.bus.level.context.currentTime - this.origin) / this.step))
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
  private slot = 0
  private effects = 0.55
  private music = 0.25

  // Only a gesture creates a context. menu() or start() can arrive earlier,
  // in which case the requested song is ready to start on the first tap.
  unlock() {
    if (this.unavailable || !globalThis.AudioContext || !globalThis.AudioBuffer) return
    let opening: AudioContext | undefined
    try {
      if (!this.mixer) {
        opening = new AudioContext()
        this.mixer = makeMixer(opening, this.effects, this.music)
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

  // A muted bus schedules no notes or timers. Preserve the musical position
  // so unmuting and unpausing both continue the phrase instead of restarting it.
  private sync() {
    if (!this.mixer || !this.theme) return
    if (this.paused || !this.music) {
      if (this.score) this.slot = this.score.stop()
      this.score = undefined
    } else {
      this.score ??= new Music(this.mixer, this.theme, this.title, this.slot)
      this.score.theme = this.theme
    }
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
    this.slot = 0
  }

  tick(rider: Rider) {
    this.score?.schedule()
    this.motion?.tick(rider)
  }

  cue(name: Cue) {
    if (!this.mixer || !this.effects) return
    const { ctx, bank } = this.mixer
    const time = ctx.currentTime
    const key = this.theme ? songs[this.theme].key : 0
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
    } else if (name === 'jump' || name === 'double') {
      sweep(effects, bank.air, time, 300, 2040, 0.143, 0.38, 0.071, -0.28)
      sweep(effects, bank.air, time + 0.027, 460, 1630, 0.095, 0.27, 0.064, 0.38)
      if (name === 'double') {
        strike(effects, bank.harp, time, 0.143, hz(67 + key) / 220, 0.45)
        strike(effects, bank.prism, time + 0.06, 0.103, hz(79 + key) / 220, 0.55)
      }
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
      strike(effects, bank.reed, time, 0.134, hz(55 + key) / 220, 0.63)
    } else {
      const finish = name === 'finish'
      if (name === 'perfect') sweep(effects, bank.air, time, 300, 2250, 0.145, 0.42, 0.076)
      const notes = finish ? [48, 55, 60, 64, 67, 74, 79] : name === 'perfect' ? [72, 76, 79] : [67, 74]
      notes.forEach((note, i) => {
        const when = time + i * (finish ? 0.095 : 0.052)
        const rate = hz(note + key) / 220
        strike(effects, bank.prism, when, finish ? 0.12 : 0.095, rate, 1.2, i % 2 ? 0.25 : -0.25)
        if (finish && i < 4) strike(effects, bank.pad, when, 0.076, rate, 1.4, 0, effects.level, 0.16, true)
      })
    }
  }
}
