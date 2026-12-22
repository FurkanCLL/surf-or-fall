import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import { caldera } from '../../world/env/desertParts'
import { destination } from '../../world/env/headlands'
import type { MapWorld } from '../../world/types'

const basaltDark = 0x2c1a2e
const basaltMid = 0x422439
const basaltWarm = 0x5b3040
const emberCrust = 0x8f463d
const obsidian = 0x1f1324
const lavaRed = 0xf03d0c
const lavaCore = 0xff9f24
const boneWarm = 0xe2a072
const boneShade = 0xbd7c52

function frameAt(p: P, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (x: number, y: number, z: number): P => add(p, x * cos + z * sin, y, -x * sin + z * cos)
}

// Sculpted volcanic basalt terrace mountain with stepped ledges and glowing magma
// fissure veins cutting across dark cliff faces (no smooth cylinders!).
function volcanicTerrace(b: Landscape, p: P, r: number, h: number, fissureAngle: number) {
  const top = mound(b, p, r, [
    [1.14, -3, obsidian, 0.60],
    [0.98, h * 0.22, basaltDark, 0.78],
    [0.78, h * 0.48, basaltMid, 0.72],
    [0.62, h * 0.56, emberCrust, 0.94],
    [0.52, h * 0.80, basaltWarm, 0.76],
    [0.34, h * 0.96, basaltDark, 0.92],
    [0.18, h, obsidian, 1.06],
  ], 12)

  // Glowing magma fissure vein descending the face toward the lava sea.
  const fPts: P[] = []
  for (let s = 0; s <= 5; s++) {
    const t = s / 5
    const a = fissureAngle + 0.14 * Math.sin(s * 1.7)
    const fr = r * (0.28 + t * 0.72)
    fPts.push(radial(p, fr, h * (1 - t) * 0.84, a))
  }
  for (let s = 0; s < fPts.length - 1; s++) {
    b.glow.pole(fPts[s], fPts[s + 1], 0.95 - s * 0.1, s % 2 ? lavaRed : lavaCore)
  }

  // Jagged scree buttresses flanking the volcanic ridge.
  for (let i = 0; i < 6; i++) {
    const a = fissureAngle + 0.8 + i * 0.95
    b.rock(radial(p, r * b.rand(0.55, 0.86), h * b.rand(0.14, 0.52), a),
      r * b.rand(0.10, 0.19), h * b.rand(0.16, 0.34), r * b.rand(0.10, 0.17),
      b.pick([basaltDark, basaltMid, basaltWarm]))
  }
  return top
}

// Craggy obsidian monolith arch spanning side lava channels.
function obsidianArch(b: Landscape, p: P, span: number, height: number, yaw: number) {
  b.arch(p, span, height, span * 0.20, span * 0.24, yaw, obsidian, 12)
  const at = frameAt(p, yaw)
  const half = span * 0.5 + span * 0.10
  for (const s of [-1, 1]) {
    b.rock(at(s * half, height * 0.22, 0), span * 0.18, height * 0.44, span * 0.18, basaltDark)
    // Glowing lava seam climbing each arch pier.
    b.glow.pole(at(s * (half - span * 0.08), 0, span * 0.12),
      at(s * (half - span * 0.14), height * 0.65, span * 0.12), 0.38, lavaRed)
  }
  for (let i = -2; i <= 2; i++) {
    const lx = i * (span * 0.18)
    const ly = height + span * 0.15 - Math.abs(i) * (height * 0.06)
    b.rock(at(lx, ly, 0), span * 0.12, span * 0.16, span * 0.14, basaltMid)
  }
}

