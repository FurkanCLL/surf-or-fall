import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { flock } from '../../world/env/island'
import {
  gold, pagoda, parasol, petals, tile, torii, umber, coral,
} from '../../world/env/sakuraParts'
import { ShrineAtlas } from '../../world/env/shrineAtlas'
import { waterfall } from '../../world/env/waterfall'
import type { MapWorld } from '../../world/types'

const mossColors = [0x6f9660, 0x7ea466, 0x618758, 0x89ab6c]
const cliffColors = [0x7e6478, 0x8d7180, 0x6f576c, 0x997c84]
const farTerrace = [0x756488, 0x866d8e, 0x675b80, 0x9b7a91, 0x6f7c78]
const blossomShades = [0xffa3c6, 0xffc0d4, 0xffe4ea, 0xf279ad, 0xffb3cb]
const bambooGreens = [0x4c7c52, 0x5c8f5c, 0x3f6b47]

// Soft layered sakura tree built from angled trunk, graceful boughs, and organic canopy lobes.
function softSakura(b: Landscape, p: P, k: number, detail = true) {
  const phase = b.rand(0, TAU)
  const leanX = Math.cos(phase) * k * 1.4
  const leanZ = Math.sin(phase) * k * 1.4
  const fork = add(p, leanX, k * 4.4, leanZ)
  b.pole(p, fork, k * 0.72, umber, 0.56)
  const mainColor = b.pick(blossomShades)
  const crown = add(fork, 0, k * 1.8, 0)
  b.canopy(crown, k * 3.8, k * 4.2, mainColor, detail ? 3 : 2, detail ? 10 : 8)

  const branches = detail ? 4 : 3
  for (let i = 0; i < branches; i++) {
    const a = phase + i * (TAU / branches) + b.rand(-0.3, 0.3)
    const tip = radial(fork, k * b.rand(2.8, 4.4), k * b.rand(1.0, 2.8), a)
    b.pole(fork, tip, k * 0.36, umber, 0.38)
    b.canopy(add(tip, 0, k * 0.4, 0), k * b.rand(2.1, 3.0), k * b.rand(2.0, 2.9), b.pick(blossomShades), detail ? 3 : 2, detail ? 9 : 8)
    if (detail && i === 0 && b.rand() > 0.35) {
      // Soft glowing hanging lantern strand tucked under a blossoms bough.
      const lp = add(tip, 0, -k * 1.5, 0)
      b.glow.pole(tip, lp, k * 0.10, 0xffd19e)
      b.glow.dome(add(lp, 0, -k * 0.5, 0), k * 0.42, k * 0.72, 0xffbe68, 2, 6)
    }
  }
}

// Slender weeping sakura draping cascading pastel blossom tendrils toward the water.
function weepingSakura(b: Landscape, p: P, k: number) {
  const phase = b.rand(0, TAU)
  const top = radial(p, k * 1.2, k * 6.0, phase)
  b.pole(p, top, k * 0.65, umber, 0.48)
  b.canopy(add(top, 0, k * 1.1, 0), k * 3.6, k * 3.4, b.pick(blossomShades), 2, 8)
  for (let i = 0; i < 6; i++) {
    const a = phase + i * TAU / 6
    const rim = radial(top, k * 3.2, k * 0.2, a)
    b.pole(top, rim, k * 0.18, umber, 0.35)
    b.pole(rim, add(rim, 0, -k * b.rand(2.6, 4.4), 0), k * 0.34, b.pick(blossomShades), 0.25)
  }
}

// Cluster of soft vertical bamboo stalks framing garden clearings.
function bambooGrove(b: Landscape, p: P, count = 5, h = 13) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.39
    const r = i * 0.85
    const base = radial(p, r, 0, a)
    const tip = radial(base, Math.sin(a) * 1.1, h + (i % 3) * 2.2, a)
    const col = bambooGreens[i % bambooGreens.length]
    b.pole(base, tip, 0.24, col, 0.62)
    if (i % 2 === 0) {
      b.canopy(add(tip, 0, -1.2, 0), 1.9, 1.8, 0x6ca468, 2, 6)
    }
  }
}

