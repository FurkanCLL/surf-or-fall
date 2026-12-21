import { add, mix, radial, TAU, type Landscape, type P } from '../kit'
import type { Windows } from './cityGlass'

const steel = 0x343753
const tar = 0x15162f

export interface DistrictStyle {
  walls: number[]
  windows: number[]
  tubes: number[]
  words: string[]
}

export const districts: Record<'boardwalk' | 'offices' | 'yards', DistrictStyle> = {
  // Warm hotel interiors along the boardwalk.
  boardwalk: {
    walls: [0x393660, 0x293d66, 0x483159, 0x214260],
    windows: [0xffc997, 0x84e7ee, 0xffdca1, 0x8bc4ee],
    tubes: [0xff758e, 0x7afff9, 0xffc469],
    words: ['CAFE', 'HOTEL', 'CLUB', 'PIER', 'DISCO', 'DOME', 'PALM'],
  },
  // Colder offices above the late-night food stalls.
  offices: {
    walls: [0x1e3055, 0x203963, 0x29274b, 0x30345a],
    windows: [0x56b0ff, 0xa5adff, 0x63e5f6, 0xff916d],
    tubes: [0xff3059, 0x31eeff, 0xff458b],
    words: ['RAMEN', 'CLUB', 'CAFE', 'SUSHI', 'TEA', 'MOON', 'BAR'],
  },
  // Amber safety lights mark the edge of the train yards.
  yards: {
    walls: [0x503358, 0x42294e, 0x313262, 0x633455],
    windows: [0xffb454, 0xffa4aa, 0xffd0a6, 0x867aff],
    tubes: [0xff6639, 0xffb944, 0xfa43cb],
    words: ['RAIL', 'MIX', 'FUEL', 'LINE', 'STOP', 'EXP', 'PORT', 'MOTEL', 'HUB', 'PIT', 'METRO'],
  },
}

// Each neighbourhood has a sequence of storefronts. Never roll the same
// neon sign twice on opposite banks of the same canal.
const nextShop = new WeakMap<Landscape, number>()
// A short sequence of pen strokes for projecting vertical marquees.
const neonLetters: Record<string, string> = {
  H: '06 28 35', O: '02860', T: '02 17', E: '2068 34', L: '068',
  A: '60128 35', R: '602536 48', C: '2068', D: '601576',
  F: '602 34', M: '60428', N: '6082', P: '60253', I: '02 17 68', X: '08 26',
  B: '60153 5876', U: '0682', S: '203586',
}

function marquee(b: Landscape, p: P, side: number, label: string, tint: number) {
  const height = 5.2 * label.length + 2
  const x = side * 3.35
  // Put the bolts on the hidden building side of the lightbox.
  for (const y of [2, height - 3]) b.box(add(p, x, y, 0), 3.7, .68, .85, steel)
  b.box(p, 6.1, height, 1.2, tar)
  b.glow.box(add(p, 0, .24, .63), 5.64, height - .48, .16, tint)
  b.box(add(p, 0, .47, .74), 5.22, height - .94, .18, 0x201e41)
  for (let i = 0; i < label.length; i++) {
    const y = height - 2.01 - 5.2 * i
    const to = (n: string) => add(p, (Number(n) % 3 - 1) * 1.21, y - Math.floor(Number(n) / 3) * 1.67, .96)
    for (const stroke of neonLetters[label[i]].split(' ')) {
      for (let j = 1; j < stroke.length; j++) b.glow.pole(to(stroke[j - 1]), to(stroke[j]), .23, tint)
    }
  }
}

function roofDeck(b: Landscape, p: P, r: number, kind: number, interior: number) {
  if (kind === 0) {
    // Tall tapered Art Deco crowns change the silhouette at a distance.
    for (let i = 0; i < 4; i++) {
      const centre = add(p, 0, i * 2.7, 0)
      b.box(centre, r * (1.15 - i * .19), 2.7, r * (1.15 - i * .19), steel)
      b.glow.box(add(centre, 0, 1.85, 0), r * (1.18 - i * .19), .38, r * (1.18 - i * .19), interior)
    }
    b.cone(add(p, 0, 10.8, 0), 1.2, 11, .17, 0x787086, 5)
    b.glow.box(add(p, 0, 21.8, 0), .66, .77, .66, 0xff3d66)
    return
  }
  // Old steel tanks and extractor fans keep the low rooftops interesting.
  if (kind === 1) {
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      b.pole(add(p, i * 1.6, 0, j * 1.6), add(p, i * 1.2, 3, j * 1.2), .21, steel)
    }
    b.cone(add(p, 0, 3, 0), 2.65, 4.2, 2.65, 0x93637c)
    b.cone(add(p, 0, 7.2, 0), 2.89, 1.68, 0, 0x5c485d)
    for (const y of [3.2, 5.2, 6.9]) b.cone(add(p, 0, y, 0), 2.71, .19, 2.71, tar, 8, 0, 0, false)
    return
  }
  for (const side of [-1, 1]) {
    const fan = add(p, side * r * .35, 0, 0)
    b.box(fan, r * .54, 1.88, r * .7, 0x66628a)
    b.cone(add(fan, 0, 1.88, 0), r * .23, .21, r * .23, tar)
    b.cone(add(fan, 0, 2.09, 0), r * .17, .08, r * .17, steel)
    for (let k = 0; k < 4; k++) b.box(add(fan, 0, .2 + k * .37, r * .35), r * .43, .21, .08, tar)
  }
  b.pole(add(p, 0, 0, -r * .55), add(p, 0, 9, -r * .55), .24, steel)
  for (let i = 0; i < 3; i++) {
    const z = -r * .55
    b.pole(add(p, -1.7, 8 - i, z), add(p, 1.7, 8 - i, z), .14, steel)
  }
}

