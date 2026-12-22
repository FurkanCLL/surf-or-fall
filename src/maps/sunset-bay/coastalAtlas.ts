import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import {
  createCanvasAtlas, roofTiles, shutterLouvers, stoneCourses, stuccoWash, woodPlanks,
  type AtlasRng,
} from '../../world/env/atlas'
import { add, type Landscape, type P } from '../../world/env/kit'

export type At = (x: number, y: number, z: number) => P

const stuccoWalls = [
  '#f7f1e3', // whitewashed lime
  '#f2e2c4', // warm cream
  '#f4be8e', // sun-baked apricot
  '#ebb96a', // golden ochre
  '#bfe0d4', // seafoam mint
  '#e38f73', // coral terracotta
  '#eab2a4', // dusty rose
  '#cfe2eb', // soft sky-chalk
  '#f5e3a4', // buttercream
  '#dec5a1', // pale sandstone
]

const shutterColors = ['#1d8585', '#286d9e', '#4b7d5b', '#b97b2c', '#244b75']
const awningColors = ['#d94c38', '#14848c', '#e69b2d', '#2d689e', '#c95b6c']
const tilePalettes: Array<[string, string]> = [
  ['#d96c40', '#7e301d'],
  ['#bc4d31', '#692218'],
  ['#e08c54', '#8e4222'],
]

function archPath(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, h: number) {
  const r = w * 0.5
  ctx.beginPath()
  ctx.moveTo(cx - r, y + h)
  ctx.lineTo(cx - r, y + r)
  ctx.arc(cx, y + r, r, Math.PI, Math.PI * 2)
  ctx.lineTo(cx + r, y + h)
  ctx.closePath()
}

