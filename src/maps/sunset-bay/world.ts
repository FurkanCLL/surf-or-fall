import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { flock, foam, mound } from '../../world/env/island'
import { iron, lagoon, leaves, palm, red, white } from '../../world/env/coastalParts'
import { waterfall } from '../../world/env/waterfall'
import type { MapWorld } from '../../world/types'
import { CoastalAtlas, type At } from './coastalAtlas'

const sand = 0xffe2a6
const wetSand = 0xf0c986
const limestone = 0xdfd0b4
const warmCliff = 0xd69a6e
const terracottaCliff = 0xbe7651
const ochreRock = 0xdca572
const shadeRock = 0x8e6b58
const grassTop = 0x86b847
const meadowShade = 0x62963d
const emerald = 0x3b8953
const deepGreen = 0x2c6e4b
const ridgeMoss = 0x528f48
const timber = 0x8c5b3b
const darkWood = 0x5c3825
const copperDome = 0x45948c
const gold = 0xffc84e
const coral = 0xef5a3d
const turquoise = 0x169aa3
const cerulean = 0x2d78b5
const saffron = 0xf2a933
const bougainvillea = [0xe8487d, 0xf26444, 0xf5993b, 0xdd3e6e]
const awningPalette = [coral, turquoise, saffron, cerulean, 0xd86b7a]
const cliffPalette = [0xc98b62, 0xb87654, 0xd6a174, 0x9c7b67, 0xd9a87c]
const peakGreens = [0x3c8852, 0x4d9949, 0x6aa646, 0x2e704b, 0x55984f]

function frameAt(p: P, yaw: number): At {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (x, y, z) => add(p, x * cos + z * sin, y, -x * sin + z * cos)
}

// Local oriented box helper matching frameAt(p, yaw) so cornices, plinths,
// balconies, chimneys, market counters and parapet walls align cleanly (M2-2).
function rotBox(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  shade = 0.86,
) {
  const hx = w * 0.5, hz = d * 0.5
  const a = at(x - hx, y, z - hz), c = at(x + hx, y, z - hz)
  const e = at(x + hx, y, z + hz), f = at(x - hx, y, z + hz)
  const g = at(x - hx, y + h, z - hz), j = at(x + hx, y + h, z - hz)
  const k = at(x + hx, y + h, z + hz), l = at(x - hx, y + h, z + hz)
  b.quad(a, c, j, g, color, shade, 1.0)
  b.quad(c, e, k, j, color, shade * 1.02, 1.02)
  b.quad(e, f, l, k, color, shade * 1.04, 1.04)
  b.quad(f, a, g, l, color, shade * 0.96, 0.98)
  b.quad(g, j, k, l, color, 1.04, 1.06)
}

function trackFrameNear(b: Landscape, d: number) {
  let best = b.route[0]
  let bestDist = Infinity
  for (const f of b.route) {
    const dist = Math.abs(-f.z - d)
    if (dist < bestDist) {
      bestDist = dist
      best = f
    }
  }
  return best
}

// Organic stepped coastal island with asymmetric grounded shoulder ledges,
// clustered boulders, grouped vegetation drapes and broken surf foam (M2-3).
function sculptedIsland(
  b: Landscape,
  p: P,
  radius: number,
  height: number,
  segs = 14,
  aspect = 1.0,
  detail = true,
): P {
  const rx = radius
  const beachH = Math.min(2.6, Math.max(1.5, height * 0.11))
  const midY = height * 0.56
  const top = mound(b, p, rx, [
    [1.08 * aspect, -2.0, shadeRock, 0.48],
    [0.98 * aspect, beachH * 0.72, sand, 1.18],
    [0.87, beachH * 1.15, wetSand, 0.96],
    [0.80, beachH + 1.1, ochreRock, 0.72],
    [0.72, midY, terracottaCliff, 0.94],
    [0.64, height - 2.6, warmCliff, 0.74],
    [0.60, height - 1.5, meadowShade, 0.72],
    [0.54, height, grassTop, 1.04],
  ], segs)

  foam(b, p, rx * Math.max(1.03, aspect), detail ? 10 : 6, 0xd8fffc)

  // Asymmetric grounded rocky shoulder ledges rooted below sea level (no picket fence).
  const spurs = detail ? 3 : 2
  const phase = p[0] * 0.05 + p[2] * 0.03
  for (let s = 0; s < spurs; s++) {
    const a = phase + s * (TAU / spurs) + b.rand(-0.3, 0.3)
    const sr = rx * b.rand(0.28, 0.44)
    const sh = height * b.rand(0.32, 0.58)
    const sp = radial(p, rx * b.rand(0.56, 0.72), 0, a)
    mound(b, sp, sr, [
      [1.12, -2.0, shadeRock, 0.52],
      [0.94, sh * 0.42, terracottaCliff, 0.80],
      [0.72, sh * 0.86, warmCliff, 0.94],
      [0.56, sh, meadowShade, 1.04],
    ], 8)
  }

  // Grouped boulders at the tide line and clustered canopy pockets along the rim.
  const groups = detail ? 4 : 3
  for (let g = 0; g < groups; g++) {
    const ga = phase + g * (TAU / groups) + b.rand(-0.4, 0.4)
    const reef = radial(p, rx * b.rand(0.84, 1.02), -0.2, ga)
    const sz = Math.min(7.2, rx * b.rand(0.09, 0.16))
    b.rock(reef, sz * 1.15, sz * b.rand(0.45, 0.72), sz * 0.85, b.pick(cliffPalette))
    b.rock(radial(reef, sz * 0.9, -0.2, ga + 1.1), sz * 0.68, sz * 0.48, sz * 0.72, b.pick(cliffPalette))
    if (g % 2 === 0 || detail) {
      const lip = radial(top, rx * b.rand(0.42, 0.52), -1.0, ga + 0.25)
      b.canopy(lip, Math.min(7.2, sz * 1.1), Math.min(4.8, sz * 0.75), b.pick(leaves), 2, 8)
      if (detail) {
        b.pole(add(lip, 0, -0.5, 0), add(lip, 0, -b.rand(4.5, 9.5), 0), sz * 0.11, b.pick(leaves), 0.14)
      }
    }
  }
  return top
}

