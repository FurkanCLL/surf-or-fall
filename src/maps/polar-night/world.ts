import { add, radial, TAU, type Landscape } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import { berg, crystal, dish, lab, steel, white } from '../../world/env/arcticParts'
import { geodesic, polarEnd, sled } from '../../world/env/expedition'
import { ship } from '../../world/env/port'
import type { MapWorld } from '../../world/types'

function buildPolarNight(b: Landscape) {
  const sign = 1
  const lookout = islandSnow(b, b.shore(sign, 187, 44), 44, 35, true)
  dish(b, lookout, 1.58, 2.37, 0.59)
  lab(b, add(lookout, 1, 0, 13), 1.18)
  for (let j = 0; j < 9; j++) {
    const a = j * TAU / 9
    const foot = radial(lookout, 20, -0.8, a)
    b.rock(foot, 3.8, 2.9, 3.8, 0xa2d7ec)
    if (Math.sin(a) < 0.1) crystal(b, foot, 2, 10 + 3 * Math.cos(a * 2), a, 0x7af6f3)
  }
  ship(b, b.shore(1, 99, 36), true)
  berg(b, b.shore(-1, 56, 35), 35, 26)
  berg(b, b.shore(-sign, 180, 51, 56), 51, 51)

  for (let d = 49, i = 0; d < b.end + 20; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(19, 43)
    if (i >= 2) {
      const p = b.shore(side, d, 39)
      if (i === 5) {
        const base = islandSnow(b, p, 37, 8, true)
        for (let j = -1; j <= 1; j++) {
          const q = add(base, 10 * j, 0, Math.sin(j) * 4)
          b.cone(q, 5.63, 8.52, .83, j ? 0xeb5030 : 0xe9aa39, 9)
          b.glow.tri(add(q, -2, 0, 5.61), add(q, 2, 0, 5.61), add(q, 0, 5, 3), 0xffcf61)
          // Hoop seams, guy ropes, flagged stakes and expedition crates.
          b.pole(q, add(q, 0, 11, 0), .15, steel)
          b.tri(add(q, 0, 11, 0), add(q, 0, 9, 0), add(q, 3, 10, 0), 0xff4721)
          for (let n = 0; n < 9; n++) {
            const a = n * TAU / 9
            const stake = radial(q, 5.63, 0, a)
            b.pole(stake, radial(q, .83, 8.52, a), .11, white)
            if (n % 3 === 0) b.pole(radial(q, 7.5, 0, a), radial(q, 3, 5, a), .058, steel)
          }
          b.cone(q, 5.8, 1, 5.27, steel, 9)
          b.cone(add(q, 0, 6.7, 0), 1.96, .6, 1.63, white, 9)
          b.box(add(q, 3, .1, 7), 2.3, 1.6, 2.4, 0x307091)
        }
      } else if ([4, 8, 11].includes(i)) {
        const hill = islandSnow(b, p, 37, i === 8 ? 14 : 23, true)
        if (i === 4) sled(b, hill)
        if (i === 8) {
          // A red warning beacon and its three tripod legs overlook the pack.
          const lantern = add(hill, 0, 23, 0)
          for (let j = 0; j < 3; j++) {
            const angle = TAU * j / 3
            b.pole(radial(hill, 7, 0, angle), lantern, .82, 0xd5593b)
            for (let level = 0; level < 4; level++) {
              const rad = 7 - 1.42 * level
              b.pole(radial(hill, rad, level * 4.6, angle), radial(hill, rad - 1.42, level * 4.6 + 4.6, angle + TAU / 3), .19, white)
            }
          }
          b.cone(lantern, 6, 1, 6, steel, 12)
          b.glow.cone(add(lantern, 0, 1, 0), 3, 5, 3, 0xff8844, 12)
          b.cone(add(lantern, 0, 6, 0), 4, 2, 0, white, 12)
        }
        if (i === 11) {
          lab(b, hill, 1.72)
          sled(b, add(hill, -12, 0, 11))
        }
      } else if (i % 3 === 0) berg(b, p, 39, h)
      else islandSnow(b, p, 38, h, true, true)
    }
    // Ice shelves catch a thin blue stripe below the snow at the waterline.
    for (let j = 0; j < 4; j++) {
      const centre = b.shore(side, d + j * 23, 36, 64)
      const shelfH = b.rand(9, 28)
      mound(b, centre, 38, [[1, -2, 0, .4], [.88, shelfH * .68, 0x1956a2, .78],
        [.94, shelfH * .84, 0x6deffe, 1], [.84, shelfH, 0xeaffff, 1.22]], 12)
    }
    const back = b.shore(-side, d + 45, 59, b.rand(33, 87))
    islandSnow(b, back, 68, 1.9 * h, true, true)
    if (i === 6 || i === 15) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting floes sit almost flush with the water between the taller bergs.
    for (let j = 0; j < 17; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-35, 35), 4, b.rand(-15, 78))
      const size = b.rand(3, 14)
      mound(b, start, size, [
        [1, -2, 0, 0.62], [1, size * 0.18, 0x4ab4e3, 1], [0.85, size * 0.24, 0xd5ffff, 1.27],
      ], 7)
    }
    if (i % 3 === 2) b.section()
  }
  polarEnd(b, end => {
    islandSnow(b, end(0, 0, 141), 98, 29, true)
    geodesic(b, end(0, 29, 141), 32)
    for (const side of [-1, 1]) {
      geodesic(b, end(41 * side, 29, 124), 14)
      const mast = end(32 * side, 29, 153)
      b.pole(mast, add(mast, 0, 59, 0), 1.12, 0x203c5a, .35)
      b.glow.rock(add(mast, 0, 59, 0), 1.24, 1.7, 1.24, 0xff6147)
      for (const n of [-1, 1]) b.pole(add(mast, n * 22, 0, -6), add(mast, 0, 52, 0), .22, 0xd6faff)
    }
  })
}

export const polarNightWorld: MapWorld = {
  palette: {
    zenith: 0x101f51, horizon: 0x33deb5, haze: 0x225779, light: 0xacebff,
    deep: 0x082247, shoal: 0x1d7b91, accent: 0x51f1cb, pad: 0xff9348,
    dark: true, elevation: .28, azimuth: -.54,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, polar: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {
    portrait: { position: [17, 15, 42], yaw: .265 },
  },
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'aurora',
  buildScenery: buildPolarNight,
}
