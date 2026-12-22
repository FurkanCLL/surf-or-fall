import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import { createCanvasAtlas, roofTiles, stoneCourses, stuccoWash, woodPlanks, type AtlasRng } from './atlas'
import { add, type Landscape, type P } from './kit'

type At = (x: number, y: number, z: number) => P

const plasterColors = ['#f7efe0', '#f4e6d2', '#ede1cc', '#f6e7dc', '#e8d9c8', '#efe4d0']
const norenColors = ['#c93b32', '#2f5378', '#8f3954', '#2c6c5d', '#b85a2b', '#4d3b68']
const timberColors = ['#543326', '#6b2f26', '#4a3228', '#5e2b24']

// Paint a glowing rice-paper shoji lattice window bay.
function shojiPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  glow: boolean,
  rand: AtlasRng,
) {
  const frame = '#3b241d'
  ctx.fillStyle = frame
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4)

  const grad = ctx.createLinearGradient(x, y, x, y + h)
  if (glow) {
    grad.addColorStop(0, '#ffe39c')
    grad.addColorStop(0.55, '#ffbe68')
    grad.addColorStop(1, '#e68c45')
  } else {
    grad.addColorStop(0, '#e8e0cf')
    grad.addColorStop(0.65, '#d8cbb6')
    grad.addColorStop(1, '#bcae98')
  }
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)

  // Warm paper bloom variation.
  ctx.fillStyle = glow ? 'rgba(255,245,205,0.22)' : 'rgba(255,252,240,0.12)'
  ctx.fillRect(x + w * rand(0.1, 0.3), y + h * 0.15, w * 0.45, h * 0.55)

  // Delicate kumiko wooden lattice mullions.
  const cols = Math.max(3, Math.round(w / 18))
  const rows = Math.max(3, Math.round(h / 20))
  ctx.fillStyle = frame
  for (let c = 1; c < cols; c++) {
    ctx.fillRect(x + (w * c) / cols - 1, y, 2, h)
  }
  for (let r = 1; r < rows; r++) {
    ctx.fillRect(x, y + (h * r) / rows - 1, w, 2)
  }
}

// Paint a draped cloth noren curtain divided into hanging panels.
function norenCurtain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  const flaps = 4
  const fw = w / flaps
  for (let i = 0; i < flaps; i++) {
    const fx = x + i * fw + 2
    const cw = fw - 4
    ctx.fillStyle = 'rgba(24,14,18,0.24)'
    ctx.fillRect(fx + 2, y + 3, cw, h)
    ctx.fillStyle = color
    ctx.fillRect(fx, y, cw, h)
    ctx.fillStyle = 'rgba(255,240,218,0.16)'
    ctx.fillRect(fx, y, cw, 5)
    ctx.fillStyle = 'rgba(255,242,210,0.58)'
    ctx.beginPath()
    ctx.arc(fx + cw * 0.5, y + h * 0.48, Math.min(cw, h) * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }
}

