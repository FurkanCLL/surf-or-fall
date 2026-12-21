import type { Course, Rider } from './types'
import type { Mode } from './ride'

export type Quality = 'Auto' | 'High' | 'Low'
export interface Preferences {
  volume: number
  music: number
  muted: boolean
  motion: boolean
  ghost: boolean
  quality: Quality
  fov: number
}
export interface RecordTime {
  time: number
  splits: number[]
  // Each pair stores lateral offset and height, in decimetres, every four metres.
  trail: number[]
}

const prefix = 'surf-or-fall.v1.'
const bounded = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && n >= min && n <= max ? n : fallback

function read(storage: Storage | null, key: string) {
  try {
    return JSON.parse(storage?.getItem(prefix + key) ?? 'null')
  } catch {
    return null
  }
}

export function recordPoint(trail: number[], rider: Rider) {
  // A fixed distance interval gives fast and slow runs identical storage costs.
  if (rider.s >= trail.length * 2) {
    trail.push(Math.round(rider.offset * 10), Math.round(rider.height * 10))
  }
}

export class Profile {
  settings: Preferences
  records = new Map<string, RecordTime>()
  course: Course
  persistent = true

  constructor(private storage: Storage | null, courses: Course[], reducedMotion: boolean, mobile = false) {
    const saved = read(storage,'settings')
    // Older builds saved the desktop default when ANY slider changed.
    // Upgrade that inherited value, but keep a player's explicit choice.
    const savedFov = mobile && !saved?.fovSet && saved?.fov === 78 ? undefined : saved?.fov
    this.persistent = storage !== null
    this.settings = {
      volume: bounded(saved?.volume,0,1,.55),
      music: bounded(saved?.music,0,1,.42),
      muted: saved?.muted === true,
      motion: !reducedMotion && saved?.motion !== false,
      ghost: saved?.ghost === true,
      quality: ['High','Low'].includes(saved?.quality) ? saved.quality : 'Auto',
      fov: bounded(savedFov,60,95,mobile ? 88 : 78),
    }
    const selected = read(storage,'selected')
    this.course = courses.find(c => c.id === selected) ?? courses[0]
    for (const course of courses) {
      // Avoid drawing an old ghost through newly widened gaps or a revised route.
      // Preserve the earlier records in storage and keep all untouched times.
      const best = read(storage,recordKey(course))
      if (!best || !bounded(best.time,1,3600,0)) continue
      if (!Array.isArray(best.splits) || best.splits.length !== course.checkpoints.length ||
        !best.splits.every((s: number,i: number) => Number.isFinite(s) && s > (best.splits[i-1] ?? 0) && s < best.time)) continue
      if (!Array.isArray(best.trail) || best.trail.length !== 2*(1+Math.floor(course.length/4)) ||
        !best.trail.every((n: number) => Number.isInteger(n) && Math.abs(n)<3000)) continue
      this.records.set(course.id,best)
    }
  }

  private write(key: string, value: unknown) {
    try {
      this.storage?.setItem(prefix + key, JSON.stringify(value))
    } catch {
      // Private browsing and exhausted quotas should never interrupt a run.
      this.persistent = false
    }
  }

  saveSettings() { this.write('settings',{...this.settings,fovSet:true}) }

  select(course: Course) {
    this.course = course
    this.write('selected',course.id)
  }

  complete(rider: Rider & { mode: Mode }, splits: number[], trail: number[]) {
    if (rider.mode !== 'play') return false
    const old = this.records.get(this.course.id)
    if (!rider.finished || (old && old.time <= rider.elapsed)) return false
    const best = { time:rider.elapsed, splits:splits.slice(), trail:trail.slice() }
    this.records.set(this.course.id,best)
    this.write(recordKey(this.course),best)
    return true
  }
}

function recordKey(course: Course) {
  if (course.recordNamespace) return `${course.recordNamespace}.${course.id}`
  return (course.gaps.some(gap=>gap.double) ? 'wide.' : 'play.')+course.id
}

export function clock(time: number) {
  const ms = Math.round(time*1000)
  return [Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n => String(n).padStart(2,'0')).join(':')
    + '.' + String(ms%1000).padStart(3,'0')
}
