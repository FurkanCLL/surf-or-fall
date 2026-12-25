import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
  ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { destination } from '../../world/env/headlands'
import { flock, foam } from '../../world/env/island'
import { iron, red, white } from '../../world/env/coastalParts'
import type { MapWorld } from '../../world/types'
import { CoastalAtlas, type At } from './coastalAtlas'

// Vivid sunlit Amalfi / Positano / Santorini palette: lush Mediterranean olive-emerald
// and cypress foliage contrasting cleanly against warm travertine limestone ledges,
// whitewashed & ochre cliffside towns, cobalt domes, terracotta roofs and turquoise coves.
const sandbar = 0x30c9c6
const sandLight = 0xf6db9c
const sandWarm = 0xe0bc78
const chalkWhite = 0xeee4cf
const limestone = 0xdfd0b2
const travertine = 0xcfae82
const warmOchre = 0xbd8d5c
const creviceStone = 0x856046
const plazaStone = 0xe6d8bc
const marbleWhite = 0xfcf8ef
const garrisonStone = 0xd2ae7d
const garrigueLight = 0x6ea342
const oliveGreen = 0x437b3a
const oliveDeep = 0x2d5f33
const oliveLight = 0x649646
const cypressDark = 0x214c30
const cypressMid = 0x31683f
const pineGreen = 0x346e39
const pineBright = 0x4b8a44
const timber = 0x8c5b3b
const darkWood = 0x5c3825
const cobaltDome = 0x1a5eb5
const aegeanDome = 0x1e80a8
const copperDome = 0x2d8d8c
const terracotta = 0xc95230
const gold = 0xffc84e
const coral = 0xef5638
const turquoise = 0x149aa4
const cerulean = 0x2072b8
const saffron = 0xf2a52e
const bougainvillea = [0xe83d78, 0xf25d3e, 0xf59636, 0xd63468]
const awningPalette = [coral, cerulean, saffron, turquoise, 0xd45268]
const limestoneBoulders = [limestone, travertine, warmOchre, 0xc9ab84, chalkWhite]

function frameAt(p: P, yaw: number): At {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (x, y, z) => add(p, x * cos + z * sin, y, -x * sin + z * cos)
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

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

// ============================================================================
// SMOOTH PER-VERTEX SCULPTED LIMESTONE TERRAIN BUILDER (SHARES COAST SHADER)
// ============================================================================
class CoastalTerrain {
  private xyz: number[] = []
  private rgb: number[] = []

  tri(a: P, ca: [number, number, number], b: P, cb: [number, number, number], c: P, cc: [number, number, number]) {
    this.xyz.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    this.rgb.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2])
  }

  quad(
    a: P, ca: [number, number, number],
    b: P, cb: [number, number, number],
    c: P, cc: [number, number, number],
    d: P, cd: [number, number, number],
  ) {
    this.tri(a, ca, b, cb, c, cc)
    this.tri(a, ca, c, cc, d, cd)
  }

  // Reuse Landscape's coast-finished Lambert material (created by b.section())
  // so every sculpted headland inherits geological rock strata & leafy micro-grain.
  flush(b: Landscape, name = 'Coastal limestone terrain') {
    if (!this.xyz.length) return
    const shared = b.group.children.find(
      (c): c is Mesh => c instanceof Mesh && c.material instanceof MeshLambertMaterial && !c.material.map,
    )?.material
    const mat = shared ?? new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, mat)
    mesh.name = name
    b.group.add(mesh)
    this.xyz = []
    this.rgb = []
  }
}

const colA = new Color()
const colB = new Color()
const colC = new Color()

function vertexRockColor(
  y: number,
  slope: number,
  padMask: number,
  noiseVal: number,
  lush = false,
): [number, number, number] {
  // 1. Warm honey-travertine & golden-ochre stratified limestone ledges.
  const strataWave = Math.sin(y * 0.44 + noiseVal * 0.35) * 0.5 + 0.5
  const microWave = Math.cos(y * 0.92 - noiseVal * 0.25) * 0.5 + 0.5
  colA.setHex(warmOchre).lerp(colB.setHex(travertine), 0.30 + strataWave * 0.44)
  colA.lerp(colB.setHex(limestone), microWave * 0.32)
  const groove = smoothstep(0.0, 0.24, Math.abs(Math.sin(y * 0.48)))
  colA.lerp(colB.setHex(creviceStone), (1 - groove) * 0.32)

  // 2. Rich Mediterranean olive-emerald & cypress-green hillside slopes.
  const vegTone = smoothstep(-0.7, 0.7, noiseVal)
  colB.setHex(oliveDeep).lerp(colC.setHex(oliveGreen), 0.30 + vegTone * 0.48)
  colB.lerp(colC.setHex(garrigueLight), smoothstep(10, 56, y) * 0.44 + vegTone * 0.22)
  const cliffFace = smoothstep(lush ? 0.95 : 0.72, lush ? 1.55 : 1.32, slope)
  const vegMask = (1 - cliffFace * 0.86) * smoothstep(2.6, 8.5, y)
  colA.lerp(colB, vegMask * 0.95)

  // 3. Dressed sunlit travertine plaza tone on architectural terrace pads.
  if (padMask > 0.01) {
    colA.lerp(colB.setHex(plazaStone), padMask * 0.84)
  }

  // 4. Golden-cream sandy beach apron and luminous turquoise sandbar at waterline.
  const beachMask = (1 - smoothstep(0.5, 2.8, y)) * (1 - smoothstep(0.34, 0.78, slope))
  if (beachMask > 0.01) {
    colB.setHex(sandWarm).lerp(colC.setHex(sandLight), smoothstep(0.2, 2.0, y))
    colA.lerp(colB, beachMask)
  }
  const wetMask = 1 - smoothstep(-1.4, 0.45, y)
  if (wetMask > 0.01) {
    colA.lerp(colB.setHex(sandbar), wetMask * 0.86)
  }

  const lift = 0.88 + smoothstep(0, 70, y) * 0.13
  colA.multiplyScalar(lift)
  return [colA.r, colA.g, colA.b]
}

type HeadlandLobe = {
  lx: number
  lz: number
  rx: number
  rz: number
  h: number
  steep?: number
}

type HeadlandPad = {
  lx: number
  lz: number
  r: number
  blend: number
  y: number
}

type HeadlandSpec = {
  center: P
  rx: number
  rz: number
  yaw?: number
  seed: number
  lobes: HeadlandLobe[]
  pads?: HeadlandPad[]
  cove?: { angle: number; width: number; depth: number }
  strata?: number
  rings?: number
  sectors?: number
  boulders?: boolean
  lush?: boolean
}

// Sculpted asymmetric stratified limestone headland with crescent sand coves,
// turquoise sandbars, lush olive-emerald slopes and flush architectural pads.
function sculptedHeadland(b: Landscape, terrain: CoastalTerrain, spec: HeadlandSpec) {
  const { center, rx, rz, seed, lobes, cove } = spec
  const yaw = spec.yaw ?? 0
  const pads = spec.pads ?? []
  const strata = spec.strata ?? 0.65
  const rings = spec.rings ?? 14
  const sectors = spec.sectors ?? 30
  const at = frameAt(center, yaw)

  const coastScale = (a: number) => {
    let s = 1.0
      + 0.13 * Math.sin(a * 2 + seed * 1.7)
      + 0.08 * Math.cos(a * 3 - seed * 2.3)
      + 0.04 * Math.sin(a * 5 + seed * 0.9)
    if (cove) {
      let diff = a - cove.angle
      while (diff > Math.PI) diff -= TAU
      while (diff < -Math.PI) diff += TAU
      s -= cove.depth * Math.exp(-((diff / cove.width) ** 2))
    }
    return Math.max(0.45, s)
  }

  const evalRaw = (lx: number, lz: number, rFrac: number) => {
    const edgeDrop = 1 - smoothstep(0.70, 1.0, rFrac)
    let h = -2.6 + smoothstep(0.0, 0.24, 1 - rFrac) * 4.2

    for (const lobe of lobes) {
      const dx = (lx - lobe.lx) / lobe.rx
      const dz = (lz - lobe.lz) / lobe.rz
      const d2 = dx * dx + dz * dz
      const pwr = lobe.steep ?? 1.35
      const contrib = lobe.h * Math.exp(-Math.pow(d2, pwr))
      h = Math.max(h, -2.4 + (contrib + 2.4) * smoothstep(0.0, 0.34, 1 - rFrac))
    }

    const rockNoise = Math.sin(lx * 0.075 + seed) * Math.cos(lz * 0.075 - seed * 1.4)
      + 0.45 * Math.sin((lx + lz) * 0.13 + seed * 2.1)
    if (h > 2.4) {
      h += rockNoise * 0.95 * edgeDrop
      h += Math.sin(h * 0.48 + rockNoise * 0.4) * strata * edgeDrop
    }

    let padMask = 0
    for (const pad of pads) {
      const dist = Math.hypot(lx - pad.lx, lz - pad.lz)
      if (dist >= pad.r + pad.blend) continue
      const w = 1 - smoothstep(pad.r, pad.r + pad.blend, dist)
      h = h + (pad.y - h) * w
      padMask = Math.max(padMask, 1 - smoothstep(pad.r * 0.78, pad.r + 2.5, dist))
    }

    if (rFrac > 0.96) h = Math.min(h, -2.2)
    return { y: h, padMask, rockNoise }
  }

  type Node = { p: P; y: number; padMask: number; rockNoise: number; col: [number, number, number] }
  const grid: Node[][] = []
  const cSample = evalRaw(0, 0, 0)
  const cNode: Node = {
    p: at(0, cSample.y, 0),
    ...cSample,
    col: vertexRockColor(cSample.y, 0.12, cSample.padMask, cSample.rockNoise, spec.lush),
  }

  for (let r = 1; r <= rings; r++) {
    const t = r / rings
    const rFrac = Math.pow(t, 0.90)
    const row: Node[] = []
    for (let s = 0; s < sectors; s++) {
      const a = (s / sectors) * TAU
      const sc = coastScale(a)
      const lx = Math.cos(a) * rx * sc * rFrac
      const lz = Math.sin(a) * rz * sc * rFrac
      const sample = evalRaw(lx, lz, rFrac)
      row.push({ p: at(lx, sample.y, lz), ...sample, col: [1, 1, 1] })
    }
    grid.push(row)
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sectors; s++) {
      const cur = grid[r][s]
      const inner = r > 0 ? grid[r - 1][s] : cNode
      const outer = r < rings - 1 ? grid[r + 1][s] : cur
      const dist = Math.hypot(outer.p[0] - inner.p[0], outer.p[2] - inner.p[2]) + 0.1
      const slope = Math.abs(inner.y - outer.y) / dist
      cur.col = vertexRockColor(cur.y, slope, cur.padMask, cur.rockNoise, spec.lush)
    }
  }

  for (let s = 0; s < sectors; s++) {
    const a = grid[0][s]
    const c = grid[0][(s + 1) % sectors]
    terrain.tri(cNode.p, cNode.col, c.p, c.col, a.p, a.col)
  }

  for (let r = 0; r < rings - 1; r++) {
    const inner = grid[r]
    const outer = grid[r + 1]
    for (let s = 0; s < sectors; s++) {
      const sNext = (s + 1) % sectors
      const v0 = inner[s], v1 = inner[sNext], v2 = outer[sNext], v3 = outer[s]
      terrain.quad(v3.p, v3.col, v2.p, v2.col, v1.p, v1.col, v0.p, v0.col)
    }
  }

  if (spec.boulders !== false) {
    const clusters = 5
    for (let i = 0; i < clusters; i++) {
      const a = seed * 1.1 + i * (TAU / clusters) + b.rand(-0.32, 0.32)
      if (cove) {
        let diff = a - cove.angle
        while (diff > Math.PI) diff -= TAU
        while (diff < -Math.PI) diff += TAU
        if (Math.abs(diff) < cove.width * 0.9) continue
      }
      const sc = coastScale(a)
      const bp = at(Math.cos(a) * rx * sc * 0.86, -0.35, Math.sin(a) * rz * sc * 0.86)
      const sz = Math.min(5.6, Math.min(rx, rz) * b.rand(0.075, 0.125))
      b.rock(bp, sz * 1.25, sz * b.rand(0.45, 0.78), sz * 0.92, b.pick(limestoneBoulders))
      b.rock(radial(bp, sz * 0.82, -0.2, a + 1.0), sz * 0.68, sz * 0.42, sz * 0.74, b.pick(limestoneBoulders))
    }
  }

  const cosY = Math.cos(yaw), sinY = Math.sin(yaw)
  const heightAt = (lx: number, lz: number): number => {
    const a = Math.atan2(lz, lx)
    const sc = coastScale(a)
    const rFrac = Math.min(1, Math.hypot(lx / (rx * sc), lz / (rz * sc)))
    return evalRaw(lx, lz, rFrac).y
  }
  const heightWorld = (wx: number, wz: number): number => {
    const dx = wx - center[0], dz = wz - center[2]
    // Inverse of frameAt: wx = cx + lx*cosY + lz*sinY, wz = cz - lx*sinY + lz*cosY
    const lx = dx * cosY - dz * sinY
    const lz = dx * sinY + dz * cosY
    return heightAt(lx, lz)
  }
  const footprintMinY = (p: P, objYaw: number, w: number, d: number): number => {
    const loc = frameAt(p, objYaw)
    const hx = w * 0.5 + 0.7, hz = d * 0.5 + 0.7
    let minY = heightWorld(p[0], p[2])
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 0, 1]) {
        if (sx === 0 && sz === 0) continue
        const q = loc(sx * hx, 0, sz * hz)
        const h = heightWorld(q[0], q[2])
        if (h < minY) minY = h
      }
    }
    return minY
  }

  return {
    at,
    heightAt,
    heightWorld,
    footprintMinY,
    padWorld(index: number): P {
      const pad = pads[index]
      return at(pad.lx, pad.y, pad.lz)
    },
  }
}

