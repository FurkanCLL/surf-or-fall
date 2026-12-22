import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination, seaArch } from '../../world/env/headlands'
import { flock, foam, mound } from '../../world/env/island'
import { cottage, glider, iron, lighthouse, red, turbine, white, yacht } from '../../world/env/coastalParts'
import { HighlandAtlas } from '../../world/env/highlandAtlas'
import type { MapWorld } from '../../world/types'

const basaltColors = [0x3d434e, 0x4b515c, 0x353b46, 0x575d64]
const moorGreens = [0x597349, 0x6a8048, 0x4d6546, 0x7b8c52]
const heatherTints = [0x6e5468, 0x4e6648, 0x869054]

// Wind-swept coastal pine / heather cluster using soft organic canopy lobes.
function coastalShrub(b: Landscape, p: P, r = 3.2) {
  b.canopy(p, r, r * 0.72, b.pick(heatherTints), 2, 8)
}

// Sheltered North Atlantic stone pier jutting out into a foaming cove.
function fishingPier(b: Landscape, atlas: HighlandAtlas, p: P, side: number) {
  const len = 14
  atlas.stoneWall(add(p, -side * len * 0.32, 1.3, 0), len, 4.6, 1.0, 0, 14)
  for (let i = 0; i < 3; i++) {
    const px = p[0] - side * (2 + i * 4.5)
    for (const sz of [-1.8, 1.8]) {
      b.pole([px, -1.5, p[2] + sz], [px, 2.5, p[2] + sz], 0.28, 0x3b3532)
    }
  }
  const tip: P = [p[0] - side * len * 0.68, 2.3, p[2] + 1.8]
  b.pole(tip, add(tip, 0, 3.6, 0), 0.16, iron)
  b.glow.dome(add(tip, 0, 3.6, 0), 0.42, 0.72, 0xffcc70, 2, 6)
}

// Dry-stone pasture enclosure framing highland cottage terraces.
function pastureWall(atlas: HighlandAtlas, p: P, span = 15, yaw = 0) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  atlas.stoneWall(local(0, 0, span * 0.45), span, 0.9, 1.35, yaw, 4)
  atlas.stoneWall(local(span * 0.48, 0, 0), span * 0.85, 0.9, 1.35, yaw + Math.PI / 2, 4)
}

// Asymmetric stepped Atlantic basalt headland ridge well back from the track (no smooth domes).
function highlandRidge(b: Landscape, atlas: HighlandAtlas, side: number, d: number, i: number) {
  const p = b.shore(side, d, 60, b.rand(135, 205))
  const rx = b.rand(68, 96)
  const h = b.rand(26, 52) + (i % 3) * 10
  const baseCol = b.pick(basaltColors)
  const topCol = b.pick(moorGreens)
  // Asymmetric terraced cliff profile replacing smooth hemispherical green domes.
  const top = mound(b, p, rx, [
    [1.14, -4, 0x2e3642, 0.54],
    [0.98, h * 0.24, baseCol, 0.78],
    [0.82, h * 0.50, 0x4b515c, 0.70],
    [0.68, h * 0.68, baseCol, 0.90],
    [0.54, h * 0.88, 0x496144, 0.84],
    [0.42, h, topCol, 1.08],
  ], 12)
  // Secondary offset shoulder ridge breaks up any symmetrical silhouette.
  const sa = b.rand(0, TAU)
  const sh = h * b.rand(0.54, 0.82)
  mound(b, radial(p, rx * 0.44, 0, sa), rx * 0.58, [
    [1.10, -3, 0x2e3642, 0.58],
    [0.86, sh * 0.36, b.pick(basaltColors), 0.78],
    [0.62, sh * 0.72, 0x525864, 0.92],
    [0.44, sh, b.pick(moorGreens), 1.06],
  ], 9)
  // Craggy basalt buttresses around the cliff flanks.
  for (let k = 0; k < 5; k++) {
    const off = radial(p, rx * b.rand(0.46, 0.82), h * b.rand(0.08, 0.34), sa + k * 1.25)
    b.rock(off, b.rand(10, 20), h * b.rand(0.18, 0.44), b.rand(10, 18), b.pick(basaltColors))
  }
  for (let t = 0; t < 4; t++) {
    coastalShrub(b, radial(top, rx * b.rand(0.14, 0.38), -0.8, sa + t * 1.6), b.rand(3.8, 6.8))
  }
  if (i % 4 === 1) {
    atlas.coastalCottage(b, add(top, -side * 10, -0.5, 0), 9, 6.2, 4.4, side * 0.35, i % 4, 6, 2.8)
    pastureWall(atlas, add(top, -side * 10, -0.5, 0), 14, side * 0.35)
  }
  // Distant misty outer mountain peaks with angular stepped ridges.
  if (i % 2 === 0) {
    const outer = b.shore(side, d + 28, 72, b.rand(260, 365))
    const oh = b.rand(52, 98)
    const orad = b.rand(82, 118)
    mound(b, outer, orad, [
      [1.16, -6, 0x2c3844, 0.52],
      [0.88, oh * 0.32, b.pick(basaltColors), 0.78],
      [0.58, oh * 0.68, 0x45535a, 0.90],
      [0.32, oh * 0.92, b.pick(moorGreens), 1.02],
      [0.14, oh, 0x566b5e, 1.12],
    ], 11)
    b.cone(add(outer, side * 14, -4, -12), b.rand(36, 52), oh * 1.04, 6, 0x4b5c58, 7)
  }
}

