import { applySurfaceFinish } from './surfaces'
import { applyStorybookLighting } from './lighting'
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, type Texture,
} from 'three'
import type { Course, Frame } from '../../game/types'
import type { GraphicsConfig, Palette, SceneAnimation, SurfaceFinishSpec } from '../types'

export type P = [x: number, y: number, z: number]
export const TAU = Math.PI * 2
export const add = (p: P, x: number, y: number, z: number): P =>
  [p[0] + x, p[1] + y, p[2] + z]
export const radial = (p: P, radius: number, y: number, angle: number): P =>
  add(p, radius * Math.cos(angle), y, radius * Math.sin(angle))
export const mix = (a: P, b: P, t: number): P =>
  add(a, (b[0] - a[0]) * t, (b[1] - a[1]) * t, (b[2] - a[2]) * t)

// Store linear colors once per palette. Each vertex can still carry its own
// shadow value, e.g. darker at the tide line or under a roof.
const palette = new Map<number, Color>()
class Facets {
  // Reuse the scratch buffers after each section. Pushing individual numbers
  // into JS arrays here costs several frames when browsing a longer map.
  private xyz = new Float32Array(65536)
  private rgb = new Float32Array(65536)
  private cursor = 0

  private vertex(p: P, tint: Color, light: number) {
    const i = this.cursor
    this.xyz[i] = p[0]
    this.xyz[i + 1] = p[1]
    this.xyz[i + 2] = p[2]
    this.rgb[i] = tint.r * light
    this.rgb[i + 1] = tint.g * light
    this.rgb[i + 2] = tint.b * light
    this.cursor += 3
  }

  tri(a: P, b: P, c: P, color: number, u = 1, v = u, w = u) {
    if (this.cursor + 9 > this.xyz.length) {
      const xyz = new Float32Array(2 * this.xyz.length)
      const rgb = new Float32Array(xyz.length)
      xyz.set(this.xyz)
      rgb.set(this.rgb)
      this.xyz = xyz
      this.rgb = rgb
    }
    let tint = palette.get(color)
    if (!tint) {
      tint = new Color(color)
      palette.set(color, tint)
    }
    this.vertex(a, tint, u)
    this.vertex(b, tint, v)
    this.vertex(c, tint, w)
  }

  quad(a: P, b: P, c: P, d: P, color: number, bottom = 1, top = bottom) {
    this.tri(a, b, d, color, bottom, bottom, top)
    this.tri(d, b, c, color, top, bottom, top)
  }

  // Boxes are anchored at the centre of their base.
  box(p: P, width: number, height: number, depth: number, color: number, shade = 0.84) {
    const x = width / 2, z = depth / 2
    const a = add(p, -x, 0, -z), b = add(p, x, 0, -z)
    const c = add(p, x, 0, z), d = add(p, -x, 0, z)
    const e = add(a, 0, height, 0), f = add(b, 0, height, 0)
    const g = add(c, 0, height, 0), h = add(d, 0, height, 0)
    this.quad(a, b, f, e, color, shade, 1)
    this.quad(b, c, g, f, color, shade, 1)
    this.quad(c, d, h, g, color, shade, 1)
    this.quad(d, a, e, h, color, shade, 1)
    this.quad(e, f, g, h, color)
    this.quad(a, d, c, b, color, shade)
  }

  // Tapered upright shapes also work for slanting trunks and spires.
  cone(p: P, r: number, h: number, end: number, color: number, n = 8, dx = 0, dz = 0, cap = true) {
    const q = add(p, dx, h, dz)
    let a = radial(p, r, 0, 0), b = radial(q, end, 0, 0)
    for (let i = 1; i <= n; i++) {
      const t = TAU * i / n
      const c = radial(p, r, 0, t), d = radial(q, end, 0, t)
      if (!end) this.tri(a, c, q, color, 0.63, 0.63, 1.15)
      else {
        this.quad(a, c, d, b, color, 0.8, 1)
        if (cap) this.tri(q, b, d, color)
      }
      a = c
      b = d
    }
  }

