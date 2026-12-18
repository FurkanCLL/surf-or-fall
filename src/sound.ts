import type { Rider, Theme } from './game/types'

// Each voicing starts with the bass note. The other four notes are played
// together, with the melody leaving room for the sound of the surface.
const I = [36, 52, 55, 59, 62]
const ii = [38, 53, 57, 60, 64]
const iii = [40, 50, 55, 59, 64]
const IV = [41, 52, 55, 57, 60]
const V = [43, 50, 52, 55, 59]
const vi = [33, 48, 52, 55, 60]
const sus = [38, 50, 55, 57, 62]
const pitch: Record<string, number> = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72, D: 74, E: 76 }

// Eight slots per bar, one per eighth note. A dash lets the previous note ring out.
const scores = {
  coast: {
    bpm: 94, transpose: 2, beat: 'loose',
    chords: [IV, I, iii, vi, IV, iii, ii, V],
    tune: ['--a---g-', '-e---d--', '---eg--b', '--a-----', '--g--a--', '---e----', 'f--a-C--', '-d------'],
  },
  alpine: {
    bpm: 80, transpose: 0, beat: 'quiet',
    chords: [I, V, vi, IV, I, iii, IV, sus],
    tune: ['----g---', '--D--b--', '---C----', '--------', '-e--g--b', '--D-----', 'a--g----', '----d---'],
  },
  desert: {
    bpm: 99, transpose: -2, beat: 'loose',
    chords: [ii, vi, IV, iii, ii, vi, V, sus],
    tune: ['d--a---f', 'e-------', '-c--f---', '--e-g---', 'd--a---C', 'a----e--', '---d--g-', '--------'],
  },
  city: {
    bpm: 112, transpose: 3, beat: 'pulse',
    chords: [vi, iii, IV, V, vi, I, ii, iii],
    tune: ['--e--g-a', '---b----', '--a--C--', '--b--g-d', '--e--g-a', '---b-D--', 'C--a----', '-----g--'],
  },
  sakura: {
    bpm: 86, transpose: 5, beat: 'quiet',
    chords: [IV, sus, vi, I, ii, IV, I, V],
    tune: ['-aC--g--', '--d---e-', 'a-------', '----g-e-', 'd--e--a-', '-C--a---', '---g--e-', '--------'],
  },
  aurora: {
    bpm: 74, transpose: 1, beat: 'quiet',
    chords: [vi, IV, V, iii, vi, ii, IV, I],
    tune: ['-----e--', '--a-----', '-b---D--', '--------', 'C-----a-', '---e----', '---g----', '--------'],
  },
}

type Cue = 'click' | 'jump' | 'boost' | 'checkpoint' | 'land' | 'finish'
type Bus = { level: GainNode; voices: Set<AudioScheduledSourceNode> }
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const unit = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

function bus(output: AudioNode, volume = 1): Bus {
  const level = output.context.createGain()
  level.gain.value = volume
  level.connect(output)
  return { level, voices: new Set() }
}

function play(bus: Bus, source: AudioScheduledSourceNode, time: number, duration?: number) {
  bus.voices.add(source)
  source.onended = () => bus.voices.delete(source)
  source.start(time)
  if (duration !== undefined) source.stop(time + duration)
}

// Cut the whole run together, including any notes queued just ahead of the clock.
function release(bus: Bus) {
  const now = bus.level.context.currentTime
  bus.level.gain.setTargetAtTime(0, now, 0.008)
  for (const voice of bus.voices) voice.stop(now + 0.055)
}

function envelope(bus: Bus, time: number, volume: number, length: number, attack: number, pan = 0) {
  const ctx = bus.level.context
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, time)
  gain.gain.linearRampToValueAtTime(volume, time + attack)
  // Let longer notes breathe before closing the tail. A single ramp to silence
  // would drop the sustained chord by about 40 dB halfway through the bar.
  if (length >= 0.9) gain.gain.exponentialRampToValueAtTime(volume * 0.13, time + length * 0.56)
  gain.gain.exponentialRampToValueAtTime(0.00001, time + length)
  if (pan === 0) gain.connect(bus.level)
  else {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    gain.connect(stereo).connect(bus.level)
  }
  return gain
}

