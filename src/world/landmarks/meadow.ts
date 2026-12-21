import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { flock } from './island'
import { Pastoral, type At } from './pastoral'
import { meadowCrossings } from '../../game/goldenFields'

// High-contrast golden-hour Tuscan countryside palette: cooler cream limestone,
// deep rust terracotta, dark emerald cypresses and rich sage-olive hills.
const limestone = 0xeee4cc, cream = 0xfaf4e4, sandstone = 0xcfb993, weathered = 0xa39072, darkStone = 0x7a6a54
const terracotta = 0xb84622, rust = 0x993419, ochre = 0xdc9b2e
const oak = 0x5d371e, darkOak = 0x3b2212, cedar = 0x7a4a2a, iron = 0x2d2927, bronze = 0xc49232
const bark = 0x523620, barkDark = 0x3a2414, oliveBark = 0x6b5f50, gold = 0xffca3a
const waterTint = 0x2ea8a0, waterLight = 0x74e8db
const roofTiles = [8, 9, 10]
const hayTints = [0xe8b942, 0xd9a12c, 0xf2cb5c]
const buntingColors = [0xd43b26, 0xffc43d, 0xfaf4e2, 0x2b6e39, 0x32659c]
const wheatPalette = [0xf0c143, 0xe0a52c, 0xf7d665, 0xcf8e20, 0xe8c448, 0xc4821c]
const reedPalette = [0x386828, 0x4b7b2f, 0x608c35]
const cypressGreens = [0x13381d, 0x1d4d25, 0x2a612d, 0x3f7835]
const oliveLeafTints = [0x3f5f2c, 0x57753b, 0x728c50]
const canopyOliveDark = [0x264b1f, 0x305823, 0x3a6427]
const canopyOliveMid = [0x4c782b, 0x608b31, 0x769a37]
const canopyOliveTop = [0x9eb23d, 0xc4a531, 0xddb43a]
const canopyGoldDark = [0x9a6216, 0xb0751c, 0x7a7e24]
const canopyGoldMid = [0xd69622, 0xe8ae2e, 0xf2be3a]
const canopyGoldTop = [0xffd85e, 0xffe47d, 0xf7c948]

type RotorSpec = {
  hub: P
  radius: number
  roll: number
  speed: number
}

type HillKind = 'wheat' | 'olive' | 'vineyard'

function basis(p: P, yaw: number): At {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => add(p, c * x - s * z, y, s * x + c * z)
}

function block(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
  const a = at(x - w * 0.5, y, z - d * 0.5), c = at(x + w * 0.5, y, z - d * 0.5)
  const e = at(x + w * 0.5, y, z + d * 0.5), f = at(x - w * 0.5, y, z + d * 0.5)
  const top = (v: P) => add(v, 0, h, 0)
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, top(v), top(u), tint, 0.78, 1)
  b.quad(top(a), top(c), top(e), top(f), tint)
}

function panel(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, tint: number) {
  b.quad(at(x - w * 0.5, y, z), at(x + w * 0.5, y, z), at(x + w * 0.5, y + h, z), at(x - w * 0.5, y + h, z), tint, 0.84, 1)
}

// Matches the winding country millbrook center in atmosphere.ts (p.y is world Z).
function creekCenter(z: number) {
  return Math.sin(z * 0.0075) * 34 + Math.cos(z * 0.019) * 14
}

// Verify a world point plus its footprint radius stays clear of every track bend.
function isClear(b: Landscape, p: P, radius: number) {
  for (const f of b.route) {
    const span = f.width + radius + 4.5
    const dx = p[0] - f.x, dz = p[2] - f.z
    if (dx * dx + dz * dz < span * span) return false
  }
  return true
}

// Lookup nearest course X along a given world Z (distance = -Z) for valley floor placement.
function routeXAt(b: Landscape, d: number) {
  const z = -d
  let bestX = 0
  let bestDz = Infinity
  for (const f of b.route) {
    const dz = Math.abs(f.z - z)
    if (dz < bestDz) {
      bestDz = dz
      bestX = f.x
    }
  }
  return bestX
}

// Broad, multi-ridge Tuscan hillside with 10-14 radial facets, gentle shoulders
// and elliptical planform so hills read as sweeping agricultural ridges rather
// than steep isolated hemispheres.
function ridgeHill(
  b: Landscape, p: P, rx: number, h: number, kind: HillKind = 'wheat',
  n = 12, aspectZ = 1, yaw = 0,
): P {
  const strata: Record<HillKind, [number, number, number]> = {
    wheat: [0x9c671a, 0xcf9426, 0xebc049],
    olive: [0x3d5e24, 0x577c2c, 0x7b9838],
    vineyard: [0x5d4a29, 0x426d27, 0x6f8e34],
  }
  const [baseTint, midTint, topTint] = strata[kind]
  const profile: Array<[number, number, number, number]> = [
    [1.0, -2.8, 0, 0.56],
    [0.92, h * 0.26, baseTint, 0.84],
    [0.78, h * 0.62, midTint, 0.96],
    [0.64, h * 0.90, topTint, 1.06],
    [0.50, h, topTint, 1.13],
  ]

  const phase = b.rand(0, TAU)
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw)
  const rz = rx * aspectZ
  const shape = Array.from({ length: n }, (_, i) => ({
    radius: b.rand(0.88, 1.06),
    angle: phase + TAU / n * (i + b.rand(-0.12, 0.12)),
    facet: b.rand(0.86, 1.08),
  }))

  let previous: P[] = []
  for (let j = 0; j < profile.length; j++) {
    const [rad, y, tint, brightness] = profile[j]
    const ring = shape.map(v => {
      const a = v.angle + b.rand(-0.035, 0.035)
      const rScale = rad * (v.radius + b.rand(-0.024, 0.024))
      const lx = Math.cos(a) * rx * rScale
      const lz = Math.sin(a) * rz * rScale
      const dy = j === profile.length - 1 ? 0 : b.rand(-0.04, 0.04) * Math.max(y, 0)
      return add(p, lx * cosY - lz * sinY, y + dy, lx * sinY + lz * cosY)
    })
    if (j) {
      const bottom = profile[j - 1][3]
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, light = shape[i].facet
        b.quad(previous[i], previous[k], ring[k], ring[i], tint, bottom * light, brightness * light)
      }
    }
    previous = ring
  }
  const [, height, color, value] = profile.at(-1)!
  const center = add(p, 0, height, 0)
  for (let i = 0; i < n; i++) {
    b.tri(previous[i], previous[(i + 1) % n], center, color, value * shape[i].facet, value, value)
  }
  return center
}

// Refined wrought-iron hanging lantern with thin cord, bronze cap, warm glass core and finial.
function hangingLantern(b: Landscape, anchor: P, drop: number, scale = 1) {
  const capTop = add(anchor, 0, -drop, 0)
  const cordR = Math.min(0.11, Math.max(0.055, 0.055 * scale))
  b.pole(anchor, capTop, cordR, iron)
  b.cone(add(capTop, 0, -0.42 * scale, 0), 0.56 * scale, 0.44 * scale, 0.07 * scale, iron, 6)
  b.glow.cone(add(capTop, 0, -1.24 * scale, 0), 0.28 * scale, 0.84 * scale, 0.34 * scale, 0xffdc78, 6)
  b.cone(add(capTop, 0, -1.24 * scale, 0), 0.34 * scale, -0.34 * scale, 0.04 * scale, iron, 6)
}

// GPU-animated slender swaying golden wheat stalks, brookside reeds and wildflowers.
// Flushed in distance sections so the frustum skips fields behind the rider.
class WheatField {
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []
  private tints = new Map<number, Color>()

  private material = new ShaderMaterial({
    side: DoubleSide,
    fog: true,
    vertexColors: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), clock: { value: 0 } },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float clock;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vGust;
      void main() {
        vUv = uv;
        vTint = color;
        float g1 = sin(position.x * 0.048 + position.z * 0.038 - clock * 2.25);
        float g2 = sin(position.x * 0.11 - position.z * 0.08 - clock * 3.4);
        float gust = g1 + 0.45 * g2;
        vGust = gust;
        float bend = uv.y * uv.y;
        vec3 pos = position;
        pos.x += gust * bend * 0.88 + 0.18 * bend;
        pos.z += (g1 * 0.5 - g2 * 0.32) * bend * 0.64;
        pos.y -= abs(gust) * bend * 0.22;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vGust;
      void main() {
        float root = mix(0.42, 1.0, smoothstep(0.0, 0.32, vUv.y));
        float ear = smoothstep(0.58, 0.88, vUv.y);
        float crest = smoothstep(-0.22, 1.15, vGust);
        vec3 strawBase = mix(vTint * vec3(0.76, 0.84, 0.55), vTint, smoothstep(0.08, 0.48, vUv.y));
        vec3 col = strawBase * root;
        vec3 warmEar = max(vTint * 1.22, vec3(0.98, 0.83, 0.36));
        col = mix(col, warmEar, ear * (0.34 + 0.36 * crest));
        col += vec3(0.14, 0.09, 0.02) * ear * crest;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })

  private colorOf(hex: number) {
    let c = this.tints.get(hex)
    if (!c) {
      c = new Color(hex)
      this.tints.set(hex, c)
    }
    return c
  }

