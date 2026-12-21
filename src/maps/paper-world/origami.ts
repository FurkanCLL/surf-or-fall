import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, SRGBColorSpace,
} from 'three'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'

export type At = (x: number, y: number, z: number) => P

const size = 384

// Paint a 1536x1536 (4x4) tactile washi and handmade papercraft atlas.
// Tiles 0-3: origami mountain and hill papers.
// Tiles 4-11: pop-up storybook, washi pavilion and notebook tower facades.
// Tiles 12-15: folded accordion, fan-tile, diamond-tessellated roofs and bridge stripes.
function paint() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 4
  const c = canvas.getContext('2d')!
  let seed = 20719
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)

  function rect(x: number, y: number, w: number, h: number, ink: string | CanvasGradient) {
    c.fillStyle = ink
    c.fillRect(x, y, w, h)
  }

  function fade(x0: number, y0: number, x1: number, y1: number, a: string, b: string) {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }

  function strokeLine(x0: number, y0: number, x1: number, y1: number, ink: string, width: number) {
    c.strokeStyle = ink
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }

  // Scatter subtle cotton pulp speckles and fine organic handmade paper fibers.
  function paperPulp(lightInk: string, darkInk: string, density = 650) {
    for (let i = 0; i < density; i++) {
      const x = rand() * size
      const y = rand() * size
      const w = 1 + rand() * 3.2
      const h = 1 + rand() * 2.2
      rect(x, y, w, h, i % 2 ? lightInk : darkInk)
    }
    c.lineWidth = 0.85
    for (let i = 0; i < Math.floor(density * 0.22); i++) {
      const x = rand() * size
      const y = rand() * size
      const a = rand() * TAU
      const len = 5 + rand() * 14
      c.strokeStyle = i % 2 ? lightInk : darkInk
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
      c.stroke()
    }
  }

  // Draw a crisp mountain or valley score-crease with a bright edge and soft shadow falloff.
  function crease(x0: number, y0: number, x1: number, y1: number, light = '#fffdf6aa', shadow = '#2a1c1438') {
    const dx = x1 - x0, dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    strokeLine(x0 + nx * 2.4, y0 + ny * 2.4, x1 + nx * 2.4, y1 + ny * 2.4, shadow, 4.2)
    strokeLine(x0, y0, x1, y1, light, 1.8)
  }

  // Draw stitched craft-paper binding dashes along edges or seams.
  function stitch(x0: number, y0: number, x1: number, y1: number, ink: string, step = 11) {
    const dx = x1 - x0, dy = y1 - y0
    const count = Math.max(2, Math.floor(Math.hypot(dx, dy) / step))
    c.strokeStyle = ink
    c.lineWidth = 1.6
    for (let i = 0; i < count; i += 2) {
      const t0 = i / count, t1 = Math.min(1, (i + 1) / count)
      c.beginPath()
      c.moveTo(x0 + dx * t0, y0 + dy * t0)
      c.lineTo(x0 + dx * t1, y0 + dy * t1)
      c.stroke()
    }
  }

  // Draw an arched or pointed gothic die-cut opening path.
  function archPath(x: number, y: number, w: number, h: number, pointed: boolean) {
    const r = w * 0.5
    c.beginPath()
    c.moveTo(x - r, y + h)
    c.lineTo(x - r, y + r)
    if (pointed) {
      c.bezierCurveTo(x - r, y + r * 0.45, x - r * 0.14, y + r * 0.32, x, y)
      c.bezierCurveTo(x + r * 0.14, y + r * 0.32, x + r, y + r * 0.45, x + r, y + r)
    } else {
      c.arc(x, y + r, r, Math.PI, TAU)
    }
    c.lineTo(x + r, y + h)
    c.closePath()
  }

  // Draw a Japanese asanoha (6-pointed geometric hemp-leaf star) gold-foil lattice in a panel.
  function asanoha(x0: number, y0: number, w: number, h: number, radius: number, ink: string) {
    c.save()
    c.beginPath()
    c.rect(x0, y0, w, h)
    c.clip()
    c.strokeStyle = ink
    c.lineWidth = 1.15
    const stepX = radius * 1.732
    const stepY = radius * 1.5
    for (let row = -1; row * stepY < h + radius * 2; row++) {
      for (let col = -1; col * stepX < w + radius * 2; col++) {
        const cx = x0 + col * stepX + (row % 2 ? stepX * 0.5 : 0)
        const cy = y0 + row * stepY
        for (let k = 0; k < 6; k++) {
          const a0 = k * Math.PI / 3
          const a1 = a0 + Math.PI / 3
          const aMid = a0 + Math.PI / 6
          const p0x = cx + Math.cos(a0) * radius, p0y = cy + Math.sin(a0) * radius
          const p1x = cx + Math.cos(a1) * radius, p1y = cy + Math.sin(a1) * radius
          const mx = cx + Math.cos(aMid) * radius * 0.577, my = cy + Math.sin(aMid) * radius * 0.577
          c.beginPath()
          c.moveTo(cx, cy); c.lineTo(p0x, p0y)
          c.moveTo(p0x, p0y); c.lineTo(p1x, p1y)
          c.moveTo(cx, cy); c.lineTo(mx, my)
          c.moveTo(p0x, p0y); c.lineTo(mx, my)
          c.moveTo(p1x, p1y); c.lineTo(mx, my)
          c.stroke()
        }
      }
    }
    c.restore()
  }

  // Draw a crisp die-cut storybook window with recessed paper drop shadow,
  // glowing translucent vellum panes, and folded paper shutters.
  function dieCutWindow(
    x: number, y: number, w: number, h: number,
    pointed: boolean, shutterInk: string, trimInk: string, litBias = 0.72,
  ) {
    const left = x - w * 0.5
    // Cut-paper drop shadow offset below and right of the cutout.
    archPath(x + 3.5, y + 4, w + 8, h + 5, pointed)
    c.fillStyle = '#331d194d'
    c.fill()
    // Raised crisp paper trim lip around the aperture.
    archPath(x, y, w + 6, h + 3, pointed)
    c.fillStyle = trimInk
    c.fill()
    // Recessed vellum pane cavity.
    archPath(x, y + 3, w, h - 3, pointed)
    c.save()
    c.clip()
    const warm = rand() < litBias
    const pane = c.createLinearGradient(x, y, x, y + h)
    if (warm) {
      pane.addColorStop(0, '#ffd888')
      pane.addColorStop(0.55, '#fff3ca')
      pane.addColorStop(1, '#f2a950')
    } else {
      pane.addColorStop(0, '#2a415b')
      pane.addColorStop(0.6, '#486a88')
      pane.addColorStop(1, '#203247')
    }
    c.fillStyle = pane
    c.fill()
    // Inner top-left cut-edge shadow inside the cutout for thick cardstock depth.
    rect(left, y + 2, 5.5, h, '#28151268')
    rect(left, y + 2, w, 5.5, '#28151256')
    // Paper muntins dividing the vellum pane.
    rect(x - 1.2, y + 2, 2.4, h, trimInk)
    rect(left, y + h * 0.52, w, 2.2, trimInk)
    if (pointed) {
      strokeLine(x, y + 4, left + 2, y + h * 0.52, trimInk, 1.5)
      strokeLine(x, y + 4, left + w - 2, y + h * 0.52, trimInk, 1.5)
    }
    c.restore()

    // Folded paper shutters on both sides with soft fold shadow.
    const sy = y + (pointed ? w * 0.44 : w * 0.38)
    const sh = h - (sy - y)
    if (sh > 16) {
      for (const side of [-1, 1]) {
        const sx = side < 0 ? left - 14 : left + w + 3
        rect(sx + 2.5, sy + 3, 11, sh, '#2d1a1744')
        rect(sx, sy, 11, sh, shutterInk)
        // Center shutter fold crease and paper slat marks.
        rect(sx + (side < 0 ? 9 : 0), sy, 2, sh, '#fff8e666')
        for (let r = sy + 5; r < sy + sh - 4; r += 6) {
          rect(sx + 2, r, 7, 1.8, '#1b141936')
        }
      }
    }
    // Folded windowsill ledge with underside shadow.
    rect(left - 7, y + h + 3, w + 14, 4.5, '#2a181644')
    rect(left - 6, y + h, w + 12, 3.8, trimInk)
  }

  for (let n = 0; n < 16; n++) {
    c.save()
    c.translate((n % 4) * size, Math.floor(n / 4) * size)
    c.beginPath()
    c.rect(0, 0, size, size)
    c.clip()

    if (n === 0) {
      // Tile 0: Warm cream cotton-rag origami paper with watercolor wash and crisp fold creases.
      rect(0, 0, size, size, fade(0, 0, size, size, '#fbf5e6', '#efe2c7'))
      for (let i = 0; i < 16; i++) {
        const cx = rand() * size, cy = rand() * size, r = 48 + rand() * 85
        const wash = c.createRadialGradient(cx, cy, 4, cx, cy, r)
        wash.addColorStop(0, i % 2 ? '#e6cca42b' : '#ffffff36')
        wash.addColorStop(1, '#e6cca400')
        rect(cx - r, cy - r, r * 2, r * 2, wash)
      }
      paperPulp('#ffffff82', '#b99f7b44', 920)
      // Geometric mountain and valley origami fold lines.
      crease(0, 0, size, size, '#fffefacc', '#7a614440')
      crease(size, 0, 0, size, '#fffefab8', '#7a614436')
      crease(size * 0.5, 0, size * 0.5, size, '#fffefac0', '#7a614434')
      crease(0, size * 0.5, size, size * 0.5, '#fffefab0', '#7a614430')
      crease(0, size * 0.5, size * 0.5, 0, '#fffefaa8', '#7a61442a')
      crease(size * 0.5, 0, size, size * 0.5, '#fffefaa8', '#7a61442a')
    } else if (n === 1) {
      // Tile 1: Warm kraft-cardboard paper with fine corrugated rib lines and white-edged fold seams.
      rect(0, 0, size, size, fade(0, 0, 0, size, '#d5a876', '#b88554'))
      for (let y = 0; y < size; y += 7) {
        rect(0, y, size, 2.2, '#e8c4983a')
        rect(0, y + 3.5, size, 2.2, '#6942222b')
      }
      paperPulp('#f4dfc255', '#5e371b48', 950)
      // Subtle scored diamond folds showing pale torn-core edges.
      crease(0, size * 0.25, size, size * 0.75, '#f6e7cecc', '#502d144a')
      crease(size * 0.35, 0, size * 0.65, size, '#f6e7cec0', '#502d1440')
      crease(size, size * 0.2, 0, size * 0.85, '#f6e7ceb8', '#502d143c')
      stitch(12, 12, size - 12, 12, '#f5e6cc66', 14)
      stitch(12, size - 12, size - 12, size - 12, '#f5e6cc66', 14)
    } else if (n === 2) {
      // Tile 2: Prussian-indigo Japanese seigaiha (wave pattern) washi paper.
      rect(0, 0, size, size, fade(0, 0, size, size, '#295480', '#1c3b5e'))
      paperPulp('#8bb6da2b', '#0d1d3345', 600)
      // Concentric overlapping wave scales in faint cream and soft gold.
      const rad = 32
      for (let row = -1; row <= Math.ceil(size / (rad * 0.5)) + 1; row++) {
        const cy = row * rad * 0.5
        const shift = (row % 2) * rad
        for (let col = -1; col <= Math.ceil(size / (rad * 2)) + 1; col++) {
          const cx = col * rad * 2 + shift
          c.beginPath()
          c.arc(cx, cy, rad, Math.PI, TAU)
          c.fillStyle = (row + col) % 3 === 0 ? '#234a73' : '#26507b'
          c.fill()
          for (let ring = 4; ring >= 1; ring--) {
            const rr = rad * ring / 4
            c.beginPath()
            c.arc(cx, cy, rr, Math.PI, TAU)
            c.strokeStyle = ring === 4 ? '#f3e5c6b0' : ring === 2 ? '#e3c07880' : '#d5e4f058'
            c.lineWidth = ring === 4 ? 1.8 : 1.25
            c.stroke()
          }
        }
      }
      crease(0, 0, size, size, '#e8f1fa58', '#0c1b2e52')
      crease(size, 0, 0, size, '#e8f1fa48', '#0c1b2e44')
    } else if (n === 3) {
      // Tile 3: Sage-jade and mint pleated craft paper for folded hills.
      rect(0, 0, size, size, '#6ca380')
      const pleats = 8
      const step = size / pleats
      for (let i = 0; i < pleats; i++) {
        const x = i * step
        const g = i % 2 === 0
          ? fade(x, 0, x + step, 0, '#8dc59d', '#6ea683')
          : fade(x, 0, x + step, 0, '#4f8266', '#679c7b')
        rect(x, 0, step + 1, size, g)
        strokeLine(x, 0, x, size, i % 2 === 0 ? '#e4f7e488' : '#24473644', 2)
      }
      // Subtle diagonal chevron score creases across the pleats.
      for (let y = 0; y < size; y += 96) {
        crease(0, y, size * 0.5, y + 48, '#e8f8e668', '#1d3c2b35')
        crease(size * 0.5, y + 48, size, y, '#e8f8e668', '#1d3c2b35')
      }
      paperPulp('#e6f6e448', '#2c544038', 780)
    } else if (n >= 4 && n <= 7) {
      // Tiles 4-7: Four cut-paper storybook townhouse and castle facades.
      const baseColors = ['#f6ede0', '#d86d58', '#5d84ad', '#e6b152']
      const trimColors = ['#fffaf0', '#fbeed9', '#f6efe2', '#fff4dc']
      const shutterColors = ['#3c7c73', '#2e4e6e', '#cf4534', '#2c4868']
      const bandColors = ['#e6d5bc', '#b95340', '#486b92', '#cc9338']
      const idx = n - 4
      const base = baseColors[idx]
      const trim = trimColors[idx]
      const shutter = shutterColors[idx]

      rect(0, 0, size, size, base)
      paperPulp('#ffffff44', '#40261922', 640)

      // Layered cardstock floor tiers with subtle drop shadows and stitched seams.
      for (const y of [86, 174, 264]) {
        rect(0, y, size, 9, '#2b19152c')
        rect(0, y, size, 3.5, trim)
        stitch(10, y + 12, size - 10, y + 12, '#3d281f38', 12)
      }
      // Paper corner tabs / stitched edge borders.
      for (let y = 8; y < size - 24; y += 22) {
        rect(0, y, 12 + (y % 44 ? 5 : 0), 16, bandColors[idx])
        rect(size - (12 + (y % 44 ? 5 : 0)), y, 17, 16, bandColors[idx])
      }
      stitch(18, 10, 18, size - 20, '#ffffff66', 10)
      stitch(size - 18, 10, size - 18, size - 20, '#ffffff66', 10)

      // Scalloped die-cut roof frieze along the top edge.
      rect(0, 0, size, 14, bandColors[idx])
      for (let x = 12; x < size; x += 24) {
        c.beginPath()
        c.arc(x, 14, 11, 0, Math.PI)
        c.fillStyle = trim
        c.fill()
      }

      // Three upper rows of die-cut storybook windows.
      const cols = idx === 1 || idx === 3 ? 3 : 4
      const pointed = idx === 0 || idx === 2
      for (let row = 0; row < 3; row++) {
        const wy = 24 + row * 86
        for (let col = 0; col < cols; col++) {
          const wx = 34 + (col + 0.5) * (size - 68) / cols
          dieCutWindow(wx, wy, cols === 3 ? 40 : 30, 52, pointed && row !== 2, shutter, trim, 0.78)
        }
      }

      // Ground floor cut-paper arched doorway and side windows.
      rect(0, 356, size, 28, bandColors[idx])
      dieCutWindow(size * 0.5, 280, 56, 84, true, shutter, trim, 0.92)
      dieCutWindow(74, 290, 36, 56, false, shutter, trim, 0.72)
      dieCutWindow(size - 74, 290, 36, 56, false, shutter, trim, 0.72)

      // Soft overhanging roof shadow and foundation fold tint.
      rect(0, 0, size, 40, fade(0, 0, 0, 40, '#2a161448', '#2a161400'))
      rect(0, size - 36, size, 36, fade(0, size - 36, 0, size, '#2a161400', '#231c2e38'))
    } else if (n === 8 || n === 9) {
      // Tiles 8-9: Ornate Japanese washi pavilion facades with gold-foil asanoha lattice.
      const vermilion = n === 8
      const wallInk = vermilion ? '#f6ecd6' : '#f3e7cf'
      const beamInk = vermilion ? '#c43a29' : '#243f61'
      const accentInk = vermilion ? '#2c1c20' : '#c93c2b'
      const foilInk = '#d6a43e'

      rect(0, 0, size, size, wallInk)
      paperPulp('#ffffff5c', '#8a6b4828', 560)

      // Three tiered shoji gallery bays.
      const levels = 3
      const step = 348 / levels
      for (let lv = 0; lv < levels; lv++) {
        const y0 = lv * step + 10
        const h = step - 18
        // Horizontal lacquer-paper tie beams with soft eaves shadow.
        rect(0, y0 - 10, size, 28, fade(0, y0 - 10, 0, y0 + 18, '#26101050', '#26101000'))
        rect(0, y0 - 6, size, 10, beamInk)
        rect(0, y0 + h, size, 8, beamInk)
        rect(0, y0 - 6, size, 2, '#f2cc7299')

        const bays = lv === 2 ? 3 : 4
        const bw = (size - 32) / bays
        for (let b = 0; b < bays; b++) {
          const bx = 16 + b * bw
          // Softly glowing backlit cream vellum shoji screen.
          const glow = fade(bx, y0 + 6, bx, y0 + h - 2, '#fff5d6', '#f2bd6b')
          rect(bx + 6, y0 + 6, bw - 12, h - 8, glow)
          // Fine gold-foil asanoha geometric star lattice inside each screen.
          asanoha(bx + 7, y0 + 7, bw - 14, h - 10, lv === 2 ? 20 : 16, foilInk)
          // Crisp vermilion or indigo shoji muntin bars.
          rect(bx + 5, y0 + 5, bw - 10, 3, accentInk)
          rect(bx + 5, y0 + h - 5, bw - 10, 3, accentInk)
          rect(bx + bw * 0.5 - 1.2, y0 + 6, 2.4, h - 8, accentInk)
          rect(bx + 6, y0 + h * 0.48, bw - 12, 2.2, accentInk)
          // Timber-paper column separating bays.
          rect(bx, y0, 8, h + 6, beamInk)
          rect(bx + 1, y0, 1.5, h + 6, '#f6d88c77')
        }
        rect(size - 20, y0, 8, h + 6, beamInk)
      }
      // Folded stone-paper plinth with stitched line.
      rect(0, 356, size, 28, '#53474f')
      stitch(12, 366, size - 12, 366, '#f2e4cc77', 12)
    } else if (n === 10 || n === 11) {
      // Tiles 10-11: Open storybook and ruled-notebook paper tower walls.
      const notebook = n === 10
      rect(0, 0, size, size, fade(0, 0, size, size, notebook ? '#faf5e9' : '#f2e5cb', notebook ? '#ede3cd' : '#e2d0ad'))
      paperPulp('#ffffff66', '#8d735228', 680)

      // Delicate pale-blue ruled notebook lines and red margin rule.
      for (let y = 26; y < size - 24; y += 16) {
        strokeLine(12, y, size - 12, y, notebook ? '#6b9bc758' : '#9c836044', 1.1)
      }
      strokeLine(46, 0, 46, size, '#d94d3d88', 1.8)
      if (!notebook) strokeLine(size - 46, 0, size - 46, size, '#d94d3d66', 1.4)

      // Stitched bookbinding marks along center and edges.
      stitch(14, 10, 14, size - 10, '#8a4c3288', 12)
      stitch(size - 14, 10, size - 14, size - 10, '#8a4c3288', 12)

      // Large die-cut gothic rose window at upper center.
      const rx = size * 0.5, ry = 104, rr = 58
      c.beginPath(); c.arc(rx + 4, ry + 4, rr + 5, 0, TAU); c.fillStyle = '#331d1946'; c.fill()
      c.beginPath(); c.arc(rx, ry, rr + 4, 0, TAU); c.fillStyle = '#fff9eb'; c.fill()
      c.beginPath(); c.arc(rx, ry, rr, 0, TAU)
      const roseGlow = c.createRadialGradient(rx, ry, 6, rx, ry, rr)
      roseGlow.addColorStop(0, '#fff7d4')
      roseGlow.addColorStop(0.65, '#f4b856')
      roseGlow.addColorStop(1, '#c84b36')
      c.fillStyle = roseGlow
      c.fill()
      // Cut-paper rose window radial spokes and concentric rings.
      c.strokeStyle = '#fff8e8'
      c.lineWidth = 3.2
      for (let k = 0; k < 12; k++) {
        const a = k * TAU / 12
        strokeLine(rx, ry, rx + Math.cos(a) * rr, ry + Math.sin(a) * rr, '#fff6e0', 2.4)
      }
      c.beginPath(); c.arc(rx, ry, rr * 0.56, 0, TAU); c.strokeStyle = '#fff6e0'; c.lineWidth = 3; c.stroke()
      c.beginPath(); c.arc(rx, ry, rr * 0.24, 0, TAU); c.strokeStyle = '#fff6e0'; c.lineWidth = 2.6; c.stroke()

      // Deckled layered paper arches below the rose window.
      for (let col = 0; col < 3; col++) {
        const ax = 82 + col * 110
        dieCutWindow(ax, 194, 48, 134, true, notebook ? '#38638c' : '#b83c2c', '#fffaf0', 0.85)
      }
      // Subtle center crease shadow down the storybook page.
      rect(size * 0.5 - 8, 0, 16, size, fade(size * 0.5 - 8, 0, size * 0.5 + 8, 0, '#5a3d2800', '#5a3d2828'))
    } else if (n === 12) {
      // Tile 12: Vermilion-red accordion-pleated paper roof with crisp bright-and-shaded stripes.
      rect(0, 0, size, size, '#c73425')
      const pleats = 16
      const step = size / pleats
      for (let i = 0; i < pleats; i++) {
        const x = i * step
        const g = i % 2 === 0
          ? fade(x, 0, x + step, 0, '#f26247', '#d13c2a')
          : fade(x, 0, x + step, 0, '#8d1d16', '#b82d20')
        rect(x, 0, step + 1, size, g)
        strokeLine(x, 0, x, size, i % 2 === 0 ? '#ffe5ccaa' : '#5e110d66', 1.6)
      }
      // Overlapping paper sheet course shadows.
      for (let y = 64; y < size; y += 64) {
        rect(0, y, size, 7, '#4a100c36')
        strokeLine(0, y, size, y, '#ffd8ba77', 1.3)
      }
      paperPulp('#ffdfcc33', '#520f0b33', 420)
    } else if (n === 13) {
      // Tile 13: Indigo-blue pleated fan-tile washi roof with delicate gold-foil edge lines.
      rect(0, 0, size, size, '#1d3c5e')
      const rad = 28
      for (let row = -1; row <= Math.ceil(size / 26) + 1; row++) {
        const cy = row * 26
        const shift = (row % 2) * rad
        for (let col = -1; col <= Math.ceil(size / (rad * 2)) + 1; col++) {
          const cx = col * rad * 2 + shift
          c.beginPath()
          c.arc(cx, cy, rad, 0, Math.PI)
          c.closePath()
          c.fillStyle = (row + col) % 2 === 0 ? '#274f7a' : '#1f4268'
          c.fill()
          // Pleated fan ribs radiating across each scallop.
          for (let k = 1; k < 6; k++) {
            const a = k * Math.PI / 6
            strokeLine(cx, cy, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, '#13284266', 1.1)
          }
          // Crisp gold-foil rim accent along the scallop edge.
          c.beginPath()
          c.arc(cx, cy, rad, 0.08, Math.PI - 0.08)
          c.strokeStyle = '#f2cc70cc'
          c.lineWidth = 2.1
          c.stroke()
        }
      }
      paperPulp('#a9c8e624', '#0b182940', 380)
    } else if (n === 14) {
      // Tile 14: Saffron-gold origami diamond-tessellated paper roof.
      rect(0, 0, size, size, '#dfa236')
      const dx = 48, dy = 48
      for (let row = -1; row <= size / dy + 1; row++) {
        for (let col = -1; col <= size / dx + 1; col++) {
          const cx = col * dx + (row % 2 ? dx * 0.5 : 0)
          const cy = row * dy
          const top: [number, number] = [cx, cy - dy * 0.5]
          const right: [number, number] = [cx + dx * 0.5, cy]
          const bot: [number, number] = [cx, cy + dy * 0.5]
          const left: [number, number] = [cx - dx * 0.5, cy]
          // Four folded diamond facets per pyramid.
          const facets: Array<[[number, number], [number, number], string]> = [
            [top, right, '#ffd670'],
            [right, bot, '#c78322'],
            [bot, left, '#b06d1b'],
            [left, top, '#f4bc4c'],
          ]
          for (const [p0, p1, fill] of facets) {
            c.beginPath()
            c.moveTo(cx, cy); c.lineTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1])
            c.closePath()
            c.fillStyle = fill
            c.fill()
          }
          strokeLine(top[0], top[1], bot[0], bot[1], '#fff7d499', 1.2)
          strokeLine(left[0], left[1], right[0], right[1], '#fff7d488', 1.1)
        }
      }
      paperPulp('#fff3c444', '#75461032', 420)
    } else {
      // Tile 15: Red-and-cream striped craft-paper awning and pop-up bridge lattice texture.
      const stripes = 12
      const sw = size / stripes
      for (let i = 0; i < stripes; i++) {
        const x = i * sw
        const red = i % 2 === 0
        rect(x, 0, sw + 1, size, red
          ? fade(x, 0, x + sw, 0, '#e24a38', '#c02f22')
          : fade(x, 0, x + sw, 0, '#fff7e6', '#ebd9bd'))
        strokeLine(x, 0, x, size, red ? '#6b181244' : '#ffffffaa', 1.4)
      }
      // Horizontal stitched border trim and cut-paper diamond truss band across the center.
      rect(0, size * 0.36, size, size * 0.28, '#f8eed9eb')
      for (let x = 0; x < size; x += 48) {
        c.beginPath()
        c.moveTo(x + 24, size * 0.39)
        c.lineTo(x + 42, size * 0.5)
        c.lineTo(x + 24, size * 0.61)
        c.lineTo(x + 6, size * 0.5)
        c.closePath()
        c.fillStyle = '#b93124'
        c.fill()
        c.strokeStyle = '#fff5dc'
        c.lineWidth = 2.4
        c.stroke()
      }
      stitch(6, size * 0.36 + 5, size - 6, size * 0.36 + 5, '#b83226aa', 10)
      stitch(6, size * 0.64 - 5, size - 6, size * 0.64 - 5, '#b83226aa', 10)
      paperPulp('#ffffff44', '#5c261c22', 420)
    }

    c.restore()
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Batched papercraft geometry builder using the 4x4 procedural washi atlas.
// Only the browser paints the canvas; geometry tests run cleanly in Node.
export class Origami {
  private material = new MeshLambertMaterial({
    map: typeof document === 'undefined' ? null : paint(),
    vertexColors: true,
    side: DoubleSide,
  })
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  // Push one textured vertex into a specific 4x4 atlas tile with crisp inset padding.
  private v(tile: number, p: P, u: number, v: number, light: number, r = 1, g = 1, b = 1) {
    this.xyz.push(p[0], p[1], p[2])
    this.uv.push(
      (tile % 4 + 0.01 + 0.98 * u) / 4,
      1 - (Math.floor(tile / 4) + 0.01 + 0.98 * v) / 4,
    )
    this.rgb.push(light * r, light * g, light * b)
  }

