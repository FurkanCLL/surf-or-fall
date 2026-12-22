import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { mound } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import { berg, crystal, dish, lab, steel, white } from '../../world/env/arcticParts'
import { geodesic, sled } from '../../world/env/expedition'
import { PolarAtlas } from '../../world/env/polarAtlas'
import { ship } from '../../world/env/port'
import type { MapWorld } from '../../world/types'

const fjordRock = [0x243b59, 0x2c486b, 0x1e324d, 0x345578]
const snowTop = [0xcfeef7, 0xdcf5fc, 0xbfdfee, 0xe8fbff]

// Layered snowy headland terrace with icy blue waterline skirt and soft rounded snow cap.
function snowTerrace(b: Landscape, p: P, rx: number, rz: number, h: number): P {
  const mid = h * 0.56
  b.terrace(add(p, 0, -2, 0), rx, rz, mid + 2, 0x36698e, b.pick(fjordRock), 12, 0.11)
  b.terrace(add(p, 0, mid - 0.5, 0), rx * 0.72, rz * 0.72, h - mid + 0.5, b.pick(snowTop), 0x4b87ad, 12, 0.08)
  return add(p, 0, h, 0)
}

// Snow-dusted arctic spruce tucked into sheltered coastal coves.
function arcticPine(b: Landscape, p: P, h = 15) {
  b.pole(p, add(p, 0, h * 0.85, 0), 0.44, 0x333a4a, 0.35)
  for (let j = 0; j < 4; j++) {
    const rad = 4.4 - j * 0.75
    b.cone(add(p, 0, h * (0.18 + j * 0.18), 0), rad, h * 0.38, 0, j % 2 ? 0x234c5c : 0x193c4d, 7)
    b.cone(add(p, 0, h * (0.31 + j * 0.18), 0), rad * 0.62, h * 0.16, 0, 0xd6f4fc, 7)
  }
}

// Insulated cylindrical fuel storage tank pair with dome caps and pipe bridge.
function fuelTanks(b: Landscape, p: P, yaw = 0) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  for (const sx of [-3.4, 3.4]) {
    const base = local(sx, 0, 0)
    b.cone(base, 2.7, 5.2, 2.7, 0xda7038, 12)
    b.dome(add(base, 0, 5.1, 0), 2.7, 1.5, white, 3, 10)
    b.cone(base, 2.9, 0.8, 2.8, steel, 12)
  }
  b.pole(local(-3.4, 4.4, 0), local(3.4, 4.4, 0), 0.35, white)
  b.glow.dome(local(0, 5.0, 0), 0.42, 0.65, 0xffb353, 2, 6)
}

// Glowing timber harbor pier connecting coastal research station toward open water.
function harborPier(b: Landscape, atlas: PolarAtlas, p: P, side: number) {
  const len = 18
  atlas.plinth(add(p, -side * len * 0.35, 1.2, 0), len, 5.6, 0.85, 0, 14)
  for (let i = 0; i < 4; i++) {
    const px = p[0] - side * (1.5 + i * 4.5)
    for (const sz of [-2.2, 2.2]) {
      b.pole([px, -1.5, p[2] + sz], [px, 2.5, p[2] + sz], 0.32, 0x2c3244)
    }
    if (i % 2 === 1) {
      b.pole([px, 2.0, p[2] + 2.2], [px, 5.8, p[2] + 2.2], 0.16, steel)
      b.glow.dome([px, 5.8, p[2] + 2.2], 0.46, 0.78, 0xffcb72, 2, 6)
    }
  }
}

// Arched steel sky-bridge joining adjacent station terraces.
function steelBridge(b: Landscape, p: P, span: number, yaw: number) {
  b.arch(add(p, 0, -1, 0), span, span * 0.38 + 1, 1.5, 4.6, yaw, 0x2b4b6e, 10)
  b.glow.dome(add(p, 0, span * 0.38 + 1.8, 0), 0.55, 0.85, 0x71fbdb, 2, 6)
}

