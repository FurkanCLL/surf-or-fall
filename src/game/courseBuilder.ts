import type { Course, Crossing, Frame, Grade, Theme } from './types'

// Each key describes the ramp at one metre station. Yaw is measured from forward.
type Key = [station: number, yawDegrees: number, height: number, bankPercent: number, halfWidth: number]
export interface Layout {
  id: string
  name: string
  theme: Theme
  grade: Grade
  seed: number
  keys: Key[]
  channels?: [from:number, to:number, rimHeight:number][]
  // Long transfers and extended pads are deliberately placed, never random.
  gaps: [start: number, end: number, double?: boolean][]
  pads: [station: number, side: number, length?: number][]
  splits: number[]
  medals?: [silver: number, gold: number]
  recordNamespace?: string
  minClearance?: number
  crossings?: Crossing[]
  glow?: number
  budget?: { triangles: number; batches: number }
}

// A monotone Hermite curve rounds the joins without overshooting a crest or a turn.
// The harmonic mean eases the derivative into the shallower of adjacent slopes.
function tangent(keys: Key[], index: number, field: number): number {
  if (index === 0 || index === keys.length - 1) return 0
  const [a, b, c] = [keys[index - 1], keys[index], keys[index + 1]]
  const left = (b[field] - a[field]) / (b[0] - a[0])
  const right = (c[field] - b[field]) / (c[0] - b[0])
  return left * right <= 0 ? 0 : 2 * left * right / (left + right)
}

function interpolate(keys: Key[], index: number, field: number) {
  const a = keys[index]
  const b = keys[index + 1]
  const span = b[0] - a[0]
  const start = tangent(keys, index, field) * span
  const end = tangent(keys, index + 1, field) * span
  const delta = b[field] - a[field]
  return (t: number) => a[field] + t * (start + t *
    (3 * delta - 2 * start - end + t * (start + end - 2 * delta)))
}

function compile(keys: Key[]) {
  // Integrate heading once. One metre along the line is always one horizontal metre,
  // even when a bend takes the rider almost perpendicular to the starting direction.
  const frames: Frame[] = []
  let x = 0
  let z = 0
  let lastHeading = 0
  for (let i = 0; i < keys.length - 1; i++) {
    const [yaw, height, bank, width] = [1, 2, 3, 4].map(field => interpolate(keys, i, field))
    const from = keys[i][0]
    const to = keys[i + 1][0]
    for (let s = frames.length; s <= to; s++) {
      const t = (s - from) / (to - from)
      const heading = yaw(t) * Math.PI / 180
      if (s > 0) {
        const mid = (lastHeading + heading) / 2
        x += Math.sin(mid)
        z -= Math.cos(mid)
      }
      frames.push({ x, z, y: height(t), heading, bank: bank(t) / 100, width: width(t) })
      lastHeading = heading
    }
  }
  return frames
}

export function buildCourse(layout: Layout): Course {
  const { id, name, theme, grade, seed } = layout
  const frames = compile(layout.keys)
  // Ease each channel into the neighbouring flat faces without a kink.
  for (const [from,to,depth] of layout.channels ?? []) {
    for (let s=from;s<=to;s++) {
      const u = Math.min(1,(s-from)/48,(to-s)/48)
      frames[s].bowl = depth*u*u*(3-2*u)
    }
  }
  const length = frames.length - 1
  return {
    id, name, theme, grade, seed, length,
    gaps: layout.gaps.map(([start, end, double = false]) => ({ start, end, double })),
    boosts: layout.pads.map(([s, side, length = 8]) => ({ s, side, length })),
    checkpoints: layout.splits,
    ...(layout.medals ? { medals: layout.medals } : {}),
    ...(layout.recordNamespace ? { recordNamespace: layout.recordNamespace } : {}),
    ...(layout.minClearance !== undefined ? { minClearance: layout.minClearance } : {}),
    ...(layout.crossings ? { crossings: layout.crossings } : {}),
    ...(layout.glow !== undefined ? { glow: layout.glow } : {}),
    ...(layout.budget ? { budget: layout.budget } : {}),
    frame(s: number) {
      // Extend the entry and runout in a straight line for camera look-ahead.
      if (s < 0 || s >= length) {
        const index = s < 0 ? 0 : length
        const f = frames[index]
        const d = s - index
        return { ...f, x: f.x + Math.sin(f.heading) * d, z: f.z - Math.cos(f.heading) * d }
      }
      const i = Math.floor(s)
      const t = s - i
      const a = frames[i]
      const b = frames[i + 1]
      return {
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        z: a.z + t * (b.z - a.z),
        heading: a.heading + t * (b.heading - a.heading),
        width: a.width + t * (b.width - a.width),
        bank: a.bank + t * (b.bank - a.bank),
        bowl: (a.bowl ?? 0)*(1-t) + (b.bowl ?? 0)*t,
      }
    },
  }
}