  private tri(a: P, b: P, c: P, ua: [number, number], ub: [number, number], uc: [number, number], tint: Color) {
    this.xyz.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1])
    this.rgb.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
  }

  // Cluster of 5 tall, slender arched wheat stalks with distinct nodding grain ears,
  // plus an occasional vibrant scarlet poppy or cobalt cornflower bloom.
  tuft(center: P, scale: number, yaw: number, hex: number, bloomHex = 0, stalks = 5) {
    const tint = this.colorOf(hex)
    const earTint = this.colorOf(hex === 0x386828 || hex === 0x4b7b2f || hex === 0x608c35 ? hex : 0xf6ce52)

    for (let i = 0; i < stalks; i++) {
      const a = yaw + i * (TAU / stalks) + ((i * 19) % 7) * 0.08
      const ca = Math.cos(a), sa = Math.sin(a)
      // Spread roots organically in a compact clump so stalks cross gracefully.
      const spread = (0.28 + (i % 3) * 0.24) * (scale * 0.24)
      const root = add(center, ca * spread, -0.18, sa * spread)
      const sh = scale * (0.86 + ((i * 37) % 5) * 0.065)
      // Slender tapered stem (0.15-0.23 m base -> 0.10-0.16 m grain ear shoulder).
      const w0 = Math.max(0.14, scale * 0.048)
      const w1 = Math.max(0.10, scale * 0.036)
      // Twist each blade slightly so crossing stalks read from every viewing angle.
      const ba = a + 0.95 + (i % 2) * 0.72
      const bx = Math.cos(ba), bz = Math.sin(ba)
      const lean = scale * (0.24 + (i % 3) * 0.08)

      const bL = add(root, -bx * w0, 0, -bz * w0)
      const bR = add(root, bx * w0, 0, bz * w0)
      const mL = add(root, -bx * w1 + ca * lean * 0.45, sh * 0.64, -bz * w1 + sa * lean * 0.45)
      const mR = add(root, bx * w1 + ca * lean * 0.45, sh * 0.64, bz * w1 + sa * lean * 0.45)
      const earTip = add(root, ca * lean * 1.25, sh, sa * lean * 1.25)

      this.tri(bL, bR, mR, [0, 0], [1, 0], [1, 0.64], tint)
      this.tri(bL, mR, mL, [0, 0], [1, 0.64], [0, 0.64], tint)
      this.tri(mL, mR, earTip, [0.15, 0.64], [0.85, 0.64], [0.5, 1], earTint)
    }

    if (bloomHex) {
      const bc = this.colorOf(bloomHex)
      const r = Math.min(0.42, scale * 0.105)
      const by = scale * 0.62
      const ca = Math.cos(yaw + 0.8), sa = Math.sin(yaw + 0.8)
      const ox = Math.cos(yaw + 2.1) * scale * 0.14
      const oz = Math.sin(yaw + 2.1) * scale * 0.14
      const p0 = add(center, ox - ca * r, by, oz - sa * r)
      const p1 = add(center, ox + ca * r, by, oz + sa * r)
      const p2 = add(center, ox, by + r * 1.1, oz)
      const p3 = add(center, ox, by - r * 0.75, oz)
      this.tri(p0, p1, p2, [0.2, 0.62], [0.8, 0.62], [0.5, 0.84], bc)
      this.tri(p0, p3, p1, [0.2, 0.62], [0.5, 0.48], [0.8, 0.62], bc)
    }
  }

  // Blanket a meadow bank or terrace with overlapping wind-swayed wheat clusters.
  patch(
    b: Landscape, center: P, spreadX: number, spreadZ: number, count: number,
    scaleLo: number, scaleHi: number, underRamp = false,
  ) {
    for (let i = 0; i < count; i++) {
      const p = add(center, b.rand(-spreadX, spreadX), 0, b.rand(-spreadZ, spreadZ))
      const sc = b.rand(scaleLo, scaleHi)
      if (!underRamp && !isClear(b, p, sc * 0.45 + 2.2)) continue
      // Respect the winding valley millbrook: skip water, line banks with reeds.
      const creekDist = Math.abs(p[0] - creekCenter(p[2]))
      if (p[1] < 1.5 && creekDist < 9.5) continue
      const isReed = p[1] < 1.5 && creekDist < 16.5
      const r = b.rand()
      const bloom = isReed ? 0 : r < 0.18 ? 0xe82a20 : r < 0.29 ? 0x2f6be6 : 0
      const hex = isReed ? b.pick(reedPalette) : b.pick(wheatPalette)
      this.tuft(p, sc, b.rand(0, TAU), hex, bloom, 5)
    }
  }

  // Continuous low-lying wheat-field carpet spanning the valley floor right under
  // the elevated ramp (all stalks stay <= 5.2 m, well below the >= 10.7 m corridor floor).
  valleySpan(b: Landscape, dStart: number, dEnd: number, step = 19, perSlice = 16) {
    for (let d = dStart; d <= dEnd; d += step) {
      const cx = routeXAt(b, d)
      const inVillage = d > 1220 && d < 1630
      for (let i = 0; i < perSlice; i++) {
        const x = cx + b.rand(-40, 40)
        const z = -(d + b.rand(-step * 0.52, step * 0.52))
        // Leave cobblestone village lanes open in the village center.
        if (inVillage && Math.abs(x - cx) < 22) continue
        const creekDist = Math.abs(x - creekCenter(z))
        if (creekDist < 9.5) continue
        const isReed = creekDist < 16.5
        const sc = isReed ? b.rand(2.8, 4.1) : b.rand(3.0, 4.7)
        const r = b.rand()
        const bloom = isReed ? 0 : r < 0.19 ? 0xe82a20 : r < 0.30 ? 0x2f6be6 : 0
        const hex = isReed ? b.pick(reedPalette) : b.pick(wheatPalette)
        this.tuft([x, 0, z], sc, b.rand(0, TAU), hex, bloom, 5)
      }
    }
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Golden wheat'
    mesh.userData.flow = (time: number) => { this.material.uniforms.clock.value = time }
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}

// Sculpted colossal ancient oak / world-tree (50 m to 128 m tall) with flared
// buttress roots, curved fluted trunk, organic multi-scale 3-tone leaf clusters,
// delicate hanging vines and crafted wrought-iron lanterns on hero trees.
function giantTree(b: Landscape, p: P, h: number, hero = false, golden = false) {
  const darkLeaves = golden ? canopyGoldDark : canopyOliveDark
  const midLeaves = golden ? canopyGoldMid : canopyOliveMid
  const topLeaves = golden ? canopyGoldTop : canopyOliveTop
  const baseR = h * (golden ? 0.092 : 0.082)
  const midR = baseR * 0.62
  const topR = baseR * 0.42
  const trunkH = h * (golden ? 0.60 : 0.56)
  const leanX = b.rand(-h * 0.028, h * 0.028)
  const leanZ = b.rand(-h * 0.028, h * 0.028)

  // Flared buttress roots gripping the earth.
  const roots = golden ? 7 : hero ? 6 : 4
  const rootPhase = b.rand(0, TAU)
  for (let i = 0; i < roots; i++) {
    const a = rootPhase + i * TAU / roots + b.rand(-0.2, 0.2)
    const foot = radial(p, baseR * b.rand(1.5, 2.0), -2.5, a)
    const knee = radial(p, baseR * 0.62, trunkH * 0.27, a)
    b.cone(foot, baseR * 0.46, trunkH * 0.34, baseR * 0.18, i % 2 ? bark : barkDark, 5, knee[0] - foot[0], knee[2] - foot[2], false)
  }

  // Two-stage curved fluted trunk.
  const s1 = add(p, leanX * 0.4, trunkH * 0.46, leanZ * 0.4)
  const s2 = add(p, leanX, trunkH, leanZ)
  const segs = hero || golden ? 8 : 6
  b.cone(add(p, 0, -2.5, 0), baseR * 1.15, trunkH * 0.46 + 2.5, midR, bark, segs, leanX * 0.4, leanZ * 0.4, false)
  b.cone(s1, midR, trunkH * 0.54, topR, barkDark, segs, leanX * 0.6, leanZ * 0.6, false)

  // Sweeping arched primary boughs broken into multi-scale organic leaf puffs.
  const boughs = golden ? 8 : hero ? 7 : 5
  const boughPhase = b.rand(0, TAU)
  for (let i = 0; i < boughs; i++) {
    const a = boughPhase + i * TAU / boughs + b.rand(-0.18, 0.18)
    const reach = h * b.rand(0.28, golden ? 0.41 : 0.38)
    const rise = h * b.rand(0.16, 0.28)
    const start = add(s2, 0, -h * b.rand(0.03, 0.10), 0)
    const elbow = radial(start, reach * 0.56, rise * 0.72, a)
    const tip = radial(start, reach, rise, a)
    b.pole(start, elbow, topR * 0.54, bark, 0.7)
    b.pole(elbow, tip, topR * 0.36, barkDark, 0.45)

    // Smaller overlapping organic leaf puffs instead of flat hexagonal pancakes.
    const r = h * b.rand(0.082, 0.118)
    // Shaded lower foliage base under the outer bough.
    b.rock(add(tip, 0, -r * 0.18, 0), r * 1.02, r * 0.72, r * 0.96, darkLeaves[i % darkLeaves.length])
    // Rich mid-canopy lobe offset outward and slightly up.
    b.rock(radial(tip, r * 0.52, r * 0.32, a + 0.45), r * 0.92, r * 0.74, r * 0.88, midLeaves[i % midLeaves.length])
    // Sunlit upper crown tuft catching golden-hour light.
    b.rock(radial(tip, r * 0.24, r * 0.72, a - 0.35), r * 0.74, r * 0.62, r * 0.72, topLeaves[i % topLeaves.length])

    if (hero || golden) {
      const sub = radial(elbow, reach * 0.32, rise * 0.55, a + 0.52)
      b.pole(elbow, sub, topR * 0.22, bark, 0.4)
      b.rock(sub, r * 0.86, r * 0.68, r * 0.84, midLeaves[(i + 1) % midLeaves.length])
      b.rock(add(sub, 0, r * 0.52, 0), r * 0.64, r * 0.54, r * 0.62, topLeaves[(i + 2) % topLeaves.length])

      // Delicate tapered hanging harvest vines with tiny leaf clusters.
      const vineTop = add(elbow, 0, -r * 0.12, 0)
      const vineLen = h * b.rand(0.08, 0.15)
      const vineMid = add(vineTop, b.rand(-1.2, 1.2), -vineLen * 0.55, b.rand(-1.2, 1.2))
      const vineEnd = add(vineMid, b.rand(-1.0, 1.0), -vineLen * 0.45, b.rand(-1.0, 1.0))
      const vineTint = golden ? 0xdfb43c : 0x56822f
      b.pole(vineTop, vineMid, Math.min(0.14, h * 0.0024), vineTint, 0.7)
      b.pole(vineMid, vineEnd, Math.min(0.10, h * 0.0017), vineTint, 0.3)
      b.rock(vineMid, 0.65, 0.75, 0.65, vineTint)

      // Crafted wrought-iron hanging lantern beneath alternate boughs.
      if (i % 2 === 0) {
        const lanAnchor = radial(start, reach * 0.62, rise * 0.56, a)
        hangingLantern(b, lanAnchor, h * 0.042, Math.min(2.2, Math.max(1.15, h * 0.020)))
      }
    }
  }

  // Organic multi-lobe upper sunlit crown dome (cluster of varied puffs).
  const crown = add(s2, 0, h * 0.25, 0)
  const cR = h * (golden ? 0.18 : 0.15)
  b.rock(crown, cR * 1.12, cR * 0.76, cR * 1.08, midLeaves[0])
  b.rock(add(crown, 0, cR * 0.66, 0), cR * 0.84, cR * 0.64, cR * 0.80, topLeaves[0])
  const lobes = hero || golden ? 6 : 3
  for (let i = 0; i < lobes; i++) {
    const a = boughPhase + i * TAU / lobes + 0.35
    const lobe = radial(crown, cR * b.rand(0.76, 1.08), cR * b.rand(0.14, 0.58), a)
    const lr = cR * b.rand(0.56, 0.76)
    b.rock(lobe, lr, lr * 0.76, lr * 0.96, i % 2 ? topLeaves[i % topLeaves.length] : midLeaves[i % midLeaves.length])
  }
}

// Slim Tuscan cypress tree with deep emerald foliage sprays for crisp contrast.
function cypress(b: Landscape, p: P, k: number) {
  b.cone(add(p, 0, -1.5, 0), 0.48 * k, 4.8 * k, 0.32 * k, darkOak, 5, 0, 0, false)
  for (let i = 0; i < 4; i++) {
    const spread = (2.5 - i * 0.44) * k
    b.rock(add(p, Math.sin(i * 1.7) * 0.3 * k, (3.6 + i * 2.7) * k, Math.cos(i * 1.9) * 0.3 * k),
      spread, 3.3 * k, spread, cypressGreens[i])
  }
}

// Gnarled Tuscan olive tree with silvery-sage airy foliage puffs.
function oliveTree(b: Landscape, p: P, k = 1) {
  const top = add(p, 0.35 * k, 3.6 * k, -0.25 * k)
  b.cone(add(p, 0, -1.2, 0), 0.75 * k, 4.8 * k, 0.42 * k, oliveBark, 6, 0.35 * k, -0.25 * k, false)
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + 0.4
    const c = radial(top, 1.9 * k, (1.1 + (i % 2) * 0.9) * k, a)
    b.pole(top, c, 0.22 * k, oliveBark, 0.5)
    b.rock(c, 2.3 * k, 1.7 * k, 2.2 * k, oliveLeafTints[i % oliveLeafTints.length])
  }
  b.rock(add(top, 0, 2.4 * k, 0), 2.5 * k, 1.8 * k, 2.4 * k, oliveLeafTints[2])
}

