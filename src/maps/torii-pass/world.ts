import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { coral, gold, pagoda, tile, torii, umber } from '../../world/env/sakuraParts'
import { ShrineAtlas } from '../../world/env/shrineAtlas'
import { waterfall } from '../../world/env/waterfall'
import type { MapWorld } from '../../world/types'

const mapleShades = [0xde5624, 0xe68c21, 0xc73122, 0xffb52c, 0xb83820]
const ridgeColors = [0x6e4a52, 0x7d4c42, 0x5d4656, 0x8b583e, 0x4f4e52]
const mossFloor = [0x6f7f48, 0x7d7a42, 0x5d6d46, 0x8a6d3d]

// Autumn maple tree with angled trunk and soft multi-lobed foliage in warm golds and vermilions.
function autumnMaple(b: Landscape, p: P, k: number, detail = true) {
  const phase = b.rand(0, TAU)
  const fork = radial(p, k * 1.0, k * 4.2, phase)
  b.pole(p, fork, k * 0.72, umber, 0.56)
  b.canopy(add(fork, 0, k * 1.8, 0), k * 3.7, k * 4.0, b.pick(mapleShades), detail ? 3 : 2, detail ? 10 : 8)
  const arms = detail ? 4 : 3
  for (let i = 0; i < arms; i++) {
    const a = phase + i * (TAU / arms) + b.rand(-0.25, 0.25)
    const tip = radial(fork, k * b.rand(2.6, 4.0), k * b.rand(0.9, 2.5), a)
    b.pole(fork, tip, k * 0.34, umber, 0.38)
    b.canopy(add(tip, 0, k * 0.4, 0), k * b.rand(2.0, 2.8), k * b.rand(1.9, 2.7), b.pick(mapleShades), detail ? 3 : 2, detail ? 9 : 8)
  }
}

// Tall Japanese cedar pine contrasting deep emerald-slate needles against bright autumn maples.
function cedarPine(b: Landscape, p: P, h: number) {
  b.pole(p, add(p, 0, h * 0.9, 0), 0.55, umber, 0.35)
  for (let j = 0; j < 4; j++) {
    b.cone(add(p, 0, h * (0.20 + j * 0.19), 0), 5.6 - j * 0.95, h * 0.44, 0, j % 2 ? 0x2c5c50 : 0x184340, 7)
  }
}

// Carved stone lantern (toro) lining temple approaches and bridgeheads.
function stoneLantern(b: Landscape, p: P, k = 1) {
  b.bevelBox(p, 1.35 * k, 2.0 * k, 1.35 * k, 0x76686a, 0.15 * k)
  b.glow.bevelBox(add(p, 0, 2.0 * k, 0), 1.15 * k, 1.35 * k, 1.15 * k, 0xffb353, 0.12 * k)
  b.cone(add(p, 0, 3.35 * k, 0), 1.45 * k, 1.15 * k, 0.14 * k, tile, 4)
}

// Rounded mountain terrace ledge dressed with mossy boulder skirts, stone ribs,
// draped shrubs and subtle shore lanterns so vertical walls read rich and organic.
function passTerrace(b: Landscape, p: P, rx: number, rz: number, h: number, detail = true): P {
  const mid = h * 0.58
  b.terrace(add(p, 0, -2, 0), rx, rz, mid + 2, b.pick(mossFloor), b.pick(ridgeColors), detail ? 12 : 10, 0.11)
  b.terrace(add(p, 0, mid - 0.5, 0), rx * 0.72, rz * 0.72, h - mid + 0.5, b.pick(mossFloor), b.pick(ridgeColors), detail ? 12 : 10, 0.08)
  const count = detail ? 7 : 4
  for (let i = 0; i < count; i++) {
    const a = i * (TAU / count) + (p[0] * 0.08)
    const foot = add(p, Math.cos(a) * rx * 0.94, 0, Math.sin(a) * rz * 0.94)
    const s = Math.min(8.0, rx * 0.17)
    b.rock(foot, s * 1.15, Math.max(3.0, mid * 0.65), s * 0.95, ridgeColors[i % ridgeColors.length])
    if (i % 2 === 0) {
      b.canopy(add(p, Math.cos(a) * rx * 0.75, mid - 0.8, Math.sin(a) * rz * 0.75),
        s * 0.85, s * 0.58, i % 4 === 0 ? mapleShades[i % mapleShades.length] : mossFloor[i % mossFloor.length], 2, 7)
    } else if (detail && i === 1) {
      stoneLantern(b, add(foot, Math.cos(a) * 1.4, Math.max(1.4, mid * 0.36), Math.sin(a) * 1.4), 0.78)
    }
  }
  return add(p, 0, h, 0)
}

