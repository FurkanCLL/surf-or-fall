import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { add, type Landscape, type P } from '../../world/env/kit'

export type At = (x: number, y: number, z: number) => P

const size = 384

// Eight warm countryside facade grounds: cream limestone, sunlit stucco,
// aged half-timber plaster, warm fieldstone, ochre mill plaster, abbey ashlar,
// pale limewash and weathered country brick.
const walls = [
  '#f0e2c6', '#e6c59c', '#f4ebd4', '#d8c5a3',
  '#e7b97e', '#ede3cc', '#e8d7bc', '#c97b58',
]
const shutters = ['#2c5e42', '#34586a', '#8c3e2b', '#4d6738']

// Paint 16 detailed architectural and landscape tiles onto a 1536x1536 atlas:
// 0-7: rustic facades with deep reveals, mullions, shutters, quoins and vines
// 8-11: terracotta pantiles, cedar shingles, woven golden thatch, aged barn wood
// 12-15: combed golden wheat, sunflower rows, olive stone terrace, cobblestone yard
function paintAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 4
  const c = canvas.getContext('2d')!
  let seed = 41893
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)

  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }

  function archPath(cx: number, y: number, w: number, h: number) {
    const r = w * 0.5
    c.beginPath()
    c.moveTo(cx - r, y + h)
    c.lineTo(cx - r, y + r)
    c.arc(cx, y + r, r, Math.PI, Math.PI * 2)
    c.lineTo(cx + r, y + h)
    c.closePath()
  }

  function windowAt(cx: number, y: number, w: number, h: number, style: number, arched: boolean, door: boolean) {
    const left = cx - w * 0.5
    const trim = '#faf1dc'
    const shutter = shutters[style % shutters.length]

    // Cast drop shadow and deep stone surround.
    if (arched) {
      archPath(cx + 3, y + 4, w + 10, h + 6)
      c.fillStyle = '#3b241d66'
      c.fill()
      archPath(cx, y, w + 8, h + 3)
      c.fillStyle = trim
      c.fill()
      archPath(cx, y + 3, w, h - 3)
    } else {
      rect(left - 5, y + 3, w + 13, h + 6, '#3b241d55')
      rect(left - 6, y - 5, w + 12, 7, '#5a3a28')
      rect(left - 4, y, w + 8, h + 2, trim)
      c.beginPath()
      c.rect(left, y + 2, w, h - 2)
    }

    c.save()
    c.clip()
    const lit = rand() < (door ? 0.25 : 0.34)
    const glass = c.createLinearGradient(cx, y, cx + w * 0.25, y + h)
    if (door) {
      glass.addColorStop(0, '#4e2f1e')
      glass.addColorStop(0.55, '#6a4128')
      glass.addColorStop(1, '#361e12')
    } else if (lit) {
      glass.addColorStop(0, '#5a3726')
      glass.addColorStop(0.45, '#e89d4a')
      glass.addColorStop(1, '#ffe399')
    } else {
      glass.addColorStop(0, '#1c2a3a')
      glass.addColorStop(0.5, '#334d63')
      glass.addColorStop(1, '#1a2736')
    }
    c.fillStyle = glass
    c.fillRect(left - 2, y - 2, w + 4, h + 4)

    // Deep jamb shadow and subtle sky glint across window panes.
    rect(left, y, 4, h, '#140c1066')
    rect(left, y, w, 4, '#140c1055')
    if (door) {
      for (let px = left + 7; px < left + w - 4; px += 8) rect(px, y, 1.5, h, '#28150c88')
      rect(left + 4, y + h * 0.35, w - 8, 3, '#2d1c14')
      rect(left + 4, y + h * 0.72, w - 8, 3, '#2d1c14')
      rect(left + w * 0.72, y + h * 0.52, 4, 4, '#d9a44b')
    } else {
      rect(cx - 1.2, y, 2.4, h, '#d7c5a4')
      rect(left, y + h * 0.48, w, 2.2, '#d7c5a4')
      rect(left + 6, y + 7, 3, h * 0.65, '#fff6d833')
    }
    c.restore()

    // Louvered wooden shutters on non-door rectangular or wide openings.
    if (!door && !arched) {
      for (const dir of [-1, 1]) {
        const sx = dir < 0 ? left - 15 : left + w + 3
        rect(sx + 2, y + 3, 12, h, '#2b1b1455')
        rect(sx, y + 1, 12, h - 1, shutter)
        for (let ly = y + 4; ly < y + h - 3; ly += 4) rect(sx + 2, ly, 8, 1.6, '#0d1b1666')
        rect(sx, y + 1, 1.2, h - 1, '#fff3d644')
      }
    }

    // Projecting stone sill and occasional flowerbox.
    rect(left - 6, y + h + 3, w + 14, 4, '#3a221c44')
    rect(left - 6, y + h, w + 12, 4, trim)
    if (!door && rand() < 0.28) {
      rect(left - 1, y + h - 5, w + 2, 7, '#8d4330')
      for (let i = 0; i < 14; i++) {
        rect(left + rand() * w, y + h - 6 - rand() * 6, 4, 4, i % 3 ? '#3b733e' : '#e03e2f')
      }
    }
  }

  for (let n = 0; n < 16; n++) {
    c.save()
    c.translate((n % 4) * size, Math.floor(n / 4) * size)
    c.beginPath()
    c.rect(0, 0, size, size)
    c.clip()

    if (n < 8) {
      // Countryside building facades.
      rect(0, 0, size, size, walls[n])
      // Warm hand-trowelled plaster patina and subtle stone coursing.
      for (let i = 0; i < 1600; i++) {
        rect(rand() * size, rand() * size, 3 + rand() * 22, 2 + rand() * 7, i % 2 ? '#fff8df14' : '#7a4d2c12')
      }
      if (n === 3 || n === 5) {
        // Ashlar limestone courses for fieldstone cottage and abbey walls.
        for (let row = 0; row < 24; row++) {
          const y = row * 16
          rect(0, y, size, 1.5, '#6e5b4644')
          const shift = (row % 2) * 18
          for (let x = -shift; x < size; x += 36) {
            rect(x, y, 35, 14.5, `rgba(115,88,62,${(rand() * 0.14).toFixed(3)})`)
            rect(x, y, 1.4, 16, '#6e5b463d')
          }
        }
      }
      // Corner stone quoins framing every elevation.
      for (let q = 0; q < 24; q++) {
        const qw = 12 + (q % 2) * 7
        rect(0, q * 16, qw, 14, '#f8eed6b8')
        rect(size - qw, q * 16, qw, 14, '#f8eed6b8')
        rect(0, q * 16 + 14, qw, 2, '#694e3944')
        rect(size - qw, q * 16 + 14, qw, 2, '#694e3944')
      }
      // Half-timber oak framing on tiles 2, 4 and 7.
      if (n === 2 || n === 4 || n === 7) {
        const oak = '#4f311e'
        for (const y of [6, 124, 244, 344]) rect(0, y, size, 9, oak)
        for (let col = 0; col <= 4; col++) rect(col * 92 + 4, 0, 8, 352, oak)
        c.strokeStyle = oak
        c.lineWidth = 7
        for (const [x1, y1, x2, y2] of [
          [10, 128, 96, 12], [286, 12, 372, 128],
          [10, 248, 96, 132], [286, 132, 372, 248],
        ]) {
          c.beginPath()
          c.moveTo(x1, y1)
          c.lineTo(x2, y2)
          c.stroke()
        }
      } else {
        // Horizontal limestone stringcourses with soft under-shadows.
        for (const y of [12, 128, 246, 346]) {
          rect(0, y, size, 7, '#583d2c3a')
          rect(0, y, size, 3, '#faf0d7')
        }
      }

      // Three storeys of openings + arched doorway on ground floor.
      const cols = n === 5 ? 4 : 3
      const arched = n === 0 || n === 5 || n === 6
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < cols; col++) {
          const cx = 36 + (col + 0.5) * (size - 72) / cols
          windowAt(cx, 30 + row * 116, cols === 4 ? 34 : 40, 62, n + col, arched, false)
        }
      }
      // Ground floor: central arched door flanked by two windows.
      windowAt(size * 0.5, 266, 52, 82, n, true, true)
      windowAt(84, 274, 38, 56, n + 1, arched, false)
      windowAt(size - 84, 274, 38, 56, n + 2, arched, false)

      // Climbing olive/emerald ivy creeping up one side of selected facades.
      if (n === 0 || n === 3 || n === 6) {
        const edge = n === 3 ? size - 28 : 24
        for (let i = 0; i < 65; i++) {
          const iy = 180 + rand() * 190
          const ix = edge + (rand() - 0.5) * 44
          rect(ix, iy, 5 + rand() * 5, 4 + rand() * 5, i % 3 ? '#3b6d38cc' : '#658f3fcc')
        }
      }

      // Ground-level ashlar plinth and vertical eave-to-base ambient occlusion.
      rect(0, 350, size, 34, '#7e6c5a')
      for (let j = 0; j < 10; j++) rect(j * 39 + 1, 353, 36, 28, j % 2 ? '#93816c' : '#85735f')
      const ao = c.createLinearGradient(0, 0, 0, size)
      ao.addColorStop(0, '#3e231899')
      ao.addColorStop(0.09, '#3e231800')
      ao.addColorStop(0.75, '#3e231800')
      ao.addColorStop(1, '#261b1766')
      c.fillStyle = ao
      c.fillRect(0, 0, size, size)
    } else if (n === 8) {
      // Hand-laid terracotta pantiles (warm Tuscan rust/sienna).
      rect(0, 0, size, size, '#7c3420')
      for (let y = -8; y < size; y += 16) {
        for (let x = 0; x < size; x += 14) {
          const base = ['#c7542d', '#b74524', '#d5683a', '#a83d22'][Math.floor(rand() * 4)]
          rect(x, y, 12.5, 14.5, base)
          rect(x + 1, y, 3, 14.5, '#ffbe8266')
          rect(x + 9, y, 3.5, 14.5, '#591c1488')
          rect(x, y + 13, 12.5, 2, '#4a181277')
        }
      }
    } else if (n === 9) {
      // Weathered cedar timber shingles.
      rect(0, 0, size, size, '#5a3a26')
      for (let row = 0; row < 24; row++) {
        const y = row * 16
        const shift = (row % 2) * 10
        for (let x = -shift; x < size; x += 20) {
          const shade = ['#895c3c', '#7c5034', '#986944', '#6f462d'][Math.floor(rand() * 4)]
          rect(x, y, 18.5, 14.5, shade)
          rect(x, y + 13.5, 18.5, 2, '#2e1a0f88')
          rect(x + 2, y + 2, 2, 10, '#c89b6e33')
        }
      }
    } else if (n === 10) {
      // Woven golden straw thatch roof.
      rect(0, 0, size, size, '#b48332')
      for (let i = 0; i < 2400; i++) {
        const x = rand() * size, y = rand() * size
        rect(x, y, 2, 10 + rand() * 14, i % 3 === 0 ? '#f0ca6288' : i % 3 === 1 ? '#8a5d1c77' : '#d6a54388')
      }
      for (let y = 36; y < size; y += 54) {
        rect(0, y, size, 4, '#6e491888')
        rect(0, y + 4, size, 3, '#f7dc7d66')
      }
    } else if (n === 11) {
      // Aged vertical barn timber planks.
      rect(0, 0, size, size, '#5c3822')
      for (let x = 0; x < size; x += 24) {
        const plank = ['#7f5032', '#70442a', '#8c5a37', '#663d25'][Math.floor(rand() * 4)]
        rect(x, 0, 22, size, plank)
        rect(x + 22, 0, 2, size, '#2c170d')
        for (let i = 0; i < 40; i++) rect(x + rand() * 20, rand() * size, 1.5, 16 + rand() * 34, '#3d211333')
      }
      for (const y of [16, 188, 356]) rect(0, y, size, 9, '#4a2c1b')
    } else if (n === 12) {
      // Combed golden wheat rows.
      rect(0, 0, size, size, '#c98a25')
      for (let y = 0; y < size; y += 12) {
        rect(0, y, size, 6, '#e5b23e')
        rect(0, y + 6, size, 6, '#b0741c')
      }
      for (let i = 0; i < 2200; i++) {
        rect(rand() * size, rand() * size, 2 + rand() * 6, 2 + rand() * 3, i % 2 ? '#ffe58288' : '#8a541266')
      }
    } else if (n === 13) {
      // Sunlit terraced vineyard / meadow grass with wildflowers.
      rect(0, 0, size, size, '#5c7c32')
      for (let i = 0; i < 1600; i++) {
        rect(rand() * size, rand() * size, 3 + rand() * 10, 2 + rand() * 6, i % 2 ? '#7ea24244' : '#3d582444')
      }
      for (let i = 0; i < 90; i++) {
        rect(rand() * size, rand() * size, 4, 4, i % 3 === 0 ? '#e3422b' : i % 3 === 1 ? '#f8d24b' : '#4a7de0')
      }
    } else if (n === 14) {
      // Dry-stone rustic retaining wall with warm limestone blocks and moss.
      rect(0, 0, size, size, '#5c4e41')
      for (let row = 0; row < 16; row++) {
        const y = row * 24
        let x = -(row % 2) * 20
        while (x < size) {
          const bw = 28 + Math.floor(rand() * 34)
          const st = ['#c9b99c', '#b7a588', '#d7c8ac', '#a69479'][Math.floor(rand() * 4)]
          rect(x + 1, y + 1, bw - 2, 21, st)
          rect(x + 1, y + 1, bw - 2, 3, '#fff6df44')
          rect(x + 1, y + 19, bw - 2, 3, '#44372c55')
          if (rand() < 0.16) rect(x + 2, y + 18, 12, 4, '#4c6f3388')
          x += bw
        }
      }
    } else {
      // Warm sunlit cobblestone courtyard & village lane.
      rect(0, 0, size, size, '#7d6e5a')
      for (let row = 0; row < 20; row++) {
        const y = row * 19.2
        const shift = (row % 2) * 14
        for (let x = -shift; x < size; x += 28) {
          const stone = ['#ccbba0', '#bea98b', '#d9cbb3', '#ae9a7f'][Math.floor(rand() * 4)]
          rect(x + 2, y + 2, 24, 15.5, stone)
          rect(x + 2, y + 2, 24, 2.5, '#fff8e544')
        }
      }
    }
    c.restore()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Tileable 512x512 golden harvest meadow texture for the seamless heightfield terrain.