// Rolled golden hay bale or stacked countryside hayrick.
function hayBale(b: Landscape, p: P, yaw: number, radius = 2.1, stacked = false) {
  const at = basis(p, yaw)
  const tint = b.pick(hayTints)
  const drawRoll = (c: P, r: number, len: number) => {
    const endA = add(c, -Math.sin(yaw) * len * 0.5, r, Math.cos(yaw) * len * 0.5)
    const endB = add(c, Math.sin(yaw) * len * 0.5, r, -Math.cos(yaw) * len * 0.5)
    b.pole(endA, endB, r, tint, 1)
    b.pole(mix(endA, endB, 0.25), mix(endA, endB, 0.31), r * 1.03, 0x9c6a1a, 1)
    b.pole(mix(endA, endB, 0.69), mix(endA, endB, 0.75), r * 1.03, 0x9c6a1a, 1)
  }
  if (stacked) {
    drawRoll(at(-radius * 1.08, 0, 0), radius, radius * 1.6)
    drawRoll(at(radius * 1.08, 0, 0), radius, radius * 1.6)
    drawRoll(at(0, radius * 1.7, 0), radius * 0.96, radius * 1.55)
  } else {
    drawRoll(p, radius, radius * 1.55)
  }
}

// Wooden harvest hay cart with spoked oak wheels and mounded golden straw load.
function hayCart(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  block(b, at, 0, 1.5, 0, 3.6, 0.9, 6.2, oak)
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-2.4, 2.4]) b.pole(at(sx, 1.8, sz), at(sx, 3.4, sz), 0.14, darkOak)
    b.pole(at(sx, 3.3, -2.6), at(sx, 3.3, 2.6), 0.12, darkOak)
    // Spoked wooden wagon wheels.
    const hub = at(sx * 1.08, 1.35, 0.2)
    for (let i = 0; i < 6; i++) {
      const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6
      const r0 = at(sx * 1.08, 1.35 + Math.sin(a0) * 1.35, 0.2 + Math.cos(a0) * 1.35)
      const r1 = at(sx * 1.08, 1.35 + Math.sin(a1) * 1.35, 0.2 + Math.cos(a1) * 1.35)
      b.pole(hub, r0, 0.08, darkOak)
      b.pole(r0, r1, 0.13, cedar)
    }
  }
  // Pulling shafts extending forward and golden hay mound piled inside.
  b.pole(at(-0.9, 1.5, 3.1), at(-0.7, 1.1, 6.0), 0.11, darkOak)
  b.pole(at(0.9, 1.5, 3.1), at(0.7, 1.1, 6.0), 0.11, darkOak)
  b.rock(at(0, 3.3, -0.2), 2.1, 1.8, 2.9, 0xe8b942)
  b.rock(at(0.2, 4.2, -0.4), 1.6, 1.2, 2.1, 0xf5d160)
}

// Rustic split-rail oak fence hugging a roadside field boundary.
function fence(b: Landscape, start: P, end: P, posts: number) {
  for (let i = 0; i <= posts; i++) {
    const q = mix(start, end, i / posts)
    b.pole(add(q, 0, -0.5, 0), add(q, 0, 2.3, 0), 0.16, darkOak)
    if (i < posts) {
      const next = mix(start, end, (i + 1) / posts)
      b.pole(add(q, 0, 1.05, 0), add(next, 0, 1.05, 0), 0.11, oak)
      b.pole(add(q, 0, 1.85, 0), add(next, 0, 1.85, 0), 0.11, oak)
    }
  }
}

// Low connecting dry-stone garden wall with cream limestone coping stones.
function stoneWall(b: Landscape, start: P, end: P, h = 2.2) {
  const dx = end[0] - start[0], dz = end[2] - start[2]
  const len = Math.hypot(dx, dz)
  if (len < 1) return
  const yaw = Math.atan2(dx, dz)
  const mid = mix(start, end, 0.5)
  const at = basis(mid, yaw)
  block(b, at, 0, -1.5, 0, 1.25, h + 1.5, len, weathered)
  block(b, at, 0, h, 0, 1.5, 0.35, len + 0.3, cream)
}

// Terraced vineyard plot with oak trellises, deep emerald vine rows and purple grape clusters.
function vineyardPlot(b: Landscape, past: Pastoral, p: P, yaw: number, h: number) {
  const at = basis(p, yaw)
  past.terrace(at, 36, 30, h, 14, 15, h + 10)
  const topAt = basis(add(p, 0, h, 0), yaw)
  for (let row = -1.5; row <= 1.5; row += 1) {
    const z = row * 5.8
    for (let x = -12; x <= 12; x += 6) {
      b.pole(topAt(x, 0, z), topAt(x, 3.1, z), 0.13, darkOak)
    }
    b.pole(topAt(-12, 2.5, z), topAt(12, 2.5, z), 0.08, oak)
    for (let x = -10; x <= 10; x += 4.0) {
      b.rock(topAt(x, 2.4, z), 2.1, 1.2, 1.05, Math.abs(x) % 8 < 4 ? 0x285422 : 0x3b6c29)
      if ((Math.round(x + row * 3)) % 2 === 0) {
        b.rock(topAt(x + 0.4, 1.6, z + 0.7), 0.42, 0.56, 0.42, 0x582a6b)
      }
    }
  }
  // Small terracotta-roofed stone vintner hut at the far corner.
  past.building(basis(topAt(-11, 0, -9), yaw), 7.5, 6.2, 5.4, 3, 2.6, 8)
  cypress(b, topAt(13.5, 0, -9.5), 1.15)
}

// Blooming 3D sunflower bed: green stalks and bright golden flower discs.
function sunflowerBed(b: Landscape, p: P, spreadX: number, spreadZ: number, count: number) {
  for (let i = 0; i < count; i++) {
    const q = add(p, b.rand(-spreadX, spreadX), 0, b.rand(-spreadZ, spreadZ))
    if (!isClear(b, q, 2.8)) continue
    const h = b.rand(2.3, 3.8)
    const head = add(q, b.rand(-0.3, 0.3), h, b.rand(-0.3, 0.3))
    b.pole(add(q, 0, -0.2, 0), head, 0.12, 0x2f5f1e, 0.65)
    const r = b.rand(0.55, 0.85)
    b.quad(add(head, -r, -r, 0), add(head, r, -r, 0), add(head, r, r, 0), add(head, -r, r, 0), 0xffc824)
    b.quad(add(head, -r * 0.46, -r * 0.46, 0.12), add(head, r * 0.46, -r * 0.46, 0.12),
      add(head, r * 0.46, r * 0.46, 0.12), add(head, -r * 0.46, r * 0.46, 0.12), 0x42210d)
  }
}

// Rustic harvest market stall with striped cloth awning and crafted lantern.
function marketStall(b: Landscape, p: P, yaw: number, cloth: number) {
  const at = basis(p, yaw)
  for (const sx of [-3.4, 3.4]) for (const sz of [-2.2, 2.2]) {
    b.pole(at(sx, -0.6, sz), at(sx, 4.4, sz), 0.14, darkOak)
  }
  block(b, at, 0, -0.5, 0.8, 6.6, 2.0, 2.1, cedar)
  for (let i = 0; i < 4; i++) {
    const x0 = -3.8 + i * 1.9
    const tint = i % 2 ? cloth : cream
    b.quad(at(x0, 4.7, -2.6), at(x0 + 1.9, 4.7, -2.6), at(x0 + 1.9, 3.8, 2.8), at(x0, 3.8, 2.8), tint)
  }
  hangingLantern(b, at(0, 4.2, 1.5), 0.45, 0.72)
}

// Central village stone wellhead with timber gable roof and hanging bucket.
function villageWell(b: Landscape, p: P) {
  b.cone(add(p, 0, -0.6, 0), 3.4, 1.1, 3.2, weathered, 8)
  b.cone(add(p, 0, 0.5, 0), 2.3, 2.1, 2.2, limestone, 8)
  b.cone(add(p, 0, 2.6, 0), 2.55, 0.35, 2.55, cream, 8)
  b.cone(add(p, 0, 2.35, 0), 1.75, 0.15, 1.75, waterTint, 8)
  for (const sx of [-2.1, 2.1]) b.pole(add(p, sx, 2.5, 0), add(p, sx, 6.4, 0), 0.22, darkOak)
  b.pole(add(p, -2.2, 4.5, 0), add(p, 2.2, 4.5, 0), 0.14, oak)
  b.pole(add(p, 0, 4.5, 0), add(p, 0, 3.1, 0), 0.06, iron)
  b.cone(add(p, 0, 2.7, 0), 0.45, 0.65, 0.58, cedar, 6)
  // Pitched terracotta well canopy.
  b.quad(add(p, -2.8, 6.1, -2.4), add(p, 2.8, 6.1, -2.4), add(p, 2.8, 7.9, 0), add(p, -2.8, 7.9, 0), terracotta)
  b.quad(add(p, 2.8, 6.1, 2.4), add(p, -2.8, 6.1, 2.4), add(p, -2.8, 7.9, 0), add(p, 2.8, 7.9, 0), rust)
}

// Hilltop stone village chapel with twin-arched bell-gable and bronze bells.
function villageChapel(b: Landscape, past: Pastoral, p: P, yaw: number) {
  const at = basis(p, yaw)
  past.building(at, 14, 21, 13, 5, 6.2, 8)
  // Twin-arched limestone bell-gable rising above the front pediment.
  block(b, at, -3.4, 17.2, 0.2, 1.6, 7.2, 1.6, limestone)
  block(b, at, 0, 17.2, 0.2, 1.3, 7.2, 1.5, cream)
  block(b, at, 3.4, 17.2, 0.2, 1.6, 7.2, 1.6, limestone)
  block(b, at, 0, 24.4, 0.2, 8.8, 1.5, 1.9, cream)
  b.tri(at(-4.5, 25.9, 0.2), at(4.5, 25.9, 0.2), at(0, 29.2, 0.2), limestone, 0.9, 0.9, 1.12)
  b.cone(at(0, 29.2, 0.2), 0.26, 2.4, 0.06, gold, 5)
  // Hanging bronze bells inside both belfry arches.
  for (const bx of [-1.7, 1.7]) {
    b.pole(at(bx, 24.2, 0.2), at(bx, 22.8, 0.2), 0.08, darkOak)
    b.cone(at(bx, 21.1, 0.2), 0.72, 1.7, 0.25, bronze, 6)
  }
  // Recessed dark oculus rose window on the front gable.
  const oculus = at(0, 14.2, 0.45)
  b.cone(add(oculus, 0, 0, -0.15), 2.1, 0.3, 2.1, cream, 10)
  b.glow.cone(oculus, 1.45, 0.25, 1.45, 0xffd56e, 10)
  cypress(b, at(-9.5, 0, 3.5), 1.45)
  cypress(b, at(9.5, 0, 3.5), 1.35)
}

// Cylindrical stone grain silo with conical terracotta roof.
function silo(b: Landscape, p: P, r: number, h: number) {
  b.cone(add(p, 0, -3, 0), r * 1.08, 4.5, r, weathered, 10, 0, 0, false)
  b.cone(add(p, 0, 1.5, 0), r, h, r * 0.96, limestone, 10, 0, 0, false)
  b.cone(add(p, 0, h + 1.5, 0), r * 1.2, r * 1.15, 0, terracotta, 10)
}

