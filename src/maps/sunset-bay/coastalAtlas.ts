import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import {
  createCanvasAtlas, roofTiles, shutterLouvers, stoneCourses, stuccoWash, woodPlanks,
  type AtlasRng,
} from '../../world/env/atlas'
import { add, type Landscape, type P } from '../../world/env/kit'

export type At = (x: number, y: number, z: number) => P

// Sunlit Amalfi and Santorini lime-wash, travertine cream, ochre and terracotta plasters.
const stuccoWalls = [
  '#fbf8f0', // crisp Santorini lime whitewash
  '#f5e8ce', // warm travertine cream
  '#f4c78e', // Amalfi lemon-apricot
  '#ebb968', // sunlit golden ochre
  '#f7f3e8', // bright chalk white
  '#e79876', // Mediterranean coral-terracotta
  '#d9e9f0', // pale Aegean chalk-blue
  '#faf6eb', // whitewashed cottage lime
  '#f2e0be', // warm sandstone cottage
  '#f0c387', // honey-ochre cottage
]

const shutterColors = ['#1d66b0', '#187d88', '#2579c4', '#4e7e56', '#21508a']
const awningColors = ['#d84936', '#177e94', '#e89d2c', '#2065ab', '#c95668']
const tilePalettes: Array<[string, string]> = [
  ['#db6c3e', '#7c2e1c'],
  ['#be4f31', '#682117'],
  ['#e38f54', '#8e4220'],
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
  const trim = '#fcf7ea'

  // Recessed shadow and dressed limestone surround.
  if (arched) {
    archPath(ctx, cx + 3, y + 3, w + 9, h + 5)
    ctx.fillStyle = 'rgba(44,30,28,0.34)'
    ctx.fill()
    archPath(ctx, cx, y, w + 8, h + 3)
    ctx.fillStyle = trim
    ctx.fill()
    archPath(ctx, cx, y + 3, w, h - 3)
  } else {
    ctx.fillStyle = 'rgba(44,30,28,0.30)'
    ctx.fillRect(left - 5, y + 3, w + 12, h + 5)
    ctx.fillStyle = trim
    ctx.fillRect(left - 4, y, w + 8, h + 2)
    ctx.beginPath()
    ctx.rect(left, y + 2, w, h - 2)
  }

  ctx.save()
  ctx.clip()
  const grad = ctx.createLinearGradient(cx, y, cx + w * 0.25, y + h)
  const warmLit = !door && rand() < 0.26
  if (door) {
    grad.addColorStop(0, '#5a3824')
    grad.addColorStop(0.55, '#7c4e30')
    grad.addColorStop(1, '#3b2214')
  } else if (warmLit) {
    grad.addColorStop(0, '#724228')
    grad.addColorStop(0.45, '#f0aa4d')
    grad.addColorStop(1, '#ffeca4')
  } else {
    grad.addColorStop(0, '#19324a')
    grad.addColorStop(0.55, '#2e5d7c')
    grad.addColorStop(1, '#152a3f')
  }
  ctx.fillStyle = grad
  ctx.fillRect(left - 2, y - 2, w + 4, h + 4)

  // Deep jamb shadow, muntins and bright sea-sky reflection.
  ctx.fillStyle = 'rgba(14,16,24,0.36)'
  ctx.fillRect(left, y, 4, h)
  ctx.fillRect(left, y, w, 4)
  if (door) {
    ctx.fillStyle = 'rgba(28,16,10,0.44)'
    for (let px = left + 8; px < left + w - 4; px += 9) ctx.fillRect(px, y, 1.8, h)
    ctx.fillStyle = '#382015'
    ctx.fillRect(left + 4, y + h * 0.42, w - 8, 3)
    ctx.fillRect(left + 4, y + h * 0.72, w - 8, 3)
    ctx.fillStyle = '#e8ba58'
    ctx.beginPath()
    ctx.arc(left + w * 0.74, y + h * 0.56, 3.2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = '#f2ead4'
    ctx.fillRect(cx - 1.2, y, 2.4, h)
    ctx.fillRect(left, y + h * 0.48, w, 2.2)
    ctx.fillStyle = 'rgba(232,255,255,0.24)'
    ctx.fillRect(left + 5, y + 6, 3.2, h * 0.68)
  }
  ctx.restore()

  // Louvered cobalt/teal shutters flanking rectangular windows.
  if (!door && !arched) {
    for (const side of [-1, 1]) {
      const sx = side < 0 ? left - 15 : left + w + 3
      ctx.fillStyle = 'rgba(38,26,24,0.28)'
      ctx.fillRect(sx + 2, y + 2, 12, h)
      shutterLouvers(ctx, sx, y, 12, h, shutterColor, 9)
    }
  }

  // Projecting limestone sill and occasional bougainvillea flower box.
  ctx.fillStyle = 'rgba(46,28,24,0.26)'
  ctx.fillRect(left - 6, y + h + 3, w + 14, 4)
  ctx.fillStyle = trim
  ctx.fillRect(left - 6, y + h, w + 12, 4)
  if (!door && rand() < 0.44) {
    ctx.fillStyle = '#a84e36'
    ctx.fillRect(left - 2, y + h - 5, w + 4, 7)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#e8437a' : i % 5 === 0 ? '#ff6a46' : '#3a7f4a'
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
    ctx.fillStyle = row % 2 ? 'rgba(255,250,236,0.78)' : 'rgba(232,220,196,0.72)'
    ctx.fillRect(x, y + row * qh + 1, qw, qh - 2)
    ctx.fillRect(x + size - qw, y + row * qh + 1, qw, qh - 2)
  }

  // 2-story cottage layout (tiles 7-9) avoids squashed 4-story windows on low buildings.
  const isCottage = index >= 7
  const beltYs = isCottage ? [12, 192, 356] : [10, 96, 186, 274, 356]
  for (const by of beltYs) {
    ctx.fillStyle = 'rgba(58,38,34,0.20)'
    ctx.fillRect(x, y + by + 3, size, 6)
    ctx.fillStyle = '#fcf6e8'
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
      ctx.fillStyle = i % 2 === 0 ? awning : '#fff9ec'
      ctx.fillRect(x + i * sw, ay, sw, 20)
      ctx.fillStyle = 'rgba(38,24,20,0.18)'
      ctx.fillRect(x + i * sw, ay + 16, sw, 4)
      ctx.beginPath()
      ctx.arc(x + (i + 0.5) * sw, ay + 20, sw * 0.5, 0, Math.PI)
      ctx.fillStyle = i % 2 === 0 ? awning : '#fff9ec'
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
  stoneCourses(ctx, x, y + 358, size, 26, 2, 7, '#dfd1b6', '#94836c', rand)
  ctx.restore()

  // Soft eaves shadow along the top edge and subtle grounding wash below.
  const shade = ctx.createLinearGradient(x, y, x, y + size)
  shade.addColorStop(0, 'rgba(58,36,28,0.32)')
  shade.addColorStop(0.08, 'rgba(58,36,28,0.0)')
  shade.addColorStop(0.75, 'rgba(40,34,42,0.0)')
  shade.addColorStop(1, 'rgba(36,34,44,0.26)')
  ctx.fillStyle = shade
  ctx.fillRect(x, y, size, size)
}

// Dressed Mediterranean limestone waterfront arcade with three vaulted stone arches.
function paintStoneArcadeTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rand: AtlasRng,
) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, size, size)
  ctx.clip()
  stoneCourses(ctx, x, y, size, size, 10, 6, '#e6dac2', '#9b8b74', rand)

  // Upper stone cornice band.
  ctx.fillStyle = 'rgba(56,42,32,0.28)'
  ctx.fillRect(x, y + 46, size, 10)
  ctx.fillStyle = '#f8f0dc'
  ctx.fillRect(x, y + 38, size, 10)

  // Three deep shaded semicircular arches along the ground colonnade.
  const count = 3
  const cellW = size / count
  for (let i = 0; i < count; i++) {
    const cx = x + (i + 0.5) * cellW
    const aw = cellW * 0.68
    const ah = size * 0.70
    const ay = y + size - ah

    // Dressed stone voussoir surround.
    archPath(ctx, cx, ay - 10, aw + 20, ah + 10)
    ctx.fillStyle = '#f3e8d2'
    ctx.fill()
    ctx.strokeStyle = 'rgba(90,74,58,0.45)'
    ctx.lineWidth = 2.5
    ctx.stroke()

    // Deep recessed shadowed vault interior with subtle warm shop glow.
    archPath(ctx, cx, ay, aw, ah)
    const grad = ctx.createLinearGradient(cx, ay, cx, ay + ah)
    grad.addColorStop(0, '#1e2836')
    grad.addColorStop(0.45, '#2b3847')
    grad.addColorStop(0.85, i === 1 ? '#5c4430' : '#26323e')
    grad.addColorStop(1, '#1a232d')
    ctx.fillStyle = grad
    ctx.fill()

    // Keystone block at arch apex.
    ctx.fillStyle = '#faf2df'
    ctx.fillRect(cx - 7, ay - 14, 14, 18)
  }

  // Soft waterline grounding shadow along the base.
  const foot = ctx.createLinearGradient(x, y + size * 0.72, x, y + size)
  foot.addColorStop(0, 'rgba(30,44,52,0)')
  foot.addColorStop(1, 'rgba(26,44,50,0.34)')
  ctx.fillStyle = foot
  ctx.fillRect(x, y + size * 0.72, size, size * 0.28)
  ctx.restore()
}