// Cliffside monastery bell tower (shoro) with stone plinth, timber posts, bronze bell, and tile roof.
function bellTower(b: Landscape, atlas: ShrineAtlas, p: P, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  atlas.wall(p, 11, 11, 4.5, yaw, 10)
  for (const sx of [-3.6, 3.6]) {
    for (const sz of [-3.6, 3.6]) {
      b.pole(local(sx, 4.5, sz), local(sx * 0.9, 13.0, sz * 0.9), 0.52, umber, 0.85)
    }
  }
  b.dome(local(0, 8.2, 0), 1.6, 3.0, 0x8f7c4c, 3, 10)
  b.cone(local(0, 12.6, 0), 8.2, 4.8, 0.6, tile, 4)
  b.glow.dome(local(0, 17.4, 0), 0.55, 0.9, gold, 2, 6)
}

// Covered tiled pavilion bridge spanning a mountain cove with vaulted stone arch.
function pavilionBridge(b: Landscape, p: P, span: number, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  const height = span * 0.42
  b.arch(add(p, 0, -1, 0), span, height + 1, 2.0, 6.2, yaw, 0x806c68, 10)
  for (const side of [-1, 1]) {
    const ab = local(side * (span * 0.5 + 4.8), -1, 0)
    b.terrace(ab, 6.0, 5.4, 3.6, 0x6f7f48, 0x6e4a52, 8, 0.06)
    stoneLantern(b, local(side * (span * 0.5 + 3.0), 2.6, 2.4), 0.82)
  }
  // Covered timber roof spanning the bridge deck.
  const deckY = height + 0.6
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-2.4, 2.4]) {
      const col = local(sx * (span * 0.28), deckY, sz)
      b.pole(col, add(col, 0, 4.4, 0), 0.28, coral)
    }
  }
  const r0 = local(-span * 0.36, deckY + 6.4, 0)
  const r1 = local(span * 0.36, deckY + 6.4, 0)
  for (const sz of [-1, 1]) {
    const e0 = local(-span * 0.38, deckY + 4.1, sz * 3.4)
    const e1 = local(span * 0.38, deckY + 4.1, sz * 3.4)
    b.quad(e0, e1, r1, r0, tile, 0.9, 1.12)
  }
  b.pole(r0, r1, 0.32, gold)
  b.glow.dome(local(0, deckY + 2.8, 0), 0.6, 1.0, 0xffbe5e, 2, 6)
}

// Winding hillside vermilion torii staircase leading up to a grand pagoda sanctuary.
function shrineApproach(b: Landscape, atlas: ShrineAtlas, d: number, side: number) {
  const centre = b.shore(side, d, 42, 4)
  const at = (x: number, y: number, z: number) => add(centre, x, y, z)
  atlas.wall(at(0, 0, -18), 44, 34, 24, 0, 10)
  b.terrace(at(0, 22, -20), 28, 24, 4, 0x767f48, 0x6e4a52, 10, 0.06)
  for (let n = 0; n < 22; n++) {
    const z = 28 - n * 1.45
    const y = 1 + 1.05 * n
    b.bevelBox(at(0, 0, z), 24, y, 1.5, 0x8d7f74, 0.14)
    if (n % 6 === 1) torii(b, at(0, y, z), 1.06 - n * 0.01)
    if (n % 5 === 0) {
      for (const dir of [-1, 1]) stoneLantern(b, at(10.5 * dir, y, z), 0.85)
    }
  }
  pagoda(b, at(0, 25, -18), 1.52, 4)
  autumnMaple(b, at(-side * 16, 25, -10), 1.5, false)
  autumnMaple(b, at(side * 16, 25, -24), 1.6, false)
}

// Mossy boulder outcrops and autumn shrub clusters anchoring temple ledges.
function mossBed(b: Landscape, p: P, count = 5, r = 5.4) {
  for (let i = 0; i < count; i++) {
    const a = i * (TAU / count) + b.rand(-0.3, 0.3)
    const q = radial(p, r * b.rand(0.45, 1.0), 0, a)
    if (i % 2 === 0) b.canopy(q, b.rand(2.4, 3.6), b.rand(1.9, 3.0), b.pick(mossFloor), 2, 8)
    else b.dome(add(q, 0, -0.4, 0), b.rand(1.8, 3.0), b.rand(1.3, 2.4), b.pick(ridgeColors), 3, 8)
  }
}