// Tall Tuscan stone watch-silo / dovecote tower as a distinctive mid-course landmark.
function watchSilo(b: Landscape, p: P) {
  b.cone(add(p, 0, -3, 0), 6.4, 7.5, 5.4, weathered, 12, 0, 0, false)
  b.cone(add(p, 0, 4.5, 0), 5.4, 21, 4.5, limestone, 12, 0, 0, false)
  // Corbelled limestone cornice gallery with dark recessed dovecote openings.
  b.cone(add(p, 0, 24.8, 0), 4.6, 1.6, 5.5, cream, 12)
  b.cone(add(p, 0, 26.4, 0), 5.5, 3.4, 5.5, limestone, 12, 0, 0, false)
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6
    const win = radial(p, 5.55, 27.6, a)
    b.rock(win, 0.62, 0.95, 0.62, 0x2c2017)
  }
  b.cone(add(p, 0, 29.8, 0), 6.2, 6.8, 0.25, rust, 12)
  b.cone(add(p, 0, 36.6, 0), 0.45, 2.0, 0, gold, 6)
}

// Detailed rustic stone & timber windmill tower. Returns rotor spec so all
// spinning sail assemblies can be flushed cleanly after static scenery.
function windmillTower(b: Landscape, p: P, k: number, roll: number): RotorSpec {
  const towerH = 22 * k
  const baseR = 6.2 * k
  const topR = 3.7 * k

  // Deeply grounded fieldstone plinth and tapered cream-limestone tower.
  b.cone(add(p, 0, -4.5, 0), baseR * 1.18, 6.7 * k, baseR, weathered, 12, 0, 0, false)
  b.cone(add(p, 0, 2.2 * k, 0), baseR, towerH * 0.55, baseR * 0.78, limestone, 12, 0, 0, false)
  b.cone(add(p, 0, 2.2 * k + towerH * 0.55, 0), baseR * 0.78, towerH * 0.45, topR, cream, 12, 0, 0, false)

  // Recessed arched timber doorway and warm glowing upper tower window facing +Z.
  const at = basis(p, 0)
  panel(b, at, 0, 2.4 * k, baseR * 0.94, 2.4 * k, 4.4 * k, darkOak)
  panel(b, at, 0, 10.5 * k, baseR * 0.84, 1.7 * k, 2.8 * k, iron)
  b.glow.quad(
    at(-0.62 * k, 10.8 * k, baseR * 0.86), at(0.62 * k, 10.8 * k, baseR * 0.86),
    at(0.62 * k, 12.9 * k, baseR * 0.86), at(-0.62 * k, 12.9 * k, baseR * 0.86), 0xffd572,
  )

  // Projecting timber gallery balcony circling the tower.
  const galY = towerH * 0.54
  const galR = baseR * 1.15
  b.cone(add(p, 0, galY, 0), galR, 0.7 * k, galR, oak, 12)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    const next = (i + 1) * TAU / 12
    const rim = radial(p, galR * 0.94, galY + 0.6 * k, a)
    const rimNext = radial(p, galR * 0.94, galY + 0.6 * k, next)
    b.pole(radial(p, baseR * 0.78, galY - 2.4 * k, a), rim, 0.17 * k, darkOak)
    b.pole(rim, add(rim, 0, 1.9 * k, 0), 0.13 * k, oak)
    b.pole(add(rim, 0, 1.85 * k, 0), add(rimNext, 0, 1.85 * k, 0), 0.13 * k, oak)
  }

  // Conical terracotta/cedar cap with golden finial and rear wooden tailpole.
  const capY = towerH + 2.1 * k
  b.cone(add(p, 0, capY - 0.5 * k, 0), topR * 1.24, 5.8 * k, 0.25 * k, rust, 12)
  b.cone(add(p, 0, capY + 5.1 * k, 0), 0.45 * k, 1.5 * k, 0, gold, 6)
  b.pole(add(p, 0, capY + 1.1 * k, -topR * 0.8), add(p, 0, galY + 1.4 * k, -baseR * 1.65), 0.26 * k, darkOak)
  b.pole(add(p, -topR * 0.7, capY + 0.5 * k, -topR * 0.4), add(p, 0, galY + 1.4 * k, -baseR * 1.65), 0.15 * k, oak)
  b.pole(add(p, topR * 0.7, capY + 0.5 * k, -topR * 0.4), add(p, 0, galY + 1.4 * k, -baseR * 1.65), 0.15 * k, oak)

  const hub: P = add(p, 0, capY + 1.3 * k, topR * 1.18 + 1.35 * k)
  b.pole(add(p, 0, capY + 1.3 * k, topR * 0.5), hub, 0.52 * k, darkOak)
  return { hub, radius: 13.5 * k, roll, speed: 0.46 / Math.sqrt(k) }
}

// Emit 4 wooden-lattice canvas sails pivoting cleanly around the windmill hub.
function windmillRotor(b: Landscape, spec: RotorSpec) {
  const { hub, radius, roll, speed } = spec
  b.rock(hub, radius * 0.085, radius * 0.085, radius * 0.11, darkOak)

  for (let i = 0; i < 4; i++) {
    const a = roll + i * TAU / 4
    const ca = Math.cos(a), sa = Math.sin(a)
    const pt = (along: number, across: number, depth = 0): P =>
      add(hub, ca * along - sa * across, sa * along + ca * across, depth)

    b.pole(pt(0, 0, 0.18), pt(radius, 0, 0.28), radius * 0.026, darkOak, 0.55)
    const w = radius * 0.21
    b.pole(pt(radius * 0.2, w, 0.24), pt(radius * 0.98, w, 0.34), radius * 0.015, oak)
    for (let j = 0; j <= 4; j++) {
      const t = 0.2 + j * 0.195
      b.pole(pt(radius * t, -w * 0.18, 0.24), pt(radius * t, w, 0.28), radius * 0.014, oak)
    }
    b.quad(
      pt(radius * 0.22, 0.04 * w, 0.16), pt(radius * 0.96, 0.04 * w, 0.24),
      pt(radius * 0.96, w * 0.96, 0.24), pt(radius * 0.22, w * 0.96, 0.16),
      cream, 0.94, 1.06,
    )
    b.quad(
      pt(radius * 0.82, 0.04 * w, 0.26), pt(radius * 0.96, 0.04 * w, 0.28),
      pt(radius * 0.96, w * 0.96, 0.28), pt(radius * 0.82, w * 0.96, 0.26),
      terracotta, 0.95, 1.05,
    )
  }

  b.section()
  const rotor = b.group.children.at(-1)!
  rotor.name = 'Windmill sails'
  rotor.userData.spin = (time: number) => {
    const a = time * speed
    rotor.rotation.z = a
    rotor.position.set(
      hub[0] * (1 - Math.cos(a)) + hub[1] * Math.sin(a),
      hub[1] * (1 - Math.cos(a)) - hub[0] * Math.sin(a),
      0,
    )
  }
}

// Rustic waterwheel millhouse beside the Harvest Village valley channel.
function waterwheelMill(b: Landscape, past: Pastoral, p: P, yaw: number) {
  const at = basis(p, yaw)
  past.building(at, 16, 12, 12, 4, 5.2, 9)
  block(b, at, -5, 14, -8, 2.2, 6, 2.2, sandstone)
  const hub = at(0, 4.6, 1.4)
  const r = 4.3
  for (let i = 0; i < 10; i++) {
    const a0 = i * TAU / 10, a1 = (i + 1) * TAU / 10
    const rim0 = at(Math.cos(a0) * r, 4.6 + Math.sin(a0) * r, 1.4)
    const rim1 = at(Math.cos(a1) * r, 4.6 + Math.sin(a1) * r, 1.4)
    b.pole(hub, rim0, 0.16, darkOak)
    b.pole(rim0, rim1, 0.24, oak)
    b.quad(rim0, rim1, add(rim1, 0, 0, 0.85), add(rim0, 0, 0, 0.85), cedar)
  }
  b.quad(at(-5, 8.8, 1.1), at(1.2, 8.2, 1.1), at(1.2, 8.2, 2.3), at(-5, 8.8, 2.3), waterTint)
  b.pole(at(-5, 8.7, 1.0), at(1.2, 8.1, 1.0), 0.16, darkOak)
  b.pole(at(-5, 8.7, 2.4), at(1.2, 8.1, 2.4), 0.16, darkOak)
}

// Delicate cascading ivy tendrils with small dark/mid emerald leaf clusters.
function ivyTendril(b: Landscape, top: P, length: number, swayX: number, swayZ: number) {
  const mid1 = add(top, swayX * 0.45, -length * 0.38, swayZ * 0.45)
  const mid2 = add(top, swayX * 0.9, -length * 0.72, swayZ * 0.8)
  const end = add(top, swayX * 0.6, -length, swayZ * 0.95)
  b.pole(top, mid1, 0.095, 0x244d21, 0.85)
  b.pole(mid1, mid2, 0.08, 0x2f5e27, 0.8)
  b.pole(mid2, end, 0.065, 0x3b6e2c, 0.35)
  const stops: Array<[P, number, number]> = [
    [mix(top, mid1, 0.45), 0.68, 0x234c20],
    [mid1, 0.76, 0x336629],
    [mix(mid1, mid2, 0.55), 0.62, 0x4c7e31],
    [mid2, 0.54, 0x2b5924],
    [mix(mid2, end, 0.6), 0.42, 0x42742e],
  ]
  for (const [pt, r, tint] of stops) {
    b.rock(pt, r, r * 0.85, r * 0.65, tint)
  }
}

// s = 382: Grand multi-arch Roman limestone aqueduct with delicate cascading ivy
// tendrils and sculpted hillside masonry abutments anchoring both ends.
function aqueductCrossing(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 28 + Math.abs(f.bank) * (f.width + 2)
  const depth = 4.6

  const drawArch = (cx: number, span: number) => {
    const half = span * 0.5
    const step = span / 12
    const archY = (x: number) => top - 6.8 * ((x - cx) / half) ** 2
    for (let i = 0; i < 12; i++) {
      const x0 = cx - half + i * step
      const x1 = x0 + step
      const y0 = archY(x0), y1 = archY(x1)
      for (const dir of [-1, 1]) {
        const z = dir * depth
        b.quad(at(x0, y0, z), at(x1, y1, z), at(x1, top + 4.8, z), at(x0, top + 4.8, z),
          i % 2 ? limestone : sandstone, 0.84, 1.04)
        b.quad(at(x0, top + 4.8, z + dir * 0.45), at(x1, top + 4.8, z + dir * 0.45),
          at(x1, top + 6.4, z + dir * 0.45), at(x0, top + 6.4, z + dir * 0.45), terracotta)
      }
      b.quad(at(x0, y0, -depth), at(x0, y0, depth), at(x1, y1, depth), at(x1, y1, -depth), weathered, 0.72, 0.78)
      b.quad(at(x0, top + 5.7, -depth * 0.65), at(x0, top + 5.7, depth * 0.65),
        at(x1, top + 5.7, depth * 0.65), at(x1, top + 5.7, -depth * 0.65), i % 2 ? waterTint : waterLight)
    }
  }

  // Main central span over the ride corridor.
  drawArch(0, 52)
  for (const dir of [-1, 1]) {
    // Inner rusticated stone piers cleanly outside the ride corridor (+-28 m).
    const pierX = dir * 28
    block(b, at, pierX, -3, 0, 7.6, top + 9.2, depth * 2 + 1.8, limestone)
    block(b, at, pierX, -3, 0, 9.0, 6.2, depth * 2 + 3.0, weathered)
    for (let k = 0; k < 4; k++) {
      block(b, at, pierX, 5.5 + k * (top - 10) / 4, 0, 8.2, 0.58, depth * 2 + 2.3, cream)
    }

    // Fine hanging ivy tendrils draped from the cornice and upper pier ledges.
    for (let j = 0; j < 4; j++) {
      const ivTop = at(pierX + (j - 1.5) * 1.9, top + 4.5 - (j % 2) * 3.5, depth + 1.05)
      ivyTendril(b, ivTop, 8.5 + (j % 3) * 3.2, (j % 2 ? 0.6 : -0.5), 0.35)
    }

    // Outer valley arches stepping cleanly into massive hillside masonry abutments.
    for (const outerX of [56, 84]) {
      const p = at(dir * outerX, 0, 0)
      if (!isClear(b, p, 8)) continue
      drawArch(dir * (outerX - 14), 28)
      block(b, at, dir * outerX, -3, 0, 6.8, top + 9.0, depth * 2 + 1.4, limestone)
      block(b, at, dir * outerX, -3, 0, 8.0, 5.6, depth * 2 + 2.4, weathered)
    }

    // Sculpted hillside masonry bastion & olive/wheat ridge anchoring both aqueduct ends.
    const abutCenter = at(dir * 95, 0, 0)
    if (isClear(b, abutCenter, 14)) {
      block(b, at, dir * 95, -3, 0, 18, top + 9.4, depth * 2 + 3.6, sandstone)
      block(b, at, dir * 95, top + 5.6, 0, 19.2, 1.4, depth * 2 + 4.4, cream)
      const hillBase = at(dir * 124, 0, -4)
      if (isClear(b, hillBase, 42)) {
        const crest = ridgeHill(b, hillBase, 46, top + 4, dir > 0 ? 'olive' : 'wheat', 12, 1.35, f.heading)
        cypress(b, add(crest, -dir * 12, -1, 10), 1.45)
        cypress(b, add(crest, -dir * 4, -1, -8), 1.35)
        oliveTree(b, add(crest, dir * 10, -1, 6), 1.2)
      }
    }
  }
}

