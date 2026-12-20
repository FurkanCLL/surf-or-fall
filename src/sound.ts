import type { Rider } from './game/types'

type ButtonSound = 'click' | 'launch'
type Cue = 'jump' | 'perfect' | 'boost' | 'land' | 'fall' | 'finish'
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const unit = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

// Prepare a small instrument bank once during the menu preview. No device or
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
  const air = yield* sample(4, noise, 24000)
  return { pad, bass, prism, reed, kick, air }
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
  // Process both decks together so a menu transition never interferes with
  // a song transition. The effects bus bypasses this treatment entirely.
  const room = gain(ctx.destination, .64)
  const depth = ctx.createBiquadFilter()
  depth.type = 'lowshelf'
  depth.frequency.value = 185
  depth.gain.value = 3.2
  const air = ctx.createBiquadFilter()
  air.type = 'lowpass'
  air.frequency.value = 1450
  air.Q.value = -3
  depth.connect(air).connect(room)
  const soundtrack = gain(depth, music)
  prepare(Infinity)
  const bank = samples!
  return { ctx, effects, soundtrack, bank, air, depth, room }
}

type Mixer = ReturnType<typeof makeMixer>

// These tempos and beat offsets refer to the edited local files. Count
// the fastest recording in half time so it can mix with the slower group.
const grid = {
  title:[92,.224], coast:[120,.410], alpine:[83,.263],
  desert:[125,.180], city:[130,.379], sakura:[85,.210],
  aurora:[140,.275], cloud:[138,.132], grove:[85,.518],
} as const
type Track = keyof typeof grid

// Pick a fresh opener and favour nearby tempos, without repeating a
// recording until the entire catalogue has played.
export function setList(previous?: Track, rng = Math.random): Track[] {
  const pool = Object.keys(grid) as Track[]
  const list: Track[] = []
  while (pool.length) {
    const last = list.at(-1) ?? previous
    const choices = last ? pool.filter(t=>t!==last)
      .sort((a,b)=>Math.abs(grid[a][0]-grid[last][0])-Math.abs(grid[b][0]-grid[last][0])) : pool
    const pick = choices[Math.floor(rng()*Math.min(last ? 3 : pool.length,choices.length))]
    list.push(pick)
    pool.splice(pool.indexOf(pick),1)
  }
  return list
}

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

type Deck = {
  track: Track
  end: number
  source: AudioBufferSourceNode
  level: GainNode
  bass: BiquadFilterNode
  tone: BiquadFilterNode
}

function curve(rising: boolean) {
  return Float32Array.from({length:65},(_,i)=>Math.sin(Math.PI/2*(rising ? i : 64-i)/64))
}
const fadeIn = curve(true), fadeOut = curve(false)

// Plan against the audio clock. Similar tempi overlap for four bars.
// Larger changes give the outgoing beat a short, filtered two-bar exit.
export function mixPlan(from: Track, to: Track, end: number, now: number) {
  const [bpm,phase] = grid[from], [next,offset] = grid[to]
  const matched = Math.abs(bpm/next-1) < .055
  const beat = 60/bpm
  const rate = matched ? bpm/next : 1
  const duration = (matched ? 16 : 8)*beat
  let start = end - duration
  // Align the transients without skipping either recording's intro.
  start += phase-offset/rate
  if (start+duration>end) start -= beat
  if (start<now+.05) start += Math.ceil((now+.05-start)/beat)*beat
  return {start,duration,rate,beat,matched}
}

class Music {
  private readonly mixer: Mixer
  private bag = setList()
  private current?: Deck
  private running = false

  constructor(mixer: Mixer) { this.mixer = mixer }

  start() {
    if (this.running) return
    this.running = true
    void this.prepareNext()
  }

  private schedule() {
    // Preload only near the handoff. A hidden tab suspends currentTime,
    // so check the clock again before fetching the next recording.
    const left = this.current!.end - this.mixer.ctx.currentTime
    setTimeout(()=> {
      if (this.mixer.ctx.state==='suspended' || this.current!.end-this.mixer.ctx.currentTime>21) {
        this.schedule()
      } else void this.prepareNext()
    },Math.max(1,left-20)*1000)
  }

  private async prepareNext() {
    if (!this.bag.length) this.bag = setList(this.current?.track)
    const track = this.bag.shift()!
    const controller = new AbortController()
    const timeout = setTimeout(()=>controller.abort(),15000)
    try {
      const data = await readTrack(track,controller.signal)
      const buffer = await this.mixer.ctx.decodeAudioData(data)
      this.transition(track,buffer)
      this.schedule()
    } catch {
      // Let the current loop cover a network stall. Back off when offline.
      setTimeout(()=>void this.prepareNext(),this.bag.length ? 2000 : 30000)
    } finally { clearTimeout(timeout) }
  }