function paintCoastalAtlas() {
  return createCanvasAtlas(28427, (ctx, x, y, size, index, rand) => {
    if (index < 10) {
      paintFacadeTile(ctx, x, y, size, index, rand)
    } else if (index === 10) {
      // Weathered sun-bleached coastal timber planks for pergolas and piers.
      woodPlanks(ctx, x, y, size, size, 10, '#ae835c', '#63412b', rand)
      ctx.fillStyle = 'rgba(255,244,220,0.08)'
      ctx.fillRect(x, y, size, size)
    } else if (index === 11) {
      // Warm Mediterranean dressed travertine limestone masonry courses.
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, size, size)
      ctx.clip()
      stoneCourses(ctx, x, y, size, size, 10, 5, '#e6dac2', '#97856e', rand)
      const grad = ctx.createLinearGradient(x, y, x, y + size)
      grad.addColorStop(0, 'rgba(255,248,232,0.16)')
      grad.addColorStop(0.7, 'rgba(54,48,40,0.0)')
      grad.addColorStop(1, 'rgba(40,56,48,0.28)')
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
      // Arched Mediterranean limestone waterfront arcade / loggia.
      paintStoneArcadeTile(ctx, x, y, size, rand)
    }
  }, { grid: 4, size: 1536, anisotropy: 4 })
}

