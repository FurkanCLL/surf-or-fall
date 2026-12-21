import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, SRGBColorSpace,
} from 'three'
import { type Landscape, type P } from './kit'

export type At = (x: number, y: number, z: number) => P

const size = 384

// Facade base plasters and stonework for tiles 0 to 7.
const wallBases = [
  '#efe4c8', // 0: cool cream-limestone Tuscan farmhouse
  '#e2a26d', // 1: sun-baked apricot-terracotta villa
  '#f4e9cf', // 2: half-timbered ivory granary barn
  '#d8c7a3', // 3: weathered pale fieldstone cottage
  '#e7cb92', // 4: half-timbered ochre millhouse
  '#f6eedb', // 5: crisp sunlit cream-ivory abbey cloister
  '#f5ebd3', // 6: aged limewash harvest farmhouse
  '#b55334', // 7: rich harvest red-brick country barn
]

const shutterPalette = ['#2d5628', '#2d5c88', '#9e3c24', '#335d2c', '#295075', '#8c341f', '#355c29', '#4c2f1b']

// Paint 16 sunlit countryside tiles into a 4x4 atlas:
// 0-7 rustic facades, 8-11 roofs & timber siding, 12-15 golden fields & stone walls.
function paint() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 4
  const c = canvas.getContext('2d')!
  let seed = 60191
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)

  const rect = (x: number, y: number, w: number, h: number, ink: string) => {
    c.fillStyle = ink
    c.fillRect(x, y, w, h)
  }

  function archPath(x: number, y: number, w: number, h: number, lancet = false) {
    const r = w * 0.5
    c.beginPath()
    c.moveTo(x - r, y + h)
    c.lineTo(x - r, y + r)
    if (lancet) {
      c.bezierCurveTo(x - r, y + r * 0.45, x - r * 0.14, y + r * 0.35, x, y)
      c.bezierCurveTo(x + r * 0.14, y + r * 0.35, x + r, y + r * 0.45, x + r, y + r)
    } else {
      c.arc(x, y + r, r, Math.PI, Math.PI * 2)
    }
    c.lineTo(x + r, y + h)
    c.closePath()
  }

  // Arched or timber-lintel countryside window with deep shadow reveal,
  // warm lit glass option, louvered shutters, stone sill and occasional flowerbox.
  function windowAt(
    x: number, y: number, w: number, h: number, style: number,
    opts: { arched?: boolean; lancet?: boolean; shutters?: boolean; door?: boolean; hayloft?: boolean } = {},
  ) {
    const arched = opts.arched ?? true
    const lancet = opts.lancet ?? false
    const shutters = opts.shutters ?? (!opts.door && !opts.hayloft && !lancet)
    const left = x - w * 0.5
    const trim = style === 7 ? '#efe0bc' : '#faf0d7'
    const shutterColor = shutterPalette[style % shutterPalette.length]

    // Cast reveal shadow and pale stone/limestone surround.
    if (arched) {
      archPath(x + 3, y + 3, w + 10, h + 6, lancet)
      c.fillStyle = 'rgba(66,34,20,0.42)'
      c.fill()
      archPath(x, y, w + 8, h + 3, lancet)
      c.fillStyle = trim
      c.fill()
      archPath(x, y + 3, w, h - 3, lancet)
    } else {
      rect(left - 5, y - 5, w + 12, h + 11, 'rgba(62,32,18,0.38)')
      rect(left - 5, y - 6, w + 10, 8, '#6a4126')
      rect(left - 4, y + 2, w + 8, h, trim)
      c.beginPath()
      c.rect(left, y + 3, w, h - 3)
    }

    c.save()
    c.clip()
    if (opts.hayloft) {
      // Dark timber loft interior packed with sunlit golden hay bales.
      const g = c.createLinearGradient(x, y, x, y + h)
      g.addColorStop(0, '#2a1a10')
      g.addColorStop(0.55, '#4c3018')
      g.addColorStop(0.76, '#c78f2e')
      g.addColorStop(1, '#e8ba4d')
      c.fillStyle = g
      c.fill()
      for (let i = 0; i < 42; i++) {
        rect(left + random() * w, y + h * 0.58 + random() * h * 0.42, 7, 2, i % 2 ? '#ffe07d' : '#a86f1c')
      }
      // Open double timber hayloft doors fold inward with dark plank grooves.
      rect(left, y + 3, w * 0.22, h, '#6e4226')
      rect(left + w * 0.78, y + 3, w * 0.22, h, '#6e4226')
      rect(x - 2, y, 4, h * 0.42, '#4a2b17')
    } else if (opts.door) {
      // Heavy planked oak countryside door with iron strap hinges.
      rect(left, y, w, h, '#6d4124')
      for (let px = left + 5; px < left + w - 2; px += 7) {
        rect(px, y, 2, h, '#462614')
        rect(px + 2, y, 1.5, h, 'rgba(255,214,154,0.18)')
      }
      rect(left, y + h * 0.28, w, 4, '#2c2624')
      rect(left, y + h * 0.72, w, 4, '#2c2624')
      rect(left, y + 3, 5, h, 'rgba(30,14,8,0.45)')
    } else {
      // Warm interior glow or deep shaded casement glass.
      const lit = random() < 0.34
      const glass = c.createLinearGradient(x, y, x + w * 0.3, y + h)
      glass.addColorStop(0, lit ? '#8e4d1e' : '#1f2d3a')
      glass.addColorStop(0.48, lit ? '#f2a944' : '#314756')
      glass.addColorStop(1, lit ? '#ffe89c' : '#18242e')
      c.fillStyle = glass
      c.fill()
      rect(left, y + 3, 5, h, 'rgba(28,16,12,0.48)')
      rect(left, y + 3, w, 5, 'rgba(28,16,12,0.42)')
      // Divided casement muntins and subtle sky reflection streak.
      rect(x - 1.5, y, 3, h, '#e8cfa4')
      rect(left, y + h * 0.46, w, 2.5, '#e8cfa4')
      rect(left, y + h * 0.72, w, 1.8, '#e8cfa4')
      rect(left + 7, y + 8, 3, h * 0.72, 'rgba(255,246,210,0.22)')
      if (arched) {
        c.strokeStyle = '#e8cfa4'
        c.lineWidth = 1.6
        for (const dir of [-1, 1]) {
          c.beginPath()
          c.moveTo(x, y + w * 0.5)
          c.lineTo(x + dir * w * 0.42, y + 4)
          c.stroke()
        }
      }
    }
    c.restore()

    // Louvered wooden shutters in olive green, cornflower blue or terracotta.
    if (shutters) {
      const shW = Math.max(11, w * 0.34)
      const top = arched ? y + w * 0.42 : y + 2
      const shH = y + h - top
      for (const side of [-1, 1]) {
        const sx = side === 1 ? x + w * 0.5 + 4 : left - shW - 4
        rect(sx + 2, top + 3, shW, shH, 'rgba(54,28,16,0.42)')
        rect(sx, top, shW, shH, shutterColor)
        rect(sx + 1, top + 1, shW - 2, shH - 2, 'rgba(255,235,190,0.12)')
        for (let ly = top + 4; ly < y + h - 3; ly += 4.5) {
          rect(sx + 2, ly, shW - 4, 1.7, 'rgba(18,22,16,0.44)')
        }
      }
    }

    // Projecting stone sill and terracotta window box with red blooms.
    if (!opts.door) {
      rect(left - 7, y + h + 3, w + 16, 4.5, 'rgba(60,30,18,0.36)')
      rect(left - 7, y + h - 1, w + 14, 4.5, trim)
      if (!opts.hayloft && random() < 0.32) {
        rect(left - 1, y + h - 6, w + 2, 7, '#a84b31')
        for (let i = 0; i < 16; i++) {
          rect(left + random() * w, y + h - 6 - random() * 8, 4.5, 4.5,
            i % 3 === 0 ? '#eb3b2d' : i % 3 === 1 ? '#3f7634' : '#ffcf48')
        }
      }
    }
  }

  // Climbing emerald ivy and golden harvest vines hugging edges of stone walls.
  function paintVines(sideX: number, topY: number, spanH: number, golden = false) {
    let vx = sideX
    for (let y = topY; y < topY + spanH; y += 5) {
      vx += (random() - 0.5) * 6
      const spread = 12 + Math.sin(y * 0.05) * 7
      for (let k = 0; k < 4; k++) {
        const lx = vx + (random() - 0.5) * spread * 2
        const ly = y + (random() - 0.5) * 8
        const r = 3 + random() * 4.5
        c.fillStyle = golden
          ? (k % 2 ? '#c4962c' : '#567c32')
          : (k % 3 === 0 ? '#2b5526' : k % 3 === 1 ? '#457633' : '#7ea23b')
        c.beginPath()
        c.arc(lx, ly, r, 0, Math.PI * 2)
        c.fill()
      }
    }
  }

  // Dressed stone foundation plinth at the base of every facade.
  function stonePlinth(yStart: number) {
    rect(0, yStart, size, size - yStart, '#8e7c63')
    for (let row = 0; row < 4; row++) {
      const y = yStart + row * 12
      const shift = (row % 2) * 14
      for (let x = -shift; x < size; x += 28) {
        const w = 26 + random() * 4
        rect(x, y, w, 10.5, row % 2 ? '#b4a081' : '#a48f70')
        rect(x + 1, y + 1, w - 2, 2.5, 'rgba(255,244,210,0.28)')
        rect(x, y + 9.5, w, 2, 'rgba(42,32,20,0.45)')
      }
    }
  }

  // Irregular masonry corner quoins along left and right tile edges.
  function cornerQuoins(ink = '#f6e7c5') {
    for (let j = 0; j < 26; j++) {
      const qW = j % 2 ? 18 : 11
      const y = j * 13
      rect(0, y, qW, 11.5, ink)
      rect(0, y + 10.5, qW, 1.5, 'rgba(72,48,28,0.34)')
      rect(size - qW, y, qW, 11.5, ink)
      rect(size - qW, y + 10.5, qW, 1.5, 'rgba(72,48,28,0.34)')
    }
  }

  for (let n = 0; n < 16; n++) {
    c.save()
    c.translate((n % 4) * size, Math.floor(n / 4) * size)
    c.beginPath()
    c.rect(0, 0, size, size)
    c.clip()

    if (n < 8) {
      // Tiles 0-7: Rustic countryside facades.
      rect(0, 0, size, size, wallBases[n])

      // Hand-troweled limewash patina, sun-warmed mortar variation or masonry courses.
      if (n === 3 || n === 5) {
        // Dressed golden fieldstone / abbey limestone ashlar courses.
        for (let y = 0; y < size - 44; y += 16) {
          const shift = ((y / 16) % 2) * 18
          for (let x = -shift; x < size; x += 36) {
            const shade = random()
            rect(x, y, 34, 14.5, n === 5
              ? (shade > 0.5 ? '#f5e7c6' : '#e6d2a4')
              : (shade > 0.65 ? '#e2cb9c' : shade > 0.3 ? '#ccb283' : '#b99c6e'))
            rect(x, y, 34, 2, 'rgba(255,250,230,0.22)')
            rect(x, y + 14, 34, 2, 'rgba(64,44,24,0.30)')
          }
        }
      } else if (n === 7) {
        // Warm harvest red-brick courses with mortar lines.
        for (let y = 0; y < size - 44; y += 10) {
          const shift = ((y / 10) % 2) * 12
          for (let x = -shift; x < size; x += 24) {
            const v = random()
            rect(x, y, 22, 8.5, v > 0.6 ? '#c86843' : v > 0.25 ? '#b35334' : '#9c4328')
            rect(x, y + 8.5, 24, 1.5, 'rgba(236,214,178,0.48)')
          }
        }
      } else {
        // Sun-baked limewash plaster with subtle stone patches and ochre washes.
        for (let j = 0; j < 1400; j++) {
          rect(random() * size, random() * size, 6 + random() * 26, 4 + random() * 9,
            j % 3 === 0 ? 'rgba(255,248,214,0.09)' : j % 3 === 1 ? 'rgba(158,92,42,0.08)' : 'rgba(220,164,84,0.07)')
        }
      }

      // Half-timbered oak posts, girts and diagonal cross-beams on tiles 2 and 4.
      if (n === 2 || n === 4) {
        const beam = n === 2 ? '#59361f' : '#4a2e1b'
        const hi = 'rgba(232,182,120,0.24)'
        for (const y of [6, 118, 224, 330]) {
          rect(0, y, size, 12, beam)
          rect(0, y + 1, size, 2, hi)
        }
        for (const x of [4, 94, 186, 278, 368]) {
          rect(x, 0, 12, 342, beam)
          rect(x + 2, 0, 2, 342, hi)
        }
        // Diagonal oak X-bracing in upper and side bays.
        c.strokeStyle = beam
        c.lineWidth = 9
        const bays = [[10, 98], [284, 372]]
        for (const [x0, x1] of bays) {
          for (const [y0, y1] of [[14, 120], [126, 226]]) {
            c.beginPath()
            c.moveTo(x0, y0); c.lineTo(x1, y1)
            c.moveTo(x1, y0); c.lineTo(x0, y1)
            c.stroke()
          }
        }
      } else {
        // Stone stringcourses and corner quoins on masonry/stucco facades.
        cornerQuoins(n === 5 ? '#fbf2dc' : '#f2dfc0')
        for (const y of [10, 122, 232]) {
          rect(0, y + 4, size, 6, 'rgba(68,38,20,0.26)')
          rect(0, y, size, 4.5, '#f6e7c6')
        }
      }

      // Architectural openings tailored to each countryside style.
      if (n === 2 || n === 7) {
        // Granary & red-brick country barns: arched hayloft above, wide planked barn doors below.
        windowAt(192, 24, 68, 86, n, { arched: true, hayloft: true })
        windowAt(54, 146, 36, 54, n, { arched: false, shutters: true })
        windowAt(330, 146, 36, 54, n, { arched: false, shutters: true })
        windowAt(192, 142, 62, 68, n, { arched: true, shutters: false })
        windowAt(192, 244, 92, 96, n, { arched: true, door: true })
        windowAt(62, 256, 36, 56, n, { arched: false, shutters: true })
        windowAt(322, 256, 36, 56, n, { arched: false, shutters: true })
      } else if (n === 5) {
        // Sunlit abbey cloister: tall paired lancet arches and stone colonnade below.
        for (const cx of [74, 152, 232, 310]) {
          windowAt(cx, 24, 36, 86, n, { arched: true, lancet: true, shutters: false })
          windowAt(cx, 138, 40, 82, n, { arched: true, lancet: true, shutters: false })
        }
        for (const cx of [86, 192, 298]) {
          windowAt(cx, 246, 62, 94, n, { arched: true, door: cx === 192, shutters: false })
        }
      } else {
        // Farmhouses, Tuscan villas, fieldstone cottages and millhouses.
        const cols = n % 2 === 0 ? 3 : 4
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < cols; col++) {
            const cx = 30 + (col + 0.5) * (size - 60) / cols
            const arched = row === 0 || n === 0 || n === 1
            windowAt(cx, 28 + row * 112, cols === 3 ? 42 : 34, 66, n, {
              arched,
              shutters: n !== 4 || row === 0,
              hayloft: n === 6 && row === 0 && col === 1,
            })
          }
        }
        // Ground-floor arched doorway flanked by lit cottage windows.
        windowAt(192, 248, 62, 92, n, { arched: true, door: true })
        windowAt(76, 254, 42, 60, n, { arched: n !== 4, shutters: true })
        windowAt(308, 254, 42, 60, n, { arched: n !== 4, shutters: true })
      }

      // Climbing ivy and golden vines on farmhouses and stone cottages.
      if (n === 0 || n === 3 || n === 6) {
        paintVines(n === 3 ? 344 : 34, 90, 245, n === 6)
      }

      stonePlinth(338)

      // Eave shadow at top and warm ground bounce / ambient occlusion at base.
      const ao = c.createLinearGradient(0, 0, 0, size)
      ao.addColorStop(0, 'rgba(68,36,16,0.52)')
      ao.addColorStop(0.085, 'rgba(68,36,16,0)')
      ao.addColorStop(0.82, 'rgba(72,44,18,0)')
      ao.addColorStop(1, 'rgba(58,38,16,0.46)')
      c.fillStyle = ao
      c.fillRect(0, 0, size, size)
    } else if (n === 8) {
      // Tile 8: Hand-laid terracotta pantiles (deep rust, burnt sienna and sunlit ochre).
      rect(0, 0, size, size, '#6b2716')
      const tones = ['#c44d26', '#ad3c1d', '#d66936', '#b84321', '#cb5b2c']
      for (let y = -8; y < size + 8; y += 18) {
        for (let x = 0; x < size; x += 14) {
          const t = tones[Math.floor(random() * tones.length)]
          rect(x, y, 13, 16, t)
          rect(x + 1.5, y, 4, 16, 'rgba(255,212,148,0.42)')
          rect(x + 9.5, y, 3.5, 16, 'rgba(82,24,14,0.52)')
          rect(x, y + 14.5, 13, 2.5, 'rgba(54,18,12,0.55)')
        }
      }
    } else if (n === 9) {
      // Tile 9: Weathered cedar timber shingles.
      rect(0, 0, size, size, '#4a2e1c')
      const shakes = ['#8a5a38', '#9f6d45', '#764b2e', '#94623d', '#6d452b']
      for (let row = 0, y = 0; y < size; y += 16, row++) {
        const shift = (row % 2) * 11
        for (let x = -shift; x < size; x += 22) {
          const w = 20 + random() * 2
          rect(x, y, w, 14.5, shakes[Math.floor(random() * shakes.length)])
          rect(x + 1, y, w - 2, 2.5, 'rgba(255,222,172,0.22)')
          for (let g = 0; g < 3; g++) {
            rect(x + 3 + g * 5.5, y + 2, 1.2, 12, 'rgba(52,28,14,0.28)')
          }
          rect(x, y + 13.5, w, 2.5, 'rgba(34,18,10,0.58)')
        }
      }
    } else if (n === 10) {
      // Tile 10: Woven golden thatch roof bundles.
      rect(0, 0, size, size, '#a67428')
      for (let band = 0; band < size; band += 36) {
        rect(0, band + 31, size, 5, 'rgba(68,42,12,0.55)')
        rect(0, band + 28, size, 3, '#7a521b')
      }
      for (let i = 0; i < 3400; i++) {
        const sx = random() * size
        const sy = random() * size
        const len = 10 + random() * 24
        rect(sx, sy, 1.8, len, i % 4 === 0 ? '#f6d472' : i % 4 === 1 ? '#dca742' : i % 4 === 2 ? '#c1892b' : '#85581a')
      }
      // Woven hazel binding rods across thatch layers.
      for (let y = 26; y < size; y += 36) {
        rect(0, y, size, 3.2, '#694318')
        for (let x = 8; x < size; x += 26) rect(x, y - 2, 5, 7, '#4d2e10')
      }
    } else if (n === 11) {
      // Tile 11: Aged warm timber barn siding.
      rect(0, 0, size, size, '#5a3820')
      const planks = ['#966439', '#a97443', '#845430', '#9f6c3f', '#784b29']
      for (let x = 0; x < size; x += 24) {
        rect(x, 0, 22, size, planks[Math.floor(random() * planks.length)])
        rect(x + 2, 0, 3, size, 'rgba(255,216,156,0.16)')
        rect(x + 21, 0, 3, size, 'rgba(42,22,10,0.62)')
        for (let g = 0; g < 18; g++) {
          rect(x + 4 + random() * 14, random() * size, 1.4, 24 + random() * 64, 'rgba(54,30,14,0.22)')
        }
      }
      for (const y of [84, 196, 308]) {
        rect(0, y, size, 10, '#6e4526')
        rect(0, y + 10, size, 3, 'rgba(34,18,8,0.45)')
      }
    } else if (n === 12) {
      // Tile 12: Combed golden wheat rows with sunlit grain heads.
      rect(0, 0, size, size, '#b87a1c')
      for (let y = 0; y < size; y += 16) {
        rect(0, y, size, 10, '#d89f2e')
        rect(0, y + 10, size, 6, '#9a6316')
      }
      for (let i = 0; i < 4200; i++) {
        const x = random() * size
        const y = random() * size
        const w = 1.6 + random() * 2.2
        const h = 7 + random() * 13
        c.fillStyle = i % 5 === 0 ? '#fff09c' : i % 5 === 1 ? '#f5cb54' : i % 5 === 2 ? '#e2a631' : i % 5 === 3 ? '#c6841f' : '#8f5913'
        c.fillRect(x, y, w, h)
      }
    } else if (n === 13) {
      // Tile 13: Blooming sunflower field strips.
      rect(0, 0, size, size, '#3d6824')
      for (let y = 0; y < size; y += 28) {
        rect(0, y, size, 18, '#53822d')
        rect(0, y + 18, size, 10, '#2c4c19')
      }
      for (let i = 0; i < 950; i++) {
        const fx = random() * size
        const fy = random() * size
        rect(fx, fy, 7, 5, i % 2 ? '#619034' : '#355c20')
      }
      for (let row = 0; row < 14; row++) {
        for (let col = 0; col < 14; col++) {
          const cx = (col + 0.35 + random() * 0.4) * (size / 14)
          const cy = (row + 0.35 + random() * 0.4) * (size / 14)
          const r = 5.5 + random() * 3.5
          c.fillStyle = random() > 0.3 ? '#ffcb2b' : '#f5a618'
          c.beginPath()
          c.arc(cx, cy, r, 0, Math.PI * 2)
          c.fill()
          c.fillStyle = '#4a2610'
          c.beginPath()
          c.arc(cx, cy, r * 0.44, 0, Math.PI * 2)
          c.fill()
        }
      }
    } else if (n === 14) {
      // Tile 14: Wildflower meadow with red poppies, cornflowers and sunlit grasses.
      rect(0, 0, size, size, '#7f9a33')
      for (let i = 0; i < 2800; i++) {
        rect(random() * size, random() * size, 2.5, 9 + random() * 11,
          i % 4 === 0 ? '#a9ba42' : i % 4 === 1 ? '#5e8229' : i % 4 === 2 ? '#d7b944' : '#4a6e22')
      }
      for (let i = 0; i < 380; i++) {
        const fx = random() * size
        const fy = random() * size
        const r = 2.6 + random() * 3.2
        c.fillStyle = i % 5 < 2 ? '#e63426' : i % 5 < 4 ? '#3c72e0' : '#fff8de'
        c.beginPath()
        c.arc(fx, fy, r, 0, Math.PI * 2)
        c.fill()
      }
    } else {
      // Tile 15: Cool cream-buff dry-stone masonry for retaining walls and village paving.
      rect(0, 0, size, size, '#4c4337')
      const stones = ['#ddd1b8', '#cbbba0', '#e8dec8', '#baa88c', '#d4c6aa', '#a6957a']
      for (let row = 0, y = 0; y < size; y += 22, row++) {
        let x = -(row % 2) * 20
        while (x < size) {
          const w = 26 + random() * 32
          const h = 18 + random() * 4
          rect(x + 1.5, y + 1.5, w - 3, h - 2, stones[Math.floor(random() * stones.length)])
          rect(x + 2, y + 2, w - 4, 3, 'rgba(255,248,224,0.34)')
          rect(x + 2, y + h - 3.5, w - 4, 3, 'rgba(56,42,24,0.42)')
          if (random() < 0.24) {
            rect(x + w - 8, y + h - 3, 9, 4, random() < 0.5 ? '#5d8432' : '#c6a43c')
          }
          x += w
        }
      }
    }

    c.restore()
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Procedural texture atlas for Golden Fields farmhouses, barns, abbey wings and stone terraces.
// Only the browser paints pixels; Node geometry and clearance tests skip canvas creation.
export class Pastoral {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paint(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  private face(tile: number, a: P, b: P, c: P, d: P, triOnly = false, lowLight = 0.88, highLight = 1.14) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const push = (p: P, u: number, v: number, light: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push((col + 0.008 + 0.984 * u) / 4, 1 - (row + 0.008 + 0.984 * v) / 4)
      this.rgb.push(light, light, light)
    }
    push(a, 0, 1, lowLight)
    push(b, 1, 1, lowLight)
    push(c, triOnly ? 0.5 : 1, 0, highLight)
    if (triOnly) return
    push(c, 1, 0, highLight)
    push(d, 0, 0, highLight)
    push(a, 0, 1, lowLight)
  }