  triTile(
    tile: number, a: P, b: P, c: P,
    ua = 0, va = 1, ub = 1, vb = 1, uc = 0.5, vc = 0,
    la = 1, lb = la, lc = la,
    r = 1, g = 1, bl = 1,
  ) {
    this.v(tile, a, ua, va, la, r, g, bl)
    this.v(tile, b, ub, vb, lb, r, g, bl)
    this.v(tile, c, uc, vc, lc, r, g, bl)
  }

  quadTile(
    tile: number, a: P, b: P, c: P, d: P,
    low = 0.9, high = 1.08,
    r = 1, g = 1, bl = 1,
  ) {
    this.v(tile, a, 0, 1, low, r, g, bl)
    this.v(tile, b, 1, 1, low, r, g, bl)
    this.v(tile, c, 1, 0, high, r, g, bl)
    this.v(tile, c, 1, 0, high, r, g, bl)
    this.v(tile, d, 0, 0, high, r, g, bl)
    this.v(tile, a, 0, 1, low, r, g, bl)
  }

  // Build a crisp faceted origami mountain pyramid with balanced non-pinched UVs,
  // a protruding zigzag folded-paper snow collar, optional twin shoulder, and skirt buttresses.
  mountain(p: P, r: number, h: number, seed: number, paperTile: number, sides = 6, broad = false) {
    const n = Math.max(4, Math.min(8, Math.round(sides)))
    const spin = seed * 2.13
    const apex: P = add(p, Math.cos(spin) * r * 0.12, h, Math.sin(spin) * r * 0.12)
    const baseY = p[1] - 2.2
    const hasSnow = h >= 58
    const snowRatio = h > 95 ? 0.68 : 0.74

    const baseRing: P[] = []
    const midRing: P[] = []

    for (let i = 0; i < n; i++) {
      const a = spin + (i * TAU) / n
      const ridgeOut = i % 2 === 0 ? 1.12 : 0.84
      const jitter = 0.92 + 0.14 * Math.sin(seed * 7.3 + i * 2.7)
      const br = r * ridgeOut * jitter
      baseRing.push([p[0] + Math.cos(a) * br, baseY, p[2] + Math.sin(a) * br])

      // Zig-zag mid crease ring bows outward on mountain ridges and inward on valleys.
      const midFrac = 0.45 + 0.08 * Math.sin(seed * 4.1 + i * 3.1)
      const mr = br * (i % 2 === 0 ? 0.62 : 0.48)
      const ma = a + (i % 2 === 0 ? 0.07 : -0.07)
      midRing.push([
        p[0] + Math.cos(ma) * mr + (apex[0] - p[0]) * 0.36,
        p[1] + h * midFrac,
        p[2] + Math.sin(ma) * mr + (apex[2] - p[2]) * 0.36,
      ])
    }

    // Build full continuous mountain faces with crisp non-pinched triangular UVs.
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const lit = i % 2 === 0
      const shadeLo = lit ? 0.96 : 0.74
      const shadeHi = lit ? 1.12 : 0.86

      // Lower folded skirt split diagonally into two symmetric UV triangles.
      this.triTile(
        paperTile, baseRing[i], baseRing[j], midRing[i],
        0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
        shadeLo, shadeLo * 0.94, shadeHi,
      )
      this.triTile(
        paperTile, baseRing[j], midRing[j], midRing[i],
        0.5, 0.98, 0.95, 0.04, 0.05, 0.04,
        shadeLo * 0.92, shadeHi * 0.96, shadeHi,
      )

      // Upper mountain body rising cleanly to apex with zero radial UV pinching.
      this.triTile(
        paperTile, midRing[i], midRing[j], apex,
        0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
        shadeHi * 0.96, shadeHi * 0.88, shadeHi * 1.06,
      )
    }

