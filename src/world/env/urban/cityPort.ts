import { add, mix, radial, TAU, type Landscape, type P } from '../kit'

const ink = 0x15162f
const neon = [0xff4e95, 0x50f1ff, 0x50bbff, 0xffae59, 0xcc72ff]
const lacquer = 0x7d202d
const vermilion = 0xff402a
const apricot = 0xffb769
const steel = 0x373756
const iron = 0x171933

export function wheel(b: Landscape, p: P, side: number) {
  const hub = add(p, 0, 43, 0)
  const at = (t: number, r: number, depth = 0) =>
    radial(radial(hub, r * Math.cos(t), r * Math.sin(t), side * 0.48), depth, 0, side * 0.48 + Math.PI / 2)
  for (const z of [-3, 3]) {
    for (const x of [-15, 15]) b.pole(add(p, x, 0, z * 2), at(0, 0, z), 1.46, 0x7d5992)
    for (let i = 0; i < 48; i++) {
      const t = TAU * i / 48, u = TAU * (i + 1) / 48
      b.glow.pole(at(t, 38, z), at(u, 38, z), 0.48, 0xff62cd)
      b.glow.pole(at(t, 32, z), at(u, 32, z), 0.35, 0x47eeff)
      b.pole(at(t, 32, z), at(u, 38, z), 0.36, 0x5f5489)
      if (i % 2 === 0) {
        b.glow.pole(at(0, 0, z), at(t, 38, z), 0.17, 0x9775f7)
        if (z > 0) {
          const cab = at(t, 38)
          b.box(add(cab, 0, -4.5, 0), 4.31, 4.5, 4.71, ink)
          b.glow.box(add(cab, 0, -3.27, 0), 4.53, 1.73, 4.89, b.pick(neon))
        }
      }
    }
  }
  b.glow.pole(at(0, 0, -5), at(0, 0, 5), 4, 0xffce81)
}

// Four tapered legs meet the panoramic restaurant above the lantern market.
export function radio(b: Landscape, p: P, k: number) {
  const centre = (y: number) => add(p, 0, y * k, 0)
  const corners = (y: number, r: number) =>
    [-1, 1].flatMap(a => [-1, 1].map(c => add(centre(y), r * k * a, 0, r * k * a * c)))
  let ring = corners(0, 20)
  for (const [y, r] of [[12, 16], [22, 13], [32, 10], [41, 8], [49, 7], [57, 6], [66, 5.5], [74, 5], [82, 4.4], [90, 4], [97, 3.8], [105, 3.5]]) {
    const next = corners(y, r)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      b.pole(ring[i], next[i], 1.22 * k, lacquer)
      const outer = (a: P) => add(a, Math.sign(a[0] - p[0]) * .79 * k, 0, Math.sign(a[2] - p[2]) * .79 * k)
      b.glow.pole(outer(ring[i]), outer(next[i]), .67 * k, y === 41 || y === 90 ? apricot : vermilion)
      b.glow.pole(next[i], next[j], .29 * k, vermilion)
      b.glow.pole(ring[i], next[j], .36 * k, vermilion)
      b.glow.pole(ring[j], next[i], .36 * k, vermilion)
    }
    ring = next
  }
  for (const [y, w] of [[0, 49], [56, 25], [103, 14]]) {
    b.box(centre(y), k * w, 6 * k, k * w, iron)
    b.glow.box(centre(y + 1.5), k * (w + .7), .62 * k, k * (w + .7), apricot)
    b.glow.box(centre(y + 4.8), k * (w + .5), .94 * k, k * (w + .5), vermilion)
    b.box(centre(y + 6), k * (w + 1.4), .9 * k, k * (w + 1.4), steel)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const d = (i - 5) * w / 12
        b.glow.box(add(centre(y + 2.7), d * k, 0, k * s * w * .5), .056 * w * k, 1.52 * k, .32 * k, 0xffeee0)
        b.glow.box(add(centre(y + 2.7), k * s * w * .5, 0, d * k), .32 * k, 1.52 * k, .056 * w * k, 0xfebf67)
      }
    }
  }
  b.cone(centre(109), 3.7 * k, 19 * k, .81 * k, steel)
  for (let i = 0; i < 6; i++) b.glow.cone(centre(109 + i * 3), k * (4 - .52 * i), 1.71 * k, k * (3.74 - .52 * i), i % 2 ? apricot : vermilion)
  b.glow.pole(centre(128), centre(143), k * .54, vermilion)
  b.glow.rock(centre(143), k * .93, k, k * .93, 0xffc7bc)
}

function lantern(b: Landscape, p: P, color: number) {
  b.glow.cone(p, .64, 1.35, 1.1, color, 8, 0, 0, false)
  b.glow.cone(add(p, 0, 1.35, 0), 1.1, 1.35, .64, color)
  for (const y of [-.24, 2.7]) b.cone(add(p, 0, y, 0), .68, .29, .68, iron, 6)
  b.glow.pole(add(p, 0, -.2, 0), add(p, 0, -1.27, 0), .18, vermilion)
}

