import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { blue, cupola, datePalm, dune, kasbah, lime, timber } from '../../world/env/desertParts'
import { destination } from '../../world/env/headlands'
import { flock, mound } from '../../world/env/island'
import { MedinaAtlas, type MedinaAt } from '../../world/env/medinaAtlas'
import type { MapWorld } from '../../world/types'

const sandLight = 0xffe49e
const sandWarm = 0xf2b562
const sandShade = 0xc97b3b
const mesaRed = 0xbf633b
const mesaOchre = 0xdf9254
const mesaCap = 0xf0be7a
const tealPool = 0x169aa3
const deepPool = 0x066e85
const gold = 0xffc64b
const crimson = 0xc43c2c
const indigo = 0x1c6582
const ivory = 0xf7ecd2

function frameAt(p: P, yaw: number): MedinaAt {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (x, y, z) => add(p, x * cos + z * sin, y, -x * sin + z * cos)
}

// Sculpted stepped sandstone ridge behind dunes to break open horizon flats.
function canyonRidge(b: Landscape, p: P, r: number, h: number) {
  const top = mound(b, p, r, [
    [1.15, -3, sandShade, 0.56],
    [0.98, h * 0.22, sandWarm, 0.84],
    [0.82, h * 0.50, mesaRed, 0.78],
    [0.68, h * 0.72, mesaOchre, 0.94],
    [0.52, h * 0.92, mesaRed, 0.80],
    [0.44, h, mesaCap, 1.08],
  ], 12)
  // Secondary offset bluff shoulders keep ridges asymmetric.
  const a = b.rand(0, TAU)
  const sp = radial(p, r * 0.45, 0, a)
  mound(b, sp, r * 0.58, [
    [1.1, -2.5, sandShade, 0.58],
    [0.84, h * 0.34, mesaOchre, 0.82],
    [0.62, h * 0.66, mesaRed, 0.92],
    [0.48, h * 0.78, mesaCap, 1.04],
  ], 9)
  for (let i = 0; i < 6; i++) {
    const ra = a + i * 1.05
    b.rock(radial(p, r * b.rand(0.58, 0.88), h * b.rand(0.12, 0.46), ra),
      r * b.rand(0.10, 0.19), h * b.rand(0.14, 0.28), r * b.rand(0.10, 0.18),
      b.pick([mesaRed, mesaOchre, 0xb85838, 0xd9874e]))
  }
  return top
}

// Badgir windcatcher tower rising above mudbrick medina quarters.
function windcatcher(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number, w: number, h: number) {
  const at = frameAt(p, yaw)
  atlas.block(at, w, h, w, 1, 1.0)
  b.bevelBox(at(0, h - 0.1, 0), w + 0.6, 0.7, w + 0.6, ivory, 0.1, 0.92)
  for (const sx of [-w * 0.32, 0, w * 0.32]) {
    b.box(at(sx, h - 4.4, w * 0.5 + 0.12), w * 0.18, 3.6, 0.28, 0x3b2218)
    b.box(at(sx, h - 4.4, -w * 0.5 - 0.12), w * 0.18, 3.6, 0.28, 0x3b2218)
  }
  b.bevelBox(at(0, h + 0.55, 0), w * 1.05, 0.85, w * 1.05, mesaOchre, 0.1, 0.94)
  b.cone(at(0, h + 1.35, 0), w * 0.35, 1.4, 0.15, gold, 6)
}