function buildTyphoon(b: Landscape) {
  const atlas = new HighlandAtlas()

  // Band 3 & Band 2: Recessed North Atlantic basalt headlands, skerries, cottages, and forts.
  for (let i = 0, d = 52; d < b.end - 14; d += 87, i++) {
    for (const side of [-1, 1]) {
      const near = side === (i % 2 === 0 ? -1 : 1)
      const r = near ? 35 : 44
      const h = near ? b.rand(20, 44) : b.rand(26, 54)
      const foot = b.shore(side, d, r, near ? 2 : 38)

      // Distant highland ridge silhouette behind every section.
      if (!near) highlandRidge(b, atlas, side, d, i)

      // Recessed coves, exposed sea-stacks, and fishing boats breaking up the sound.
      if (near && [5, 6, 10, 13, 16].includes(i)) {
        const cove = i === 5 || i === 13
        for (let j = 0; j < 7; j++) {
          const base = radial(foot, r * 0.55, -2, j * 2.39)
          const cliff = b.rand(0.24, 1.05) * h * (cove ? 0.36 : 1.15)
          mound(b, base, 15, [
            [1, 0, 0, 0.72], [0.85, cliff * 0.32, 0x384556, 0.92],
            [0.54, cliff * 0.78, 0x56606a, 0.72], [0.22, cliff, 0x7a855c, 1],
          ], 9)
          foam(b, base, 14, 5)
        }
        if (cove) {
          yacht(b, add(foot, -side * 19, 0, -32), 1.2, 0.35, red)
          fishingPier(b, atlas, b.shore(side, d + 12, 26, 10), side)
        }
        continue
      }

      if (!near && i % 3 !== 0) continue

      const chalk = i >= 4 && i <= 10
      const stone = chalk ? [0xb3a99a, 0xe5d9ba, 0xbba989] : [0x4c494a, 0x5c5656, 0x726e69]
      const top = mound(b, foot, r, [
        [1, -2, 0, 0.62], [0.89, 6, 0x435361, 0.81],
        [0.76, h * 0.42, stone[0], 0.72], [0.81, h * 0.5, stone[1], 1.12], [0.72, h * 0.53, stone[2], 0.54],
        [0.65, h * 0.82, stone[0], 0.87], [0.72, h * 0.91, stone[1], 1.04],
        [0.61, h * 0.96, 0x486541, 0.72], [0.56, h, 0x8ea648, 1.14],
      ], 18)

      for (let j = 0; j < 24; j++) {
        const a = TAU * j / 24
        const large = 1 + 0.22 * Math.sin(j * 3.1)
        const base = radial(foot, r * 0.76, h * 0.22, a)
        b.rock(base, 5.5 * large, h * b.rand(0.18, 0.56), 7.5 * large, b.pick(stone))
        const rim = radial(foot, r * 0.9, 1.1, a)
        b.rock(rim, 3.8 * large, 1.8 + 1.5 * Math.sin(a * 7), 5.6, 0x505664)
      }
      foam(b, foot, r, 12)

      // Soft heather and mossy boulder clusters lining the cliff edge.
      for (let j = 0; j < 10; j++) {
        const a = j * 2.41
        const base = radial(top, r * b.rand(0.36, 0.58), -0.45, a)
        if (j % 2 === 0) coastalShrub(b, base, b.rand(2.0, 3.6))
        else b.rock(base, b.rand(1.4, 2.8), b.rand(0.9, 1.9), b.rand(1.4, 2.6), b.pick(basaltColors))
      }

      if (i === 0 && near) {
        lighthouse(b, top, 1.08)
        atlas.coastalCottage(b, add(top, 10, -0.4, -4), 9.5, 6.5, 4.6, -0.35, 0, 6, 3.0)
        pastureWall(atlas, add(top, 6, -0.4, -2), 14, -0.35)
      } else if (near && i === 9) {
        // Textured ruined coastal watchtower fort with curtain walls and beacon brazier.
        atlas.fortTower(b, add(top, -10, -0.4, 0), 8.2, 8.2, 18, 0.12, 5)
        atlas.fortTower(b, add(top, 10, -0.4, -2), 7.6, 7.6, 14, -0.15, 5)
        atlas.stoneWall(add(top, 0, -0.4, -1), 16, 3.2, 10, 0, 5)
        b.glow.dome(add(top, -10, 18.8, 0), 1.4, 2.1, 0xff9a38, 3, 7)
      } else if (near && [3, 7, 14, 18].includes(i)) {
        for (let j = -1; j <= 1; j++) {
          const cp = add(top, j * 11, -0.4, Math.sin(j) * 3.5)
          atlas.coastalCottage(b, cp, 8.4, 5.8, 4.2, side * 0.25 + j * 0.18, (i + j + 4) % 4, 6 + (j & 1), 2.7)
        }
        pastureWall(atlas, add(top, 0, -0.4, 0), 18, side * 0.2)
      } else if (!near && i === 12) {
        for (let j = -1; j <= 1; j++) {
          cottage(b, add(top, j * 13, 0, Math.sin(j) * 4), 1, b.pick([0xb43e2d, 0x294656, 0x237476]))
        }
      }
      if (i % 3 === 0) flock(b, add(top, 0, 14, 0), 10)
    }

    // Extra low skerries & fishing boats along the outer sound edges.
    if (i % 3 === 1) {
      const boatSide = i % 2 ? 1 : -1
      yacht(b, b.shore(boatSide, d + 32, 14, b.rand(8, 26)), 1.05, boatSide * 0.45, i % 6 === 1 ? white : red)
    }
    if (i % 4 === 3) {
      atlas.flush(b)
      b.section()
    }
  }
  atlas.flush(b)
  b.section()

  // Preserve exact 5 spinning wind turbines with clear swept disk envelopes.
  for (const [d, side, h] of [[93, 1, 86], [267, -1, 76], [702, 1, 117], [1050, 1, 104], [1215, -1, 84]]) {
    turbine(b, b.shore(side, d, h * 0.51, 7), h, d * 0.013)
  }

  for (const d of [530, 578, 642, 1475]) {
    const p = b.shore(d === 578 ? 1 : -1, d, 12)
    b.cone(p, 3.8, 5, 2.1, red, 9)
    b.cone(add(p, 0, 5, 0), 2.1, 1, 1.85, white)
    b.pole(add(p, 0, 5, 0), add(p, 0, 12, 0), 0.38, iron)
    b.glow.dome(add(p, 0, 12, 0), 0.72, 1.1, 0xff742a, 2, 6)
  }
  glider(b, add(b.shore(-1, 425, 42), 0, 81, 0), 0xff6031)
  glider(b, add(b.shore(1, 579, 43), 0, 96, 0), 0xf5bd3c)

  // Massive weathered basalt sea-arch + headland fort landmark framed clearly behind the finish.
  const end = destination(b)
  seaArch(b, end(-6, 0, 140))
  const fortCliff = mound(b, end(64, 0, 162), 42, [
    [1, -2, 0, 0.65], [0.82, 18, 0x454b56, 0.85], [0.64, 34, 0x5c646c, 0.9], [0.52, 42, 0x7c8e4d, 1.1],
  ], 14)
  atlas.fortTower(b, add(fortCliff, 0, -0.5, 0), 12, 12, 24, -0.2, 5)
  atlas.stoneWall(add(fortCliff, -12, -0.5, 6), 16, 3.4, 12, 0.3, 5)
  atlas.coastalCottage(b, add(fortCliff, 14, -0.5, 10), 10, 6.8, 4.8, -0.4, 1, 6, 3.0)
  b.glow.dome(add(fortCliff, 0, 25.0, 0), 1.8, 2.5, 0xffab44, 3, 7)
  // Framing distant stepped basalt headlands flanking the finish arch without blocking its sightline.
  for (const side of [-1, 1]) {
    const flank = end(side * 126, -4, 215)
    mound(b, flank, 76, [
      [1.14, -2, 0x2f3846, 0.54],
      [0.86, 22, b.pick(basaltColors), 0.78],
      [0.58, 44, 0x505a62, 0.90],
      [0.36, 58, b.pick(moorGreens), 1.08],
    ], 11)
    mound(b, add(flank, -side * 24, 0, 18), 46, [
      [1.1, -2, 0x2f3846, 0.56],
      [0.78, 18, 0x4b525c, 0.80],
      [0.48, 34, b.pick(moorGreens), 1.04],
    ], 9)
  }
  flock(b, end(-9, 43, 123), 10)
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.16, bloomThreshold: 0.84, sunScatter: 0.38, wrapDiffuse: 0.44, warmShadow: 0.26, vignette: 0.13 },
  surfaceFinish: 'coast',
  buildScenery: buildTyphoon,
}
