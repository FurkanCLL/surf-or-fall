import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
} from 'three'
import { createCanvasAtlas, roofTiles, stoneCourses, stuccoWash, woodPlanks, type AtlasRng } from './atlas'
import { add, type Landscape, type P } from './kit'

type At = (x: number, y: number, z: number) => P

const coastalWash = ['#f2ece1', '#e8dfd2', '#eae6df', '#dfd6c8']
const coastalDoors = ['#a9392a', '#244b68', '#22726c', '#c28a2e']
const skyStone = ['#f7ecd6', '#f2e0c4', '#eedec8', '#fff4e0']

function cottageWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  trim: string,
) {
  ctx.fillStyle = trim
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6)
  const g = ctx.createLinearGradient(x, y, x, y + h)
  if (lit) {
    g.addColorStop(0, '#fff0b3')
    g.addColorStop(0.55, '#ffbe62')
    g.addColorStop(1, '#d97e38')
  } else {
    g.addColorStop(0, '#2c4152')
    g.addColorStop(1, '#182633')
  }
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = trim
  ctx.fillRect(x + w * 0.5 - 1.5, y, 3, h)
  ctx.fillRect(x, y + h * 0.5 - 1, w, 2)
}

function skyLancet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
) {
  const r = w * 0.5
  const trace = (pad: number) => {
    ctx.beginPath()
    ctx.moveTo(cx - r - pad, y + h + pad)
    ctx.lineTo(cx - r - pad, y + r * 1.15)
    ctx.quadraticCurveTo(cx - r * 0.65, y + r * 0.1, cx, y - pad)
    ctx.quadraticCurveTo(cx + r * 0.65, y + r * 0.1, cx + r + pad, y + r * 1.15)
    ctx.lineTo(cx + r + pad, y + h + pad)
    ctx.closePath()
  }
  ctx.fillStyle = '#e0b254'
  trace(3.5)
  ctx.fill()
  ctx.save()
  trace(0)
  ctx.clip()
  const g = ctx.createLinearGradient(cx, y, cx, y + h)
  if (lit) {
    g.addColorStop(0, '#d8ffff')
    g.addColorStop(0.5, '#6cf0eb')
    g.addColorStop(1, '#319bc4')
  } else {
    g.addColorStop(0, '#1e355a')
    g.addColorStop(1, '#0f203d')
  }
  ctx.fillStyle = g
  ctx.fillRect(cx - r, y, w, h)
  ctx.fillStyle = '#253959'
  ctx.fillRect(cx - 1.5, y, 3, h)
  ctx.fillRect(cx - r, y + h * 0.55, w, 2)
  ctx.restore()
}

