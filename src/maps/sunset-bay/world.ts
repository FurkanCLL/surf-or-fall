import { add, radial, TAU, type Landscape } from '../../world/env/kit'
import { islandsEnd } from '../../world/env/headlands'
import { flock } from '../../world/env/island'
import { iron, island, jetty, lagoon, leaves, lighthouse, palm, red, village, white, yacht } from '../../world/env/coastalParts'
import type { MapWorld } from '../../world/types'

function buildSunsetBay(b: Landscape) {
  const side = 1
  const head = b.shore(side, 89, 36, 1)
  const platform = island(b, head, 36, 32, true)
  lighthouse(b, platform, .94)
  for (let i = 0; i < 4; i++) {
    const a = (i + .28) * 1.57
    palm(b, radial(platform, 12, 0, a), b.rand(10, 17), a, true)
  }
  const shelf = b.shore(-side, 19, 20, 9)
  const crown = island(b, shelf, 21, 37, true)
  palm(b, add(crown, 4, 0, -4), 24, .1, true)
  palm(b, add(crown, -5, 0, 3), 18, 3.5, true)
  palm(b, add(crown, 1, 0, -1), 15, 1.5, true)
  const harbor = b.shore(-side, 142, 41, 12)
  const hill = island(b, harbor, 39, 17, true)
  village(b, hill, 39)
  for (let i = 0; i < 6; i++) palm(b, radial(hill, 13, 0, i * TAU / 6), b.rand(12, 23), i * TAU / 6)
  yacht(b, [-4, 0, -112], 1.28, .35, 0xff6935)
  yacht(b, [12, 0, -138], .81, -.28, 0x318bd0)
  lagoon(b, b.shore(-1, 76, 33, 12))
  flock(b, add(head, -side * 38, 64, -43), 7)
  flock(b, add(hill, 0, 28, -24), 5)
  b.section()

  for (let d = 236, i = 0; d < b.end + 95; d += b.rand(80, 113), i++) {
    const sign = i % 2 ? -side : side
    const r = b.rand(26, 43)
    const pos = b.shore(sign, d, r, b.rand(0, 15))
    const up = i % 4 === 1 ? 12 : b.rand(23, 52)
    const crest = island(b, pos, r, up)
    if (i === 4) {
      // A stepped hilltop observatory above the fishing village.
      for (let j = 0; j < 6; j++) b.box(add(crest, 0, j * 2.7, 0), 23 - 3 * j, 2.7, 23 - 3 * j, 0xb47c52)
      b.box(add(crest, 0, 16, 0), 8, 5, 8, 0x9a533a)
      b.box(add(crest, 0, 16, 4), 2.8, 4, 1, iron)
    } else if (i % 5 === 1) village(b, crest, r)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.56 + i
      palm(b, radial(crest, r * 0.3, 0, a), b.rand(9, 19), a)
    }
    if (i % 3 === 0) {
      yacht(b, b.shore(-sign, d, 12), b.rand(0.91, 1.68), b.rand(-0.5, 0.5), b.pick([red, white, 0xffbc38]))
      flock(b, add(crest, -sign * 24, 52, -22), 6)
    }
    if (i === 6) lagoon(b, b.shore(-sign, d, 35))
    if (i % 4 === 2) jetty(b, pos, b.shore(sign, d - 45, 12))
    const far = b.shore(-sign, d + 45, 45, b.rand(62, 125))
    const peak = b.rand(27, 72)
    // Break the horizon with lower stacks and vegetation spilling over rock.
    const ridge = island(b, far, 54, peak * 0.74)
    const shoulder = radial(far, 37, 0, i * 2.4)
    island(b, shoulder, 33, peak * b.rand(0.3, 0.58))
    for (let j = 0; j < 6; j++) {
      const base = radial(ridge, j * 2.7, 0, j * 2.4)
      if (j % 2) palm(b, base, b.rand(11, 24), j * 2.4)
      else b.rock(base, 12, peak * b.rand(0.1, 0.24), 12, b.pick(leaves))
    }
    if (i % 3 === 2) b.section()
  }
  islandsEnd(b)
}

export const sunsetBayWorld: MapWorld = {
  palette: {
    zenith: 0x1571cc, horizon: 0xffb875, haze: 0xb5d0e0, light: 0xffd697,
    deep: 0x026d9b, shoal: 0x24e6d0, accent: 0xff5925, pad: 0x00c5e0,
    dark: false, elevation: .149, azimuth: .07,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-16, 22, 32], yaw: -.53 },
  },
  surfaceFinish: 'coast',
  buildScenery: buildSunsetBay,
}