    // Separate protruding zigzag folded-paper snow collar draped over tall summits.
    if (hasSnow) {
      const capApex: P = add(apex, 0, Math.max(0.8, h * 0.014), 0)
      const collarPts: P[] = []
      const innerPts: P[] = []
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const aRidge = spin + (i * TAU) / n
        const aMid = aRidge + TAU / (n * 2)
        // Interpolate along the midRing -> apex edge for accurate protrusion over the mountain face.
        const tLow = Math.max(0.18, Math.min(0.76, (snowRatio - 0.10 - 0.45) / 0.55))
        const tHigh = Math.max(0.28, Math.min(0.86, (snowRatio + 0.06 - 0.45) / 0.55))

        const ridgeInner: P = [
          midRing[i][0] + (apex[0] - midRing[i][0]) * tLow,
          midRing[i][1] + (apex[1] - midRing[i][1]) * tLow,
          midRing[i][2] + (apex[2] - midRing[i][2]) * tLow,
        ]
        const valleyMid: P = [
          (midRing[i][0] + midRing[j][0]) * 0.5,
          (midRing[i][1] + midRing[j][1]) * 0.5,
          (midRing[i][2] + midRing[j][2]) * 0.5,
        ]
        const valleyInner: P = [
          valleyMid[0] + (apex[0] - valleyMid[0]) * tHigh,
          valleyMid[1] + (apex[1] - valleyMid[1]) * tHigh,
          valleyMid[2] + (apex[2] - valleyMid[2]) * tHigh,
        ]

        const outLow = Math.max(1.4, r * 0.062)
        const outHigh = Math.max(0.95, r * 0.042)
        collarPts.push(
          [ridgeInner[0] + Math.cos(aRidge) * outLow, ridgeInner[1] - h * 0.015, ridgeInner[2] + Math.sin(aRidge) * outLow],
          [valleyInner[0] + Math.cos(aMid) * outHigh, valleyInner[1], valleyInner[2] + Math.sin(aMid) * outHigh],
        )
        innerPts.push(ridgeInner, valleyInner)
      }

