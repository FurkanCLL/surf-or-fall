import { add, radial, type Landscape } from '../../world/env/kit'
import {
  bridge, cherry, coral, garden, gardenEnd, gold, pagoda, tile, torii, umber,
} from '../../world/env/sakuraParts'
import type { MapWorld } from '../../world/types'

function shrineApproach(b: Landscape, d: number, side: number) {
  const centre = b.shore(side, d, 38)
  const at = (x: number, y: number, z: number) => add(centre, x, y, z)
  // Stone steps and pairs of lanterns lead through successively smaller gates.
  b.box(at(0, 0, -18), 44, 25, 32, 0x76504a)
  for (let n = 0; n < 28; n++) {
    const z = 30 - n * 1.25, y = 1 + .86 * n
    b.box(at(0, 0, z), 26, y, 1.3, 0x968577)
    if (n % 7 === 1) torii(b, at(0, y, z), 1.08 - n * .009)
    if (n % 4 === 0) for (const dir of [-1, 1]) {
      const p = at(11.6 * dir, y, z)
      b.cone(p, .73, 3, .44, 0x635256, 5)
      b.glow.box(add(p, 0, 3, 0), 1.71, 1.9, 1.71, 0xffb353)
      b.cone(add(p, 0, 4.9, 0), 2.1, 1.54, .12, tile, 4)
    }
  }
  pagoda(b, at(0, 25, -17), 1.55, 4)
}

function buildToriiPass(b: Landscape) {
  for (let i = 0, d = 96; d < b.end - 14; i++, d += 104) {
    const side = i % 2 === 0 ? -1 : 1
    if (i === 0 || i === 8) shrineApproach(b, d - 16, side)
    else {
      const top = garden(b, b.shore(side, d, 40), 39, b.rand(15, 35), false, true)
      if (i === 4 || i === 10) pagoda(b, top, 1.48, 5)
      else if (i === 7 || i === 11) torii(b, top, 1.42)
      else for (let j = 0; j < 5; j++) cherry(b, radial(top, 10, 0, 1.25 * j), 1.62, true)
    }
    const p = b.shore(-side, d, 45, 34)
    const top = garden(b, p, 47, b.rand(25, 49), false, true)
    // Tall tapering pines flank the complex behind the red maples.
    for (let n = -4; n <= 4; n++) {
      const q = add(top, n * 4, 0, -8)
      const h = b.rand(18, 33)
      b.cone(q, .78, h, .24, umber, 6)
      for (let j = 0; j < 4; j++) b.cone(add(q, 0, h * (.18 + j * .18), 0), 6 - j, h * .46, 0, j % 2 ? 0x306657 : 0x154b48, 7)
    }
    if (i === 0 || i === 7) bridge(b, b.shore(-side, d, 29), .72, 1.04, false)
    if (i % 3 === 1) b.section()
  }
  gardenEnd(b, true, end => {
    // A long worship hall with a pair of flared roofs, gold ridge caps
    // and a deep colonnade, unique to the plaza after the last jump.
    for (let j = 0; j < 2; j++) {
      const w = 57 - j * 12, y = 24 + 22 * j
      b.box(end(0, y, 151), w * 1.53, 18, 33, 0x6a2a27)
      for (let n = -6; n <= 6; n++) {
        const x = n * w * .132
        b.cone(end(x, y, 129), 1.11, 21, .94, coral, 8)
        b.glow.box(end(x, y + 3, 134), w * .1, 11, 1.3, 0xffba57)
        for (let l = 0; l < 3; l++) b.box(end(x, y + l * 5, 130), w * .16, 1, 1, umber)
      }
      for (const dir of [-1, 1]) for (let n = -15; n < 15; n++) {
        const at = (i: number, u: number) => end(i * w / 15, y + 18 + 13 * u * u + 6 * (i / 15) ** 4, 151 + dir * (32 - 32 * u))
        for (let v = 0; v < 4; v++) b.quad(at(n, v / 4), at(n + 1, v / 4), at(n + 1, (v + 1) / 4), at(n, (v + 1) / 4), tile)
        b.pole(at(n, 0), at(n + 1, 0), .56, gold)
        b.pole(at(n, 1), at(n + 1, 1), .68, gold)
      }
    }
  })
}

export const toriiPassWorld: MapWorld = {
  palette: {
    zenith: 0x344e74, horizon: 0xffab5f, haze: 0xebba94, light: 0xffcb8b,
    deep: 0x0b4345, shoal: 0x4ca584, accent: 0xca4125, pad: 0x00b2c2,
    dark: false, elevation: .12, azimuth: .23,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'petals', tint: 0xff9a42, count: 620 },
  camera: {
    portrait: { position: [24, 15, 37], yaw: .64 },
  },
  surfaceFinish: 'sakura',
  buildScenery: buildToriiPass,
}
