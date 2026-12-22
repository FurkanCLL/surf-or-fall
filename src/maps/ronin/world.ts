import { add, mix, radial, type Landscape, type P } from '../../world/env/kit'
import { bridge, pagoda, parasol } from '../../world/env/sakuraParts'
import { Machiya } from './machiya'
import { procession } from './procession'
import type { MapWorld } from '../../world/types'

const lacquer = 0xb8331e
const indigo = 0x333358
const wood = 0x502538
const cloth = [0xdb4231, 0x307785, 0x514b9c, 0xa93565, 0xffcb70]

function lantern(b: Landscape, p: P, tint: number) {
  b.glow.cone(p, .69, 2.52, .79, tint, 8)
  for (const y of [-.18, 2.43]) b.cone(add(p, 0, y, 0), .81, .26, .81, wood, 7)
  b.pole(add(p, 0, -.8, 0), p, .12, lacquer)
}

// A handful of different street sections replace the uniform rows of shops.
function riverside(b: Landscape, city: Machiya, p: P, side: number, district: number) {
  const at = (x: number, y: number, d: number) => add(p, side * d, y, x)
  const style = Math.floor(b.rand(0, 12))
  const h = 12 + 6 * (style % 3) + b.rand(1, 6)
  const w = b.rand(18, 23)
  b.box(at(0, -1, 6), 25, 3, 24, 0x52495e)
  city.build(b, at(0, 2, 9), w, 16, h, style, side, true)
  const paint = b.pick(cloth)
  // The roofline changes between garden terraces and tall storehouses.
  if (style === 0 || style === 4 || style === 9) {
    b.box(at(0, h + 6.2, 9), 9, .9, w * .81, wood)
    for (let j = -1; j <= 1; j++) {
      const post = at(j * w * .35, h + 6.9, 6)
      b.pole(post, add(post, 0, 6, 0), .19, lacquer)
      b.rock(add(post, 0, 5.8, 0), 4, 2.4, 4, 0x377459)
    }
    b.pole(at(-w * .4, h + 12, 6), at(w * .4, h + 12, 6), .26, wood)
  }
  if (style === 7 || style === 11) {
    const post = at(0, h + 4, 9)
    b.box(post, 9, 10, 9, wood)
    b.glow.box(add(post, 0, 3, 0), 9.2, 4, 9.2, 0xffb769)
    b.cone(add(post, 0, 10, 0), 10, 6, .83, indigo, 4)
    for (const i of [-4, 0, 4]) b.pole(add(post, i, 0, 4.7), add(post, i, 10, 4.7), .26, wood)
  }
  if (district === 0) {
    // Riverside decks with lamp posts, parasols and seating.
    b.box(at(0, 1, -7), 8, 1.35, 22, wood)
    for (const x of [-10, -5, 0, 5, 10]) b.pole(at(x, 0, -10), at(x, 4, -10), .28, wood)
    b.pole(at(-10, 4, -10), at(10, 4, -10), .19, lacquer)
    parasol(b, at(3, 2.4, -5.7), .89, paint)
    b.box(at(-4, 2.25, -6), 2, .9, 6, lacquer)
  } else if (district === 1) {
    // Paper lanterns under the awning of the night market.
    b.quad(at(-9, 8, .95), at(9, 8, .95), at(9, 6, -4), at(-9, 6, -4), paint)
    for (let n = -2; n <= 2; n++) lantern(b, at(n * 4, 3.8, -4), n % 2 ? 0xff4821 : 0xffbe47)
  } else if (district === 2) {
    const dye = style % 2 ? 0xffaa4c : 0xed5d4b
    b.pole(at(-7, 8, 1), at(-7, 8, -4), .25, wood)
    b.glow.box(at(-7, 3, -3), 1.6, 4.7, 1.71, dye)
    for (let i = 0; i < 5; i++) b.box(at(-7, 3.37 + i * .72, -3), 1.66, .13, 1.74, wood)
  } else {
    // High verandas above the shops on the last bend.
    b.box(at(0, h * .53, -1.55), 5, .72, 18, wood)
    for (let n = -4; n <= 4; n++) b.pole(at(2 * n, h * .53, -3.69), at(2 * n, h * .53 + 3, -3.69), .15, lacquer)
    b.pole(at(-9, h * .53 + 3, -3.69), at(9, h * .53 + 3, -3.69), .33, lacquer)
    for (const x of [-8, 8]) lantern(b, at(x, h * .53 - 2.67, -3.46), 0xff622b)
  }
}

