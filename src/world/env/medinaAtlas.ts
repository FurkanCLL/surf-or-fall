import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import {
  createCanvasAtlas, stoneCourses, stuccoWash, woodPlanks, type AtlasRng,
} from './atlas'
import { add, type Landscape, type P } from './kit'

export type MedinaAt = (x: number, y: number, z: number) => P

const adobeWalls = [
  '#dfb074', // ochre sandstone
  '#c98153', // sun-baked mudbrick
  '#edd6b3', // pale limewash adobe
  '#c26d4a', // terracotta canyon clay
  '#e6c387', // golden sand plaster
  '#d99573', // rose sandstone
  '#b8734b', // weathered mesa ochre
  '#f0e2c8', // warm alabaster plaster
]

const trimColors = ['#187584', '#265b8a', '#9c432e', '#b8762c', '#1c7c77']

function horseshoeArch(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, h: number, pointed = false) {
  const r = w * 0.5
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.9, y + h)
  ctx.lineTo(cx - r * 0.9, y + r * 1.1)
  if (pointed) {
    ctx.quadraticCurveTo(cx - r * 1.08, y + r * 0.35, cx, y)
    ctx.quadraticCurveTo(cx + r * 1.08, y + r * 0.35, cx + r * 0.9, y + r * 1.1)
  } else {
    ctx.arc(cx, y + r * 0.92, r, Math.PI * 1.12, -Math.PI * 0.12, false)
  }
  ctx.lineTo(cx + r * 0.9, y + h)
  ctx.closePath()
}

function paintLatticeWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  pointed: boolean,
  door: boolean,
  accent: string,
  rand: AtlasRng,
) {
  const left = cx - w * 0.5
  // Recessed carved sandstone surround & drop shadow.
  horseshoeArch(ctx, cx + 2, y + 3, w + 10, h + 6, pointed)
  ctx.fillStyle = 'rgba(46,24,18,0.36)'
  ctx.fill()
  horseshoeArch(ctx, cx, y, w + 8, h + 3, pointed)
  ctx.fillStyle = '#f6e8cb'
  ctx.fill()
  horseshoeArch(ctx, cx, y + 3, w, h - 3, pointed)

  ctx.save()
  ctx.clip()
  const warmLit = !door && rand() < 0.32
  if (door) {
    const grad = ctx.createLinearGradient(cx, y, cx, y + h)
    grad.addColorStop(0, '#5a3220')
    grad.addColorStop(0.55, '#724026')
    grad.addColorStop(1, '#361b12')
    ctx.fillStyle = grad
    ctx.fillRect(left - 2, y - 2, w + 4, h + 4)
    // Plank seams & hammered brass studs.
    ctx.fillStyle = 'rgba(28,12,8,0.45)'
    for (let px = left + 8; px < left + w - 4; px += 9) ctx.fillRect(px, y, 1.8, h)
    ctx.fillStyle = '#d9a44b'
    for (let sy = y + h * 0.35; sy < y + h * 0.8; sy += h * 0.22) {
      for (let sx = left + 10; sx < left + w - 6; sx += 10) {
        ctx.beginPath()
        ctx.arc(sx, sy, 1.7, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else {
    const grad = ctx.createLinearGradient(cx, y, cx, y + h)
    if (warmLit) {
      grad.addColorStop(0, '#6a3820')
      grad.addColorStop(0.45, '#e8963c')
      grad.addColorStop(1, '#ffe08a')
    } else {
      grad.addColorStop(0, '#1a202e')
      grad.addColorStop(0.5, '#2f3d4e')
      grad.addColorStop(1, '#181c28')
    }
    ctx.fillStyle = grad
    ctx.fillRect(left - 2, y - 2, w + 4, h + 4)

    // Mashrabiya wooden geometric lattice screen.
    ctx.strokeStyle = '#5c3420'
    ctx.lineWidth = 2.0
    const step = 9
    for (let ox = -h; ox < w + h; ox += step) {
      ctx.beginPath()
      ctx.moveTo(left + ox, y)
      ctx.lineTo(left + ox + h, y + h)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(left + ox, y + h)
      ctx.lineTo(left + ox + h, y)
      ctx.stroke()
    }
  }
  ctx.restore()

  // Painted tile accent arch band above doors & select upper windows.
  if (door || rand() < 0.35) {
    ctx.strokeStyle = accent
    ctx.lineWidth = 3.2
    horseshoeArch(ctx, cx, y - 2, w + 10, h * 0.56, pointed)
    ctx.stroke()
  }
  // Carved timber sill & occasional small ledge.
  ctx.fillStyle = 'rgba(42,24,18,0.28)'
  ctx.fillRect(left - 5, y + h + 3, w + 12, 4)
  ctx.fillStyle = '#e6c99b'
  ctx.fillRect(left - 5, y + h, w + 10, 4)
}

function paintAdobeFacade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  index: number,
  rand: AtlasRng,
) {
  const base = adobeWalls[index % adobeWalls.length]
  const accent = trimColors[index % trimColors.length]
  stuccoWash(ctx, x, y, size, size, base, rand, 80)

  // Subtle horizontal mudbrick courses underneath the limewash.
  ctx.fillStyle = 'rgba(72,38,22,0.06)'
  for (let ry = 10; ry < size; ry += 18) {
    ctx.fillRect(x, y + ry, size, 2)
  }

  // Geometric mosaic / painted plaster frieze under the parapet.
  ctx.fillStyle = accent
  ctx.fillRect(x, y + 18, size, 18)
  for (let tx = 0; tx < size; tx += 18) {
    ctx.fillStyle = '#f8e6bd'
    ctx.beginPath()
    ctx.moveTo(x + tx + 9, y + 20)
    ctx.lineTo(x + tx + 16, y + 27)
    ctx.lineTo(x + tx + 9, y + 34)
    ctx.lineTo(x + tx + 2, y + 27)
    ctx.closePath()
    ctx.fill()
  }

  // Protruding cedar viga beam ends along floor levels (authentic adobe & pueblo).
  for (const by of [44, 154, 260]) {
    for (let bx = 18; bx < size - 12; bx += 32) {
      ctx.fillStyle = 'rgba(38,20,12,0.34)'
      ctx.beginPath()
      ctx.arc(x + bx + 2, y + by + 3, 5.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#5a3220'
      ctx.beginPath()
      ctx.arc(x + bx, y + by, 5.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Upper carved arched mashrabiya lattice windows.
  const cols = index % 2 === 0 ? 3 : 4
  const padX = 28
  const span = size - padX * 2
  const pointed = index % 3 === 0
  for (let row = 0; row < 2; row++) {
    const wy = y + 68 + row * 108
    for (let c = 0; c < cols; c++) {
      const wx = x + padX + (c + 0.5) * (span / cols)
      paintLatticeWindow(ctx, wx, wy, 34, 56, pointed, false, accent, rand)
    }
  }

  // Ground-floor arched stone doorway / bazaar alcoves.
  const doors = index % 3 === 0 ? 2 : 3
  for (let d = 0; d < doors; d++) {
    const dx = x + 36 + (d + 0.5) * ((size - 72) / doors)
    paintLatticeWindow(ctx, dx, y + 286, 52, 74, pointed, true, accent, rand)
  }

  // Clipped weathered sandstone plinth band along base.
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y + 356, size, size - 356)
  ctx.clip()
  stoneCourses(ctx, x, y + 356, size, 28, 2, 6, '#bd9b75', '#76563f', rand)
  ctx.restore()

  // Warm sun-down gradient grounding base and soft parapet shadow.
  const grad = ctx.createLinearGradient(x, y, x, y + size)
  grad.addColorStop(0, 'rgba(64,34,20,0.30)')
  grad.addColorStop(0.10, 'rgba(64,34,20,0.0)')
  grad.addColorStop(0.75, 'rgba(42,26,20,0.0)')
  grad.addColorStop(1, 'rgba(38,24,18,0.32)')
  ctx.fillStyle = grad
  ctx.fillRect(x, y, size, size)
}

function paintStripedAwning(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  stripes: string[],
  rand: AtlasRng,
) {
  const count = 12
  const sw = size / count
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = stripes[i % stripes.length]
    ctx.fillRect(x + i * sw, y, sw, size)
  }
  // Subtle woven linen grain.
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,218,0.06)' : 'rgba(48,28,18,0.06)'
    ctx.fillRect(x, y + rand(0, size), size, 2.5)
  }
  // Scalloped hem shadow along bottom edge.
  ctx.fillStyle = 'rgba(42,24,16,0.28)'
  ctx.fillRect(x, y + size - 18, size, 18)
}

function paintMosaicTile(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.fillStyle = '#0f4c69'
  ctx.fillRect(x, y, size, size)
  const step = size / 8
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cx = x + (c + 0.5) * step
      const cy = y + (r + 0.5) * step
      ctx.fillStyle = (r + c) % 2 === 0 ? '#188894' : '#f4e3bd'
      ctx.beginPath()
      ctx.moveTo(cx, cy - step * 0.42)
      ctx.lineTo(cx + step * 0.42, cy)
      ctx.lineTo(cx, cy + step * 0.42)
      ctx.lineTo(cx - step * 0.42, cy)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2ba49' : '#1b5f8c'
      ctx.beginPath()
      ctx.arc(cx, cy, step * 0.14, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function paintMedinaAtlas() {
  return createCanvasAtlas(53129, (ctx, x, y, size, index, rand) => {
    if (index < 8) {
      paintAdobeFacade(ctx, x, y, size, index, rand)
    } else if (index === 8) {
      paintStripedAwning(ctx, x, y, size, ['#c43d2c', '#f5e4c2', '#e0912d'], rand)
    } else if (index === 9) {
      paintStripedAwning(ctx, x, y, size, ['#1a6d87', '#f6e7c8', '#22969c'], rand)
    } else if (index === 10) {
      woodPlanks(ctx, x, y, size, size, 10, '#8d5836', '#4a2a18', rand)
    } else if (index === 11) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      stoneCourses(ctx, x, y, size, size, 9, 5, '#d6b17e', '#866343', rand)
      ctx.restore()
    } else if (index === 12) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      stoneCourses(ctx, x, y, size, size, 10, 4, '#c2613b', '#7c3422', rand)
      const grad = ctx.createLinearGradient(x, y, x, y + size)
      grad.addColorStop(0, 'rgba(255,198,125,0.22)')
      grad.addColorStop(0.5, 'rgba(130,48,28,0.16)')
      grad.addColorStop(1, 'rgba(64,24,18,0.28)')
      ctx.fillStyle = grad
      ctx.fillRect(x, y, size, size)
      ctx.restore()
    } else if (index === 13) {
      paintMosaicTile(ctx, x, y, size)
    } else if (index === 14) {
      stuccoWash(ctx, x, y, size, size, '#dfc296', rand, 70)
      ctx.fillStyle = 'rgba(84,54,32,0.18)'
      for (let i = 0; i < 6; i++) ctx.fillRect(x, y + i * (size / 6), size, 3)
    } else {
      // Carved sandstone temple relief panels.
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      stoneCourses(ctx, x, y, size, size, 6, 4, '#e3be84', '#9a7144', rand)
      ctx.strokeStyle = 'rgba(72,42,20,0.28)'
      ctx.lineWidth = 4
      for (let c = 0; c < 3; c++) {
        ctx.strokeRect(x + 18 + c * 120, y + 36, 98, size - 72)
      }
      ctx.restore()
    }
  }, { grid: 4, size: 1536, anisotropy: 4 })
}

// Shared deterministic sandstone, mudbrick, carved-arch, mashrabiya lattice and
// woven awning atlas for arid/canyon/medina environments.
// Safe in headless Node tests (creates CanvasTexture lazily only in browsers).
export class MedinaAtlas {
  readonly material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintMedinaAtlas(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  private face(tile: number, a: P, b: P, c: P, d: P, shade = 1) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const pad = 0.012
    const span = 1 - pad * 2
    const vertex = (p: P, u: number, v: number, light: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push((col + pad + span * u) / 4, 1 - (row + pad + span * v) / 4)
      this.rgb.push(light, light, light)
    }
    const low = shade * 0.88
    const high = shade * 1.06
    vertex(a, 0, 1, low)
    vertex(b, 1, 1, low)
    vertex(c, 1, 0, high)
    vertex(c, 1, 0, high)
    vertex(d, 0, 0, high)
    vertex(a, 0, 1, low)
  }

  // Flat-roofed adobe/mudbrick building with optional mosaic trim band.
  building(at: MedinaAt, w: number, d: number, h: number, style: number, roofTile = 14) {
    const hx = w * 0.5
    const hz = d * 0.5
    const wallA = style % 8
    const wallB = (style + 3) % 8
    this.face(wallA, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz), 1.04)
    this.face(wallA, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz), 0.92)
    this.face(wallB, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz), 0.96)
    this.face(wallB, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz), 0.88)
    this.face(roofTile, at(-hx, h, hz), at(hx, h, hz), at(hx, h, -hz), at(-hx, h, -hz), 1.05)
  }

  // Retaining wall, cliff-dwelling bastion, carved stone pillar or timber deck.
  block(at: MedinaAt, w: number, h: number, d: number, tile = 11, shade = 1) {
    const hx = w * 0.5
    const hz = d * 0.5
    const a = at(-hx, 0, -hz), b = at(hx, 0, -hz)
    const c = at(hx, 0, hz), e = at(-hx, 0, hz)
    const f = add(a, 0, h, 0), g = add(b, 0, h, 0)
    const j = add(c, 0, h, 0), k = add(e, 0, h, 0)
    this.face(tile, a, b, g, f, shade * 0.92)
    this.face(tile, b, c, j, g, shade * 0.96)
    this.face(tile, c, e, k, j, shade)
    this.face(tile, e, a, f, k, shade * 0.88)
    this.face(tile, f, g, j, k, shade * 1.04)
  }

  // Sloped woven bazaar awning canopy anchored along local +Z wall face.
  awning(at: MedinaAt, w: number, y: number, zFront: number, reach: number, drop: number, tile = 8) {
    const hx = w * 0.5
    this.face(tile, at(-hx, y - drop, zFront + reach), at(hx, y - drop, zFront + reach),
      at(hx, y, zFront), at(-hx, y, zFront), 1.02)
  }

  flush(b: Landscape, name = 'Desert masonry') {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = name
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