  // Rustic farmhouse, granary barn or abbey wing with overhanging eaves.
  // Front wall faces +Z at z = 0; building extends back to z = -d.
  building(at: At, w: number, d: number, h: number, style: number, rise: number, roofTile: number) {
    const hw = w * 0.5
    const wallTile = ((style % 8) + 8) % 8
    const sideTile = wallTile === 2 || wallTile === 7 ? 11 : (wallTile + 3) % 8
    const roof = 8 + (((roofTile - 8) % 4) + 4) % 4
    const gabled = wallTile === 2 || wallTile === 4 || wallTile === 7 || roof === 10
    const eaveX = hw + 0.72
    const eaveBack = -d - 0.68
    const eaveFront = 0.68
    const ridgeX = gabled ? eaveX : hw * 0.42

    // Grounded dry-stone foundation skirt so buildings never float on slopes.
    const fw = hw + 0.35
    const fFront = 0.35
    const fBack = -d - 0.35
    const fLow = -3.4
    this.face(15, at(-fw, fLow, fFront), at(fw, fLow, fFront), at(fw, 0.25, fFront), at(-fw, 0.25, fFront), false, 0.72, 0.92)
    this.face(15, at(fw, fLow, fBack), at(-fw, fLow, fBack), at(-fw, 0.25, fBack), at(fw, 0.25, fBack), false, 0.70, 0.88)
    this.face(15, at(fw, fLow, fFront), at(fw, fLow, fBack), at(fw, 0.25, fBack), at(fw, 0.25, fFront), false, 0.70, 0.90)
    this.face(15, at(-fw, fLow, fBack), at(-fw, fLow, fFront), at(-fw, 0.25, fFront), at(-fw, 0.25, fBack), false, 0.70, 0.90)

    // Four exterior walls.
    this.face(wallTile, at(-hw, 0, 0), at(hw, 0, 0), at(hw, h, 0), at(-hw, h, 0), false, 0.86, 1.12)
    this.face(wallTile, at(hw, 0, -d), at(-hw, 0, -d), at(-hw, h, -d), at(hw, h, -d), false, 0.84, 1.08)
    this.face(sideTile, at(hw, 0, 0), at(hw, 0, -d), at(hw, h, -d), at(hw, h, 0), false, 0.82, 1.08)
    this.face(sideTile, at(-hw, 0, -d), at(-hw, 0, 0), at(-hw, h, 0), at(-hw, h, -d), false, 0.82, 1.08)

    // Pitched or hipped roof slopes with generous country eaves.
    const fl = at(-eaveX, h - 0.12, eaveFront)
    const fr = at(eaveX, h - 0.12, eaveFront)
    const bl = at(-eaveX, h - 0.12, eaveBack)
    const br = at(eaveX, h - 0.12, eaveBack)
    const rl = at(-ridgeX, h + rise, -d * 0.5)
    const rr = at(ridgeX, h + rise, -d * 0.5)

    this.face(roof, fl, fr, rr, rl, false, 1.06, 1.18)
    this.face(roof, br, bl, rl, rr, false, 1.02, 1.15)
    if (gabled) {
      // Closed timber/stone gable ends flush with side walls.
      this.face(sideTile, at(hw, h, 0), at(hw, h, -d), at(hw, h + rise, -d * 0.5), at(hw, h + rise, -d * 0.5), true, 0.96, 1.08)
      this.face(sideTile, at(-hw, h, -d), at(-hw, h, 0), at(-hw, h + rise, -d * 0.5), at(-hw, h + rise, -d * 0.5), true, 0.96, 1.08)
    } else {
      this.face(roof, fr, br, rr, rr, true, 1.04, 1.16)
      this.face(roof, bl, fl, rl, rl, true, 1.04, 1.16)
    }
  }

