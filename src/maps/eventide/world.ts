import { add, radial, TAU, type Landscape } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import { armillary, berg, crystal, lab, observatory } from '../../world/env/arcticParts'
import { geodesic, launchPad, orbiter, polarEnd, telescope } from '../../world/env/expedition'
import type { MapWorld } from '../../world/types'

function buildEventide(b: Landscape) {
  const sign = -1
  const lookout = islandSnow(b, b.shore(sign, 127, 44), 44, 35, true)
  observatory(b, lookout)
  lab(b, add(lookout, 1, 0, 16), 0.86)
  armillary(b, add(lookout, 3, 0, -23), 1.27)
  for (let j = 0; j < 9; j++) {
    const a = j * TAU / 9
    const foot = radial(lookout, 20, -0.8, a)
    b.rock(foot, 3.8, 2.9, 3.8, 0xa2d7ec)
    if (Math.sin(a) < 0.1) crystal(b, foot, 2, 10 + 3 * Math.cos(a * 2), a, 0x7af6f3)
  }
  berg(b, b.shore(-sign, 78, 35, 11), 35, 21)
  berg(b, b.shore(-sign, 180, 51, 56), 51, 51)

  for (let d = 49, i = 0; d < b.end + 20; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(19, 43)
    if (i >= 2) {
      const p = b.shore(side, d, 39)
      if ([5, 10, 18, 23].includes(i)) {
        // Keep the tube clear of the landing silhouette during the long jump.
        const hill = islandSnow(b, i === 5 ? add(p, 78, 0, 0) : p, 41, h, true)
        if (i === 5) telescope(b, hill)
        if (i === 10) orbiter(b, add(hill, -67, 92, 0), .74)
        if (i === 18) geodesic(b, hill, 20)
        if (i === 23) observatory(b, hill)
      } else if (i % 3 === 0) berg(b, p, 39, h)
      else islandSnow(b, p, 38, h, true, true)
    }
    const back = b.shore(-side, d + 45, 59, b.rand(33, 87))
    islandSnow(b, back, 68, 1.9 * h, true, true)
    if (i === 6 || i === 15) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting floes sit almost flush with the water between the taller bergs.
    for (let j = 0; j < 8; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-35, 35), 4, b.rand(-15, 78))
      const size = b.rand(3, 14)
      mound(b, start, size, [
        [1, -2, 0, 0.62], [1, size * 0.18, 0x4ab4e3, 1], [0.85, size * 0.24, 0xd5ffff, 1.27],
      ], 7)
    }
    if (i % 3 === 2) b.section()
  }
  polarEnd(b, end => {
    islandSnow(b, end(0, 0, 130), 87, 13, true)
    launchPad(b, end(0, 13, 130))
    orbiter(b, end(87, 106, 201), 1.27)
  })
}

export const eventideWorld: MapWorld = {
  palette: {
    zenith: 0x10082d, horizon: 0x8538c2, haze: 0x443480, light: 0xdeb7ff,
    deep: 0x160f46, shoal: 0x513794, accent: 0xe085ff, pad: 0x52fce5,
    dark: true, elevation: .104, azimuth: .096,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, polar: true, planet: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {
    portrait: { position: [11, 15, 39], yaw: .047 },
    portraitPitchOffset: .124,
  },
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'aurora',
  buildScenery: buildEventide,
}
