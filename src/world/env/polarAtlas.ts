import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import { createCanvasAtlas, stoneCourses, stuccoWash, woodPlanks, type AtlasRng } from './atlas'
import { add, type Landscape, type P } from './kit'

type At = (x: number, y: number, z: number) => P

const panelColors = ['#d86434', '#d9e7ee', '#456f8e', '#d69f3c', '#2a7c80', '#2b4768']
const stoneBases = ['#2d2f4c', '#353459', '#3f365c', '#2a3454']

function cabinWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  amber: boolean,
) {
  ctx.fillStyle = '#1b2b3d'
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6)
  const g = ctx.createLinearGradient(x, y, x, y + h)
  if (lit) {
    g.addColorStop(0, amber ? '#fff1b5' : '#d8f4ff')
    g.addColorStop(0.55, amber ? '#ffc05c' : '#8fd6ff')
    g.addColorStop(1, amber ? '#e68436' : '#588cd4')
  } else {
    g.addColorStop(0, '#2a3c52')
    g.addColorStop(1, '#121d2d')
  }
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = '#243447'
  ctx.fillRect(x + w * 0.5 - 1.5, y, 3, h)
  ctx.fillRect(x, y + h * 0.5 - 1, w, 2)
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fillRect(x + 3, y + 3, Math.max(2, w * 0.14), h * 0.6)
}

function archedObsWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
) {
  const r = w * 0.5
  const drawPath = (pad: number) => {
    ctx.beginPath()
    ctx.moveTo(cx - r - pad, y + h + pad)
    ctx.lineTo(cx - r - pad, y + r)
    ctx.arc(cx, y + r, r + pad, Math.PI, Math.PI * 2)
    ctx.lineTo(cx + r + pad, y + h + pad)
    ctx.closePath()
  }
  ctx.fillStyle = '#d4a152'
  drawPath(4)
  ctx.fill()
  ctx.save()
  drawPath(0)
  ctx.clip()
  const g = ctx.createLinearGradient(cx, y, cx, y + h)
  if (lit) {
    g.addColorStop(0, '#f3d8ff')
    g.addColorStop(0.5, '#ffcf86')
    g.addColorStop(1, '#b86bd4')
  } else {
    g.addColorStop(0, '#1e2749')
    g.addColorStop(1, '#10142e')
  }
  ctx.fillStyle = g
  ctx.fillRect(cx - r, y, w, h)
  ctx.fillStyle = '#2a223f'
  ctx.fillRect(cx - 1.5, y, 3, h)
  ctx.fillRect(cx - r, y + r, w, 2.5)
  ctx.restore()
}

function paintPolarAtlas() {
  return createCanvasAtlas(7331, (ctx, x, y, s, idx, rand: AtlasRng) => {
    if (idx < 6) {
      // Tiles 0-5: insulated corrugated polar station panels with amber cabin windows.
      const base = panelColors[idx]
      ctx.fillStyle = base
      ctx.fillRect(x, y, s, s)
      const rib = s / 16
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(12,24,42,0.10)'
        ctx.fillRect(x + i * rib, y, rib * 0.5, s)
      }
      // Horizontal seam bands and frost rim.
      ctx.fillStyle = 'rgba(218,242,255,0.38)'
      ctx.fillRect(x, y, s, s * 0.045)
      ctx.fillStyle = 'rgba(16,28,44,0.38)'
      ctx.fillRect(x, y + s * 0.48, s, s * 0.04)
      ctx.fillRect(x, y + s * 0.88, s, s * 0.12)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const wx = x + s * (0.10 + col * 0.30)
          const wy = y + s * (0.14 + row * 0.44)
          cabinWindow(ctx, wx, wy, s * 0.20, s * 0.22, rand() > 0.18, true)
        }
      }
    } else if (idx < 10) {
      // Tiles 6-9: basalt-and-brass observatory facades with arched starlight windows.
      stoneCourses(ctx, x, y, s, s, 8, 5, stoneBases[idx - 6], '#17182c', rand)
      ctx.fillStyle = '#c8964c'
      ctx.fillRect(x, y + s * 0.04, s, s * 0.025)
      ctx.fillRect(x, y + s * 0.48, s, s * 0.022)
      ctx.fillRect(x, y + s * 0.90, s, s * 0.03)
      for (let col = 0; col < 3; col++) {
        const cx = x + s * (0.20 + col * 0.30)
        archedObsWindow(ctx, cx, y + s * 0.13, s * 0.18, s * 0.28, rand() > 0.2)
        archedObsWindow(ctx, cx, y + s * 0.56, s * 0.18, s * 0.28, rand() > 0.25)
      }
      const shade = ctx.createLinearGradient(x, y, x, y + s * 0.14)
      shade.addColorStop(0, 'rgba(10,8,24,0.45)')
      shade.addColorStop(1, 'rgba(10,8,24,0)')
      ctx.fillStyle = shade
      ctx.fillRect(x, y, s, s * 0.14)
    } else if (idx < 12) {
      // Tiles 10-11: frosted basalt cliff masonry & concrete dock walls.
      stoneCourses(ctx, x, y, s, s, 7, 4, idx === 10 ? '#4e5d75' : '#6c7c8d', '#222b3d', rand)
      const frost = ctx.createLinearGradient(x, y, x, y + s * 0.28)
      frost.addColorStop(0, 'rgba(225,248,255,0.42)')
      frost.addColorStop(1, 'rgba(225,248,255,0)')
      ctx.fillStyle = frost
      ctx.fillRect(x, y, s, s * 0.28)
    } else if (idx === 12) {
      // Tile 12: standing-seam snow-dusted steel roof.
      stuccoWash(ctx, x, y, s, s, '#d8ebf5', rand, 24)
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = 'rgba(26,48,74,0.34)'
        ctx.fillRect(x + (i * s) / 12, y, 4, s)
      }
    } else if (idx === 13) {
      // Tile 13: dark slate-indigo observatory copper roof.
      stuccoWash(ctx, x, y, s, s, '#2f3a60', rand, 28)
      ctx.strokeStyle = 'rgba(218,176,104,0.28)'
      ctx.lineWidth = 3
      for (let i = 0; i < 8; i++) {
        ctx.beginPath()
        ctx.moveTo(x + (i * s) / 8, y)
        ctx.lineTo(x + (i * s) / 8, y + s)
        ctx.stroke()
      }
    } else if (idx === 14) {
      // Tile 14: weathered timber harbor decking.
      woodPlanks(ctx, x, y, s, s, 10, '#6a5244', '#2c201d', rand)
    } else {
      // Tile 15: frost-crusted teal metal roof/siding.
      stuccoWash(ctx, x, y, s, s, '#2b6f84', rand, 26)
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = 'rgba(180,240,255,0.16)'
        ctx.fillRect(x, y + (i * s) / 10, s, 4)
      }
    }
  })
}