function pier(b: Landscape, p: P, r: number, side: number, tube: number) {
  const w = 2 * r + 4
  b.box(add(p, 0, -1, 0), w, 4.2, w, tar, .32)
  b.box(add(p, 0, 3.2, 0), w + .2, .8, w + .2, steel)
  b.glow.box(add(p, 0, 3.03, 0), w + .1, .24, w + .1, tube)
  for (let j = -2; j <= 2; j++) {
    const k = j * r * .45
    b.box(add(p, -side * (r + 2), -.5, k), .84, 4.74, .84, 0x424865)
    b.box(add(p, k, -.5, r + 2), .84, 4.74, .84, 0x424865)
  }
  for (const sign of [-1, 1]) {
    const base = add(p, -side * (r + 1), 4, sign * r * .91)
    b.pole(base, add(base, 0, 6, 0), .24, tar)
    b.glow.box(add(base, 0, 5.8, 0), .9, 1.3, .9, 0xffd29c)
    b.box(add(base, 0, 7.1, 0), 1.17, .23, 1.17, tar)
  }
}

export function tower(
  b: Landscape,
  glass: Windows,
  p: P,
  r: number,
  height: number,
  side: number,
  layer: number,
  kind = Math.floor(b.rand(0, 4)),
  district: DistrictStyle = districts.boardwalk,
) {
  const wall = b.pick(district.walls)
  const interior = b.pick(district.windows)
  const tubes = b.pick(district.tubes)
  const seed = b.rand(1, 173)
  const lower = layer === 0 ? 4 : -.6
  const tall = height > 69
  const count = layer > 1 ? 1 : kind === 0 ? (tall ? 3 : 2) : tall && kind !== 2 ? 2 : 1
  const pitch = b.rand(1.7, 3.25)
  const detail = layer === 0
  if (detail) pier(b, p, r, side, tubes)

  // Each plan is a loop. Clipped corners, elliptical hotels, and sloping
  // atriums all use the same floor and window construction.
  const c = kind === 0 ? .86 : kind === 2 ? .40 : .68
  const shape = [[-1, -c], [-c, -1], [c, -1], [1, -c], [1, c], [c, 1], [-c, 1], [-1, c]]
  const n = kind === 1 && layer < 2 ? 16 : 8
  let base = lower
  let radius = r
  let roof = p
  let foot = lower
  for (let tier = 0; tier < count; tier++) {
    const top = tier === count - 1 ? height : height * (tier === 0 ? .61 : .83)
    const ring = (y: number, delta: number) => Array.from({ length: n }, (_, i) => {
      if (n === 16) return radial(p, radius + delta, y, TAU * i / n)
      const [x, z] = shape[i]
      const slope = kind === 2 && y === top
      return add(p, x * (radius + delta) * (slope ? .80 : 1), y + (slope ? side * x * r * .58 : 0), z * (radius + delta))
    })
    const ground = ring(base, 0), rim = ring(top, 0)
    const rail = ring(top, .32)
    roof = add(p, 0, top, 0)
    const skeleton = kind === 2 || (kind === 3 && detail)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const a = ground[i], d = rim[i], e = rim[j]
      glass.panel(a, ground[j], e, d, wall, interior, pitch, seed + i * 3)
      b.tri(roof, d, e, steel)
      const edgeA = rail[i], edgeB = rail[j]
      const crown = detail || (layer === 1 && tier === count - 1)
      if (crown) {
        b.quad(add(edgeA, 0, -1, 0), add(edgeB, 0, -1, 0), edgeB, edgeA, tar)
        b.glow.quad(add(edgeA, 0, -.98, 0), add(edgeB, 0, -.98, 0), add(edgeB, 0, -1.4, 0), add(edgeA, 0, -1.4, 0), tubes)
        b.quad(d, e, edgeB, edgeA, steel)
      }
      if (layer > 1 || (layer === 1 && i % 2)) continue

      // Thin rails on the outside of the lifts catch the reflected sunset.
      if (skeleton || i % 2 === 0) {
        b.pole(a, d, kind === 0 ? .64 : .43, steel)
        if (detail && i % 3 === 0) {
          const push = (q: P) => add(q, (q[0] - p[0]) * .042, 0, (q[2] - p[2]) * .042)
          b.glow.pole(push(a), push(d), .24, tubes)
        }
      }
      if (detail && skeleton && i % 2 === 1) {
        const bays = Math.max(1, Math.floor((top - base) / 14))
        for (let bay = 0; bay < bays; bay++) {
          const left = bay % 2 ? j : i, right = bay % 2 ? i : j
          const a0 = mix(ground[left], rim[left], bay / bays)
          const b0 = mix(ground[right], rim[right], (bay + 1) / bays)
          b.pole(a0, b0, .48, 0x66607f)
          b.pole(a0, mix(ground[right], rim[right], bay / bays), .36, steel)
        }
      }
      if (detail && kind === 1) {
        for (let y = base + 6.6; y < top - 3; y += 6.6) {
          const lowerA = mix(a, edgeA, (y - base) / (top - base))
          const lowerB = mix(ground[j], edgeB, (y - base) / (top - base))
          b.pole(lowerA, lowerB, .58, steel)
        }
      }
    }
    if (tier === 0) foot = top
    base = top
    if (tier < count - 1) radius *= kind === 0 ? .78 : .84
  }
  if (layer < 2 && kind !== 2) roofDeck(b, roof, radius, kind, interior)
  if (detail && foot - lower > 32 && b.rand() < .57) {
    const words = district.words
    const index = nextShop.get(b) ?? 0
    nextShop.set(b, index + 1)
    const label = words[index % words.length]
    marquee(b, add(p, -side * (r + 3.33), foot - 31, r * .21), side, label, tubes)
  }
}