function paintOpening(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  shutterColor: string,
  arched: boolean,
  door: boolean,
  rand: AtlasRng,
) {
  const left = cx - w * 0.5
  const trim = '#faf3e2'

  // Soft recessed shadow and dressed limestone surround.
  if (arched) {
    archPath(ctx, cx + 3, y + 3, w + 9, h + 5)
    ctx.fillStyle = 'rgba(52,32,26,0.34)'
    ctx.fill()
    archPath(ctx, cx, y, w + 8, h + 3)
    ctx.fillStyle = trim
    ctx.fill()
    archPath(ctx, cx, y + 3, w, h - 3)
  } else {
    ctx.fillStyle = 'rgba(52,32,26,0.30)'
    ctx.fillRect(left - 5, y + 3, w + 12, h + 5)
    ctx.fillStyle = trim
    ctx.fillRect(left - 4, y, w + 8, h + 2)
    ctx.beginPath()
    ctx.rect(left, y + 2, w, h - 2)
  }

  ctx.save()
  ctx.clip()
  const grad = ctx.createLinearGradient(cx, y, cx + w * 0.25, y + h)
  const warmLit = !door && rand() < 0.28
  if (door) {
    grad.addColorStop(0, '#5f3b26')
    grad.addColorStop(0.55, '#7c4c2f')
    grad.addColorStop(1, '#3d2416')
  } else if (warmLit) {
    grad.addColorStop(0, '#6e3f28')
    grad.addColorStop(0.42, '#f0a64c')
    grad.addColorStop(1, '#ffea9f')
  } else {
    grad.addColorStop(0, '#1e3548')
    grad.addColorStop(0.55, '#356078')
    grad.addColorStop(1, '#1a2e3f')
  }
  ctx.fillStyle = grad
  ctx.fillRect(left - 2, y - 2, w + 4, h + 4)

  // Deep jamb shadow, muntins and bright sea-sky sheen.
  ctx.fillStyle = 'rgba(18,14,18,0.35)'
  ctx.fillRect(left, y, 4, h)
  ctx.fillRect(left, y, w, 4)
  if (door) {
    ctx.fillStyle = 'rgba(28,16,10,0.45)'
    for (let px = left + 8; px < left + w - 4; px += 9) ctx.fillRect(px, y, 1.8, h)
    ctx.fillStyle = '#382015'
    ctx.fillRect(left + 4, y + h * 0.42, w - 8, 3)
    ctx.fillRect(left + 4, y + h * 0.72, w - 8, 3)
    ctx.fillStyle = '#e6b756'
    ctx.beginPath()
    ctx.arc(left + w * 0.74, y + h * 0.56, 3.2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = '#eee3c9'
    ctx.fillRect(cx - 1.2, y, 2.4, h)
    ctx.fillRect(left, y + h * 0.48, w, 2.2)
    ctx.fillStyle = 'rgba(232,255,255,0.22)'
    ctx.fillRect(left + 5, y + 6, 3.2, h * 0.68)
  }
  ctx.restore()

  // Louvered shutters flanking rectangular windows.
  if (!door && !arched) {
    for (const side of [-1, 1]) {
      const sx = side < 0 ? left - 15 : left + w + 3
      ctx.fillStyle = 'rgba(42,26,22,0.28)'
      ctx.fillRect(sx + 2, y + 2, 12, h)
      shutterLouvers(ctx, sx, y, 12, h, shutterColor, 9)
    }
  }

  // Projecting limestone sill and occasional terracotta flower box.
  ctx.fillStyle = 'rgba(48,28,24,0.26)'
  ctx.fillRect(left - 6, y + h + 3, w + 14, 4)
  ctx.fillStyle = trim
  ctx.fillRect(left - 6, y + h, w + 12, 4)
  if (!door && rand() < 0.42) {
    ctx.fillStyle = '#a64d36'
    ctx.fillRect(left - 2, y + h - 5, w + 4, 7)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#ea4b7e' : i % 5 === 0 ? '#ff6a46' : '#3a7e4a'
      ctx.beginPath()
      ctx.arc(left + rand(0, w), y + h - 5 - rand(0, 7), rand(2.2, 4.2), 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function paintFacadeTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  index: number,
  rand: AtlasRng,
) {
  const base = stuccoWalls[index % stuccoWalls.length]
  const shutter = shutterColors[index % shutterColors.length]
  const awning = awningColors[index % awningColors.length]
  stuccoWash(ctx, x, y, size, size, base, rand, 65)

  // Warm limestone quoins framing both vertical corners.
  for (let row = 0; row < 28; row++) {
    const qh = size / 28
    const qw = 10 + (row % 2) * 8
    ctx.fillStyle = row % 2 ? 'rgba(255,248,230,0.78)' : 'rgba(232,218,190,0.72)'
    ctx.fillRect(x, y + row * qh + 1, qw, qh - 2)
    ctx.fillRect(x + size - qw, y + row * qh + 1, qw, qh - 2)
  }

  // 2-story cottage layout (tiles 7-9) avoids squashed 4-story windows on low buildings.
  const isCottage = index >= 7
  const beltYs = isCottage ? [12, 192, 356] : [10, 96, 186, 274, 356]
  for (const by of beltYs) {
    ctx.fillStyle = 'rgba(64,38,32,0.22)'
    ctx.fillRect(x, y + by + 3, size, 6)
    ctx.fillStyle = '#fbf2de'
    ctx.fillRect(x, y + by, size, 4)
  }

  // Upper window stories with varied arched and shuttered openings.
  const cols = isCottage ? 2 : index % 3 === 0 ? 3 : 4
  const padX = isCottage ? 42 : 28
  const span = size - padX * 2
  const rows = isCottage ? 1 : 3
  for (let row = 0; row < rows; row++) {
    const wy = isCottage ? y + 52 : y + 26 + row * 88
    const wh = isCottage ? 96 : 52
    const ww = isCottage ? 56 : ((index + row) % 3 === 0 ? 34 : 30)
    const arched = (index + row) % 3 === 0
    for (let c = 0; c < cols; c++) {
      const wx = x + padX + (c + 0.5) * (span / cols)
      paintOpening(ctx, wx, wy, ww, wh, shutter, arched, false, rand)
    }
  }

  // Optional striped cafe awning across the ground floor.
  if (index % 2 === 1) {
    const ay = isCottage ? y + 198 : y + 280
    const stripes = 14
    const sw = size / stripes
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? awning : '#fff7e6'
      ctx.fillRect(x + i * sw, ay, sw, 20)
      ctx.fillStyle = 'rgba(38,24,20,0.18)'
      ctx.fillRect(x + i * sw, ay + 16, sw, 4)
      ctx.beginPath()
      ctx.arc(x + (i + 0.5) * sw, ay + 20, sw * 0.5, 0, Math.PI)
      ctx.fillStyle = i % 2 === 0 ? awning : '#fff7e6'
      ctx.fill()
    }
  }

  // Ground-floor arched stone doorways.
  const doors = isCottage ? 2 : index % 2 === 0 ? 3 : 2
  for (let d = 0; d < doors; d++) {
    const dx = x + 48 + (d + 0.5) * ((size - 96) / doors)
    paintOpening(ctx, dx, isCottage ? y + 234 : y + 292, isCottage ? 64 : 46, isCottage ? 124 : 66, shutter, true, true, rand)
  }

  // Clipped weathered limestone plinth band at waterline/street level.
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y + 358, size, size - 358)
  ctx.clip()
  stoneCourses(ctx, x, y + 358, size, 26, 2, 7, '#d4c3a4', '#8f7d65', rand)
  ctx.restore()

  // Soft eaves shadow along the top edge and subtle grounding wash below.
  const shade = ctx.createLinearGradient(x, y, x, y + size)
  shade.addColorStop(0, 'rgba(62,36,28,0.34)')
  shade.addColorStop(0.08, 'rgba(62,36,28,0.0)')
  shade.addColorStop(0.75, 'rgba(42,32,38,0.0)')
  shade.addColorStop(1, 'rgba(38,34,42,0.28)')
  ctx.fillStyle = shade
  ctx.fillRect(x, y, size, size)
}

function paintThatchTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rand: AtlasRng,
) {
  ctx.fillStyle = '#c59958'
  ctx.fillRect(x, y, size, size)
  const tiers = 14
  const th = size / tiers
  for (let r = 0; r < tiers; r++) {
    const ty = y + r * th
    ctx.fillStyle = 'rgba(72,44,18,0.28)'
    ctx.fillRect(x, ty + th * 0.72, size, th * 0.28)
    for (let sx = 0; sx < size; sx += 5) {
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(255,232,170,0.34)' : 'rgba(92,62,24,0.30)'
      ctx.lineWidth = rand(1.4, 2.8)
      ctx.beginPath()
      ctx.moveTo(x + sx, ty)
      ctx.lineTo(x + sx + rand(-2.5, 2.5), ty + th)
      ctx.stroke()
    }
  }
}