  // Stepped agricultural hillside terrace with deeply grounded battered dry-stone
  // retaining walls (never overhanging air) and combed field or stone top plating.
  terrace(at: At, w: number, d: number, h: number, fieldTile = 12, wallTile = 15, skirt?: number) {
    const drop = skirt ?? Math.max(14, h + 10)
    const totalH = h + drop
    const tw = w * 0.46, td = d * 0.46
    const batter = Math.min(4.2, totalH * 0.09)
    const bw = tw + batter, bd = td + batter
    const field = 12 + (((fieldTile - 12) % 4) + 4) % 4
    const wall = 12 + (((wallTile - 12) % 4) + 4) % 4

    const b0 = at(-bw, -drop, bd), b1 = at(bw, -drop, bd), b2 = at(bw, -drop, -bd), b3 = at(-bw, -drop, -bd)
    const t0 = at(-tw, h, td), t1 = at(tw, h, td), t2 = at(tw, h, -td), t3 = at(-tw, h, -td)

    this.face(wall, b0, b1, t1, t0, false, 0.70, 1.05)
    this.face(wall, b1, b2, t2, t1, false, 0.66, 1.00)
    this.face(wall, b2, b3, t3, t2, false, 0.64, 0.98)
    this.face(wall, b3, b0, t0, t3, false, 0.68, 1.02)
    this.face(field, t0, t1, t2, t3, false, 1.06, 1.16)
  }

  // Grounded cobblestone village plaza or connecting stone lane slab.
  plaza(at: At, w: number, d: number, topY = 0.55, skirt = 2.6) {
    const hw = w * 0.5, hd = d * 0.5
    const bw = hw + 0.45, bd = hd + 0.45
    const b0 = at(-bw, -skirt, bd), b1 = at(bw, -skirt, bd), b2 = at(bw, -skirt, -bd), b3 = at(-bw, -skirt, -bd)
    const t0 = at(-hw, topY, hd), t1 = at(hw, topY, hd), t2 = at(hw, topY, -hd), t3 = at(-hw, topY, -hd)

    this.face(15, b0, b1, t1, t0, false, 0.74, 0.96)
    this.face(15, b1, b2, t2, t1, false, 0.72, 0.94)
    this.face(15, b2, b3, t3, t2, false, 0.70, 0.92)
    this.face(15, b3, b0, t0, t3, false, 0.72, 0.94)
    this.face(15, t0, t1, t2, t3, false, 1.04, 1.12)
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