  // A beam between arbitrary endpoints. Three sides suffice for rigging,
  // railings and twigs, which are generally only a few pixels thick.
  pole(p: P, q: P, r: number, color: number, taper = 1) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]
    const yaw = Math.atan2(dz, dx)
    const pitch = Math.atan2(dy, Math.hypot(dx, dz))
    const vx = -Math.cos(yaw) * Math.sin(pitch), vy = Math.cos(pitch), vz = -Math.sin(yaw) * Math.sin(pitch)
    const edge = (c: P, i: number, size: number) => {
      const u = Math.cos(i * TAU / 3) * size, v = Math.sin(i * TAU / 3) * size
      return add(c, u * -Math.sin(yaw) + v * vx, v * vy, u * Math.cos(yaw) + v * vz)
    }
    let a = edge(p, 0, r), b = edge(q, 0, r * taper)
    for (let i = 1; i <= 3; i++) {
      const c = edge(p, i, r), d = edge(q, i, r * taper)
      this.quad(a, c, d, b, color)
      a = c
      b = d
    }
  }

  // Small organic forms share a faceted silhouette with staggered shoulders.
  rock(p: P, r: number, h: number, depth: number, color: number) {
    const top = add(p, 0.12 * r, h, -0.07 * depth), low = add(p, -0.1 * r, -h, 0)
    const ring = (i: number, up: number) => {
      const a = i * TAU / 5 + up * 0.29
      return add(p, r * Math.cos(a), h * (up * 0.4 + 0.08 * Math.sin(2 * a)), depth * Math.sin(a))
    }
    let a = ring(0, -1), b = ring(0, 1)
    for (let i = 1; i <= 5; i++) {
      const c = ring(i, -1), d = ring(i, 1)
      this.tri(top, b, d, color, 1.15, 1, 1)
      this.quad(a, c, d, b, color, 0.65, 1)
      this.tri(low, a, c, color, 0.42, 0.65, 0.65)
      a = c
      b = d
    }
  }

  // Chamfered box anchored at base centre with soft beveled corners and top lip.
  bevelBox(p: P, width: number, height: number, depth: number, color: number, bevel = 0.08, shade = 0.84) {
    const b = Math.min(bevel, Math.min(width, depth, height) * 0.35)
    const x = width / 2, z = depth / 2
    const ix = Math.max(0.01, x - b), iz = Math.max(0.01, z - b)
    const hBody = Math.max(0.01, height - b)
    const ring = (rx: number, rz: number, cx: number, cz: number, y: number): P[] => [
      add(p, -cx, y, -rz), add(p, cx, y, -rz),
      add(p, rx, y, -cz), add(p, rx, y, cz),
      add(p, cx, y, rz), add(p, -cx, y, rz),
      add(p, -rx, y, cz), add(p, -rx, y, -cz),
    ]
    const low = ring(x, z, ix, iz, 0)
    const mid = ring(x, z, ix, iz, hBody)
    const top = ring(ix, iz, Math.max(0.01, ix - b * 0.6), Math.max(0.01, iz - b * 0.6), height)
    const cap = add(p, 0, height, 0)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      this.quad(low[i], low[j], mid[j], mid[i], color, shade, 0.98)
      this.quad(mid[i], mid[j], top[j], top[i], color, 0.96, 1.06)
      this.tri(cap, top[i], top[j], color, 1.06, 1.02, 1.02)
    }
  }

  // Smooth layered cupola / dome / hillock with warm top-to-base shading.
  dome(p: P, radius: number, height: number, color: number, rings = 5, segs = 12) {
    const row = (r: number) => {
      const phi = (Math.PI * 0.5) * r / rings
      const rad = radius * Math.cos(phi)
      const y = height * Math.sin(phi)
      const light = 0.70 + 0.42 * (r / rings)
      return { rad, y, light }
    }
    let prev = row(0)
    for (let r = 1; r <= rings; r++) {
      const curr = row(r)
      const apex = r === rings
      for (let i = 0; i < segs; i++) {
        const a0 = TAU * i / segs
        const a1 = TAU * (i + 1) / segs
        const p0 = radial(p, prev.rad, prev.y, a0)
        const p1 = radial(p, prev.rad, prev.y, a1)
        if (apex) {
          this.tri(p0, p1, add(p, 0, height, 0), color, prev.light, prev.light, 1.12)
        } else {
          const q0 = radial(p, curr.rad, curr.y, a0)
          const q1 = radial(p, curr.rad, curr.y, a1)
          this.quad(p0, p1, q1, q0, color, prev.light, curr.light)
        }
      }
      prev = curr
    }
  }

  // Organic multi-lobed soft storybook tree crown or bush cluster (deterministic, zero rand calls).
  canopy(p: P, radius: number, height: number, color: number, layers = 3, segs = 10) {
    const phase = (p[0] * 0.37 + p[2] * 0.53)
    for (let l = 0; l < layers; l++) {
      const t = layers === 1 ? 0.5 : l / (layers - 1)
      const ang = phase + l * 2.15
      const ox = Math.cos(ang) * radius * (0.28 * (1 - t * 0.65))
      const oz = Math.sin(ang) * radius * (0.28 * (1 - t * 0.65))
      const oy = height * (0.18 + t * 0.42)
      const lr = radius * (0.86 - t * 0.24)
      const lh = height * (0.48 - t * 0.08)
      const center = add(p, ox, oy, oz)
      const rings = 3
      for (let r = 0; r < rings; r++) {
        const phi0 = -0.35 + (Math.PI * 0.5 + 0.35) * r / rings
        const phi1 = -0.35 + (Math.PI * 0.5 + 0.35) * (r + 1) / rings
        const r0 = lr * Math.cos(phi0), y0 = lh * Math.sin(phi0)
        const r1 = lr * Math.cos(phi1), y1 = lh * Math.sin(phi1)
        const c0 = 0.68 + 0.42 * (r / rings) * (0.85 + t * 0.2)
        const c1 = 0.68 + 0.42 * ((r + 1) / rings) * (0.85 + t * 0.2)
        for (let i = 0; i < segs; i++) {
          const a0 = TAU * i / segs + l * 0.3
          const a1 = TAU * (i + 1) / segs + l * 0.3
          const w0 = 1 + 0.07 * Math.sin(a0 * 3 + l * 1.4)
          const w1 = 1 + 0.07 * Math.sin(a1 * 3 + l * 1.4)
          const p0 = radial(center, r0 * w0, y0, a0)
          const p1 = radial(center, r0 * w1, y0, a1)
          if (r === rings - 1) {
            this.tri(p0, p1, add(center, 0, lh, 0), color, c0, c0, Math.min(1.15, c1 + 0.04))
          } else {
            const q0 = radial(center, r1 * w0, y1, a0)
            const q1 = radial(center, r1 * w1, y1, a1)
            this.quad(p0, p1, q1, q0, color, c0, c1)
          }
        }
      }
    }
  }

  // Softly beveled organic island plateau / hill tier with rounded grassy rim skirt.
  terrace(p: P, radiusX: number, radiusZ: number, height: number, color: number, rimColor: number, segs = 14, wobble = 0.08) {
    const phase = p[0] * 0.13 + p[2] * 0.19
    const pt = (scale: number, y: number, i: number): P => {
      const a = TAU * i / segs
      const w = 1 + wobble * (Math.sin(a * 3 + phase) * 0.6 + Math.cos(a * 5 - phase * 0.7) * 0.4)
      return add(p, Math.cos(a) * radiusX * scale * w, y, Math.sin(a) * radiusZ * scale * w)
    }
    const rimY = Math.max(height * 0.22, height - Math.min(height * 0.3, 1.4))
    const topCenter = add(p, 0, height, 0)
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs
      const b0 = pt(1.06, 0, i), b1 = pt(1.06, 0, j)
      const s0 = pt(1.0, rimY, i), s1 = pt(1.0, rimY, j)
      const t0 = pt(0.91, height, i), t1 = pt(0.91, height, j)
      this.quad(b0, b1, s1, s0, rimColor, 0.68, 0.94)
      this.quad(s0, s1, t1, t0, rimColor, 0.92, 1.04)
      this.tri(topCenter, t0, t1, color, 1.05, 0.98, 0.98)
    }
  }

  // Vaulted stone/timber arch with beveled piers and soft soffit shading.
  arch(p: P, span: number, height: number, thickness: number, depth: number, yaw: number, color: number, segs = 10) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw)
    const local = (lx: number, ly: number, lz: number): P =>
      add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
    const halfIn = Math.max(0.2, span * 0.5)
    const halfOut = halfIn + Math.max(0.2, thickness)
    const springY = Math.max(0.2, height - halfIn)
    const hz = depth * 0.5
    // Left and right piers.
    for (const side of [-1, 1]) {
      const x0 = side * halfIn, x1 = side * halfOut
      const lx0 = Math.min(x0, x1), lx1 = Math.max(x0, x1)
      const a = local(lx0, 0, -hz), b = local(lx1, 0, -hz)
      const c = local(lx1, 0, hz), d = local(lx0, 0, hz)
      const e = local(lx0, springY, -hz), f = local(lx1, springY, -hz)
      const g = local(lx1, springY, hz), h = local(lx0, springY, hz)
      this.quad(a, b, f, e, color, 0.78, 0.96)
      this.quad(c, d, h, g, color, 0.78, 0.96)
      this.quad(b, c, g, f, color, 0.74, 0.92)
      this.quad(d, a, e, h, color, 0.70, 0.88)
    }
    // Semicircular vaulted voussoirs.
    for (let i = 0; i < segs; i++) {
      const a0 = Math.PI * i / segs
      const a1 = Math.PI * (i + 1) / segs
      const ix0 = -Math.cos(a0) * halfIn, iy0 = springY + Math.sin(a0) * halfIn
      const ix1 = -Math.cos(a1) * halfIn, iy1 = springY + Math.sin(a1) * halfIn
      const ox0 = -Math.cos(a0) * halfOut, oy0 = springY + Math.sin(a0) * halfOut
      const ox1 = -Math.cos(a1) * halfOut, oy1 = springY + Math.sin(a1) * halfOut
      const s0 = 0.88 + 0.16 * Math.sin(a0)
      const s1 = 0.88 + 0.16 * Math.sin(a1)
      const fi0 = local(ix0, iy0, hz), fi1 = local(ix1, iy1, hz)
      const fo0 = local(ox0, oy0, hz), fo1 = local(ox1, oy1, hz)
      const bi0 = local(ix0, iy0, -hz), bi1 = local(ix1, iy1, -hz)
      const bo0 = local(ox0, oy0, -hz), bo1 = local(ox1, oy1, -hz)
      this.quad(fi0, fi1, fo1, fo0, color, 0.90, s0)
      this.quad(bi1, bi0, bo0, bo1, color, 0.90, s1)
      this.quad(bo0, fo0, fo1, bo1, color, s0, s1)
      this.quad(fi0, bi0, bi1, fi1, color, 0.64, 0.64)
    }
  }

  flush(group: Group, material: MeshLambertMaterial | MeshBasicMaterial) {
    if (!this.cursor) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(this.xyz.slice(0, this.cursor), 3))
    geo.setAttribute('color', new BufferAttribute(this.rgb.slice(0, this.cursor), 3))
    if (material instanceof MeshLambertMaterial) geo.computeVertexNormals()
    group.add(new Mesh(geo, material))
    this.cursor = 0
  }
}