function paintCoastalAtlas() {
  return createCanvasAtlas(28419, (ctx, x, y, size, index, rand) => {
    if (index < 10) {
      paintFacadeTile(ctx, x, y, size, index, rand)
    } else if (index === 10) {
      // Weathered sun-bleached coastal timber planks for pergolas and piers.
      woodPlanks(ctx, x, y, size, size, 10, '#a67b56', '#5e3d28', rand)
      ctx.fillStyle = 'rgba(255,244,220,0.08)'
      ctx.fillRect(x, y, size, size)
    } else if (index === 11) {
      // Warm Mediterranean dressed limestone retaining wall (clipped cleanly).
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      stoneCourses(ctx, x, y, size, size, 10, 5, '#d7c5a6', '#8d7a62', rand)
      const grad = ctx.createLinearGradient(x, y, x, y + size)
      grad.addColorStop(0, 'rgba(255,246,225,0.14)')
      grad.addColorStop(0.7, 'rgba(54,48,40,0.0)')
      grad.addColorStop(1, 'rgba(42,58,48,0.28)')
      ctx.fillStyle = grad
      ctx.fillRect(x, y, size, size)
      ctx.restore()
    } else if (index < 15) {
      // Three warm terracotta pantile roof variants (clipped cleanly).
      const [base, shadow] = tilePalettes[index - 12]
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      roofTiles(ctx, x, y, size, size, 14, 12, base, shadow, rand)
      ctx.restore()
    } else {
      // Woven coastal palm thatch roof.
      paintThatchTile(ctx, x, y, size, rand)
    }
  }, { grid: 4, size: 1536, anisotropy: 4 })
}