// s = 1458: Open-timber covered harvest bridge spanning the curved valley channel,
// with articulated stone piers (plinths, ashlar bands, arched niches, capitals),
// exposed oak trusses, terracotta pitched roof and refined hanging lanterns.
function harvestBridgeCrossing(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 27 + (f.bowl ?? 0) * 1.4 + Math.abs(f.bank) * (f.width + 2)
  const depth = 6.2
  const deckY = (x: number) => top - 3.2 * (x / 27) ** 2

  for (let x = -26; x < 26; x += 4) {
    const y0 = deckY(x), y1 = deckY(x + 4)
    b.quad(at(x, y0, -depth), at(x, y0, depth), at(x + 4, y1, depth), at(x + 4, y1, -depth), darkOak, 0.72, 0.85)
    b.quad(at(x, y0 + 1.2, -depth), at(x, y0 + 1.2, depth), at(x + 4, y1 + 1.2, depth), at(x + 4, y1 + 1.2, -depth), oak)

    for (const dir of [-1, 1]) {
      const z = dir * depth
      b.pole(at(x, y0, z), at(x + 4, y1, z), 0.44, darkOak)
      b.pole(at(x, top + 8.8, z), at(x + 4, top + 8.8, z), 0.42, darkOak)
      b.pole(at(x, y0, z), at(x, top + 8.8, z), 0.36, oak)
      b.pole(at(x, y0, z), at(x + 4, y1 + 5.2, z), 0.24, cedar)
      b.pole(at(x, y0 + 5.2, z), at(x + 4, y1, z), 0.24, cedar)
      b.glow.tri(at(x + 0.3, top + 8.5, z + dir * 0.55), at(x + 3.7, top + 8.5, z + dir * 0.55),
        at(x + 2, top + 6.2, z + dir * 0.65), b.pick(buntingColors))
      if ((x + 26) % 12 === 4) {
        hangingLantern(b, at(x + 2, y0 - 0.1, z + dir * 0.45), 1.4, 0.88)
      }
    }
  }

  // Overhanging pitched terracotta-shingled timber roof and articulated stone piers.
  for (const dir of [-1, 1]) {
    b.quad(at(-30, top + 8.4, dir * (depth + 2.2)), at(30, top + 8.4, dir * (depth + 2.2)),
      at(30, top + 14.4, 0), at(-30, top + 14.4, 0), terracotta, 0.92, 1.12)
    b.quad(at(-30, top + 8.4, dir * (depth + 2.2)), at(30, top + 8.4, dir * (depth + 2.2)),
      at(30, top + 7.7, dir * (depth + 2.2)), at(-30, top + 7.7, dir * (depth + 2.2)), darkOak)

    const px = dir * 28.5
    // Stepped dark-stone cutwater plinth base.
    block(b, at, px, -3, 0, 10.2, 4.6, depth * 2 + 4.4, darkStone)
    block(b, at, px, 1.6, 0, 9.0, 3.8, depth * 2 + 3.4, weathered)
    // Main limestone pier shaft.
    block(b, at, px, 5.4, 0, 7.6, top + 2.2, depth * 2 + 2.2, limestone)
    // Rusticated horizontal ashlar stone bands every ~5.5 m.
    for (let y = 10.5; y < top - 1; y += 5.5) {
      block(b, at, px, y, 0, 8.2, 0.62, depth * 2 + 2.7, y % 11 < 5.5 ? cream : weathered)
    }
    // Recessed arched stone niches with framing pilasters on both pier faces.
    const nicheY = Math.max(10, top * 0.34)
    const nicheH = Math.max(9.5, top * 0.36)
    for (const oz of [-depth - 1.15, depth + 1.15]) {
      const nSign = Math.sign(oz)
      panel(b, at, px, nicheY, oz + nSign * 0.08, 3.6, nicheH, 0x473829)
      b.tri(at(px - 1.8, nicheY + nicheH, oz + nSign * 0.08), at(px + 1.8, nicheY + nicheH, oz + nSign * 0.08),
        at(px, nicheY + nicheH + 1.9, oz + nSign * 0.08), 0x3b2d20)
      block(b, at, px - 2.3, nicheY - 0.6, oz, 1.1, nicheH + 2.8, 0.7, cream)
      block(b, at, px + 2.3, nicheY - 0.6, oz, 1.1, nicheH + 2.8, 0.7, cream)
      block(b, at, px, nicheY + nicheH + 1.9, oz, 5.8, 0.85, 0.9, cream)
      block(b, at, px, nicheY - 0.9, oz, 5.8, 0.75, 0.95, weathered)
    }
    // Projecting stepped stone capital supporting the bridge sill beams.
    block(b, at, px, top + 5.6, 0, 8.8, 1.3, depth * 2 + 3.2, sandstone)
    block(b, at, px, top + 6.9, 0, 9.6, 1.6, depth * 2 + 4.0, cream)
    // Stone corbel brackets & heavy diagonal oak timber knee-braces.
    block(b, at, dir * 24.4, top - 8.6, 0, 1.8, 2.2, depth * 1.65, cream)
    b.pole(at(dir * 24.6, top - 7.4, depth * 0.72), at(dir * 18.5, deckY(dir * 18.5), depth * 0.72), 0.42, darkOak)
    b.pole(at(dir * 24.6, top - 7.4, -depth * 0.72), at(dir * 18.5, deckY(dir * 18.5), -depth * 0.72), 0.42, darkOak)
    b.pole(at(dir * 24.6, top - 3.6, depth * 0.72), at(dir * 21.2, deckY(dir * 21.2), depth * 0.72), 0.28, oak)
    b.pole(at(dir * 24.6, top - 3.6, -depth * 0.72), at(dir * 21.2, deckY(dir * 21.2), -depth * 0.72), 0.28, oak)
  }

  // Timber roof cupola with dark recessed louvers, subtle inner glow and golden finial.
  block(b, at, 0, top + 13.6, 0, 6.2, 4.4, 5.8, cream)
  b.box(at(0, top + 14.5, 0), 5.2, 2.4, 4.8, 0x2c1f16)
  b.glow.box(at(0, top + 14.9, 0), 3.4, 1.5, 3.2, 0xffd26e)
  for (const sx of [-2.8, 2.8]) for (const sz of [-2.6, 2.6]) {
    b.pole(at(sx, top + 13.8, sz), at(sx, top + 18.0, sz), 0.34, limestone)
  }
  b.cone(at(0, top + 18, 0), 5.2, 4.6, 0, rust, 4)
  b.cone(at(0, top + 22.6, 0), 0.45, 2.2, 0, gold, 6)
}

// s = 2540: Sunlit limestone Harvest Triumphal Arch anchored cleanly into stepped
// dry-stone wing walls, stone piers and cypress-lined hillside embankments.
function harvestArchCrossing(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 27 + Math.abs(f.bank) * (f.width + 2)
  const depth = 4.4
  const archY = (x: number) => top - 6.2 * (x / 25) ** 2

  for (let x = -24; x < 24; x += 3) {
    const y0 = archY(x), y1 = archY(x + 3)
    for (const dir of [-1, 1]) {
      const z = dir * depth
      b.quad(at(x, y0, z), at(x + 3, y1, z), at(x + 3, top + 7.2, z), at(x, top + 7.2, z), limestone, 0.88, 1.06)
      b.quad(at(x, y0, z + dir * 0.35), at(x + 3, y1, z + dir * 0.35),
        at(x + 3, y1 + 1.35, z + dir * 0.35), at(x, y0 + 1.35, z + dir * 0.35), cream)
      b.quad(at(x, top + 7.2, z + dir * 0.5), at(x + 3, top + 7.2, z + dir * 0.5),
        at(x + 3, top + 8.8, z + dir * 0.5), at(x, top + 8.8, z + dir * 0.5), cream)
    }
    b.quad(at(x, y0, -depth), at(x, y0, depth), at(x + 3, y1, depth), at(x + 3, y1, -depth), sandstone, 0.76, 0.84)
  }

  // Stepped classical pediment crowned with a golden wheat-sheaf sunburst crest.
  for (const dir of [-1, 1]) {
    b.tri(at(-16, top + 8.8, dir * (depth + 0.3)), at(16, top + 8.8, dir * (depth + 0.3)),
      at(0, top + 15.2, dir * (depth + 0.3)), limestone, 0.95, 0.95, 1.15)
    b.pole(at(-16.5, top + 8.8, dir * (depth + 0.55)), at(0, top + 15.5, dir * (depth + 0.55)), 0.42, cream)
    b.pole(at(16.5, top + 8.8, dir * (depth + 0.55)), at(0, top + 15.5, dir * (depth + 0.55)), 0.42, cream)
    const sun = at(0, top + 11.4, dir * (depth + 0.65))
    b.glow.rock(sun, 1.75, 1.75, 0.65, 0xffd75e)
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.24
      b.pole(add(sun, 0, -1.6, 0), at(Math.sin(a) * 5.2, top + 11.4 + Math.cos(a) * 3.8, dir * (depth + 0.6)), 0.24, gold, 0.35)
    }
  }

  // Monumental limestone pylons + stepped dry-stone wing walls + hillside embankments.
  for (const dir of [-1, 1]) {
    const px = dir * 27.5
    block(b, at, px, -3, 0, 8.8, top + 11.5, depth * 2 + 2.4, limestone)
    block(b, at, px, -3, 0, 10.4, 6.2, depth * 2 + 3.6, weathered)
    block(b, at, px, top + 8.5, 0, 10.4, 2.2, depth * 2 + 3.8, cream)
    for (const oz of [-depth - 1.1, depth + 1.1]) {
      b.pole(at(px - 3.2, 4, oz), at(px - 3.2, top + 8.4, oz), 0.58, cream)
      b.pole(at(px + 3.2, 4, oz), at(px + 3.2, top + 8.4, oz), 0.58, cream)
      panel(b, at, px, top - 9, oz + Math.sign(oz) * 0.25, 3.4, 13.5, terracotta)
      b.tri(at(px - 1.7, top - 9, oz + Math.sign(oz) * 0.25), at(px + 1.7, top - 9, oz + Math.sign(oz) * 0.25),
        at(px, top - 12.2, oz + Math.sign(oz) * 0.25), gold)
    }
    b.cone(at(px, top + 10.7, 0), 2.2, 1.9, 2.8, iron, 8)
    b.glow.rock(at(px, top + 13.4, 0), 1.95, 2.2, 1.95, 0xffc64b)

    // Stepped dry-stone wing walls and stone piers anchoring the arch into the valley walls.
    const w1H = top * 0.68
    const w2H = top * 0.44
    block(b, at, dir * 39, -3, 0, 16, w1H + 3, depth * 1.5, sandstone)
    block(b, at, dir * 39, w1H, 0, 16.8, 1.2, depth * 1.65, cream)
    block(b, at, dir * 48, -3, 0, 5.2, w1H + 5.2, depth * 1.8, limestone)
    block(b, at, dir * 48, w1H + 2.2, 0, 6.0, 1.1, depth * 2.0, cream)
    block(b, at, dir * 58, -3, 0, 16, w2H + 3, depth * 1.35, weathered)
    block(b, at, dir * 58, w2H, 0, 16.8, 1.1, depth * 1.5, cream)

    // Flanking cypress-lined hillside embankment embracing the outer wing wall.
    const hillPos = at(dir * 82, 0, -4)
    if (isClear(b, hillPos, 32)) {
      const crest = ridgeHill(b, hillPos, 38, w1H + 5, dir > 0 ? 'olive' : 'wheat', 12, 1.3, f.heading)
      cypress(b, add(crest, -dir * 11, -1, 10), 1.5)
      cypress(b, add(crest, -dir * 4, -1, -2), 1.38)
      cypress(b, add(crest, dir * 6, -1, 8), 1.25)
    }
  }
}