function paintShrineAtlas() {
  return createCanvasAtlas(4817, (ctx, x, y, s, idx, rand) => {
    if (idx < 6) {
      // Tiles 0-5: warm plaster teahouse & pavilion fronts with shoji windows and noren curtains.
      stuccoWash(ctx, x, y, s, s, plasterColors[idx], rand, 36)
      const wood = timberColors[idx % timberColors.length]

      // Lower cedar wainscot band.
      const waistY = y + s * 0.62
      woodPlanks(ctx, x, waistY, s, s * 0.32, 12, wood, '#231614', rand)
      // Stone plinth base.
      stoneCourses(ctx, x, y + s * 0.90, s, s * 0.10, 2, 6, '#7b7068', '#463f3d', rand)

      // Framing posts and lintel beams.
      ctx.fillStyle = wood
      ctx.fillRect(x, y, s, s * 0.06)
      ctx.fillRect(x, y + s * 0.46, s, s * 0.055)
      ctx.fillRect(x, waistY - s * 0.025, s, s * 0.03)
      for (const px of [0, 0.32, 0.65, 0.95]) {
        ctx.fillRect(x + s * px, y, s * 0.05, s * 0.92)
      }

      // Upper glowing shoji lattice bays.
      for (let i = 0; i < 3; i++) {
        const bx = x + s * (0.065 + i * 0.31)
        shojiPanel(ctx, bx, y + s * 0.10, s * 0.23, s * 0.32, rand() > 0.22, rand)
      }

      // Lower sliding shoji doors with optional noren doorway curtain.
      for (let i = 0; i < 2; i++) {
        const bx = x + s * (0.08 + i * 0.46)
        shojiPanel(ctx, bx, y + s * 0.56, s * 0.28, s * 0.33, true, rand)
        if (i === 0 || idx % 2 === 0) {
          norenCurtain(ctx, bx - 4, y + s * 0.54, s * 0.30, s * 0.14, norenColors[(idx + i) % norenColors.length])
        }
      }

      // Soft top eaves shadow.
      const eave = ctx.createLinearGradient(x, y, x, y + s * 0.16)
      eave.addColorStop(0, 'rgba(26,16,24,0.46)')
      eave.addColorStop(1, 'rgba(26,16,24,0)')
      ctx.fillStyle = eave
      ctx.fillRect(x, y, s, s * 0.16)
    } else if (idx < 10) {
      // Tiles 6-9: vermilion & cedar temple colonnade walls with warm lantern panels.
      const vermilion = idx % 2 === 0
      const base = vermilion ? '#a93126' : '#583326'
      woodPlanks(ctx, x, y, s, s, 10, base, '#261412', rand)
      // Upper white plaster transom frieze.
      stuccoWash(ctx, x, y + s * 0.08, s, s * 0.22, '#f2e6d3', rand, 18)
      // Decorative beam brackets.
      ctx.fillStyle = vermilion ? '#c93c2c' : '#6c4030'
      ctx.fillRect(x, y, s, s * 0.08)
      ctx.fillRect(x, y + s * 0.29, s, s * 0.05)
      ctx.fillStyle = '#3a221d'
      ctx.fillRect(x, y + s * 0.88, s, s * 0.12)
      // Tall temple colonnade pillars & glowing shoji sanctuary windows.
      for (let i = 0; i < 3; i++) {
        const bx = x + s * (0.07 + i * 0.31)
        shojiPanel(ctx, bx, y + s * 0.38, s * 0.22, s * 0.44, rand() > 0.18, rand)
        ctx.fillStyle = vermilion ? '#d13a2a' : '#4a2c22'
        ctx.fillRect(bx - s * 0.04, y, s * 0.04, s * 0.90)
      }
      ctx.fillStyle = '#e8b95a'
      ctx.fillRect(x, y + s * 0.06, s, s * 0.018)
      ctx.fillRect(x, y + s * 0.31, s, s * 0.014)
      const eave = ctx.createLinearGradient(x, y, x, y + s * 0.18)
      eave.addColorStop(0, 'rgba(20,12,18,0.44)')
      eave.addColorStop(1, 'rgba(20,12,18,0)')
      ctx.fillStyle = eave
      ctx.fillRect(x, y, s, s * 0.18)
    } else if (idx < 12) {
      // Tiles 10-11: mossy dressed river-stone terrace retaining walls.
      const base = idx === 10 ? '#857872' : '#736e6c'
      const mortar = idx === 10 ? '#4d4642' : '#3d3e42'
      stoneCourses(ctx, x, y, s, s, 9, 5, base, mortar, rand)
      const moss = ctx.createLinearGradient(x, y + s * 0.65, x, y + s)
      moss.addColorStop(0, 'rgba(65,98,52,0)')
      moss.addColorStop(1, 'rgba(54,88,48,0.46)')
      ctx.fillStyle = moss
      ctx.fillRect(x, y + s * 0.65, s, s * 0.35)
    } else {
      // Tiles 12-15: curved kawara tile roofs (indigo, slate, moss-cedar, autumn bronze).
      const bases = ['#2d3654', '#394862', '#473c3c', '#543430']
      const shadows = ['#151a2e', '#1c2436', '#241e20', '#2b1818']
      roofTiles(ctx, x, y, s, s, 12, 10, bases[idx - 12], shadows[idx - 12], rand)
    }
  })
}