function paintHighlandAtlas() {
  return createCanvasAtlas(9187, (ctx, x, y, s, idx, rand: AtlasRng) => {
    if (idx < 4) {
      // Tiles 0-3: whitewashed North Atlantic stone coastal cottages.
      stuccoWash(ctx, x, y, s, s, coastalWash[idx], rand, 44)
      stoneCourses(ctx, x, y + s * 0.78, s, s * 0.22, 3, 6, '#6e6a68', '#3c3a3a', rand)
      const door = coastalDoors[idx]
      // Upper eaves shadow.
      const sh = ctx.createLinearGradient(x, y, x, y + s * 0.16)
      sh.addColorStop(0, 'rgba(26,32,42,0.34)')
      sh.addColorStop(1, 'rgba(26,32,42,0)')
      ctx.fillStyle = sh
      ctx.fillRect(x, y, s, s * 0.16)
      // Upper story windows.
      for (const cx of [0.16, 0.43, 0.70]) {
        cottageWindow(ctx, x + s * cx, y + s * 0.20, s * 0.14, s * 0.18, rand() > 0.25, '#3b424c')
      }
      // Ground door + flanking windows.
      cottageWindow(ctx, x + s * 0.16, y + s * 0.52, s * 0.15, s * 0.20, rand() > 0.2, '#3b424c')
      ctx.fillStyle = door
      ctx.fillRect(x + s * 0.43, y + s * 0.52, s * 0.16, s * 0.34)
      ctx.fillStyle = 'rgba(255,244,218,0.22)'
      ctx.fillRect(x + s * 0.44, y + s * 0.54, s * 0.03, s * 0.30)
      cottageWindow(ctx, x + s * 0.69, y + s * 0.52, s * 0.15, s * 0.20, rand() > 0.2, '#3b424c')
    } else if (idx < 6) {
      // Tiles 4-5: dry-stone pasture walls & weathered basalt fort masonry.
      const base = idx === 4 ? '#78736c' : '#5e5c5f'
      const mortar = idx === 4 ? '#42403c' : '#323238'
      stoneCourses(ctx, x, y, s, s, idx === 4 ? 7 : 9, idx === 4 ? 5 : 4, base, mortar, rand)
      const moss = ctx.createLinearGradient(x, y + s * 0.68, x, y + s)
      moss.addColorStop(0, 'rgba(72,98,52,0)')
      moss.addColorStop(1, 'rgba(64,92,48,0.42)')
      ctx.fillStyle = moss
      ctx.fillRect(x, y + s * 0.68, s, s * 0.32)
    } else if (idx < 8) {
      // Tiles 6-7: dark Atlantic slate and moss-dusted charcoal roofs.
      roofTiles(
        ctx, x, y, s, s, 12, 10,
        idx === 6 ? '#394959' : '#4a5256',
        idx === 6 ? '#1d2834' : '#262d30',
        rand,
      )
    } else if (idx < 12) {
      // Tiles 8-11: warm sunlit Sky-Castle limestone facades with gilded lancet windows.
      stuccoWash(ctx, x, y, s, s, skyStone[idx - 8], rand, 32)
      stoneCourses(ctx, x, y + s * 0.84, s, s * 0.16, 2, 6, '#d9c5a8', '#9e8870', rand)
      ctx.fillStyle = '#dfb252'
      ctx.fillRect(x, y + s * 0.04, s, s * 0.024)
      ctx.fillRect(x, y + s * 0.45, s, s * 0.020)
      ctx.fillRect(x, y + s * 0.82, s, s * 0.024)
      for (const cx of [0.22, 0.50, 0.78]) {
        skyLancet(ctx, x + s * cx, y + s * 0.12, s * 0.15, s * 0.27, rand() > 0.22)
        skyLancet(ctx, x + s * cx, y + s * 0.52, s * 0.15, s * 0.25, rand() > 0.28)
      }
    } else if (idx < 14) {
      // Tiles 12-13: royal lapis-blue and sea-teal scalloped castle shingle roofs.
      roofTiles(
        ctx, x, y, s, s, 12, 10,
        idx === 12 ? '#295da8' : '#0f7b8e',
        idx === 12 ? '#163464' : '#074452',
        rand,
      )
    } else {
      // Tiles 14-15: weathered harbor timber & warm pergola wood.
      woodPlanks(
        ctx, x, y, s, s, 10,
        idx === 14 ? '#634d3f' : '#856242',
        '#2c201a',
        rand,
      )
    }
  })
}

// Reusable painted highland stone, coastal cottage, and sky-castle masonry batcher.
// Node-headless safe (creates CanvasTexture lazily only in a browser).
export class HighlandAtlas {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintHighlandAtlas(),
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
      const light = ((tile === 6 || tile === 7 || tile === 12 || tile === 13) ? 1.12 : v ? 0.89 : 1.07) * brightness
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

  stoneWall(p: P, len: number, thick: number, h: number, yaw = 0, tileIdx = 4) {
    const at = this.localAt(p, yaw)
    const hx = len * 0.5, hz = thick * 0.5
    this.face(tileIdx, at(-hx, 0, hz), at(hx, 0, hz), at(hx, h, hz), at(-hx, h, hz))
    this.face(tileIdx, at(hx, 0, -hz), at(-hx, 0, -hz), at(-hx, h, -hz), at(hx, h, -hz))
    this.face(tileIdx, at(hx, 0, hz), at(hx, 0, -hz), at(hx, h, -hz), at(hx, h, hz))
    this.face(tileIdx, at(-hx, 0, -hz), at(-hx, 0, hz), at(-hx, h, hz), at(-hx, h, -hz))
    this.face(tileIdx, at(-hx, h, hz), at(hx, h, hz), at(hx, h, -hz), at(-hx, h, -hz), false, 1.08)
  }