// Asymmetric multi-ridge volcanic mountain grounded cleanly at y = -2 with zero
// floating canopy discs or floating diamond boulders (M2-1 & M2-3).
function farPeak(b: Landscape, p: P, radius: number, height: number, tintTop = emerald, tintRim = deepGreen) {
  const segs = 13
  const peakA = b.rand(0, TAU)
  // Broken stepped skirt and layered ledges eliminate blank flat cliff bands.
  mound(b, p, radius, [
    [1.22, -2.5, shadeRock, 0.50],
    [1.06, Math.max(3.5, height * 0.10), 0xd8b182, 0.96],
    [0.98, height * 0.22, terracottaCliff, 0.74],
    [0.86, height * 0.34, ridgeMoss, 0.84],
    [0.74, height * 0.48, warmCliff, 0.76],
    [0.60, height * 0.66, tintRim, 0.90],
    [0.36, height * 0.86, tintTop, 1.04],
    [0.14, height, tintTop, 1.14],
  ], segs)

  // Three grounded secondary shoulder ridges/spurs rooted at y = -2.
  for (let s = 0; s < 3; s++) {
    const a = peakA + s * 2.15 + b.rand(-0.32, 0.32)
    const sr = radius * b.rand(0.46, 0.68)
    const sh = height * b.rand(0.46, 0.78)
    const sp = radial(p, radius * b.rand(0.36, 0.62), 0, a)
    mound(b, sp, sr, [
      [1.16, -2.0, shadeRock, 0.52],
      [0.94, sh * 0.28, terracottaCliff, 0.78],
      [0.76, sh * 0.50, ridgeMoss, 0.88],
      [0.52, sh * 0.78, tintRim, 0.96],
      [0.24, sh * 0.96, tintTop, 1.08],
      [0.09, sh, b.pick(peakGreens), 1.14],
    ], 10)
  }
  foam(b, p, radius * 1.16, 5, 0xd8fffc)
}

function coastalTree(b: Landscape, p: P, height: number, lean: number, blossom?: number) {
  const top = radial(p, height * 0.16, height * 0.68, lean)
  b.cone(p, Math.max(0.28, height * 0.055), height * 0.68, Math.max(0.16, height * 0.032),
    timber, 6, top[0] - p[0], top[2] - p[2], false)
  const r = height * 0.36
  const crown = blossom ?? b.pick(leaves)
  b.canopy(add(top, 0, -r * 0.25, 0), r, height * 0.48, crown, 3, 9)
}

function cypress(b: Landscape, p: P, height: number) {
  b.cone(p, height * 0.05, height * 0.22, height * 0.035, darkWood, 5)
  b.cone(add(p, 0, height * 0.16, 0), height * 0.14, height * 0.46, height * 0.12, 0x2f6d46, 8)
  b.cone(add(p, 0, height * 0.58, 0), height * 0.125, height * 0.42, 0.08, 0x3b844e, 8)
}

function shrubCluster(b: Landscape, p: P, scale: number, flowers = false) {
  b.canopy(p, scale * 1.1, scale * 0.72, b.pick([0x3c864e, 0x579e44, 0x6eaf43]), 2, 8)
  if (flowers) {
    const petal = b.pick(bougainvillea)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + p[0] * 0.2
      b.rock(radial(p, scale * 0.62, scale * 0.42, a), scale * 0.28, scale * 0.22, scale * 0.28, petal)
    }
  }
}

// Multi-story stucco villa using CoastalAtlas + oriented rotBox architectural details (M2-2).
function coastalVilla(
  b: Landscape,
  atlas: CoastalAtlas,
  p: P,
  yaw: number,
  w: number,
  d: number,
  h: number,
  style: number,
  opts?: { awning?: number; pergola?: boolean; thatch?: boolean; chimney?: boolean; lantern?: boolean },
) {
  const at = frameAt(p, yaw)
  const rise = opts?.thatch ? Math.max(2.6, Math.min(w, d) * 0.42) : Math.max(2.0, Math.min(w, d) * 0.28)
  const roofStyle = opts?.thatch ? 3 : style % 3
  atlas.villa(at, w, d, h, style, rise, roofStyle)

  // Oriented plinth collar and roof cornice aligned cleanly with villa yaw.
  rotBox(b, at, 0, -0.45, 0, w + 0.55, 1.15, d + 0.55, limestone, 0.80)
  rotBox(b, at, 0, h - 0.18, 0, w + 0.72, 0.42, d + 0.72, 0xfff2d8, 0.90)

  if (h >= 7) {
    const by = h * 0.48
    const bw = Math.min(w * 0.62, 6.2)
    rotBox(b, at, 0, by, d * 0.5 + 0.65, bw, 0.34, 1.45, limestone, 0.85)
    b.pole(at(-bw * 0.48, by + 1.15, d * 0.5 + 1.25), at(bw * 0.48, by + 1.15, d * 0.5 + 1.25), 0.08, iron)
    for (let x = -bw * 0.44; x <= bw * 0.45; x += 1.05) {
      b.pole(at(x, by + 0.3, d * 0.5 + 1.25), at(x, by + 1.15, d * 0.5 + 1.25), 0.055, iron)
    }
    rotBox(b, at, 0, by + 0.45, d * 0.5 + 1.25, bw * 0.55, 0.36, 0.38, 0xb0543b, 0.86)
    const petal = b.pick(bougainvillea)
    for (const dx of [-bw * 0.18, 0, bw * 0.18]) {
      b.rock(at(dx, by + 0.92, d * 0.5 + 1.28), 0.36, 0.28, 0.32, petal)
    }
  }

  if (opts?.awning !== undefined) {
    const aw = w * 0.82
    const stripes = Math.max(4, Math.floor(aw / 1.15))
    const sw = aw / stripes
    for (let i = 0; i < stripes; i++) {
      const x0 = -aw * 0.5 + i * sw
      const x1 = x0 + sw
      const col = i % 2 === 0 ? opts.awning : white
      b.quad(at(x0, 3.6, d * 0.5 + 0.12), at(x1, 3.6, d * 0.5 + 0.12),
        at(x1, 2.75, d * 0.5 + 2.35), at(x0, 2.75, d * 0.5 + 2.35), col, 0.92, 1.06)
      b.quad(at(x0, 2.75, d * 0.5 + 2.35), at(x1, 2.75, d * 0.5 + 2.35),
        at(x1, 2.35, d * 0.5 + 2.35), at(x0, 2.35, d * 0.5 + 2.35), col, 0.82, 0.92)
    }
  }

  if (opts?.pergola) {
    const px = w * 0.5 + 2.1
    const pw = 3.8, pd = Math.min(d * 0.72, 6.2)
    for (const sx of [-pw * 0.42, pw * 0.42]) {
      for (const sz of [-pd * 0.44, pd * 0.44]) {
        b.pole(at(px + sx, 0, sz), at(px + sx, 3.8, sz), 0.13, timber)
      }
    }
    for (let z = -pd * 0.46; z <= pd * 0.47; z += 1.05) {
      b.pole(at(px - pw * 0.48, 3.8, z), at(px + pw * 0.48, 3.8, z), 0.09, darkWood)
    }
    b.canopy(at(px, 3.85, 0), pw * 0.62, 1.35, 0x4c9347, 2, 8)
  }

  if (opts?.chimney) {
    const cx = w * 0.24, cz = -d * 0.18
    rotBox(b, at, cx, h + rise * 0.35, cz, 1.1, 2.6, 1.1, 0xf3e8d2, 0.88)
    rotBox(b, at, cx, h + rise * 0.35 + 2.55, cz, 1.4, 0.32, 1.4, 0xc95f3c, 0.92)
  }

  if (opts?.lantern) {
    b.glow.rock(at(w * 0.26, 3.0, d * 0.5 + 0.35), 0.28, 0.32, 0.28, 0xffd26a)
  }
}