type HeadlandHandle = ReturnType<typeof sculptedHeadland>

// Compute a stone retaining foundation height guaranteed to bury every corner
// of a cliffside villa's footprint solidly into the underlying headland slope.
function groundedRetainingH(
  headland: HeadlandHandle,
  p: P,
  yaw: number,
  w: number,
  d: number,
  minH = 3.0,
) {
  const lowest = headland.footprintMinY(p, yaw, w, d)
  return Math.min(p[1] + 2.5, Math.max(minH, p[1] - lowest + 4.5))
}

// ============================================================================
// MEDITERRANEAN VEGETATION (CYPRESSES, OLIVE GROVES, UMBRELLA STONE PINES)
// ============================================================================
function cypress(b: Landscape, p: P, height: number) {
  b.cone(p, height * 0.045, height * 0.18, height * 0.032, darkWood, 5)
  b.cone(add(p, 0, height * 0.13, 0), height * 0.118, height * 0.44, height * 0.10, cypressDark, 7)
  b.cone(add(p, 0, height * 0.52, 0), height * 0.105, height * 0.48, 0.06, cypressMid, 7)
}

function oliveTree(b: Landscape, p: P, height: number, lean: number) {
  const top = radial(p, height * 0.14, height * 0.50, lean)
  b.cone(p, Math.max(0.32, height * 0.072), height * 0.52, Math.max(0.18, height * 0.042),
    0x786048, 6, top[0] - p[0], top[2] - p[2], false)
  const r = height * 0.46
  b.canopy(add(top, 0, -r * 0.12, 0), r, height * 0.40, oliveLight, 2, 9)
  b.canopy(radial(top, r * 0.46, height * 0.05, lean + 1.4), r * 0.68, height * 0.30, oliveGreen, 2, 8)
}

function coastalPine(b: Landscape, p: P, height: number, lean: number) {
  const mid = radial(p, height * 0.08, height * 0.42, lean)
  const top = radial(mid, height * 0.08, height * 0.32, lean + 0.2)
  b.pole(p, mid, Math.max(0.34, height * 0.052), 0x7e5339, 0.78)
  b.pole(mid, top, Math.max(0.24, height * 0.038), 0x895c3f, 0.72)
  const r = height * 0.46
  b.canopy(add(top, 0, -height * 0.04, 0), r, height * 0.34, pineGreen, 3, 10)
  b.canopy(radial(top, r * 0.46, -height * 0.08, lean + 1.6), r * 0.68, height * 0.26, pineBright, 2, 9)
  b.canopy(radial(top, r * 0.42, -height * 0.06, lean - 1.5), r * 0.64, height * 0.24, oliveDeep, 2, 8)
}

function shrubCluster(b: Landscape, p: P, scale: number, flowers = false) {
  b.canopy(p, scale * 1.1, scale * 0.66, b.pick([oliveGreen, oliveLight, garrigueLight]), 2, 8)
  if (flowers) {
    const petal = b.pick(bougainvillea)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + p[0] * 0.15
      b.rock(radial(p, scale * 0.58, scale * 0.38, a), scale * 0.26, scale * 0.20, scale * 0.26, petal)
    }
  }
}

// ============================================================================
// COASTAL ARCHITECTURE (AMALFI / POSITANO / SANTORINI VILLAS, DOMES & BOATS)
// ============================================================================
function coastalVilla(
  b: Landscape,
  atlas: CoastalAtlas,
  p: P,
  yaw: number,
  w: number,
  d: number,
  h: number,
  style: number,
  opts?: {
    awning?: number
    pergola?: boolean
    chimney?: boolean
    lantern?: boolean
    domeColor?: number
    retainingH?: number
    detail?: boolean
  },
) {
  const at = frameAt(p, yaw)
  const rich = opts?.detail !== false

  if (opts?.retainingH && opts.retainingH > 0) {
    atlas.block(frameAt(add(p, 0, -opts.retainingH, 0), yaw), w + 1.2, opts.retainingH + 0.5, d + 1.2, 11, 0.94)
  }

  if (opts?.domeColor !== undefined) {
    atlas.flatVilla(at, w, d, h, style)
    rotBox(b, at, 0, h - 0.1, 0, w + 0.55, 0.65, d + 0.55, marbleWhite, 0.94)
    const domeR = Math.min(w, d) * 0.36
    b.cone(at(0, h + 0.4, 0), domeR * 1.04, 1.2, domeR * 1.0, marbleWhite, 10)
    b.dome(at(0, h + 1.5, 0), domeR, domeR * 0.85, opts.domeColor, 4, 10)
    b.cone(at(0, h + 1.5 + domeR * 0.82, 0), 0.14, 1.3, 0.05, gold, 6)
  } else {
    const rise = Math.max(2.0, Math.min(w, d) * 0.28)
    atlas.villa(at, w, d, h, style, rise, style % 3)
    if (rich) rotBox(b, at, 0, h - 0.18, 0, w + 0.68, 0.40, d + 0.68, 0xfff5e0, 0.92)
    if (opts?.chimney) {
      const cx = w * 0.24, cz = -d * 0.18
      rotBox(b, at, cx, h + rise * 0.35, cz, 1.05, 2.5, 1.05, 0xf6eee0, 0.88)
      rotBox(b, at, cx, h + rise * 0.35 + 2.45, cz, 1.35, 0.32, 1.35, terracotta, 0.92)
    }
  }

  if (rich) {
    rotBox(b, at, 0, -0.45, 0, w + 0.55, 1.15, d + 0.55, limestone, 0.84)
  }

  if (rich && h >= 7.2) {
    const by = h * 0.48
    const bw = Math.min(w * 0.62, 6.0)
    rotBox(b, at, 0, by, d * 0.5 + 0.62, bw, 0.32, 1.4, limestone, 0.86)
    b.pole(at(-bw * 0.48, by + 1.12, d * 0.5 + 1.2), at(bw * 0.48, by + 1.12, d * 0.5 + 1.2), 0.08, iron)
    for (let x = -bw * 0.44; x <= bw * 0.45; x += 1.2) {
      b.pole(at(x, by + 0.28, d * 0.5 + 1.2), at(x, by + 1.12, d * 0.5 + 1.2), 0.055, iron)
    }
    const petal = b.pick(bougainvillea)
    for (const dx of [-bw * 0.18, 0, bw * 0.18]) {
      b.rock(at(dx, by + 0.88, d * 0.5 + 1.22), 0.36, 0.28, 0.32, petal)
    }
  }

  if (rich && opts?.awning !== undefined) {
    const aw = w * 0.82
    const stripes = Math.max(4, Math.floor(aw / 1.2))
    const sw = aw / stripes
    for (let i = 0; i < stripes; i++) {
      const x0 = -aw * 0.5 + i * sw
      const x1 = x0 + sw
      const col = i % 2 === 0 ? opts.awning : white
      b.quad(at(x0, 3.6, d * 0.5 + 0.12), at(x1, 3.6, d * 0.5 + 0.12),
        at(x1, 2.75, d * 0.5 + 2.3), at(x0, 2.75, d * 0.5 + 2.3), col, 0.92, 1.06)
    }
  }

  if (rich && opts?.pergola) {
    const px = w * 0.5 + 2.1
    const pw = 3.8, pd = Math.min(d * 0.72, 6.0)
    for (const sx of [-pw * 0.42, pw * 0.42]) {
      for (const sz of [-pd * 0.44, pd * 0.44]) {
        b.pole(at(px + sx, 0, sz), at(px + sx, 3.8, sz), 0.13, timber)
      }
    }
    for (let z = -pd * 0.46; z <= pd * 0.47; z += 1.2) {
      b.pole(at(px - pw * 0.48, 3.8, z), at(px + pw * 0.48, 3.8, z), 0.09, darkWood)
    }
    b.canopy(at(px, 3.85, 0), pw * 0.62, 1.25, oliveGreen, 2, 8)
    for (let i = 0; i < 3; i++) {
      b.rock(at(px + b.rand(-1.2, 1.2), 4.4, b.rand(-2.0, 2.0)), 0.55, 0.42, 0.55, b.pick(bougainvillea))
    }
  }

  if (opts?.lantern) {
    b.glow.rock(at(w * 0.26, 3.0, d * 0.5 + 0.35), 0.28, 0.32, 0.28, 0xffd26a)
  }
}

function curvedBreakwater(b: Landscape, atlas: CoastalAtlas, start: P, radius: number, startA: number, endA: number, width = 5.4) {
  const segs = 9
  const cx = start[0] - Math.cos(startA) * radius
  const cz = start[2] - Math.sin(startA) * radius
  for (let i = 0; i < segs; i++) {
    const a0 = startA + (endA - startA) * (i / segs)
    const a1 = startA + (endA - startA) * ((i + 1) / segs)
    const am = (a0 + a1) * 0.5
    const segLen = Math.abs(endA - startA) / segs * radius + 1.0
    const mx = cx + Math.cos(am) * radius
    const mz = cz + Math.sin(am) * radius
    const yaw = -am
    const at = frameAt([mx, -1.6, mz], yaw)
    atlas.block(at, width, 4.4, segLen, 11, 0.96)
    rotBox(b, at, width * 0.36, 4.35, 0, 1.15, 1.15, segLen * 0.96, limestone, 0.90)
    if (i % 3 === 1) {
      b.rock(at(width * 0.72, 1.0, 0), 2.1, 1.35, 2.4, b.pick(limestoneBoulders))
    }
  }
  const ex = cx + Math.cos(endA) * radius
  const ez = cz + Math.sin(endA) * radius
  const tip: P = [ex, 2.8, ez]
  b.cone([ex, -1.6, ez], width * 0.72, 4.4, width * 0.66, limestone, 10)
  b.cone(tip, 1.85, 6.4, 1.45, marbleWhite, 10)
  b.cone(add(tip, 0, 6.4, 0), 2.1, 0.5, 2.1, iron, 10)
  b.glow.cone(add(tip, 0, 6.9, 0), 1.15, 1.8, 1.15, 0xffe07d, 8)
  b.dome(add(tip, 0, 8.7, 0), 1.45, 1.2, red, 3, 10)
  foam(b, [ex, 0, ez], width * 1.1, 4, 0xd8fffc)
}

function boardwalkPier(b: Landscape, atlas: CoastalAtlas, start: P, end: P) {
  const dist = Math.hypot(end[0] - start[0], end[2] - start[2])
  const yaw = Math.atan2(start[0] - end[0], start[2] - end[2])
  const count = Math.max(2, Math.round(dist / 7.5))
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const q = mix(start, end, t)
    const deck = add(q, 0, 2.5, 0)
    const at = frameAt(deck, yaw)
    atlas.block(at, 5.8, 0.52, 7.8, 10, 1.0)
    for (const sx of [-2.4, 2.4]) {
      b.pole(at(sx, -3.5, 0), at(sx, 1.2, 0), 0.30, darkWood)
      if (i % 2 === 0 || i === count) {
        b.pole(at(sx, 0.5, 0), at(sx, 3.6, 0), 0.13, iron)
        b.glow.rock(at(sx, 3.75, 0), 0.32, 0.40, 0.32, 0xffd573)
      }
    }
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

function fishingBoat(b: Landscape, p: P, angle: number, trimColor: number) {
  const at = frameAt(p, angle)
  for (const s of [-1, 1]) {
    b.quad(at(s * 1.1, -0.3, -2.6), at(s * 1.4, -0.3, 0.6), at(s * 1.6, 1.1, 0.6), at(s * 1.2, 1.0, -2.8), white, 0.86, 1.02)
    b.quad(at(s * 1.4, -0.3, 0.6), at(0, -0.3, 4.2), at(0, 1.35, 4.6), at(s * 1.6, 1.1, 0.6), white, 0.88, 1.04)
    b.pole(at(s * 1.25, 0.65, -2.6), at(s * 1.5, 0.72, 0.6), 0.13, trimColor)
    b.pole(at(s * 1.5, 0.72, 0.6), at(0, 0.85, 4.3), 0.13, trimColor)
  }
  rotBox(b, at, 0, 0.8, -0.5, 1.8, 0.35, 3.6, 0xb57f52, 0.88)
  b.pole(at(0, 0.9, 0.4), at(0, 5.2, 0.2), 0.11, timber)
}

function marketUmbrella(b: Landscape, p: P, color: number) {
  b.pole(p, add(p, 0, 3.4, 0), 0.08, timber)
  const segs = 8
  const r = 2.45
  const top = add(p, 0, 3.55, 0)
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    b.tri(top, radial(p, r, 2.75, a0), radial(p, r, 2.75, a1), i % 2 === 0 ? color : white, 1.04, 0.92, 0.92)
  }
}