// The two halves of the street are tied together above the ride's clearance.
export function market(b: Landscape, d: number) {
  const d0 = b.shore(-1, d, 23, 9), d1 = b.shore(1, d, 23, 9)
  const rise = Math.max(75, ...b.route.filter(f => Math.abs(f.z + d) < 50).map(f => f.y + 46))
  for (const [side, p] of [[1, d0], [-1, d1]] as const) {
    b.box(p, 22, rise + 7, 34, iron)
    for (let i = 0; i < 6; i++) {
      const wall = add(p, 11 * side, 9 + i * 9, 0)
      b.glow.box(wall, .56, 4.9, 32, i % 3 ? 0x994964 : 0xe27056)
      for (let j = -4; j <= 4; j++) b.box(add(wall, 0, 0, j * 3.4), 1.17, 5, .47, lacquer)
      b.box(add(wall, 1.9 * side, 5, 0), 6.6, 1.27, 36, steel)
      b.glow.box(add(wall, 5.1 * side, 5.68, 0), .38, .49, 36.16, vermilion)
      for (const z of [-14, -7, 0, 7, 14]) lantern(b, add(wall, 4 * side, 1.9, z), i % 2 ? 0xff5421 : apricot)
    }
  }
  for (const z of [-14, 0, 14]) {
    const cable = (t: number) => add(mix(d0, d1, t), 0, rise - 11 * Math.sin(Math.PI * t) + Math.abs(z) * .42, z)
    const n = Math.round((d1[0] - d0[0]) / 5)
    for (let i = 0; i < n; i++) {
      b.pole(cable(i / n), cable((i + 1) / n), .19, iron)
      if (i > 2 && i < n - 2) lantern(b, add(cable(i / n), 0, -3, 0), i % 4 ? vermilion : apricot)
    }
  }
}

// A long-span bridge with suspension cables, cross-braced piers and a line
// of headlights. Its two towers always stand beyond the banked edges.
export function suspension(b: Landscape, d: number) {
  const left = b.shore(-1, d, 15, 12), right = b.shore(1, d, 15, 12)
  const width = right[0] - left[0]
  const deck = Math.max(68, ...b.route.filter(f => Math.abs(f.z + d) < 38).map(f => f.y + 32))
  const span = (t: number, y: number, z = 0) => add(mix(left, right, t), 0, deck + y, z)
  b.box(span(.5, 0), width + 225, 3.4, 14, steel)
  b.glow.box(span(.5, 2.6), width + 225, .49, 14.4, apricot)
  for (const t of [0, 1]) {
    for (const z of [-8, 8]) {
      b.box(span(t, -deck, z), 5, deck + 52, 4.4, lacquer)
      b.glow.box(span(t, 1.55, z + 2.23), 1.24, 50.5, .1, vermilion)
      b.glow.box(span(t, 52, z), 1.3, 1.55, 1.3, vermilion)
    }
    for (const y of [-22, -4, 23, 39, 48]) b.box(span(t, y), 4.6, 2.86, 16, lacquer)
  }
  for (const z of [-8, 8]) {
    const cable = (t: number) => span(t, 6 + 43 * Math.pow(2 * t - 1, 2), z)
    for (let i = 0; i < 30; i++) {
      const q = cable(i / 30)
      b.glow.pole(q, cable((i + 1) / 30), .53, apricot)
      b.pole(q, span(i / 30, 2.4, z), .19, steel)
    }
    for (const t of [0, 1]) {
      const start = cable(t)
      const end = add(start, t ? 109 : -109, -45, 0)
      b.glow.pole(start, end, .56, apricot)
      for (let i = 1; i < 20; i++) {
        const p = mix(start, end, i / 20)
        b.pole(p, [p[0], deck + 2.4, p[2]], .19, steel)
      }
    }
  }
  for (let i = 0; i < 22; i++) {
    const p = span(b.rand(-.28, 1.34), 3.41, i % 2 ? -3.2 : 3.2)
    b.box(p, 4.55, 1.25, 2.41, iron)
    b.box(add(p, 0, 1.23, 0), 2.85, .88, 2.25, 0x64638b)
    b.glow.box(add(p, 0, .61, 0), 4.75, .48, 2.54, i % 2 ? 0xff5430 : 0xfff0cc)
  }
}

// A flared drum on top of the control centre, held by sweeping trusses.
export function station(b: Landscape, p: P, height: number) {
  const point = (r: number, h: number, t: number) => radial(p, r, h, t)
  const at = (h: number) => add(p, 0, h, 0)
  b.cone(p, 19, height, 10, iron, 20)
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16
    b.pole(point(20, 0, a), point(14, height, a + .7), 1.3, 0x7e7793)
    b.glow.pole(point(20, 0, a), point(14, height, a - .7), .4, 0xff704a)
  }
  for (const y of [height * .28, height * .62, height]) {
    b.cone(at(y - 6), 14, 6, 24, steel, 28)
    b.glow.cone(at(y), 24, 1, 24, 0xff5d35, 28)
    b.cone(at(y + 1), 23, 6, 25, iron, 28)
    b.glow.cone(at(y + 7), 25, .82, 25, 0xffc554, 28)
    b.cone(at(y + 7.82), 25, 2, 17, steel, 28)
    for (let i = 0; i < 56; i++) {
      const t = TAU * i / 56
      b.glow.pole(point(23.8, y + 1, t), point(25.1, y + 7, t), .39, i % 3 ? 0xf6a393 : 0x766cd1)
    }
  }
  for (const dx of [-5, 5]) {
    const top = add(at(height + 9.82), dx, 0, 0)
    b.pole(top, add(top, 0, 24, 0), .66, steel, .41)
    b.glow.rock(add(top, 0, 24, 0), .6, .8, .6, vermilion)
  }
}