function bamboo(b: Landscape, p: P) {
  b.box(add(p, 0, -3, 0), 27, 6, 26, 0x534053)
  for (let i = 0; i < 17; i++) {
    const a = radial(p, b.rand(0, 11), 2, i * 2.39)
    const h = b.rand(13, 36), lean = b.rand(-3, 3)
    const pt = (t: number) => add(a, t * lean, h * t, 0)
    b.pole(a, pt(1), .43, 0x599568, .36)
    for (let n = 0; n < 6; n++) {
      const origin = pt(.42 + n * .11), end = radial(origin, 3, 1, n + i)
      b.pole(origin, end, .09, 0x2d6753)
      for (let j = 0; j < 4; j++) b.tri(end, radial(end, 1, .34, j), radial(end, 4, -.8, j + 1), j % 2 ? 0x438058 : 0x9dab51)
    }
  }
}

function festival(b: Landscape, d: number) {
  const west = b.shore(-1, d, 7), east = b.shore(1, d, 7)
  const height = Math.max(...b.route.filter(f => Math.abs(f.z + d) < 9).map(f => f.y), 22) + 42
  const point = (v: number) => add(mix(west, east, v), 0, height - 8 * Math.sin(v * Math.PI), 0)
  for (const u of [0, 1]) b.pole(mix(west, east, u), point(u), .44, wood)
  for (let i = 0; i < 16; i++) {
    b.pole(point(i / 16), point((i + 1) / 16), .09, wood)
    if (i > 0) lantern(b, add(point(i / 16), 0, -2.68, 0), i % 2 ? 0xff6542 : 0xffcc66)
  }
}