function sailboat(b: Landscape, p: P, k: number, angle: number, sailColor: number, hullColor = white) {
  const at = frameAt(p, angle)
  const pt = (x: number, y: number, z: number) => at(x * k, y * k, z * k)
  for (const s of [-1, 1]) {
    b.quad(pt(s * 1.4, -0.4, -3.5), pt(s * 1.8, -0.4, 0.5), pt(s * 2.1, 1.5, 0.5), pt(s * 1.6, 1.4, -3.8), hullColor, 0.84, 1.02)
    b.quad(pt(s * 1.8, -0.4, 0.5), pt(0, -0.4, 6.2), pt(0, 1.9, 6.9), pt(s * 2.1, 1.5, 0.5), hullColor, 0.86, 1.04)
    b.quad(pt(s * 1.6, 1.4, -3.8), pt(s * 2.1, 1.5, 0.5), pt(0, 1.9, 6.9), pt(0, 1.65, -3.8), 0xbe895c, 0.92, 1.02)
    b.pole(pt(s * 1.6, 0.45, -3.6), pt(s * 1.98, 0.52, 0.5), 0.14 * k, sailColor)
    b.pole(pt(s * 1.98, 0.52, 0.5), pt(0, 0.65, 6.5), 0.14 * k, sailColor)
    b.tri(pt(s * 1.2, 0.18, -3.8), pt(s * 3.8, 0.18, -14.5), pt(s * 2.4, 0.18, -10.5), 0xd2fffb)
  }
  rotBox(b, at, 0, 1.55 * k, -0.2 * k, 2.1 * k, 0.95 * k, 3.2 * k, white, 0.92)
  b.pole(pt(0, 1.6, 5.2), pt(0, 2.35, 8.8), 0.11 * k, darkWood)
  b.pole(pt(0, 1.6, 0.2), pt(0, 17.5, 0.0), 0.17 * k, timber)
  b.pole(pt(0, 3.0, 0.2), pt(1.4, 3.2, -5.6), 0.13 * k, timber)
  const head = pt(0, 16.4, 0.1)
  const tack = pt(0, 3.0, 0.2)
  const clew = pt(1.4, 3.2, -5.6)
  const midL = pt(1.05, 9.6, -1.6)
  const belly = pt(2.25, 7.2, -2.5)
  b.tri(head, tack, midL, white, 0.96)
  b.tri(tack, belly, midL, sailColor, 1.0)
  b.tri(head, midL, belly, white, 1.06)
  b.tri(belly, clew, midL, sailColor, 0.94)
  b.tri(tack, clew, belly, white, 0.98)
  const jibHead = pt(0, 14.8, 0.35)
  const jibTack = pt(0, 2.4, 8.2)
  const jibClew = pt(1.15, 3.2, 1.6)
  const jibBelly = pt(1.55, 6.9, 3.8)
  b.tri(jibHead, jibTack, jibBelly, white, 1.04)
  b.tri(jibTack, jibClew, jibBelly, sailColor, 0.96)
  b.tri(jibHead, jibBelly, jibClew, white, 1.02)
  b.tri(pt(0, 17.5, 0), pt(0, 16.6, 0), pt(0.5, 17.0, -2.6), sailColor)
}

function boardwalkPier(b: Landscape, atlas: CoastalAtlas, start: P, end: P) {
  const dist = Math.hypot(end[0] - start[0], end[2] - start[2])
  const yaw = Math.atan2(start[0] - end[0], start[2] - end[2])
  const count = Math.max(2, Math.round(dist / 7.5))
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const q = mix(start, end, t)
    const deck = add(q, 0, 2.7, 0)
    const at = frameAt(deck, yaw)
    atlas.block(at, 6.2, 0.55, 7.8, 10, 1.0)
    for (const sx of [-2.5, 2.5]) {
      b.pole(at(sx, -3.5, 0), at(sx, 1.4, 0), 0.32, darkWood)
      if (i % 2 === 0 || i === count) {
        b.pole(at(sx, 0.55, 0), at(sx, 3.8, 0), 0.14, iron)
        b.glow.rock(at(sx, 3.95, 0), 0.34, 0.42, 0.34, 0xffd573)
      }
    }
    if (i === count) {
      for (const sx of [-2.2, 2.2]) b.cone(at(sx, 0.55, -3.0), 0.35, 1.1, 0.28, darkWood, 6)
    }
  }
}

function marketStall(b: Landscape, p: P, yaw: number, stripeColor: number) {
  const at = frameAt(p, yaw)
  for (const sx of [-2.4, 2.4]) for (const sz of [-1.4, 1.4]) {
    b.pole(at(sx, 0, sz), at(sx, 3.1, sz), 0.12, timber)
  }
  rotBox(b, at, 0, 0, 0.3, 4.6, 1.15, 1.9, 0x9e6a43, 0.88)
  for (let i = 0; i < 6; i++) {
    const x0 = -2.6 + i * (5.2 / 6)
    const x1 = x0 + (5.2 / 6)
    const col = i % 2 === 0 ? stripeColor : white
    b.quad(at(x0, 3.0, 1.85), at(x1, 3.0, 1.85), at(x1, 3.85, 0), at(x0, 3.85, 0), col)
    b.quad(at(x0, 3.85, 0), at(x1, 3.85, 0), at(x1, 2.95, -1.85), at(x0, 2.95, -1.85), col)
  }
  for (const dx of [-1.4, 0, 1.4]) {
    b.rock(at(dx, 1.38, 0.3), 0.48, 0.32, 0.48, b.pick([0xf29f33, 0xe84838, 0xf5d64c]))
  }
}