// Medina quarter built with MedinaAtlas facades, carved archways, awnings,
// domed hammams, badgir windcatchers and warm courtyard lanterns.
function medinaCluster(b: Landscape, atlas: MedinaAtlas, p: P, side: number, count: number, dense: boolean) {
  const yaw = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5
  for (let j = 0; j < count; j++) {
    const ox = (j % 2) * side * 19 + b.rand(-3, 3)
    const oz = (j - count * 0.5) * 16.5 + b.rand(-2, 2)
    const q = add(p, ox, 0, oz)
    const w = b.rand(12, 18)
    const d = b.rand(11, 16)
    const h = b.rand(8.5, dense ? 22 : 16)
    const style = Math.floor(b.rand(0, 8))
    const localYaw = yaw + b.rand(-0.22, 0.22)
    const at = frameAt(q, localYaw)

    atlas.building(at, w, d, h, style, 14)
    b.bevelBox(at(0, h - 0.2, 0), w + 0.7, 0.85, d + 0.7, lime, 0.1, 0.92)

    // Stepped crenellations along select roofs.
    if (j % 2 === 0) {
      for (let mx = -w * 0.4; mx <= w * 0.41; mx += 3.2) {
        b.box(at(mx, h + 0.6, d * 0.45), 1.3, 1.2, 0.8, ivory)
      }
    }
    // Woven bazaar awnings facing the valley.
    if (j % 2 === 1) {
      atlas.awning(at, w * 0.78, 4.6, d * 0.5 + 0.08, 3.6, 1.3, j % 4 === 1 ? 8 : 9)
      b.glow.rock(at(w * 0.26, 3.6, d * 0.5 + 0.55), 0.36, 0.42, 0.36, 0xffd268)
    }
    // Domed hammam cupola or mosaic drum on hero buildings.
    if (j % 3 === 0) {
      atlas.block(frameAt(at(0, h + 0.4, 0), localYaw), 7.6, 2.2, 7.6, 13, 1.0)
      b.dome(at(0, h + 2.5, 0), 4.8, 4.2, j % 6 === 0 ? blue : 0x168e96, 4, 12)
      b.cone(at(0, h + 6.6, 0), 0.42, 1.6, 0.08, gold, 6)
    } else if (dense && j === 1) {
      windcatcher(b, atlas, at(0, h, 0), localYaw, 4.6, 11.5)
    }
  }
}