// High festive harvest bunting garland strung between wooden posts above the track.
function harvestGarland(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, f.y + 27 + (f.bowl ?? 0) * 1.4 + Math.abs(f.bank) * (f.width + 2), f.z], f.heading)
  const cable = (x: number) => at(x, 0.009 * x * x, 0)
  for (const dir of [-1, 1]) {
    const postFoot = at(dir * 27, -f.y - 28, 0)
    if (isClear(b, postFoot, 2)) b.pole(postFoot, cable(dir * 27), 0.42, darkOak)
  }
  for (let x = -26; x < 26; x += 2.6) {
    b.pole(cable(x), cable(x + 2.6), 0.08, darkOak)
    b.glow.tri(cable(x + 0.15), cable(x + 2.45), add(cable(x + 1.3), 0, -2.5, 0), b.pick(buntingColors))
  }
}

// Grounded roadside farmstead: broad sloped embankment, deeply anchored battered
// stone terrace (zero floating corners), textured farmhouse/barn, silo, cypresses & hay.
function farmstead(
  b: Landscape, past: Pastoral, wheat: WheatField,
  p: P, yaw: number, style: number, terraceH: number, withSilo: boolean,
) {
  const at = basis(p, yaw)
  const fieldTile = 12 + (style % 3)
  // Broad sloped grass/wheat embankment blending the stone terrace into the hillside.
  ridgeHill(b, add(p, 0, 0, -2), 25, terraceH * 0.78, style % 2 === 0 ? 'olive' : 'wheat', 10, 0.9, yaw)
  past.terrace(at, 30, 23, terraceH, fieldTile, 15, terraceH + 8)
  const topAt = basis(add(p, 0, terraceH, 0), yaw)
  const w = b.rand(13.5, 18.5), d = b.rand(10, 13.5), h = b.rand(9, 13.5)
  past.building(topAt, w, d, h, style, b.rand(4.2, 6.0), b.pick(roofTiles))
  block(b, topAt, w * 0.28, h + 1.5, -d * 0.45, 1.7, 4.6, 1.7, sandstone)
  if (withSilo) silo(b, topAt(-w * 0.5 - 3.6, 0, -d * 0.5), 3.0, h * 0.92)
  cypress(b, topAt(w * 0.5 + 3.0, 0, 1.5), b.rand(1.0, 1.4))
  cypress(b, topAt(-w * 0.5 - 2.6, 0, 2.2), b.rand(0.9, 1.25))
  hayBale(b, topAt(w * 0.35, 0, 5.0), yaw + 0.4, 1.75, style % 2 === 0)
  wheat.patch(b, add(p, 0, terraceH, 0), 10, 6.5, 9, 2.8, 4.0)
}

// Beyond the finish gate: a sunlit Harvest Abbey Citadel with twin articulated
// Romanesque bell-towers (open arched belfries + bronze bells), cloistered wings,
// flanking ceremonial windmill and the colossal Great Golden World-Tree set cleanly
// behind & off-center so both terracotta spires read with crisp sky separation.
function finishCitadel(b: Landscape, past: Pastoral, wheat: WheatField, rotors: RotorSpec[]) {
  const end = b.course.frame(b.course.length + 145)
  const citadel: P = [end.x, 0, end.z]

  // Broad stepped citadel plateau lifting the abbey into the finish sightline.
  const crest = ridgeHill(b, add(citadel, 0, 0, -18), 118, 18, 'wheat', 14, 0.94, 0)

  // Deeply grounded stone terraced courtyard apron facing the finish gate.
  const at = basis(add(crest, 0, -1, 16), 0)
  past.terrace(at, 84, 48, 6.5, 14, 15, 24)
  const deck = add(crest, 0, 5.5, 16)
  const dAt = basis(deck, 0)

  // Central Abbey Nave & flanking arched cloister wings (tile 5 abbey limestone).
  past.building(basis(add(deck, 0, 0, 6), 0), 34, 24, 22, 5, 10, 8)
  past.building(basis(add(deck, -31, 0, 10), 0.14), 24, 16, 15, 5, 6.5, 8)
  past.building(basis(add(deck, 31, 0, 10), -0.14), 24, 16, 15, 5, 6.5, 8)

  // Recessed rose window with limestone tracery wheel and subtle warm stained-glass core.
  const rose = dAt(0, 18.5, 6.35)
  b.cone(add(rose, 0, 0, -0.2), 4.5, 0.45, 4.5, cream, 12)
  b.cone(add(rose, 0, 0, -0.05), 3.6, 0.3, 3.6, 0x2c2230, 12)
  b.glow.cone(add(rose, 0, 0, 0.08), 2.8, 0.22, 2.8, 0xffd56e, 12)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    b.pole(rose, add(rose, Math.cos(a) * 4.1, Math.sin(a) * 4.1, 0.25), 0.2, cream)
  }

  // Twin tall Romanesque bell-towers with recessed arched belfries & hanging bronze bells.
  for (const dir of [-1, 1]) {
    const tx = dir * 21
    const base = dAt(tx, 0, 3)
    const tAt = basis(base, 0)

    // Plinth & main shaft with projecting horizontal limestone stringcourses.
    b.box(add(base, 0, -3, 0), 12.6, 6.5, 12.6, weathered)
    b.box(base, 11.5, 43.5, 11.5, limestone)
    for (const sy of [14, 28, 42]) {
      b.box(add(base, 0, sy, 0), 12.6, 1.35, 12.6, cream)
    }
    // Tall dark recessed lancet slits on the front tower shaft.
    for (const lx of [-2.3, 2.3]) {
      panel(b, tAt, lx, 17, 5.85, 1.35, 8.2, 0x352920)
      panel(b, tAt, lx, 31, 5.85, 1.35, 7.6, 0x352920)
    }

    // Open Romanesque belfry stage (y = 43.5..55.2): 4 corner stone piers, dark recessed
    // chamber, central stone mullions on all 4 faces, bronze bell & subtle warm inner glow.
    const belfryY = 43.5
    const belfryH = 11.2
    for (const sx of [-4.4, 4.4]) for (const sz of [-4.4, 4.4]) {
      b.box(add(base, sx, belfryY, sz), 2.5, belfryH, 2.5, limestone)
    }
    // Recessed dark shadowed belfry interior & subtle warm lantern core deep inside.
    b.box(add(base, 0, belfryY + 0.4, 0), 7.6, belfryH - 0.8, 7.6, 0x261b14)
    b.glow.box(add(base, 0, belfryY + 2.4, 0), 4.8, 4.2, 4.8, 0xffc864)
    // Slender stone mullion columns & stone spandrel lintels framing twin arched openings on all 4 faces.
    for (const fz of [-5.2, 5.2]) {
      b.pole(add(base, 0, belfryY + 0.2, fz), add(base, 0, belfryY + belfryH - 1.4, fz), 0.36, cream)
      b.box(add(base, 0, belfryY + belfryH - 1.6, fz), 9.4, 1.6, 1.1, cream)
      b.box(add(base, 0, belfryY, fz), 9.4, 1.1, 1.1, sandstone)
    }
    for (const fx of [-5.2, 5.2]) {
      b.pole(add(base, fx, belfryY + 0.2, 0), add(base, fx, belfryY + belfryH - 1.4, 0), 0.36, cream)
      b.box(add(base, fx, belfryY + belfryH - 1.6, 0), 1.1, 1.6, 9.4, cream)
      b.box(add(base, fx, belfryY, 0), 1.1, 1.1, 9.4, sandstone)
    }
    // Hanging bronze bell suspended inside the front belfry opening.
    b.pole(add(base, -4.0, belfryY + 8.6, 4.1), add(base, 4.0, belfryY + 8.6, 4.1), 0.28, darkOak)
    for (const bx of [-2.1, 2.1]) {
      b.pole(add(base, bx, belfryY + 8.6, 4.1), add(base, bx, belfryY + 7.2, 4.1), 0.12, iron)
      b.cone(add(base, bx, belfryY + 4.4, 4.1), 1.25, 2.8, 0.45, bronze, 8)
    }

    // Projecting stepped stone cornice, steep terracotta spire & golden finial.
    b.box(add(base, 0, 54.7, 0), 13.4, 1.1, 13.4, sandstone)
    b.box(add(base, 0, 55.8, 0), 14.2, 1.2, 14.2, cream)
    b.cone(add(base, 0, 57.0, 0), 8.2, 16.8, 0.32, terracotta, 4)
    b.cone(add(base, 0, 73.8, 0), 0.68, 4.4, 0, gold, 6)

    // Deep-emerald cypress avenue climbing toward the abbey portal.
    for (let j = 0; j < 4; j++) {
      cypress(b, add(citadel, dir * (16 + j * 4.5), 4 + j * 3.5, 58 - j * 13), 1.38)
    }
  }

  // Ceremonial spinning windmill crowning the left sanctuary shoulder.
  const millBase = ridgeHill(b, add(citadel, -76, 0, 26), 36, 14, 'wheat', 12, 1.0, 0)
  rotors.push(windmillTower(b, millBase, 1.15, 0.4))

  // Colossal 126 m Great Golden World-Tree positioned well behind & off-center right
  // (dz = -98 m behind crest) so its radiant crown frames the skyline with crisp
  // blue-sky clearance around both Abbey spires and central gable.
  giantTree(b, add(crest, 54, -2, -98), 126, true, true)
  // Balancing golden sanctuary oak on the far left ridge behind the windmill.
  giantTree(b, add(crest, -82, -2, -72), 86, true, true)

  // Sunlit wheat carpet blanketing the citadel foreground & soaring victory flock.
  wheat.patch(b, add(citadel, 0, 0, 62), 46, 24, 64, 3.2, 4.8, true)
  sunflowerBed(b, add(citadel, 34, 2, 50), 12, 8, 14)
  flock(b, add(citadel, -12, 82, 18), 11)
  flock(b, add(citadel, 28, 96, -10), 9)
}