// Carp streamers hang from the festival poles with contrasting scale bands.
function streamers(b: Landscape, p: P) {
  b.pole(p, add(p, 0, 29, 0), .24, umber)
  b.glow.rock(add(p, 0, 29, 0), .54, .59, .56, gold)
  for (let n = 0; n < 3; n++) {
    const k = 1.38 - .2 * n
    const tint = [0x23537f, 0xeb4250, 0x2a9388][n]
    const ring = (j: number, i: number) => {
      const a = i * TAU / 10, r = (1.61 - j * .075) * k
      return add(p, k * (2 + j * 1.14), 25 - 7 * n + Math.sin(j * .47 + n) + r * Math.sin(a), r * Math.cos(a) - j * .26)
    }
    for (let i = 0; i < 10; i++) for (let j = 0; j < 11; j++) {
      const c = j === 0 || j === 3 || j === 7 ? 0xffe6be : tint
      b.quad(ring(j, i), ring(j + 1, i), ring(j + 1, i + 1), ring(j, i + 1), c, .86, 1)
    }
    for (const dir of [-1, 1]) {
      const eye = ring(2, dir === 1 ? 0 : 5)
      b.rock(eye, .61 * k, .61 * k, .37 * k, 0xfff1d3)
      b.rock(add(eye, 0, 0, dir * .31 * k), .37 * k, .37 * k, .18 * k, umber)
      const tail = ring(11, dir === 1 ? 2 : 7)
      b.tri(ring(11, 0), tail, add(tail, 4, dir * 1.43, 0), tint)
      b.pole(add(p, 0, 26 - 7 * n, 0), ring(0, dir === 1 ? 2 : 7), .063, umber)
    }
  }
}

// Soft stone garden lantern (toro) anchored on terrace ledges or beside bridges.
function stoneLantern(b: Landscape, p: P, k = 1) {
  b.bevelBox(p, 1.3 * k, 1.8 * k, 1.3 * k, 0x8f827c, 0.14 * k)
  b.glow.bevelBox(add(p, 0, 1.8 * k, 0), 1.05 * k, 1.25 * k, 1.05 * k, 0xffc668, 0.12 * k)
  b.cone(add(p, 0, 3.05 * k, 0), 1.35 * k, 1.05 * k, 0.15 * k, tile, 4)
}

// Tiered mossy garden terrace island dressed with rockery skirts, stone retaining
// buttresses, hanging foliage tufts and warm shore lanterns to break up vertical flanks.
function gardenTerrace(b: Landscape, p: P, rx: number, rz: number, h: number, detail = true): P {
  const baseH = h * 0.56
  b.terrace(add(p, 0, -2, 0), rx, rz, baseH + 2, b.pick(mossColors), b.pick(cliffColors), detail ? 12 : 10, 0.11)
  const upperY = baseH
  b.terrace(add(p, 0, upperY - 0.5, 0), rx * 0.72, rz * 0.72, h - upperY + 0.5, b.pick(mossColors), b.pick(cliffColors), detail ? 12 : 10, 0.08)
  // Dress bare vertical walls with mossy boulders, stepped ribs and draped shrubs.
  const count = detail ? 7 : 4
  for (let i = 0; i < count; i++) {
    const a = i * (TAU / count) + (p[0] * 0.09)
    const foot = add(p, Math.cos(a) * rx * 0.94, 0, Math.sin(a) * rz * 0.94)
    const s = Math.min(7.5, rx * 0.17)
    b.rock(foot, s * 1.15, Math.max(2.8, baseH * 0.62), s * 0.95, cliffColors[i % cliffColors.length])
    if (i % 2 === 0) {
      b.canopy(add(p, Math.cos(a) * rx * 0.76, upperY - 0.8, Math.sin(a) * rz * 0.76),
        s * 0.82, s * 0.56, i % 4 === 0 ? blossomShades[0] : mossColors[i % mossColors.length], 2, 7)
    } else if (detail && i === 1) {
      stoneLantern(b, add(foot, Math.cos(a) * 1.4, Math.max(1.2, baseH * 0.34), Math.sin(a) * 1.4), 0.72)
    }
  }
  return add(p, 0, h, 0)
}