// ============================================================================
// BESPOKE MEDITERRANEAN WATERFALL (BALLISTIC ACCELERATING SHEET, NO GRAY BLOCKS)
// ============================================================================
function coastalWaterfall(b: Landscape, lip: P, heading: number, width: number, backDist = 18) {
  const height = lip[1]
  const dx = Math.sin(heading), dz = Math.cos(heading)
  const at = (x: number, y: number, d: number): P => add(lip, x * dz + d * dx, y, d * dz - x * dx)
  const radius = width * 0.5
  const reach = 2.25 * Math.sqrt(height)

  const xyz: number[] = [], uv: number[] = [], color: number[] = []
  const vertex = (i: number, j: number) => {
    const u = i / 24, t = j / 32
    const x = (u - 0.5) * width * (1 + 0.15 * t) + 0.34 * Math.sin(u * 19) * t
    const d = t < 0 ? t * backDist : t * reach + 0.44 * Math.sin(u * 31) * t
    xyz.push(...at(x, t < 0 ? 0.04 : -t * t * (height + 1.5), d))
    uv.push(u, t)
    color.push(1, 1, 1)
  }
  for (let i = 0; i < 24; i++) for (let j = -4; j < 32; j++) {
    vertex(i, j); vertex(i + 1, j); vertex(i, j + 1)
    vertex(i, j + 1); vertex(i + 1, j); vertex(i + 1, j + 1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new Float32BufferAttribute(color, 3))
  const material = new ShaderMaterial({
    side: DoubleSide, fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), clock: { value: 0 } },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 stream;
      void main() {
        stream = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 stream;
      uniform float clock;
      float hash(vec2 p) {
        vec3 h = fract(p.xyx * vec3(.1031, .103, .0973));
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0., 1., fract(p));
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        float t = stream.y;
        vec2 p = vec2(stream.x, t - clock);
        float current = noise(p * vec2(12., 6.));
        float jet = noise(p * vec2(41., 10.) + current * .58);
        float foam = smoothstep(.49, .90, current * .55 + jet * .64 + .12 * t);
        foam += .34 * exp(-abs(t) * 26.) + .54 * smoothstep(.78, 1., t);
        vec3 water = mix(vec3(.04, .48, .60), vec3(.22, .84, .88), current);
        gl_FragColor = vec4(mix(water, vec3(.95, 1., 1.), min(foam, 1.)), 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const sheet = new Mesh(geo, material)
  sheet.name = 'Coastal waterfall'
  sheet.userData.noShadow = true
  sheet.userData.flow = (time: number) => { material.uniforms.clock.value = time * Math.sqrt(9.81 / (2 * height)) }
  b.group.add(sheet)

  for (let n = 0; n < 72; n++) {
    const x = radius * b.rand(-1.12, 1.12), d = reach + b.rand(-2.5, 4.4)
    const r = b.rand(0.55, 2.5)
    b.glow.rock(at(x, -height + 0.18, d), r, r * b.rand(0.38, 1.15), r * 1.25, b.pick([0xb2f4ff, 0xf4ffff, 0xc8fbff]))
  }
  for (let i = 0; i < 6; i++) for (let n = 0; n < 16; n++) {
    const arc = (j: number) => at((radius + 4 + i * 1.55) * Math.cos(j * 0.195), 0.18 - height,
      reach + (i * 1.55 + 3) * Math.sin(j * 0.195))
    if (b.rand() > 0.22) b.glow.pole(arc(n), arc(n + 1), 0.08, 0xc8fbff)
  }
  for (const s of [-1, 1]) {
    b.rock(at(s * (radius + 3.2), -height + 0.2, reach * 0.72), 4.6, 3.2, 4.2, travertine)
    b.rock(at(s * (radius + 5.8), -height + 0.1, reach * 1.05), 3.4, 2.1, 3.2, limestone)
  }
}

// ============================================================================
// HERO LANDMARKS (ONE UNIQUE SIGNATURE SETPIECE PER ACT)
// ============================================================================
function heroLighthouse(b: Landscape, atlas: CoastalAtlas, p: P, k: number) {
  b.terrace(add(p, 0, -0.8, 0), 21.0 * k, 19.5 * k, 2.0 * k, limestone, travertine, 16, 0.03)
  const court = add(p, 0, 1.1 * k, 0)
  for (let i = 0; i < 12; i++) {
    if (i === 5 || i === 6) continue
    const a = (i + 0.5) * TAU / 12
    const wp = radial(court, 18.2 * k, 0, a)
    const wat = frameAt(wp, -a + Math.PI * 0.5)
    rotBox(b, wat, 0, 0, 0, 7.2 * k, 1.45 * k, 1.25 * k, limestone, 0.88)
    if (i % 3 === 0) {
      b.pole(wat(0, 1.4 * k, 0), wat(0, 3.6 * k, 0), 0.12 * k, iron)
      b.glow.rock(wat(0, 3.85 * k, 0), 0.36 * k, 0.44 * k, 0.36 * k, 0xffd570)
    }
  }

  const keeperPos = add(court, -12.0 * k, 0, 5.8 * k)
  coastalVilla(b, atlas, keeperPos, -0.52, 8.2 * k, 5.6 * k, 5.6 * k, 7, {
    awning: red,
    chimney: true,
    lantern: true,
  })

  const pos = (x: number, y: number, z: number) => add(court, x * k, y * k, z * k)
  const drum = (y: number, h: number, lo: number, hi: number, col: number) => {
    b.cone(pos(0, y, 0), lo * k, h * k, hi * k, col, 16)
  }
  drum(-0.2, 2.4, 7.8, 7.1, 0xb7a68d)
  drum(2.2, 1.8, 6.2, 5.5, marbleWhite)
  for (let i = 0; i < 5; i++) {
    const r = 5.5 - i * 0.38
    drum(4.0 + 5.0 * i, 5.0, r, r - 0.38, i % 2 ? red : marbleWhite)
    const win = radial(court, (r - 0.14) * k, (6.0 + 5.0 * i) * k, 2.15)
    b.box(win, 1.0 * k, 1.8 * k, 1.0 * k, iron)
    b.glow.box(radial(court, (r - 0.04) * k, (6.0 + 5.0 * i) * k, 2.15), 0.65 * k, 1.2 * k, 0.65 * k, 0xffd67d)
  }
  b.bevelBox(pos(0, 1.6, 5.4), 4.2 * k, 4.8 * k, 2.4 * k, marbleWhite, 0.14 * k, 0.90)
  b.box(pos(0, 1.6, 6.65), 2.1 * k, 3.6 * k, 0.2 * k, iron)
  b.bevelBox(pos(0, 6.3, 5.5), 4.6 * k, 0.55 * k, 2.8 * k, red, 0.1 * k, 0.92)
  for (const sx of [-1, 1]) b.glow.box(pos(sx * 1.55, 4.4, 6.8), 0.42 * k, 0.72 * k, 0.3 * k, 0xffd06d)

  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12
    b.pole(radial(court, 3.65 * k, 27.2 * k, a), radial(court, 4.95 * k, 30.4 * k, a), 0.19 * k, iron)
    const r0 = radial(court, 4.85 * k, 31.7 * k, a)
    const r1 = radial(court, 4.85 * k, 31.7 * k, a + TAU / 12)
    b.pole(r0, r1, 0.11 * k, iron)
    b.pole(r0, add(r0, 0, -1.65 * k, 0), 0.09 * k, iron)
    const pane = radial(court, 3.0 * k, 32.0 * k, a)
    b.pole(pane, add(pane, 0, 4.6 * k, 0), 0.16 * k, iron)
  }
  drum(29.0, 1.4, 3.65, 5.0, marbleWhite)
  drum(30.4, 0.6, 5.1, 5.1, iron)
  drum(31.0, 1.7, 3.25, 3.25, red)
  b.glow.cone(pos(0, 32.7, 0), 2.92 * k, 4.2 * k, 2.92 * k, 0xffe07d, 14)
  drum(36.9, 0.55, 3.6, 3.6, iron)
  b.dome(pos(0, 37.4, 0), 3.6 * k, 3.0 * k, red, 4, 14)
  drum(40.3, 2.8, 0.18, 0.12, iron)
  b.tri(pos(0, 43.0, 0), pos(-4.6, 42.4, 0.4), pos(0, 41.0, 0), red)
  b.rock(pos(0, 43.2, 0), 0.4 * k, 0.48 * k, 0.4 * k, gold)
}

function stoneAqueduct(b: Landscape, atlas: CoastalAtlas, lip: P, heading: number, spans = 4) {
  const at = frameAt(lip, heading)
  const height = lip[1]
  const bayLen = 15.0
  const troughW = 7.2

  const totalLen = spans * bayLen + 8
  atlas.block(frameAt(at(0, -3.2, -totalLen * 0.5 + 1.5), heading), troughW, 3.3, totalLen, 11, 0.98)
  for (const sx of [-1, 1]) {
    rotBox(b, at, sx * (troughW * 0.5 + 0.45), -0.4, -totalLen * 0.5 + 1.5, 1.15, 2.0, totalLen + 0.6, limestone, 0.90)
    rotBox(b, at, sx * (troughW * 0.5 + 0.7), -3.5, -totalLen * 0.5 + 1.5, 0.65, 0.75, totalLen + 0.6, marbleWhite, 0.94)
  }
  b.quad(
    at(-troughW * 0.42, 0.18, -totalLen + 2),
    at(troughW * 0.42, 0.18, -totalLen + 2),
    at(troughW * 0.42, 0.18, 0.5),
    at(-troughW * 0.42, 0.18, 0.5),
    0x35d0dc, 0.95, 1.06,
  )

  for (let i = 0; i <= spans; i++) {
    const z = -2.2 - i * bayLen
    const pierH = height + 1.5
    atlas.block(frameAt(at(0, -height - 2.0, z), heading), troughW + 1.2, pierH, 4.2, 11, 0.95)
    rotBox(b, at, 0, -14.5, z, troughW + 2.2, 1.1, 5.2, marbleWhite, 0.92)
    rotBox(b, at, 0, -height - 1.5, z, troughW + 3.2, 5.5, 6.0, travertine, 0.84)

    if (i < spans) {
      const zMid = z - bayLen * 0.5
      const archR = (bayLen - 4.0) * 0.5
      const springY = -14.0
      const segs = 9
      for (let k = 0; k < segs; k++) {
        const a0 = Math.PI * (k / segs)
        const a1 = Math.PI * ((k + 1) / segs)
        const z0 = zMid + Math.cos(a0) * archR
        const y0 = springY + Math.sin(a0) * archR
        const z1 = zMid + Math.cos(a1) * archR
        const y1 = springY + Math.sin(a1) * archR
        const topY = -3.0
        for (const sx of [-1, 1]) {
          const xFace = sx * (troughW * 0.5 + 0.15)
          b.quad(at(xFace, y0, z0), at(xFace, y1, z1), at(xFace, topY, z1), at(xFace, topY, z0), limestone, 0.88, 1.02)
        }
        b.quad(
          at(-troughW * 0.5, y0, z0), at(troughW * 0.5, y0, z0),
          at(troughW * 0.5, y1, z1), at(-troughW * 0.5, y1, z1),
          creviceStone, 0.72, 0.84,
        )
      }
    }
  }
}

function campanile(b: Landscape, atlas: CoastalAtlas, p: P, yaw: number, height = 27) {
  const at = frameAt(p, yaw)
  atlas.block(at, 6.6, height * 0.72, 6.6, 11, 0.96)
  rotBox(b, at, 0, -0.5, 0, 7.6, 2.2, 7.6, limestone, 0.86)
  const belfryY = height * 0.72
  rotBox(b, at, 0, belfryY - 0.2, 0, 7.4, 0.9, 7.4, marbleWhite, 0.94)
  for (const sx of [-2.4, 2.4]) for (const sz of [-2.4, 2.4]) {
    rotBox(b, at, sx, belfryY + 0.6, sz, 1.35, 5.2, 1.35, marbleWhite, 0.94)
  }
  b.cone(at(0, belfryY + 2.2, 0), 1.05, 1.9, 0.45, 0x8b673c, 8)
  rotBox(b, at, 0, belfryY + 5.7, 0, 7.6, 0.85, 7.6, marbleWhite, 0.96)
  b.cone(at(0, belfryY + 6.5, 0), 4.2, 6.2, 0.15, terracotta, 4)
  b.cone(at(0, belfryY + 12.6, 0), 0.18, 2.0, 0.05, gold, 6)
  b.glow.rock(at(0, belfryY + 3.2, 0), 0.8, 0.9, 0.8, 0xffdb84)
}

function limestoneSeaArch(b: Landscape, terrain: CoastalTerrain, p: P, span: number, height: number, yaw: number) {
  const at = frameAt(p, yaw)
  const half = span * 0.5 + 6.5

  const buildPier = (sign: number, hScale: number, seed: number) => {
    const px = sign * half
    const tiers = 9
    const segs = 12
    const rings: Array<Array<{ p: P; col: [number, number, number] }>> = []
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1)
      const y = -2.6 + f * (height * hScale + 6.0)
      const rBase = (14.2 - f * 6.0) * (1 + 0.08 * Math.sin(f * 10 + seed))
      const shiftX = sign * (1 - f) * 2.5 - sign * f * 2.2
      const row: Array<{ p: P; col: [number, number, number] }> = []
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * TAU
        const crag = 1
          + 0.18 * Math.sin(a * 3 + seed + f * 2.2)
          + 0.11 * Math.cos(a * 5 - f * 3.4)
        const lx = px + shiftX + Math.cos(a) * rBase * crag
        const lz = Math.sin(a) * rBase * 0.88 * crag
        const col = vertexRockColor(y, 1.48, 0, Math.sin(a * 2 + seed) * 0.5)
        row.push({ p: at(lx, y, lz), col })
      }
      rings.push(row)
    }
    for (let t = 0; t < tiers - 1; t++) {
      for (let s = 0; s < segs; s++) {
        const sn = (s + 1) % segs
        terrain.quad(
          rings[t][s].p, rings[t][s].col,
          rings[t][sn].p, rings[t][sn].col,
          rings[t + 1][sn].p, rings[t + 1][sn].col,
          rings[t + 1][s].p, rings[t + 1][s].col,
        )
      }
    }
    const foot = at(px, 0, 0)
    foam(b, foot, 16.0, 5, 0xdcfefc)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.0 + seed
      b.rock(at(px + Math.cos(a) * 12.2, -0.3, Math.sin(a) * 10.5),
        b.rand(3.4, 5.4), b.rand(2.0, 4.0), b.rand(3.2, 5.2), b.pick(limestoneBoulders))
    }
  }

  buildPier(-1, 1.0, 1.3)
  buildPier(1, 0.94, 4.7)

  const bridgeSegs = 16
  for (let i = 0; i < bridgeSegs; i++) {
    const u0 = -1 + (2 * i) / bridgeSegs
    const u1 = -1 + (2 * (i + 1)) / bridgeSegs
    const x0 = u0 * (half - 1.2), x1 = u1 * (half - 1.2)
    const soffit0 = height * (0.54 + 0.34 * Math.cos(u0 * Math.PI * 0.5)) - Math.abs(Math.sin(u0 * 6.5)) * 1.1
    const soffit1 = height * (0.54 + 0.34 * Math.cos(u1 * Math.PI * 0.5)) - Math.abs(Math.sin(u1 * 6.5)) * 1.1
    const crown0 = height + 7.2 + Math.sin(u0 * 3.2 + 0.4) * 2.4 - u0 * u0 * 2.8
    const crown1 = height + 7.2 + Math.sin(u1 * 3.2 + 0.4) * 2.4 - u1 * u1 * 2.8
    const depth0 = 7.4 + Math.cos(u0 * 3.6) * 1.3
    const depth1 = 7.4 + Math.cos(u1 * 3.6) * 1.3

    const cLow0 = vertexRockColor(soffit0, 1.48, 0, u0)
    const cLow1 = vertexRockColor(soffit1, 1.48, 0, u1)
    const cHigh0 = vertexRockColor(crown0, 1.38, 0, u0)
    const cHigh1 = vertexRockColor(crown1, 1.38, 0, u1)
    const cTop0 = vertexRockColor(crown0, 0.14, 0, u0 * 1.4)
    const cTop1 = vertexRockColor(crown1, 0.14, 0, u1 * 1.4)
    const caveCol: [number, number, number] = [0.38, 0.31, 0.26]

    terrain.quad(
      at(x0, soffit0, depth0), cLow0,
      at(x1, soffit1, depth1), cLow1,
      at(x1, crown1, depth1 * 0.82), cHigh1,
      at(x0, crown0, depth0 * 0.82), cHigh0,
    )
    terrain.quad(
      at(x1, soffit1, -depth1), cLow1,
      at(x0, soffit0, -depth0), cLow0,
      at(x0, crown0, -depth0 * 0.82), cHigh0,
      at(x1, crown1, -depth1 * 0.82), cHigh1,
    )
    terrain.quad(
      at(x0, soffit0, -depth0), caveCol,
      at(x1, soffit1, -depth1), caveCol,
      at(x1, soffit1, depth1), caveCol,
      at(x0, soffit0, depth0), caveCol,
    )
    terrain.quad(
      at(x0, crown0, depth0 * 0.82), cTop0,
      at(x1, crown1, depth1 * 0.82), cTop1,
      at(x1, crown1, -depth1 * 0.82), cTop1,
      at(x0, crown0, -depth0 * 0.82), cTop0,
    )
  }

  coastalPine(b, at(-span * 0.24, height + 6.0, 0.6), 14.5, 0.45)
  coastalPine(b, at(span * 0.22, height + 5.8, -0.8), 12.5, 2.5)
  cypress(b, at(-span * 0.04, height + 7.2, -1.2), 14.0)
  cypress(b, at(span * 0.06, height + 6.8, 1.4), 10.5)
  shrubCluster(b, at(-span * 0.36, height + 4.8, 1.2), 3.4, true)
  shrubCluster(b, at(span * 0.35, height + 4.4, -1.0), 3.2, false)
}

