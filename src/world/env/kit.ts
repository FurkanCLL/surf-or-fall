import { applySurfaceFinish } from './surfaces'
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, type Texture,
} from 'three'
import type { Course, Frame } from '../../game/types'
import type { SceneAnimation, SurfaceFinishSpec } from '../types'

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
  readonly variant: number
  readonly animations: SceneAnimation[] = []
  readonly disposers: Array<() => void> = []
  private state: number

  // One solid and one emissive draw per stretch of coastline. This keeps
  // thousands of details individually editable without thousands of draws.
  private solid = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  private bright = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })

  constructor(readonly course: Course, grain?: Texture, surfaceFinish?: SurfaceFinishSpec | null) {
    super()
    if (grain && surfaceFinish) {
      applySurfaceFinish(this.solid, surfaceFinish, course, grain, fn => this.onDispose(fn))
    }
    this.state = course.seed >>> 0
    this.end = -course.frame(course.length).z
    this.variant = ['Easy', 'Medium', 'Hard'].indexOf(course.grade)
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