// Reusable painted Japanese architecture batcher for teahouses, temple halls, and stone walls.
// Keeps textures lazy so geometry and clearance tests run cleanly in Node without a DOM.
export class ShrineAtlas {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintShrineAtlas(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  private face(tile: number, a: P, b: P, c: P, d: P, tri = false, brightness = 1) {
    const vertex = (p: P, u: number, v: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push((tile % 4 + 0.012 + 0.976 * u) / 4, 1 - (Math.floor(tile / 4) + 0.012 + 0.976 * v) / 4)
      const light = (tile >= 12 ? 1.12 : v ? 0.88 : 1.08) * brightness
      this.rgb.push(light, light, light)
    }
    vertex(a, 0, 1)
    vertex(b, 1, 1)
    vertex(c, tri ? 0.5 : 1, 0)
    if (tri) return
    vertex(c, 1, 0)
    vertex(d, 0, 0)
    vertex(a, 0, 1)
  }

  private localAt(p: P, yaw: number): At {
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    return (lx: number, ly: number, lz: number): P =>
      add(p, lx * cos + lz * sin, ly, -lx * sin + lz * cos)
  }

  // Painted stone terrace retaining block anchored at base centre.
  wall(p: P, w: number, d: number, h: number, yaw = 0, tileIdx = 10) {
    const at = this.localAt(p, yaw)
    const hx = w * 0.5, hz = d * 0.5
    this.face(tileIdx, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz))
    this.face(tileIdx, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz))
    this.face(tileIdx, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz))
    this.face(tileIdx, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz))
    this.face(tileIdx, at(-hx, h, hz), at(hx, h, hz), at(hx, h, -hz), at(-hx, h, -hz), false, 1.05)
  }

  // Multi-level wooden teahouse / garden pavilion with overhanging kawara roof and stone plinth.
  teahouse(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style: number,
    roofIdx = 12,
    rise = 4.2,
    overhang = 2.4,
    lanterns = true,
  ) {
    const at = this.localAt(p, yaw)
    const plinthH = 1.8
    this.wall(p, w + 1.4, d + 1.4, plinthH, yaw, 10 + (style % 2))
    const hx = w * 0.5, hz = d * 0.5
    const y0 = plinthH
    const y1 = plinthH + h
    const wallTile = style % 6
    const sideTile = (style + 2) % 6
    this.face(wallTile, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wallTile, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face(sideTile, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face(sideTile, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))

    // Flared hipped kawara roof with upturned eaves.
    const ex = hx + overhang, ez = hz + overhang
    const ridgeX = Math.max(0.6, w * 0.28)
    const e0 = at(-ex, y1 - 0.3, ez)
    const e1 = at(ex, y1 - 0.3, ez)
    const e2 = at(ex, y1 - 0.3, -ez)
    const e3 = at(-ex, y1 - 0.3, -ez)
    const r0 = at(-ridgeX, y1 + rise, 0)
    const r1 = at(ridgeX, y1 + rise, 0)
    this.face(roofIdx, e0, e1, r1, r0)
    this.face(roofIdx, e2, e3, r0, r1)
    this.face(roofIdx, e1, e2, r1, r1, true)
    this.face(roofIdx, e3, e0, r0, r0, true)

    // Ridge beam and glowing paper lanterns under the eaves.
    b.pole(r0, r1, 0.34, 0xd8a84e)
    b.box(at(0, y1 - 0.35, 0), ex * 1.98, 0.42, ez * 1.98, 0x452a24)
    if (lanterns) {
      for (const sx of [-1, 1]) {
        const lp = at(sx * (hx + overhang * 0.52), y1 - 1.5, hz + overhang * 0.52)
        b.glow.cone(lp, 0.48, 1.35, 0.56, 0xffc66d, 6)
      }
    }
  }

  // Grand temple worship hall with colonnade walls and double-pitched curved roof.
  hall(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style = 6,
    roofIdx = 12,
    rise = 6.5,
  ) {
    const at = this.localAt(p, yaw)
    const plinthH = 3.2
    this.wall(p, w + 3.2, d + 3.2, plinthH, yaw, 10)
    const hx = w * 0.5, hz = d * 0.5
    const y0 = plinthH
    const y1 = plinthH + h
    const wallTile = 6 + (style % 4)
    this.face(wallTile, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wallTile, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face(wallTile, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face(wallTile, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))

    // Two-tier flared hipped roof for authentic temple silhouette.
    const ex = hx + 3.4, ez = hz + 3.2
    const mx = hx + 0.9, mz = hz + 0.9
    const ridgeX = w * 0.30
    const ringAt = (rx: number, rz: number, y: number): P[] => [
      at(-rx, y, rz), at(rx, y, rz), at(rx, y, -rz), at(-rx, y, -rz),
    ]
    const e = ringAt(ex, ez, y1 - 0.5)
    const m = ringAt(mx, mz, y1 + rise * 0.36)
    const r0 = at(-ridgeX, y1 + rise, 0)
    const r1 = at(ridgeX, y1 + rise, 0)
    this.face(roofIdx, e[0], e[1], m[1], m[0])
    this.face(roofIdx, e[2], e[3], m[3], m[2])
    this.face(roofIdx, e[1], e[2], m[2], m[1])
    this.face(roofIdx, e[3], e[0], m[0], m[3])
    this.face(roofIdx, m[0], m[1], r1, r0)
    this.face(roofIdx, m[2], m[3], r0, r1)
    this.face(roofIdx, m[1], m[2], r1, r1, true)
    this.face(roofIdx, m[3], m[0], r0, r0, true)

    b.pole(r0, r1, 0.55, 0xe8b95a)
    for (const sx of [-1, 1]) {
      const cap = at(sx * (ridgeX + 0.4), y1 + rise + 0.8, 0)
      b.cone(cap, 0.62, 1.8, 0.14, 0xe8b95a, 6)
    }
    b.box(at(0, y1 - 0.5, 0), ex * 1.98, 0.58, ez * 1.98, 0x452420)
    for (const sx of [-1, 0, 1]) {
      const lp = at(sx * w * 0.32, y1 - 1.9, hz + 2.1)
      b.glow.cone(lp, 0.62, 1.7, 0.72, 0xffbe5e, 6)
    }
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Shrine architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
