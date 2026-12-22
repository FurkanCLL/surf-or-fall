import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { mound } from '../../world/env/island'
import { armillary, berg, crystal, lab, observatory, steel } from '../../world/env/arcticParts'
import { geodesic, launchPad, orbiter, telescope } from '../../world/env/expedition'
import { PolarAtlas } from '../../world/env/polarAtlas'
import type { MapWorld } from '../../world/types'

const obsidian = [0x1f1942, 0x271e52, 0x1b1738, 0x30235c]
const plateauTop = [0x4c4880, 0x5a4c8c, 0x41487a, 0x6b5696]
const crystalTints = [0xe085ff, 0x7af6f3, 0xdeb7ff, 0x8ad6ff]

// Layered obsidian-and-indigo astronomical fjord terrace.
function cosmicTerrace(b: Landscape, p: P, rx: number, rz: number, h: number): P {
  const mid = h * 0.56
  b.terrace(add(p, 0, -2, 0), rx, rz, mid + 2, b.pick(obsidian), 0x161230, 12, 0.11)
  b.terrace(add(p, 0, mid - 0.5, 0), rx * 0.72, rz * 0.72, h - mid + 0.5, b.pick(plateauTop), b.pick(obsidian), 12, 0.08)
  return add(p, 0, h, 0)
}

// Starlight brass bollard lamp lining observatory plazas and walkways.
function starBollard(b: Landscape, p: P, k = 1) {
  b.cone(p, 0.75 * k, 3.6 * k, 0.45 * k, steel, 8)
  b.glow.dome(add(p, 0, 3.6 * k, 0), 0.72 * k, 1.25 * k, 0xdeb7ff, 3, 7)
}

// Arched basalt sky-walkway spanning between terraced observatory wings.
function skyWalkway(b: Landscape, p: P, span: number, yaw: number) {
  b.arch(add(p, 0, -1, 0), span, span * 0.4 + 1, 1.8, 5.2, yaw, 0x3b3564, 10)
  b.glow.dome(add(p, 0, span * 0.4 + 2.0, 0), 0.65, 1.0, 0xe085ff, 2, 6)
}

// Cluster of luminous amethyst / cyan monolith spires flanking ridges.
function crystalCluster(b: Landscape, p: P, count = 4, scale = 1) {
  for (let i = 0; i < count; i++) {
    const a = i * (TAU / count) + b.rand(-0.25, 0.25)
    const base = radial(p, 3.6 * scale * (i === 0 ? 0 : 1), -0.8, a)
    crystal(b, base, b.rand(1.8, 3.2) * scale, b.rand(9, 18) * scale, a, b.pick(crystalTints))
  }
}

