import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { flock } from '../../world/env/island'
import {
  bridge, cherry, garden, gardenEnd, gold, pagoda, parasol, petals, torii, umber,
} from '../../world/env/sakuraParts'
import type { MapWorld } from '../../world/types'

// Carp streamers hang from the festival poles, with a folded tail and
// contrasting bands of scales that follow the bend of the cloth.
function streamers(b: Landscape, p: P) {
  b.pole(p, add(p, 0, 29, 0), .24, umber)
  b.glow.rock(add(p, 0, 29, 0), .54, .59, .56, gold)
  for (let n = 0; n < 3; n++) {
    const k = 1.38 - .2 * n
    const tint = [0x23537f, 0xeb4250, 0x2a9388][n]
    const ring = (j: number, i: number) => {
      const a = i * TAU / 10, r = (1.61 - j * .075) * k
      return add(p, k * (2 + j * 1.14), 25 - 7 * n + Math.sin(j * .47 + n) + r * Math.sin(a), r * Math.cos(a) - j * .26)
    }
    for (let i = 0; i < 10; i++) for (let j = 0; j < 11; j++) {
      const c = j === 0 || j === 3 || j === 7 ? 0xffe6be : tint
      b.quad(ring(j, i), ring(j + 1, i), ring(j + 1, i + 1), ring(j, i + 1), c, .86, 1)
    }
    for (const dir of [-1, 1]) {
      const eye = ring(2, dir === 1 ? 0 : 5)
      b.rock(eye, .61 * k, .61 * k, .37 * k, 0xfff1d3)
      b.rock(add(eye, 0, 0, dir * .31 * k), .37 * k, .37 * k, .18 * k, umber)
      const tail = ring(11, dir === 1 ? 2 : 7)
      b.tri(ring(11, 0), tail, add(tail, 4, dir * 1.43, 0), tint)
      b.pole(add(p, 0, 26 - 7 * n, 0), ring(0, dir === 1 ? 2 : 7), .063, umber)
    }
  }
}

function buildBloom(b: Landscape) {
  const sign = 1
  streamers(b, b.shore(-1, 66, 21))
  const hill = garden(b, b.shore(sign, 122, 36), 36, 27, true)
  pagoda(b, hill, 1.23, 5)
  const near = garden(b, b.shore(-sign, 28, 24, 8), 24, 28)
  cherry(b, near, 2.36)
  torii(b, b.shore(-sign, 88, 27), 2.24)
  flock(b, add(hill, -sign * 23, 47, 9), 5)

  for (let d = 193, i = 0; d < b.end - 15; d += 84, i++) {
    const side = i % 2 ? sign : -sign
    const p = b.shore(side, d, 34)
    const crest = garden(b, p, 34, b.rand(14, 53))
    if (i === 6) pagoda(b, crest, .97, 3)
    const q = b.shore(-side, d + 45, 39, b.rand(29, 98))
    garden(b, q, 42, b.rand(34, 86))
    if (i % 4 === 2) bridge(b, b.shore(-side, d, 29), 0.86, -side * 0.73, true)
    if (i === 6) streamers(b, add(crest, -8, 0, 3))
    if (i === 3 || i === 8) for (let n = -1; n <= 1; n++) {
      const place = add(crest, 8 * n, .2, 4 * Math.cos(n * 4))
      parasol(b, place, 1.06, b.pick([0xed454e, 0xf5a445, 0xad3761]))
      b.box(add(place, 0, .28, 1), 6, .75, 2.3, umber)
    }
    if (i === 5) torii(b, b.shore(-side, d, 18), b.rand(0.84, 1.48))

    // Keep the inlet dotted with a bed of floating leaves.
    for (let n = 0; n < 22; n++) {
      const leaf = b.shore(side, d + b.rand(-28, 28), 1, b.rand(-9, 13))
      const lp = add(leaf, 0, .27, 0)
      b.cone(lp, 1.1, .07, 1.1, 0x579666, 7)
      if (n % 3 === 1) for (let petal = 0; petal < 6; petal++) {
        const tip = radial(lp, .82, .77, petal * TAU / 6)
        b.tri(lp, tip, radial(lp, .58, .77, (petal + 1) * TAU / 6), petals[petal % 4])
      }
    }
    // Small illuminated paper lanterns mark the channel between islands.
    for (let j = 0; j < 6; j++) {
      const pos = add(b.shore(-side, d + j * 13, 3, b.rand(0, 11)), 0, b.rand(6, 49), 0)
      b.glow.cone(pos, 0.87, 2.81, 1.24, b.pick([0xffae38, 0xffda73, 0xff7c39]))
      b.cone(pos, 0.97, 0.38, 0.91, umber)
    }
    if (i === 1 || i === 4 || i === 9) {
      const rock = garden(b, b.shore(side, d + 48, 25, 51), 28, 22)
      for (let n = -2; n <= 2; n++) cherry(b, add(rock, n * 5, 0, 6 * Math.cos(n)), 1.6)
    }
    if (i % 3 === 2) b.section()
  }
  gardenEnd(b, false, (_end, bank) => {
    // A single ancient cherry with low, spreading branches above the lake.
    b.cone(bank, 8, 24, 5, umber, 11, -8)
    const fork = add(bank, -8, 22, 0)
    for (let i = 0; i < 18; i++) {
      const elbow = radial(fork, b.rand(12, 21), b.rand(8, 21), i * 2.39)
      const tip = radial(elbow, b.rand(14, 32), b.rand(3, 18), i * 2.39 + .34)
      b.pole(fork, elbow, 4.7, umber, .54)
      b.pole(elbow, tip, 2.7, umber, .32)
      for (let j = 0; j < 12; j++) {
        const point = radial(tip, b.rand(0, 14), b.rand(-6, 7), j * 2.4)
        b.rock(point, b.rand(7, 15), b.rand(6, 11), 10, b.pick(petals))
        if (j % 4 === 0) b.glow.pole(point, add(point, 0, -13, 0), .21, 0xffbd9d)
      }
    }
  })
}

export const bloomWorld: MapWorld = {
  palette: {
    zenith: 0x746bd0, horizon: 0xffbf94, haze: 0xffbfcc, light: 0xffceac,
    deep: 0x5b4478, shoal: 0xf3919b, accent: 0xd73d5d, pad: 0xffbd31,
    dark: false, elevation: .17, azimuth: -.28,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'petals', tint: 0xffb5cc, count: 620 },
  camera: {
    portrait: { position: [-16, 16, 35], yaw: -.17 },
  },
  surfaceFinish: 'sakura',
  buildScenery: buildBloom,
}