// Iconic District 1 hero lighthouse complex with oriented parapet segments (M2-2)
// and keeper's cottage set cleanly outside the tower plinth (M2-5).
function heroLighthouse(b: Landscape, atlas: CoastalAtlas, p: P, k: number) {
  b.terrace(add(p, 0, -0.8, 0), 20.5 * k, 19.5 * k, 1.8 * k, limestone, 0xaa987d, 16, 0.04)
  const court = add(p, 0, 1.0 * k, 0)
  for (let i = 0; i < 12; i++) {
    if (i === 5 || i === 6) continue
    const a = (i + 0.5) * TAU / 12
    const wp = radial(court, 17.8 * k, 0, a)
    const wat = frameAt(wp, -a + Math.PI * 0.5)
    rotBox(b, wat, 0, 0, 0, 7.2 * k, 1.45 * k, 1.25 * k, limestone, 0.85)
    if (i % 3 === 0) {
      b.pole(wat(0, 1.4 * k, 0), wat(0, 3.6 * k, 0), 0.12 * k, iron)
      b.glow.rock(wat(0, 3.85 * k, 0), 0.36 * k, 0.44 * k, 0.36 * k, 0xffd570)
    }
  }

  // Keeper's cottage offset well clear of the 7.6*k tower plinth (M2-5).
  const keeperPos = add(court, -12.0 * k, 0, 6.2 * k)
  coastalVilla(b, atlas, keeperPos, -0.58, 7.8 * k, 5.4 * k, 5.6 * k, 7, {
    awning: red,
    chimney: true,
    lantern: true,
  })

  const pos = (x: number, y: number, z: number) => add(court, x * k, y * k, z * k)
  const drum = (y: number, h: number, lo: number, hi: number, col: number) => {
    b.cone(pos(0, y, 0), lo * k, h * k, hi * k, col, 18)
  }
  drum(-0.2, 2.2, 7.6, 7.0, 0x9e8f80)
  drum(2.0, 1.6, 6.2, 5.5, white)
  for (let i = 0; i < 5; i++) {
    const r = 5.5 - i * 0.38
    drum(3.6 + 5.0 * i, 5.0, r, r - 0.38, i % 2 ? red : white)
    const win = radial(court, (r - 0.14) * k, (5.5 + 5.0 * i) * k, 2.15)
    b.box(win, 1.0 * k, 1.8 * k, 1.0 * k, iron)
    b.glow.box(radial(court, (r - 0.04) * k, (5.5 + 5.0 * i) * k, 2.15), 0.65 * k, 1.2 * k, 0.65 * k, 0xffd67d)
  }
  b.bevelBox(pos(0, 1.4, 5.4), 4.2 * k, 4.8 * k, 2.4 * k, white, 0.14 * k, 0.88)
  b.box(pos(0, 1.4, 6.65), 2.1 * k, 3.6 * k, 0.2 * k, iron)
  b.bevelBox(pos(0, 6.1, 5.5), 4.6 * k, 0.55 * k, 2.8 * k, red, 0.1 * k, 0.92)
  for (const sx of [-1, 1]) b.glow.box(pos(sx * 1.55, 4.2, 6.8), 0.42 * k, 0.72 * k, 0.3 * k, 0xffd06d)

  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12
    b.pole(radial(court, 3.65 * k, 26.8 * k, a), radial(court, 4.95 * k, 30.0 * k, a), 0.19 * k, iron)
    const r0 = radial(court, 4.85 * k, 31.3 * k, a)
    const r1 = radial(court, 4.85 * k, 31.3 * k, a + TAU / 12)
    b.pole(r0, r1, 0.11 * k, iron)
    b.pole(r0, add(r0, 0, -1.65 * k, 0), 0.09 * k, iron)
    const pane = radial(court, 3.0 * k, 31.6 * k, a)
    b.pole(pane, add(pane, 0, 4.6 * k, 0), 0.16 * k, iron)
  }
  drum(28.6, 1.4, 3.65, 5.0, white)
  drum(30.0, 0.6, 5.1, 5.1, iron)
  drum(30.6, 1.7, 3.25, 3.25, red)
  b.glow.cone(pos(0, 32.3, 0), 2.92 * k, 4.2 * k, 2.92 * k, 0xffe07d, 14)
  drum(36.5, 0.55, 3.6, 3.6, iron)
  b.dome(pos(0, 37.0, 0), 3.6 * k, 3.0 * k, red, 4, 14)
  drum(39.9, 2.8, 0.18, 0.12, iron)
  b.tri(pos(0, 42.6, 0), pos(-4.6, 42.0, 0.4), pos(0, 40.6, 0), red)
  b.rock(pos(0, 42.8, 0), 0.4 * k, 0.48 * k, 0.4 * k, gold)
}

function seaArchSpan(b: Landscape, p: P, span: number, height: number, yaw: number) {
  b.arch(p, span, height, 8.8, 17, yaw, warmCliff, 14)
  const at = frameAt(p, yaw)
  const half = span * 0.5 + 4.4
  for (const s of [-1, 1]) {
    const foot = at(s * half, -1.0, 0)
    mound(b, foot, 13.5, [
      [1.15, -1.5, shadeRock, 0.48],
      [1.0, 2.2, sand, 1.12],
      [0.86, height * 0.36, terracottaCliff, 0.85],
      [0.72, height * 0.52, warmCliff, 0.96],
    ], 10)
    foam(b, foot, 15, 5, 0xdcfefc)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + s
      b.rock(at(s * (half + Math.cos(a) * 5.6), b.rand(4, height * 0.58), Math.sin(a) * 7.8),
        b.rand(4.0, 6.8), b.rand(3.8, 7.6), b.rand(4.0, 6.6), b.pick(cliffPalette))
    }
  }
  for (let i = -3; i <= 3; i++) {
    const lx = i * (span * 0.145)
    const archY = height + 7.4 - Math.abs(i) * 1.1
    b.canopy(at(lx, archY, 0), b.rand(6.8, 9.5), b.rand(5.4, 7.8), b.pick(leaves), 3, 9)
    if (i % 2 === 0) {
      b.pole(at(lx, archY - 1.2, 8.2), at(lx, archY - b.rand(7, 13), 8.6), 0.32, 0x3b8447, 0.12)
    }
  }
  palm(b, at(span * 0.16, height + 8.6, -1), 15.5, 0.3)
  coastalTree(b, at(-span * 0.18, height + 8.4, 1), 12.5, 2.6, 0x5d9f48)
}