// Arched vermilion footbridge built with b.arch, stone landings, railings, and glowing finials.
function vermilionArchBridge(b: Landscape, p: P, span: number, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  const height = span * 0.42
  b.arch(add(p, 0, -1, 0), span, height + 1, 1.8, 5.4, yaw, coral, 10)
  // Stone abutment terraces on both ends.
  for (const side of [-1, 1]) {
    const ab = local(side * (span * 0.5 + 4.2), -1, 0)
    b.terrace(ab, 5.4, 5.2, 3.2, 0x7a9a62, 0x7f6c78, 8, 0.06)
    stoneLantern(b, local(side * (span * 0.5 + 2.8), 2.2, 2.2), 0.78)
  }
  // Curved vermilion handrail and glowing brass/paper finials.
  for (const sz of [-2.4, 2.4]) {
    for (let i = -3; i <= 3; i++) {
      const t = i / 3
      const lx = t * (span * 0.5 + 0.8)
      const ly = height + 0.9 - t * t * (height * 0.42)
      const post = local(lx, ly, sz)
      b.pole(post, add(post, 0, 2.1, 0), 0.22, coral)
      if (i < 3) {
        const tn = (i + 1) / 3
        const nx = tn * (span * 0.5 + 0.8)
        const ny = height + 0.9 - tn * tn * (height * 0.42)
        b.pole(add(post, 0, 1.8, 0), add(local(nx, ny, sz), 0, 1.8, 0), 0.22, coral)
      }
      if (i === 0 || Math.abs(i) === 3) {
        b.glow.dome(add(post, 0, 2.1, 0), 0.36, 0.56, 0xffd078, 2, 6)
      }
    }
  }
}

// Slim wooden skiff carrying a glowing warm paper lantern canopy on the calm lake.
function lanternBoat(b: Landscape, p: P, yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const local = (lx: number, ly: number, lz: number): P =>
    add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  b.bevelBox(add(p, 0, -0.1, 0), 7.8, 0.9, 2.3, 0x5c362c, 0.35, 0.76)
  for (const sx of [-1, 1]) {
    b.cone(local(sx * 3.8, 0.1, 0), 1.05, 1.6, 0.15, 0x5c362c, 5, sx * cos * 1.4, -sx * sin * 1.4)
  }
  b.bevelBox(local(0, 0.8, 0), 3.1, 1.7, 1.8, 0xf2dfc8, 0.25)
  b.glow.dome(local(0, 2.5, 0), 0.72, 1.15, 0xffcb72, 3, 7)
  b.pole(local(2.8, 0.6, 0), local(3.3, 2.2, 0), 0.1, umber)
  b.glow.dome(local(3.3, 1.7, 0), 0.38, 0.58, 0xffa852, 2, 6)
}

// Soft garden rockery and shrub bed tucked along mossy terrace rims.
function gardenBed(b: Landscape, p: P, count = 4, r = 4.2) {
  for (let i = 0; i < count; i++) {
    const a = i * (TAU / count) + b.rand(-0.3, 0.3)
    const q = radial(p, r * b.rand(0.45, 1.0), 0, a)
    if (i % 2 === 0) b.canopy(q, b.rand(2.2, 3.4), b.rand(1.8, 2.8), b.pick(mossColors), 2, 8)
    else b.dome(add(q, 0, -0.4, 0), b.rand(1.6, 2.8), b.rand(1.2, 2.2), b.pick(cliffColors), 3, 8)
  }
}

// Timber viewing pier extending calmly over the pink lake with glowing paper lantern post.
function lakePier(b: Landscape, p: P, side: number) {
  const len = 14
  b.bevelBox(add(p, -side * len * 0.35, 1.6, 0), len, 0.65, 4.6, 0x5d392e, 0.14)
  for (let i = 0; i < 3; i++) {
    const px = p[0] - side * (2 + i * 4.5)
    for (const sz of [-1.8, 1.8]) {
      b.pole([px, -1.5, p[2] + sz], [px, 2.6, p[2] + sz], 0.28, umber)
    }
  }
  const tip: P = [p[0] - side * len * 0.72, 2.25, p[2] + 1.8]
  b.pole(tip, add(tip, 0, 3.8, 0), 0.18, umber)
  b.glow.dome(add(tip, 0, 3.8, 0), 0.48, 0.82, 0xffca72, 3, 7)
}