  fortTower(b: Landscape, p: P, w: number, d: number, h: number, yaw = 0, tileIdx = 5) {
    this.stoneWall(p, w, d, h, yaw, tileIdx)
    const at = this.localAt(p, yaw)
    b.bevelBox(at(0, h, 0), w + 0.9, 1.1, d + 0.9, 0x8f887d, 0.2)
  }

  coastalCottage(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style = 0,
    roofIdx = 6,
    rise = 3.2,
  ) {
    const at = this.localAt(p, yaw)
    this.stoneWall(p, w + 0.8, d + 0.8, 1.2, yaw, 4)
    const hx = w * 0.5, hz = d * 0.5
    const y0 = 1.2, y1 = 1.2 + h
    const wt = style % 4
    this.face(wt, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wt, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face((wt + 1) % 4, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face((wt + 1) % 4, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))

    const ex = hx + 0.85, ez = hz + 0.85
    const r0 = at(-ex * 0.92, y1 + rise, 0)
    const r1 = at(ex * 0.92, y1 + rise, 0)
    this.face(roofIdx, at(-ex, y1 - 0.1, ez), at(ex, y1 - 0.1, ez), r1, r0)
    this.face(roofIdx, at(ex, y1 - 0.1, -ez), at(-ex, y1 - 0.1, -ez), r0, r1)
    this.face(wt, at(ex, y1 - 0.1, ez), at(ex, y1 - 0.1, -ez), r1, r1, true)
    this.face(wt, at(-ex, y1 - 0.1, -ez), at(-ex, y1 - 0.1, ez), r0, r0, true)

    // Stone chimney and glowing warm doorway lantern.
    b.bevelBox(at(-hx * 0.58, y1 + rise * 0.35, 0), 1.4, rise * 0.85 + 1.5, 1.4, 0x6e6a68, 0.16)
    b.glow.dome(at(0, y0 + 2.0, hz + 0.45), 0.38, 0.62, 0xffca72, 2, 6)
  }

  skyCottage(
    b: Landscape,
    p: P,
    w: number,
    d: number,
    h: number,
    yaw: number,
    style = 0,
    roofIdx = 12,
    rise = 3.8,
  ) {
    const at = this.localAt(p, yaw)
    this.stoneWall(p, w + 1.0, d + 1.0, 1.2, yaw, 8 + (style % 4))
    const hx = w * 0.5, hz = d * 0.5
    const y0 = 1.2, y1 = 1.2 + h
    const wt = 8 + (style % 4)
    this.face(wt, at(-hx, y0, hz), at(hx, y0, hz), at(hx, y1, hz), at(-hx, y1, hz))
    this.face(wt, at(hx, y0, -hz), at(-hx, y0, -hz), at(-hx, y1, -hz), at(hx, y1, -hz))
    this.face(wt, at(hx, y0, hz), at(hx, y0, -hz), at(hx, y1, -hz), at(hx, y1, hz))
    this.face(wt, at(-hx, y0, -hz), at(-hx, y0, hz), at(-hx, y1, hz), at(-hx, y1, -hz))

    const ex = hx + 1.0, ez = hz + 1.0
    const ridgeX = Math.max(0.6, w * 0.28)
    const r0 = at(-ridgeX, y1 + rise, 0)
    const r1 = at(ridgeX, y1 + rise, 0)
    this.face(roofIdx, at(-ex, y1 - 0.1, ez), at(ex, y1 - 0.1, ez), r1, r0)
    this.face(roofIdx, at(ex, y1 - 0.1, -ez), at(-ex, y1 - 0.1, -ez), r0, r1)
    this.face(roofIdx, at(ex, y1 - 0.1, ez), at(ex, y1 - 0.1, -ez), r1, r1, true)
    this.face(roofIdx, at(-ex, y1 - 0.1, -ez), at(-ex, y1 - 0.1, ez), r0, r0, true)

    b.pole(r0, r1, 0.28, 0xffba39)
    b.glow.dome(at(0, y0 + 2.2, hz + 0.55), 0.36, 0.62, 0xffe49e, 2, 6)
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Highland architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