function sanctuaryTemple(b: Landscape, atlas: CoastalAtlas, p: P) {
  b.terrace(p, 19.5, 19.5, 2.4, limestone, 0xb9a88c, 16, 0.03)
  b.terrace(add(p, 0, 2.2, 0), 15.5, 15.5, 2.2, 0xf2e7ce, limestone, 14, 0.03)
  const deck = add(p, 0, 4.2, 0)
  const colR = 10.2
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10
    const colH = i === 3 ? 9.5 : 14.0
    const base = radial(deck, colR, 0, a)
    b.cone(base, 1.05, colH, 0.88, 0xf9f0dc, 10)
    if (colH > 11) b.bevelBox(add(base, 0, colH - 0.1, 0), 2.3, 0.85, 2.3, 0xfff5e0, 0.1, 0.92)
  }
  b.terrace(add(deck, 0, 14.1, 0), 11.8, 11.8, 1.8, 0xf7edd5, limestone, 14, 0.02)
  b.dome(add(deck, 0, 15.7, 0), 10.4, 9.2, copperDome, 5, 14)
  b.cone(add(deck, 0, 24.7, 0), 1.6, 2.0, 1.2, 0xf7eed8, 10)
  b.cone(add(deck, 0, 26.7, 0), 1.2, 2.8, 0.1, gold, 8)
  b.glow.rock(add(deck, 0, 16.0, 0), 1.6, 1.8, 1.6, 0xffd770)
  const at = frameAt(add(p, -14, 0, 12), -0.45)
  atlas.block(at, 8, 2.8, 6, 11, 1.0)
  cypress(b, add(deck, -12.5, -1.8, 6), 17)
  cypress(b, add(deck, 13.0, -1.8, -4), 19)
  coastalTree(b, add(deck, -12.5, -1.8, -6), 14.5, 2.2, 0xe84d7e)
  coastalTree(b, add(deck, 12.5, -1.8, 6), 15.0, 0.5, 0x4b9352)
}

function heroGalleon(b: Landscape, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  const hull = (i: number, side: number, y: number) =>
    at(i * 4.4, y + 0.035 * i * i, side * (10.2 - i * i * 0.075) * (0.72 + 0.042 * y))
  for (let i = -11; i < 11; i++) {
    for (const s of [-1, 1]) {
      for (const [lo, hi, col] of [
        [-2.8, 3.2, 0x99482e],
        [3.2, 7.6, 0x523026],
        [7.6, 9.0, gold],
      ]) {
        b.quad(hull(i, s, lo), hull(i + 1, s, lo), hull(i + 1, s, hi), hull(i, s, hi), col, 0.88, 1.04)
      }
      if (i % 2 === 0 && i > -9 && i < 9) {
        b.box(hull(i, s, 5.2), 1.4, 1.45, 1.1, 0x1e2836)
      }
    }
    b.quad(hull(i, -1, 9.0), hull(i, 1, 9.0), hull(i + 1, 1, 9.0), hull(i + 1, -1, 9.0), 0xd49c69)
  }
  rotBox(b, at, -42, 8.8, 0, 11.5, 8.2, 11.2, 0x623728, 0.88)
  rotBox(b, at, -42, 16.8, 0, 12.2, 1.1, 11.8, gold, 0.96)
  for (const sz of [-3.4, 0, 3.4]) {
    b.glow.box(at(-48.1, 11.8, sz), 0.4, 2.8, 1.9, 0xffd570)
    b.glow.rock(at(-47.5, 18.4, sz * 1.1), 0.65, 0.9, 0.65, 0xffdf85)
  }
  b.pole(at(42, 8.2, 0), at(66, 17.5, 0), 0.68, 0x6b3b2c, 0.45)
  b.tri(at(24, 56, 0), at(29, 14, 0), at(62, 16, 0), 0xfff0d4)
  for (const [m, h] of [[-24, 54], [2, 78], [26, 63]]) {
    const mastTop = at(m, h, 0)
    b.pole(at(m, 9, 0), mastTop, 0.88, 0x562c22, 0.38)
    for (const s of [-1, 1]) {
      b.pole(at(m + s * 13, 9.5, s * 5), mastTop, 0.16, 0x543f32)
    }
    b.tri(mastTop, add(mastTop, -15, -2.5, 2.2), add(mastTop, 0, -5.5, 0), red)
    for (let j = 0; j < 3; j++) {
      const y = 14 + (h - 19) * j / 3
      const w = 13.5 - j * 1.9
      const sail = (u: number, v: number) =>
        at(m + (u - 0.5) * w * 1.72, y + v * ((h - 19) / 3 - 1.5) + 1.3 * Math.cos(u * TAU),
          (u - 0.5) * w + 3.8 * Math.sin(v * Math.PI))
      b.pole(sail(-0.1, 1), sail(1.1, 1), 0.34, 0x73412f)
      for (let i = 0; i < 6; i++) for (let n = 0; n < 5; n++) {
        const u0 = i / 6, u1 = (i + 1) / 6, v0 = n / 5, v1 = (n + 1) / 5
        const col = j === 1 && n === 2 ? coral : 0xfff5d4
        b.quad(sail(u0, v0), sail(u1, v0), sail(u1, v1), sail(u0, v1), col, 0.88, 1.12)
      }
    }
  }
  foam(b, p, 42, 10, 0xdcfefc)
}

// Harbor citadel lookout bastion with wide masonry base matching/exceeding the drum (M2-5).
function lookoutBastion(b: Landscape, atlas: CoastalAtlas, p: P, r: number, h: number, domeCol: number) {
  b.terrace(p, r * 1.35, r * 1.35, h * 0.35, limestone, 0xaa967a, 12, 0.04)
  atlas.block(frameAt(add(p, 0, h * 0.3, 0), 0), r * 2.02, h * 0.52, r * 2.02, 11, 1.0)
  b.cone(add(p, 0, h * 0.78, 0), r * 0.86, h * 0.25, r * 0.82, 0xf6ebd4, 12)
  b.dome(add(p, 0, h * 1.0, 0), r * 0.86, r * 0.65, domeCol, 4, 12)
  b.cone(add(p, 0, h * 1.0 + r * 0.62, 0), 0.4, 2.4, 0.1, iron, 6)
  b.glow.rock(add(p, 0, h * 1.0 + r * 0.65 + 2.3, 0), 0.7, 0.9, 0.7, 0xffd770)
}