export function meadow(b: Landscape) {
  const past = new Pastoral()
  const wheat = new WheatField()
  const rotors: RotorSpec[] = []

  // --- 1. Opening Vista (d = 0 - 335 m, up to s = 382 Aqueduct) ---
  // Hero spinning windmill placed at d = 198 on the right curve shoulder so BOTH
  // landscape (1280x720) and portrait (390x844) frame the entire windmill + sails cleanly.
  const openMillFoot = b.shore(1, 198, 25, 2)
  const openMillTop = ridgeHill(b, openMillFoot, 36, 13, 'wheat', 12, 1.12, -0.25)
  rotors.push(windmillTower(b, openMillTop, 1.22, 0.25))
  hayBale(b, add(openMillTop, -11, 0, 8), 0.4, 2.0, true)
  cypress(b, add(openMillTop, 13, 0, 5), 1.48)
  cypress(b, add(openMillTop, 16, 0, -2), 1.28)

  // Grounded foreground right Tuscan villa & sunlit olive shoulder.
  farmstead(b, past, wheat, b.shore(1, 68, 25, 6), -0.42, 1, 5.2, false)
  oliveTree(b, b.shore(1, 130, 14, 3), 1.15)
  oliveTree(b, b.shore(1, 144, 14, 8), 1.05)

  // Monumental 92 m Golden Ancient Oak framing the right mid-horizon behind the windmill.
  const openTreePos = b.shore(1, 266, 66, 10)
  ridgeHill(b, openTreePos, 46, 18, 'olive', 12, 1.15, 0.2)
  giantTree(b, add(openTreePos, 0, 16, 0), 92, true, true)

  // Left opening bank: grounded Tuscan farmhouse, granary barn, cypress row & sunflower bed.
  farmstead(b, past, wheat, b.shore(-1, 74, 25, 6), 0.48, 0, 5.2, true)
  farmstead(b, past, wheat, b.shore(-1, 162, 25, 9), 0.34, 2, 7.2, false)
  sunflowerBed(b, b.shore(-1, 118, 11, 2), 9, 12, 16)
  const leftOpenTree = b.shore(-1, 268, 56, 12)
  ridgeHill(b, leftOpenTree, 44, 20, 'olive', 12, 1.1, -0.3)
  giantTree(b, add(leftOpenTree, 0, 18, 0), 78, true, false)

  // Dense foreground swaying wheat blanketing both sides AND the valley floor under the ramp.
  wheat.valleySpan(b, 8, 336, 18, 18)
  for (let d = 14; d <= 330; d += 26) {
    for (const side of [-1, 1]) {
      wheat.patch(b, b.shore(side, d, 9, 3), 14, 14, 20, 3.0, 4.7)
      if (d % 52 === 14) {
        const f0 = b.shore(side, d - 11, 6, 1)
        const f1 = b.shore(side, d + 12, 6, 1)
        if (isClear(b, f0, 4) && isClear(b, f1, 4)) fence(b, f0, f1, 4)
      }
    }
  }
  flock(b, [12, 66, -128], 10)

  // --- 2. Hero Overhead Crossings & Festive Harvest Garlands ---
  for (const crossing of meadowCrossings) {
    if (crossing.kind === 'aqueduct') aqueductCrossing(b, crossing.s)
    else if (crossing.kind === 'bridge') harvestBridgeCrossing(b, crossing.s)
    else harvestArchCrossing(b, crossing.s)
  }
  for (const s of [1385, 1530, 2690]) harvestGarland(b, s)

  // --- 3. Iconic Windmills (Mill Valley + Windmill Ridge Trio) ---
  const ridgeMills: Array<[d: number, side: number, hillH: number, scale: number, roll: number]> = [
    [540, -1, 15, 1.15, 0.55],
    [1690, 1, 22, 1.28, 0.15],
    [1865, -1, 18, 1.20, 0.72],
    [2020, 1, 21, 1.24, 0.42],
  ]
  for (const [d, side, hillH, scale, roll] of ridgeMills) {
    const r = 13.5 * scale + 18
    const foot = b.shore(side, d, r, 8)
    const top = ridgeHill(b, foot, 38, hillH, 'wheat', 12, 1.15, side * 0.25)
    rotors.push(windmillTower(b, top, scale, roll))
    cypress(b, add(top, -side * 12, 0, 7), 1.35)
    hayBale(b, add(top, side * 11, 0, 9), 0.3, 2.0, true)
    wheat.patch(b, b.shore(side, d, 10, 4), 14, 14, 18, 3.0, 4.6)
  }
  b.section()
  wheat.flush(b)

  // --- 4. Giant Tree Grove District (d = 640 - 1,100 m) ---
  const groveSpecs: Array<[d: number, side: number, h: number, extra: number, goldCrown: boolean]> = [
    [655, 1, 76, 8, false],
    [712, -1, 92, 14, true],
    [770, 1, 106, 16, false],
    [830, -1, 86, 10, false],
    [888, 1, 112, 18, true],
    [946, -1, 104, 16, true],
    [1002, 1, 94, 12, false],
    [1054, -1, 82, 10, false],
    [1098, 1, 74, 10, true],
  ]
  for (const [d, side, h, extra, goldCrown] of groveSpecs) {
    const canopySpan = h * (goldCrown ? 0.68 : 0.62)
    const foot = b.shore(side, d, canopySpan, extra)
    const moundTop = ridgeHill(b, foot, 34, b.rand(8, 15), 'olive', 12, 1.18, b.rand(-0.4, 0.4))
    giantTree(b, add(moundTop, 0, -2, 0), h, true, goldCrown)
    wheat.patch(b, b.shore(side, d, 9, 2), 15, 16, 22, 2.9, 4.5)
  }
  flock(b, add(b.shore(1, 865, 18), 0, 82, 0), 9)
  b.section()
  wheat.flush(b)

  // --- 5. District-by-District Roadside Countryside (d = 365 - 2,470 m) ---
  // Aligned cleanly with actual course Z distances:
  // 1: Mill Valley & Sunflower Terraces (365 - 640)
  // 2: Giant Tree Grove Glades (640 - 1120)
  // 3: Sunken Valley Channel (1137 - 1362) + Connected Harvest Village (1362 - 1640)
  // 4: Windmill Ridge, Vineyards & Olive Groves (1640 - 2130)
  // 5: Harvest Arch & Sanctuary Boulevard (2130 - 2470)

  // Waterwheel millhouse nestled right beside the sunken valley channel (s ~ 1400 -> d ~ 1190).
  const millPos = b.shore(-1, 1190, 15, 4)
  past.plaza(basis(millPos, 0.45), 24, 18, 0.8, 4)
  waterwheelMill(b, past, add(millPos, 0, 0.8, 0), 0.55)

  // Continuous cobblestone village lanes & central Piazza with Stone Well (d = 1365 - 1620).
  for (let d = 1375; d <= 1615; d += 30) {
    const cx = routeXAt(b, d)
    past.plaza(basis([cx, 0, -d], 0), 42, 32, 0.55, 2.5)
  }
  // Central Village Piazza, Stone Well, Market Stalls & Hay Cart near d = 1480 (s ~ 1720).
  const piazzaPos = b.shore(1, 1480, 17, 4)
  past.plaza(basis(piazzaPos, 0.12), 34, 30, 0.9, 4)
  villageWell(b, add(piazzaPos, 0, 0.9, 0))
  marketStall(b, add(piazzaPos, -8.5, 0.9, 7.5), 0.42, terracotta)
  marketStall(b, add(piazzaPos, 9.0, 0.9, -6.5), -0.35, 0x2b6e39)
  hayCart(b, add(piazzaPos, -9.5, 0.9, -7.5), 0.7)
  oliveTree(b, add(piazzaPos, 11.5, 0.9, 8.5), 1.1)

  // Hilltop Stone Village Chapel overlooking the Harvest Village around d = 1560 (s ~ 1820).
  const chapelSpot = b.shore(-1, 1560, 26, 8)
  const chapelHill = ridgeHill(b, chapelSpot, 34, 11, 'olive', 12, 1.12, 0.2)
  past.terrace(basis(add(chapelHill, 0, -1, 0), 0.35), 26, 28, 3.0, 15, 15, 15)
  villageChapel(b, past, add(chapelHill, 0, 2.0, 0), 0.35)

  // Tall Stone Watch-Silo / Dovecote Tower as a mid-course landmark on Windmill Ridge (d = 1790).
  const siloSpot = b.shore(-1, 1790, 22, 10)
  const siloHill = ridgeHill(b, siloSpot, 30, 14, 'olive', 12, 1.0, 0)
  watchSilo(b, add(siloHill, 0, -0.5, 0))
  oliveTree(b, add(siloHill, 10, 0, 6), 1.15)
  oliveTree(b, add(siloHill, -11, 0, 4), 1.05)

  // Continuous valley floor swaying wheat carpet along the rest of the course.
  wheat.valleySpan(b, 355, 1220, 20, 15)
  wheat.valleySpan(b, 1240, b.end + 40, 20, 15)

  let prevVillageLeft: P | null = null
  let prevVillageRight: P | null = null

  for (let i = 0, d = 376; d < b.end + 30; d += 38, i++) {
    const nearCrossing = meadowCrossings.some(c => Math.abs(-b.course.frame(c.s).z - d) < 36)
    const district = d < 640 ? 1 : d < 1120 ? 2 : d < 1640 ? 3 : d < 2125 ? 4 : 5

    for (const side of [-1, 1]) {
      // Dense roadside swaying golden wheat drifts along every district.
      const bank = b.shore(side, d, 9, 3)
      wheat.patch(b, bank, 14, 18, district === 2 ? 16 : 22, 3.0, 4.7)

      if (nearCrossing) continue

      if (district === 1) {
        // Mill Valley & Sunflower Terraces: grounded farmsteads, vineyard plots & sunflower beds.
        const spot = b.shore(side, d, 25, 8)
        if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
          farmstead(b, past, wheat, spot, -side * 0.42 + b.rand(-0.18, 0.18), (i + 1) % 8, b.rand(4.5, 9.5), i % 3 === 0)
        } else {
          const tH = b.rand(5.5, 10.5)
          ridgeHill(b, spot, 26, tH * 0.72, 'olive', 10, 1.0, -side * 0.2)
          past.terrace(basis(spot, -side * 0.25), 32, 26, tH, i % 2 ? 13 : 12, 15, tH + 8)
          hayBale(b, add(spot, 0, tH, 4), b.rand(0, 2), 2.0, true)
          cypress(b, add(spot, side * 14, 0, -8), b.rand(1.1, 1.5))
          sunflowerBed(b, b.shore(side, d, 11, 3), 9, 12, 14)
        }
      } else if (district === 2) {
        // Giant Tree Grove glades: hay bales, olive trees, stone lantern shrines.
        if (i % 2 === 0) {
          const spot = b.shore(side, d, 16, 6)
          hayBale(b, spot, b.rand(0, 3), 2.0, false)
          if (i % 4 === 0) oliveTree(b, add(spot, side * 8, 0, -5), 1.1)
          else cypress(b, add(spot, side * 8, 0, -6), b.rand(1.0, 1.4))
          if (side === 1 && i % 4 === 0) {
            b.box(add(spot, -4, -1, 3), 2.2, 4.8, 2.2, limestone)
            b.glow.cone(add(spot, -4, 3.8, 3), 0.65, 1.4, 0.65, 0xffd56e, 6)
            b.cone(add(spot, -4, 5.2, 3), 1.9, 1.4, 0, terracotta, 4)
          }
        }
      } else if (district === 3) {
        // Sunken Valley Channel (1137-1362) & Connected Harvest Village (1362-1640).
        const inChannel = d < 1365
        if (side === -1 && Math.abs(d - 1190) < 30) continue
        if (side === 1 && Math.abs(d - 1480) < 30) continue
        if (side === -1 && Math.abs(d - 1560) < 32) continue

        if (inChannel) {
          // Warmly enclose both channel flanks with terraced dry-stone walls, olive/wheat
          // embankments, cypress hedgerows and perched village cottages.
          const edge = b.shore(side, d, 14, 2)
          const wallH = b.rand(7.5, 13.5)
          const yaw = side * Math.PI * 0.5 + b.rand(-0.16, 0.16)
          ridgeHill(b, add(edge, side * 14, 0, 0), 28, wallH + 6, i % 2 === 0 ? 'olive' : 'wheat', 10, 1.25, 0)
          past.terrace(basis(edge, yaw), 32, 20, wallH, i % 2 === 0 ? 14 : 12, 15, wallH + 8)
          if (i % 2 === 0) {
            const style = [2, 3, 4, 6][(i + (side > 0 ? 1 : 0)) % 4]
            past.building(basis(add(edge, side * 2, wallH, 0), yaw), b.rand(13, 17), b.rand(10, 13), b.rand(8.5, 12.5), style, b.rand(4.2, 5.8), b.pick(roofTiles))
          } else {
            oliveTree(b, add(edge, 0, wallH, -5), 1.1)
            cypress(b, add(edge, side * 3, wallH, 6), 1.35)
            hayBale(b, add(edge, -side * 2, wallH, 4), 0.4, 1.8, false)
          }
          cypress(b, add(edge, -side * 3, wallH, -11), 1.2)
        } else {
          // Connected Harvest Village: stone plazas, linking dry-stone garden walls,
          // varied cottages, market stalls, hay carts & olive orchard rows.
          const spot = b.shore(side, d, 19, 5)
          const vYaw = side * Math.PI * 0.5 + b.rand(-0.24, 0.24)
          const yardH = b.rand(1.2, 3.2)
          past.terrace(basis(spot, vYaw), 28, 22, yardH, 15, 15, 8)
          const cottageAt = basis(add(spot, 0, yardH, 0), vYaw)
          const style = [0, 2, 3, 4, 6, 7][(i + (side > 0 ? 2 : 0)) % 6]
          past.building(cottageAt, b.rand(13.5, 19.5), b.rand(10.5, 14.5), b.rand(8.5, 15.0), style, b.rand(4.2, 6.8), b.pick(roofTiles))

          // Connect consecutive village yards with low dry-stone garden walls.
          const prev = side < 0 ? prevVillageLeft : prevVillageRight
          const anchor = add(spot, -side * 10, 0, 0)
          if (prev && Math.hypot(anchor[0] - prev[0], anchor[2] - prev[2]) < 56 && isClear(b, mix(prev, anchor, 0.5), 4)) {
            stoneWall(b, prev, anchor, 2.3)
          }
          if (side < 0) prevVillageLeft = anchor
          else prevVillageRight = anchor

          const yard = add(spot, -side * 10.5, yardH, 5)
          if (isClear(b, yard, 5)) {
            if (i % 3 === 0) marketStall(b, yard, vYaw, b.pick([terracotta, ochre, 0x2b6e39]))
            else if (i % 3 === 1) hayCart(b, yard, vYaw + 0.5)
            else {
              b.pole(yard, add(yard, 0, 6.2, 0), 0.15, darkOak)
              b.pole(add(yard, 0, 5.9, 0), add(yard, -side * 1.4, 5.9, 0), 0.11, iron)
              hangingLantern(b, add(yard, -side * 1.3, 5.9, 0), 0.65, 0.82)
            }
          }
          if (i % 2 === 1) oliveTree(b, add(spot, side * 12, 0, -8), 1.12)
          else cypress(b, add(spot, side * 12, 0, 8), 1.32)
        }
      } else if (district === 4) {
        // Windmill Ridge & Vineyard Terraces: vineyards, olive groves, hay stacks & hilltop barns.
        const nearMill = ridgeMills.some(([md, ms]) => ms === side && Math.abs(md - d) < 55)
        if (side === -1 && Math.abs(d - 1790) < 34) continue
        if (!nearMill) {
          const spot = b.shore(side, d, 26, 10)
          const mode = (i + (side > 0 ? 1 : 0)) % 3
          if (mode === 0) {
            vineyardPlot(b, past, spot, -side * 0.25, b.rand(5, 9))
          } else if (mode === 1) {
            farmstead(b, past, wheat, spot, -side * 0.35, (i + 3) % 8, b.rand(6, 12), i % 4 === 0)
            const f0 = b.shore(side, d - 14, 7, 1), f1 = b.shore(side, d + 14, 7, 1)
            if (isClear(b, f0, 4) && isClear(b, f1, 4)) fence(b, f0, f1, 5)
          } else {
            // Olive grove ridge with stacked golden hay bales.
            const top = ridgeHill(b, spot, 32, b.rand(10, 18), 'olive', 12, 1.2, side * 0.2)
            for (let c = -1; c <= 1; c++) {
              oliveTree(b, add(top, c * 7.5, -0.5, c * 3.5), b.rand(1.0, 1.3))
            }
            hayBale(b, add(top, -side * 8, -0.5, 9), 0.5, 2.0, true)
          }
        }
      } else {
        // Sunlit Sanctuary Boulevard (2,125 - 2,470 m): formal cypress & lantern promenade.
        const spot = b.shore(side, d, 11, 4)
        cypress(b, spot, 1.52)
        cypress(b, add(spot, side * 5.5, 0, -14), 1.35)
        const pillar = add(spot, -side * 2.8, 0, 7)
        if (isClear(b, pillar, 3)) {
          b.box(add(pillar, 0, -1, 0), 1.8, 5.4, 1.8, limestone)
          b.box(add(pillar, 0, 4.4, 0), 2.2, 0.4, 2.2, cream)
          b.glow.cone(add(pillar, 0, 4.8, 0), 0.58, 1.35, 0.58, 0xffd872, 6)
          b.cone(add(pillar, 0, 6.15, 0), 1.3, 0.9, 0.1, iron, 6)
        }
        if (i % 2 === 0) {
          const back = b.shore(side, d, 24, 20)
          const tH = b.rand(6, 11)
          ridgeHill(b, back, 26, tH * 0.72, i % 4 === 0 ? 'olive' : 'wheat', 10, 1.0, 0)
          past.terrace(basis(back, 0), 32, 26, tH, i % 4 === 0 ? 13 : 12, 15, tH + 8)
        }
      }
    }

    if (i % 10 === 9) flock(b, add(b.shore(i % 2 ? 1 : -1, d, 24), 0, 68, 0), 8)
    if (i === 18 || i === 36) {
      b.section()
      past.flush(b)
      wheat.flush(b)
    }
  }
  b.section()
  past.flush(b)
  wheat.flush(b)

  // --- 6. Five-Row Layered Countryside Horizon (overlapping sweeping ridges, zero floating slabs!) ---
  const rowSpecs = [
    // [extraOffset, radiusLo, radiusHi, heightLo, heightHi, stepD, sides]
    [48, 42, 60, 18, 36, 86, 12],     // Row 2: overlapping mid-near ridges & grounded Tuscan hamlets
    [122, 62, 88, 34, 62, 118, 10],   // Row 3: broad olive & wheat ridges + sentinel ancient oaks
    [220, 86, 120, 58, 100, 158, 10], // Row 4: sweeping valley foothills
    [345, 116, 158, 86, 140, 205, 8], // Row 5: distant golden-hour mountain horizon
  ]
  const hillKinds: HillKind[] = ['wheat', 'olive', 'wheat', 'vineyard']
  for (let rIdx = 0; rIdx < rowSpecs.length; rIdx++) {
    const [extra, rLo, rHi, hLo, hHi, stepD, segs] = rowSpecs[rIdx]
    for (let d = -120, k = 0; d < b.end + 360; d += stepD, k++) {
      for (const side of [-1, 1]) {
        const radius = b.rand(rLo, rHi)
        const hillH = b.rand(hLo, hHi)
        const offset = extra + b.rand(-12, 22)
        const base = b.shore(side, d + b.rand(-16, 16), radius, offset)
        // Keep the forward finish abbey sightline clear for rows behind the finish.
        if (d > b.end + 40 && Math.abs(base[0] - b.course.frame(b.course.length).x) < 120) continue

        const kind = hillKinds[(k + rIdx + (side > 0 ? 1 : 0)) % hillKinds.length]
        const aspect = b.rand(1.15, 1.48)
        const hYaw = b.rand(-0.42, 0.42)
        const crest = ridgeHill(b, base, radius, hillH, kind, segs, aspect, hYaw)

        if (rIdx === 0) {
          // Row 2: Grounded hilltop Tuscan hamlets & embedded stone terraces (skirt plunges to y < -4!).
          if (k % 2 === 0) {
            const yaw = b.rand(-0.45, 0.45)
            const vAt = basis(add(crest, 0, -0.5, 0), yaw)
            past.building(vAt, b.rand(17, 23), b.rand(12, 16), b.rand(10, 15), (k + (side > 0 ? 1 : 4)) % 8, b.rand(5, 7.2), b.pick(roofTiles))
            past.building(basis(add(crest, side * 14, -1.2, 6), yaw + 0.25), 12.5, 9.5, 8.5, (k + 2) % 8, 4.2, b.pick(roofTiles))
            cypress(b, add(crest, -11, -0.5, 5), 1.48)
            cypress(b, add(crest, 11, -0.5, -5), 1.36)
          } else {
            // Sized strictly inside the broad summit plateau & deeply skirted so zero corners ever float.
            const tW = Math.min(30, radius * 0.56)
            const tD = Math.min(26, radius * 0.52)
            past.terrace(basis(add(crest, 0, -1.5, 0), hYaw), tW, tD, 4.8, k % 3 === 0 ? 13 : 12, 15, hillH + 6)
            oliveTree(b, add(crest, -tW * 0.25, 3.3, 0), 1.15)
            cypress(b, add(crest, tW * 0.28, 3.3, -2), 1.35)
          }
        } else if (rIdx === 1 && (k + (side > 0 ? 1 : 0)) % 2 === 0) {
          // Row 3: Sentinel Ancient Oaks framing the horizon from every jump.
          giantTree(b, add(crest, 0, -3, 0), b.rand(54, 82), false, k % 4 === 0)
        } else if (rIdx === 2 && k % 3 === 0) {
          // Row 4: Occasional colossal distant skyline trees crowning the high ridges.
          giantTree(b, add(crest, 0, -4, 0), b.rand(64, 92), false, k % 6 === 0)
        }
      }
    }
    if (rIdx === 1) b.section()
  }
  b.section()

  // --- 7. Finish Finale: Sunlit Harvest Abbey Citadel & Clear World-Tree Skyline ---
  finishCitadel(b, past, wheat, rotors)
  b.section()
  past.flush(b)
  wheat.flush(b)

  // --- 8. Animated Windmill Sail Rotors (flushed individually with empty glow) ---
  for (const spec of rotors) windmillRotor(b, spec)
}
