import { add, Landscape, radial, TAU, type P } from './kit'

// Radius as a fraction of the footprint, elevation, color below the ring,
// and brightness at that elevation. A succession of rings makes terraces.
export type Ledge = [number, number, number, number]
export function mound(b: Landscape, p: P, r: number, profile: Ledge[], n = 11) {
  const phase = b.rand(0, TAU)
  const shape = Array.from({ length: n }, (_, i) => ({
    radius: b.rand(0.82, 1.06),
    angle: phase + TAU / n * (i + b.rand(-0.15, 0.15)),
    facet: b.rand(0.82, 1.09),
  }))

  // Keep the summit level for buildings and let lower layers fracture a bit.
  let previous: P[] = []
  for (let j = 0; j < profile.length; j++) {
    const [radius, y, tint, brightness] = profile[j]
    const ring = shape.map(v => radial(
      p,
      r * radius * (v.radius + b.rand(-0.034, 0.034)),
      y + (j === profile.length - 1 ? 0 : b.rand(-0.05, 0.05) * Math.max(y, 0)),
      v.angle + b.rand(-0.047, 0.047),
    ))
    if (j) {
      const bottom = profile[j - 1][3]
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, light = shape[i].facet
        b.quad(previous[i], previous[k], ring[k], ring[i], tint, bottom * light, brightness * light)
      }
    }
    previous = ring
  }
  const [, height, color, value] = profile.at(-1)!
  const center = add(p, 0, height, 0)
  for (let i = 0; i < n; i++) {
    b.tri(previous[i], previous[(i + 1) % n], center, color, value * shape[i].facet, value, value)
  }
  return center
}

// Broken sweeps of surf; keeping the gaps irregular reads better than a disk.
export function foam(b: Landscape, p: P, radius: number, count = 3, color = 0xd1fffd) {
  const phase = b.rand(0, TAU)
  for (let i = 0; i < count; i++) {
    const angle = phase + TAU * i / count, span = b.rand(1.3, 3.8) / count
    const r = radius * b.rand(0.94, 1.11)
    let a = radial(p, r, 0.16, angle), c = a
    for (let j = 1; j <= 5; j++) {
      const t = angle + span * j / 5
      const w = Math.sin(Math.PI * j / 5) * Math.min(0.84, r * 0.052) * b.rand(0.57, 1.12)
      const crest = r * b.rand(0.983, 1.024)
      const d = radial(p, crest - w, 0.16, t), e = radial(p, crest, 0.16, t)
      if (j === 1) b.tri(a, d, e, color)
      else if (j === 5) b.tri(a, c, e, color)
      else b.quad(a, c, e, d, color)
      a = d
      c = e
    }
  }
}

export function flock(b: Landscape, p: P, count: number) {
  for (let i = 0; i < count; i++) {
    const sign = i % 2 ? 1 : -1
    const body = add(p, i * sign * 2.4, b.rand(-2.2, 2.2), i * 2.3)
    const lift = b.rand(-0.47, 0.65)
    const tint = b.pick([0xfffaf1, 0x37536b, 0x42546c])
    for (const wing of [-1, 1]) {
      const tip = add(body, wing * 1.85, lift, 0.5)
      const joint = add(body, wing, 0.4 + lift * 0.55, -0.07)
      const tail = add(body, wing * 0.34, 0, 0.62)
      b.tri(body, tail, joint, tint)
      b.tri(joint, tail, tip, tint)
    }
  }
}