function buildSunsetBay(b: Landscape) {
  const atlas = new CoastalAtlas()
  const side = 1

  // =========================================================================
  // DISTRICT 1 (0 - 255 m): Opening Cove & Lighthouse Cape (HERO MENU VISTA)
  // =========================================================================
  const capePos = b.shore(side, 89, 41, 2)
  const capeTop = sculptedIsland(b, capePos, 43, 31, 16, 1.08, true)
  heroLighthouse(b, atlas, capeTop, 0.96)
  // Keep palms clear of the keeper's cottage facade (-12*k, 0, +6.2*k) (M2-5).
  for (let i = 0; i < 5; i++) {
    const a = -0.3 + i * 0.85
    if (Math.cos(a) < -0.45 && Math.sin(a) > 0.15) continue
    palm(b, radial(capeTop, 20.5, -0.4, a), b.rand(11, 18), a, i < 3)
  }
  for (let i = 0; i < 4; i++) {
    shrubCluster(b, radial(capeTop, 17.5, 0.1, i * 1.45 - 0.8), b.rand(2.6, 3.6), i % 2 === 0)
  }

  const leftShelf = b.shore(-side, 19, 20, 9)
  const leftCrown = sculptedIsland(b, leftShelf, 22, 36, 16, 1.0, true)
  palm(b, add(leftCrown, 4, 0, -4), 24, 0.15, true)
  palm(b, add(leftCrown, -5, 0, 3), 19, 3.4, true)
  palm(b, add(leftCrown, 1, 0, -1), 15.5, 1.5, true)
  shrubCluster(b, add(leftCrown, -2, 0.1, -5), 3.4, true)
  shrubCluster(b, add(leftCrown, 5, 0.1, 2), 2.8, true)

  const harborPos = b.shore(-side, 144, 42, 12)
  const harborTop = sculptedIsland(b, harborPos, 43, 18, 16, 1.15, true)
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.35
    const vp = radial(harborTop, i < 2 ? 7 : 18, i < 2 ? 1.4 : -0.3, a)
    coastalVilla(b, atlas, vp, -a + Math.PI * 0.5, b.rand(7.5, 10.5), b.rand(6.2, 8.2),
      b.rand(7.0, 12.2), i, {
        awning: i % 2 === 0 ? awningPalette[i % awningPalette.length] : undefined,
        pergola: i === 2,
        chimney: i % 2 === 1,
        lantern: true,
      })
  }
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.1
    palm(b, radial(harborTop, 22, -0.5, a), b.rand(12, 20), a, i < 2)
  }
  cypress(b, add(harborTop, -12, 0.2, 4), 15)
  coastalTree(b, add(harborTop, -14, 0.2, 10), 12.5, 1.2, 0xe84d7e)
  coastalTree(b, add(harborTop, 11, 0.2, -12), 13.0, 2.8)
  lagoon(b, b.shore(-1, 76, 33, 12))
  boardwalkPier(b, atlas, add(harborPos, 28, 0, 22), b.shore(-1, 132, 10, 14))

  const openRight = b.shore(side, 198, 36, 12)
  const openRightTop = sculptedIsland(b, openRight, 36, 26, 14, 1.1, false)
  for (let i = 0; i < 3; i++) {
    coastalVilla(b, atlas, radial(openRightTop, 11, 0, i * 2.1 + 0.4), -i * 2.1 + 1.1,
      8.2, 6.8, b.rand(6.8, 10.2), i + 4, { awning: awningPalette[i + 1], lantern: true })
  }
  palm(b, add(openRightTop, -6, 0, 12), 16, 1.8)
  palm(b, add(openRightTop, 9, 0, -5), 14, 3.6)

  // Sailboats shifted cleanly into open turquoise water clear of boardwalkPier (M2-5).
  sailboat(b, [14, 0, -128], 1.18, 0.36, coral)
  sailboat(b, [16, 0, -148], 0.92, -0.32, cerulean)
  sailboat(b, [-28, 0, -190], 1.05, 0.62, saffron)

  farPeak(b, b.shore(side, 85, 62, 74), 70, 74, emerald, deepGreen)
  farPeak(b, b.shore(side, 175, 64, 84), 76, 88, 0x3f9154, deepGreen)
  farPeak(b, b.shore(-side, 92, 60, 80), 70, 68, 0x459457, 0x2f704c)
  farPeak(b, b.shore(-side, 210, 66, 88), 80, 86, emerald, deepGreen)

  flock(b, add(capePos, -side * 36, 62, -40), 7)
  flock(b, add(harborPos, 8, 42, -22), 5)
  atlas.flush(b, 'Opening coastal villas')
  b.section()

  // =========================================================================
  // DISTRICT 2 (255 - 560 m): Lagoon Village & Waterfall Cliffs
  // Placed on the OPEN side of banked turns (M2-4):
  //   - Waterfall #1 (d = 330 m): RIGHT (+1) (negative bank -> left high)
  //   - Waterfall #2 (d = 505 m): LEFT (-1) (positive bank -> right high)
  // =========================================================================
  const wf1Frame = trackFrameNear(b, 330)
  const wf1Lip = add(b.shore(1, 330, 18, 44), 0, 48, 0)
  const wf1Heading = Math.atan2(wf1Frame.x - wf1Lip[0], wf1Frame.z - wf1Lip[2])
  const wf1Back: P = [
    wf1Lip[0] - Math.sin(wf1Heading) * 32,
    0,
    wf1Lip[2] - Math.cos(wf1Heading) * 32,
  ]
  const wf1Top = sculptedIsland(b, wf1Back, 46, 56, 14, 1.15, true)
  mound(b, add(wf1Back, -Math.sin(wf1Heading) * 14, 50, -Math.cos(wf1Heading) * 14), 34, [
    [1.0, 0, ridgeMoss, 0.72],
    [0.74, 14, deepGreen, 0.90],
    [0.42, 26, emerald, 1.04],
    [0.18, 31, 0x5aa34c, 1.12],
  ], 10)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4
    b.canopy(radial(wf1Top, 22, -2, a), b.rand(8, 12), b.rand(6, 9), b.pick(leaves), 2, 8)
  }
  waterfall(b, wf1Lip, wf1Heading, 18)

  // Lagoon fishing village opposite Waterfall #1 (left bank).
  const vil2Pos = b.shore(-1, 295, 38, 10)
  const vil2Top = sculptedIsland(b, vil2Pos, 39, 19, 16, 1.15, true)
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.2
    coastalVilla(b, atlas, radial(vil2Top, i === 0 ? 5 : 17, i === 0 ? 1.5 : -0.2, a),
      -a + Math.PI * 0.5, b.rand(7.5, 10.2), b.rand(6.2, 8.2), b.rand(6.8, 11.8), i + 2, {
        awning: i % 2 === 0 ? awningPalette[(i + 2) % awningPalette.length] : undefined,
        pergola: i === 3,
        thatch: i === 4,
        chimney: i === 1,
        lantern: true,
      })
  }
  for (let i = 0; i < 4; i++) palm(b, radial(vil2Top, 21, -0.4, i * 1.57 + 0.6), b.rand(12, 19), i * 1.57)
  cypress(b, add(vil2Top, 8, 0.2, 12), 14)
  marketStall(b, add(vil2Top, 14, 0.1, 14), 0.6, coral)
  marketStall(b, add(vil2Top, 19, 0.1, 8), 0.5, turquoise)
  boardwalkPier(b, atlas, add(vil2Pos, 24, 0, -14), b.shore(-1, 336, 10, 12))

  // Sea Arch #1 nudged clear of gateIslet to frame the 398 m jump cleanly (M2-4).
  const gateIslet = b.shore(-1, 405, 28, 12)
  sculptedIsland(b, gateIslet, 28, 22, 14, 1.0, false)
  seaArchSpan(b, b.shore(-1, 444, 24, 52), 26, 36, 0.55)
  const rightJumpBank = b.shore(1, 412, 42, 16)
  const rightJumpTop = sculptedIsland(b, rightJumpBank, 42, 30, 14, 1.15, true)
  for (let i = 0; i < 4; i++) {
    coastalVilla(b, atlas, radial(rightJumpTop, 14, 0, i * 1.55 + 0.4), -i * 1.55 + 1.1,
      8.5, 6.6, b.rand(7.0, 11.0), i + 6, { awning: awningPalette[i], lantern: true })
  }
  for (let i = 0; i < 4; i++) coastalTree(b, radial(rightJumpTop, 20, -0.3, i * 1.55 + 1.1), b.rand(11, 16), i * 1.5, i === 1 ? 0xe84d7e : undefined)

  // Waterfall #2 on LEFT (-1) open side of the positive-banked turn (M2-4).
  const wf2Frame = trackFrameNear(b, 505)
  const wf2Lip = add(b.shore(-1, 505, 18, 44), 0, 42, 0)
  const wf2Heading = Math.atan2(wf2Frame.x - wf2Lip[0], wf2Frame.z - wf2Lip[2])
  const wf2Back: P = [
    wf2Lip[0] - Math.sin(wf2Heading) * 32,
    0,
    wf2Lip[2] - Math.cos(wf2Heading) * 32,
  ]
  const wf2Top = sculptedIsland(b, wf2Back, 45, 50, 14, 1.1, true)
  mound(b, add(wf2Back, -Math.sin(wf2Heading) * 14, 45, -Math.cos(wf2Heading) * 14), 32, [
    [1.0, 0, ridgeMoss, 0.72],
    [0.72, 13, deepGreen, 0.90],
    [0.40, 24, emerald, 1.04],
    [0.16, 28, 0x5aa34c, 1.12],
  ], 10)
  for (let i = 0; i < 6; i++) {
    b.canopy(radial(wf2Top, 21, -2, i * 1.05), b.rand(8, 12), b.rand(6, 9), b.pick(leaves), 2, 8)
  }
  waterfall(b, wf2Lip, wf2Heading, 16)

  // Right lagoon market island opposite Waterfall #2.
  const rightMid = b.shore(1, 500, 36, 10)
  const rightMidTop = sculptedIsland(b, rightMid, 36, 20, 14, 1.05, true)
  for (let i = 0; i < 4; i++) {
    coastalVilla(b, atlas, radial(rightMidTop, 12, 0, i * 1.6), -i * 1.6 + 1.2,
      8.0, 6.5, b.rand(6.5, 10.5), i + 1, { thatch: i === 2, awning: i === 0 ? saffron : undefined })
  }
  marketStall(b, add(rightMidTop, -13, 0.1, -6), -1.4, cerulean)
  sailboat(b, b.shore(-1, 376, 12, 8), 1.05, 0.45, saffron)
  sailboat(b, b.shore(1, 456, 12, 8), 1.15, -0.5, turquoise)
  sailboat(b, b.shore(1, 274, 12, 6), 0.95, -0.25, coral)

  for (const d of [285, 375, 465, 550]) {
    farPeak(b, b.shore(-1, d, 68, b.rand(80, 130)), b.rand(66, 84), b.rand(72, 108), emerald, deepGreen)
    farPeak(b, b.shore(1, d + 20, 68, b.rand(80, 130)), b.rand(66, 84), b.rand(70, 112), 0x429356, deepGreen)
  }
  flock(b, add(wf1Back, -45, 78, -10), 6)
  atlas.flush(b, 'Lagoon village villas')
  b.section()

  // =========================================================================
  // DISTRICT 3 (560 - 880 m): Emerald Arch & Sanctuary Cove
  // Sea Arch #2 moved to LEFT (-1) open side of positive bank at ~615 m (M2-4).
  // =========================================================================
  const archPos = b.shore(-1, 615, 28, 30)
  seaArchSpan(b, archPos, 30, 42, 0.45)

  const cove1 = b.shore(1, 610, 38, 12)
  const cove1Top = sculptedIsland(b, cove1, 38, 25, 14, 1.1, true)
  for (let i = 0; i < 4; i++) {
    coastalVilla(b, atlas, radial(cove1Top, 13, 0, i * 1.55 + 0.3), -i * 1.55 + 0.8,
      7.8, 6.4, b.rand(6.8, 11.2), i + 5, { awning: awningPalette[i], chimney: i % 2 === 0 })
  }
  for (let i = 0; i < 4; i++) palm(b, radial(cove1Top, 18, -0.4, i * 1.55 + 1.0), b.rand(11, 18), i * 1.5)
  lagoon(b, b.shore(-1, 705, 32, 16))

  const templePos = b.shore(1, 760, 40, 12)
  const templeTop = sculptedIsland(b, templePos, 41, 34, 16, 1.08, true)
  sanctuaryTemple(b, atlas, templeTop)
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.3
    palm(b, radial(templeTop, 19.5, -0.6, a), b.rand(12, 19), a, i < 2)
  }

  const sancVillage = b.shore(1, 845, 38, 12)
  const sancVTop = sculptedIsland(b, sancVillage, 38, 21, 14, 1.12, true)
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5
    coastalVilla(b, atlas, radial(sancVTop, 14, 0, a), -a + Math.PI * 0.5,
      8.0, 6.5, b.rand(6.5, 10.6), i + 3, {
        awning: i % 2 ? coral : cerulean,
        pergola: i === 2,
        lantern: true,
      })
  }
  cypress(b, add(sancVTop, -10, 0.2, -9), 15)
  coastalTree(b, add(sancVTop, 0, 0.2, 0), 15.0, 0.8, 0xf26444)

  const reefA = b.shore(-1, 790, 32, 14)
  const reefATop = sculptedIsland(b, reefA, 32, 24, 14, 1.0, false)
  for (let i = 0; i < 4; i++) coastalTree(b, radial(reefATop, 12, -0.2, i * 1.55), b.rand(10, 15), i * 1.5, i === 2 ? 0xe8487d : undefined)
  palm(b, add(reefATop, 4, 0, -5), 17, 0.8)

  const reefB = b.shore(-1, 858, 24, 14)
  const reefBTop = sculptedIsland(b, reefB, 24, 17, 12, 1.1, false)
  shrubCluster(b, add(reefBTop, 0, 0.2, 0), 5.5, true)
  palm(b, add(reefBTop, -4, 0, 2), 14, 2.4)

  sailboat(b, b.shore(-1, 668, 12, 10), 1.15, 0.52, coral)
  sailboat(b, b.shore(1, 692, 12, 10), 1.05, -0.4, saffron)
  sailboat(b, b.shore(-1, 756, 12, 12), 1.25, 0.25, cerulean)
  sailboat(b, b.shore(-1, 824, 12, 12), 0.96, -0.62, turquoise)

  for (const d of [605, 695, 785, 870]) {
    farPeak(b, b.shore(-1, d, 72, b.rand(80, 134)), b.rand(68, 86), b.rand(78, 118), emerald, deepGreen)
    farPeak(b, b.shore(1, d + 15, 72, b.rand(80, 134)), b.rand(68, 86), b.rand(76, 122), 0x3b8e53, 0x2a6948)
  }
  flock(b, add(templeTop, -32, 46, -24), 6)
  atlas.flush(b, 'Sanctuary cove architecture')
  b.section()

  // =========================================================================
  // DISTRICT 4 (880 - 1,120+ m + Finish Runout): Harbor Citadel & Tall Ship
  // =========================================================================
  for (const s of [-1, 1]) {
    const flankA = b.shore(s, 938, 44, 12)
    const flankATop = sculptedIsland(b, flankA, 46, 28, 16, 1.12, true)
    // Bastion shifted slightly back, villas pushed out to >= r + 6 m clear (M2-5).
    lookoutBastion(b, atlas, add(flankATop, -s * 2, 0, -4), 8.2, 15, s < 0 ? copperDome : 0xc95e3a)
    for (let i = 0; i < 3; i++) {
      const va = -0.35 + i * 0.9 + (s > 0 ? 0.2 : Math.PI - 0.5)
      coastalVilla(b, atlas, radial(flankATop, 20.5, -0.3, va), -va + Math.PI * 0.5,
        7.6, 6.0, b.rand(6.8, 10.5), i + (s > 0 ? 1 : 6), { awning: awningPalette[i + 1], lantern: true })
    }
    for (let i = 0; i < 3; i++) palm(b, radial(flankATop, 23, -0.4, i * 2.1 + 0.3), b.rand(12, 18), i * 2.0)

    const flankB = b.shore(s, 1030, 38, 14)
    const flankBTop = sculptedIsland(b, flankB, 39, 22, 16, 1.15, true)
    for (let i = 0; i < 4; i++) {
      coastalVilla(b, atlas, radial(flankBTop, 13, 0, i * 1.55 + 0.5), -i * 1.55 + 1.0,
        8.2, 6.6, b.rand(6.8, 11.4), i + (s > 0 ? 4 : 0), {
          awning: i % 2 === 0 ? coral : turquoise,
          chimney: i === 1,
          lantern: true,
        })
    }
    boardwalkPier(b, atlas, add(flankB, -s * 22, 0, 12), b.shore(s, 1004, 10, 12))
  }
  sailboat(b, b.shore(-1, 982, 12, 12), 1.08, 0.35, saffron)
  sailboat(b, b.shore(1, 995, 12, 12), 1.02, -0.42, coral)

  farPeak(b, b.shore(-1, 965, 70, 92), 74, 94, emerald, deepGreen)
  farPeak(b, b.shore(1, 975, 70, 92), 74, 98, 0x3e9055, deepGreen)
  farPeak(b, b.shore(-1, 1075, 70, 96), 72, 86, 0x439355, deepGreen)
  farPeak(b, b.shore(1, 1085, 70, 96), 72, 90, emerald, deepGreen)

  // Finish Runout: unobstructed sightline straight to Hero Tall Ship inside
  // asymmetric multi-ridge volcanic crescent reef bay (M2-3 & M2-5).
  const place = destination(b)
  heroGalleon(b, place(0, 0, 128), 0.12)

  for (const s of [-1, 1]) {
    const entry = place(s * 68, 0, 106)
    const entryTop = sculptedIsland(b, entry, 32, 26, 14, 1.0, true)
    lookoutBastion(b, atlas, entryTop, 7.6, 16, s < 0 ? 0xc95e3a : copperDome)
    palm(b, radial(entryTop, 13, 0, s > 0 ? 2.4 : 0.6), 16, s > 0 ? 2.5 : 0.5, true)
    shrubCluster(b, radial(entryTop, 12, 0.2, s > 0 ? 1.2 : 2.1), 4.2, true)
  }

  // Asymmetric multi-ridge volcanic bay peaks well behind the waterfront villas.
  for (let j = 0; j < 11; j++) {
    const a = TAU * j / 20
    const base = place(164 * Math.cos(a), 0, 122 + 148 * Math.sin(a))
    const h = b.rand(54, 108)
    farPeak(b, base, b.rand(46, 58), h, j % 2 ? emerald : 0x4b994c, deepGreen)
  }
  // Distinct lower waterfront terraces in front of the peak ring so villas sit completely exposed (M2-5).
  for (const j of [2, 4, 6, 8]) {
    const a = TAU * j / 20
    const ledgePos = place(108 * Math.cos(a), 0, 118 + 94 * Math.sin(a))
    const ledgeTop = sculptedIsland(b, ledgePos, 20, b.rand(11, 16), 12, 1.0, false)
    coastalVilla(b, atlas, ledgeTop, -a + Math.PI * 0.5, 8.8, 6.8, 8.6, j, {
      awning: awningPalette[j % awningPalette.length],
      lantern: true,
    })
    palm(b, radial(ledgeTop, 8.5, -0.3, a + 1.4), b.rand(11, 16), a)
  }
  flock(b, place(-18, 62, 112), 7)
  flock(b, place(26, 54, 148), 5)

  atlas.flush(b, 'Harbor citadel facades')
  b.section()
}

export const sunsetBayWorld: MapWorld = {
  palette: {
    zenith: 0x1571cc, horizon: 0xffb875, haze: 0xb5d0e0, light: 0xffd697,
    deep: 0x026d9b, shoal: 0x24e6d0, accent: 0xff5925, pad: 0x00c5e0,
    dark: false, elevation: .149, azimuth: .07,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-16, 22, 32], yaw: -.53 },
  },
  graphics: { bloomStrength: 0.18, sunScatter: 0.36, wrapDiffuse: 0.44, warmShadow: 0.26 },
  surfaceFinish: 'coast',
  buildScenery: buildSunsetBay,
}