function buildPolarNight(b: Landscape) {
  const atlas = new PolarAtlas()
  const sign = 1

  // Band 3: Recessed multi-peak glacial fjord ridges dressed with snow caps, crags,
  // pines, and cyan ice outcrops (no tall blank cylinder walls).
  for (let d = -80, r = 0; d < b.end + 340; d += 92, r++) {
    for (const side of [-1, 1]) {
      const rx = b.rand(64, 92)
      const rz = b.rand(58, 84)
      const h = b.rand(24, 48) + (r % 3) * 9
      const p = b.shore(side, d, 58, b.rand(128, 196))
      b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.45 + 4, 0x36658a, b.pick(fjordRock), 11, 0.16)
      b.dome(add(p, b.rand(-12, 12), h * 0.35, b.rand(-10, 10)), rx * 0.72, h * 0.85, b.pick(snowTop), 4, 10)
      for (let k = 0; k < 2; k++) {
        const off = radial(p, rx * b.rand(0.45, 0.78), h * 0.15, b.rand(0, TAU))
        b.rock(off, b.rand(14, 24), b.rand(12, 26), b.rand(12, 20), b.pick(fjordRock))
      }
      for (let t = 0; t < 2; t++) {
        arcticPine(b, add(p, b.rand(-24, 24), h * 0.42, b.rand(-20, 20)), b.rand(12, 18))
      }
      crystal(b, add(p, -side * rx * 0.38, h * 0.38, b.rand(-12, 12)), 2.2, b.rand(8, 16), side * 0.4, 0x71fbdb)
      if (r % 2 === 0) {
        const outer = b.shore(side, d + 28, 72, b.rand(255, 360))
        const oh = b.rand(48, 92)
        b.dome(add(outer, 0, -6, 0), b.rand(78, 114), oh, b.pick(fjordRock), 4, 10)
        b.dome(add(outer, -side * 16, oh * 0.42, 12), b.rand(48, 72), oh * 0.62, b.pick(snowTop), 4, 9)
        b.cone(add(outer, side * 14, -4, -10), b.rand(36, 52), oh * 1.08, 4, 0x89c3de, 7)
      }
    }
    if (r % 5 === 4) b.section()
  }

  // Opening coastal research headland, harbor pier, icebreaker ship, and cathedral bergs.
  const lookout = snowTerrace(b, b.shore(sign, 187, 46, 4), 46, 38, 30)
  dish(b, lookout, 1.56, 2.37, 0.59)
  lab(b, add(lookout, 1, 0, 13), 1.18)
  atlas.cabin(b, add(lookout, -14, -0.5, -8), 11, 7, 5.2, 0.35, 0, 12, 2.8)
  fuelTanks(b, add(lookout, 16, -0.5, -6), 0.25)
  for (let j = 0; j < 7; j++) {
    const a = j * TAU / 7
    const foot = radial(lookout, 21, -0.8, a)
    b.dome(foot, 3.6, 2.8, 0x9ad2eb, 3, 8)
    if (Math.sin(a) < 0.15) crystal(b, foot, 2.1, 10 + 3 * Math.cos(a * 2), a, 0x7af6f3)
  }
  harborPier(b, atlas, b.shore(sign, 122, 30, 8), sign)
  ship(b, b.shore(1, 99, 38), true)
  berg(b, b.shore(-1, 56, 36), 36, 26)
  berg(b, b.shore(-sign, 180, 52, 56), 52, 50)
  arcticPine(b, add(lookout, -18, -0.5, 10), 14)
  arcticPine(b, add(lookout, -12, -0.5, 16), 17)
  atlas.flush(b)
  b.section()

  for (let d = 49, i = 0; d < b.end + 20; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(20, 44)
    if (i >= 2) {
      const p = b.shore(side, d, 42, 4)
      if (i === 5) {
        const base = snowTerrace(b, p, 40, 34, 9)
        for (let j = -1; j <= 1; j++) {
          const q = add(base, 10 * j, 0, Math.sin(j) * 4)
          b.cone(q, 5.6, 8.5, 0.85, j ? 0xeb5030 : 0xe9aa39, 9)
          b.glow.tri(add(q, -2, 0, 5.6), add(q, 2, 0, 5.6), add(q, 0, 5, 3), 0xffcf61)
          b.pole(q, add(q, 0, 11, 0), 0.15, steel)
          b.tri(add(q, 0, 11, 0), add(q, 0, 9, 0), add(q, 3, 10, 0), 0xff4721)
          b.bevelBox(add(q, 3, 0.1, 7), 2.3, 1.6, 2.4, 0x307091, 0.18)
        }
        atlas.cabin(b, add(base, 0, -0.5, -11), 13, 8, 5.4, 0.18, 2, 12, 3.0)
      } else if ([4, 8, 11, 14].includes(i)) {
        const hill = snowTerrace(b, p, 40, 34, i === 8 ? 16 : 24)
        if (i === 4) {
          sled(b, hill)
          atlas.cabin(b, add(hill, 10, -0.5, -4), 12, 7.5, 5.2, -0.3, 3, 12, 2.8)
          fuelTanks(b, add(hill, -11, -0.5, -8), 0.4)
        }
        if (i === 8) {
          const lantern = add(hill, 0, 23, 0)
          for (let j = 0; j < 3; j++) {
            const angle = TAU * j / 3
            b.pole(radial(hill, 7, 0, angle), lantern, 0.82, 0xd5593b)
            for (let level = 0; level < 4; level++) {
              const rad = 7 - 1.42 * level
              b.pole(radial(hill, rad, level * 4.6, angle), radial(hill, rad - 1.42, level * 4.6 + 4.6, angle + TAU / 3), 0.19, white)
            }
          }
          b.cone(lantern, 6, 1, 6, steel, 12)
          b.glow.cone(add(lantern, 0, 1, 0), 3, 5, 3, 0xff8844, 12)
          b.cone(add(lantern, 0, 6, 0), 4, 2, 0, white, 12)
          steelBridge(b, b.shore(side, d + 20, 32, 12), 18, side * 0.4)
        }
        if (i === 11) {
          lab(b, hill, 1.72)
          sled(b, add(hill, -12, 0, 11))
          atlas.cabin(b, add(hill, 12, -0.5, -8), 11, 7, 5.0, 0.2, 4, 15, 2.8)
        }
        if (i === 14) {
          geodesic(b, hill, 16)
          atlas.cabin(b, add(hill, -12, -0.5, 6), 12, 8, 5.5, -0.4, 1, 12, 3.0)
        }
        for (let k = -1; k <= 1; k++) {
          arcticPine(b, add(hill, k * 8, -0.5, -12), b.rand(13, 19))
        }
      } else if (i % 3 === 0) {
        berg(b, p, 40, h)
      } else {
        const ledge = snowTerrace(b, p, 38, 32, h)
        if (i % 2 === 0) atlas.cabin(b, add(ledge, 0, -0.5, 0), 10, 6.8, 4.8, side * 0.35, i % 6, 12, 2.6)
        arcticPine(b, add(ledge, side * 10, -0.5, 6), b.rand(13, 18))
        arcticPine(b, add(ledge, -side * 9, -0.5, -5), b.rand(15, 21))
      }
    }

    // Coastal turquoise ice shelves and glowing fissures below the snow line.
    for (let j = 0; j < 3; j++) {
      const centre = b.shore(side, d + j * 25, 36, 60)
      const shelfH = b.rand(10, 26)
      mound(b, centre, 38, [[1, -2, 0, .4], [.88, shelfH * .68, 0x1956a2, .78],
        [.94, shelfH * .84, 0x6deffe, 1], [.84, shelfH, 0xeaffff, 1.22]], 12)
      if (j === 1) crystal(b, add(centre, -side * 16, shelfH * 0.4, 0), 2.2, 9, 0.3, 0x71fbdb)
    }

    const back = b.shore(-side, d + 45, 58, b.rand(34, 78))
    const backTop = snowTerrace(b, back, 62, 50, 1.75 * h)
    if (i % 4 === 2) atlas.cabin(b, add(backTop, 0, -0.5, 0), 12, 8, 5.4, -side * 0.25, (i + 1) % 6, 12, 3.0)
    if (i === 6 || i === 15) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting sea-ice floes filling the calm fjord cleanly.
    for (let j = 0; j < 18; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-34, 34), 4, b.rand(-12, 76))
      const size = b.rand(3.5, 13.5)
      mound(b, start, size, [
        [1, -2, 0, 0.62], [1, size * 0.18, 0x4ab4e3, 1], [0.85, size * 0.24, 0xd5ffff, 1.27],
      ], 7)
    }
    if (i % 3 === 2) {
      atlas.flush(b)
      b.section()
    }
  }

  // Grand finish destination: polar research dome citadel & twin beacon masts framed by snow peaks.
  const end = destination(b)
  for (let i = -4; i <= 4; i++) {
    const p = end(i * 60, -4, 245 + 26 * Math.sin(i * 0.85))
    const h = 68 + Math.cos(i * 0.65) * 26 + b.rand(0, 20)
    b.terrace(p, 62, 52, h, b.pick(snowTop), b.pick(fjordRock), 12, 0.11)
    b.dome(add(p, 0, h - 5, 0), 34, 28, b.pick(snowTop), 4, 10)
  }
  const citadel = snowTerrace(b, end(0, 0, 146), 88, 66, 29)
  geodesic(b, citadel, 32)
  for (const side of [-1, 1]) {
    geodesic(b, add(citadel, side * 42, -0.5, -14), 14)
    atlas.cabin(b, add(citadel, side * 44, -0.5, 12), 14, 9, 6.2, -side * 0.35, side === 1 ? 0 : 2, 12, 3.2)
    const mast = add(citadel, side * 32, -0.5, 12)
    b.pole(mast, add(mast, 0, 59, 0), 1.12, 0x203c5a, 0.35)
    b.glow.dome(add(mast, 0, 59, 0), 1.4, 2.0, 0xff6147, 3, 7)
    for (const n of [-1, 1]) b.pole(add(mast, n * 22, 0, -6), add(mast, 0, 52, 0), 0.22, 0xd6faff)
    arcticPine(b, add(citadel, side * 24, -0.5, 22), 17)
  }
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.30, bloomThreshold: 0.70, sunScatter: 0.24, wrapDiffuse: 0.45, warmShadow: 0.28, vignette: 0.16 },
  surfaceFinish: 'aurora',
  buildScenery: buildPolarNight,
}