// Bespoke textured Amalfi / Santorini facade, limestone masonry, arcade and roof builder.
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
    const low = tile >= 12 && tile < 15 ? shade * 0.94 : shade * 0.88
    const high = tile >= 12 && tile < 15 ? shade * 1.12 : shade * 1.06
    vertex(a, 0, 1, low)
    vertex(b, 1, 1, low)
    vertex(c, hip ? 0.5 : 1, 0, high)
    if (hip) return
    vertex(c, 1, 0, high)
    vertex(d, 0, 0, high)
    vertex(a, 0, 1, low)
  }

  // Textured retaining wall, arcade, parapet, pier deck or seawall bastion block.
  block(at: At, w: number, h: number, d: number, tile = 11, shade = 1) {
    const hx = w * 0.5
    const hz = d * 0.5
    const a = at(-hx, 0, -hz), b = at(hx, 0, -hz)
    const c = at(hx, 0, hz), e = at(-hx, 0, hz)
    const f = add(a, 0, h, 0), g = add(b, 0, h, 0)
    const j = add(c, 0, h, 0), k = add(e, 0, h, 0)
    const sideTile = tile === 15 ? 11 : tile
    this.face(tile, a, b, g, f, shade * 0.92)
    this.face(sideTile, b, c, j, g, shade * 0.96)
    this.face(tile, c, e, k, j, shade)
    this.face(sideTile, e, a, f, k, shade * 0.88)
    this.face(sideTile, f, g, j, k, shade * 1.04)
  }

  // Multi-story stucco coastal villa with pitched or hipped terracotta roof.
  // Automatically selects 2-story cottage tiles (7-9) when h < 7.5 so windows stay crisp.
  villa(at: At, w: number, d: number, h: number, style: number, rise: number, roofStyle?: number) {
    const hx = w * 0.5
    const hz = d * 0.5
    const cottage = h < 7.5
    const wallA = cottage ? 7 + (style % 3) : style % 7
    const wallB = cottage ? 7 + ((style + 1) % 3) : (style + 3) % 7
    const roofTile = 12 + ((roofStyle ?? style) % 3)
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

    // Pitched or hipped terracotta pantile roof slopes.
    const r0 = at(-rx, h, rz), r1 = at(rx, h, rz)
    const r2 = at(rx, h, -rz), r3 = at(-rx, h, -rz)
    const pL = at(-ridgeX, h + rise, 0), pR = at(ridgeX, h + rise, 0)
    this.face(roofTile, r0, r1, pR, pL, 1.04)
    this.face(roofTile, r2, r3, pL, pR, 0.92)
    this.face(roofTile, r1, r2, pR, pR, 0.98, true)
    this.face(roofTile, r3, r0, pL, pL, 0.86, true)

    if (!hip) {
      this.face(wallB, at(hx, h, hz), at(hx, h, -hz), at(hx, h + rise, 0), at(hx, h + rise, 0), 0.94, true)
      this.face(wallB, at(-hx, h, -hz), at(-hx, h, hz), at(-hx, h + rise, 0), at(-hx, h + rise, 0), 0.88, true)
    }
  }

  // Santorini-style whitewashed terraced house with flat parapet terrace roof (pairs with cobalt dome).
  flatVilla(at: At, w: number, d: number, h: number, style: number) {
    const hx = w * 0.5
    const hz = d * 0.5
    const wallA = style % 2 === 0 ? 0 : 7
    const wallB = style % 2 === 0 ? 4 : 8
    this.face(wallA, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz), 1.05)
    this.face(wallA, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz), 0.92)
    this.face(wallB, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz), 0.97)
    this.face(wallB, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz), 0.89)
    this.face(11, at(-hx, h, -hz), at(hx, h, -hz), at(hx, h, hz), at(-hx, h, hz), 1.04)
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