// Oasis palm lagoon with stepped sandy banks, turquoise water, date palms and reeds.
function oasisPool(b: Landscape, p: P, r: number, palms: number) {
  b.terrace(add(p, 0, -0.8, 0), r * 1.25, r * 1.12, 1.7, sandLight, sandWarm, 16, 0.10)
  b.cone(add(p, 0, -0.5, 0), r * 0.92, 1.1, r * 0.88, tealPool, 20)
  b.cone(add(p, 0, 0.62, 0), r * 0.74, 0.09, r * 0.74, deepPool, 20)
  for (let i = 0; i < palms; i++) {
    const a = i * TAU / palms + b.rand(-0.2, 0.2)
    const pt = radial(p, r * b.rand(0.88, 1.18), 0.4, a)
    datePalm(b, pt, b.rand(14, 30))
    if (i % 2 === 0) {
      b.canopy(radial(pt, 2.2, 0.2, a + 0.8), b.rand(2.4, 3.8), b.rand(1.6, 2.6), 0x4c8c42, 2, 7)
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05
    b.rock(radial(p, r * 0.92, 0.4, a), b.rand(2.2, 4.2), b.rand(1.4, 2.8), b.rand(2.2, 3.8), b.pick([mesaOchre, mesaRed]))
  }
}

// Camel-market striped pavilion tent with timber ridge poles and warm lanterns.
function marketTent(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number, stripeA: number) {
  const at = frameAt(p, yaw)
  for (const sx of [-6, 6]) for (const sz of [-4, 4]) {
    b.pole(at(sx, 0, sz), at(sx, 4.8, sz), 0.18, timber)
  }
  b.pole(at(-6.2, 7.6, 0), at(6.2, 7.6, 0), 0.22, timber)
  for (let i = 0; i < 8; i++) {
    const x0 = -6.5 + i * (13 / 8)
    const x1 = x0 + (13 / 8)
    const col = i % 2 === 0 ? stripeA : ivory
    b.quad(at(x0, 4.6, 4.8), at(x1, 4.6, 4.8), at(x1, 7.6, 0), at(x0, 7.6, 0), col)
    b.quad(at(x0, 7.6, 0), at(x1, 7.6, 0), at(x1, 4.6, -4.8), at(x0, 4.6, -4.8), col)
  }
  atlas.block(frameAt(at(0, 0, 0), yaw), 3.6, 1.5, 2.2, 10, 1.0)
  b.glow.rock(at(0, 4.6, 4.2), 0.42, 0.48, 0.42, 0xffd268)
}

// Carved sandstone colonnade ruin with broken drums and carved lintel beams.
function colonnadeRuin(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  atlas.block(frameAt(at(0, -0.5, 0), yaw), 42, 2.4, 24, 11, 1.0)
  for (let x = -16; x <= 16; x += 8) {
    for (const z of [-8, 8]) {
      const broken = Math.abs(x) === 8 && z > 0
      const h = broken ? b.rand(10, 18) : b.rand(24, 34)
      b.cone(at(x, 1.8, z), 2.8, h, 2.2, 0xd99958, 10)
      for (let t = 4; t < h - 3; t += 5) {
        b.cone(at(x, 1.8 + t, z), 2.95 - t / h * 0.4, 0.9, 2.85 - t / h * 0.4, 0xa8683a, 10)
      }
      if (!broken) {
        b.bevelBox(at(x, 1.8 + h - 0.1, z), 5.6, 1.6, 5.6, ivory, 0.18, 0.92)
      }
    }
  }
  // Intact carved architrave linking the back row columns.
  atlas.block(frameAt(at(0, 26, -8), yaw), 34, 2.6, 4.4, 15, 1.04)
  b.glow.rock(at(0, 6.2, 0), 0.65, 0.85, 0.65, 0xffcb5c)
}

function buildDryRiver(b: Landscape) {
  const atlas = new MedinaAtlas()

  // Opening hero composition: Royal Kasbah (right) + lush Oasis lagoon (left).
  const palace = b.shore(1, 116, 53)
  kasbah(b, palace, 1.83, true)
  marketTent(b, atlas, b.shore(1, 64, 18, 14), -0.5, crimson)
  marketTent(b, atlas, b.shore(1, 84, 18, 22), -0.35, indigo)

  const oasis = b.shore(-1, 64, 48)
  oasisPool(b, oasis, 30, 10)
  flock(b, add(palace, -45, 58, -30), 7)

  // Valley progression: flanking canyon ridges, rolling dunes, stepped medina
  // quarters, ruins, oasis pockets and market tents.
  for (let d = 0, i = 0; d < b.end + 40; d += 84, i++) {
    for (const side of [-1, 1]) {
      // Tall sculpted sandstone canyon ridge enclosing every horizon sightline.
      canyonRidge(b, b.shore(side, d, 138, b.rand(105, 158)), b.rand(86, 108), b.rand(58, 108))
      // Rolling wind-cut foreground dune apron.
      dune(b, b.shore(side, d + 20, 62, b.rand(10, 26)), b.rand(28, 42), b.rand(18, 44))

      if (d < 165) continue

      if (i === 7 && side === -1) {
        kasbah(b, b.shore(side, d, 47, 8), 1.18, true)
      } else if ((i === 4 || i === 10 || i === 15) && side === 1) {
        colonnadeRuin(b, atlas, b.shore(side, d, 42, 10), side * 0.45)
      } else if ((i === 5 || i === 12) && side === -1) {
        oasisPool(b, b.shore(side, d, 38, 12), 22, 8)
        marketTent(b, atlas, b.shore(side, d + 28, 18, 10), side * 0.6, i === 5 ? crimson : indigo)
      } else {
        const dense = !(d > 720 && d < 1040)
        medinaCluster(b, atlas, b.shore(side, d + 8, 28, 34 + 8 * Math.sin(d * 0.01)),
          side, dense ? 5 : 3, dense)
        if (i % 3 === 0) {
          for (let j = 0; j < 4; j++) {
            datePalm(b, b.shore(side, d - 24 + j * 9, 14), b.rand(11, 24))
          }
        }
      }
    }
    if (i % 4 === 3) {
      atlas.flush(b, 'Medina quarters')
      b.section()
    }
  }

  // Grand pyramid finale framed by sunlit canyon mesas & oasis palm avenue.
  const end = destination(b)
  for (const [x, r, d] of [[-14, 86, 188], [102, 62, 156], [-136, 58, 144]]) {
    for (let n = 0; n < 24; n++) {
      const radius = r * (1 - n / 24)
      b.cone(end(x, n * r * 0.048, d), radius * 1.25, r * 0.048, radius * 1.25 - r * 0.038,
        n === 23 ? gold : n % 4 ? 0xe8974d : 0xfbb760, 4)
    }
  }
  for (const side of [-1, 1]) {
    canyonRidge(b, end(side * 235, 0, 245), 96, side > 0 ? 112 : 98)
    for (let n = 0; n < 8; n++) {
      datePalm(b, end(side * (42 + 6 * n), 0, 76 + 14 * Math.sin(n)), b.rand(17, 34))
    }
    marketTent(b, atlas, end(side * 48, 0, 96), side * 0.4, side > 0 ? crimson : indigo)
  }
  atlas.flush(b, 'Pyramid finale pavilions')
  b.section()
}

// Keep unused cupola reference wired via gentle import discipline.
void cupola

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
  graphics: { bloomStrength: 0.20, sunScatter: 0.38, wrapDiffuse: 0.46, warmShadow: 0.26 },
  surfaceFinish: 'desert',
  buildScenery: buildDryRiver,
}