export class Landscape extends Facets {
  readonly glow = new Facets()
  readonly group = new Group()
  readonly end: number
  readonly route: Frame[] = []
  readonly animations: SceneAnimation[] = []
  readonly disposers: Array<() => void> = []
  private state: number

  // One solid and one emissive draw per stretch of coastline. This keeps
  // thousands of details individually editable without thousands of draws.
  private solid = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  private bright = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })

  constructor(
    readonly course: Course,
    grain?: Texture,
    surfaceFinish?: SurfaceFinishSpec | null,
    style?: { palette?: Palette; graphics?: GraphicsConfig },
  ) {
    super()
    if (grain && surfaceFinish) {
      applySurfaceFinish(this.solid, surfaceFinish, course, grain, fn => this.onDispose(fn), style)
    } else if (style?.palette) {
      applyStorybookLighting(this.solid, { palette: style.palette, graphics: style.graphics, grain })
    }
    this.state = course.seed >>> 0
    this.end = -course.frame(course.length).z
    for (let s = 0; s < course.length; s += 4) this.route.push(course.frame(s))
    this.route.push(course.frame(course.length))
    this.group.name = 'Scenery'
  }

  animate(anim: SceneAnimation) {
    this.animations.push(anim)
  }

  onDispose(fn: () => void) {
    this.disposers.push(fn)
  }

  rand(lo = 0, hi = 1) {
    // Each map has a stable layout regardless of the previous scene.
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
    return lo + (hi - lo) * this.state / 4294967296
  }

  pick(paint: number[]) {
    return paint[Math.floor(this.rand(0, paint.length))]
  }

  // Fit a disk outside the whole road corridor, even around the inside
  // of tight bends. The route runs along decreasing world Z.
  shore(side: number, distance: number, radius: number, extra = 0): P {
    let limit = -Infinity
    for (const f of this.route) {
      const span = f.width + radius + 4
      const dz = distance + f.z
      if (Math.abs(dz) < span) {
        limit = Math.max(limit, f.x * side + Math.sqrt(span * span - dz * dz))
      }
    }
    if (!Number.isFinite(limit)) limit = this.route.at(-1)!.x * side + radius + 22
    return [side * (limit + extra), 0, -distance]
  }

  // Partition by distance to let the frustum skip sections behind the rider.
  section() {
    this.flush(this.group, this.solid)
    this.glow.flush(this.group, this.bright)
  }
}
