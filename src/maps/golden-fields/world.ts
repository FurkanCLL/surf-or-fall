import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { meadowCrossings } from './course'
import { flock, foam } from '../../world/env/island'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { paintMeadowGround, Pastoral, type At } from './pastoral'
import type { MapWorld } from '../../world/types'

const stone = 0xeee2c8
const stoneWarm = 0xdccaa8
const stoneDark = 0x86745f
const plaster = 0xf7efd9
const oak = 0x5c3820
const oakLight = 0x8a5c36
const roofRed = 0xbc4a28
const copper = 0x3b7d6f
const iron = 0x2c3640
const gold = 0xf4bc3d
const hayGold = 0xe8b63e
const hayShade = 0xb98222

// Local frame helper: X right/along facade, Y up, Z forward/outward.
function basis(p: P, yaw: number): At {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => add(p, x * c - z * s, y, x * s + z * c)
}

function block(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
  const hw = w * 0.5, hd = d * 0.5
  const a = at(x - hw, y, z - hd), c = at(x + hw, y, z - hd)
  const e = at(x + hw, y, z + hd), f = at(x - hw, y, z + hd)
  const up = (v: P) => add(v, 0, h, 0)
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, up(v), up(u), tint, 0.78, 1.02)
  b.quad(up(a), up(c), up(e), up(f), tint, 1.05, 1.05)
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

type SitePad = { x: number; z: number; radius: number; blend: number; y: number }

// Seamless continuous heightfield valley on both banks of the reflective river.
// Every hamlet, mill and landmark registers a smooth level pad so buildings sit
// flush on sculpted natural terraces with zero slope clipping or floating corners.
class MeadowValley {
  private pads: SitePad[] = []
  private shoreLeft: number[] = []
  private shoreRight: number[] = []
  private readonly zStart = 110
  private readonly zStep = 14
  private readonly rows: number
  private readonly endD: number
  private readonly endX: number

  constructor(private b: Landscape) {
    this.endD = b.end + 420
    this.endX = b.course.frame(b.course.length).x
    this.rows = Math.ceil((this.zStart + this.endD) / this.zStep) + 1

    const rawL: number[] = []
    const rawR: number[] = []
    for (let i = 0; i < this.rows; i++) {
      const d = i * this.zStep - this.zStart
      const leftEdge = b.shore(-1, d, 11, 5)[0]
      const rightEdge = b.shore(1, d, 11, 5)[0]
      const lakeOpen = d > b.end - 30 ? smoothstep(b.end - 30, b.end + 110, d) * 34 : 0
      rawL.push(leftEdge - lakeOpen)
      rawR.push(rightEdge + lakeOpen)
    }

    // Smooth shoreline along the valley while never stepping inward toward the ride corridor.
    for (let i = 0; i < this.rows; i++) {
      let sumL = 0, sumR = 0, cnt = 0
      for (let k = -2; k <= 2; k++) {
        const idx = Math.max(0, Math.min(this.rows - 1, i + k))
        sumL += rawL[idx]
        sumR += rawR[idx]
        cnt++
      }
      this.shoreLeft.push(Math.min(rawL[i], sumL / cnt))
      this.shoreRight.push(Math.max(rawR[i], sumR / cnt))
    }
  }

  shoreX(side: number, d: number) {
    const f = (d + this.zStart) / this.zStep
    const i = Math.max(0, Math.min(this.rows - 2, Math.floor(f)))
    const t = Math.max(0, Math.min(1, f - i))
    const arr = side < 0 ? this.shoreLeft : this.shoreRight
    return arr[i] + (arr[i + 1] - arr[i]) * t
  }

  rawHeight(x: number, z: number, side: number): number {
    const d = -z
    const sx = this.shoreX(side, d)
    const lat = (x - sx) * side
    if (lat <= -6) return -2.6
    if (lat < 0) return -2.6 + (lat + 6) / 6 * 2.6

    const shelf = smoothstep(0, 20, lat) * 5.0
    const rollA = Math.sin(d * 0.0085 + side * 0.9) * Math.cos(lat * 0.015 + 0.4)
    const rollB = Math.sin(d * 0.0185 - lat * 0.019 + side * 1.7) * 0.55
    const rollC = Math.cos(d * 0.0046 + lat * 0.008) * 0.72
    const hills = smoothstep(10, 155, lat) * (21 + 13 * rollA + 8 * rollB + 9 * rollC)
    const horizon = smoothstep(125, 440, lat) * (58 + 24 * Math.sin(d * 0.0061 + side * 2.1) + 14 * Math.cos(d * 0.013))
    const channelEase = 1 - 0.28 * Math.exp(-(((d - 1250) / 140) ** 2)) * (1 - smoothstep(45, 160, lat))
    return Math.max(0.15, (shelf + hills) * channelEase + horizon)
  }

  height(x: number, z: number, side: number): number {
    let h = this.rawHeight(x, z, side)
    for (const pad of this.pads) {
      const dist = Math.hypot(x - pad.x, z - pad.z)
      if (dist >= pad.radius + pad.blend) continue
      const w = 1 - smoothstep(pad.radius, pad.radius + pad.blend, dist)
      h = h + (pad.y - h) * w
    }
    return h
  }

  addPad(side: number, d: number, inland: number, radius: number, blend = 16, minH = 2.6): P {
    const x = this.shoreX(side, d) + side * inland
    const z = -d
    const y = Math.max(minH, this.rawHeight(x, z, side))
    this.pads.push({ x, z, radius, blend, y })
    return [x, y, z]
  }

  addPadAt(x: number, z: number, radius: number, blend: number, y: number): P {
    this.pads.push({ x, z, radius, blend, y })
    return [x, y, z]
  }

  inPad(x: number, z: number, margin = 1.5) {
    for (const pad of this.pads) {
      const r = pad.radius + margin
      if ((x - pad.x) ** 2 + (z - pad.z) ** 2 < r * r) return true
    }
    return false
  }

  private groundColor(x: number, y: number, z: number, lat: number, out: Color) {
    if (y < 0.85) {
      out.setHex(0x6d745c)
      return
    }
    if (y < 3.4 && lat < 17) {
      const t = smoothstep(0.85, 3.4, y)
      out.setHex(0x4e7932).lerp(new Color(0x9cb33e), t * 0.65)
      return
    }
    const patch = Math.sin(x * 0.011 + Math.sin(z * 0.008) * 1.4) * Math.cos(z * 0.0095 + x * 0.004)
    const strip = Math.sin(x * 0.028 + z * 0.015) * 0.5 + 0.5
    if (patch > 0.44) {
      out.setHex(0x628533).lerp(new Color(0x88a440), strip * 0.55)
    } else if (patch < -0.60) {
      out.setHex(0xc78730).lerp(new Color(0xe4ae46), strip * 0.5)
    } else {
      out.setHex(0xdda328).lerp(new Color(0xfcd95e), 0.38 + strip * 0.62)
    }
    const crestBoost = 0.91 + smoothstep(10, 85, y) * 0.16
    out.multiplyScalar(crestBoost)
  }

  buildMesh() {
    const material = new MeshLambertMaterial({
      map: typeof document === 'undefined' ? null : paintMeadowGround(),
      vertexColors: true,
      side: DoubleSide,
    })
    const lats = [-8, -1.5, 4.5, 13, 25, 42, 66, 98, 138, 186, 245, 320, 420]
    const cols = lats.length
    const rowsPerChunk = 32 // 7 terrain chunks to keep total batch count well under 55
    const tint = new Color()

    for (let startRow = 0; startRow < this.rows - 1; startRow += rowsPerChunk) {
      const endRow = Math.min(this.rows - 1, startRow + rowsPerChunk)
      const xyz: number[] = []
      const uv: number[] = []
      const rgb: number[] = []

      const pushVert = (x: number, y: number, z: number, lat: number) => {
        xyz.push(x, y, z)
        uv.push(x * 0.032, z * 0.032)
        this.groundColor(x, y, z, lat, tint)
        rgb.push(tint.r, tint.g, tint.b)
      }

      for (const side of [-1, 1]) {
        for (let r = startRow; r < endRow; r++) {
          const d0 = r * this.zStep - this.zStart
          const d1 = (r + 1) * this.zStep - this.zStart
          const sx0 = this.shoreX(side, d0)
          const sx1 = this.shoreX(side, d1)
          for (let c = 0; c < cols - 1; c++) {
            const l0 = lats[c], l1 = lats[c + 1]
            const x00 = sx0 + side * l0, z00 = -d0, y00 = this.height(x00, z00, side)
            const x10 = sx0 + side * l1, z10 = -d0, y10 = this.height(x10, z10, side)
            const x01 = sx1 + side * l0, z01 = -d1, y01 = this.height(x01, z01, side)
            const x11 = sx1 + side * l1, z11 = -d1, y11 = this.height(x11, z11, side)
            if (side > 0) {
              pushVert(x00, y00, z00, l0); pushVert(x10, y10, z10, l1); pushVert(x11, y11, z11, l1)
              pushVert(x00, y00, z00, l0); pushVert(x11, y11, z11, l1); pushVert(x01, y01, z01, l0)
            } else {
              pushVert(x00, y00, z00, l0); pushVert(x11, y11, z11, l1); pushVert(x10, y10, z10, l1)
              pushVert(x00, y00, z00, l0); pushVert(x01, y01, z01, l0); pushVert(x11, y11, z11, l1)
            }
          }
        }
      }

      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
      geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
      geo.computeVertexNormals()
      const mesh = new Mesh(geo, material)
      mesh.name = 'Golden valley terrain'
      this.b.group.add(mesh)
    }

    // Broad sculpted finish abbey peninsula and distant golden hills closing the horizon.
    const xyz: number[] = [], uv: number[] = [], rgb: number[] = []
    const endZ = -this.b.end
    const pushEnd = (x: number, y: number, z: number, lat: number) => {
      xyz.push(x, y, z)
      uv.push(x * 0.032, z * 0.032)
      this.groundColor(x, y, z, lat, tint)
      rgb.push(tint.r, tint.g, tint.b)
    }
    const nx = 26, nz = 12
    const endH = (x: number, z: number) => {
      const dx = x - this.endX
      const dz = endZ - z
      if (dz < 85) return -2.5
      const rise = smoothstep(88, 128, dz) * 14
      const radialSlope = Math.exp(-(((dx / 150) ** 2)))
      const backdrop = smoothstep(175, 420, dz) * (55 + 22 * Math.cos(dx * 0.015) + 12 * Math.sin(dx * 0.031))
      let h = -2.5 + rise * (0.45 + 0.55 * radialSlope) + backdrop
      for (const pad of this.pads) {
        const dist = Math.hypot(x - pad.x, z - pad.z)
        if (dist < pad.radius + pad.blend) {
          const w = 1 - smoothstep(pad.radius, pad.radius + pad.blend, dist)
          h = h + (pad.y - h) * w
        }
      }
      return h
    }
    for (let iz = 0; iz < nz; iz++) {
      const z0 = endZ - (84 + iz * 32)
      const z1 = endZ - (84 + (iz + 1) * 32)
      for (let ix = 0; ix < nx; ix++) {
        const x0 = this.endX - 390 + ix * 30
        const x1 = this.endX - 390 + (ix + 1) * 30
        const y00 = endH(x0, z0), y10 = endH(x1, z0), y01 = endH(x0, z1), y11 = endH(x1, z1)
        const l0 = Math.max(0, y00 * 2.5), l1 = Math.max(0, y11 * 2.5)
        pushEnd(x0, y00, z0, l0); pushEnd(x1, y10, z0, l0); pushEnd(x1, y11, z1, l1)
        pushEnd(x0, y00, z0, l0); pushEnd(x1, y11, z1, l1); pushEnd(x0, y01, z1, l0)
      }
    }
    const endGeo = new BufferGeometry()
    endGeo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
    endGeo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    endGeo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
    endGeo.computeVertexNormals()
    const endMesh = new Mesh(endGeo, material)
    endMesh.name = 'Golden valley finale terrain'
    this.b.group.add(endMesh)
  }
}

