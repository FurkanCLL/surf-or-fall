import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { mound } from '../../world/env/island'
import { crystal, ice, iceVault, seracs } from '../../world/env/arcticParts'
import { geodesic, sled } from '../../world/env/expedition'
import { PolarAtlas } from '../../world/env/polarAtlas'
import type { MapWorld } from '../../world/types'

const glacierBlue = [0x1c84bd, 0x2fa6d8, 0x45bee8, 0x1470a8]
const sunlitSnow = [0xe4faff, 0xd4f4ff, 0xf2fdff, 0xc4ecfc]
const nunatakSlate = [0x3b4d63, 0x4e647a, 0x2f3e52]

// Soft stepped sunlit glacial shelf terrace with deep turquoise wall skirt.
function iceTerrace(b: Landscape, p: P, rx: number, rz: number, h: number): P {
  const mid = h * 0.56
  b.terrace(add(p, 0, -2, 0), rx, rz, mid + 2, 0x5ccbe8, b.pick(glacierBlue), 12, 0.11)
  b.terrace(add(p, 0, mid - 0.5, 0), rx * 0.74, rz * 0.74, h - mid + 0.5, b.pick(sunlitSnow), 0x8be2fa, 12, 0.08)
  return add(p, 0, h, 0)
}

// Sculpted natural glacial arch spanning side coves with frosted crown and icicles.
function naturalIceArch(b: Landscape, p: P, span: number, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  const h = span * 0.52
  b.arch(add(p, 0, -1, 0), span, h + 1, 2.8, 6.4, yaw, 0x67d9f8, 12)
  // Soft snow cap along top crest and hanging crystalline icicles.
  b.dome(local(0, h + 1.8, 0), span * 0.25, 2.4, 0xf0fcff, 3, 10)
  for (let i = -2; i <= 2; i++) {
    const ic = local(i * (span * 0.14), h - 1.2 - Math.abs(i) * 0.6, 0)
    b.cone(ic, 0.65, -b.rand(3.2, 6.4), 0.08, 0xd0f9ff, 6)
  }
}

// Frozen cliffside waterfall cascade rendered with layered shimmering ice ribbons.
function frozenFall(b: Landscape, lip: P, side: number, width = 14) {
  const h = lip[1]
  b.terrace(add(lip, -side * 16, -h - 2, 0), 28, 24, h + 2, 0x7ddff8, 0x1e88be, 10, 0.09)
  const strips = 7
  for (let i = 0; i < strips; i++) {
    const zOff = (i - (strips - 1) * 0.5) * (width / strips) * 1.15
    const xDrop = -side * (2 + Math.sin(i * 1.2) * 1.4)
    const top = add(lip, 0, 0, zOff)
    const mid = add(lip, xDrop * 0.45, -h * 0.48, zOff)
    const bot = add(lip, xDrop, -h + 0.3, zOff)
    b.pole(top, mid, 1.35, i % 2 ? 0x9cf0ff : 0x52c8ed, 0.88)
    b.pole(mid, bot, 1.18, i % 2 ? 0xccf8ff : 0x74dcf8, 1.12)
    b.glow.dome(bot, b.rand(1.4, 2.4), b.rand(0.9, 1.5), 0xe8fcff, 2, 6)
  }
}