// Combines directional wheat comb furrows, subtle sunlit chaff highlights and warm soil grain.
export function paintMeadowGround() {
  const s = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = s
  const c = canvas.getContext('2d')!
  let seed = 88421
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)

  c.fillStyle = '#e7dcb8'
  c.fillRect(0, 0, s, s)

  // Broad soft agricultural furrow bands (wrap cleanly at 512).
  for (let y = 0; y < s; y += 8) {
    const wave = Math.sin((y / s) * Math.PI * 16)
    c.fillStyle = wave > 0 ? 'rgba(255,244,200,0.16)' : 'rgba(130,96,42,0.14)'
    c.fillRect(0, y, s, 6)
  }

  // Fine wind-combed golden grain strokes wrapping horizontally and vertically.
  for (let i = 0; i < 6500; i++) {
    const x = rand() * s
    const y = rand() * s
    const w = 8 + rand() * 22
    const h = 1.5 + rand() * 2.5
    c.fillStyle = i % 3 === 0
      ? 'rgba(255,248,215,0.22)'
      : i % 3 === 1
        ? 'rgba(164,120,48,0.18)'
        : 'rgba(232,196,105,0.20)'
    c.fillRect(x, y, w, h)
    if (x + w > s) c.fillRect(x - s, y, w, h)
  }

  // Subtle wildflower & sunlit tip dapple.
  for (let i = 0; i < 600; i++) {
    const x = rand() * s
    const y = rand() * s
    c.fillStyle = i % 5 === 0 ? 'rgba(255,250,224,0.34)' : 'rgba(122,94,38,0.15)'
    c.fillRect(x, y, 3, 3)
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Batched textured countryside architecture builder. All geometry and UVs
// run cleanly in Node without a DOM; the painted texture is created only in browsers.
export class Pastoral {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paintAtlas(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  private face(tile: number, a: P, b: P, c: P, d: P, shade = 1, tri = false) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const v = (p: P, x: number, y: number, lit: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push((col + 0.008 + 0.984 * x) / 4, 1 - (row + 0.008 + 0.984 * y) / 4)
      this.rgb.push(lit, lit, lit)
    }
    const low = shade * 0.88
    const hi = shade * 1.08
    v(a, 0, 1, low)
    v(b, 1, 1, low)
    v(c, tri ? 0.5 : 1, 0, hi)
    if (tri) return
    v(c, 1, 0, hi)
    v(d, 0, 0, hi)
    v(a, 0, 1, low)
  }

  // Grounded stone courtyard or cobblestone plaza slab embedded deep into terrain.
  plaza(at: At, w: number, d: number, topY: number, surfaceTile = 15, skirt = 12) {
    const hx = w * 0.5, hz = d * 0.5
    const bot = topY - skirt
    const a = at(-hx, bot, hz), b = at(hx, bot, hz), c = at(hx, bot, -hz), e = at(-hx, bot, -hz)
    const ta = at(-hx, topY, hz), tb = at(hx, topY, hz), tc = at(hx, topY, -hz), te = at(-hx, topY, -hz)
    this.face(surfaceTile, ta, tb, tc, te, 1.04)
    this.face(14, a, b, tb, ta, 0.96)
    this.face(14, b, c, tc, tb, 0.86)
    this.face(14, c, e, te, tc, 0.84)
    this.face(14, e, a, ta, te, 0.9)
  }

  // Farmhouse, granary barn or abbey wing with deep grounded stone plinth,
  // overhanging eaves and gabled or hipped tiled/shingled/thatched roof.
  building(
    at: At, w: number, d: number, h: number,
    style: number, rise: number, roofTile = 8, hipped = false,
  ) {
    const x = w * 0.5, z = d * 0.5
    const s = ((style % 8) + 8) % 8
    const sideStyle = (s + 3) % 8
    const roof = Math.max(8, Math.min(11, roofTile))
    const foot = -5.5 // deep stone foundation so no corner ever exposes a gap

    // Grounded ashlar stone plinth skirt below y = 0.
    this.face(14, at(-x - 0.3, foot, z + 0.3), at(x + 0.3, foot, z + 0.3), at(x + 0.2, 0.3, z + 0.2), at(-x - 0.2, 0.3, z + 0.2), 0.92)
    this.face(14, at(x + 0.3, foot, -z - 0.3), at(-x - 0.3, foot, -z - 0.3), at(-x - 0.2, 0.3, -z - 0.2), at(x + 0.2, 0.3, -z - 0.2), 0.84)
    this.face(14, at(x + 0.3, foot, z + 0.3), at(x + 0.3, foot, -z - 0.3), at(x + 0.2, 0.3, -z - 0.2), at(x + 0.2, 0.3, z + 0.2), 0.88)
    this.face(14, at(-x - 0.3, foot, -z - 0.3), at(-x - 0.3, foot, z + 0.3), at(-x - 0.2, 0.3, z + 0.2), at(-x - 0.2, 0.3, -z - 0.2), 0.88)

    // Four dressed walls.
    this.face(s, at(-x, 0, z), at(x, 0, z), at(x, h, z), at(-x, h, z), 1.05)
    this.face(s, at(x, 0, -z), at(-x, 0, -z), at(-x, h, -z), at(x, h, -z), 0.92)
    this.face(sideStyle, at(x, 0, z), at(x, 0, -z), at(x, h, -z), at(x, h, z), 0.96)
    this.face(sideStyle, at(-x, 0, -z), at(-x, 0, z), at(-x, h, z), at(-x, h, -z), 0.94)

    // Generous overhanging eaves and roof planes.
    const ox = x + 1.05, oz = z + 1.05
    const eaveY = h - 0.32
    const rx = hipped ? x * 0.56 : ox
    const ridgeL = at(-rx, h + rise, 0), ridgeR = at(rx, h + rise, 0)
    this.face(roof, at(-ox, eaveY, oz), at(ox, eaveY, oz), ridgeR, ridgeL, 1.08)
    this.face(roof, at(ox, eaveY, -oz), at(-ox, eaveY, -oz), ridgeL, ridgeR, 0.92)
    if (hipped) {
      this.face(roof, at(ox, eaveY, oz), at(ox, eaveY, -oz), ridgeR, ridgeR, 0.98, true)
      this.face(roof, at(-ox, eaveY, -oz), at(-ox, eaveY, oz), ridgeL, ridgeL, 0.95, true)
    } else {
      // Crisp stone/timber gable triangles on both ends.
      this.face(sideStyle, at(x, h, z), at(x, h, -z), at(x, h + rise, 0), at(x, h + rise, 0), 0.95, true)
      this.face(sideStyle, at(-x, h, -z), at(-x, h, z), at(-x, h + rise, 0), at(-x, h + rise, 0), 0.93, true)
    }
  }

  // Freeform textured quad (used for stone walls, vineyard plots, roofs).
  quadTile(tile: number, a: P, b: P, c: P, d: P, shade = 1) {
    this.face(tile, a, b, c, d, shade)
  }

  // Textured masonry or timber box aligned to a local basis (used for piers, towers and arches).
  boxTile(at: At, x: number, y: number, z: number, w: number, h: number, d: number, sideTile: number, topTile = sideTile) {
    const hw = w * 0.5, hd = d * 0.5
    const a = at(x - hw, y, z + hd), b = at(x + hw, y, z + hd)
    const c = at(x + hw, y, z - hd), e = at(x - hw, y, z - hd)
    const ta = at(x - hw, y + h, z + hd), tb = at(x + hw, y + h, z + hd)
    const tc = at(x + hw, y + h, z - hd), te = at(x - hw, y + h, z - hd)
    this.face(sideTile, a, b, tb, ta, 1.04)
    this.face(sideTile, b, c, tc, tb, 0.94)
    this.face(sideTile, c, e, te, tc, 0.88)
    this.face(sideTile, e, a, ta, te, 0.96)
    this.face(topTile, ta, tb, tc, te, 1.06)
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Pastoral architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