  private transition(track: Track, buffer: AudioBuffer) {
    const {ctx,soundtrack} = this.mixer
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const level = gain(soundtrack,0)
    const bass = ctx.createBiquadFilter()
    bass.type = 'lowshelf'
    bass.frequency.value = 185
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = Math.min(20500,ctx.sampleRate*.48)
    tone.Q.value = -3
    source.connect(bass).connect(tone).connect(level)
    source.onended = () => {
      source.disconnect()
      bass.disconnect()
      tone.disconnect()
      level.disconnect()
    }

    const old = this.current
    let start = ctx.currentTime+.04
    let length = buffer.duration
    if (old) {
      const plan = mixPlan(old.track,track,old.end,ctx.currentTime)
      start = plan.start
      const {duration,beat,rate,matched} = plan
      const finish = start+duration
      // Exchange low frequencies just before the midpoint to avoid double
      // kicks. The gain curves preserve perceived level through the blend.
      const exchange = start+duration*.5
      old.bass.gain.setValueAtTime(0,exchange-beat*2)
      old.bass.gain.linearRampToValueAtTime(-21,exchange)
      bass.gain.setValueAtTime(-21,start)
      bass.gain.setValueAtTime(-21,exchange-beat*.5)
      bass.gain.linearRampToValueAtTime(0,exchange+beat)
      old.tone.frequency.setValueAtTime(old.tone.frequency.value,start)
      old.tone.frequency.exponentialRampToValueAtTime(matched ? 1400 : 520,finish)
      level.gain.setValueCurveAtTime(fadeIn,start,duration)
      old.level.gain.setValueCurveAtTime(fadeOut,start,duration)
      old.source.stop(finish+.02)
      // Ease back to the original tempo over two bars. Account for the
      // extra samples consumed so the following transition stays on beat.
      source.playbackRate.setValueAtTime(rate,start)
      source.playbackRate.setValueAtTime(rate,finish)
      source.playbackRate.linearRampToValueAtTime(1,finish+beat*8)
      length -= (rate-1)*(duration+4*beat)
    } else level.gain.setTargetAtTime(1,start,.18)
    source.start(start)
    this.current = { track,source,level,bass,tone,end:start+length }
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
  private riding = false
  private paused = false
  private fullRange = false
  private effects = 0.55
  private music = 0.42

  private buttons = new Map<ButtonSound, Promise<AudioBuffer | null>>()

  private readonly clips?: Record<ButtonSound,string>

  constructor(clips?: Record<ButtonSound,string>) {
    this.clips = clips
  }

  // Vite embeds both short WAVs, including in the portable game. Decode
  // once on unlock and let the very first click wait for its own buffer.
  private loadButtons(ctx: AudioContext) {
    if (!this.clips) return
    for (const name of ['click','launch'] as const) {
      const raw = atob(this.clips[name].split(',')[1])
      const bytes = Uint8Array.from(raw, c=>c.charCodeAt(0))
      this.buttons.set(name,ctx.decodeAudioData(bytes.buffer).catch(()=>null))
    }
  }

  async button(name: ButtonSound) {
    if (!this.mixer || !this.effects) return
    const {ctx,effects} = this.mixer
    const buffer = await this.buttons.get(name)
    if (!buffer || !this.effects) return
    const voice = ctx.createBufferSource()
    voice.buffer = buffer
    // The short click peaks at -14 dBFS, the start cue at -2.5 dBFS.
    // Rein in the longer tail so it leaves space for the opening beat.
    voice.connect(gain(effects.level, name==='click' ? 1.65 : .41))
    play(effects,voice,ctx.currentTime)
  }

  // Only a gesture can open the audio device. The playlist lives for
  // the entire session, independently of race and menu state.
  unlock() {
    if (this.unavailable || !globalThis.AudioContext || !globalThis.AudioBuffer) return
    let opening: AudioContext | undefined
    try {
      if (!this.mixer) {
        opening = new AudioContext()
        this.mixer = makeMixer(opening, this.effects, this.music)
        this.score = new Music(this.mixer)
        this.loadButtons(opening)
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
    if (!this.mixer) return
    if (this.music > 0) this.score?.start()
    const live = this.riding && !this.paused
    if (this.fullRange !== live) {
      const {ctx, depth, air, room} = this.mixer
      // Give the bass some space behind the menus. On launch the upper
      // frequencies open first, followed by a gentle rise to full level.
      const time = ctx.currentTime
      depth.gain.setTargetAtTime(live ? 0 : 3.2, time, .15)
      air.frequency.setTargetAtTime(live ? ctx.sampleRate/2 : 1450, time, live ? .16 : .10)
      room.gain.setTargetAtTime(live ? .94 : .64, time, .22)
      this.fullRange = live
    }
    if (this.paused || !this.effects || !this.riding) {
      if (this.motion) release(this.motion.bus)
      this.motion = undefined
    } else this.motion ??= new Motion(this.mixer)
  }

  menu() {
    warmup()
    this.stop()
  }

  start() {
    if (this.result) release(this.result)
    this.result = undefined
    this.riding = true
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
    this.riding = false
    this.sync()
  }

  // Suspending the audio clock preserves the exact place in a two-track
  // transition when the browser hides the page.
  visibility(hidden: boolean) {
    if (!this.mixer) return
    const ctx = this.mixer.ctx
    if (hidden) void ctx.suspend().catch(()=>{})
    else void ctx.resume().catch(()=>{})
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
    const effects = name === 'finish' ? this.result : this.motion?.bus
    if (!effects) return
    if (name === 'land') {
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