// Glowing volcanic ember vent / fumarole chimney.
function emberVent(b: Landscape, p: P, h: number) {
  b.cone(p, 5.2, h, 2.2, basaltDark, 7)
  b.cone(add(p, 0, h * 0.72, 0), 3.4, h * 0.3, 2.3, emberCrust, 7)
  b.glow.rock(add(p, 0, h + 0.5, 0), 1.9, 1.3, 1.9, lavaCore)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + p[0] * 0.1
    b.glow.rock(radial(p, b.rand(1.2, 3.8), h + b.rand(3.0, 9.5), a), 0.35, 0.7, 0.35, lavaRed)
  }
}

// Ancient leviathan fossil rib cage arcing beside the lava channel.
function fossilRibCage(b: Landscape, foot: P, side: number, tall: number, ribs = 4) {
  for (let n = 0; n < ribs; n++) {
    const pt = (j: number): P =>
      add(foot, side * (16 * Math.sin(j * 0.42) - j * 2.2), tall * Math.sin(j * 0.14), n * 18 - (ribs - 1) * 9)
    for (let j = 0; j < 11; j++) {
      b.pole(pt(j), pt(j + 1), Math.max(0.6, 3.6 - j * 0.25), j % 2 ? boneWarm : boneShade, 0.84)
    }
  }
}

// Sculpted volcanic jagged horn peak for the eclipse caldera finale (no flat cylinders!).
function calderaHorn(b: Landscape, p: P, r: number, h: number, tiltX = 0, fissureAngle = 0) {
  const top = mound(b, p, r, [
    [1.18, -3, obsidian, 0.55],
    [0.94, h * 0.24, basaltDark, 0.74],
    [0.72, h * 0.56, basaltMid, 0.78],
    [0.44, h * 0.84, basaltWarm, 0.90],
    [0.20, h * 0.96, emberCrust, 1.05],
    [0.08, h, obsidian, 1.15],
  ], 10)
  // Secondary jagged horn tooth leaning toward the eclipse.
  b.cone(add(p, r * 0.22 * Math.sign(tiltX || 1), h * 0.15, 0), r * 0.38, h * 0.78, 2.2, basaltDark, 6, tiltX, 0)
  // Winding magma fissure vein running down the inner caldera face.
  const a0 = fissureAngle
  let prev = add(p, Math.cos(a0) * r * 0.32, h * 0.86, Math.sin(a0) * r * 0.32)
  for (let s = 1; s <= 5; s++) {
    const t = s / 5
    const next = add(p,
      Math.cos(a0 + 0.18 * Math.sin(s * 2)) * r * (0.32 + t * 0.70),
      h * 0.86 * (1 - t),
      Math.sin(a0 + 0.18 * Math.sin(s * 2)) * r * (0.32 + t * 0.70))
    b.glow.pole(prev, next, Math.max(0.45, 1.4 - t * 0.7), s % 2 ? lavaRed : lavaCore)
    prev = next
  }
  return top
}