// Bespoke textured Mediterranean-tropical facade, limestone wall, pergola and roof builder.
// Safe in headless Node tests (creates CanvasTexture only when document exists).
export class CoastalAtlas {
  readonly material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintCoastalAtlas(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  private face(tile: number, a: P, b: P, c: P, d: P, shade = 1, hip = false) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const pad = 0.012
    const span = 1 - pad * 2
    const vertex = (p: P, u: number, v: number, light: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push((col + pad + span * u) / 4, 1 - (row + pad + span * v) / 4)
      this.rgb.push(light, light, light)
    }
    const low = tile >= 12 ? shade * 0.94 : shade * 0.88
    const high = tile >= 12 ? shade * 1.12 : shade * 1.06
    vertex(a, 0, 1, low)
    vertex(b, 1, 1, low)
    vertex(c, hip ? 0.5 : 1, 0, high)
    if (hip) return
    vertex(c, 1, 0, high)
    vertex(d, 0, 0, high)
    vertex(a, 0, 1, low)
  }

  // Textured retaining wall, parapet, pier deck or seawall bastion block.
  block(at: At, w: number, h: number, d: number, tile = 11, shade = 1) {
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

  // Multi-story stucco coastal villa with pitched or hipped terracotta/thatch roof.
  // Automatically selects 2-story cottage tiles (7-9) when h < 7.5 so windows stay crisp.
  villa(at: At, w: number, d: number, h: number, style: number, rise: number, roofStyle?: number) {
    const hx = w * 0.5
    const hz = d * 0.5
    const cottage = h < 7.5
    const wallA = cottage ? 7 + (style % 3) : style % 7
    const wallB = cottage ? 7 + ((style + 1) % 3) : (style + 3) % 7
    const roofTile = roofStyle !== undefined ? 12 + (roofStyle % 4) : 12 + (style % 3)
    const hip = style % 2 === 0
    const eave = 0.65
    const rx = hx + eave
    const rz = hz + eave
    const ridgeX = hip ? Math.max(0.2, hx * 0.36) : rx

    // Front, back, left, right stucco elevations.
    this.face(wallA, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz), 1.04)
    this.face(wallA, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz), 0.92)
    this.face(wallB, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz), 0.96)
    this.face(wallB, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz), 0.88)

    // Pitched or hipped roof slopes.
    const r0 = at(-rx, h, rz), r1 = at(rx, h, rz)
    const r2 = at(rx, h, -rz), r3 = at(-rx, h, -rz)
    const pL = at(-ridgeX, h + rise, 0), pR = at(ridgeX, h + rise, 0)
    this.face(roofTile, r0, r1, pR, pL, 1.04)
    this.face(roofTile, r2, r3, pL, pR, 0.92)
    this.face(roofTile, r1, r2, pR, pR, 0.98, true)
    this.face(roofTile, r3, r0, pL, pL, 0.86, true)

    // Gable end triangles if not hipped.
    if (!hip) {
      this.face(wallB, at(hx, h, hz), at(hx, h, -hz), at(hx, h + rise, 0), at(hx, h + rise, 0), 0.94, true)
      this.face(wallB, at(-hx, h, -hz), at(-hx, h, hz), at(-hx, h + rise, 0), at(-hx, h + rise, 0), 0.88, true)
    }
  }

  flush(b: Landscape, name = 'Coastal villas') {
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
