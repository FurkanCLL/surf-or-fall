import { add, TAU, type Landscape } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import { caldera } from '../../world/env/desertParts'
import { destination } from '../../world/env/headlands'
import type { MapWorld } from '../../world/types'

function buildViperCanyon(b: Landscape) {
  caldera(b, b.shore(1, 165, 83), 77, 93)
  for (let i = 0, d = 38; d < b.end + 100; d += 62, i++) {
    for (const side of [-1, 1]) {
      if (side === 1 && d < 219) continue
      if (i === 18 && side === -1) caldera(b, b.shore(side, d, 88, 27), 90, b.rand(96, 158))
      else {
        const p = b.shore(side, d, 51, 52)
        mound(b, p, 64, [[1, -3, 0, .74], [.91, 23, 0x4f2c39, .84], [.53, 54, 0x462333, .65],
          [.48, 59, 0x9b4835, .95], [.34, b.rand(68, 111), 0x301b32, 1]], 10)
      }
      for (let n = 0; n < 12; n++) {
        const ember = add(b.shore(side, d + n * 3, 9), 0, b.rand(3, 29), 0)
        b.glow.pole(ember, add(ember, .23, .8, 0), .11, 0xff9931, .12)
      }
      // A fossil rib cage rises out of the lava in the middle basin.
      if ((d > 530 && d < 695) || (d > 1280 && d < 1560)) {
        const foot = b.shore(side, d, 32)
        const tall = b.rand(44, 91)
        if (d > 1280) {
          for (let n = 0; n < 8; n++) {
            // A cluster spans 56 m. Use the actual bend at each spike's
            // station, allowing room for its radius and tilted summit.
            const point = b.shore(side, d + 32 - n * 8, 29, b.rand(5, 20))
            const crown = tall * b.rand(.4, 1.1)
            // Lower the teeth inside the hairpin so the far landing stays visible.
            b.cone(point, 8.62, side === 1 && d > 1400 ? crown * .29 : crown, 0, 0x502535, 5, b.rand(-11, 11))
          }
        } else for (let n = 0; n < 3; n++) {
          const pt = (j: number) => add(foot, side * (15 * Math.sin(j * .42) - j * 2), tall * Math.sin(j * .14), n * 18 - 19)
          for (let j = 0; j < 12; j++) b.pole(pt(j), pt(j + 1), 3.7 - j * .25, 0xe29d6d, .82)
        }
        continue
      }
      // Columnar basalt fractures into clusters of hexagonal organ pipes.
      const centre = b.shore(side, d, 29)
      const h = b.rand(16, 54)
      for (let j = -2; j <= 2; j++) for (let row = 0; row < 3; row++) {
        const a = add(centre, side * row * 8.2, -2, j * 9 + row % 2 * 4.5)
        const tall = h * (.57 + .32 * row) * b.rand(.62, 1.25)
        b.cone(a, 5.25, tall, 5.02, b.pick([0x42253b, 0x583346, 0x392338]), 6)
        b.cone(add(a, 0, tall, 0), 5.03, .82, 4.4, 0x95514a, 6)
        if (j === 0 && row === 0) b.glow.pole(add(a, -side * 4.9, 1, 0), add(a, -side * 4.9, tall, 0), .23, 0xff5414)
      }
    }
    if (i % 4 === 2) b.section()
  }
  const end = destination(b)
  for (let j = -6; j <= 6; j++) {
    const p = end(j * 31, 0, 165 + 6 * Math.sin(j))
    const h = b.rand(66, 133)
    b.cone(p, 35, h, 9, 0x3c2032, 7)
    for (let n = 0; n < 9; n++) {
      const q = add(p, n * 2 - 8, 0, 27)
      b.glow.pole(q, add(q, 0, h * .84, -12), 1.36, n % 2 ? 0xff5508 : 0xff9d14)
    }
  }
  // An obsidian eclipse at the basin rim.
  for (let i = 0; i < 64; i++) {
    const rim = (j: number, r: number) => end(r * Math.cos(j * TAU / 64), 46 + r * Math.sin(j * TAU / 64), 105)
    b.glow.tri(end(0, 46, 105), rim(i, 38), rim(i + 1, 38), 0x241527)
    b.glow.pole(rim(i, 38), rim(i + 1, 38), 1.4, 0xffcf4d)
    b.glow.tri(rim(i, 39), rim(i + 1, 39), rim(i, 42 + 7 * Math.sin(i * 53)), 0xff500a)
  }
}

export const viperCanyonWorld: MapWorld = {
  palette: {
    zenith: 0x281638, horizon: 0xff6027, haze: 0x954048, light: 0xff6036,
    deep: 0x291733, shoal: 0xe5290e, accent: 0xffb335, pad: 0x51e9fd,
    dark: true, elevation: .2, azimuth: -.29,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { lava: true, reflections: false },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'embers', tint: 0xffffff, count: 620 },
  camera: {},
  surfaceFinish: 'volcanic',
  buildScenery: buildViperCanyon,
}