function tone(bus: Bus, time: number, startHz: number, volume: number, length: number,
  wave: OscillatorType | PeriodicWave = 'sine', attack = 0.008, pan = 0, endHz?: number) {
  const osc = bus.level.context.createOscillator()
  if (typeof wave === 'string') osc.type = wave as OscillatorType
  else osc.setPeriodicWave(wave)
  osc.frequency.setValueAtTime(startHz, time)
  if (endHz) osc.frequency.exponentialRampToValueAtTime(endHz, time + length * 0.48)
  osc.connect(envelope(bus, time, volume, length, attack, pan))
  play(bus, osc, time, length)
}

// One deterministic noise buffer supplies both the ride and percussion. Different
// playback rates keep the three continuous layers from drifting back into phase.
function makeNoise(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const channel = buffer.getChannelData(0)
  let state = 0x452a
  for (let i = 0; i < channel.length; i++) {
    state = Math.imul(state, 1664525) + 1013904223 | 0
    channel[i] = state / 2147483648
  }
  return buffer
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
  filter.Q.value = 0.68
  source.connect(filter).connect(output)
  return { source, filter }
}

function sweep(bus: Bus, buffer: AudioBuffer, time: number, from: number, to: number,
  volume: number, duration: number, attack: number) {
  const { source, filter } = noise(buffer, envelope(bus, time, volume, duration, attack), from)
  filter.frequency.setValueAtTime(from, time)
  filter.frequency.exponentialRampToValueAtTime(to, time + duration * 0.65)
  play(bus, source, time, duration)
}

function bed(bus: Bus, buffer: AudioBuffer, frequency: number, rate: number, pan: number) {
  const ctx = bus.level.context
  const level = ctx.createGain()
  level.gain.value = 0
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = pan
  level.connect(stereo).connect(bus.level)
  const { source, filter } = noise(buffer, level, frequency, rate)
  filter.Q.value = 1.08
  play(bus, source, ctx.currentTime)
  return { gain: level.gain, cutoff: filter.frequency, pan: stereo.pan }
}

function makeMixer(ctx: AudioContext, fx: number, music: number) {
  const effects = bus(ctx.destination, fx)
  const soundtrack = bus(ctx.destination, music)
  // A mellow electric key and a brighter plucked string. The harmonics decay
  // with the fundamental so even the highest notes stay out of the wind's way.
  const keys = ctx.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.22, 0.1, 0.04])
  const strings = ctx.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.36, 0.14, 0.15])
  return { ctx, effects, soundtrack, musicEnabled: music > 0, keys, strings, buffer: makeNoise(ctx) }
}

type Mixer = ReturnType<typeof makeMixer>

class RideAudio {
  private readonly music: Bus
  readonly wind: Bus
  private readonly left
  private readonly right
  private readonly slide
  private readonly score
  private readonly mixer: Mixer
  private readonly theme: Theme
  private readonly origin: number
  private readonly step: number
  private next: number
  private lastTick = -1
  private refresh = true

  constructor(mixer: Mixer, theme: Theme, first: number) {
    this.theme = theme
    this.score = scores[theme]
    this.mixer = mixer
    // Keep the constant hiss below quiet passages at the default slider levels.
    this.music = bus(mixer.soundtrack.level, 1.3)
    this.wind = bus(mixer.effects.level, 0.78)
    this.left = bed(this.wind, mixer.buffer, 375, 0.73, -0.75)
    this.right = bed(this.wind, mixer.buffer, 435, 0.91, 0.75)
    this.slide = bed(this.wind, mixer.buffer, 1700, 1, 0)
    this.step = 30 / this.score.bpm
    this.origin = mixer.ctx.currentTime + 0.035 - first * this.step
    this.next = first
    this.schedule()
  }