      const m = collarPts.length
      for (let k = 0; k < m; k++) {
        const next = (k + 1) % m
        const capShade = k % 2 === 0 ? 1.18 : 0.94
        // Crisp white folded cotton-paper snow facet (tile 0).
        this.triTile(
          0, collarPts[k], collarPts[next], capApex,
          0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
          capShade * 0.96, capShade * 0.92, capShade,
        )
        // Subtle shadowed paper-thickness lip tucked beneath the zigzag collar edge.
        this.triTile(
          0, innerPts[k], collarPts[next], collarPts[k],
          0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
          0.62, 0.66, 0.64,
        )
        this.triTile(
          0, innerPts[k], innerPts[next], collarPts[next],
          0.5, 0.98, 0.95, 0.04, 0.05, 0.04,
          0.6, 0.6, 0.66,
        )
      }
    }

    // Add an asymmetric broad folded shoulder sub-peak on varied/broad peaks to break cone monotony.
    if (broad || (h > 80 && Math.floor(Math.abs(seed * 7)) % 3 === 1)) {
      const sa = spin + 1.15
      const sDist = r * 0.52
      const sr = r * 0.58
      const sh = h * (broad ? 0.68 : 0.56)
      const sp: P = [p[0] + Math.cos(sa) * sDist, p[1], p[2] + Math.sin(sa) * sDist]
      const sApex: P = [sp[0] + Math.cos(sa) * sr * 0.14, p[1] + sh, sp[2] + Math.sin(sa) * sr * 0.14]
      const sn = 5
      for (let i = 0; i < sn; i++) {
        const a0 = sa + (i * TAU) / sn
        const a1 = sa + ((i + 1) * TAU) / sn
        const b0: P = [sp[0] + Math.cos(a0) * sr, baseY, sp[2] + Math.sin(a0) * sr]
        const b1: P = [sp[0] + Math.cos(a1) * sr, baseY, sp[2] + Math.sin(a1) * sr]
        const shd = i % 2 === 0 ? 1.06 : 0.8
        this.triTile(
          paperTile, b0, b1, sApex,
          0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
          shd * 0.88, shd * 0.84, shd * 1.08,
        )
      }
    }

    // Add two or three faceted triangular buttress folds around the lower mountain skirt.
    const buttresses = h > 65 ? 3 : 2
    for (let k = 0; k < buttresses; k++) {
      const a = spin + k * (TAU / buttresses) + 0.55
      const bh = h * (0.34 + 0.14 * ((k + Math.floor(Math.abs(seed * 5))) % 2))
      const dist = r * 0.62
      const bw = r * 0.42
      const peak = radial(p, dist * 0.72, bh, a)
      const tip = radial(p, dist + bw * 0.75, baseY, a)
      const left = radial(p, dist * 0.82, baseY, a - 0.56)
      const right = radial(p, dist * 0.82, baseY, a + 0.56)
      const back = radial(p, dist * 0.25, baseY, a)
      const bTile = k % 2 === 0 ? paperTile : (paperTile === 2 ? 0 : 1)
      this.triTile(bTile, left, tip, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.98, 1.05, 1.12)
      this.triTile(bTile, tip, right, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.78, 0.74, 0.88)
      this.triTile(bTile, right, back, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.82, 0.76, 0.92)
      this.triTile(bTile, back, left, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.94, 0.88, 1.04)
    }
  }

  // Broad stepped Origami Mesa / Folded Paper Terrace with flat folded top
  // capable of hosting pop-up paper villages, miniature pagodas or origami pine groves.
  plateau(p: P, r: number, h: number, paperTile: number, capTile: number, sides = 6) {
    const n = Math.max(5, Math.min(8, Math.round(sides)))
    const baseY = p[1] - 2.2
    const stepY = p[1] + h * 0.56
    const topY = p[1] + h
    const spin = (p[0] * 0.03 + p[2] * 0.02) % TAU

    const rBase: P[] = []
    const rStepOut: P[] = []
    const rStepIn: P[] = []
    const rTop: P[] = []
    const rRim: P[] = []

    for (let i = 0; i < n; i++) {
      const a = spin + (i * TAU) / n
      const aspect = i % 2 === 0 ? 1.08 : 0.92
      const br = r * aspect
      rBase.push([p[0] + Math.cos(a) * br * 1.05, baseY, p[2] + Math.sin(a) * br * 1.05])
      rStepOut.push([p[0] + Math.cos(a) * br * 0.9, stepY, p[2] + Math.sin(a) * br * 0.9])
      rStepIn.push([p[0] + Math.cos(a) * br * 0.78, stepY + h * 0.03, p[2] + Math.sin(a) * br * 0.78])
      rTop.push([p[0] + Math.cos(a) * br * 0.7, topY - h * 0.02, p[2] + Math.sin(a) * br * 0.7])
      rRim.push([p[0] + Math.cos(a) * br * 0.74, topY, p[2] + Math.sin(a) * br * 0.74])
    }

    const topCenter: P = [p[0], topY + h * 0.015, p[2]]
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const lit = i % 2 === 0
      const lo = lit ? 0.94 : 0.74
      const hi = lit ? 1.08 : 0.86

      // Lower folded cardstock terrace skirt.
      this.quadTile(paperTile, rBase[i], rBase[j], rStepOut[j], rStepOut[i], lo, hi)
      // Mid-terrace folded horizontal step ledge.
      this.quadTile(capTile, rStepOut[i], rStepOut[j], rStepIn[j], rStepIn[i], 0.96, 1.08)
      // Upper stepped mesa wall.
      this.quadTile(paperTile, rStepIn[i], rStepIn[j], rTop[j], rTop[i], lo * 0.96, hi * 1.02)
      // Subtle protruding upper folded paper cornice lip.
      this.quadTile(capTile, rTop[i], rTop[j], rRim[j], rRim[i], 0.86, 1.04)
      // Flat faceted folded paper tabletop cap.
      this.triTile(
        capTile, rRim[i], rRim[j], topCenter,
        0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
        lit ? 1.08 : 0.96, lit ? 1.02 : 0.92, 1.06,
      )
    }

    // Three crisp triangular origami fold gussets bracing the mesa skirt.
    for (let k = 0; k < 3; k++) {
      const a = spin + k * (TAU / 3) + 0.4
      const peak = radial(p, r * 0.84, h * 0.44, a)
      const tip = radial(p, r * 1.24, baseY, a)
      const left = radial(p, r * 0.98, baseY, a - 0.38)
      const right = radial(p, r * 0.98, baseY, a + 0.38)
      this.triTile(capTile, left, tip, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.96, 1.04, 1.1)
      this.triTile(capTile, tip, right, peak, 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, 0.78, 0.74, 0.88)
    }
  }

  // Wide Accordion-Pleated Paper-Fan Hill / Folded Horizon Ridge with broad
  // undulating multi-shouldered crest to break up narrow triangular silhouettes.
  fanRidge(p: P, w: number, h: number, d: number, yaw: number, paperTile: number) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const loc = (x: number, y: number, z: number): P => add(p, x * cs - z * sn, y, x * sn + z * cs)
    const pleats = 10
    const hw = w * 0.5
    const hd = d * 0.5
    const baseY = -2.2

    const spine: P[] = []
    const frontFoot: P[] = []
    const backFoot: P[] = []

    for (let i = 0; i <= pleats; i++) {
      const t = i / pleats
      const u = t * 2 - 1 // -1 .. +1
      // Broad twin-shoulder fan envelope with gently curved top instead of a sharp spike.
      const envelope = Math.pow(Math.max(0, 1 - u * u), 0.38)
      const undulate = 0.88 + 0.14 * Math.cos(u * Math.PI * 1.65)
      const pleatCrest = i === 0 || i === pleats ? 0 : (i % 2 === 1 ? 1.03 : 0.93)
      const ridgeH = i === 0 || i === pleats ? baseY : h * envelope * undulate * pleatCrest
      const zigZ = i === 0 || i === pleats ? 0 : (i % 2 === 0 ? hd * 0.24 : -hd * 0.24)
      const footSpread = hd * (0.45 + 0.55 * envelope)
      const x = u * hw

      spine.push(loc(x, ridgeH, zigZ))
      frontFoot.push(loc(x, baseY, footSpread + (i % 2 === 0 ? hd * 0.22 : -hd * 0.12)))
      backFoot.push(loc(x, baseY, -footSpread - (i % 2 === 0 ? -hd * 0.12 : hd * 0.22)))
    }

    for (let i = 0; i < pleats; i++) {
      const lit = i % 2 === 0
      const fShade = lit ? 1.12 : 0.76
      const bShade = lit ? 0.8 : 1.06
      // Front accordion fan panels with crisp non-pinched triangular UVs.
      this.triTile(
        paperTile, frontFoot[i], frontFoot[i + 1], spine[i],
        0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
        fShade * 0.86, fShade * 0.9, fShade * 1.04,
      )
      this.triTile(
        paperTile, frontFoot[i + 1], spine[i + 1], spine[i],
        0.5, 0.98, 0.95, 0.04, 0.05, 0.04,
        fShade * 0.9, fShade * 1.06, fShade * 1.02,
      )
      // Back accordion fan panels.
      this.triTile(
        paperTile, backFoot[i + 1], backFoot[i], spine[i + 1],
        0.05, 0.98, 0.95, 0.98, 0.5, 0.04,
        bShade * 0.84, bShade * 0.88, bShade,
      )
      this.triTile(
        paperTile, backFoot[i], spine[i], spine[i + 1],
        0.5, 0.98, 0.95, 0.04, 0.05, 0.04,
        bShade * 0.88, bShade, bShade * 1.02,
      )
    }

    // Crisp folded end skirts closing both tips of the paper fan.
    this.triTile(paperTile, frontFoot[0], spine[0], backFoot[0], 0.05, 0.98, 0.5, 0.04, 0.95, 0.98, 0.88, 0.96, 0.82)
    this.triTile(paperTile, backFoot[pleats], spine[pleats], frontFoot[pleats], 0.05, 0.98, 0.5, 0.04, 0.95, 0.98, 0.82, 0.96, 0.88)
  }

  // Build an accordion-folded terraced card-stock hill with crisp zigzag pleats.
  hill(p: P, rx: number, h: number, rz: number, yaw: number, paperTile: number) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const loc = (x: number, y: number, z: number): P => add(p, x * cs - z * sn, y, x * sn + z * cs)
    const pleats = 6
    const baseY = -2.0

    const spine: P[] = []
    const frontFoot: P[] = []
    const backFoot: P[] = []

    for (let i = 0; i <= pleats; i++) {
      const t = i / pleats
      const u = t * 2 - 1
      const arch = Math.max(0, 1 - u * u)
      const zig = i === 0 || i === pleats ? 0 : (i % 2 === 0 ? 0.15 : -0.15)
      const ridgeH = Math.max(baseY, h * Math.pow(arch, 0.65) * (i % 2 === 1 ? 1.06 : 0.84))
      const x = u * rx
      const spread = rz * (0.35 + 0.65 * Math.sqrt(Math.max(0, arch)))
      spine.push(loc(x, ridgeH, zig * rz))
      frontFoot.push(loc(x, baseY, spread + (i % 2 ? rz * 0.16 : -rz * 0.08)))
      backFoot.push(loc(x, baseY, -spread - (i % 2 ? rz * 0.08 : -rz * 0.14)))
    }

    for (let i = 0; i < pleats; i++) {
      const lit = i % 2 === 0
      const fShade = lit ? 1.1 : 0.78
      const bShade = lit ? 0.82 : 1.04
      // Front accordion slope with clean non-pinched UVs.
      this.triTile(paperTile, frontFoot[i], frontFoot[i + 1], spine[i], 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, fShade * 0.86, fShade * 0.9, fShade)
      this.triTile(paperTile, frontFoot[i + 1], spine[i + 1], spine[i], 0.5, 0.98, 0.95, 0.04, 0.05, 0.04, fShade * 0.9, fShade * 1.04, fShade)
      // Back accordion slope.
      this.triTile(paperTile, backFoot[i + 1], backFoot[i], spine[i + 1], 0.05, 0.98, 0.95, 0.98, 0.5, 0.04, bShade * 0.85, bShade * 0.88, bShade)
      this.triTile(paperTile, backFoot[i], spine[i], spine[i + 1], 0.5, 0.98, 0.95, 0.04, 0.05, 0.04, bShade * 0.88, bShade, bShade)
    }

    // Crisp folded paper skirt cap closing both ends cleanly.
    this.triTile(paperTile, frontFoot[0], spine[0], backFoot[0], 0.05, 0.98, 0.5, 0.04, 0.95, 0.98, 0.88, 0.96, 0.82)
    this.triTile(paperTile, backFoot[pleats], spine[pleats], frontFoot[pleats], 0.05, 0.98, 0.5, 0.04, 0.95, 0.98, 0.82, 0.96, 0.88)
  }

  // Build a crisp pop-up paper townhouse, storybook tower or washi pagoda
  // with overhanging pleated paper roof and visible triangular side folds.
  building(at: At, w: number, d: number, h: number, style: number, rise: number, roofTile: number) {
    const hw = w * 0.5
    const hd = d * 0.5
    const wallTile = 4 + ((style % 8) + 8) % 8
    const sideTile = wallTile === 10 || wallTile === 11 ? wallTile : 4 + ((wallTile - 4 + 1) % 6)
    const rTile = 12 + ((roofTile % 4) + 4) % 4

    // Four vertical cardstock walls with distinct corner light contrast.
    this.quadTile(wallTile, at(-hw, 0, hd), at(hw, 0, hd), at(hw, h, hd), at(-hw, h, hd), 0.96, 1.08)
    this.quadTile(wallTile, at(hw, 0, -hd), at(-hw, 0, -hd), at(-hw, h, -hd), at(hw, h, -hd), 0.78, 0.9)
    this.quadTile(sideTile, at(hw, 0, hd), at(hw, 0, -hd), at(hw, h, -hd), at(hw, h, hd), 0.84, 0.96)
    this.quadTile(sideTile, at(-hw, 0, -hd), at(-hw, 0, hd), at(-hw, h, hd), at(-hw, h, -hd), 0.9, 1.02)

    // Overhanging folded paper roof with crisp upturned eaves and gable side folds.
    const ox = hw + Math.min(2.2, w * 0.13)
    const oz = hd + Math.min(2.2, d * 0.14)
    const eaveLift = Math.min(1.1, rise * 0.16)
    const ridgeX = hw * 0.56
    const peakL = at(-ridgeX, h + rise, 0)
    const peakR = at(ridgeX, h + rise, 0)
    const eFL = at(-ox, h - 0.35 + eaveLift, oz)
    const eFR = at(ox, h - 0.35 + eaveLift, oz)
    const eBL = at(-ox, h - 0.35 + eaveLift, -oz)
    const eBR = at(ox, h - 0.35 + eaveLift, -oz)

    // Front and back pleated roof slopes split along a crisp ridge crease.
    this.quadTile(rTile, eFL, eFR, peakR, peakL, 0.98, 1.14)
    this.quadTile(rTile, eBR, eBL, peakL, peakR, 0.76, 0.92)
    // Triangular folded side hips.
    this.triTile(rTile, eFR, eBR, peakR, 0, 1, 1, 1, 0.5, 0, 0.84, 0.8, 0.96)
    this.triTile(rTile, eBL, eFL, peakL, 0, 1, 1, 1, 0.5, 0, 0.94, 0.98, 1.08)

    // Pop-up paper side fold gussets anchoring the building like a real pop-up book tab.
    const tabW = Math.min(2.6, w * 0.18)
    const tabH = Math.min(h * 0.52, 8.5)
    for (const sign of [-1, 1]) {
      const foot = at(sign * (hw + tabW), 0, 0)
      const wallBot = at(sign * hw, 0, sign * hd * 0.25)
      const wallTop = at(sign * hw, tabH, 0)
      this.triTile(0, foot, wallBot, wallTop, 0, 1, 1, 1, 0.5, 0, 0.95, 0.82, 1.06)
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
    mesh.name = 'Origami craft'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