function marbleAcropolis(b: Landscape, atlas: CoastalAtlas, p: P, yaw: number) {
  const at = frameAt(p, yaw)

  b.terrace(p, 24.0, 22.0, 2.2, limestone, travertine, 16, 0.03)
  b.terrace(add(p, 0, 2.1, 0), 19.5, 18.0, 1.8, marbleWhite, limestone, 16, 0.02)
  const deck = add(p, 0, 3.8, 0)
  const dAt = frameAt(deck, yaw)

  const rotC = dAt(-3.5, 0, 0)
  const colR = 9.4
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    const base = radial(rotC, colR, 0, a)
    b.cone(base, 0.92, 13.6, 0.78, marbleWhite, 10)
    b.bevelBox(add(base, 0, 13.5, 0), 2.1, 0.75, 2.1, marbleWhite, 0.1, 0.94)
  }
  b.terrace(add(rotC, 0, 14.2, 0), 11.2, 11.2, 1.7, marbleWhite, limestone, 16, 0.02)
  b.dome(add(rotC, 0, 15.8, 0), 9.8, 8.6, aegeanDome, 5, 16)
  b.cone(add(rotC, 0, 24.3, 0), 1.45, 1.8, 1.05, marbleWhite, 10)
  b.cone(add(rotC, 0, 26.1, 0), 0.95, 2.6, 0.08, gold, 8)
  b.glow.rock(add(rotC, 0, 16.0, 0), 1.7, 1.9, 1.7, 0xffdb78)

  rotBox(b, dAt, 11.5, 0, -2.0, 10.5, 1.2, 13.5, marbleWhite, 0.92)
  rotBox(b, dAt, 12.6, 1.2, -2.0, 6.4, 9.6, 10.2, 0xf3e5c8, 0.88)
  for (let iz = -5.4; iz <= 5.5; iz += 2.7) {
    b.cone(dAt(7.2, 1.2, -2.0 + iz), 0.56, 9.8, 0.48, marbleWhite, 8)
  }
  rotBox(b, dAt, 11.5, 10.9, -2.0, 11.2, 1.2, 14.2, marbleWhite, 0.95)
  b.tri(dAt(6.0, 12.0, 5.1), dAt(17.0, 12.0, 5.1), dAt(11.5, 15.6, 5.1), marbleWhite, 0.98)
  b.tri(dAt(17.0, 12.0, -9.1), dAt(6.0, 12.0, -9.1), dAt(11.5, 15.6, -9.1), marbleWhite, 0.90)
  b.quad(dAt(5.6, 11.9, 5.3), dAt(5.6, 11.9, -9.3), dAt(11.5, 15.7, -9.3), dAt(11.5, 15.7, 5.3), terracotta, 0.92, 1.06)
  b.quad(dAt(17.4, 11.9, -9.3), dAt(17.4, 11.9, 5.3), dAt(11.5, 15.7, 5.3), dAt(11.5, 15.7, -9.3), terracotta, 0.86, 0.98)

  atlas.block(frameAt(at(-14, -2.2, 13), yaw - 0.35), 11, 4.8, 5.5, 15, 0.98)
  cypress(b, dAt(-15.5, -1.6, 7), 18)
  cypress(b, dAt(-14.5, -1.6, -7), 16.5)
  cypress(b, dAt(18.0, -1.6, 4), 19)
  cypress(b, dAt(17.5, -1.6, -8), 16)
  oliveTree(b, dAt(-13.5, -1.6, 14), 11.5, 0.8)
  coastalPine(b, dAt(-16.5, -2.4, -14), 14, 1.2)
  shrubCluster(b, dAt(4.5, -0.5, 13), 3.6, true)
}

function aegeanWindmill(b: Landscape, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  b.terrace(add(p, 0, -0.5, 0), 8.2, 8.2, 1.4, limestone, travertine, 10, 0.03)
  b.cone(add(p, 0, 0.8, 0), 4.6, 12.5, 3.6, marbleWhite, 12)
  b.cone(add(p, 0, 13.3, 0), 4.0, 3.8, 0.15, darkWood, 12)
  rotBox(b, at, 0, 1.0, 4.3, 2.0, 3.2, 0.5, cobaltDome, 0.92)
  b.glow.box(at(0, 8.4, 3.9), 1.1, 1.5, 0.3, 0xffd778)
  const hub = at(0, 12.2, 4.3)
  b.pole(at(0, 12.2, 2.6), hub, 0.38, darkWood)
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + 0.38
    const ca = Math.cos(a), sa = Math.sin(a)
    const tip = at(ca * 8.6, 12.2 + sa * 8.6, 4.5)
    b.pole(hub, tip, 0.16, timber)
    const sx = -sa * 1.9, sy = ca * 1.9
    b.quad(
      at(ca * 2.2, 12.2 + sa * 2.2, 4.6),
      tip,
      at(ca * 8.4 + sx, 12.2 + sa * 8.4 + sy, 4.8),
      at(ca * 2.2 + sx, 12.2 + sa * 2.2 + sy, 4.6),
      0xfff6e2, 0.94, 1.04,
    )
  }
}