  // Use audio time for the rhythm. Queue about half a second on each tick to
  // ride through slow frames, skipping missed beats after a long interruption.
  private schedule() {
    const now = this.mixer.ctx.currentTime
    const first = Math.ceil((now - this.origin) / this.step)
    if (this.next < first) {
      this.next = first
      this.refresh = true
    }
    while (this.origin + this.next * this.step <= now + 0.5) {
      // Advance the clock silently while muted. Bring the chord back on the
      // first audible beat even if it falls in the middle of a bar.
      if (this.mixer.musicEnabled) {
        this.note(this.next, this.origin + this.next * this.step, this.refresh)
      }
      this.refresh = !this.mixer.musicEnabled
      this.next++
    }
  }

  private note(index: number, time: number, refresh: boolean) {
    const { chords, tune, beat, transpose } = this.score
    const slot = index % 8
    const bar = Math.floor(index / 8) % 8
    const section = Math.floor(index / 64) % 4
    const chord = chords[bar]
    const root = hz(chord[0] + transpose)
    const swell = beat === 'quiet'
    const pulse = beat === 'pulse'

    // Keep bass in the centre and spread the close voices across the stereo field.
    if (slot === 0 || refresh) {
      const length = (8 - slot) * this.step
      tone(this.music, time, root, 0.16, length + 0.4, 'sine', 0.046)
      for (let i = 1; i < chord.length; i++) {
        tone(this.music, time + i * 0.011, hz(chord[i] + transpose), 0.082, length + 1.4,
          this.mixer.keys, swell ? 0.33 : 0.1, (i % 2 ? -1 : 1) * (0.25 + 0.09 * i))
      }
    } else if (slot === 5 && (!swell || section === 1)) {
      tone(this.music, time, root, 0.12, this.step * 3, 'triangle', 0.024)
    }

    // Give each eight-bar phrase a different response, then pull the lead back
    // for a quieter bridge. The repeat is a single softer note, not a feedback loop.
    const note = pitch[tune[bar][slot]]
    if (note && (section !== 2 || bar > 4)) {
      const frequency = hz(note + transpose)
      const voice = this.theme === 'sakura' || this.theme === 'desert' ? this.mixer.strings : this.mixer.keys
      tone(this.music, time, frequency, 0.089, this.step * 5, voice, 0.012, -0.14)
      tone(this.music, time + 1.5 * this.step, frequency, 0.028, this.step * 4, 'sine', 0.026, 0.55)
      if (section % 2 && slot <= 2) {
        tone(this.music, time, frequency * 2, 0.032, this.step * 6, 'sine', 0.09, -0.44)
      }
    }

    // Soft kick and brush on the off-beat. Leave the first bars mostly open.
    if (section === 0 && bar < 2 || section === 2 && bar < 4) return
    if (!swell && (slot === 0 || slot === 4 || (pulse && slot % 2 === 0))) {
      tone(this.music, time, 119, 0.21, 0.34, 'sine', 0.004, 0, 42)
    }
    if (slot % 2 && (!swell || slot === 3)) {
      sweep(this.music, this.mixer.buffer, time + 0.018, 6700, 3900, 0.042, 0.15, 0.006)
    }
    if (!swell && (slot === 2 || slot === 6)) {
      sweep(this.music, this.mixer.buffer, time, 1500, 780, 0.105, 0.23, 0.004)
    }
  }

  tick(rider: Rider) {
    const now = this.mixer.ctx.currentTime
    // Bound automation traffic even if rendering or the simulation runs at 240 Hz.
    if (now - this.lastTick < 0.02) return
    this.lastTick = now
    this.schedule()
    const speed = unit(rider.speed / 55)
    const carve = unit(Math.abs(rider.lateral) / 16)
    const air = (0.024 + speed * 0.071) * (rider.grounded ? 1 : 1.28)
    this.left.gain.setTargetAtTime(air, now, 0.11)
    this.right.gain.setTargetAtTime(air, now, 0.11)
    this.left.cutoff.setTargetAtTime(140 + 375 * speed, now, 0.15)
    this.right.cutoff.setTargetAtTime(190 + 410 * speed, now, 0.15)
    this.slide.gain.setTargetAtTime(rider.grounded ? 0.015 + carve * 0.036 : 0, now, 0.04)
    this.slide.cutoff.setTargetAtTime(760 + speed * 1250 + carve * 1400, now, 0.065)
    this.slide.pan.setTargetAtTime(Math.max(-0.74, Math.min(0.74, rider.lateral / 20)), now, 0.08)
  }