function buildIceShelf(b: Landscape) {
  const atlas = new PolarAtlas()

  // Keep the two signature overhead ice vaults intact.
  iceVault(b, 157)
  iceVault(b, 1188)

  // Band 3: Recessed angular glacier ridges, translucent ice spires and rocky
  // nunataks (replacing featureless hemispherical snow domes).
  for (let d = -80, r = 0; d < b.end + 340; d += 92, r++) {
    for (const side of [-1, 1]) {
      const rx = b.rand(64, 92)
      const h = b.rand(26, 52) + (r % 3) * 10
      const p = b.shore(side, d, 58, b.rand(128, 198))
      const top = mound(b, p, rx, [
        [1.14, -4, 0x166aa3, 0.56],
        [0.92, h * 0.34, b.pick(glacierBlue), 0.78],
        [0.68, h * 0.68, 0x8be2fa, 0.94],
        [0.42, h * 0.94, b.pick(sunlitSnow), 1.06],
        [0.18, h * 1.12, 0xf2fdff, 1.14],
      ], 9)
      for (let k = 0; k < 2; k++) {
        const off = radial(p, rx * b.rand(0.4, 0.75), h * 0.18, b.rand(0, TAU))
        b.cone(off, b.rand(10, 16), b.rand(18, 36), b.rand(1.5, 4), b.pick(glacierBlue), 6, side * 4)
      }
      // Dark rocky nunatak outcrop piercing the pale snow crest.
      if (r % 2 === 0) {
        b.rock(add(top, side * rx * 0.14, -2, b.rand(-8, 8)), b.rand(9, 15), b.rand(12, 22), b.rand(8, 14), b.pick(nunatakSlate))
      }
      crystal(b, add(p, -side * rx * 0.36, h * 0.38, b.rand(-10, 10)), 2.5, b.rand(10, 20), side * 0.35, b.pick(ice))
      if (r % 2 === 0) {
        const outer = b.shore(side, d + 28, 72, b.rand(255, 365))
        const oh = b.rand(54, 102)
        const orad = b.rand(82, 118)
        mound(b, outer, orad, [
          [1.16, -6, 0x186ca6, 0.56],
          [0.86, oh * 0.36, 0x45bee8, 0.78],
          [0.54, oh * 0.72, 0xbceefc, 0.94],
          [0.24, oh * 0.96, 0xf2fdff, 1.10],
          [0.09, oh * 1.10, 0xf2fdff, 1.16],
        ], 8)
        b.cone(add(outer, -side * 20, oh * 0.18, 12), b.rand(26, 40), oh * 0.88, 3.5, 0x62d2f4, 6, -side * 8)
        b.cone(add(outer, side * 16, -4, -10), b.rand(32, 48), oh * 1.08, 4, 0x3b4d63, 7)
      }
    }
    if (r % 5 === 4) b.section()
  }

  for (let d = 62, i = 0; d < b.end + 18; d += 62, i++) {
    for (const side of [-1, 1]) {
      const k = b.rand(0.78, 1.28)
      if (d < 351 || (d > 1050 && d < 1340)) {
        seracs(b, b.shore(side, d, 32 * k, 4), k)
        if (i % 3 === 1 && side === 1) {
          naturalIceArch(b, b.shore(-side, d + 12, 34, 18), 18, 0.55)
        }
      } else if (d < 700) {
        const base = iceTerrace(b, b.shore(side, d, 38, 4), 38, 32, b.rand(16, 36))
        if (i === 8 && side === 1) {
          geodesic(b, base, 14)
          atlas.cabin(b, add(base, -12, -0.5, 8), 11, 7, 5.2, 0.3, 0, 12, 2.8)
        } else if (i === 9 && side === -1) {
          sled(b, base)
          atlas.cabin(b, add(base, 11, -0.5, -6), 12, 7.5, 5.0, -0.35, 3, 15, 2.8)
        } else {
          for (let j = 0; j < 4; j++) {
            crystal(b, add(base, j * 5.5 - 8, -0.6, 6 * Math.sin(j)), 2.0, b.rand(7, 14), j * 0.9, b.pick(ice))
          }
        }
      } else if (d > 1320 || (d > 820 && side === 1)) {
        const pos = b.shore(side, d, 38, 4)
        const h = b.rand(30, 68)
        const top = iceTerrace(b, pos, 40, 34, h)
        for (let j = -2; j <= 2; j++) {
          b.dome(add(top, j * 7, -0.8, 8 * Math.sin(j)), 5.8, b.rand(4.5, 11), j % 2 ? 0xdff8ff : 0x8be2fa, 3, 10)
        }
        if (i % 5 === 0) {
          atlas.cabin(b, add(top, 0, -0.5, -4), 10, 7, 4.8, side * 0.25, 4, 12, 2.6)
        }
      } else {
        const pos = b.shore(side, d, 36, 4)
        const h = b.rand(26, 62)
        const top = iceTerrace(b, pos, 36, 30, h)
        crystal(b, add(top, 0, -0.6, 0), 3.0, b.rand(12, 22), side * 0.4, 0x71fbdb)
      }

      // Dramatic frozen cliffside waterfall cascades along canyon bends.
      if ((i === 4 || i === 14 || i === 22) && side === (i === 14 ? 1 : -1)) {
        const wf = b.shore(side, d + 20, 34, 48)
        frozenFall(b, add(wf, 0, 36, 0), side, 16)
      }

      // Natural sculpted ice arches in sheltered coves.
      if (i === 11 && side === -1) {
        naturalIceArch(b, b.shore(side, d + 10, 36, 22), 20, -0.4)
      }

      // Low sunlit ice cakes drifting along the channel edges.
      for (let j = 0; j < 6; j++) {
        const pt = b.shore(side, d + 6 * j, 4, b.rand(-6, 10))
        b.dome(add(pt, 0, -0.4, 0), b.rand(3.2, 7.6), b.rand(0.9, 2.2), 0xe6fbff, 3, 8)
      }
    }
    if (i % 4 === 3) {
      atlas.flush(b)
      b.section()
    }
  }

  // Grand finish destination: angular alpine glacier amphitheater framing the frozen rose fan.
  const end = destination(b)
  for (let i = -4; i <= 4; i++) {
    const p = end(i * 60, -4, 245 + 24 * Math.sin(i * 0.8))
    const h = 76 + Math.cos(i * 0.65) * 28 + b.rand(0, 18)
    mound(b, p, 62, [
      [1.12, -4, 0x166aa3, 0.56],
      [0.86, h * 0.36, b.pick(glacierBlue), 0.78],
      [0.58, h * 0.72, 0x8be2fa, 0.94],
      [0.28, h * 0.98, b.pick(sunlitSnow), 1.08],
      [0.11, h * 1.16, 0xf2fdff, 1.16],
    ], 9)
  }
  for (let i = -8; i <= 8; i++) {
    const origin = end(i * 10, 0, 144 + 5 * Math.sin(i))
    const h = 62 + Math.cos(i * 0.72) * 22 + b.rand(0, 18)
    b.cone(origin, 11, h, 5.5, 0x1da9dc, 8, i * 3.5)
    b.dome(add(origin, i * 3.5, h - 1, 0), 6.2, 8.5, 0xe8fcff, 3, 8)
  }
  for (let i = 0; i < 16; i++) {
    const stem = end(0, 0, 104)
    const tip = radial(stem, 44, 32 + i * 2, i * 2.4)
    b.pole(stem, tip, 7.5, 0x42d5dc, 0.18)
    b.glow.pole(add(stem, 0, 10, 0), tip, 0.72, 0x93faff)
  }
  atlas.flush(b)
}

export const iceShelfWorld: MapWorld = {
  palette: {
    zenith: 0x225dba, horizon: 0xffe7dc, haze: 0xbce8fa, light: 0xe9fbff,
    deep: 0x005fad, shoal: 0x34faff, accent: 0x3959ef, pad: 0xff5555,
    dark: false, elevation: .28, azimuth: .18,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, polar: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {},
  graphics: { bloomStrength: 0.18, sunScatter: 0.34, wrapDiffuse: 0.46, warmShadow: 0.24 },
  surfaceFinish: 'aurora',
  buildScenery: buildIceShelf,
}