function seaFortress(b: Landscape, atlas: CoastalAtlas, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  atlas.block(frameAt(add(p, 0, -2.5, 0), yaw), 28, 12.5, 22, 11, 0.96)
  atlas.block(frameAt(at(0, -2.5, 11.4), yaw), 18, 9.5, 2.2, 15, 0.98)
  for (let x = -13; x <= 13; x += 3.25) {
    rotBox(b, at, x, 10.0, 10.5, 1.7, 1.8, 1.3, garrisonStone, 0.90)
    rotBox(b, at, x, 10.0, -10.5, 1.7, 1.8, 1.3, garrisonStone, 0.86)
  }
  for (let z = -8; z <= 8; z += 3.2) {
    rotBox(b, at, -13.4, 10.0, z, 1.3, 1.8, 1.7, garrisonStone, 0.88)
    rotBox(b, at, 13.4, 10.0, z, 1.3, 1.8, 1.7, garrisonStone, 0.92)
  }
  for (const sx of [-13.5, 13.5]) for (const sz of [-10.5, 10.5]) {
    b.cone(at(sx, 6.0, sz), 2.5, 6.8, 2.8, garrisonStone, 10)
    b.dome(at(sx, 12.8, sz), 2.85, 2.2, terracotta, 3, 10)
  }
  atlas.block(frameAt(at(2.5, 10.0, -1.5), yaw), 10.5, 16.5, 10.5, 11, 0.98)
  rotBox(b, at, 2.5, 26.2, -1.5, 11.6, 1.1, 11.6, marbleWhite, 0.94)
  for (const sx of [-4.6, 0, 4.6]) {
    rotBox(b, at, 2.5 + sx, 27.3, 3.8, 2.2, 2.0, 1.2, garrisonStone, 0.92)
    rotBox(b, at, 2.5 + sx, 27.3, -6.8, 2.2, 2.0, 1.2, garrisonStone, 0.86)
  }
  b.glow.box(at(2.5, 21.5, 3.9), 2.0, 3.2, 0.4, 0xffd778)
  b.glow.box(at(-2.9, 21.5, -1.5), 0.4, 3.2, 2.0, 0xffd778)
  b.pole(at(2.5, 27.5, -1.5), at(2.5, 36.0, -1.5), 0.22, iron)
  b.tri(at(2.5, 35.8, -1.5), at(-6.5, 34.4, -1.0), at(2.5, 32.6, -1.5), coral)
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

function harborBastion(b: Landscape, atlas: CoastalAtlas, p: P, r: number, h: number, domeCol: number) {
  b.terrace(p, r * 1.38, r * 1.38, h * 0.34, limestone, travertine, 12, 0.04)
  atlas.block(frameAt(add(p, 0, h * 0.28, 0), 0), r * 2.02, h * 0.52, r * 2.02, 11, 0.98)
  b.cone(add(p, 0, h * 0.78, 0), r * 0.86, h * 0.25, r * 0.82, marbleWhite, 12)
  b.dome(add(p, 0, h * 1.0, 0), r * 0.86, r * 0.68, domeCol, 4, 12)
  b.cone(add(p, 0, h * 1.0 + r * 0.65, 0), 0.36, 2.6, 0.08, gold, 6)
  b.glow.rock(add(p, 0, h * 1.0 + r * 0.65 + 2.5, 0), 0.72, 0.92, 0.72, 0xffd770)
}

// ============================================================================
// MULTI-TIERED POSITANO / AMALFI / SANTORINI CLIFFSIDE VILLAGE ISLANDS
// Replaces bald mountain blobs with 4-5 receding architectural & forested tiers:
// stone arcades, tightly stepped coastal villas, cobalt domes, campaniles,
// stone retaining terraces, and dense cypress / olive / stone-pine canopies.
// ============================================================================
function positanoTownIsland(
  b: Landscape,
  terrain: CoastalTerrain,
  atlas: CoastalAtlas,
  center: P,
  side: number,
  seed: number,
  opts: {
    rx: number
    rz: number
    tiers: number // 3 or 4 stepped village tiers
    maxH: number
    campanile?: boolean
    bastion?: boolean
    pier?: boolean
    detail?: boolean
  },
) {
  const { rx, rz, tiers, maxH } = opts
  const yaw = side > 0 ? -0.18 : 0.18
  const rich = opts.detail !== false
  const faceYaw = side > 0 ? -1.42 : 1.42

  // Build organic stepped headland rising smoothly from waterfront toward back ridge.
  const lobes: HeadlandLobe[] = [
    { lx: side * rx * 0.26, lz: -rz * 0.06, rx: rx * 0.66, rz: rz * 0.72, h: maxH + 4, steep: 1.38 },
    { lx: -side * rx * 0.04, lz: rz * 0.04, rx: rx * 0.58, rz: rz * 0.66, h: maxH * 0.68, steep: 1.32 },
    { lx: -side * rx * 0.28, lz: rz * 0.14, rx: rx * 0.44, rz: rz * 0.52, h: maxH * 0.36, steep: 1.25 },
    { lx: side * rx * 0.22, lz: rz * 0.34, rx: rx * 0.46, rz: rz * 0.42, h: maxH * 0.74, steep: 1.32 },
    { lx: side * rx * 0.20, lz: -rz * 0.36, rx: rx * 0.46, rz: rz * 0.42, h: maxH * 0.78, steep: 1.32 },
  ]
  const pads: HeadlandPad[] = []
  for (let t = 0; t < tiers; t++) {
    const frac = t / Math.max(1, tiers - 1)
    const lx = side * rx * (-0.30 + frac * 0.64)
    const y = 9.0 + frac * (maxH - 11.5)
    pads.push({ lx, lz: (t % 2 ? -1 : 1) * rz * 0.06, r: Math.min(rx, rz) * 0.24, blend: 9, y })
  }

  const island = sculptedHeadland(b, terrain, {
    center, rx, rz, yaw, seed, lobes, pads,
    cove: { angle: side > 0 ? Math.PI : 0, width: 0.48, depth: 0.16 },
    rings: rich ? 14 : 11,
    sectors: rich ? 30 : 22,
    lush: true,
    boulders: rich,
  })

  // Step 3-4 dense architectural rows of Positano/Santorini houses, retaining arcades & domes!
  for (let t = 0; t < tiers; t++) {
    const frac = t / Math.max(1, tiers - 1)
    const lxBase = side * rx * (-0.30 + frac * 0.64)
    const tierY = 8.5 + frac * (maxH - 11.0)
    const zSpan = rz * (0.62 - frac * 0.14)
    const count = rich ? Math.max(3, 5 - Math.floor(t / 2)) : Math.max(2, 4 - Math.floor(t / 2))

    // Dressed stone retaining terrace wall / arched waterfront arcade under every tier.
    const wallTile = t === 0 ? 15 : 11
    const wallLen = zSpan * 1.45
    const wallTopPt = island.at(lxBase - side * 5.2, tierY, 0)
    const wallLow = island.footprintMinY(wallTopPt, faceYaw, wallLen, 4.6)
    const wallH = Math.min(tierY + 2.5, Math.max(t === 0 ? Math.min(9.5, tierY + 0.5) : 9.0, tierY - wallLow + 3.5))
    atlas.block(frameAt(add(wallTopPt, 0, -wallH, 0), faceYaw), wallLen, wallH, 4.4, wallTile, 0.96)

    for (let i = 0; i < count; i++) {
      const zf = count === 1 ? 0 : (i / (count - 1)) * 2 - 1
      const lz = zf * zSpan * 0.68 + ((i + t + seed) % 3 - 1) * 1.8
      const lx = lxBase + ((i * 7 + t * 3 + seed) % 3 - 1) * 2.2
      const localY = Math.max(tierY - 1.5, island.heightAt(lx, lz) - 0.6)
      const vp = island.at(lx, localY, lz)
      const style = (seed + t * 3 + i * 2) % 9
      const w = b.rand(8.2, 11.4)
      const d = b.rand(6.4, 8.6)
      const h = b.rand(7.6, 12.6) + frac * 1.5
      const isDome = (t >= 1 && (i + t + seed) % 3 === 0)
      const vYaw = faceYaw + b.rand(-0.18, 0.18)
      coastalVilla(b, atlas, vp, vYaw, w, d, h, style, {
        awning: rich && t <= 1 && i % 2 === 0 ? awningPalette[(i + t + seed) % awningPalette.length] : undefined,
        pergola: rich && t === 1 && i === 1,
        chimney: !isDome && (i + t) % 2 === 0,
        lantern: rich && t <= 1,
        domeColor: isDome ? ((i + seed) % 2 === 0 ? cobaltDome : aegeanDome) : undefined,
        retainingH: groundedRetainingH(island, vp, vYaw, w, d, 3.4),
        detail: rich,
      })
    }
  }

  // Crown the upper ridge with a tall Mediterranean campanile or coastal bastion watchtower.
  const topPad = island.padWorld(tiers - 1)
  if (opts.campanile) {
    campanile(b, atlas, add(topPad, side * 3, -0.5, -rz * 0.14), faceYaw, 26)
  } else if (opts.bastion) {
    harborBastion(b, atlas, add(topPad, side * 2, -0.5, rz * 0.10), 6.8, 16, (seed % 2 === 0) ? terracotta : copperDome)
  }

  // Blanket EVERY open hillside slope, terrace edge and back ridge with dense lush
  // Mediterranean cypresses, olive groves, umbrella stone pines and bougainvillea!
  const treeCount = rich ? 26 : 18
  for (let i = 0; i < treeCount; i++) {
    const a = (i / treeCount) * TAU + seed * 0.37
    const rScale = 0.25 + 0.54 * ((i * 37 + seed * 13) % 100) / 100
    const lx = Math.cos(a) * rx * rScale
    const lz = Math.sin(a) * rz * rScale
    const h = island.heightAt(lx, lz)
    if (h < 5.0) continue
    // Ensure tree root sits solidly inside terrain even on sloping edges.
    const tp = island.at(lx, h - 1.5, lz)
    const kind = (i + seed) % 5
    if (kind === 0 || kind === 3) cypress(b, tp, b.rand(13.5, 20.5))
    else if (kind === 1 || kind === 4) coastalPine(b, tp, b.rand(12.0, 17.5), a)
    else oliveTree(b, tp, b.rand(9.5, 13.5), a + 1.1)
  }

  if (rich) {
    for (let i = 0; i < 8; i++) {
      const a = i * (TAU / 8) + seed * 0.5
      const lx = Math.cos(a) * rx * 0.55
      const lz = Math.sin(a) * rz * 0.55
      const h = island.heightAt(lx, lz)
      if (h > 4.0) shrubCluster(b, island.at(lx, h - 0.3, lz), b.rand(2.6, 3.8), i % 2 === 0)
    }
    if (opts.pier) {
      const pStart = island.at(-side * rx * 0.72, 0, rz * 0.25)
      const pEnd = island.at(-side * (rx * 0.72 + 22), 0, rz * 0.32)
      boardwalkPier(b, atlas, pStart, pEnd)
      fishingBoat(b, island.at(-side * (rx * 0.78 + 12), 0, -rz * 0.18), side * 0.45, cobaltDome)
    }
  }

  return { center, topPad, island }
}

// Band-3 Receding Archipelago Island Town (180-320 m out):
// Replaces giant bald mountains with low-to-mid forested emerald-and-cypress islands
// crowned with sunlit receding whitewashed towns, cobalt domes, campaniles and towers!
function recedingIslandTown(
  b: Landscape,
  terrain: CoastalTerrain,
  atlas: CoastalAtlas,
  center: P,
  side: number,
  seed: number,
  rx = 84,
  rz = 74,
  maxH = 44,
) {
  return positanoTownIsland(b, terrain, atlas, center, side, seed, {
    rx, rz, tiers: 3, maxH,
    campanile: seed % 2 === 0,
    bastion: seed % 2 === 1,
    pier: false,
    detail: false,
  })
}

// ============================================================================
// MAIN ARCHIPELAGO SCENE BUILDER (VENICE / POSITANO / SANTORINI GRADE DEPTH)
// ============================================================================
function buildSunsetBay(b: Landscape) {
  const atlas = new CoastalAtlas()
  const terrain = new CoastalTerrain()

  // =========================================================================
  // ACT 1 (0 - 255 m, d = 0..225): OPENING MENU VISTA -
  //   Clean unobstructed camera framing (low foreground left reef),
  //   Right: Cape Lighthouse + Keeper's Terrace + Curved Breakwater + Marina
  //   Left:  Dense 4-tier Positano / Santorini Cliffside Village
  //   Band 3: Receding forested village islands across the turquoise bay
  // =========================================================================

  // Low foreground turquoise reef & flowering scrub (never blocks left menu camera).
  const lowReefPos = b.shore(-1, 34, 18, 12)
  sculptedHeadland(b, terrain, {
    center: lowReefPos, rx: 18, rz: 14, yaw: 0.4, seed: 11,
    lobes: [
      { lx: -3, lz: -2, rx: 10, rz: 8, h: 6.0, steep: 1.2 },
      { lx: 6, lz: 4, rx: 7, rz: 6, h: 3.4, steep: 1.1 },
    ],
    rings: 9, sectors: 20, lush: true,
  })
  shrubCluster(b, add(lowReefPos, -2, 5.2, -2), 2.4, true)

  // RIGHT CAPE: Dramatic Stepped Limestone Lighthouse Promontory + lush hillside villas behind.
  const capePos = b.shore(1, 104, 48, 8)
  const cape = sculptedHeadland(b, terrain, {
    center: capePos, rx: 56, rz: 48, yaw: -0.22, seed: 21,
    lobes: [
      { lx: 2, lz: -2, rx: 34, rz: 30, h: 27, steep: 1.42 },
      { lx: 22, lz: -14, rx: 28, rz: 24, h: 24, steep: 1.32 },
      { lx: -16, lz: 12, rx: 18, rz: 16, h: 11, steep: 1.2 },
    ],
    pads: [
      { lx: 0, lz: -2, r: 21, blend: 12, y: 24.5 },
      { lx: -20, lz: 14, r: 8, blend: 8, y: 4.0 },
    ],
    cove: { angle: 2.35, width: 0.52, depth: 0.24 },
    rings: 15, sectors: 34, lush: true,
  })
  const capeTop = cape.padWorld(0)
  heroLighthouse(b, atlas, capeTop, 0.96)
  // Lush olive/cypress/pine garden wrapping the lighthouse headland.
  cypress(b, add(capeTop, 13.5, 0.2, -10.5), 15.5)
  cypress(b, add(capeTop, 16.5, 0.2, -6.0), 13.5)
  cypress(b, add(capeTop, 19.0, -1.5, -14.0), 15.0)
  cypress(b, add(capeTop, 22.0, -2.5, -4.0), 14.0)
  oliveTree(b, add(capeTop, 14.0, 0.2, 9.5), 11.5, 0.8)
  oliveTree(b, add(capeTop, 20.0, -2.2, 4.0), 10.5, 2.0)
  coastalPine(b, add(capeTop, -15.5, 0.1, -11.5), 14.0, 2.4)
  coastalPine(b, add(capeTop, 16.0, -1.8, -17.5), 13.0, 0.5)
  shrubCluster(b, add(capeTop, -16.0, 0.2, 11.0), 3.4, true)
  shrubCluster(b, add(capeTop, 9.5, 0.2, 15.0), 3.2, true)
  curvedBreakwater(b, atlas, add(capePos, -30, 0, 26), 28, -0.35, 1.35, 5.2)
  boardwalkPier(b, atlas, add(capePos, -24, 0, 14), add(capePos, -46, 0, 24))

  // LEFT CLIFFSIDE: Iconic 4-Tier Positano / Santorini Cascading Cliffside Village!
  const villagePos = b.shore(-1, 156, 56, 10)
  positanoTownIsland(b, terrain, atlas, villagePos, -1, 33, {
    rx: 58, rz: 58, tiers: 4, maxH: 38, campanile: true, pier: true, detail: true,
  })

  // RIGHT BANK (d = 204): Tiered Coastal Villa & Cypress Promontory bridging Cape to Aqueduct.
  positanoTownIsland(b, terrain, atlas, b.shore(1, 204, 44, 14), 1, 47, {
    rx: 46, rz: 42, tiers: 3, maxH: 28, bastion: true, detail: true,
  })

  // BAND 3 (Opening Bay Horizon): Receding forested & whitewashed island towns (ZERO bald mountains!).
  recedingIslandTown(b, terrain, atlas, [245, 0, -195], 1, 101, 78, 72, 44)
  recedingIslandTown(b, terrain, atlas, [-235, 0, -210], -1, 109, 82, 74, 46)

  // Sailboats and fishing boats in the opening bay.
  sailboat(b, [12, 0, -124], 1.16, 0.38, coral)
  sailboat(b, [20, 0, -152], 0.94, -0.30, cerulean)
  sailboat(b, [-26, 0, -196], 1.06, 0.58, saffron)
  fishingBoat(b, add(capePos, -38, 0, 34), 0.75, cobaltDome)
  fishingBoat(b, add(villagePos, 46, 0, 24), -0.6, coral)

  flock(b, add(capePos, -34, 58, -36), 7)
  flock(b, add(villagePos, 24, 52, -18), 5)
  b.section()
  terrain.flush(b, 'Opening cape, Positano village and bay islands')
  atlas.flush(b, 'Opening cape and Positano village')

  // =========================================================================
  // ACT 2 (255 - 560 m, d = 225..505): STONE AQUEDUCT WATERFALL GORGE,
  //   CRESCENT BEACH PORT TOWN, CAPRI TIERED VILLAGE & GROTTO WATERFALL
  // =========================================================================

  // RIGHT BANK (d = 318): Sheer Limestone Gorge + Roman Aqueduct + Waterfall #1 + Grounded Rim Villas!
  const wf1Frame = trackFrameNear(b, 318)
  const wf1Lip = add(b.shore(1, 318, 20, 42), 0, 43, 0)
  const wf1Heading = Math.atan2(wf1Frame.x - wf1Lip[0], wf1Frame.z - wf1Lip[2])
  const wf1Back: P = [
    wf1Lip[0] - Math.sin(wf1Heading) * 48,
    0,
    wf1Lip[2] - Math.cos(wf1Heading) * 48,
  ]
  const wf1Headland = sculptedHeadland(b, terrain, {
    center: wf1Back, rx: 62, rz: 54, yaw: wf1Heading, seed: 61,
    lobes: [
      { lx: -24, lz: -8, rx: 30, rz: 34, h: 55, steep: 1.50 },
      { lx: 24, lz: -10, rx: 28, rz: 32, h: 52, steep: 1.50 },
      { lx: 0, lz: -28, rx: 40, rz: 26, h: 58, steep: 1.38 },
    ],
    pads: [
      { lx: -22, lz: -10, r: 9.5, blend: 7, y: 50.0 },
      { lx: 22, lz: -12, r: 9.5, blend: 7, y: 47.5 },
    ],
    cove: { angle: Math.PI * 0.5, width: 0.54, depth: 0.42 },
    strata: 0.9, rings: 15, sectors: 32, lush: true,
  })
  stoneAqueduct(b, atlas, wf1Lip, wf1Heading, 4)
  coastalWaterfall(b, wf1Lip, wf1Heading, 7.2, 22)
  // Crown the gorge rim pads with deeply grounded aqueduct-keeper villas and terrain-sampled trees.
  const wf1VillaL = wf1Headland.padWorld(0)
  const wf1VillaR = wf1Headland.padWorld(1)
  coastalVilla(b, atlas, wf1VillaL, wf1Heading, 9.5, 7.2, 9.6, 0, {
    domeColor: cobaltDome,
    retainingH: groundedRetainingH(wf1Headland, wf1VillaL, wf1Heading, 9.5, 7.2, 16),
  })
  coastalVilla(b, atlas, wf1VillaR, wf1Heading, 9.2, 7.0, 8.8, 2, {
    chimney: true,
    retainingH: groundedRetainingH(wf1Headland, wf1VillaR, wf1Heading, 9.2, 7.0, 16),
  })
  for (let i = 0; i < 14; i++) {
    const sx = i % 2 === 0 ? -1 : 1
    const lx = sx * b.rand(12, 34)
    const lz = b.rand(-28, 8)
    const ty = wf1Headland.heightAt(lx, lz)
    if (ty < 22) continue
    const tp = wf1Headland.at(lx, ty - 1.8, lz)
    if (i % 3 === 0) coastalPine(b, tp, b.rand(13, 18), i * 0.8)
    else if (i % 3 === 1) cypress(b, tp, b.rand(15, 20))
    else oliveTree(b, tp, b.rand(10, 13), i * 1.1)
  }

  // LEFT BANK (d = 312): Crescent Sandy Beach Bay & Dense Multi-Tiered Port Town with Campanile!
  const portPos = b.shore(-1, 312, 52, 10)
  const port = sculptedHeadland(b, terrain, {
    center: portPos, rx: 54, rz: 58, yaw: 0.25, seed: 73,
    lobes: [
      { lx: -14, lz: 0, rx: 38, rz: 42, h: 34, steep: 1.35 },
      { lx: 8, lz: -24, rx: 24, rz: 20, h: 19, steep: 1.25 },
      { lx: 8, lz: 24, rx: 24, rz: 20, h: 17, steep: 1.25 },
    ],
    pads: [
      { lx: -4, lz: 0, r: 15, blend: 9, y: 12.5 },
      { lx: -20, lz: -8, r: 14, blend: 9, y: 24.0 },
      { lx: 8, lz: -20, r: 11, blend: 8, y: 11.0 },
    ],
    cove: { angle: 0.05, width: 0.62, depth: 0.34 },
    rings: 15, sectors: 32, lush: true,
  })
  const portPiazza = port.padWorld(0), portUpper = port.padWorld(1), portNorth = port.padWorld(2)
  atlas.block(frameAt(add(portPiazza, 10, -9.8, 0), 1.48), 28, 10.0, 5.2, 15, 0.98)
  campanile(b, atlas, add(portPiazza, -3, 0, -2), 1.42, 28)
  const portV1 = add(portPiazza, 1, 0, 9), portV2 = add(portPiazza, -1, 0, -11)
  const portV3 = add(portUpper, 0, 0, -4), portV4 = add(portUpper, -3, 0, 8), portV5 = add(portUpper, -5, 1.5, -16)
  coastalVilla(b, atlas, portV1, 1.25, 9.6, 7.2, 10.8, 2, { awning: coral, chimney: true, lantern: true, retainingH: groundedRetainingH(port, portV1, 1.25, 9.6, 7.2, 3.0) })
  coastalVilla(b, atlas, portV2, 1.55, 9.0, 6.8, 9.6, 5, { awning: turquoise, pergola: true, retainingH: groundedRetainingH(port, portV2, 1.55, 9.0, 6.8, 3.0) })
  coastalVilla(b, atlas, portV3, 1.38, 10.0, 7.6, 11.8, 0, { domeColor: cobaltDome, lantern: true, retainingH: groundedRetainingH(port, portV3, 1.38, 10.0, 7.6, 4.0) })
  coastalVilla(b, atlas, portV4, 1.22, 9.2, 7.0, 10.2, 3, { chimney: true, retainingH: groundedRetainingH(port, portV4, 1.22, 9.2, 7.0, 4.0) })
  coastalVilla(b, atlas, portV5, 1.48, 8.8, 6.8, 9.8, 1, { domeColor: aegeanDome, retainingH: groundedRetainingH(port, portV5, 1.48, 8.8, 6.8, 4.5) })
  coastalVilla(b, atlas, portNorth, 1.10, 8.8, 6.6, 8.6, 4, { awning: saffron, lantern: true, retainingH: groundedRetainingH(port, portNorth, 1.10, 8.8, 6.6, 3.5) })
  for (let i = 0; i < 4; i++) {
    marketUmbrella(b, add(portPiazza, 15 + i * 0.6, -9.8, -8 + i * 5.2), awningPalette[i % awningPalette.length])
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.3
    const lx = -10 + Math.cos(a) * 32, lz = Math.sin(a) * 36
    const y = port.heightAt(lx, lz)
    if (y > 6) {
      if (i % 3 === 0) cypress(b, port.at(lx, y - 0.8, lz), b.rand(14, 19))
      else if (i % 3 === 1) coastalPine(b, port.at(lx, y - 0.8, lz), b.rand(12, 16), a)
      else oliveTree(b, port.at(lx, y - 0.8, lz), b.rand(9.5, 12.5), a)
    }
  }
  fishingBoat(b, add(portPos, 30, 0, 6), 0.35, cerulean)
  fishingBoat(b, add(portPos, 34, 0, -8), -0.45, coral)
  boardwalkPier(b, atlas, add(portPos, 24, 0, 22), add(portPos, 46, 0, 28))

  // RIGHT BANK (d = 416): Dense 4-tier Capri Cliffside Town (fills 398m frame completely!).
  positanoTownIsland(b, terrain, atlas, b.shore(1, 416, 52, 10), 1, 89, {
    rx: 54, rz: 52, tiers: 4, maxH: 36, campanile: true, pier: true, detail: true,
  })

  // LEFT BANK (d = 408): Lush Cypress & Watchtower Islet framing Gap 2.
  const midL2Pos = b.shore(-1, 408, 28, 16)
  const midL2 = sculptedHeadland(b, terrain, {
    center: midL2Pos, rx: 30, rz: 26, yaw: 0.3, seed: 97,
    lobes: [
      { lx: -2, lz: 0, rx: 20, rz: 17, h: 21, steep: 1.35 },
      { lx: 10, lz: 6, rx: 10, rz: 9, h: 10, steep: 1.2 },
    ],
    pads: [{ lx: -2, lz: 0, r: 10, blend: 7, y: 17.5 }],
    rings: 11, sectors: 24, lush: true,
  })
  const mL2Top = midL2.padWorld(0)
  harborBastion(b, atlas, mL2Top, 5.6, 13.5, terracotta)
  cypress(b, add(mL2Top, -7, 0, 4), 15)
  cypress(b, add(mL2Top, -5, -0.5, -7), 13.5)
  coastalPine(b, add(mL2Top, 7, -1, -4), 13, 0.5)
  oliveTree(b, add(mL2Top, 8, -1.5, 5), 10, 2.2)

  // LEFT BANK (d = 486): Natural Carved Limestone Grotto Waterfall #2 + Grounded Hilltop Chapel!
  const wf2Frame = trackFrameNear(b, 486)
  const wf2Lip = add(b.shore(-1, 486, 20, 42), 0, 38, 0)
  const wf2Heading = Math.atan2(wf2Frame.x - wf2Lip[0], wf2Frame.z - wf2Lip[2])
  const wf2Back: P = [
    wf2Lip[0] - Math.sin(wf2Heading) * 34,
    0,
    wf2Lip[2] - Math.cos(wf2Heading) * 34,
  ]
  const wf2Headland = sculptedHeadland(b, terrain, {
    center: wf2Back, rx: 52, rz: 48, yaw: wf2Heading, seed: 107,
    lobes: [
      { lx: -18, lz: -2, rx: 26, rz: 30, h: 50, steep: 1.50 },
      { lx: 18, lz: -4, rx: 26, rz: 30, h: 48, steep: 1.50 },
      { lx: 0, lz: -20, rx: 34, rz: 24, h: 52, steep: 1.38 },
    ],
    pads: [
      { lx: 0, lz: 12, r: 9, blend: 7, y: 37.8 },
      { lx: -18, lz: -8, r: 9.5, blend: 7, y: 45.5 },
    ],
    cove: { angle: Math.PI * 0.5, width: 0.46, depth: 0.28 },
    strata: 0.85, rings: 14, sectors: 30, lush: true,
  })
  const wf2At = frameAt(wf2Lip, wf2Heading)
  for (const s of [-1, 1]) {
    b.rock(wf2At(s * 9.5, -4, -3), 6.2, 8.5, 5.8, chalkWhite)
    b.rock(wf2At(s * 12.0, -16, -5), 7.8, 12.0, 6.8, travertine)
    b.rock(wf2At(s * 8.2, 2.2, -7), 5.2, 3.6, 5.2, limestone)
  }
  b.rock(wf2At(0, -3.2, -3.5), 7.5, 3.0, 4.5, travertine)
  coastalWaterfall(b, wf2Lip, wf2Heading, 11.5, 16)
  const wf2Chapel = wf2Headland.padWorld(1)
  coastalVilla(b, atlas, wf2Chapel, wf2Heading, 8.8, 6.8, 8.8, 0, {
    domeColor: cobaltDome,
    retainingH: groundedRetainingH(wf2Headland, wf2Chapel, wf2Heading, 8.8, 6.8, 16),
  })
  for (let i = 0; i < 14; i++) {
    const sx = i % 2 === 0 ? -1 : 1
    const lx = sx * b.rand(10, 26), lz = b.rand(-24, 10)
    const ty = wf2Headland.heightAt(lx, lz)
    if (ty < 20) continue
    const tp = wf2Headland.at(lx, ty - 1.8, lz)
    if (i % 3 === 0) coastalPine(b, tp, b.rand(12, 16), i)
    else if (i % 3 === 1) cypress(b, tp, b.rand(14, 19))
    else oliveTree(b, tp, b.rand(9.5, 12.5), i)
  }
  for (const sx of [-9, 9]) {
    const sy = wf2Headland.heightAt(sx, 14)
    if (sy > 15) shrubCluster(b, wf2Headland.at(sx, sy - 0.6, 14), 3.3, true)
  }

  // RIGHT BANK (d = 516): Dense 4-tier Monastery & Cliffside Village (fills 510m horizon!).
  positanoTownIsland(b, terrain, atlas, b.shore(1, 516, 48, 12), 1, 117, {
    rx: 50, rz: 48, tiers: 4, maxH: 34, campanile: true, detail: true,
  })

  // BAND 3 (Mid-Course Archipelago Horizon): Receding forested island towns on BOTH sides!
  recedingIslandTown(b, terrain, atlas, [265, 0, -370], 1, 201, 86, 78, 48)
  recedingIslandTown(b, terrain, atlas, [-245, 0, -385], -1, 209, 84, 76, 46)
  recedingIslandTown(b, terrain, atlas, [275, 0, -545], 1, 217, 88, 78, 50)
  recedingIslandTown(b, terrain, atlas, [-255, 0, -555], -1, 223, 86, 78, 48)

  sailboat(b, b.shore(-1, 392, 12, 10), 1.08, 0.42, saffron)
  sailboat(b, b.shore(1, 368, 12, 12), 1.12, -0.48, turquoise)
  sailboat(b, b.shore(1, 266, 12, 10), 0.96, -0.22, coral)
  sailboat(b, b.shore(1, 470, 12, 12), 1.02, -0.35, cerulean)

  flock(b, add(wf1Back, -38, 72, -12), 6)
  b.section()
  terrain.flush(b, 'Aqueduct gorge, crescent port and Capri villages')
  atlas.flush(b, 'Aqueduct gorge and Capri villages')

  // =========================================================================
  // ACT 3 (560 - 880 m, d = 505..795): SCULPTED LIMESTONE SEA-STACK ARCH,
  //   POSITANO WATERFRONT VILLAGES & WHITE MARBLE ACROPOLIS ARCHIPELAGO
  // =========================================================================

  // LEFT BAY (d = 590): Dramatic Sculpted Stratified Limestone Sea-Stack Arch!
  const archPos = b.shore(-1, 590, 34, 24)
  limestoneSeaArch(b, terrain, archPos, 32, 41, 0.42)

  // RIGHT BANK (d = 612): Dense 3-tier Amalfi Cliffside Village opposite Sea-Arch (fills 622m!).
  positanoTownIsland(b, terrain, atlas, b.shore(1, 612, 48, 12), 1, 131, {
    rx: 50, rz: 48, tiers: 3, maxH: 30, campanile: true, pier: true, detail: true,
  })

  // LEFT BAY (d = 656): Forested Cypress & Cobalt-Dome Islet bridging Sea-Arch to Windmill Town.
  const bridgeL3Pos = b.shore(-1, 656, 30, 18)
  const bridgeL3 = sculptedHeadland(b, terrain, {
    center: bridgeL3Pos, rx: 32, rz: 28, yaw: 0.45, seed: 139,
    lobes: [
      { lx: -3, lz: 0, rx: 21, rz: 18, h: 22, steep: 1.38 },
      { lx: 11, lz: -6, rx: 12, rz: 11, h: 12, steep: 1.25 },
    ],
    pads: [{ lx: -2, lz: 0, r: 11, blend: 7, y: 18.5 }],
    rings: 11, sectors: 24, lush: true,
  })
  const bL3Top = bridgeL3.padWorld(0)
  const bL3V1 = add(bL3Top, -2, 0, -2), bL3V2 = add(bL3Top, 5, -2.5, 6)
  coastalVilla(b, atlas, bL3V1, 1.35, 9.0, 7.2, 9.2, 4, { domeColor: aegeanDome, lantern: true, retainingH: groundedRetainingH(bridgeL3, bL3V1, 1.35, 9.0, 7.2, 4.0) })
  coastalVilla(b, atlas, bL3V2, 1.15, 7.8, 6.2, 7.2, 1, { awning: coral, retainingH: groundedRetainingH(bridgeL3, bL3V2, 1.15, 7.8, 6.2, 4.0) })
  cypress(b, add(bL3Top, -8, 0, 5), 16)
  cypress(b, add(bL3Top, 8, -1.5, -5), 14.5)
  coastalPine(b, add(bL3Top, -7, -0.5, -6), 13.5, 1.2)
  oliveTree(b, add(bL3Top, 4, -2, -9), 10.5, 2.2)

  // RIGHT CLIFFTOP (d = 716): White Marble Sun Rotunda & Classical Colonnade Acropolis!
  // Surrounded by cascading terraced whitewashed villas, lush cypress/olive gardens,
  // companion fortified town islands, and receding forested island towns (ZERO bald mountain blob!).
  const acropolisPos = b.shore(1, 716, 56, 10)
  const acropolis = sculptedHeadland(b, terrain, {
    center: acropolisPos, rx: 60, rz: 58, yaw: -0.18, seed: 149,
    lobes: [
      { lx: 6, lz: -2, rx: 40, rz: 38, h: 38, steep: 1.44 },
      { lx: -18, lz: 16, rx: 26, rz: 24, h: 21, steep: 1.3 },
      { lx: -18, lz: -18, rx: 24, rz: 22, h: 22, steep: 1.3 },
      { lx: 24, lz: 20, rx: 26, rz: 24, h: 26, steep: 1.35 },
    ],
    pads: [
      { lx: 4, lz: -2, r: 23, blend: 12, y: 34.0 },
      { lx: -18, lz: 16, r: 13, blend: 8, y: 17.5 },
      { lx: -16, lz: -18, r: 12, blend: 8, y: 18.5 },
    ],
    cove: { angle: 2.65, width: 0.44, depth: 0.22 },
    strata: 0.78, rings: 16, sectors: 34, lush: true,
  })
  marbleAcropolis(b, atlas, acropolis.padWorld(0), -1.32)
  const acroLowA = acropolis.padWorld(1), acroLowB = acropolis.padWorld(2)
  atlas.block(frameAt(add(acroLowA, -7, -9.5, 2), -1.25), 22, 9.8, 4.4, 15, 0.97)
  atlas.block(frameAt(add(acroLowB, -7, -9.5, -2), -1.55), 20, 9.8, 4.4, 15, 0.97)
  const acV1 = add(acroLowA, -2, 0, -3), acV2 = add(acroLowA, 6, 0, 5)
  const acV3 = add(acroLowB, -1, 0, 2), acV4 = add(acroLowB, 6, 0, -6)
  coastalVilla(b, atlas, acV1, -1.12, 9.2, 7.0, 9.2, 2, { awning: coral, pergola: true, lantern: true, retainingH: groundedRetainingH(acropolis, acV1, -1.12, 9.2, 7.0, 4.0) })
  coastalVilla(b, atlas, acV2, -1.45, 8.2, 6.4, 7.6, 0, { domeColor: cobaltDome, retainingH: groundedRetainingH(acropolis, acV2, -1.45, 8.2, 6.4, 4.0) })
  coastalVilla(b, atlas, acV3, -1.48, 9.0, 7.0, 9.4, 3, { awning: saffron, chimney: true, retainingH: groundedRetainingH(acropolis, acV3, -1.48, 9.0, 7.0, 4.0) })
  coastalVilla(b, atlas, acV4, -1.62, 8.2, 6.4, 8.0, 4, { domeColor: aegeanDome, retainingH: groundedRetainingH(acropolis, acV4, -1.62, 8.2, 6.4, 4.0) })
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.4
    const lx = 4 + Math.cos(a) * 34, lz = Math.sin(a) * 34
    const y = acropolis.heightAt(lx, lz)
    if (y > 8 && y < 31) {
      if (i % 3 === 0) cypress(b, acropolis.at(lx, y - 0.8, lz), b.rand(14, 19))
      else if (i % 3 === 1) coastalPine(b, acropolis.at(lx, y - 0.8, lz), b.rand(12, 16), a)
      else oliveTree(b, acropolis.at(lx, y - 0.8, lz), b.rand(10, 13), a)
    }
  }

  // RIGHT BANK (d = 814): Dense 4-tier Fortress Garrison Town bridging Acropolis to Sea-Fortress!
  positanoTownIsland(b, terrain, atlas, b.shore(1, 814, 52, 12), 1, 157, {
    rx: 52, rz: 50, tiers: 4, maxH: 34, campanile: true, pier: true, detail: true,
  })

  // LEFT BAY (d = 724): Aegean Windmill Village Island + Terraced Cottages!
  const millIsletPos = b.shore(-1, 724, 38, 14)
  const millIslet = sculptedHeadland(b, terrain, {
    center: millIsletPos, rx: 42, rz: 38, yaw: 0.35, seed: 163,
    lobes: [
      { lx: -2, lz: 0, rx: 28, rz: 24, h: 24, steep: 1.35 },
      { lx: 14, lz: -8, rx: 16, rz: 14, h: 13, steep: 1.2 },
    ],
    pads: [{ lx: -2, lz: 0, r: 14, blend: 8, y: 19.0 }],
    rings: 13, sectors: 28, lush: true,
  })
  const millTop = millIslet.padWorld(0)
  aegeanWindmill(b, add(millTop, 0, 0, -2), 1.18)
  const mV1 = add(millTop, -7, -1.2, 8), mV2 = add(millTop, 7, -1.5, 7), mV3 = add(millTop, -10, -1.8, -6)
  coastalVilla(b, atlas, mV1, 1.35, 8.6, 6.6, 7.6, 0, { domeColor: cobaltDome, lantern: true, retainingH: groundedRetainingH(millIslet, mV1, 1.35, 8.6, 6.6, 4.0) })
  coastalVilla(b, atlas, mV2, 1.05, 8.0, 6.2, 6.8, 7, { awning: coral, retainingH: groundedRetainingH(millIslet, mV2, 1.05, 8.0, 6.2, 4.0) })
  coastalVilla(b, atlas, mV3, 1.48, 8.2, 6.4, 8.2, 2, { chimney: true, retainingH: groundedRetainingH(millIslet, mV3, 1.48, 8.2, 6.4, 4.0) })
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    const lx = Math.cos(a) * 24, lz = Math.sin(a) * 22
    const y = millIslet.heightAt(lx, lz)
    if (y > 6) {
      if (i % 3 === 0) cypress(b, millIslet.at(lx, y - 0.8, lz), b.rand(13, 17))
      else if (i % 3 === 1) oliveTree(b, millIslet.at(lx, y - 0.8, lz), b.rand(9.5, 12.5), a)
      else coastalPine(b, millIslet.at(lx, y - 0.8, lz), b.rand(11, 15), a)
    }
  }

  // LEFT BANK (d = 824): Dense 4-tier Positano & Cobalt-Chapel Town (fills 846m!).
  positanoTownIsland(b, terrain, atlas, b.shore(-1, 824, 50, 12), -1, 179, {
    rx: 50, rz: 48, tiers: 4, maxH: 34, campanile: true, pier: true, detail: true,
  })

  // BAND 3 (Acropolis & Sea-Arch Archipelago Horizon): Receding forested island towns!
  recedingIslandTown(b, terrain, atlas, [275, 0, -720], 1, 241, 88, 80, 48)
  recedingIslandTown(b, terrain, atlas, [-255, 0, -730], -1, 251, 86, 78, 46)
  recedingIslandTown(b, terrain, atlas, [265, 0, -885], 1, 263, 86, 78, 48)
  recedingIslandTown(b, terrain, atlas, [-245, 0, -895], -1, 271, 84, 76, 46)

  sailboat(b, b.shore(-1, 654, 12, 12), 1.18, 0.48, coral)
  sailboat(b, b.shore(1, 660, 12, 14), 1.06, -0.38, saffron)
  sailboat(b, b.shore(-1, 766, 12, 14), 1.22, 0.24, cerulean)
  sailboat(b, b.shore(1, 764, 12, 14), 1.02, -0.52, turquoise)

  flock(b, add(acropolisPos, -30, 54, -26), 6)
  b.section()
  terrain.flush(b, 'Sea-stack arch, Acropolis and receding village islands')
  atlas.flush(b, 'Sea-stack arch and marble Acropolis')

  // =========================================================================
  // ACT 4 (880 - 1,120+ m, d = 795..1025 + FINISH RUNOUT d = 1085..1400):
  //   HARBOR SEA-FORTRESS GATE, TIERED HARBOR PALAZZI, HERO THREE-MASTED GALLEON,
  //   GRAND SUNLIT ACROPOLIS CITADEL ISLAND & RECEDING ARCHIPELAGO TOWNS
  // =========================================================================

  // RIGHT BANK (d = 918): Historic Ochre-Limestone Harbor Sea-Fortress + Garrison Village!
  const fortPos = b.shore(1, 918, 50, 12)
  const fortIsland = sculptedHeadland(b, terrain, {
    center: fortPos, rx: 54, rz: 50, yaw: -0.22, seed: 197,
    lobes: [
      { lx: 2, lz: 0, rx: 34, rz: 32, h: 24, steep: 1.42 },
      { lx: 22, lz: -14, rx: 26, rz: 24, h: 31, steep: 1.35 },
      { lx: 20, lz: 18, rx: 22, rz: 20, h: 24, steep: 1.32 },
    ],
    pads: [
      { lx: 0, lz: 0, r: 20, blend: 10, y: 18.5 },
      { lx: 22, lz: -14, r: 12, blend: 8, y: 27.5 },
    ],
    rings: 14, sectors: 32, lush: true,
  })
  seaFortress(b, atlas, fortIsland.padWorld(0), -1.35)
  const fortBack = fortIsland.padWorld(1)
  const fortV1 = add(fortBack, 0, 0, -2), fortV2 = add(fortBack, 4, -2, 10)
  coastalVilla(b, atlas, fortV1, -1.38, 9.6, 7.2, 10.4, 2, { chimney: true, retainingH: groundedRetainingH(fortIsland, fortV1, -1.38, 9.6, 7.2, 4.5) })
  coastalVilla(b, atlas, fortV2, -1.52, 8.8, 7.0, 9.0, 0, { domeColor: cobaltDome, retainingH: groundedRetainingH(fortIsland, fortV2, -1.52, 8.8, 7.0, 4.5) })
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2
    const lx = 8 + Math.cos(a) * 32, lz = Math.sin(a) * 30
    const y = fortIsland.heightAt(lx, lz)
    if (y > 7 && Math.hypot(lx, lz) > 19) {
      if (i % 3 === 0) cypress(b, fortIsland.at(lx, y - 0.8, lz), b.rand(14, 19))
      else if (i % 3 === 1) coastalPine(b, fortIsland.at(lx, y - 0.8, lz), b.rand(12, 16), a)
      else oliveTree(b, fortIsland.at(lx, y - 0.8, lz), b.rand(10, 13), a)
    }
  }
  boardwalkPier(b, atlas, add(fortPos, -24, 0, 22), add(fortPos, -44, 0, 28))

  // LEFT BANK (d = 930): Dense 4-tier Harbor Palazzi & Quayside Promenade + Curved Breakwater!
  const palazziPos = b.shore(-1, 930, 50, 12)
  positanoTownIsland(b, terrain, atlas, palazziPos, -1, 211, {
    rx: 54, rz: 54, tiers: 4, maxH: 34, campanile: true, pier: false, detail: true,
  })
  curvedBreakwater(b, atlas, add(palazziPos, 32, 0, -24), 26, 2.8, 1.35, 5.0)

  // Outer harbor approach town islands framing the final straight before FINISH (d = 1016).
  positanoTownIsland(b, terrain, atlas, b.shore(-1, 1018, 44, 20), -1, 221, {
    rx: 46, rz: 42, tiers: 3, maxH: 26, bastion: true, detail: true,
  })
  positanoTownIsland(b, terrain, atlas, b.shore(1, 1015, 44, 20), 1, 223, {
    rx: 46, rz: 42, tiers: 3, maxH: 27, campanile: true, detail: true,
  })

  sailboat(b, b.shore(-1, 868, 12, 14), 1.10, 0.35, saffron)
  sailboat(b, b.shore(1, 978, 12, 14), 1.04, -0.40, coral)
  sailboat(b, b.shore(-1, 982, 12, 14), 1.08, 0.44, turquoise)

  // BAND 3 (Harbor Strait Flanks): Receding forested island towns!
  recedingIslandTown(b, terrain, atlas, [255, 0, -1065], 1, 301, 86, 78, 48)
  recedingIslandTown(b, terrain, atlas, [-245, 0, -1075], -1, 311, 86, 78, 46)

  // FINISH RUNOUT: Crystal-clear sightline straight through FINISH to Hero Galleon,
  // flanked by twin harbor bastion capes, grand Acropolis Citadel Island & receding village islands!
  const place = destination(b)
  heroGalleon(b, place(0, 0, 114), 0.16)

  for (const s of [-1, 1]) {
    const capeEnd = place(s * 88, 0, 122)
    const flank = sculptedHeadland(b, terrain, {
      center: capeEnd, rx: 42, rz: 38, yaw: s * -0.28, seed: s < 0 ? 227 : 239,
      lobes: [
        { lx: s * 4, lz: -2, rx: 27, rz: 25, h: 27, steep: 1.38 },
        { lx: -s * 12, lz: 10, rx: 16, rz: 16, h: 14, steep: 1.22 },
      ],
      pads: [{ lx: s * 2, lz: -2, r: 14, blend: 9, y: 23.0 }],
      rings: 13, sectors: 28, lush: true,
    })
    const flankTop = flank.padWorld(0)
    harborBastion(b, atlas, flankTop, 7.6, 16.5, s < 0 ? terracotta : copperDome)
    const flV = add(flankTop, -s * 12, -9.5, 11)
    coastalVilla(b, atlas, flV, s * -0.9, 8.4, 6.6, 8.2, s < 0 ? 1 : 4, {
      awning: s < 0 ? coral : cerulean, retainingH: groundedRetainingH(flank, flV, s * -0.9, 8.4, 6.6, 4.0),
    })
    cypress(b, add(flankTop, -s * 11, 0, 4), 16)
    cypress(b, add(flankTop, s * 11, -1, 6), 15)
    coastalPine(b, add(flankTop, s * 10, 0, -9), 14.5, s > 0 ? 2.4 : 0.6)
    oliveTree(b, add(flankTop, -s * 9, -1, -8), 11, 1.5)
    shrubCluster(b, add(flankTop, -s * 8, 0.2, -5), 3.8, true)
  }

  // GRAND SUNLIT ACROPOLIS CITADEL ISLAND directly behind the Galleon (d = 152..278 ahead of finish!).
  // Densely terraced with 18 cascading whitewashed/ochre villas, cobalt domes, twin campaniles & 36 trees!
  const citadelCenter = place(0, 0, 224)
  const citadel = sculptedHeadland(b, terrain, {
    center: citadelCenter, rx: 148, rz: 70, yaw: 0.04, seed: 257,
    lobes: [
      { lx: 0, lz: -6, rx: 72, rz: 48, h: 66, steep: 1.38 },
      { lx: -78, lz: 6, rx: 56, rz: 40, h: 50, steep: 1.34 },
      { lx: 76, lz: 8, rx: 58, rz: 42, h: 54, steep: 1.35 },
      { lx: -44, lz: 26, rx: 40, rz: 26, h: 30, steep: 1.26 },
      { lx: 46, lz: 24, rx: 40, rz: 26, h: 28, steep: 1.26 },
    ],
    pads: [
      { lx: 0, lz: -4, r: 28, blend: 16, y: 58.0 },
      { lx: -50, lz: 20, r: 17, blend: 10, y: 29.0 },
      { lx: 50, lz: 18, r: 17, blend: 10, y: 27.5 },
      { lx: -84, lz: 4, r: 16, blend: 10, y: 42.0 },
      { lx: 82, lz: 6, r: 16, blend: 10, y: 44.0 },
    ],
    cove: { angle: Math.PI * 0.5, width: 0.42, depth: 0.16 },
    strata: 0.85, rings: 16, sectors: 38, lush: true,
  })

  // Crowning Citadel Keep, Marble Dome Basilica & Twin Bell Towers!
  const sumTop = citadel.padWorld(0)
  b.terrace(add(sumTop, 0, -1.2, 0), 27, 23, 3.2, limestone, travertine, 16, 0.03)
  atlas.block(frameAt(add(sumTop, 0, 1.6, 0), 0), 28, 14.5, 16, 11, 0.98)
  atlas.block(frameAt(add(sumTop, 0, 1.6, 8.4), 0), 24, 11.5, 2.0, 15, 0.99)
  b.cone(add(sumTop, 0, 15.8, 0), 10.0, 5.4, 9.6, marbleWhite, 16)
  b.dome(add(sumTop, 0, 21.0, 0), 9.8, 10.2, cobaltDome, 5, 16)
  b.cone(add(sumTop, 0, 31.0, 0), 1.5, 2.6, 0.1, gold, 8)
  b.glow.rock(add(sumTop, 0, 18.0, 9.2), 2.4, 2.8, 1.4, 0xffdc80)
  for (const sx of [-17, 17]) {
    campanile(b, atlas, add(sumTop, sx, 1.6, 2), 0, 24)
    cypress(b, add(sumTop, sx * 1.45, 0.5, 6), 20)
  }

  // Dense multi-tier Mediterranean village wings cascading across BOTH sides of the Citadel!
  const citW = citadel.padWorld(1), citE = citadel.padWorld(2)
  const citUpperW = citadel.padWorld(3), citUpperE = citadel.padWorld(4)
  atlas.block(frameAt(add(citW, 0, -9.5, 12), 0.1), 36, 10.0, 4.5, 15, 0.97)
  atlas.block(frameAt(add(citE, 0, -9.5, 12), -0.1), 36, 10.0, 4.5, 15, 0.97)
  for (const [base, dir] of [[citW, -1], [citE, 1]] as Array<[P, number]>) {
    const c1 = add(base, -11, 0, 1), c2 = add(base, 0, 0, 4), c3 = add(base, 11, 0, 1)
    coastalVilla(b, atlas, c1, dir * -0.14, 10.6, 8.0, 12.0, dir < 0 ? 0 : 3, { domeColor: cobaltDome, lantern: true, retainingH: groundedRetainingH(citadel, c1, dir * -0.14, 10.6, 8.0, 4.5) })
    coastalVilla(b, atlas, c2, dir * -0.05, 10.2, 7.6, 11.2, dir < 0 ? 2 : 5, { awning: coral, chimney: true, retainingH: groundedRetainingH(citadel, c2, dir * -0.05, 10.2, 7.6, 4.5) })
    coastalVilla(b, atlas, c3, dir * 0.12, 10.4, 7.8, 11.6, dir < 0 ? 4 : 1, { domeColor: aegeanDome, retainingH: groundedRetainingH(citadel, c3, dir * 0.12, 10.4, 7.8, 4.5) })
  }
  for (const [upper, dir] of [[citUpperW, -1], [citUpperE, 1]] as Array<[P, number]>) {
    const u1 = add(upper, -7, 0, 2), u2 = add(upper, 6, 0, -2)
    coastalVilla(b, atlas, u1, dir * -0.18, 10.8, 8.2, 12.2, dir < 0 ? 1 : 0, { domeColor: dir < 0 ? aegeanDome : cobaltDome, retainingH: groundedRetainingH(citadel, u1, dir * -0.18, 10.8, 8.2, 5.0) })
    coastalVilla(b, atlas, u2, dir * 0.10, 10.0, 7.6, 11.4, dir < 0 ? 3 : 2, { chimney: true, retainingH: groundedRetainingH(citadel, u2, dir * 0.10, 10.0, 7.6, 5.0) })
    campanile(b, atlas, add(upper, dir * 13, 0, -4), 0, 23)
  }
  // Blanket the entire Citadel hillside with 38 dense Mediterranean cypresses, pines & olive trees!
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * TAU + 0.15
    const rScale = 0.28 + 0.56 * ((i * 29 + 17) % 100) / 100
    const lx = Math.cos(a) * 136 * rScale
    const lz = Math.sin(a) * 62 * rScale
    if (Math.hypot(lx, lz + 4) < 26) continue
    const y = citadel.heightAt(lx, lz)
    if (y > 8) {
      const tp = citadel.at(lx, y - 1.0, lz)
      if (i % 3 === 0) cypress(b, tp, b.rand(15, 22))
      else if (i % 3 === 1) coastalPine(b, tp, b.rand(13, 18), a)
      else oliveTree(b, tp, b.rand(10.5, 14), a)
    }
  }

  // BAND 3 FINALE: Receding forested & whitewashed island towns framing the sunlit horizon
  // cleanly behind the Citadel wings (ZERO giant bald smooth mountain blobs!).
  recedingIslandTown(b, terrain, atlas, place(-195, 0, 295), -1, 401, 92, 76, 52)
  recedingIslandTown(b, terrain, atlas, place(205, 0, 305), 1, 409, 94, 78, 54)
  recedingIslandTown(b, terrain, atlas, place(-95, 0, 355), -1, 419, 86, 72, 48)
  recedingIslandTown(b, terrain, atlas, place(105, 0, 360), 1, 431, 88, 74, 50)

  flock(b, place(-22, 62, 108), 7)
  flock(b, place(28, 56, 146), 6)

  b.section()
  terrain.flush(b, 'Harbor fortress, citadel and finish archipelago')
  atlas.flush(b, 'Harbor fortress and sunlit citadel')
}

export const sunsetBayWorld: MapWorld = {
  palette: {
    zenith: 0x166ec8, horizon: 0xffc688, haze: 0xbdd8ea, light: 0xffd697,
    deep: 0x0c598c, shoal: 0x32d6df, accent: 0xff5925, pad: 0x00c5e0,
    dark: false, elevation: .149, azimuth: .07,
  },
  fogDensity: .0026,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    landscape: { position: [-18, 15.5, 22], narrowX: 6, yaw: -.18, narrowYaw: -.14, pitch: -.22, mirrorByBank: false },
    portrait: { position: [-18, 19, 44], yaw: -.36, pitch: -.20, fov: 14 },
  },
  graphics: { bloomStrength: 0.17, sunScatter: 0.34, wrapDiffuse: 0.46, warmShadow: 0.25 },
  surfaceFinish: 'coast',
  buildScenery: buildSunsetBay,
}