// Lush GPU-animated swaying golden wheat sheaves, sunlit sunflowers, poppies and reeds.
// Uses lean crossed curved wheat fans (12 tris per rich sheaf) so thousands of swaying
// golden clusters blanket the rolling hills like a living harvest ocean.
class WheatField {
  private material: ShaderMaterial
  private xyz = new Float32Array(131072)
  private uv = new Float32Array(87384)
  private rgb = new Float32Array(131072)
  private vCount = 0
  private palette = new Map<number, Color>()

  constructor() {
    this.material = new ShaderMaterial({
      side: DoubleSide,
      fog: true,
      uniforms: { ...UniformsUtils.clone(UniformsLib.fog), clock: { value: 0 } },
      vertexShader: `
        #include <fog_pars_vertex>
        attribute vec3 color;
        uniform float clock;
        varying vec3 vColor;
        varying float vTip;
        varying float vWave;
        void main() {
          vColor = color;
          vTip = uv.y;
          vec3 p = position;
          float gustA = sin(p.x * .052 + p.z * .038 - clock * 2.1);
          float gustB = sin(p.x * .115 - p.z * .085 - clock * 3.0 + uv.x * 4.5);
          float bend = (gustA * .72 + gustB * .28) * (uv.y * uv.y);
          p.x += bend * .82;
          p.z += bend * .42;
          p.y -= abs(bend) * .20 * uv.y;
          vWave = gustA * .5 + .5;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec3 vColor;
        varying float vTip;
        varying float vWave;
        void main() {
          float rootShade = mix(.56, 1.06, smoothstep(0., .68, vTip));
          vec3 col = vColor * rootShade;
          float ear = smoothstep(.55, .96, vTip);
          col += vec3(.24, .18, .04) * ear * (.38 + .62 * vWave);
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
  }

  private ensure(extraVerts: number) {
    if ((this.vCount + extraVerts) * 3 <= this.xyz.length) return
    const next = this.xyz.length * 2
    const nx = new Float32Array(next), nr = new Float32Array(next)
    const nu = new Float32Array(Math.ceil((next / 3) * 2))
    nx.set(this.xyz); nr.set(this.rgb); nu.set(this.uv)
    this.xyz = nx; this.rgb = nr; this.uv = nu
  }

  private push(p: P, u: number, v: number, hex: number, shade: number) {
    let col = this.palette.get(hex)
    if (!col) {
      col = new Color(hex)
      this.palette.set(hex, col)
    }
    const i3 = this.vCount * 3, i2 = this.vCount * 2
    this.xyz[i3] = p[0]; this.xyz[i3 + 1] = p[1]; this.xyz[i3 + 2] = p[2]
    this.rgb[i3] = col.r * shade; this.rgb[i3 + 1] = col.g * shade; this.rgb[i3 + 2] = col.b * shade
    this.uv[i2] = u; this.uv[i2 + 1] = v
    this.vCount++
  }

  // Slender arching blade with sunlit nodding ear (3 tris per stalk).
  private blade(root: P, angle: number, height: number, width: number, phase: number, stemHex: number, earHex: number) {
    this.ensure(9)
    const cx = Math.cos(angle), cz = Math.sin(angle)
    const leanX = -cz * height * 0.28, leanZ = cx * height * 0.28
    const hw = width * 0.5, mw = width * 0.42
    const bL: P = [root[0] - cx * hw, root[1] - 0.25, root[2] - cz * hw]
    const bR: P = [root[0] + cx * hw, root[1] - 0.25, root[2] + cz * hw]
    const mL: P = [root[0] - cx * mw + leanX * 0.48, root[1] + height * 0.64, root[2] - cz * mw + leanZ * 0.48]
    const mR: P = [root[0] + cx * mw + leanX * 0.48, root[1] + height * 0.64, root[2] + cz * mw + leanZ * 0.48]
    const tip: P = [root[0] + leanX, root[1] + height, root[2] + leanZ]

    this.push(bL, phase, 0, stemHex, 0.80)
    this.push(bR, phase, 0, stemHex, 0.88)
    this.push(mR, phase, 0.64, stemHex, 1.0)
    this.push(bL, phase, 0, stemHex, 0.80)
    this.push(mR, phase, 0.64, stemHex, 1.0)
    this.push(mL, phase, 0.64, stemHex, 0.96)
    this.push(mL, phase, 0.66, earHex, 1.05)
    this.push(mR, phase, 0.66, earHex, 1.0)
    this.push(tip, phase, 1.0, earHex, 1.18)
  }

  // Natural waist-to-shoulder golden wheat sheaf (4 arching stalks + wildflowers or blooming sunflowers).
  sheaf(b: Landscape, root: P, scale = 1, kind: 'wheat' | 'reed' | 'sunflower' = 'wheat') {
    const phase = b.rand(0, 1)
    const a0 = b.rand(0, TAU)
    const count = kind === 'reed' ? 3 : 4
    for (let i = 0; i < count; i++) {
      const a = a0 + i * (Math.PI / count) + b.rand(-0.25, 0.25)
      const spread = (kind === 'wheat' ? 1.45 : 0.85) * scale
      const ox = Math.cos(a + 0.9) * b.rand(0.18, spread)
      const oz = Math.sin(a + 0.9) * b.rand(0.18, spread)
      const h = (kind === 'reed' ? b.rand(1.5, 2.3) : kind === 'sunflower' ? b.rand(1.8, 2.6) : b.rand(1.35, 2.25)) * scale
      const w = (kind === 'reed' ? 0.30 : 0.56) * scale
      const stem = kind === 'reed' ? (i % 2 ? 0x3a6f35 : 0x52883f)
        : kind === 'sunflower' ? 0x457332
          : (i % 2 ? 0xdca428 : 0xc98b1e)
      const ear = kind === 'reed' ? 0x7aa444
        : kind === 'sunflower' ? 0xffd22e
          : (i % 2 ? 0xffe478 : 0xf4c242)
      this.blade([root[0] + ox, root[1], root[2] + oz], a, h, w, phase + i * 0.16, stem, ear)
    }
    if (kind === 'sunflower') {
      // Bright golden sunflower head + warm brown center nodding in the breeze.
      this.ensure(6)
      const fx = root[0], fz = root[2], fy = root[1] + 2.2 * scale, r = 0.58 * scale
      this.push([fx - r, fy, fz], phase, 0.85, 0xffd026, 1.12)
      this.push([fx + r, fy, fz + r * 0.4], phase, 0.85, 0xffd026, 1.05)
      this.push([fx, fy + r * 1.35, fz - r * 0.2], phase, 0.95, 0xffe768, 1.18)
      this.push([fx - r * 0.42, fy + r * 0.28, fz + 0.08], phase, 0.88, 0x5a3518, 0.95)
      this.push([fx + r * 0.42, fy + r * 0.28, fz + 0.14], phase, 0.88, 0x5a3518, 0.95)
      this.push([fx, fy + r * 0.85, fz + 0.04], phase, 0.92, 0x482710, 0.95)
    } else if (kind === 'wheat' && b.rand() < 0.34) {
      // Bright scarlet poppies, cobalt cornflowers and cream daisies peeking through golden grain.
      this.ensure(3)
      const fx = root[0] + b.rand(-1.0, 1.0) * scale
      const fz = root[2] + b.rand(-1.0, 1.0) * scale
      const fy = root[1] + b.rand(1.15, 1.95) * scale
      const flower = b.rand() < 0.56 ? 0xe53c28 : b.rand() < 0.82 ? 0x3b7ae6 : 0xfff6dc
      const sz = 0.34 * scale
      this.push([fx - sz, fy, fz], phase, 0.72, flower, 1.02)
      this.push([fx + sz, fy, fz + sz * 0.5], phase, 0.72, flower, 1.06)
      this.push([fx, fy + sz * 1.3, fz - sz * 0.3], phase, 0.84, flower, 1.14)
    }
  }

  flush(b: Landscape) {
    if (!this.vCount) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(this.xyz.slice(0, this.vCount * 3), 3))
    geo.setAttribute('uv', new BufferAttribute(this.uv.slice(0, this.vCount * 2), 2))
    geo.setAttribute('color', new BufferAttribute(this.rgb.slice(0, this.vCount * 3), 3))
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Swaying golden wheat'
    mesh.userData.flow = (time: number) => { this.material.uniforms.clock.value = time }
    b.group.add(mesh)
    this.vCount = 0
  }
}

// Sculpted Mediterranean cypress with slender layered foliage sprays.
function cypress(b: Landscape, p: P, k: number) {
  b.cone(add(p, 0, -1.6, 0), 0.52 * k, 4.6 * k, 0.36 * k, oak, 6)
  const tones = [0x1c4532, 0x24563a, 0x2e6840, 0x3f7c44, 0x5d9448]
  for (let i = 0; i < 5; i++) {
    const spread = (2.7 - i * 0.42) * k
    b.rock(add(p, Math.sin(i * 1.4) * 0.3, (3.2 + i * 2.2) * k, Math.cos(i * 1.4) * 0.3), spread, 3.6 * k, spread, tones[i])
  }
}

// Warm storybook orchard / golden-blossom tree with forked boughs and layered foliage sprays.
function orchardTree(b: Landscape, p: P, k: number, tint: 'gold' | 'olive' | 'amber') {
  b.cone(add(p, 0, -1.8, 0), 0.76 * k, 5.8 * k, 0.44 * k, oak, 6)
  const fork = add(p, 0, 4.4 * k, 0)
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.5
    b.pole(fork, radial(p, 2.3 * k, 6.8 * k, a), 0.30 * k, oak, 0.5)
  }
  const pal = tint === 'gold'
    ? [0x9e721e, 0xd8a32f, 0xf7cd52, 0xffe482]
    : tint === 'amber'
      ? [0x8c441c, 0xc86c28, 0xed9a3a, 0xffbe62]
      : [0x264c2c, 0x3f6e34, 0x67903d, 0x8fb04c]
  b.rock(add(p, 0, 6.4 * k, 0), 4.9 * k, 2.1 * k, 4.7 * k, pal[0])
  b.rock(add(p, 2.2 * k, 7.1 * k, 1.2 * k), 3.6 * k, 1.8 * k, 3.4 * k, pal[1])
  b.rock(add(p, -2.3 * k, 7.3 * k, -1.0 * k), 3.5 * k, 1.8 * k, 3.3 * k, pal[1])
  b.rock(add(p, -0.5 * k, 7.9 * k, 2.1 * k), 3.1 * k, 1.7 * k, 3.0 * k, pal[2])
  b.rock(add(p, 0.6 * k, 8.7 * k, -0.6 * k), 2.8 * k, 1.6 * k, 2.7 * k, pal[3])
}

// Golden harvest hayrick mound with timber pitch-pole, dotting distant and mid rolling ridges.
function hayrick(b: Landscape, p: P, k = 1) {
  b.cone(add(p, 0, -1.2, 0), 3.4 * k, 2.6 * k, 3.8 * k, hayShade, 8)
  b.cone(add(p, 0, 1.4 * k, 0), 3.8 * k, 3.6 * k, 0.35 * k, hayGold, 8)
  b.pole(add(p, 0, 1.0 * k, 0), add(p, 0.2 * k, 5.8 * k, -0.1 * k), 0.14 * k, oak)
}

// Rustic wooden harvest hay-wagon for courtyard farmsteads.
function hayCart(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  block(b, at, 0, 1.15, 0, 5.4, 0.38, 2.8, oak)
  block(b, at, 0, 1.55, 0, 4.6, 1.75, 2.4, hayGold)
  b.rock(at(0, 3.2, 0), 2.4, 0.95, 1.35, 0xf7cf58)
  for (const sx of [-1.8, 1.8]) {
    for (const sz of [-1.45, 1.45]) {
      b.cone(at(sx, 0.95, sz), 0.92, 0.22, 0.92, oakLight, 8)
    }
  }
  b.pole(at(2.7, 1.25, -0.6), at(4.8, 0.55, -0.6), 0.12, oak)
  b.pole(at(2.7, 1.25, 0.6), at(4.8, 0.55, 0.6), 0.12, oak)
}

// Low leafy meadow hedgerow strip following exact terrain contours across rolling ridges.
function hedgerow(b: Landscape, valley: MeadowValley, side: number, a: [number, number], c: [number, number]) {
  const dist = Math.hypot(c[0] - a[0], c[1] - a[1])
  const count = Math.max(4, Math.round(dist / 6.5))
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const x = a[0] + (c[0] - a[0]) * t
    const z = a[1] + (c[1] - a[1]) * t
    if (valley.inPad(x, z, 6)) continue
    const y = valley.height(x, z, side)
    if (y < 2.2) continue
    const col = i % 3 === 0 ? 0x356430 : i % 3 === 1 ? 0x4f7f35 : 0x6f943c
    b.rock([x, y + 1.15, z], 3.4, 1.85, 3.1, col)
  }
}

// Delicate bronze hanging lantern suspended on a thin iron rod.
function hangingLantern(b: Landscape, top: P, drop: number, glowHex = 0xffe084) {
  const lamp = add(top, 0, -drop, 0)
  b.pole(top, add(lamp, 0, 0.6, 0), 0.055, iron)
  b.cone(add(lamp, 0, 0.42, 0), 0.62, 0.38, 0.1, iron, 6)
  b.glow.cone(add(lamp, 0, -0.35, 0), 0.36, 0.78, 0.42, glowHex, 6)
  b.cone(add(lamp, 0, -0.58, 0), 0.36, 0.24, 0.08, iron, 6)
}

// Storybook pastoral hot-air balloon drifting serenely high above the golden hills.
function harvestBalloon(b: Landscape, p: P, scale: number, mainHex: number, stripeHex: number) {
  const k = scale
  const rings: Array<[number, number]> = [
    [0, 1.4], [2.4, 4.4], [5.8, 7.2], [9.6, 8.4], [13.4, 7.5], [16.8, 4.8], [19.0, 0.2],
  ]
  const segs = 12
  for (let i = 0; i < rings.length - 1; i++) {
    const [y0, r0] = rings[i], [y1, r1] = rings[i + 1]
    for (let j = 0; j < segs; j++) {
      const a0 = j * TAU / segs, a1 = (j + 1) * TAU / segs
      const col = j % 2 === 0 ? mainHex : i === 2 || i === 3 ? gold : stripeHex
      b.quad(
        radial(p, r0 * k, y0 * k, a0), radial(p, r0 * k, y0 * k, a1),
        radial(p, r1 * k, y1 * k, a1), radial(p, r1 * k, y1 * k, a0),
        col, 0.85, 1.06,
      )
    }
  }
  // Glowing warm burner flame inside the balloon throat + suspended wicker basket.
  b.glow.rock(add(p, 0, 0.2 * k, 0), 0.9 * k, 1.2 * k, 0.9 * k, 0xffd268)
  const basketY = -4.2 * k
  b.box(add(p, 0, basketY, 0), 2.8 * k, 2.2 * k, 2.8 * k, oakLight)
  for (const sx of [-1.2, 1.2]) for (const sz of [-1.2, 1.2]) {
    b.pole(add(p, sx * k, basketY + 2.2 * k, sz * k), add(p, sx * 0.9 * k, 0.5 * k, sz * 0.9 * k), 0.08 * k, oak)
  }
}

// Colossal Ghibli-inspired ancient oak / world-tree with seamless overlapping trunk,
// curved flared roots, sweeping forked boughs and lush billowing golden-olive canopy.
function giantTree(b: Landscape, p: P, height: number, golden = true, lanterns = false) {
  const s = height / 68
  const base = add(p, 0, -4.5 * s, 0)
  const midTrunk = add(p, 0.6 * s, height * 0.24, -0.3 * s)
  const trunkTop = add(p, 1.4 * s, height * 0.48, -0.8 * s)
  const bark = 0x5a3a23
  const barkDark = 0x452b19

  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.3
    const rootOut = radial(p, 6.4 * s, -3.0 * s, a)
    const rootHi = radial(p, 2.2 * s, height * 0.15, a)
    b.pole(rootOut, rootHi, 1.85 * s, i % 2 ? bark : barkDark, 0.55)
  }

  // Clean overlapping trunk sections so no seam ever shows.
  b.cone(base, 4.5 * s, height * 0.24 + 6.5 * s, 3.25 * s, bark, 9, midTrunk[0] - base[0], midTrunk[2] - base[2], false)
  b.cone(midTrunk, 3.35 * s, height * 0.27, 2.3 * s, bark, 8, trunkTop[0] - midTrunk[0], trunkTop[2] - midTrunk[2], false)

  const deepLeaf = golden ? 0x6c6e26 : 0x2d5830
  const midLeaf = golden ? 0xc4952b : 0x4e7c38
  const sunLeaf = golden ? 0xf0be44 : 0x91ad3e
  const crownLeaf = golden ? 0xfbe070 : 0xc6c84d

  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.42
    const reach = (14.5 + (i % 2) * 5) * s
    const lift = height * (0.68 + (i % 3) * 0.06)
    const elbow = radial(p, reach * 0.56, height * 0.57, a)
    const tip = radial(p, reach, lift, a + 0.12)
    b.pole(add(trunkTop, 0, -2.5 * s, 0), elbow, 1.45 * s, bark, 0.62)
    b.pole(elbow, tip, 0.92 * s, bark, 0.45)

    b.rock(add(tip, 0, -2.2 * s, 0), 10.2 * s, 3.8 * s, 9.6 * s, deepLeaf)
    b.rock(tip, 11.4 * s, 4.5 * s, 10.6 * s, i % 2 ? midLeaf : sunLeaf)
    b.rock(add(tip, Math.cos(a) * 3.8 * s, 2.8 * s, Math.sin(a) * 3.8 * s), 8.2 * s, 3.4 * s, 7.6 * s, sunLeaf)
    b.rock(add(tip, -Math.sin(a) * 3.2 * s, 3.6 * s, Math.cos(a) * 3.2 * s), 6.4 * s, 2.8 * s, 6.0 * s, crownLeaf)
    b.rock(add(elbow, 0, 4.8 * s, 0), 8.8 * s, 3.8 * s, 8.2 * s, midLeaf)

    if (i % 2 === 0) {
      const vineTop = radial(p, reach * 0.78, lift - 2.6 * s, a)
      b.pole(vineTop, add(vineTop, 0, -7.8 * s, 0), 0.14 * s, 0x748a34, 0.25)
    }
    if (lanterns && i % 2 === 1) {
      hangingLantern(b, radial(p, reach * 0.65, height * 0.56, a), 3.6 * s)
    }
  }

  const apex = add(p, 0.8 * s, height * 0.84, -0.5 * s)
  b.rock(add(apex, 0, -3.2 * s, 0), 15.8 * s, 5.4 * s, 15.0 * s, midLeaf)
  b.rock(apex, 13.8 * s, 5.6 * s, 13.0 * s, sunLeaf)
  b.rock(add(apex, -4.0 * s, 3.8 * s, 2.6 * s), 9.2 * s, 3.8 * s, 8.6 * s, crownLeaf)
  b.rock(add(apex, 4.4 * s, 3.4 * s, -3.0 * s), 8.4 * s, 3.6 * s, 8.0 * s, crownLeaf)
  b.rock(add(apex, 0.4 * s, 6.2 * s, 0.4 * s), 7.2 * s, 3.2 * s, 6.8 * s, crownLeaf)
}

// Rustic stone and timber countryside windmill with rotating wooden-lattice canvas sails.
function windmill(
  b: Landscape, rotorMat: MeshLambertMaterial, p: P, scale: number,
  yaw: number, speed: number, phase: number,
) {
  const at = basis(p, yaw)
  const k = scale
  const h = 23 * k
  const hub = at(0, h + 0.9 * k, 4.45 * k)

  b.cone(add(p, 0, -5 * k, 0), 6.8 * k, 6.6 * k, 5.9 * k, stoneDark, 12)
  b.cone(add(p, 0, 1.4 * k, 0), 5.6 * k, h * 0.88, 3.65 * k, plaster, 12)
  b.cone(add(p, 0, h * 0.72, 0), 4.65 * k, 0.7 * k, 4.65 * k, oak, 12)
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10
    const post = radial(add(p, 0, h * 0.74, 0), 4.45 * k, 0, a)
    b.pole(post, add(post, 0, 1.6 * k, 0), 0.13 * k, oak)
    const next = radial(add(p, 0, h * 0.74, 0), 4.45 * k, 1.55 * k, a + TAU / 10)
    b.pole(add(post, 0, 1.55 * k, 0), next, 0.11 * k, oakLight)
  }
  block(b, at, 0, 1.2 * k, 5.1 * k, 2.3 * k, 3.6 * k, 0.7 * k, oak)
  // Local-oriented recessed warm windows flush with the rotated mill cone.
  for (const [wy, wz, ww, wh] of [[9.8, 4.82, 0.72, 1.05], [15.2, 4.28, 0.64, 0.92]]) {
    b.quad(at(-ww * 1.25 * k, (wy - wh * 1.15) * k, wz * k), at(ww * 1.25 * k, (wy - wh * 1.15) * k, wz * k),
      at(ww * 1.25 * k, (wy + wh * 1.15) * k, wz * k), at(-ww * 1.25 * k, (wy + wh * 1.15) * k, wz * k), oak, 0.85, 0.95)
    b.glow.quad(at(-ww * k, (wy - wh) * k, (wz + 0.08) * k), at(ww * k, (wy - wh) * k, (wz + 0.08) * k),
      at(ww * k, (wy + wh) * k, (wz + 0.08) * k), at(-ww * k, (wy + wh) * k, (wz + 0.08) * k), 0xffd87a, 0.96, 1.06)
  }
  b.cone(add(p, 0, h * 0.88, 0), 4.25 * k, 5.8 * k, 0.35 * k, roofRed, 12)
  b.pole(at(0, h * 0.9, -3.5 * k), at(0, 2.8 * k, -9.2 * k), 0.24 * k, oak)
  b.rock(hub, 0.95 * k, 0.95 * k, 1.15 * k, oak)

  const sailLen = 13.8 * k
  const xyz: number[] = [], rgb: number[] = []
  const cWood = new Color(oak), cSail = new Color(0xfaf0d8), cTrim = new Color(roofRed)
  const pushTri = (a: P, c: P, d: P, col: Color, shade = 1) => {
    for (const v of [a, c, d]) {
      xyz.push(v[0], v[1], v[2])
      rgb.push(col.r * shade, col.g * shade, col.b * shade)
    }
  }
  const pushQuad = (a: P, c: P, d: P, e: P, col: Color, shade = 1) => {
    pushTri(a, c, d, col, shade)
    pushTri(a, d, e, col, shade)
  }
  for (let i = 0; i < 4; i++) {
    const a = phase + i * TAU / 4
    const ca = Math.cos(a), sa = Math.sin(a)
    const pt = (r: number, t: number, z = 0): P => [r * ca - t * sa, r * sa + t * ca, z]
    pushQuad(pt(0, -0.22 * k, 0), pt(sailLen, -0.14 * k, 0), pt(sailLen, 0.14 * k, 0), pt(0, 0.22 * k, 0), cWood, 0.95)
    const r0 = 2.6 * k, r1 = sailLen - 1.9 * k, r2 = sailLen
    pushQuad(pt(r0, 0.18 * k, 0.08 * k), pt(r1, 0.16 * k, 0.08 * k), pt(r1, 2.35 * k, 0.26 * k), pt(r0, 2.55 * k, 0.26 * k), cSail, 1.04)
    pushQuad(pt(r1, 0.16 * k, 0.08 * k), pt(r2, 0.14 * k, 0.08 * k), pt(r2, 2.22 * k, 0.26 * k), pt(r1, 2.35 * k, 0.26 * k), cTrim, 1.0)
    for (let j = 0; j < 5; j++) {
      const rr = r0 + (j / 4) * (r2 - r0)
      pushQuad(pt(rr - 0.08 * k, 0.1 * k, 0.1 * k), pt(rr + 0.08 * k, 0.1 * k, 0.1 * k), pt(rr + 0.08 * k, 2.45 * k, 0.28 * k), pt(rr - 0.08 * k, 2.45 * k, 0.28 * k), cWood, 0.85)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const rotor = new Mesh(geo, rotorMat)
  rotor.name = 'Windmill sails'
  rotor.position.set(hub[0], hub[1], hub[2])
  rotor.rotation.order = 'YXZ'
  rotor.rotation.y = -yaw
  rotor.userData.spin = (time: number) => {
    rotor.rotation.z = time * speed
  }
  b.group.add(rotor)
}

// Stone round dovecote / grain silo with conical terracotta roof and flush local window.
function stoneSilo(b: Landscape, p: P, k = 1, yaw = 0) {
  const at = basis(p, yaw)
  b.cone(add(p, 0, -4, 0), 4.4 * k, 18.5 * k, 3.8 * k, stoneWarm, 10)
  b.cone(add(p, 0, 14.3 * k, 0), 4.6 * k, 5.2 * k, 0.2 * k, roofRed, 10)
  b.quad(at(-0.72 * k, 9.5 * k, 4.05 * k), at(0.72 * k, 9.5 * k, 4.05 * k),
    at(0.72 * k, 11.7 * k, 4.05 * k), at(-0.72 * k, 11.7 * k, 4.05 * k), oak, 0.85, 0.95)
  b.glow.quad(at(-0.55 * k, 9.7 * k, 4.14 * k), at(0.55 * k, 9.7 * k, 4.14 * k),
    at(0.55 * k, 11.5 * k, 4.14 * k), at(-0.55 * k, 11.5 * k, 4.14 * k), 0xffd87a, 0.96, 1.06)
}

// Country stone bell-chapel with arched gable and local-aligned glowing stained-glass lancet.
function hillChapel(b: Landscape, past: Pastoral, p: P, yaw: number) {
  const at = basis(p, yaw)
  past.building(at, 13, 18, 12, 5, 5.5, 8, false)
  past.boxTile(at, 0, 12, 8.6, 5.4, 9.2, 1.4, 14)
  block(b, at, 0, 15.2, 8.6, 2.1, 3.4, 1.6, 0x261d19)
  b.cone(at(0, 15.4, 8.6), 0.72, 1.5, 0.35, 0xc79034, 6)
  b.pole(at(0, 21.2, 8.6), at(0, 24.4, 8.6), 0.14, gold)
  b.quad(at(-1.45, 4.8, 9.12), at(1.45, 4.8, 9.12), at(1.45, 9.9, 9.12), at(-1.45, 9.9, 9.12), stone, 0.9, 1.0)
  b.glow.quad(at(-1.15, 5.1, 9.24), at(1.15, 5.1, 9.24), at(1.15, 9.6, 9.24), at(-1.15, 9.6, 9.24), 0xffd675, 0.96, 1.06)
  b.pole(at(0, 4.9, 9.32), at(0, 9.8, 9.32), 0.14, oak)
  b.pole(at(-1.25, 7.35, 9.32), at(1.25, 7.35, 9.32), 0.14, oak)
}

// Grounded riverside timber watermill shed with deep stone plinth, flume chute, horizontal axle
// and spoked wooden waterwheel turning directly beside the millhouse wall in the river edge.
function waterMillShed(b: Landscape, past: Pastoral, p: P, side: number) {
  // Local +Z faces toward the river; X runs along the riverbank.
  const yaw = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5
  const at = basis(p, yaw)
  // Deep ashlar stone river-wall base stepping cleanly down into the water.
  past.boxTile(at, 0, -3.2, -1.8, 10.5, 6.4, 11.2, 14, 15)
  // Half-timbered gabled mill shed resting flush on the river wall.
  past.building(basis(at(0, 3.2, -2.2), yaw), 9.4, 8.6, 6.4, 2, 3.4, 9, false)
  // Timber water chute/flume feeding water from the hillside onto the wheel crown.
  block(b, at, 0, 6.8, 4.2, 1.9, 0.65, 5.6, oak)
  b.pole(at(-0.85, 3.2, 4.2), at(-0.85, 6.8, 4.2), 0.22, oak)
  b.pole(at(0.85, 3.2, 4.2), at(0.85, 6.8, 4.2), 0.22, oak)
  // Heavy oak drive axle projecting cleanly out of the stone mill wall to the wheel hub.
  const axleY = 3.2
  const wheelZ = 5.4
  b.pole(at(0, axleY, 2.2), at(0, axleY, wheelZ + 1.1), 0.36, oak)
  // Spoked timber waterwheel dipping into the reflective river edge with churning whitewater foam.
  const radius = 3.9
  for (let i = 0; i < 10; i++) {
    const a0 = i * TAU / 10, a1 = (i + 1) * TAU / 10
    const p0 = at(Math.cos(a0) * radius, axleY + Math.sin(a0) * radius, wheelZ)
    const p1 = at(Math.cos(a1) * radius, axleY + Math.sin(a1) * radius, wheelZ)
    b.pole(at(0, axleY, wheelZ), p0, 0.16, oak)
    b.pole(p0, p1, 0.24, oakLight)
    block(b, at, Math.cos(a0) * radius, axleY + Math.sin(a0) * radius, wheelZ, 0.32, 0.85, 1.55, oak)
  }
  foam(b, at(0, 0, wheelZ + 0.6), radius + 1.4, 3, 0xd8fff9)
}

// Handcrafted wooden countryside rowboat floating gently on the reflective river.
function rowboat(b: Landscape, p: P, yaw: number, hullHex = oak) {
  const at = basis(p, yaw)
  const rail = (x: number, s: number) => at(x, 0.72 + x * x * 0.03, s * (1.55 - x * x * 0.048))
  for (let x = -4; x < 4; x++) {
    for (const s of [-1, 1]) {
      b.quad(rail(x, s), rail(x + 1, s), at(x + 1, -0.25, 0), at(x, -0.25, 0), hullHex, 0.78, 1.0)
      b.pole(rail(x, s), rail(x + 1, s), 0.08, stoneWarm)
    }
    b.quad(rail(x, -1), rail(x, 1), rail(x + 1, 1), rail(x + 1, -1), oakLight, 0.9, 0.9)
  }
  for (const x of [-1.4, 1.2]) block(b, at, x, 0.35, 0, 0.55, 0.14, 2.5, stoneWarm)
  b.pole(at(-0.5, 0.72, 1.4), at(-3.4, 0.15, 2.8), 0.08, oakLight)
  foam(b, p, 4.2, 2, 0xd8fff9)
}

// Timber riverside landing pier extending from the bank cleanly out over the reflective river.
// Local +Z runs outward over the water: yaw = -PI/2 on left bank (-1), +PI/2 on right bank (+1).
function riverPier(b: Landscape, p: P, yaw: number, length = 10.5, lantern = true) {
  const at = basis(p, yaw)
  // Stone abutment step grounding the landward end into the grassy slope.
  block(b, at, 0, -1.5, 0.6, 5.2, 2.8, 3.2, stoneDark)
  block(b, at, 0, 1.05, length * 0.5, 4.4, 0.42, length, oakLight)
  for (let z = 1.2; z <= length; z += 3.0) {
    for (const sx of [-1.85, 1.85]) {
      b.pole(at(sx, -2.6, z), at(sx, 2.05, z), 0.24, oak)
    }
    b.pole(at(-2.0, 1.25, z), at(2.0, 1.25, z), 0.14, oak)
  }
  if (lantern) {
    const post = at(1.85, 1.4, length - 0.8)
    b.pole(post, add(post, 0, 3.6, 0), 0.14, iron)
    b.glow.rock(add(post, 0, 4.0, 0), 0.46, 0.62, 0.46, 0xffe08a)
    b.cone(add(post, 0, 4.5, 0), 0.65, 0.36, 0.08, iron, 6)
  }
  foam(b, at(0, 0, length * 0.72), 4.2, 2, 0xd8fff9)
}

// Low textured dry-stone country wall following terrain contours while skipping all hamlet pads.
function terrainWall(
  b: Landscape, past: Pastoral, valley: MeadowValley, side: number,
  a: [number, number], c: [number, number], minSteps = 6,
) {
  const dist = Math.hypot(c[0] - a[0], c[1] - a[1])
  const steps = Math.max(minSteps, Math.ceil(dist / 7.5))
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps, t1 = (i + 1) / steps
    const x0 = a[0] + (c[0] - a[0]) * t0, z0 = a[1] + (c[1] - a[1]) * t0
    const x1 = a[0] + (c[0] - a[0]) * t1, z1 = a[1] + (c[1] - a[1]) * t1
    const xm = (x0 + x1) * 0.5, zm = (z0 + z1) * 0.5
    if (valley.inPad(x0, z0, 5.5) || valley.inPad(xm, zm, 5.5) || valley.inPad(x1, z1, 5.5)) continue
    const y0 = valley.height(x0, z0, side), y1 = valley.height(x1, z1, side)
    if (y0 < 1.8 || y1 < 1.8) continue
    const h = 1.75
    past.quadTile(14, [x0, y0 - 1.1, z0], [x1, y1 - 1.1, z1], [x1, y1 + h, z1], [x0, y0 + h, z0], 0.96)
    b.pole([x0, y0 + h, z0], [x1, y1 + h, z1], 0.32, stone)
  }
}

// Detailed Tuscan / pastoral farmhouse with stone chimney, timber porch pergola,
// hay bales and cypress accents sitting flush on a levelled meadow pad.
function farmstead(
  b: Landscape, past: Pastoral, p: P, yaw: number,
  w: number, d: number, h: number, style: number, roofTile: number, near: boolean,
) {
  const at = basis(p, yaw)
  const rise = 3.2 + (style % 3) * 0.9
  past.building(at, w, d, h, style, rise, roofTile, style % 3 === 1)

  b.pole(at(-w * 0.48, h + rise, 0), at(w * 0.48, h + rise, 0), 0.24, oak)
  const ch = at(w * 0.26, h + 0.5, -d * 0.22)
  b.box(ch, 1.65, rise + 3.1, 1.65, stoneWarm)
  b.box(add(ch, 0, rise + 3.0, 0), 1.95, 0.34, 1.95, stone)
  b.cone(add(ch, 0, rise + 3.3, 0), 0.38, 0.72, 0.32, roofRed, 6)

  if (!near) return

  const pw = Math.min(w * 0.55, 8.5)
  const pz = d * 0.5 + 1.8
  for (const sx of [-pw * 0.5, 0, pw * 0.5]) {
    b.pole(at(sx, -1.0, pz), at(sx, 3.8, pz), 0.16, oak)
    b.pole(at(sx, 3.8, d * 0.5), at(sx, 3.8, pz), 0.14, oak)
  }
  b.pole(at(-pw * 0.5, 3.8, pz), at(pw * 0.5, 3.8, pz), 0.18, oak)
  for (let i = -2; i <= 2; i++) {
    b.rock(at(i * pw * 0.2, 4.15, pz - 0.6), 1.35, 0.55, 1.25, i % 2 ? 0x4b7d38 : 0x7aa042)
  }
  hangingLantern(b, at(0, 3.8, pz - 0.2), 1.1)

  for (let i = 0; i < 3; i++) {
    const bx = -w * 0.5 - 2.6 - (i === 2 ? 0.9 : i * 2.1)
    const by = i === 2 ? 1.55 : 0.0
    b.cone(at(bx, by, d * 0.2), 1.08, 1.65, 1.02, i === 2 ? hayGold : hayShade, 8)
  }
  cypress(b, at(w * 0.5 + 2.6, 0, d * 0.25), 0.95)
  cypress(b, at(w * 0.5 + 4.4, 0, -d * 0.15), 1.18)
}

// Three distinct multi-building fairytale hamlet layouts so neighbouring villages never read as clones:
// Variant 0: L-shaped courtyard farmstead + timber granary + round silo + wooden hay-wagon.
// Variant 1: Hillside stone manor + bell-chapel/dovecote + golden hayricks + olive orchard.
// Variant 2: Half-timbered farmhouse + steep golden thatched cottage + sunlit orchard + cypresses.
function hamletCluster(
  b: Landscape, past: Pastoral, p: P, yaw: number, style: number, near: boolean, withChapel = false,
) {
  const variant = style % 3
  const at = basis(p, yaw)
  if (variant === 0) {
    past.plaza(at, 38, 30, 0.3, 15, 9)
    farmstead(b, past, at(-6.5, 0.3, 2.5), yaw, 16, 12, 11.5 + (style % 3), style, 8, near)
    farmstead(b, past, at(11.5, 0.3, -4.5), yaw + Math.PI * 0.46, 13.5, 10, 9.5, (style + 2) % 8, 9, false)
    if (withChapel) hillChapel(b, past, at(-3, 0.3, -11.5), yaw - 0.14)
    else stoneSilo(b, at(13.5, 0.3, 8.5), 0.86, yaw)
    if (near) hayCart(b, at(3.5, 0.3, 9.5), yaw + 0.35)
    orchardTree(b, at(-15.5, 0.3, 8), 0.95, 'gold')
    orchardTree(b, at(16.5, 0.3, -11), 1.05, 'olive')
  } else if (variant === 1) {
    past.plaza(at, 35, 32, 0.3, 15, 9)
    farmstead(b, past, at(4, 0.3, -1.5), yaw - 0.12, 17, 13, 13 + (style % 2), (style + 1) % 8, 8, near)
    if (withChapel) {
      hillChapel(b, past, at(-11, 0.3, -7), yaw + 0.22)
    } else {
      farmstead(b, past, at(-11.5, 0.3, 5.5), yaw + 0.28, 11.5, 9.5, 8.8, (style + 4) % 8, 10, false)
    }
    hayrick(b, at(13.5, 0.3, 9.5), 0.95)
    hayrick(b, at(8.2, 0.3, 11.5), 0.78)
    orchardTree(b, at(-14, 0.3, -10.5), 1.05, 'amber')
    cypress(b, at(15, 0.3, -9), 1.15)
    cypress(b, at(13, 0.3, -11.5), 0.92)
  } else {
    past.plaza(at, 36, 28, 0.3, 15, 9)
    farmstead(b, past, at(-4.5, 0.3, -3.5), yaw + 0.1, 15, 11.5, 10.5, 2, 10, near)
    farmstead(b, past, at(11.5, 0.3, 4.5), yaw - 0.25, 12.5, 10, 9.2, (style + 3) % 8, 9, false)
    if (withChapel) hillChapel(b, past, at(-12, 0.3, 7.5), yaw + 0.18)
    else stoneSilo(b, at(-13.5, 0.3, 6.5), 0.82, yaw - 0.3)
    orchardTree(b, at(14.5, 0.3, -9), 1.0, 'gold')
    orchardTree(b, at(-2, 0.3, 10.5), 0.88, 'amber')
  }
}

function ivyTendril(b: Landscape, top: P, length: number, seed: number) {
  let prev = top
  for (let i = 1; i <= 6; i++) {
    const t = i / 6
    const next = add(top, Math.sin(seed + t * 4.5) * 0.42, -t * length, Math.cos(seed + t * 3.8) * 0.35)
    b.pole(prev, next, 0.08, 0x2f592c)
    b.rock(next, 0.48, 0.38, 0.44, i % 2 ? 0x3b7434 : 0x5c943c)
    prev = next
  }
}

function stoneAqueduct(b: Landscape, past: Pastoral, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 27 + Math.abs(f.bank) * f.width
  const span = 24
  const piers = [-84, -54, -span, span, 54, 84]

  for (let i = 0; i < piers.length - 1; i++) {
    const x0 = piers[i], x1 = piers[i + 1]
    const mid = (x0 + x1) * 0.5
    const half = (x1 - x0) * 0.5 - 3.0
    const archRise = i === 2 ? 9.5 : 8.0
    const steps = 10
    for (let j = 0; j < steps; j++) {
      const a0 = Math.PI * (1 - j / steps)
      const a1 = Math.PI * (1 - (j + 1) / steps)
      const px0 = mid + Math.cos(a0) * half
      const px1 = mid + Math.cos(a1) * half
      const py0 = top - archRise + Math.sin(a0) * archRise
      const py1 = top - archRise + Math.sin(a1) * archRise
      for (const dir of [-1, 1]) {
        const z = dir * 3.4
        past.quadTile(14, at(px0, py0, z), at(px1, py1, z), at(px1, top + 4.4, z), at(px0, top + 4.4, z), j % 2 ? 1.04 : 0.96)
        b.pole(at(px0, py0, z + dir * 0.16), at(px1, py1, z + dir * 0.16), 0.28, plaster)
      }
      b.quad(at(px0, py0, -3.4), at(px0, py0, 3.4), at(px1, py1, 3.4), at(px1, py1, -3.4), stoneDark, 0.8, 0.8)
    }
  }

  for (let i = 0; i < piers.length; i++) {
    const px = piers[i]
    const pw = i === 0 || i === piers.length - 1 ? 10 : 6.4
    past.boxTile(at, px, -4, 0, pw + 1.6, 8.5, 9.2, 14)
    past.boxTile(at, px, 4.5, 0, pw, top - 4.5, 7.2, 14)
    for (let band = 10; band < top - 5; band += 8.5) {
      block(b, at, px, band, 0, pw + 0.55, 0.55, 7.8, stoneWarm)
    }
    block(b, at, px, top - 9.5, 0, pw + 1.4, 1.2, 8.6, plaster)
    if (i === 2 || i === 3) {
      ivyTendril(b, at(px + (i === 2 ? 3.2 : -3.2), top + 2.5, 3.5), 11, i * 2.1)
      ivyTendril(b, at(px + (i === 2 ? 1.8 : -1.8), top + 2.0, 3.5), 8.5, i * 3.4 + 1)
    }
  }

  block(b, at, 0, top + 4.2, 0, 178, 0.9, 8.2, plaster)
  for (const dir of [-1, 1]) block(b, at, 0, top + 5.0, dir * 3.5, 178, 1.35, 1.0, roofRed)
  b.glow.quad(at(-86, top + 5.7, -2.8), at(86, top + 5.7, -2.8), at(86, top + 5.7, 2.8), at(-86, top + 5.7, 2.8), 0x5be0d2, 0.95, 1.05)
}

function coveredBridge(b: Landscape, past: Pastoral, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 25.5 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const depth = 6.2

  for (const dir of [-1, 1]) {
    const px = dir * 27
    past.boxTile(at, px, -3.5, 0, 9.6, 8.0, depth * 2 + 4.6, 14)
    past.boxTile(at, px, 4.5, 0, 7.8, top - 4.5, depth * 2 + 2.4, 14)
    for (let y = 10; y < top - 4; y += 6.5) {
      block(b, at, px, y, 0, 8.3, 0.48, depth * 2 + 2.9, stoneWarm)
    }
    // Recessed arched masonry niche with dressed stone keystone and warm sconce lantern.
    const nicheH = Math.max(5.5, top - 16)
    for (const face of [-1, 1]) {
      const fz = face * (depth + 1.24)
      b.quad(at(px - 1.5, 8.5, fz), at(px + 1.5, 8.5, fz), at(px + 1.5, 8.5 + nicheH, fz), at(px - 1.5, 8.5 + nicheH, fz), 0x2c221d, 0.72, 0.85)
      b.tri(at(px - 1.5, 8.5 + nicheH, fz), at(px + 1.5, 8.5 + nicheH, fz), at(px, 8.5 + nicheH + 1.5, fz), 0x2c221d, 0.8)
      b.pole(at(px - 1.65, 8.5, fz + face * 0.14), at(px - 1.65, 8.5 + nicheH, fz + face * 0.14), 0.24, plaster)
      b.pole(at(px + 1.65, 8.5, fz + face * 0.14), at(px + 1.65, 8.5 + nicheH, fz + face * 0.14), 0.24, plaster)
      b.pole(at(px - 1.65, 8.5 + nicheH, fz + face * 0.14), at(px, 8.5 + nicheH + 1.65, fz + face * 0.14), 0.26, plaster)
      b.pole(at(px + 1.65, 8.5 + nicheH, fz + face * 0.14), at(px, 8.5 + nicheH + 1.65, fz + face * 0.14), 0.26, plaster)
      b.glow.rock(at(px, 8.5 + nicheH * 0.65, fz + face * 0.3), 0.45, 0.72, 0.45, 0xffe084)
    }
    block(b, at, px, top - 1.2, 0, 9.0, 1.3, depth * 2 + 3.4, plaster)
    for (const z of [-depth + 1.2, depth - 1.2]) {
      b.pole(at(px - dir * 3.8, top - 7.5, z), at(px - dir * 10.5, top + 0.5, z), 0.52, oak)
    }
    foam(b, at(px, 0, 0), 8.2, 4, 0xd8fff9)
  }

  for (let x = -24; x < 24; x += 4) {
    for (const z of [-depth, depth]) {
      b.pole(at(x, top, z), at(x + 4, top, z), 0.42, oak)
      b.pole(at(x, top + 8.8, z), at(x + 4, top + 8.8, z), 0.42, oak)
      b.pole(at(x, top, z), at(x, top + 8.8, z), 0.34, oak)
      b.pole(at(x, top, z), at(x + 4, top + 8.8, z), 0.24, oakLight)
      b.pole(at(x + 4, top, z), at(x, top + 8.8, z), 0.24, oakLight)
    }
    if (x % 8 === 0 && Math.abs(x) <= 16) {
      hangingLantern(b, at(x, top, depth - 0.8), 2.8)
    }
  }
  past.quadTile(11, at(-26, top, -depth), at(26, top, -depth), at(26, top, depth), at(-26, top, depth), 0.82)
  for (const dir of [-1, 1]) {
    past.quadTile(8, at(-31, top + 8.5, dir * (depth + 1.6)), at(31, top + 8.5, dir * (depth + 1.6)), at(31, top + 14.5, 0), at(-31, top + 14.5, 0), dir > 0 ? 1.06 : 0.90)
  }
  block(b, at, 0, top + 13.5, 0, 4.6, 4.0, 4.6, plaster)
  b.glow.box(at(0, top + 14.8, 0), 4.8, 1.9, 4.8, 0xffde80)
  b.cone(at(0, top + 17.5, 0), 3.6, 3.0, 0.15, copper, 4)
}

function harvestArch(b: Landscape, past: Pastoral, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 25 + Math.abs(f.bank) * f.width

  for (const dir of [-1, 1]) {
    const px = dir * 24
    past.boxTile(at, px, -3, 0, 7.6, 7.5, 7.8, 14)
    past.boxTile(at, px, 4.5, 0, 6.2, top - 4.5, 6.2, 14)
    block(b, at, px, top - 1.5, 0, 7.4, 1.5, 7.2, plaster)
    past.boxTile(at, px + dir * 13, -3, 0, 21, Math.max(12, top * 0.56), 4.8, 14)
    past.boxTile(at, px + dir * 28, -3, 0, 16, Math.max(8, top * 0.38), 4.4, 14)
    b.glow.rock(at(px, top + 2.4, 0), 0.9, 1.3, 0.9, 0xffe07d)
  }

  for (let i = 0; i < 10; i++) {
    const a0 = Math.PI * (1 - i / 10), a1 = Math.PI * (1 - (i + 1) / 10)
    const x0 = Math.cos(a0) * 21, y0 = top - 7.5 + Math.sin(a0) * 7.5
    const x1 = Math.cos(a1) * 21, y1 = top - 7.5 + Math.sin(a1) * 7.5
    for (const z of [-2.8, 2.8]) {
      past.quadTile(14, at(x0, y0, z), at(x1, y1, z), at(x1, top + 3.4, z), at(x0, top + 3.4, z), i % 2 ? 1.04 : 0.95)
      b.pole(at(x0, y0, z + Math.sign(z) * 0.14), at(x1, y1, z + Math.sign(z) * 0.14), 0.25, plaster)
    }
    b.quad(at(x0, y0, -2.8), at(x0, y0, 2.8), at(x1, y1, 2.8), at(x1, y1, -2.8), stoneWarm)
  }
  past.boxTile(at, 0, top + 3.3, 0, 56, 1.3, 7.2, 8, 8)
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.42 + (i / 6) * Math.PI * 0.84
    b.pole(at(0, top + 4.4, 3.1), at(Math.sin(a) * 5.2, top + 4.4 + Math.cos(a) * 5.2, 3.1), 0.24, gold, 0.3)
  }
}

function harvestGarland(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, f.y + 26 + Math.abs(f.bank) * f.width, f.z], f.heading)
  const mastH = f.y + 29 + Math.abs(f.bank) * f.width
  for (const dir of [-1, 1]) b.pole(at(dir * 25, -mastH - 4, 0), at(dir * 25, 3.5, 0), 0.26, oak)
  const rope = (x: number) => at(x, (x * x) * 0.0055 - 1.2, 0)
  const pennants = [0xe84830, 0xf6c343, 0x2a8e62, plaster]
  for (let x = -24; x < 24; x += 2.4) {
    b.pole(rope(x), rope(x + 2.4), 0.06, oak)
    b.glow.tri(rope(x + 0.1), rope(x + 2.1), add(rope(x + 1.1), 0, -2.1, 0), pennants[Math.abs(Math.round(x)) % 4])
  }
}

function harvestAbbeyFinale(
  b: Landscape, valley: MeadowValley, past: Pastoral, rotorMat: MeshLambertMaterial,
) {
  const f = b.course.frame(b.course.length + 148)
  const baseY = 12.5
  const center = valley.addPadAt(f.x, f.z, 62, 34, baseY)
  const at = basis(center, f.heading)

  past.plaza(at, 110, 70, 0.6, 15, 16)
  for (let step = 0; step < 5; step++) {
    block(b, at, 0, -step * 2.1, 35 + step * 3.8, 44 - step * 3, 2.2, 4.2, step % 2 ? stone : stoneWarm)
  }

  past.building(basis(at(0, 0.6, -4), f.heading), 34, 28, 22, 5, 9.5, 8, false)
  for (const dir of [-1, 1]) {
    past.building(basis(at(dir * 34, 0.6, -2), f.heading), 24, 20, 14.5, 5, 5.5, 8, false)
  }

  // Projecting dressed-stone gable pediment housing the stained-glass rose window cleanly
  // in front of the nave so it never overlaps painted tile-5 facade openings.
  past.boxTile(at, 0, 0.6, 10.6, 14.4, 24.5, 2.6, 14)
  past.quadTile(14, at(-7.2, 25.1, 11.9), at(7.2, 25.1, 11.9), at(0, 31.2, 11.9), at(0, 31.2, 11.9), 1.04)
  b.pole(at(-7.6, 25.0, 12.05), at(0, 31.5, 12.05), 0.38, plaster)
  b.pole(at(7.6, 25.0, 12.05), at(0, 31.5, 12.05), 0.38, plaster)
  // Arched wooden sanctuary portal at base of the projecting stone bay.
  b.quad(at(-3.2, 0.8, 12.02), at(3.2, 0.8, 12.02), at(3.2, 8.4, 12.02), at(-3.2, 8.4, 12.02), oak, 0.86, 0.96)
  b.tri(at(-3.2, 8.4, 12.02), at(3.2, 8.4, 12.02), at(0, 10.8, 12.02), oak, 0.94)
  b.pole(at(-3.4, 0.8, 12.14), at(-3.4, 8.4, 12.14), 0.32, plaster)
  b.pole(at(3.4, 0.8, 12.14), at(3.4, 8.4, 12.14), 0.32, plaster)
  const rose = at(0, 18.2, 12.16)
  for (let i = 0; i < 12; i++) {
    const a0 = i * TAU / 12, a1 = (i + 1) * TAU / 12
    const r0 = at(Math.cos(a0) * 4.4, 18.2 + Math.sin(a0) * 4.4, 12.16)
    const r1 = at(Math.cos(a1) * 4.4, 18.2 + Math.sin(a1) * 4.4, 12.16)
    b.glow.tri(rose, r0, r1, 0xffd675)
    b.pole(rose, r0, 0.14, plaster)
    b.pole(r0, r1, 0.24, stone)
  }

  for (const dir of [-1, 1]) {
    const tx = dir * 20
    const towerBase = at(tx, 0.6, 5)
    const tw = 11.4, shaftH = 31, belfryH = 9.5
    past.boxTile(at, tx, 0.6, 5, tw, shaftH, tw, 14)
    for (const y of [11, 21, 30.8]) block(b, at, tx, y, 5, tw + 0.9, 0.72, tw + 0.9, plaster)
    for (const y of [13, 23]) {
      for (const sx of [-2.2, 2.2]) block(b, at, tx + sx, y, 5 + tw * 0.5 + 0.12, 1.3, 5.4, 0.35, 0x2c2420)
    }
    const by = 0.6 + shaftH
    block(b, at, tx, by + 0.5, 5, tw * 0.58, belfryH - 1.0, tw * 0.58, 0x261d19)
    b.glow.box(at(tx, by + 2.2, 5), tw * 0.36, 3.8, tw * 0.36, 0xffc864)
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
      past.boxTile(at, tx + cx * (tw * 0.5 - 1.15), by, 5 + cz * (tw * 0.5 - 1.15), 2.3, belfryH, 2.3, 14)
    }
    for (const face of [-1, 1]) {
      b.pole(at(tx, by, 5 + face * (tw * 0.5 - 0.5)), at(tx, by + belfryH, 5 + face * (tw * 0.5 - 0.5)), 0.36, plaster)
      b.pole(at(tx + face * (tw * 0.5 - 0.5), by, 5), at(tx + face * (tw * 0.5 - 0.5), by + belfryH, 5), 0.36, plaster)
    }
    b.cone(at(tx, by + 3.0, 5 + tw * 0.28), 1.65, 2.8, 0.72, 0xc79034, 8)
    block(b, at, tx, by + belfryH, 5, tw + 1.4, 1.1, tw + 1.4, plaster)
    b.cone(add(towerBase, 0, shaftH + belfryH + 1.1, 0), tw * 0.68, 12.5, 0.25, roofRed, 4)
    b.pole(add(towerBase, 0, shaftH + belfryH + 13.0, 0), add(towerBase, 0, shaftH + belfryH + 17.5, 0), 0.16, gold)
  }

  for (const dir of [-1, 1]) {
    for (let i = 0; i < 4; i++) cypress(b, at(dir * (26 + i * 6.5), 0.6, 26 - i * 4), 1.05 + (i % 2) * 0.25)
  }

  const leftMill = valley.addPadAt(f.x - 74, f.z + 24, 15, 16, 15.5)
  windmill(b, rotorMat, leftMill, 1.25, 0.25, -0.58, 0.4)

  const worldTreePos = valley.addPadAt(f.x + 68, f.z - 62, 22, 26, 20)
  giantTree(b, worldTreePos, 118, true, true)
  const leftOakPos = valley.addPadAt(f.x - 94, f.z - 52, 18, 22, 22)
  giantTree(b, leftOakPos, 86, true, false)

  // Clothe the backdrop ridges behind the Harvest Abbey with groves, cypresses and hayricks.
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) < 1) continue
    const bx = f.x + i * 54 + (i % 2 ? 12 : -10)
    const bz = f.z - 125 - Math.abs(i) * 14
    const by = 32 + Math.abs(i) * 4
    orchardTree(b, [bx, by, bz], 1.35 + (Math.abs(i) % 2) * 0.28, i % 2 === 0 ? 'gold' : 'olive')
    if (i % 2 !== 0) hayrick(b, [bx + 18, by - 2, bz + 16], 1.15)
  }
  for (const [ox, oz, h] of [[-165, -135, 76], [168, -128, 82], [-34, -185, 84], [46, -195, 78], [-225, -45, 78], [-255, 25, 72], [235, -35, 76]]) {
    giantTree(b, [f.x + ox, 38, f.z + oz], h, ox > 0, false)
  }

  harvestBalloon(b, [f.x - 56, 74, f.z - 12], 1.15, roofRed, plaster)
  harvestBalloon(b, [f.x + 86, 82, f.z + 18], 1.0, copper, gold)

  rowboat(b, [f.x - 22, 0, f.z + 64], 0.42, oak)
  rowboat(b, [f.x + 28, 0, f.z + 72], -0.58, roofRed)
  flock(b, [f.x + 8, baseY + 62, f.z + 12], 9)
}

export function meadow(b: Landscape) {
  const valley = new MeadowValley(b)
  const past = new Pastoral()
  const wheat = new WheatField()
  const rotorMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })

  // ---------------------------------------------------------------------------
  // 1. REGISTER LEVEL PADS FOR RICH FAIRYTALE VILLAGES & LANDMARKS
  // ---------------------------------------------------------------------------
  // Opening Vista: bustling sunlit riverside mill hamlet on BOTH banks (zero bald hills!).
  const openMillPad = valley.addPad(1, 196, 30, 14, 18, 12.5)
  const openLeftHamlet = valley.addPad(-1, 88, 28, 24, 18, 5.2)
  const openLeftRiverMill = valley.addPad(-1, 182, 18, 14, 15, 4.2)
  const openLeftRidgeVilla = valley.addPad(-1, 265, 68, 22, 20, 18.0)
  const openRightHamlet = valley.addPad(1, 108, 42, 25, 18, 11.0)
  const openRightHillCluster = valley.addPad(1, 165, 84, 24, 22, 22.0)
  const openRightChapel = valley.addPad(1, 255, 66, 20, 20, 19.0)

  const routeMills: Array<{ pad: P; scale: number; yaw: number; speed: number; phase: number }> = [
    { pad: openMillPad, scale: 1.24, yaw: -0.34, speed: 0.56, phase: 0.22 },
    { pad: valley.addPad(-1, 560, 42, 14, 18, 13.0), scale: 1.15, yaw: 0.48, speed: -0.52, phase: 0.8 },
    { pad: valley.addPad(1, 1590, 46, 15, 18, 14.5), scale: 1.22, yaw: -0.42, speed: 0.62, phase: 1.3 },
    { pad: valley.addPad(-1, 1920, 48, 15, 18, 16.0), scale: 1.28, yaw: 0.36, speed: -0.55, phase: 0.5 },
    { pad: valley.addPad(1, 2145, 44, 14, 18, 14.0), scale: 1.18, yaw: -0.38, speed: 0.60, phase: 1.1 },
  ]

  // Dense multi-building riverside hamlets along both banks all the way down the valley.
  const bankHamlets: Array<{ pad: P; side: number; yaw: number; style: number; pier: boolean; wheel: boolean; chapel: boolean }> = []
  const hamletStations: Array<[number, number, number, boolean, boolean, boolean]> = [
    // [d, side, inland, pier, waterwheel, chapel]
    [435, 1, 26, true, true, false],
    [495, -1, 30, true, false, false],
    [590, 1, 32, false, false, true],
    [665, -1, 28, true, true, false],
    [765, 1, 30, true, false, false],
    [890, -1, 32, false, false, false],
    [1010, 1, 28, true, false, true],
    [1135, -1, 24, true, true, false],
    [1205, 1, 24, true, false, false],
    [1285, -1, 26, true, false, true],
    [1360, 1, 24, true, true, false],
    [1435, -1, 26, false, false, false],
    [1505, -1, 24, true, false, false],
    [1640, 1, 30, true, false, true],
    [1730, -1, 28, true, true, false],
    [1835, 1, 30, false, false, false],
    [2015, 1, 28, true, false, true],
    [2110, -1, 30, true, false, false],
    [2245, -1, 28, true, true, false],
    [2370, 1, 28, true, false, false],
    [2480, -1, 30, false, false, true],
    [2595, 1, 28, true, false, false],
  ]
  for (let i = 0; i < hamletStations.length; i++) {
    const [d, side, inland, pier, wheel, chapel] = hamletStations[i]
    const pad = valley.addPad(side, d, inland, 21, 16, 4.0)
    bankHamlets.push({ pad, side, yaw: side < 0 ? 1.15 : -1.15, style: i % 8, pier, wheel, chapel })
  }

  // Row 2 hilltop storybook hamlets crowning the golden rolling hills every ~135 m.
  const hillHamlets: Array<{ pad: P; yaw: number; style: number; chapel: boolean }> = []
  for (let d = 290, idx = 0; d < b.end - 90; d += 135, idx++) {
    const side = idx % 2 === 0 ? -1 : 1
    const inland = 76 + (idx % 3) * 28
    const pad = valley.addPad(side, d, inland, 22, 22, 16.0)
    hillHamlets.push({ pad, yaw: side < 0 ? 0.78 : -0.78, style: (idx * 3) % 8, chapel: idx % 4 === 2 })
  }

  // Register Finish Abbey & World-Tree pads, then build the seamless golden valley terrain!
  harvestAbbeyFinale(b, valley, past, rotorMat)
  valley.buildMesh()
  b.section()
  past.flush(b)

  // ---------------------------------------------------------------------------
  // 2. POPULATE OPENING FAIRYTALE VALLEY & HERO CROSSINGS
  // ---------------------------------------------------------------------------
  // Left opening hillside: full riverside mill hamlet, stone quay, rowboats & glowing orchards.
  hamletCluster(b, past, openLeftHamlet, 0.95, 0, true, false)
  riverPier(b, [valley.shoreX(-1, 82) - 2.4, 0, -82], -Math.PI * 0.5, 10.5, true)
  rowboat(b, [valley.shoreX(-1, 64) + 10.5, 0, -64], 0.58, oak)
  rowboat(b, [valley.shoreX(-1, 118) + 11.5, 0, -118], -0.42, roofRed)

  farmstead(b, past, openLeftRiverMill, 1.3, 15.5, 12, 11, 2, 8, true)
  waterMillShed(b, past, [valley.shoreX(-1, 198) - 4.0, 0, -198], -1)
  hamletCluster(b, past, openLeftRidgeVilla, 0.45, 4, false, true)

  // Right opening hillside: bustling hilltop fairytale hamlet, chapel, stone walls & orchards!
  hamletCluster(b, past, openRightHamlet, -1.05, 6, true, false)
  hamletCluster(b, past, openRightHillCluster, -0.72, 1, false, false)
  hamletCluster(b, past, openRightChapel, -0.58, 5, false, true)
  riverPier(b, [valley.shoreX(1, 106) + 2.4, 0, -106], Math.PI * 0.5, 10.5, true)

  // Dry-stone country walls and meadow hedgerows routed cleanly clear of opening hamlet pads.
  const sxL = (d: number) => valley.shoreX(-1, d)
  const sxR = (d: number) => valley.shoreX(1, d)
  terrainWall(b, past, valley, -1, [sxL(122) - 44, -122], [sxL(176) - 66, -176], 7)
  terrainWall(b, past, valley, 1, [sxR(52) + 54, -52], [sxR(145) + 84, -145], 7)
  terrainWall(b, past, valley, 1, [sxR(195) + 72, -195], [sxR(285) + 118, -285], 7)
  hedgerow(b, valley, -1, [sxL(60) - 68, -60], [sxL(220) - 118, -220])
  hedgerow(b, valley, 1, [sxR(75) + 92, -75], [sxR(235) + 132, -235])

  // Opening giant fairytale trees & sunlit orchards framing near and far horizon ridges.
  for (const [side, d, inland, h, golden] of [
    [1, 245, 76, 86, true],
    [1, 148, 125, 78, true],
    [1, 188, 175, 84, false],
    [1, 295, 165, 88, true],
    [1, 74, 96, 68, false],
    [-1, 228, 92, 82, false],
    [-1, 138, 84, 74, true],
    [-1, 195, 162, 82, true],
    [-1, 52, 72, 66, true],
  ] as Array<[number, number, number, number, boolean]>) {
    const x = valley.shoreX(side, d) + side * inland
    const z = -d
    if (!valley.inPad(x, z, 8)) giantTree(b, [x, valley.height(x, z, side), z], h, golden, d > 160)
  }
  // Golden-hour fairytale hot-air balloons drifting peacefully over the opening & mid vistas!
  harvestBalloon(b, [sxR(285) + 92, 86, -285], 1.25, roofRed, plaster)
  harvestBalloon(b, [sxL(640) - 72, 92, -640], 1.3, copper, gold)
  harvestBalloon(b, [sxR(1290) + 68, 84, -1290], 1.2, 0xd8622a, plaster)
  harvestBalloon(b, [sxL(1990) - 82, 96, -1990], 1.35, 0x2f7d58, gold)
  flock(b, [12, 54, -155], 8)

  for (const m of routeMills) {
    windmill(b, rotorMat, m.pad, m.scale, m.yaw, m.speed, m.phase)
  }
  for (const crossing of meadowCrossings) {
    if (crossing.kind === 'aqueduct') stoneAqueduct(b, past, crossing.s)
    else if (crossing.kind === 'bridge') coveredBridge(b, past, crossing.s)
    else harvestArch(b, past, crossing.s)
  }
  for (const s of [1365, 1535, 2475]) harvestGarland(b, s)
  b.section()
  past.flush(b)

  // Place all riverside fairytale hamlets, piers, watermill sheds and moored rowboats.
  for (let i = 0; i < bankHamlets.length; i++) {
    const h = bankHamlets[i]
    hamletCluster(b, past, h.pad, h.yaw, h.style, true, h.chapel)
    const d = -h.pad[2]
    const sx = valley.shoreX(h.side, d)
    if (h.pier) {
      riverPier(b, [sx + h.side * 2.4, 0, -d], h.side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 10.5, i % 2 === 0)
      if (i % 2 === 0) rowboat(b, [sx - h.side * 10.5, 0, -d + 9], h.side * 0.45, i % 4 === 0 ? roofRed : oak)
    }
    if (h.wheel) {
      waterMillShed(b, past, [valley.shoreX(h.side, d + 28) + h.side * 4.0, 0, -(d + 28)], h.side)
    }
    if (i % 7 === 6) { b.section(); past.flush(b) }
  }

  // Place Row 2 hilltop storybook hamlets crowning the golden hills.
  for (let i = 0; i < hillHamlets.length; i++) {
    const hh = hillHamlets[i]
    hamletCluster(b, past, hh.pad, hh.yaw, hh.style, false, hh.chapel)
    if (i % 8 === 7) { b.section(); past.flush(b) }
  }
  b.section()
  past.flush(b)

  // ---------------------------------------------------------------------------
  // 3. LUSH FAIRYTALE GROVES, ORCHARDS, CYPRESS AVENUES & STONE WALLS
  // ---------------------------------------------------------------------------
  for (let i = 0, d = 15; d < b.end + 95; d += 58, i++) {
    const inGrove = d >= 660 && d <= 1160
    for (const side of [-1, 1]) {
      // Giant ancient fairytale trees scattered generously across near-grove & mid-horizon ridges.
      const placeNearTree = (inGrove || i % 3 === 0) && (i + (side > 0 ? 1 : 0)) % 2 === 0
      const inland = placeNearTree ? b.rand(36, 62) : b.rand(84, 178)
      const x = valley.shoreX(side, d) + side * inland
      const z = -d
      if (!valley.inPad(x, z, 12)) {
        const y = valley.height(x, z, side)
        const h = inGrove ? b.rand(66, 98) : b.rand(54, 88)
        giantTree(b, [x, y, z], h, (i + side) % 3 !== 0, inGrove && placeNearTree)
      }

      // Lush sunlit orchard clusters (golden, amber & olive trees) clothing lower, mid AND upper ridges!
      for (let k = 0; k < 4; k++) {
        const oi = k < 3 ? b.rand(14, 78) : b.rand(92, 168)
        const ox = valley.shoreX(side, d + k * 14) + side * oi
        const oz = -(d + k * 14)
        if (valley.inPad(ox, oz, 5.5)) continue
        const oy = valley.height(ox, oz, side)
        if (oy < 2.2) continue
        const kind = (i + k) % 3 === 0 ? 'gold' : (i + k) % 3 === 1 ? 'olive' : 'amber'
        orchardTree(b, [ox, oy, oz], b.rand(0.9, 1.55), kind)
      }

      // Golden harvest hayricks & distant ridge hedgerows so upper slopes feel richly tended.
      if (i % 2 === 0) {
        const hx = valley.shoreX(side, d + 12) + side * b.rand(82, 148)
        const hz = -(d + 12)
        if (!valley.inPad(hx, hz, 7)) {
          const hy = valley.height(hx, hz, side)
          if (hy > 6) hayrick(b, [hx, hy, hz], b.rand(0.95, 1.35))
        }
      }
      if (i % 3 === 0) {
        const xA = valley.shoreX(side, d) + side * b.rand(78, 118)
        const xB = valley.shoreX(side, d + 52) + side * b.rand(105, 155)
        hedgerow(b, valley, side, [xA, -d], [xB, -(d + 52)])
      }

      // Iconic Tuscan cypress lines marching up the golden ridges.
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const baseIn = b.rand(18, 56)
        for (let c = 0; c < 3; c++) {
          const cx = valley.shoreX(side, d + c * 9) + side * (baseIn + c * 8)
          const cz = -(d + c * 9)
          if (valley.inPad(cx, cz, 4.5)) continue
          const cy = valley.height(cx, cz, side)
          if (cy > 2.0) cypress(b, [cx, cy, cz], b.rand(0.85, 1.32))
        }
      }

      // Winding hillside dry-stone walls connecting fields (skipping hamlet pads).
      if (i % 4 === 1) {
        const xA = valley.shoreX(side, d) + side * 34
        const xB = valley.shoreX(side, d + 48) + side * 82
        terrainWall(b, past, valley, side, [xA, -d], [xB, -(d + 48)], 6)
      }

      if (i % 2 === 0) {
        foam(b, [valley.shoreX(side, d) - side * 2.5, 0, -d], 8.5, 2, 0xd8fff9)
      }
    }
    if (i % 12 === 11) { b.section(); past.flush(b) }
  }
  b.section()
  past.flush(b)

  // ---------------------------------------------------------------------------
  // 4. DENSE FAIRYTALE SEA OF GPU-SWAYING GOLDEN WHEAT, SUNFLOWERS & REEDS
  // ---------------------------------------------------------------------------
  const wheatChunks = 6
  const totalD = b.end + 110
  for (let chunk = 0; chunk < wheatChunks; chunk++) {
    const d0 = -35 + (chunk / wheatChunks) * (totalD + 35)
    const d1 = -35 + ((chunk + 1) / wheatChunks) * (totalD + 35)
    for (let d = d0; d < d1; d += 5.8) {
      for (const side of [-1, 1]) {
        const sx = valley.shoreX(side, d)
        // Lush riverside emerald reeds along the reflective river edge.
        if (Math.floor(d) % 10 < 6) {
          const rx = sx + side * b.rand(0.6, 3.6)
          const rz = -d + b.rand(-2.2, 2.2)
          const ry = valley.height(rx, rz, side)
          if (ry > -0.2 && ry < 2.2 && !valley.inPad(rx, rz, 2.5)) {
            wheat.sheaf(b, [rx, Math.max(0.05, ry), rz], b.rand(0.85, 1.15), 'reed')
          }
        }
        // Ten overlapping bands of swaying golden wheat & sunflowers carpeting both near and upper hills!
        const sunflowerZone = Math.sin(d * 0.011 + side * 1.6) > 0.62
        for (const band of [7, 13, 20, 29, 40, 54, 72, 94, 118, 146]) {
          if (band >= 54 && band < 100 && b.rand() > 0.58) continue
          if (band >= 100 && b.rand() > 0.42) continue
          const wx = sx + side * (band + b.rand(-3.4, 3.4))
          const wz = -d + b.rand(-2.8, 2.8)
          if (valley.inPad(wx, wz, 2.8)) continue
          const wy = valley.height(wx, wz, side)
          if (wy < 1.5) continue
          const kind = sunflowerZone && band >= 13 && band <= 40 && b.rand() < 0.35 ? 'sunflower' : 'wheat'
          wheat.sheaf(b, [wx, wy, wz], b.rand(0.85, 1.24), kind)
        }
      }
    }
    wheat.flush(b)
  }
}

export const goldenFieldsWorld: MapWorld = {
  palette: {
    zenith: 0x2679c7, horizon: 0xffe2a4, haze: 0xfbe5be, light: 0xfff0c8,
    deep: 0x0b5c78, shoal: 0x3ec4ba, accent: 0x1a7f56, pad: 0xff5226,
    dark: false, elevation: .23, azimuth: -.20,
  },
  fogDensity: .0027,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'meadow', divisions: 20, railColor: 0x5c3c24, ribColor: 0xc98c38, gateColor: 0x6a4326 },
  particles: { kind: 'seeds', tint: 0xfff5c4, count: 165 },
  camera: {
    landscape: { position: [-16, 15, 21], pitch: -.20, yaw: -.24, narrowX: 9, narrowYaw: -.34, mirrorByBank: false, absoluteY: false },
    portrait: { position: [-14, 19, 35], yaw: -.14 },
  },
  graphics: { bloomStrength: 0.18, sunScatter: 0.36, wrapDiffuse: 0.44, warmShadow: 0.26 },
  surfaceFinish: 'meadow',
  buildScenery: meadow,
}