// Reusable painted polar station & observatory architecture batcher.
// Node-headless safe (creates CanvasTexture lazily only when document exists).
export class PolarAtlas {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintPolarAtlas(),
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
      const light = (tile >= 12 ? 1.12 : v ? 0.88 : 1.06) * brightness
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

  plinth(p: P, w: number, d: number, h: number, yaw = 0, tileIdx = 10) {
    const at = this.localAt(p, yaw)
    const hx = w * 0.5, hz = d * 0.5
    this.face(tileIdx, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz))
    this.face(tileIdx, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz))
    this.face(tileIdx, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz))
    this.face(tileIdx, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz))
    this.face(tileIdx, at(-hx, h, hz), at(hx, h, hz), at(hx, h, -hz), at(-hx, h, -hz), false, 1.06)
  }

  // Insulated arctic research cabin on stone plinth with snow-dusted pitched roof.
  cabin(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style: number,
    roofIdx = 12,
    rise = 3.0,
    beacon = true,
  ) {
    const at = this.localAt(p, yaw)
    const baseH = 2.0
    this.plinth(p, w + 1.2, d + 1.2, baseH, yaw, 10 + (style % 2))
    const hx = w * 0.5, hz = d * 0.5
    const y0 = baseH, y1 = baseH + h
    const wt = style % 6
    this.face(wt, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wt, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face((wt + 1) % 6, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face((wt + 1) % 6, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))

    const ex = hx + 1.1, ez = hz + 1.1
    const r0 = at(-ex * 0.88, y1 + rise, 0)
    const r1 = at(ex * 0.88, y1 + rise, 0)
    this.face(roofIdx, at(-ex, y1 - 0.15, ez), at(ex, y1 - 0.15, ez), r1, r0)
    this.face(roofIdx, at(ex, y1 - 0.15, -ez), at(-ex, y1 - 0.15, -ez), r0, r1)
    this.face(roofIdx, at(ex, y1 - 0.15, ez), at(ex, y1 - 0.15, -ez), r1, r1, true)
    this.face(roofIdx, at(-ex, y1 - 0.15, -ez), at(-ex, y1 - 0.15, ez), r0, r0, true)

    b.pole(at(hx * 0.5, y1 + rise * 0.4, 0), at(hx * 0.5, y1 + rise + 2.4, 0), 0.36, 0x31455c)
    if (beacon) {
      b.glow.dome(at(0, y1 - 0.5, hz + 0.8), 0.42, 0.68, 0xffbe5e, 2, 6)
    }
  }

  // Basalt-and-brass astronomical campus block with domed turret option.
  observatoryBlock(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style = 6,
    domeTop = true,
  ) {
    const at = this.localAt(p, yaw)
    const baseH = 2.6
    this.plinth(p, w + 1.8, d + 1.8, baseH, yaw, 10)
    const hx = w * 0.5, hz = d * 0.5
    const y0 = baseH, y1 = baseH + h
    const wt = 6 + (style % 4)
    this.face(wt, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wt, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face(wt, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face(wt, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))
    this.face(13, at(-hx - 0.6, y1, hz + 0.6), at(hx + 0.6, y1, hz + 0.6), at(hx + 0.6, y1, -hz - 0.6), at(-hx - 0.6, y1, -hz - 0.6))
    b.bevelBox(at(0, y1, 0), w + 1.6, 0.7, d + 1.6, 0xc8964c, 0.14)
    if (domeTop) {
      b.dome(at(0, y1 + 0.6, 0), Math.min(hx, hz) * 0.85, Math.min(hx, hz) * 0.78, 0xd8e6f5, 4, 12)
      b.glow.dome(at(0, y1 + 0.6 + Math.min(hx, hz) * 0.76, 0), 0.55, 0.85, 0xdeb7ff, 2, 6)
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
    mesh.name = 'Polar architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