function buildEventide(b: Landscape) {
  const atlas = new PolarAtlas()
  const sign = -1

  // Band 3: Recessed multi-peak obsidian-indigo mountain ridges with crystal spires
  // and starlight beacons, keeping the sky open for the ringed gas giant.
  for (let d = -80, r = 0; d < b.end + 340; d += 96, r++) {
    for (const side of [-1, 1]) {
      const rx = b.rand(64, 92)
      const rz = b.rand(58, 84)
      const h = b.rand(22, 46) + (r % 3) * 8
      const p = b.shore(side, d, 58, b.rand(132, 204))
      b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.42 + 4, b.pick(plateauTop), b.pick(obsidian), 11, 0.16)
      b.dome(add(p, b.rand(-14, 14), h * 0.34, b.rand(-10, 10)), rx * 0.72, h * 0.8, b.pick(obsidian), 4, 10)
      for (let k = 0; k < 2; k++) {
        const off = radial(p, rx * b.rand(0.45, 0.78), h * 0.14, b.rand(0, TAU))
        b.rock(off, b.rand(12, 22), b.rand(10, 22), b.rand(12, 20), b.pick(obsidian))
      }
      if (r % 2 === 1) {
        crystalCluster(b, add(p, -side * rx * 0.34, h * 0.38, 0), 3, 1.35)
        starBollard(b, add(p, -side * rx * 0.5, h * 0.38, 8), 1.0)
      }
      if (r % 2 === 0) {
        const outer = b.shore(side, d + 28, 72, b.rand(260, 365))
        const oh = b.rand(42, 82)
        b.dome(add(outer, 0, -6, 0), b.rand(78, 114), oh, b.pick(obsidian), 4, 10)
        b.cone(add(outer, side * 14, -4, -10), b.rand(36, 52), oh * 1.04, 5, b.pick(plateauTop), 7)
      }
    }
    if (r % 6 === 5) b.section()
  }

  // Opening cliffside astronomy campus overlooking the fjord and gas giant.
  const lookout = cosmicTerrace(b, b.shore(sign, 127, 46, 4), 46, 38, 32)
  observatory(b, lookout)
  lab(b, add(lookout, 1, 0, 16), 0.86)
  armillary(b, add(lookout, 3, 0, -23), 1.27)
  atlas.observatoryBlock(b, add(lookout, -16, -0.5, 4), 12, 10, 7.2, 0.3, 6, true)
  crystalCluster(b, add(lookout, 16, -0.5, 10), 4, 1.0)
  for (let j = 0; j < 7; j++) {
    const a = j * TAU / 7
    starBollard(b, radial(lookout, 21, -0.6, a), 0.9)
  }
  berg(b, b.shore(-sign, 78, 35, 11), 35, 22)
  berg(b, b.shore(-sign, 180, 51, 56), 51, 48)
  atlas.flush(b)
  b.section()

  for (let d = 49, i = 0; d < b.end + 20; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(20, 42)
    if (i >= 2) {
      const p = b.shore(side, d, 42, 4)
      if ([5, 10, 18, 23].includes(i)) {
        // Keep the tube clear of the landing silhouette during the long jump at station 5.
        const hill = cosmicTerrace(b, i === 5 ? add(p, 78, 0, 0) : p, 44, 38, h)
        if (i === 5) telescope(b, hill)
        if (i === 10) orbiter(b, add(hill, -67, 92, 0), 0.74)
        if (i === 18) geodesic(b, hill, 20)
        if (i === 23) observatory(b, hill)
        atlas.observatoryBlock(b, add(hill, -side * 15, -0.5, -10), 11, 9, 6.8, side * 0.35, i, true)
        starBollard(b, add(hill, side * 12, -0.5, 12), 1.0)
      } else if (i % 4 === 1) {
        const campus = cosmicTerrace(b, p, 40, 34, h)
        atlas.observatoryBlock(b, add(campus, 0, -0.5, 0), 13, 10, 7.6, side * 0.3, i, i % 2 === 1)
        armillary(b, add(campus, -side * 13, -0.5, 6), 0.65)
        starBollard(b, add(campus, side * 11, -0.5, -7), 0.9)
      } else if (i % 3 === 0) {
        berg(b, p, 40, h)
        crystalCluster(b, add(p, -side * 14, h * 0.4, 0), 3, 1.1)
      } else {
        const ridge = cosmicTerrace(b, p, 38, 34, h)
        crystalCluster(b, add(ridge, 0, -0.5, 0), 4, 1.15)
        starBollard(b, add(ridge, side * 12, -0.5, 9), 0.85)
      }
    }

    if (i % 6 === 3) {
      skyWalkway(b, b.shore(-side, d + 10, 32, 16), 20, -side * 0.48)
    }

    const back = b.shore(-side, d + 45, 58, b.rand(36, 82))
    const backTop = cosmicTerrace(b, back, 62, 50, 1.65 * h)
    if (i % 5 === 2) {
      atlas.observatoryBlock(b, add(backTop, 0, -0.5, 0), 14, 11, 8.2, -side * 0.25, i + 1, true)
    }
    if (i === 6 || i === 15) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting crystalline floes lighting the dark indigo water.
    for (let j = 0; j < 9; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-34, 34), 4, b.rand(-12, 76))
      const size = b.rand(3.5, 13)
      mound(b, start, size, [
        [1, -2, 0, 0.58], [1, size * 0.18, 0x624ec2, 1], [0.85, size * 0.24, 0xd8d8ff, 1.25],
      ], 7)
    }
    if (i % 5 === 4) {
      atlas.flush(b)
      b.section()
    }
  }

  // Grand finish destination: low-profile canyon framing the orbital launch gantry
  // while keeping the ringed gas giant clearly visible overhead.
  const end = destination(b)
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) <= 1) continue // Leave center sky open for the ringed planet.
    const p = end(i * 64, -4, 248 + 24 * Math.sin(i * 0.8))
    const h = 58 + Math.cos(i * 0.7) * 20 + b.rand(0, 16)
    b.terrace(p, 60, 50, h, b.pick(plateauTop), b.pick(obsidian), 12, 0.11)
    b.dome(add(p, 0, h - 5, 0), 30, 22, b.pick(obsidian), 4, 10)
  }
  const plaza = cosmicTerrace(b, end(0, 0, 136), 86, 60, 14)
  launchPad(b, add(plaza, 0, -0.5, 0))
  orbiter(b, end(87, 106, 201), 1.27)
  for (const side of [-1, 1]) {
    atlas.observatoryBlock(b, add(plaza, side * 48, -0.5, -6), 16, 12, 9, -side * 0.3, side === 1 ? 6 : 8, true)
    crystalCluster(b, add(plaza, side * 66, -0.5, 16), 4, 1.4)
    starBollard(b, add(plaza, side * 30, -0.5, 22), 1.15)
  }
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.30, bloomThreshold: 0.70, sunScatter: 0.24, wrapDiffuse: 0.44, warmShadow: 0.26, vignette: 0.16 },
  surfaceFinish: 'aurora',
  buildScenery: buildEventide,
}
