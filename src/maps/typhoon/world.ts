import { add, radial, TAU, type Landscape } from '../../world/env/kit'
import { destination, seaArch } from '../../world/env/headlands'
import { flock, foam, mound } from '../../world/env/island'
import { cottage, glider, iron, lighthouse, red, turbine, white, yacht } from '../../world/env/coastalParts'
import type { MapWorld } from '../../world/types'

function buildTyphoon(b: Landscape) {
  // A cool Atlantic headland, with bands of dark rock under the grass.
  for (let i = 0, d = 52; d < b.end - 14; d += 87, i++) {
    for (const side of [-1, 1]) {
      const near = side === (i % 2 === 0 ? -1 : 1)
      const r = near ? 35 : 74, h = near ? b.rand(24, 56) : b.rand(65, 118)
      const foot = b.shore(side, d, r, near ? 2 : 115)
      // Recessed coves, stepped headlands and exposed skerries break
      // the previous alternating pattern of flat-topped rock cylinders.
      if (near && [5, 6, 10, 13, 16].includes(i)) {
        const cove = i === 5 || i === 13
        for (let j = 0; j < 7; j++) {
          const base = radial(foot, r * .53, -2, j * 2.39)
          const cliff = b.rand(.18, 1.1) * h * (cove ? .29 : 1.55)
          mound(b, base, 16, [[1, 0, 0, .72], [.87, cliff * .3, 0x384556, .94], [.56, cliff * .78, 0x56606a, .72], [.22, cliff, 0x858863, 1]], 9)
          foam(b, base, 14, 5)
        }
        if (cove) yacht(b, add(foot, -side * 19, 0, -34), 1.2, .35, red)
        continue
      }
      if (!near && i % 3 !== 0) {
        const ridge = mound(b, foot, 103, [[1, -3, 0, .7], [.73, h * .46, 0x424859, .92], [.51, h * .71, 0x526555, 1], [.21, h, 0x758853, 1.15]])
        for (let n = 0; n < 11; n++) b.rock(radial(ridge, 21, -4, n * 2.4), 9, b.rand(8, 19), 11, 0x475847)
        // Contour the high shoulder with a second, offset line of broken cliffs.
        for (let n = 0; n < 30; n++) {
          const a = n * 2.4
          const base = radial(foot, 68 + 13 * Math.cos(n * 5), h * .17, a)
          b.rock(base, 14, h * (.18 + .13 * Math.cos(n * 3) + .2), 18, n % 3 ? 0x465b55 : 0x5c6358)
        }
        continue
      }
      const chalk = i >= 4 && i <= 10
      const stone = chalk ? [0xb3a99a, 0xe5d9ba, 0xbba989] : [0x4c494a, 0x5c5656, 0x726e69]
      const top = mound(b, foot, r, [[1, -2, 0, .62], [.89, 6, 0x435361, .81],
        [.76, h * .42, stone[0], .72], [.81, h * .5, stone[1], 1.12], [.72, h * .53, stone[2], .54],
        [.65, h * .82, stone[0], .87], [.72, h * .91, stone[1], 1.04], [.61, h * .96, 0x486541, .72], [.56, h, 0x92ac45, 1.14]], 21)
      for (let j = 0; j < 37; j++) {
        const a = TAU * j / 37
        const large = 1 + .22 * Math.sin(j * 3.1)
        const base = radial(foot, r * .75, h * .21, a)
        b.rock(base, 6 * large, h * b.rand(.19, .62), 8 * large, b.pick(stone))
        const rim = radial(foot, r * .9, 1.1, a)
        b.rock(rim, 4 * large, 2 + 1.6 * Math.sin(a * 7), 6, 0x505664)
      }
      foam(b, foot, r, 14)
      // Heather and pale boulders pick out the eroded rim of each cliff.
      for (let j = 0; j < 58; j++) {
        const a = j * 2.41
        const base = radial(top, r * b.rand(.33, .63), -.55, a)
        const size = b.rand(.76, 3.2)
        b.rock(base, size * 1.35, size, size, b.pick([0x375845, 0x697f36, 0x395244, 0x8c9853, 0x78546c]))
      }
      if (i === 0 && near) {
        lighthouse(b, top, 1.08)
        cottage(b, add(top, 10, 0, -4), 1.23, 0xa43728)
      } else if (near && i === 9) {
        // A ruined hill fort midway along the coast, with a broken curtain wall.
        for (const x of [-12, 12]) {
          b.cone(add(top, x, 0, 0), 6.4, x > 0 ? 24 : 19, 5.7, 0x8c8272, 12)
          for (let n = 0; n < 10; n++) {
            const q = radial(add(top, x, x > 0 ? 24 : 19, 0), 4.89, 0, n * TAU / 10)
            b.box(q, 1.9, 2.1, 1.7, 0xab9f87)
          }
        }
        b.box(top, 23, 12, 5, 0xa09376)
        for (let x = -7; x < 8; x += 3) b.box(add(top, x, 12, 0), 2, 2.51, 4, 0x81765f)
      } else if ((near && [3, 14].includes(i)) || (!near && i === 12)) {
        for (let j = -1; j <= 1; j++) cottage(b, add(top, j * 13, 0, Math.sin(j) * 4), 1, b.pick([0xb43e2d, 0x294656, 0x237476]))
      }
      if (i % 3 === 0) flock(b, add(top, 0, 14, 0), 11)
    }
    if (i % 4 === 3) b.section()
  }
  b.section()
  // Keep the entire swept disk clear of the route, including the blade tips.
  for (const [d, side, h] of [[93, 1, 86], [267, -1, 76], [702, 1, 117], [1050, 1, 104], [1215, -1, 84]]) {
    turbine(b, b.shore(side, d, h * .51, 7), h, d * .013)
  }
  for (const d of [530, 578, 642, 1475]) {
    const p = b.shore(d === 578 ? 1 : -1, d, 12)
    b.cone(p, 3.8, 5, 2.1, red, 9)
    b.cone(add(p, 0, 5, 0), 2.1, 1, 1.85, white)
    b.pole(add(p, 0, 5, 0), add(p, 0, 12, 0), .38, iron)
    b.glow.rock(add(p, 0, 12, 0), .65, .91, .65, 0xff742a)
  }
  glider(b, add(b.shore(-1, 425, 42), 0, 81, 0), 0xff6031)
  glider(b, add(b.shore(1, 579, 43), 0, 96, 0), 0xf5bd3c)
  seaArch(b, destination(b)(-6, 0, 140))
  flock(b, destination(b)(-9, 43, 123), 10)
}

export const typhoonWorld: MapWorld = {
  palette: {
    zenith: 0x173654, horizon: 0xffbc8a, haze: 0x7598a5, light: 0xffdab1,
    deep: 0x102944, shoal: 0x3e8983, accent: 0xf8a422, pad: 0x02afb7,
    dark: false, elevation: .14, azimuth: -.12,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, storm: true },
  water: { rough: true, reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-12, 18, 42], yaw: -.57 },
  },
  surfaceFinish: 'coast',
  buildScenery: buildTyphoon,
}