function buildViperCanyon(b: Landscape) {
  // Opening volcanic caldera framing the first dive.
  caldera(b, b.shore(1, 165, 83), 77, 96)

  for (let i = 0, d = 40; d < b.end + 90; d += 68, i++) {
    for (const side of [-1, 1]) {
      if (side === 1 && d < 219) continue

      const fissureAngle = side > 0 ? Math.PI : 0
      if (i === 18 && side === -1) {
        caldera(b, b.shore(side, d, 88, 28), 92, b.rand(98, 152))
      } else {
        volcanicTerrace(b, b.shore(side, d, 56, b.rand(48, 72)), b.rand(58, 74), b.rand(62, 114),
          fissureAngle + b.rand(-0.5, 0.5))
      }

      // Drifting ember sparks along the lava bank.
      for (let n = 0; n < 8; n++) {
        const ember = add(b.shore(side, d + n * 4, 10), 0, b.rand(3, 28), 0)
        b.glow.pole(ember, add(ember, 0.25, 0.9, 0), 0.13, lavaCore, 0.12)
      }

      // District landmarks: obsidian monolith arches, fossil rib cages, ember vents & basalt columns.
      if (i === 4 || i === 14 || i === 24) {
        obsidianArch(b, b.shore(side, d, 26, 28), 32, 36, side * 0.35)
        continue
      }
      if ((d > 520 && d < 700) || (d > 1280 && d < 1560)) {
        const foot = b.shore(side, d, 32)
        const tall = b.rand(46, 86)
        if (d > 1280) {
          for (let n = 0; n < 6; n++) {
            const point = b.shore(side, d + 28 - n * 9, 29, b.rand(8, 22))
            const crown = tall * b.rand(0.42, 1.04)
            // Keep hairpin inside spikes low so the far landing stays clear.
            b.cone(point, 7.6, side === 1 && d > 1400 ? crown * 0.28 : crown, 0.4, 0x4b2434, 6, b.rand(-9, 9))
          }
        } else {
          fossilRibCage(b, foot, side, tall, 3)
        }
        continue
      }
      if (i % 5 === 2) {
        emberVent(b, b.shore(side, d, 18, 12), b.rand(16, 32))
      }

      // Stepped hexagonal basalt organ pipes with subtle magma fissure glows.
      const centre = b.shore(side, d, 30)
      const h = b.rand(16, 52)
      for (let j = -2; j <= 1; j++) for (let row = 0; row < 2; row++) {
        const a = add(centre, side * row * 8.6, -2, j * 10 + row * 4.5)
        const tall = h * (0.58 + 0.36 * row) * b.rand(0.66, 1.2)
        b.cone(a, 5.2, tall, 4.9, b.pick([basaltMid, basaltWarm, 0x392136]), 6)
        b.cone(add(a, 0, tall, 0), 4.95, 0.85, 4.3, emberCrust, 6)
        if (j === 0 && row === 0) {
          b.glow.pole(add(a, -side * 4.8, 1, 0), add(a, -side * 4.8, tall, 0), 0.24, lavaRed)
        }
      }
    }
    if (i % 5 === 4) b.section()
  }

  // Eclipse Caldera Finale: sculpted jagged basalt caldera horns & crescent rim
  // framing the obsidian solar eclipse (no striped vertical cylinders!).
  const end = destination(b)
  for (let j = -5; j <= 5; j++) {
    const x = j * 38
    const zOff = 158 + 18 * Math.cos(j * 0.48)
    const distScale = 1 + Math.abs(j) * 0.08
    const h = b.rand(68, 128) * distScale * 0.92
    calderaHorn(b, end(x, 0, zOff), b.rand(36, 48), h, -j * 2.2, Math.PI * 0.5)
  }
  // Obsidian eclipse disc + bright solar corona rim framed straight ahead.
  for (let i = 0; i < 64; i++) {
    const rim = (j: number, r: number) => end(r * Math.cos(j * TAU / 64), 48 + r * Math.sin(j * TAU / 64), 108)
    b.glow.tri(end(0, 48, 108), rim(i, 38), rim(i + 1, 38), 0x1e1122)
    b.glow.pole(rim(i, 38), rim(i + 1, 38), 1.45, 0xffd250)
    b.glow.tri(rim(i, 39), rim(i + 1, 39), rim(i, 42.5 + 6.5 * Math.sin(i * 53)), 0xff530e)
  }
  void mix
}

export const viperCanyonWorld: MapWorld = {
  palette: {
    zenith: 0x281638, horizon: 0xff6027, haze: 0x954048, light: 0xff6036,
    deep: 0x291733, shoal: 0xe5290e, accent: 0xffb335, pad: 0x51e9fd,
    dark: true, elevation: .2, azimuth: -.29,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { lava: true, reflections: false },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'embers', tint: 0xffffff, count: 620 },
  camera: {},
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, sunScatter: 0.32, wrapDiffuse: 0.40, warmShadow: 0.24, vignette: 0.16 },
  surfaceFinish: 'volcanic',
  buildScenery: buildViperCanyon,
}