function buildRonin(b: Landscape) {
  const city = new Machiya()
  procession(b, -b.course.frame(1040).z)
  const festivals = [82, 175, 1160, 1820]
  for (const d of festivals) festival(b, d)
  const shrines = [[135, 1], [1424, -1]]
  const crossings = [465, 1580]
  for (const d of crossings) bridge(b, b.shore(-1, d, 33), 1, 1.44, false)
  for (let i = 0, d = 18; d < b.end + 50; d += 25, i++) {
    for (const side of [-1, 1]) {
      const district = d < 390 ? 3 : d < 810 ? 0 : d < 1280 ? 1 : d < 1660 ? 2 : 3
      const shrine = shrines.find(([z, s]) => side === s && Math.abs(z - d) < 50)
      const gardenSlot = side === -1 && crossings.some(z => Math.abs(d - z) < 48)
      if (shrine) {
        if (Math.abs(shrine[0] - d) < 12.5) {
          const base = b.shore(side, d, 36, 6)
          b.box(base, 54, 18, 48, 0x68434c)
          pagoda(b, add(base, 0, 18, 0), 1.93, 5)
          for (const dir of [-1, 1]) lantern(b, add(base, -side * 24, 23, dir * 18), 0xffbd68)
        }
      } else if (!gardenSlot) {
        const p = b.shore(side, d, 18, b.rand(-4, 5))
        if ((district === 2 && i % 4 !== 0) || (i * 3 + side) % 17 === 0) bamboo(b, p)
        else if ((i + side * 2) % 7 === 0) {
          // A break in the street reveals a riverside tea garden.
          b.box(p, 24, 2.6, 22, 0x77626a)
          for (const j of [-7, 6]) {
            parasol(b, add(p, -side * 5, 2.7, j), 1.25, j > 0 ? 0xc92842 : 0xffa333)
            b.box(add(p, -side * 9, 2.65, j), 2, 1.24, 6, wood)
          }
          for (let n = 0; n < 12; n++) {
            const root = add(p, side * 7, 2.5, n * 1.6 - 9)
            b.cone(root, 3, 10 + 6 * Math.cos(n * 4), 0, n % 2 ? 0x395659 : 0x296155, 7)
          }
        } else riverside(b, city, p, side, district)
      }
      // From high jumps the river should give way to a hillside, with
      // staggered ridges of roofs and occasional dark alleys between them.
      for (let row = 1; row <= 6; row++) {
        const p = b.shore(side, d + Math.sin(row * 1.93) * 7, 24, 26 * row + b.rand(0, 6))
        if ((row === 1 && (shrine || gardenSlot)) || b.rand() < .09) continue
        const wooded = (district === 2 && row >= 2) || (row > 2 && Math.cos(i * .47 + row * .58 + side) > .18)
        if (wooded) {
          const height = 26 + row * 7 + 16 * Math.sin(i * .48 + side)
          b.rock(p, 28, height, 26, 0x2d233e)
          for (let n = 0; n < 3; n++) {
            const root = add(p, 6 * Math.cos(n * 4), height * .82, n * 6 - 7)
            const h = 14 + 12 * Math.cos(i + n * 4)
            b.cone(root, 6, h + 14, 0, n % 2 ? 0x183745 : 0x214850, 6)
          }
          continue
        }
        if (row === 1 && (i + side) % 5 === 0) {
          const trunk = add(p, 0, 5, 0)
          b.rock(p, 16, 6, 14, 0x4c3549)
          b.pole(trunk, add(trunk, 0, 17, 0), 1.85, wood, .5)
          for (let n = 0; n < 8; n++) {
            const tip = radial(trunk, 7, 15 + 4 * Math.sin(n * 2.7), n * 2.4)
            b.pole(add(trunk, 0, 9, 0), tip, 1, wood, .2)
            b.rock(tip, 6, 4, 6, n % 3 ? 0xff90a0 : 0xc9517c)
          }
          continue
        }
        const base = Math.max(0, (row - 2) * 9 + 8 * Math.sin(i * .27 + row))
        const h = b.rand(16, 33) + Math.max(0, 5 * row * Math.cos(i * .51))
        if (base > 0) b.box(p, 28, base, 25, 0x423458)
        city.build(b, add(p, 0, base, 0), b.rand(20, 25), b.rand(18, 25), h, Math.floor(b.rand(0, 12)), side, false)
      }
    }
    if (i % 11 === 10) { city.flush(b); b.section() }
  }
  // The river ends at a tiered keep with receding galleries, subsidiary
  // turrets and a fan of gold-lit walls at the foot of the hill.
  const f = b.course.frame(b.course.length + 162)
  const at = (x: number, y: number, z: number): P => [f.x + x, y, f.z + z]
  b.box(at(0, 0, 0), 189, 24, 78, 0x534357)
  for (const side of [-1, 1]) {
    const p = at(64 * side, 24, 15)
    city.build(b, p, 37, 27, 19, 4, side, true)
    city.build(b, add(p, 0, 20, 0), 25, 20, 14, 0, side, true)
    bamboo(b, at(89 * side, 22, 29))
    for (let j = 0; j < 7; j++) lantern(b, at(side * (33 + j * 8), 26, 39), 0xffb563)
  }
  for (let j = 0; j < 4; j++) {
    city.build(b, at(0, 24 + j * 16, 0), 68 - j * 13, 57 - j * 11, 16, j * 3, 1, true)
    b.box(at(0, 39 + j * 16, 0), 61 - j * 11, .88, 72 - j * 13, 0x312944)
  }
  for (let row = 0; row < 3; row++) for (let i = -6; i <= 6; i++) {
    const p = at(i * 33, 0, -78 - row * 34)
    city.build(b, p, 30, 31, 24 + row * 18 + b.rand(-8, 23), Math.floor(b.rand(0, 12)), 1, false)
  }
  city.flush(b)
}

export const roninWorld: MapWorld = {
  palette: {
    zenith: 0x141849, horizon: 0xe96780, haze: 0x965481, light: 0xffb686,
    deep: 0x111337, shoal: 0xa23770, accent: 0xff8167, pad: 0x7affd3,
    dark: true, elevation: .26, azimuth: -.18,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'petals', tint: 0xffb5cc, count: 620 },
  camera: {},
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'sakura',
  buildScenery: buildRonin,
}
