import { add, radial, type Landscape } from '../../world/env/kit'
import { blue, cupola, datePalm, dune, kasbah, lime, timber } from '../../world/env/desertParts'
import { destination } from '../../world/env/headlands'
import type { MapWorld } from '../../world/types'

function buildDryRiver(b: Landscape) {
  const palace = b.shore(1, 116, 53)
  kasbah(b, palace, 1.83, true)
  const oasis = b.shore(-1, 60, 48)
  b.cone(add(oasis, 0, -1, 0), 30, 1.32, 28, 0x179ba2, 21)
  b.cone(add(oasis, 0, .32, 0), 25, .09, 25, 0x007e98, 21)
  for (let n = 0; n < 9; n++) datePalm(b, radial(oasis, 28, 0, 1.3 + n * .46), b.rand(14, 32))
  for (let d = 0, i = 0; d < b.end + 16; d += 82, i++) {
    for (const side of [-1, 1]) {
      dune(b, b.shore(side, d, 151, b.rand(111, 157)), 95, b.rand(43, 91))
      // A low medina follows the dunes. Flat, sandy rooftops leave the
      // tall blue domes visible from the other side of the valley.
      for (let j = 0; j < (d > 700 && d < 1100 ? 2 : 6); j++) {
        const pos = b.shore(side, d + j * 14, 22, 100 + 9 * Math.sin(d))
        const h = b.rand(9, 24)
        const tint = b.pick([0xbd6640, 0xffb965, 0xf5c587, 0xffeca3])
        b.box(pos, 17, h, 14, tint)
        b.box(add(pos, 0, h, 0), 17.63, .65, 14.4, lime)
        for (let y = 3; y < h - 2; y += 5) for (let x = -6; x <= 6; x += 4) {
          b.box(add(pos, x, y, 7), 1.6, 2.7, .3, timber)
          b.box(add(pos, -side * 8.46, y, x * .83), .35, 2.7, 1.56, blue)
        }
        if (j % 3 === 0) cupola(b, add(pos, 0, h + .5, 0), 5)
      }
      if (d < 184) continue
      if (i === 7 && side === -1) kasbah(b, b.shore(side, d, 47), 1.08, false)
      else if ((i === 4 || i === 10) && side === 1) {
        // An excavation and its avenue of broken columns.
        const p = b.shore(side, d, 38)
        for (let x = -2; x <= 2; x++) for (let j = -1; j <= 1; j++) {
          const q = add(p, x * 11, 0, j * 15), h = b.rand(9, 43)
          b.cone(q, 3.8, h, 2.52, 0xc17a40, 9)
          b.box(add(q, 0, h, 0), 7, 1.72, 7, lime)
          for (let t = 0; t < h - 4; t += 5) b.cone(add(q, 0, t, 0), 3.94 - t / h, 1, 3.9 - t / h, 0x885334, 9)
        }
      } else {
        dune(b, b.shore(side, d, 61), 27, b.rand(18, 46))
        if (i % 3 === 0) for (let j = 0; j < 5; j++)
          datePalm(b, b.shore(side, d - 27 + j * 7, 12), b.rand(9, 24))
      }
    }
    if (i % 3 === 0) b.section()
  }
  const end = destination(b)
  for (const [x, r, d] of [[-16, 81, 184], [97, 57, 152], [-134, 53, 140]]) {
    // Offset cuts between the limestone courses make the pyramid legible in silhouette.
    for (let n = 0; n < 26; n++) {
      const radius = r * (1 - n / 26)
      b.cone(end(x, n * r * .048, d), radius * 1.25, r * .048, radius * 1.25 - r * .038, n === 25 ? 0xffbe40 : n % 4 ? 0xe8974d : 0xfbb760, 4)
    }
  }
  for (const side of [-1, 1]) for (let n = 0; n < 8; n++)
    datePalm(b, end(side * (38 + 5 * n), 0, 78 + 12 * Math.sin(n)), b.rand(17, 34))
}

export const dryRiverWorld: MapWorld = {
  palette: {
    zenith: 0x087fbe, horizon: 0xffde81, haze: 0xffd9a1, light: 0xffe7be,
    deep: 0xd07834, shoal: 0xffdb81, accent: 0x124dab, pad: 0xff5d30,
    dark: false, elevation: .24, azimuth: .32,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { dry: true, reflections: false },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [26, 19, 38], yaw: .22 },
  },
  surfaceFinish: 'desert',
  buildScenery: buildDryRiver,
}