// Timber shrine dock jutting into the jade river with hanging lantern post.
function riverDock(b: Landscape, p: P, side: number) {
  const len = 14
  b.bevelBox(add(p, -side * len * 0.35, 1.6, 0), len, 0.65, 4.8, 0x4c2d25, 0.14)
  for (let i = 0; i < 3; i++) {
    const px = p[0] - side * (2 + i * 4.5)
    for (const sz of [-1.9, 1.9]) {
      b.pole([px, -1.5, p[2] + sz], [px, 2.6, p[2] + sz], 0.30, umber)
    }
  }
  const tip: P = [p[0] - side * len * 0.72, 2.25, p[2] + 1.8]
  b.pole(tip, add(tip, 0, 4.0, 0), 0.19, umber)
  b.glow.dome(add(tip, 0, 4.0, 0), 0.50, 0.85, 0xffb353, 3, 7)
}

function buildToriiPass(b: Landscape) {
  const atlas = new ShrineAtlas()

  // Band 3: Recessed multi-peak autumn mountain ridges dressed with maples,
  // dark cedar stands, and rocky crags (no tall blank vertical cylinder walls).
  for (let d = -80, r = 0; d < b.end + 340; d += 92, r++) {
    for (const side of [-1, 1]) {
      const rx = b.rand(66, 94)
      const rz = b.rand(60, 86)
      const h = b.rand(24, 48) + (r % 3) * 10
      const p = b.shore(side, d, 58, b.rand(130, 200))
      b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.44 + 4, b.pick(mossFloor), b.pick(ridgeColors), 11, 0.16)
      b.dome(add(p, b.rand(-14, 14), h * 0.34, b.rand(-10, 10)), rx * 0.72, h * 0.88, b.pick(ridgeColors), 4, 10)
      for (let t = 0; t < 3; t++) {
        b.canopy(add(p, b.rand(-30, 30), h * 0.42, b.rand(-22, 22)), b.rand(9, 15), b.rand(7, 12), b.pick(mapleShades), 2, 8)
      }
      for (let t = 0; t < 2; t++) {
        cedarPine(b, add(p, b.rand(-24, 24), h * 0.40, b.rand(-18, 18)), b.rand(18, 28))
      }
      for (let k = 0; k < 2; k++) {
        const off = radial(p, rx * b.rand(0.45, 0.76), h * 0.15, b.rand(0, TAU))
        b.rock(off, b.rand(12, 20), b.rand(10, 20), b.rand(11, 19), b.pick(ridgeColors))
      }
      if (r % 2 === 0) {
        const outer = b.shore(side, d + 28, 72, b.rand(258, 365))
        const oh = b.rand(52, 96)
        b.dome(add(outer, 0, -6, 0), b.rand(86, 122), oh, b.pick(ridgeColors), 4, 10)
        b.dome(add(outer, -side * 16, oh * 0.38, 12), b.rand(50, 74), oh * 0.62, b.pick(mossFloor), 3, 9)
        b.canopy(add(outer, side * 14, oh * 0.42, -10), 22, 16, b.pick(mapleShades), 2, 8)
      }
    }
    if (r % 5 === 4) b.section()
  }

  for (let i = 0, d = 96; d < b.end - 18; i++, d += 104) {
    const side = i % 2 === 0 ? -1 : 1
    if (i === 0 || i === 8) {
      shrineApproach(b, atlas, d - 16, side)
    } else {
      const top = passTerrace(b, b.shore(side, d, 42, 4), 42, 36, b.rand(16, 36), true)
      mossBed(b, add(top, side * 14, -0.6, 10), 5, 6.2)
      if (i === 4 || i === 10) {
        pagoda(b, top, 1.48, 5)
        autumnMaple(b, add(top, -side * 14, -0.6, 8), 1.55, true)
        autumnMaple(b, add(top, side * 12, -0.6, -10), 1.4, true)
      } else if (i === 2 || i === 6 || i === 12) {
        atlas.hall(b, add(top, 0, -0.6, 0), 18, 12, 7.2, side * 0.35, i, 14 + (i % 2), 5.6)
        stoneLantern(b, add(top, -side * 11, -0.6, 8), 0.95)
        autumnMaple(b, add(top, side * 14, -0.6, -4), 1.5, true)
      } else if (i === 7 || i === 11) {
        torii(b, top, 1.42)
        bellTower(b, atlas, add(top, side * 14, -0.6, -6), side * 0.4)
        autumnMaple(b, add(top, -side * 12, -0.6, 8), 1.45, true)
      } else {
        for (let j = 0; j < 4; j++) {
          autumnMaple(b, radial(top, 12, -0.5, 1.57 * j + i * 0.5), b.rand(1.45, 1.9), true)
        }
      }
    }

    // Opposite terraced cliffside monastery compounds & mixed autumn/cedar groves.
    const p = b.shore(-side, d + 20, 46, b.rand(32, 54))
    const midTop = passTerrace(b, p, 46, 40, b.rand(26, 52), true)
    mossBed(b, add(midTop, -side * 16, -0.6, 12), 5, 6.4)
    if (i % 3 === 1) {
      atlas.teahouse(b, add(midTop, 0, -0.6, 0), 14, 10, 6.0, -side * 0.3, (i + 2) % 6, 15, 4.4)
      stoneLantern(b, add(midTop, side * 9, -0.6, 7), 0.92)
    } else if (i % 3 === 2) {
      bellTower(b, atlas, add(midTop, -side * 8, -0.6, 4), -side * 0.35)
    }
    for (let n = -3; n <= 3; n++) {
      const q = add(midTop, n * 5.8, -0.6, -8 + Math.abs(n) * 1.6)
      if (n % 2 === 0) cedarPine(b, q, b.rand(20, 32))
      else autumnMaple(b, q, b.rand(1.3, 1.75), true)
    }

    // Covered pavilion bridges & timber river docks spanning quiet inlets.
    if (i === 0 || i === 5 || i === 10) {
      pavilionBridge(b, b.shore(-side, d + 8, 32, 16), 19, -side * 0.55)
    }
    if (i % 3 === 1) {
      riverDock(b, b.shore(side, d + 22, 26, 10), side)
    }

    // Three cascading cliffside waterfalls feeding misty jade coves.
    if (i === 1 || i === 6 || i === 11) {
      const wfSide = i === 6 ? 1 : -1
      const fallPos = b.shore(wfSide, d + 34, 36, 66)
      const lip = add(fallPos, 0, 38, 0)
      b.terrace(add(fallPos, -wfSide * 20, -2, 0), 36, 32, 40, b.pick(mossFloor), b.pick(ridgeColors), 10, 0.08)
      waterfall(b, lip, wfSide * -Math.PI * 0.44, 17)
    }

    // Warm autumn floating lantern glow markers & river maple leaf clusters.
    for (let j = 0; j < 6; j++) {
      const lp = b.shore(-side, d + j * 14, 5, b.rand(2, 16))
      b.glow.dome(add(lp, 0, 0.25, 0), 0.72, 1.15, 0xffb353, 3, 7)
    }

    if (i % 3 === 1) {
      atlas.flush(b)
      b.section()
    }
  }

  // Grand finish destination: canyon sanctuary amphitheater with a grand double-tiered
  // worship hall, flanking pagodas, glowing shoji colonnades, and crimson autumn maples.
  const end = destination(b)
  for (let i = -4; i <= 4; i++) {
    const p = end(i * 60, -4, 245 + 28 * Math.sin(i * 0.8))
    const h = 72 + Math.cos(i * 0.65) * 26 + b.rand(0, 20)
    b.terrace(p, 62, 52, h, b.pick(ridgeColors), 0x4c3c48, 10, 0.11)
    b.dome(add(p, 0, h - 5, 0), 32, 26, b.pick(ridgeColors), 3, 8)
  }
  const plaza = passTerrace(b, end(0, 0, 158), 80, 62, 24, true)
  atlas.hall(b, add(plaza, 0, -0.8, -4), 48, 28, 14, 0, 6, 12, 12)
  atlas.hall(b, add(plaza, 0, 13.0, -4), 32, 20, 10, 0, 8, 14, 10)
  for (const side of [-1, 1]) {
    pagoda(b, add(plaza, side * 44, -0.8, 4), 1.32, 4)
    const flank = passTerrace(b, end(side * 82, 0, 106), 36, 32, 30, true)
    autumnMaple(b, flank, 2.2, true)
    cedarPine(b, add(flank, side * 12, -0.6, -10), 28)
    torii(b, end(side * 46, 0, 96), 1.48)
    stoneLantern(b, end(side * 28, 23, 128), 1.15)
  }
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.22, sunScatter: 0.38, wrapDiffuse: 0.45, warmShadow: 0.28 },
  surfaceFinish: 'sakura',
  buildScenery: buildToriiPass,
}