  stop() {
    release(this.wind)
    release(this.music)
    return Math.max(0, Math.ceil((this.mixer.ctx.currentTime - this.origin) / this.step))
  }
}

export class Sound {
  private mixer?: Mixer
  private run?: RideAudio
  private result?: Bus
  private theme?: Theme
  private paused = false
  private slot = 0
  private effects = 0.55
  private music = 0.25

  // Only a user gesture can create or unlock a context. An unavailable audio
  // device should never prevent the rest of the game from starting.
  unlock() {
    if (!globalThis.AudioContext) return
    try {
      this.mixer ??= makeMixer(new AudioContext(), this.effects, this.music)
      if (this.mixer.ctx.state !== 'running') void this.mixer.ctx.resume().catch(() => {})
      if (!this.paused && this.theme && !this.run) this.resume()
    } catch {
      // Some browsers disable Web Audio in restricted browsing contexts.
    }
  }

  setVolume(effects: number, music: number) {
    this.effects = unit(effects)
    this.music = unit(music)
    if (!this.mixer) return
    const { ctx, effects: fx, soundtrack } = this.mixer
    this.mixer.musicEnabled = this.music > 0
    fx.level.gain.setTargetAtTime(this.effects, ctx.currentTime, 0.012)
    soundtrack.level.gain.setTargetAtTime(this.music, ctx.currentTime, 0.012)
  }

  start(theme: Theme) {
    this.stop()
    // A quick retry can arrive while the result chord is still ringing.
    if (this.result) release(this.result)
    this.result = undefined
    this.theme = theme
    this.resume()
  }

  pause() {
    this.paused = true
    if (this.run) this.slot = this.run.stop()
    this.run = undefined
  }

  resume() {
    this.paused = false
    if (this.theme && this.mixer && !this.run) this.run = new RideAudio(this.mixer, this.theme, this.slot)
  }

  stop() {
    this.pause()
    this.theme = undefined
    this.slot = 0
  }

  tick(rider: Rider) {
    this.run?.tick(rider)
  }

  cue(name: Cue) {
    if (!this.mixer || this.effects === 0) return
    const { ctx, buffer, keys } = this.mixer
    // Let UI and result tones ring across the cut, but fade motion cues on pause.
    if (name === 'finish') this.result ??= bus(this.mixer.effects.level)
    const effects = name === 'click' ? this.mixer.effects : name === 'finish' ? this.result : this.run?.wind
    if (!effects) return
    const time = ctx.currentTime
    const key = this.theme ? scores[this.theme].transpose : 0
    if (name === 'click') {
      tone(effects, time, 740, 0.074, 0.088, 'sine', 0.003, 0, 492)
    } else if (name === 'land') {
      tone(effects, time, 121, 0.12, 0.23, 'sine', 0.006, 0, 51)
      sweep(effects, buffer, time, 1050, 290, 0.15, 0.28, 0.008)
    } else if (name === 'jump') {
      sweep(effects, buffer, time, 330, 1720, 0.12, 0.41, 0.083)
    } else if (name === 'boost') {
      sweep(effects, buffer, time, 210, 2200, 0.18, 0.71, 0.16)
      tone(effects, time, 89, 0.12, 0.55, 'triangle', 0.028, 0, hz(55 + key))
      tone(effects, time + 0.04, hz(55 + key), 0.055, 0.52, 'sine', 0.11, 0, hz(67 + key))
    } else {
      const finish = name === 'finish'
      const notes = finish ? [60, 67, 72, 76, 79] : [67, 74]
      notes.forEach((note, i) => {
        tone(effects, time + i * (finish ? 0.115 : 0.082), hz(note + key), 0.102,
          finish ? 1.4 : 0.6, keys, 0.01, i % 2 ? 0.22 : -0.22)
      })
    }
  }
}