function buildBloom(b: Landscape) {
  const atlas = new ShrineAtlas()
  const sign = 1

  // Band 3: Recessed multi-peak sakura foothills and soft mountain slopes dressed
  // with clustered blossoms, moss mounds, and glowing hillside lanterns.
  for (let d = -80, r = 0; d < b.end + 320; d += 92, r++) {
    for (const side of [-1, 1]) {
      const rx = b.rand(64, 92)
      const rz = b.rand(58, 84)
      const h = b.rand(22, 44) + (r % 3) * 8
      const p = b.shore(side, d, 56, b.rand(128, 196))
      b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.42 + 4, b.pick(mossColors), b.pick(cliffColors), 11, 0.16)
      b.dome(add(p, b.rand(-14, 14), h * 0.32, b.rand(-10, 10)), rx * 0.72, h * 0.85, b.pick(farTerrace), 4, 10)
      for (let t = 0; t < 4; t++) {
        b.canopy(add(p, b.rand(-30, 30), h * 0.42, b.rand(-24, 24)), b.rand(8, 14), b.rand(7, 12), b.pick(blossomShades), 2, 8)
      }
      for (let k = 0; k < 2; k++) {
        const off = radial(p, rx * b.rand(0.45, 0.76), h * 0.15, b.rand(0, TAU))
        b.rock(off, b.rand(11, 19), b.rand(9, 18), b.rand(11, 18), b.pick(cliffColors))
      }
      if (r % 2 === 0) {
        const outer = b.shore(side, d + 28, 72, b.rand(255, 360))
        const oh = b.rand(46, 86)
        b.dome(add(outer, 0, -6, 0), b.rand(82, 118), oh, b.pick(farTerrace), 4, 10)
        b.dome(add(outer, -side * 16, oh * 0.38, 10), b.rand(48, 72), oh * 0.58, b.pick(blossomShades), 3, 9)
        b.canopy(add(outer, side * 12, oh * 0.42, -10), 22, 16, b.pick(mossColors), 2, 8)
      }
    }
    if (r % 5 === 4) b.section()
  }

  // Opening view composition: festival terrace, hero pagoda, blossoms, torii, and birds.
  streamers(b, b.shore(-1, 66, 22, 6))
  const heroHill = gardenTerrace(b, b.shore(sign, 122, 42, 4), 42, 36, 26, true)
  pagoda(b, heroHill, 1.24, 5)
  atlas.teahouse(b, add(heroHill, -sign * 14, -1, 12), 11, 8, 5.2, -sign * 0.45, 0, 12, 3.8)
  softSakura(b, add(heroHill, sign * 14, -0.5, 6), 1.9, true)
  weepingSakura(b, add(heroHill, -sign * 6, -0.5, -14), 1.65)
  gardenBed(b, add(heroHill, sign * 10, -0.5, 16), 5, 5.2)
  const near = gardenTerrace(b, b.shore(-sign, 28, 28, 10), 29, 27, 24, true)
  softSakura(b, near, 2.25, true)
  weepingSakura(b, add(near, sign * 8, -0.5, -5), 1.55)
  bambooGrove(b, add(near, -sign * 7, -0.5, 4), 6, 15)
  gardenBed(b, add(near, 0, -0.5, 11), 4, 4.8)
  torii(b, b.shore(-sign, 88, 28, 4), 2.1)
  lakePier(b, b.shore(sign, 96, 24, 8), sign)
  flock(b, add(heroHill, -sign * 23, 47, 9), 5)
  atlas.flush(b)
  b.section()

  // Main winding valley rhythm across Band 1 and Band 2.
  for (let d = 193, i = 0; d < b.end - 18; d += 84, i++) {
    const side = i % 2 ? sign : -sign
    const p = b.shore(side, d, 36, 4)
    const crest = gardenTerrace(b, p, b.rand(32, 40), b.rand(28, 36), b.rand(14, 42), true)
    gardenBed(b, add(crest, side * 12, -0.6, 10), 5, 6.2)

    if (i === 2 || i === 5 || i === 8 || i === 11) {
      atlas.teahouse(b, add(crest, 0, -0.6, 0), 12 + (i % 2) * 3, 9, 5.8, side * 0.42, i % 6, 12 + (i % 2), 4.0)
      atlas.teahouse(b, add(crest, -side * 12, -0.6, -10), 10, 7.5, 4.6, -side * 0.25, (i + 3) % 6, 14, 3.3)
      stoneLantern(b, add(crest, -side * 8.5, -0.6, 6.2), 0.92)
      bambooGrove(b, add(crest, side * 9, -0.6, -5), 6, 14)
      softSakura(b, add(crest, side * 13, -0.6, 4), 1.5, true)
    } else if (i === 6) {
      pagoda(b, crest, 1.0, 3)
      streamers(b, add(crest, -10, 0, 5))
      softSakura(b, add(crest, 12, -0.6, -4), 1.6, true)
    } else {
      softSakura(b, add(crest, -side * 5, -0.6, 2), b.rand(1.5, 2.0), true)
      softSakura(b, add(crest, -side * 12, -0.6, -8), b.rand(1.2, 1.6), true)
      weepingSakura(b, add(crest, side * 6, -0.6, -3), b.rand(1.25, 1.65))
    }

    // Opposite mid-distance hillside terrace hamlet with teahouses or blossoming groves.
    const q = b.shore(-side, d + 44, 42, b.rand(32, 68))
    const midCrest = gardenTerrace(b, q, b.rand(38, 46), b.rand(32, 40), b.rand(26, 56), true)
    gardenBed(b, add(midCrest, -side * 14, -0.6, 9), 4, 6.0)
    if (i % 2 === 0) {
      atlas.teahouse(b, add(midCrest, 0, -0.6, 0), 14, 10, 6.2, -side * 0.35, (i + 3) % 6, 13, 4.4)
      softSakura(b, add(midCrest, side * 12, -0.6, 5), 1.7, true)
      weepingSakura(b, add(midCrest, -side * 11, -0.6, -6), 1.45)
    } else {
      for (let t = -1; t <= 1; t++) {
        softSakura(b, add(midCrest, t * 10, -0.6, (t % 2) * 5), b.rand(1.35, 1.85), true)
      }
      bambooGrove(b, add(midCrest, -side * 12, -0.6, -5), 6, 15)
    }

    // Iconic garden crossings, viewing piers, parasols, torii, and drifting boats.
    if (i === 1 || i === 5 || i === 9) {
      vermilionArchBridge(b, b.shore(-side, d + 6, 30, 12), 18, side * 0.45)
    }
    if (i % 3 === 0) {
      lakePier(b, b.shore(side, d + 18, 24, 10), side)
    }
    if (i === 3 || i === 8) {
      for (let n = -1; n <= 1; n++) {
        const place = add(crest, 7 * n, -0.2, 6.5 + Math.cos(n * 3) * 1.5)
        parasol(b, place, 1.0, b.pick([0xed454e, 0xf5a445, 0xad3761]))
        b.bevelBox(add(place, 0, 0.1, 1.1), 5.2, 0.72, 2.0, umber, 0.08)
      }
    }
    if (i === 4 || i === 10) {
      torii(b, b.shore(-side, d + 12, 26, 10), 1.4)
    }
    if (i % 2 === 1) {
      lanternBoat(b, b.shore(-side, d + 20, 18, b.rand(4, 18)), side * 0.3 + b.rand(-0.3, 0.3))
    }

    // Floating lotus pads and delicate pink flowers along the calm shore.
    for (let n = 0; n < 18; n++) {
      const leaf = b.shore(side, d + b.rand(-30, 30), 4, b.rand(-2, 14))
      const lp = add(leaf, 0, 0.25, 0)
      b.cone(lp, 1.15, 0.08, 1.15, 0x579666, 7)
      if (n % 3 === 1) {
        for (let petal = 0; petal < 5; petal++) {
          const tip = radial(lp, 0.85, 0.72, petal * TAU / 5)
          b.tri(lp, tip, radial(lp, 0.56, 0.72, (petal + 1) * TAU / 5), petals[petal % 4])
        }
      }
    }

    // Warm floating paper lanterns drifting above the valley inlets.
    for (let j = 0; j < 6; j++) {
      const pos = add(b.shore(-side, d + j * 14, 6, b.rand(2, 16)), 0, b.rand(6, 40), 0)
      b.glow.dome(pos, 0.82, 1.85, b.pick([0xffae38, 0xffda73, 0xff7c39]), 3, 7)
      b.cone(pos, 0.9, 0.35, 0.85, umber, 6)
    }

    // Cascading hillside garden waterfalls feeding the pink lake (well outside corridor).
    if (i === 2 || i === 7) {
      const wfSide = i === 2 ? -1 : 1
      const fallPos = b.shore(wfSide, d + 28, 34, 62)
      const lip = add(fallPos, 0, 34, 0)
      b.terrace(add(fallPos, -wfSide * 18, -2, 0), 34, 30, 36, b.pick(mossColors), b.pick(cliffColors), 10, 0.08)
      waterfall(b, lip, wfSide * -Math.PI * 0.42, 16)
    }

    if (i % 3 === 2) {
      atlas.flush(b)
      b.section()
    }
  }

  // Grand finish destination: terraced amphitheater framing a 5-tier hilltop pagoda,
  // an ancient weeping sakura hero tree, twin teahouses, and flanking torii gates.
  const end = destination(b)
  for (let i = -4; i <= 4; i++) {
    const p = end(i * 58, -4, 240 + 26 * Math.sin(i * 0.9))
    const h = 62 + Math.cos(i * 0.7) * 24 + b.rand(0, 18)
    b.terrace(p, 58, 48, h, b.pick(farTerrace), b.pick(cliffColors), 10, 0.09)
    b.dome(add(p, 0, h - 4, 0), 30, 22, b.pick(farTerrace), 3, 8)
  }
  const sanctuary = gardenTerrace(b, end(0, 0, 158), 76, 62, 26, true)
  pagoda(b, add(sanctuary, -18, -0.8, -6), 1.48, 5)
  atlas.teahouse(b, add(sanctuary, 24, -0.8, 12), 16, 11, 7.0, -0.35, 1, 12, 5.0)
  atlas.teahouse(b, add(sanctuary, -34, -0.8, 20), 14, 10, 6.2, 0.35, 4, 13, 4.5)
  // Ancient hero cherry tree beside the pagoda spreading wide blossom clouds above the lake.
  const treeBase = add(sanctuary, 14, -1, -4)
  b.pole(treeBase, add(treeBase, 6, 22, 0), 4.6, umber, 0.56)
  const fork = add(treeBase, 6, 22, 0)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + 0.2
    const tip = radial(fork, b.rand(18, 28), b.rand(5, 15), a)
    b.pole(fork, tip, 2.4, umber, 0.35)
    b.canopy(tip, b.rand(9, 13), b.rand(7, 10), b.pick(blossomShades), 2, 8)
    b.glow.pole(tip, add(tip, 0, -10, 0), 0.16, 0xffc694)
  }
  for (const side of [-1, 1]) {
    const flank = gardenTerrace(b, end(side * 78, 0, 112), 34, 30, 28, true)
    softSakura(b, flank, 2.1, true)
    torii(b, end(side * 52, 0, 96), 1.55)
    lanternBoat(b, end(side * 34, 0, 74), side * 0.4)
  }
  atlas.flush(b)
}

export const bloomWorld: MapWorld = {
  palette: {
    zenith: 0x746bd0, horizon: 0xffbf94, haze: 0xffbfcc, light: 0xffceac,
    deep: 0x5b4478, shoal: 0xf3919b, accent: 0xd73d5d, pad: 0xffbd31,
    dark: false, elevation: .17, azimuth: -.28,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'petals', tint: 0xffb5cc, count: 620 },
  camera: {
    portrait: { position: [-16, 16, 35], yaw: -.17 },
  },
  graphics: { bloomStrength: 0.22, sunScatter: 0.36, wrapDiffuse: 0.46, warmShadow: 0.26 },
  surfaceFinish: 'sakura',
  buildScenery: buildBloom,
}
