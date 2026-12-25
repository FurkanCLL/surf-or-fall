import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial,
} from 'three'
import { createCanvasAtlas, type AtlasRng } from '../../world/env/atlas'
import { add, TAU, type Landscape, type P } from '../../world/env/kit'

export type At = (x: number, y: number, z: number) => P

// Classic vibrant molded ABS LEGO toy-box palette.
export const lego = {
  red: 0xd92323,
  darkRed: 0x99181c,
  yellow: 0xffd000,
  gold: 0xf5b31a,
  blue: 0x006cb7,
  darkBlue: 0x16396b,
  azur: 0x2fb3cc,
  green: 0x23a440,
  lime: 0x8cc63f,
  darkGreen: 0x186e33,
  sandGreen: 0x73a88a,
  white: 0xf7f7f2,
  cream: 0xf4ebd0,
  lightGray: 0xa4aab0,
  darkGray: 0x626a72,
  tan: 0xe6cb94,
  darkTan: 0xb89660,
  orange: 0xf57c1f,
  brown: 0x6e3e1e,
  darkBrown: 0x452613,
  black: 0x232930,
  coral: 0xf05d5e,
  glowYellow: 0xffe472,
  glowOrange: 0xff9a2e,
  glowCyan: 0x6ef2ff,
} as const

// Paint one tile of the 4x4 (1536x1536) crisp molded LEGO brick & tile atlas.
// 0: Red bricks         1: Yellow bricks       2: Royal Blue bricks    3: White/Gray bricks
// 4: Green bricks       5: Bright Orange brick 6: White Molded Windows 7: Yellow Windows + Shutters
// 8: Sand-Green Windows 9: Bakery Shopfront   10: Fire Station Garage 11: Racing/Harbor Banner
// 12: Gray Castle Stone 13: Yellow Castle Wall 14: Green Stud Plate   15: Neutral Ribbed Roof Slopes
function paintBrickTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  index: number,
  rand: AtlasRng,
) {
  const rect = (rx: number, ry: number, rw: number, rh: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    ctx.fillRect(x + rx, y + ry, rw, rh)
  }

  // Draw crisp stacked running-bond LEGO ABS bricks with molded edge highlights.
  const brickCourses = (
    base: string,
    hi: string,
    lo: string,
    rows = 8,
    cols = 4,
    vary = false,
  ) => {
    rect(0, 0, size, size, base)
    const rh = size / rows
    const cw = size / cols
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * cw * 0.5
      const by = r * rh
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + shift
        if (vary) {
          const delta = rand(-0.06, 0.06)
          rect(bx + 2, by + 2, cw - 4, rh - 4, delta > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(18,22,30,0.08)')
        }
        // Top glossy ABS bevel catchlight.
        rect(bx + 2, by + 2, cw - 4, Math.max(2.5, rh * 0.14), hi)
        // Bottom molded shadow edge.
        rect(bx + 2, by + rh - Math.max(3, rh * 0.14), cw - 4, Math.max(3, rh * 0.14), lo)
        // Crisp vertical brick joint seam.
        rect(bx, by, 2.6, rh, 'rgba(18,24,32,0.46)')
        rect(bx + 2.6, by + 2, 1.5, rh - 4, 'rgba(255,255,255,0.20)')
      }
      // Crisp horizontal brick course seam.
      rect(0, by, size, 2.6, 'rgba(18,24,32,0.50)')
    }
    // Subtle glossy plastic diagonal sheen across the tile.
    const sheen = ctx.createLinearGradient(x, y, x + size, y + size)
    sheen.addColorStop(0, 'rgba(255,255,255,0.11)')
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)')
    sheen.addColorStop(1, 'rgba(12,18,28,0.08)')
    rect(0, 0, size, size, sheen)
  }

  // Draw a classic molded LEGO window frame with reflective sky-blue glass and diagonal gloss.
  const legoWindow = (
    wx: number, wy: number, ww: number, wh: number,
    frameCol: string, shutterCol?: string, flowerCol?: string,
  ) => {
    if (shutterCol) {
      const sw = ww * 0.34
      for (const sx of [wx - sw - 3, wx + ww + 3]) {
        rect(sx, wy + 2, sw, wh - 4, shutterCol)
        rect(sx + 2, wy + 4, sw - 4, 3, 'rgba(255,255,255,0.28)')
        for (let i = 0; i < 5; i++) {
          rect(sx + 4, wy + 11 + i * ((wh - 20) / 5), sw - 8, 3, 'rgba(14,20,30,0.26)')
        }
        ctx.strokeStyle = 'rgba(18,24,32,0.42)'
        ctx.lineWidth = 2
        ctx.strokeRect(x + sx, y + wy + 2, sw, wh - 4)
      }
    }
    // Outer molded recess shadow + thick white plastic frame.
    rect(wx - 3, wy - 3, ww + 6, wh + 6, 'rgba(16,22,32,0.34)')
    rect(wx, wy, ww, wh, frameCol)
    // Glossy sky-blue glazed pane.
    const pad = Math.max(7, ww * 0.11)
    const gx = wx + pad, gy = wy + pad, gw = ww - pad * 2, gh = wh - pad * 2
    const glass = ctx.createLinearGradient(x + gx, y + gy, x + gx + gw, y + gy + gh)
    glass.addColorStop(0, '#a8ecff')
    glass.addColorStop(0.5, '#4eb8e8')
    glass.addColorStop(1, '#2672a8')
    rect(gx, gy, gw, gh, glass)
    // Crisp white diagonal toy-glass specular reflection streak.
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + gx, y + gy, gw, gh)
    ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.52)'
    ctx.beginPath()
    ctx.moveTo(x + gx + gw * 0.12, y + gy)
    ctx.lineTo(x + gx + gw * 0.38, y + gy)
    ctx.lineTo(x + gx - gw * 0.04, y + gy + gh)
    ctx.lineTo(x + gx - gw * 0.28, y + gy + gh)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.28)'
    ctx.beginPath()
    ctx.moveTo(x + gx + gw * 0.52, y + gy)
    ctx.lineTo(x + gx + gw * 0.64, y + gy)
    ctx.lineTo(x + gx + gw * 0.22, y + gy + gh)
    ctx.lineTo(x + gx + gw * 0.10, y + gy + gh)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    // Classic 4-pane plastic muntin cross.
    const bar = Math.max(4, ww * 0.06)
    rect(wx + ww * 0.5 - bar * 0.5, gy, bar, gh, frameCol)
    rect(gx, wy + wh * 0.5 - bar * 0.5, gw, bar, frameCol)
    // Protruding brick windowsill.
    rect(wx - 5, wy + wh, ww + 10, 9, frameCol)
    rect(wx - 5, wy + wh + 7, ww + 10, 4, 'rgba(18,24,32,0.34)')
    if (flowerCol) {
      rect(wx + 4, wy + wh - 6, ww - 8, 9, '#b85328')
      for (let i = 0; i < 4; i++) {
        const fx = wx + 12 + i * ((ww - 24) / 3)
        ctx.fillStyle = '#23a440'
        ctx.beginPath()
        ctx.arc(x + fx, y + wy + wh - 9, 6, 0, TAU)
        ctx.fill()
        ctx.fillStyle = i % 2 === 0 ? flowerCol : '#ffd000'
        ctx.beginPath()
        ctx.arc(x + fx, y + wy + wh - 12, 4.2, 0, TAU)
        ctx.fill()
      }
    }
  }

  // Draw an arched castle masonry window with gothic black lattice.
  const castleArch = (cx: number, topY: number, w: number, h: number, lit: boolean) => {
    const r = w * 0.5
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(x + cx - r, y + topY + h)
    ctx.lineTo(x + cx - r, y + topY + r)
    ctx.arc(x + cx, y + topY + r, r, Math.PI, 0)
    ctx.lineTo(x + cx + r, y + topY + h)
    ctx.closePath()
    ctx.fillStyle = lit ? '#ffdf6b' : '#1b2430'
    ctx.fill()
    ctx.strokeStyle = '#333b46'
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.clip()
    // Classic LEGO black lattice bars inside the arch.
    ctx.strokeStyle = '#232930'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + cx, y + topY)
    ctx.lineTo(x + cx, y + topY + h)
    ctx.moveTo(x + cx - r, y + topY + h * 0.45)
    ctx.lineTo(x + cx + r, y + topY + h * 0.45)
    ctx.moveTo(x + cx - r, y + topY + h * 0.75)
    ctx.lineTo(x + cx + r, y + topY + h * 0.75)
    ctx.stroke()
    ctx.restore()
  }

  switch (index) {
    case 0:
      brickCourses('#d92323', 'rgba(255,220,210,0.34)', 'rgba(96,10,12,0.36)', 8, 4, true)
      break
    case 1:
      brickCourses('#ffd000', 'rgba(255,252,220,0.44)', 'rgba(148,104,0,0.34)', 8, 4, true)
      break
    case 2:
      brickCourses('#006cb7', 'rgba(180,232,255,0.34)', 'rgba(8,36,78,0.40)', 8, 4, true)
      break
    case 3:
      brickCourses('#f2f3ee', 'rgba(255,255,255,0.56)', 'rgba(116,124,134,0.28)', 8, 4, true)
      break
    case 4:
      brickCourses('#23a440', 'rgba(195,255,190,0.32)', 'rgba(12,72,26,0.38)', 8, 4, true)
      break
    case 5: {
      // Sleek Modern LEGO Skyscraper / Police HQ Curtain Wall: crisp white/blue brick piers
      // framing glossy reflective sky-blue LEGO window panels!
      brickCourses('#e8ecf0', 'rgba(255,255,255,0.56)', 'rgba(84,96,112,0.30)', 10, 4)
      rect(0, size * 0.46, size, 14, '#006cb7')
      rect(0, size * 0.46 + 14, size, 5, '#ffd000')
      for (const wy of [size * 0.08, size * 0.57]) {
        for (const wx of [size * 0.08, size * 0.39, size * 0.70]) {
          legoWindow(wx, wy, size * 0.22, size * 0.31, '#f7f7f2')
        }
      }
      break
    }
    case 6: {
      // Classic LEGO White Modular Townhouse Wall with Sky-Blue Windows & Red Flowerboxes.
      brickCourses('#f4f4ef', 'rgba(255,255,255,0.52)', 'rgba(120,128,136,0.25)', 10, 4)
      rect(0, size * 0.48, size, 12, '#d92323')
      rect(0, size * 0.48 + 10, size, 4, 'rgba(20,24,30,0.32)')
      for (const wy of [size * 0.10, size * 0.58]) {
        for (const wx of [size * 0.12, size * 0.56]) {
          legoWindow(wx, wy, size * 0.30, size * 0.30, '#ffffff', undefined, '#d92323')
        }
      }
      break
    }
    case 7: {
      // Cheerful LEGO Yellow Townhouse Wall with Royal-Blue Shutters.
      brickCourses('#ffd000', 'rgba(255,250,210,0.40)', 'rgba(148,102,0,0.28)', 10, 4)
      rect(0, size * 0.48, size, 12, '#f7f7f2')
      for (const wy of [size * 0.11, size * 0.59]) {
        for (const wx of [size * 0.16, size * 0.58]) {
          legoWindow(wx, wy, size * 0.24, size * 0.29, '#ffffff', '#006cb7')
        }
      }
      break
    }
    case 8: {
      // Sand-Green / Coral LEGO Modular Townhouse with Bright Red Trim & White Windows.
      brickCourses('#6fa788', 'rgba(220,255,232,0.32)', 'rgba(34,72,52,0.32)', 10, 4)
      rect(0, size * 0.47, size, 14, '#e6cb94')
      for (const wy of [size * 0.10, size * 0.58]) {
        for (const wx of [size * 0.15, size * 0.57]) {
          legoWindow(wx, wy, size * 0.26, size * 0.29, '#f7f7f2', '#d92323')
        }
      }
      break
    }
    case 9: {
      // LEGO Corner Bakery & Cafe Shopfront: striped red-white awning, display glass, blue door.
      brickCourses('#f4ebd0', 'rgba(255,255,244,0.44)', 'rgba(130,110,80,0.28)', 10, 4)
      // Upper Bakery Sign Plaque with crisp painted pretzel/cake motif.
      rect(size * 0.08, size * 0.06, size * 0.84, size * 0.17, '#006cb7')
      rect(size * 0.10, size * 0.08, size * 0.80, size * 0.13, '#ffd000')
      ctx.fillStyle = '#d92323'
      ctx.beginPath()
      ctx.arc(x + size * 0.5, y + size * 0.145, size * 0.045, 0, TAU)
      ctx.fill()
      rect(size * 0.20, size * 0.125, size * 0.20, size * 0.04, '#d92323')
      rect(size * 0.60, size * 0.125, size * 0.20, size * 0.04, '#d92323')
      // Classic Red-and-White Striped LEGO Molded Awning.
      const awnY = size * 0.27
      const awnH = size * 0.18
      const stripes = 8
      for (let i = 0; i < stripes; i++) {
        rect((i * size) / stripes, awnY, size / stripes + 1, awnH, i % 2 === 0 ? '#d92323' : '#f8f8f5')
        ctx.fillStyle = i % 2 === 0 ? '#d92323' : '#f8f8f5'
        ctx.beginPath()
        ctx.arc(x + (i + 0.5) * (size / stripes), y + awnY + awnH, size / (stripes * 2), 0, Math.PI)
        ctx.fill()
      }
      rect(0, awnY + awnH + 2, size, 8, 'rgba(18,22,30,0.28)')
      // Display Window on left + Classic Minifigure Blue Door on right.
      legoWindow(size * 0.08, size * 0.52, size * 0.50, size * 0.36, '#ffffff')
      // Colorful brick cake tier silhouettes inside display window.
      rect(size * 0.16, size * 0.74, size * 0.14, size * 0.08, '#f05d5e')
      rect(size * 0.19, size * 0.68, size * 0.08, size * 0.06, '#fff8e8')
      rect(size * 0.36, size * 0.73, size * 0.14, size * 0.09, '#ffd000')
      // Blue minifigure door with round yellow knob and window pane.
      rect(size * 0.66, size * 0.50, size * 0.26, size * 0.48, '#ffffff')
      rect(size * 0.69, size * 0.53, size * 0.20, size * 0.45, '#006cb7')
      rect(size * 0.72, size * 0.57, size * 0.14, size * 0.16, '#9ce8ff')
      ctx.fillStyle = '#ffd000'
      ctx.beginPath()
      ctx.arc(x + size * 0.85, y + size * 0.78, 5, 0, TAU)
      ctx.fill()
      break
    }
    case 10: {
      // Classic LEGO Fire Station Garage & Facade!
      brickCourses('#d92323', 'rgba(255,215,205,0.34)', 'rgba(92,10,12,0.38)', 10, 4)
      // White stripe band with classic yellow fire crest.
      rect(0, size * 0.18, size, size * 0.14, '#f7f7f2')
      ctx.fillStyle = '#ffd000'
      ctx.beginPath()
      ctx.arc(x + size * 0.5, y + size * 0.25, size * 0.055, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#d92323'
      ctx.lineWidth = 4
      ctx.stroke()
      // Ribbed roll-up LEGO garage door slats in crisp silver-white.
      const gx = size * 0.12, gy = size * 0.38, gw = size * 0.76, gh = size * 0.56
      rect(gx - 6, gy - 6, gw + 12, gh + 6, '#f7f7f2')
      rect(gx, gy, gw, gh, '#d8dee4')
      for (let i = 0; i < 9; i++) {
        const sy = gy + i * (gh / 9)
        rect(gx, sy, gw, 3, 'rgba(30,38,48,0.42)')
        rect(gx, sy + 3, gw, 3, 'rgba(255,255,255,0.55)')
      }
      // Trans-blue slatted top row in the garage door.
      for (let i = 0; i < 4; i++) {
        rect(gx + 10 + i * ((gw - 20) / 4), gy + 12, (gw - 44) / 4, gh * 0.16, '#62c4ec')
      }
      // Iconic Yellow-and-Black Hazard Bumper along base.
      const hy = size * 0.91
      rect(0, hy, size, size * 0.09, '#ffd000')
      ctx.fillStyle = '#1e242c'
      for (let i = -2; i < 12; i++) {
        ctx.beginPath()
        ctx.moveTo(x + i * 38, y + hy)
        ctx.lineTo(x + i * 38 + 18, y + hy)
        ctx.lineTo(x + i * 38 + 4, y + size)
        ctx.lineTo(x + i * 38 - 14, y + size)
        ctx.closePath()
        ctx.fill()
      }
      break
    }
    case 11: {
      // Vibrant LEGO Toy Shop & Cinema Marquee Shopfront with colorful brick signage!
      brickCourses('#f5f6f2', 'rgba(255,255,255,0.52)', 'rgba(110,118,128,0.28)', 10, 4)
      // Bold red-and-yellow illuminated cinema/toy-shop marquee banner.
      rect(size * 0.04, size * 0.06, size * 0.92, size * 0.24, '#d92323')
      rect(size * 0.07, size * 0.09, size * 0.86, size * 0.18, '#ffd000')
      // Marquee bulb dots along top & bottom of sign.
      for (let i = 0; i < 10; i++) {
        const bx = x + size * (0.09 + i * 0.091)
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(bx, y + size * 0.075, 4.5, 0, TAU)
        ctx.arc(bx, y + size * 0.285, 4.5, 0, TAU)
        ctx.fill()
      }
      // Colorful toy-brick icon row inside the marquee.
      const cols = ['#d92323', '#006cb7', '#23a440', '#f57c1f']
      for (let i = 0; i < 4; i++) {
        rect(size * (0.14 + i * 0.19), size * 0.125, size * 0.14, size * 0.10, cols[i])
      }
      // Double red minifigure entrance doors + bright toy display window.
      rect(size * 0.10, size * 0.40, size * 0.34, size * 0.56, '#ffffff')
      rect(size * 0.13, size * 0.43, size * 0.28, size * 0.53, '#d92323')
      rect(size * 0.17, size * 0.48, size * 0.20, size * 0.18, '#9ce8ff')
      rect(size * 0.265, size * 0.43, 3, size * 0.53, '#ffffff')
      legoWindow(size * 0.52, size * 0.42, size * 0.38, size * 0.40, '#006cb7')
      // Stacked primary-color LEGO boxes displayed in shop window.
      rect(size * 0.58, size * 0.68, size * 0.10, size * 0.09, '#ffd000')
      rect(size * 0.70, size * 0.65, size * 0.12, size * 0.12, '#23a440')
      break
    }
    case 12: {
      // Classic Printed Gray LEGO Castle Masonry Wall with Arched Gothic Lattice Window.
      brickCourses('#a4aab0', 'rgba(242,246,252,0.44)', 'rgba(54,60,68,0.38)', 10, 4, true)
      // Printed darker gray castle corner quoins and stone accents (classic 1984 LEGO Castle style).
      for (let r = 0; r < 10; r++) {
        if (r % 2 === 0) {
          rect(4, r * (size / 10) + 3, size * 0.18, size / 10 - 6, '#767e88')
          rect(size * 0.80, r * (size / 10) + 3, size * 0.18, size / 10 - 6, '#767e88')
        }
      }
      castleArch(size * 0.5, size * 0.24, size * 0.28, size * 0.44, true)
      break
    }
    case 13: {
      // Classic 1978 Yellow LEGO Castle Wall with Arched Windows & Red Heraldic Shield!
      brickCourses('#ffd000', 'rgba(255,252,218,0.44)', 'rgba(154,106,0,0.34)', 10, 4, true)
      castleArch(size * 0.26, size * 0.22, size * 0.20, size * 0.38, false)
      castleArch(size * 0.74, size * 0.22, size * 0.20, size * 0.38, false)
      // Printed heraldic red-and-blue LEGO castle crest shield in center.
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x + size * 0.42, y + size * 0.62)
      ctx.lineTo(x + size * 0.58, y + size * 0.62)
      ctx.lineTo(x + size * 0.58, y + size * 0.78)
      ctx.lineTo(x + size * 0.50, y + size * 0.88)
      ctx.lineTo(x + size * 0.42, y + size * 0.78)
      ctx.closePath()
      ctx.fillStyle = '#d92323'
      ctx.fill()
      ctx.strokeStyle = '#1d2430'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.fillStyle = '#ffd000'
      ctx.beginPath()
      ctx.arc(x + size * 0.50, y + size * 0.73, size * 0.036, 0, TAU)
      ctx.fill()
      ctx.restore()
      break
    }
    case 14: {
      // Classic LEGO Stud-Grid Green Baseplate (8x8 molded circular stud pattern!).
      rect(0, 0, size, size, '#23a440')
      const n = 8
      const step = size / n
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const cx = x + (c + 0.5) * step
          const cy = y + (r + 0.5) * step
          const sr = step * 0.31
          // Soft bottom-right circular cast shadow.
          ctx.fillStyle = 'rgba(10,56,20,0.42)'
          ctx.beginPath()
          ctx.arc(cx + 3.2, cy + 3.6, sr * 1.05, 0, TAU)
          ctx.fill()
          // Molded stud body.
          ctx.fillStyle = '#29b84a'
          ctx.beginPath()
          ctx.arc(cx, cy, sr, 0, TAU)
          ctx.fill()
          // Top-left glossy ABS rim highlight.
          ctx.strokeStyle = 'rgba(215,255,210,0.62)'
          ctx.lineWidth = 2.6
          ctx.beginPath()
          ctx.arc(cx, cy, sr * 0.84, Math.PI * 0.9, Math.PI * 1.8)
          ctx.stroke()
          // Subtle inner recessed stud top bevel.
          ctx.strokeStyle = 'rgba(14,72,26,0.30)'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.arc(cx, cy, sr * 0.96, 0, Math.PI * 0.85)
          ctx.stroke()
        }
      }
      break
    }
    default: {
      // Tile 15: Neutral White/Light-Gray LEGO Roof Slope Tiles (vertex-color tintable!).
      brickCourses('#eaece8', 'rgba(255,255,255,0.58)', 'rgba(72,78,86,0.34)', 12, 6)
      // Subtle molded roof-slope grip micro-pebble grain.
      for (let i = 0; i < 420; i++) {
        const px = rand(0, size)
        const py = rand(0, size)
        rect(px, py, 2.5, 2.5, i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,26,34,0.12)')
      }
      break
    }
  }
}

// Single crisp 6-sided flat-topped 3D cylindrical LEGO stud (16 triangles).
export function stud(b: Landscape, p: P, r: number, h: number, color: number) {
  const n = 6
  const bot: P[] = []
  const top: P[] = []
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n
    const dx = Math.cos(a) * r
    const dz = Math.sin(a) * r
    bot.push(add(p, dx, 0, dz))
    top.push(add(p, dx, h, dz))
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    b.quad(bot[i], bot[j], top[j], top[i], color, 0.76, 1.04)
  }
  // 4-triangle flat hexagon cap with crisp top highlight.
  for (let i = 1; i < n - 1; i++) {
    b.tri(top[0], top[i], top[i + 1], color, 1.12, 1.10, 1.12)
  }
}

// Array of 3D cylindrical LEGO studs placed cleanly in a rotated local basis.
export function studGrid(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  cols: number,
  rows: number,
  pitch: number,
  studR: number,
  studH: number,
  color: number,
) {
  const x0 = x - ((cols - 1) * pitch) * 0.5
  const z0 = z - ((rows - 1) * pitch) * 0.5
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      stud(b, at(x0 + c * pitch, y, z0 + r * pitch), studR, studH, color)
    }
  }
}

// Crisp LEGO brick box in local basis with optional 3D cylindrical studs across its top.
export function brickBox(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  studPitch = 0,
) {
  const hw = w * 0.5
  const hd = d * 0.5
  const a = at(x - hw, y, z - hd)
  const c = at(x + hw, y, z - hd)
  const e = at(x + hw, y, z + hd)
  const f = at(x - hw, y, z + hd)
  const a2 = add(a, 0, h, 0)
  const c2 = add(c, 0, h, 0)
  const e2 = add(e, 0, h, 0)
  const f2 = add(f, 0, h, 0)
  b.quad(a, c, c2, a2, color, 0.80, 1.00)
  b.quad(c, e, e2, c2, color, 0.86, 1.04)
  b.quad(e, f, f2, e2, color, 0.88, 1.06)
  b.quad(f, a, a2, f2, color, 0.78, 0.98)
  b.quad(a2, c2, e2, f2, color, 1.08, 1.08)

  if (studPitch > 0) {
    const cols = Math.max(1, Math.min(8, Math.floor(w / studPitch)))
    const rows = Math.max(1, Math.min(8, Math.floor(d / studPitch)))
    const pX = w / cols
    const pZ = d / rows
    const sr = Math.min(pX, pZ) * 0.29
    const sh = Math.min(sr * 0.62, 0.85)
    for (let r = 0; r < rows; r++) {
      for (let c2i = 0; c2i < cols; c2i++) {
        const sx = x - hw + (c2i + 0.5) * pX
        const sz = z - hd + (r + 0.5) * pZ
        stud(b, at(sx, y + h, sz), sr, sh, color)
      }
    }
  }
}

// Flat LEGO plate / stepped island terrace with crisp perimeter 3D studs so large
// islands keep a genuine studded silhouette without wasting triangles on hidden interiors.
export function studdedPlate(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  studPitch = 4.2,
  perimeterOnly = false,
) {
  brickBox(b, at, x, y, z, w, h, d, color, 0)
  if (studPitch <= 0) return
  const cols = Math.max(2, Math.min(10, Math.round(w / studPitch)))
  const rows = Math.max(2, Math.min(10, Math.round(d / studPitch)))
  const pX = w / cols
  const pZ = d / rows
  const sr = Math.min(pX, pZ) * 0.28
  const sh = Math.min(sr * 0.58, 0.92)
  const hw = w * 0.5
  const hd = d * 0.5
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (perimeterOnly && r > 0 && r < rows - 1 && c > 0 && c < cols - 1) continue
      stud(b, at(x - hw + (c + 0.5) * pX, y + h, z - hd + (r + 0.5) * pZ), sr, sh, color)
    }
  }
}

// Classic LEGO angled slope brick (wedge with small flat top lip).
export function brickSlope(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  facing: '+z' | '-z' | '+x' | '-x',
  color: number,
) {
  const hw = w * 0.5
  const hd = d * 0.5
  const lip = 0.22
  if (facing === '+z' || facing === '-z') {
    const s = facing === '+z' ? 1 : -1
    const zBack = z - s * hd
    const zFront = z + s * hd
    const zTopFront = zBack + s * d * lip
    const bBL = at(x - hw, y, zBack), bBR = at(x + hw, y, zBack)
    const bFL = at(x - hw, y, zFront), bFR = at(x + hw, y, zFront)
    const tBL = at(x - hw, y + h, zBack), tBR = at(x + hw, y + h, zBack)
    const tFL = at(x - hw, y + h, zTopFront), tFR = at(x + hw, y + h, zTopFront)
    // Back vertical face.
    b.quad(bBL, bBR, tBR, tBL, color, 0.78, 0.96)
    // Top flat lip.
    b.quad(tBL, tBR, tFR, tFL, color, 1.08, 1.08)
    // Sloped ramp face.
    b.quad(tFL, tFR, bFR, bFL, color, 0.96, 1.06)
    // Left and right wedge cheeks.
    b.quad(bBL, bFL, tFL, tBL, color, 0.80, 0.96)
    b.quad(bFR, bBR, tBR, tFR, color, 0.84, 1.00)
  } else {
    const s = facing === '+x' ? 1 : -1
    const xBack = x - s * hw
    const xFront = x + s * hw
    const xTopFront = xBack + s * w * lip
    const bBL = at(xBack, y, z - hd), bBR = at(xBack, y, z + hd)
    const bFL = at(xFront, y, z - hd), bFR = at(xFront, y, z + hd)
    const tBL = at(xBack, y + h, z - hd), tBR = at(xBack, y + h, z + hd)
    const tFL = at(xTopFront, y + h, z - hd), tFR = at(xTopFront, y + h, z + hd)
    b.quad(bBL, bBR, tBR, tBL, color, 0.78, 0.96)
    b.quad(tBL, tBR, tFR, tFL, color, 1.08, 1.08)
    b.quad(tFL, tFR, bFR, bFL, color, 0.96, 1.06)
    b.quad(bBL, bFL, tFL, tBL, color, 0.80, 0.96)
    b.quad(bFR, bBR, tBR, tFR, color, 0.84, 1.00)
  }
}

// Blocky brick-built LEGO tree: brown brick trunk + stacked stepped green LEGO leaf plates with 3D studs!
export function brickTree(b: Landscape, p: P, scale = 1, style: 'pine' | 'broad' | 'autumn' = 'pine') {
  const at: At = (lx, ly, lz) => add(p, lx, ly, lz)
  const k = scale
  const trunkW = 1.6 * k
  const trunkH = (style === 'pine' ? 3.8 : 4.6) * k
  brickBox(b, at, 0, -0.6, 0, trunkW, trunkH + 0.6, trunkW, lego.brown)

  if (style === 'pine') {
    // Classic stepped green LEGO brick pine tree with 4 tiered plates and top stud.
    const tiers: Array<[w: number, h: number, col: number]> = [
      [5.8, 1.5, lego.darkGreen],
      [4.5, 1.5, lego.green],
      [3.2, 1.5, lego.green],
      [1.8, 1.4, lego.lime],
    ]
    let y = trunkH
    for (let i = 0; i < tiers.length; i++) {
      const [tw, th, col] = tiers[i]
      brickBox(b, at, 0, y, 0, tw * k, th * k, tw * k, col)
      // Corner studs on outer ledge of each tier.
      if (i < 3) {
        const off = tw * 0.34 * k
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            stud(b, at(sx * off, y + th * k, sz * off), 0.36 * k, 0.32 * k, col)
          }
        }
      } else {
        stud(b, at(0, y + th * k, 0), 0.45 * k, 0.40 * k, col)
      }
      y += th * k
    }
  } else {
    // Classic LEGO stepped broadleaf / blossom tree (crossed green/orange brick plate clusters).
    const c0 = style === 'autumn' ? lego.orange : lego.darkGreen
    const c1 = style === 'autumn' ? lego.yellow : lego.green
    const c2 = style === 'autumn' ? lego.red : lego.lime
    const y0 = trunkH
    brickBox(b, at, 0, y0, 0, 5.4 * k, 1.4 * k, 3.2 * k, c0)
    brickBox(b, at, 0, y0, 0, 3.2 * k, 1.4 * k, 5.4 * k, c0)
    brickBox(b, at, 0, y0 + 1.4 * k, 0, 4.4 * k, 1.6 * k, 4.4 * k, c1)
    brickBox(b, at, 0, y0 + 3.0 * k, 0, 2.8 * k, 1.2 * k, 2.8 * k, c2, 1.4 * k)
  }
}

// Classic LEGO Pirates segmented palm tree (tilted brown brick trunk rings + angled green frond plates).
export function brickPalm(b: Landscape, p: P, scale = 1, leanYaw = 0) {
  const k = scale
  const cs = Math.cos(leanYaw)
  const sn = Math.sin(leanYaw)
  let cx = p[0]
  let cy = p[1] - 0.5
  let cz = p[2]
  const segs = 5
  for (let i = 0; i < segs; i++) {
    const r = (0.95 - i * 0.08) * k
    const sh = 1.9 * k
    b.cone([cx, cy, cz], r, sh, r * 0.92, i % 2 === 0 ? lego.brown : lego.darkTan, 6, cs * 0.65 * k, sn * 0.65 * k)
    cx += cs * 0.65 * k
    cy += sh
    cz += sn * 0.65 * k
  }
  const crown: P = [cx, cy, cz]
  // Five radiating LEGO palm frond plates with blocky stepped tips.
  for (let i = 0; i < 5; i++) {
    const a = leanYaw + (i * TAU) / 5
    const fa: At = (lx, ly, lz) => add(crown, lx * Math.cos(a) - lz * Math.sin(a), ly, lx * Math.sin(a) + lz * Math.cos(a))
    brickBox(b, fa, 1.9 * k, 0.25 * k, 0, 3.6 * k, 0.45 * k, 1.35 * k, lego.green)
    brickBox(b, fa, 4.2 * k, -0.45 * k, 0, 2.6 * k, 0.42 * k, 1.05 * k, lego.lime)
    stud(b, fa(1.5 * k, 0.70 * k, 0), 0.36 * k, 0.28 * k, lego.green)
  }
  stud(b, add(crown, 0, 0.65 * k, 0), 0.55 * k, 0.42 * k, lego.brown)
}

// Atlas-textured LEGO brick builder batched per map section alongside Landscape.
export class BrickBuilder {
  readonly material: MeshLambertMaterial
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []
  private cache = new Map<number, Color>()

  constructor(configureMaterial?: (material: MeshLambertMaterial) => void) {
    const map = createCanvasAtlas(70201, paintBrickTile, {
      grid: 4,
      size: 1536,
      cacheKey: 'brick-bay-v1',
    })
    this.material = new MeshLambertMaterial({
      map,
      vertexColors: true,
      side: DoubleSide,
    })
    configureMaterial?.(this.material)
  }

  private getColor(hex: number) {
    let col = this.cache.get(hex)
    if (!col) {
      col = new Color(hex)
      this.cache.set(hex, col)
    }
    return col
  }

  private push(p: P, u: number, v: number, col: Color, shade: number) {
    this.xyz.push(p[0], p[1], p[2])
    this.uv.push(u, v)
    this.rgb.push(col.r * shade, col.g * shade, col.b * shade)
  }

  private tileUV(tile: number, u: number, v: number): [number, number] {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const pad = 0.004
    const tu = (col + pad + u * (1 - pad * 2)) * 0.25
    const tv = 1 - (row + pad + v * (1 - pad * 2)) * 0.25
    return [tu, tv]
  }

  quadTile(
    tile: number,
    a: P,
    b: P,
    c: P,
    d: P,
    botShade = 0.92,
    topShade = 1.04,
    tintHex = 0xffffff,
  ) {
    const col = this.getColor(tintHex)
    const [u0, v0] = this.tileUV(tile, 0, 1)
    const [u1, v1] = this.tileUV(tile, 1, 1)
    const [u2, v2] = this.tileUV(tile, 1, 0)
    const [u3, v3] = this.tileUV(tile, 0, 0)
    this.push(a, u0, v0, col, botShade)
    this.push(b, u1, v1, col, botShade)
    this.push(c, u2, v2, col, topShade)
    this.push(a, u0, v0, col, botShade)
    this.push(c, u2, v2, col, topShade)
    this.push(d, u3, v3, col, topShade)
  }

  triTile(
    tile: number,
    a: P,
    b: P,
    c: P,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    s0 = 0.96,
    s1 = 0.96,
    s2 = 1.04,
    tintHex = 0xffffff,
  ) {
    const col = this.getColor(tintHex)
    const [tu0, tv0] = this.tileUV(tile, u0, v0)
    const [tu1, tv1] = this.tileUV(tile, u1, v1)
    const [tu2, tv2] = this.tileUV(tile, u2, v2)
    this.push(a, tu0, tv0, col, s0)
    this.push(b, tu1, tv1, col, s1)
    this.push(c, tu2, tv2, col, s2)
  }

  // Textured LEGO brick box anchored at bottom-center in local basis.
  boxTile(
    at: At,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    frontTile: number,
    sideTile = frontTile,
    topTile = -1,
    tintHex = 0xffffff,
  ) {
    const hw = w * 0.5
    const hd = d * 0.5
    const fBL = at(x - hw, y, z + hd), fBR = at(x + hw, y, z + hd)
    const fTR = at(x + hw, y + h, z + hd), fTL = at(x - hw, y + h, z + hd)
    const bBL = at(x - hw, y, z - hd), bBR = at(x + hw, y, z - hd)
    const bTR = at(x + hw, y + h, z - hd), bTL = at(x - hw, y + h, z - hd)

    this.quadTile(frontTile, fBL, fBR, fTR, fTL, 0.94, 1.06, tintHex)
    this.quadTile(frontTile, bBR, bBL, bTL, bTR, 0.80, 0.92, tintHex)
    this.quadTile(sideTile, fBR, bBR, bTR, fTR, 0.86, 0.98, tintHex)
    this.quadTile(sideTile, bBL, fBL, fTL, bTL, 0.88, 1.00, tintHex)
    if (topTile >= 0) {
      this.quadTile(topTile, fTL, fTR, bTR, bTL, 1.04, 1.08, tintHex)
    }
  }

  // Complete modular LEGO townhouse with printed brick facade, protruding brick trim,
  // stepped slope-brick roof with real 3D ridge studs, and brick chimney.
  modularHouse(
    b: Landscape,
    at: At,
    w: number,
    d: number,
    h: number,
    wallTile: number,
    roofColor: number,
    trimColor: number,
    shopTile?: number,
    roofStyle: 'gable' | 'stepped' | 'flat' = 'gable',
  ) {
    const sideTile = wallTile === 6 ? 3 : wallTile === 7 ? 1 : wallTile === 8 ? 4 : wallTile
    // Crisp foundation curb plate.
    brickBox(b, at, 0, -0.5, 0, w + 1.2, 1.5, d + 1.2, lego.lightGray)
    const baseY = 1.0

    if (shopTile !== undefined && h >= 12) {
      const groundH = Math.min(8.2, h * 0.44)
      const upperH = h - groundH
      this.boxTile(at, 0, baseY, 0, w, groundH, d, shopTile, sideTile)
      brickBox(b, at, 0, baseY + groundH, 0, w + 0.9, 0.85, d + 0.9, trimColor)
      this.boxTile(at, 0, baseY + groundH + 0.85, 0, w, upperH, d, wallTile, sideTile)
    } else {
      this.boxTile(at, 0, baseY, 0, w, h, d, wallTile, sideTile)
    }

    const roofY = baseY + h + (shopTile !== undefined && h >= 12 ? 0.85 : 0)
    // Protruding brick roof cornice plate.
    brickBox(b, at, 0, roofY, 0, w + 1.4, 0.9, d + 1.4, trimColor)

    if (roofStyle === 'gable') {
      const rise = Math.min(7.5, d * 0.45)
      const hw = w * 0.5 + 0.7
      const hd = d * 0.5 + 0.9
      const ridgeH = roofY + 0.9 + rise
      const eFL = at(-hw, roofY + 0.9, hd), eFR = at(hw, roofY + 0.9, hd)
      const eBL = at(-hw, roofY + 0.9, -hd), eBR = at(hw, roofY + 0.9, -hd)
      const rL = at(-hw, ridgeH, 0), rR = at(hw, ridgeH, 0)
      // Sloped ribbed LEGO roof tile faces tinted cleanly with roofColor.
      this.quadTile(15, eFL, eFR, rR, rL, 0.94, 1.08, roofColor)
      this.quadTile(15, eBR, eBL, rL, rR, 0.78, 0.92, roofColor)
      // Solid triangular brick gable ends.
      b.tri(eFR, eBR, rR, trimColor, 0.88, 0.86, 1.02)
      b.tri(eBL, eFL, rL, trimColor, 0.88, 0.90, 1.02)
      // Crown ridge brick beam with real 3D cylindrical LEGO studs along the peak!
      brickBox(b, at, 0, ridgeH - 0.2, 0, w + 1.6, 0.85, 1.5, roofColor, 2.4)
    } else if (roofStyle === 'stepped') {
      // Iconic stepped 3-tier LEGO brick pyramid roof with real 3D studs on top.
      brickBox(b, at, 0, roofY + 0.9, 0, w + 0.4, 2.0, d + 0.4, roofColor)
      brickBox(b, at, 0, roofY + 2.9, 0, w * 0.72, 2.0, d * 0.72, roofColor)
      brickBox(b, at, 0, roofY + 4.9, 0, w * 0.44, 1.6, d * 0.44, roofColor, 2.2)
    } else {
      // Flat modular rooftop terrace with brick parapet walls & 3D parapet studs.
      brickBox(b, at, 0, roofY + 0.9, 0, w + 0.2, 0.6, d + 0.2, lego.lightGray)
      const ph = 1.4
      brickBox(b, at, 0, roofY + 1.5, d * 0.48, w + 0.4, ph, 0.9, roofColor, 2.4)
      brickBox(b, at, 0, roofY + 1.5, -d * 0.48, w + 0.4, ph, 0.9, roofColor, 2.4)
      brickBox(b, at, w * 0.48, roofY + 1.5, 0, 0.9, ph, d * 0.9, roofColor)
      brickBox(b, at, -w * 0.48, roofY + 1.5, 0, 0.9, ph, d * 0.9, roofColor)
    }

    // Playful brick chimney with cylindrical top stud.
    brickBox(b, at, w * 0.28, roofY + 0.9, -d * 0.20, 2.1, 5.2, 2.1, lego.darkGray)
    stud(b, at(w * 0.28, roofY + 6.1, -d * 0.20), 0.72, 0.55, lego.white)
  }

  // Tall LEGO Downtown Skyscraper / Office Tower with ground lobby, glass-brick shaft,
  // horizontal color-block ledges, and varied playful rooftop builds.
  skyscraper(
    b: Landscape,
    at: At,
    w: number,
    d: number,
    h: number,
    wallTile: number,
    accentCol: number,
    rooftop: 'helipad' | 'watertower' | 'spire' | 'billboard' = 'spire',
  ) {
    // Ground-floor lobby podium.
    const podiumH = Math.min(9.5, h * 0.26)
    this.boxTile(at, 0, 0, 0, w + 1.6, podiumH, d + 1.6, wallTile === 5 ? 11 : 9, wallTile)
    brickBox(b, at, 0, podiumH, 0, w + 2.4, 1.2, d + 2.4, accentCol)

    // Multi-tier tower shaft with crisp LEGO brick setback bands.
    const midH = (h - podiumH) * 0.56
    const topH = h - podiumH - midH
    this.boxTile(at, 0, podiumH + 1.2, 0, w, midH, d, wallTile, wallTile)
    brickBox(b, at, 0, podiumH + 1.2 + midH, 0, w + 1.0, 1.1, d + 1.0, accentCol)
    this.boxTile(at, 0, podiumH + 2.3 + midH, 0, w * 0.88, topH, d * 0.88, wallTile, wallTile)

    const roofY = podiumH + 2.3 + midH + topH
    brickBox(b, at, 0, roofY, 0, w * 0.92, 1.2, d * 0.92, lego.lightGray)
    // Parapet walls with crisp 3D corner studs.
    const pw = w * 0.44, pd = d * 0.44
    for (const sx of [-pw, pw]) {
      for (const sz of [-pd, pd]) {
        stud(b, at(sx, roofY + 1.2, sz), 0.95, 0.75, accentCol)
      }
    }

    if (rooftop === 'spire') {
      brickBox(b, at, 0, roofY + 1.2, 0, w * 0.48, 3.6, d * 0.48, accentCol)
      brickBox(b, at, 0, roofY + 4.8, 0, w * 0.26, 3.2, d * 0.26, lego.white)
      brickBox(b, at, 0, roofY + 8.0, 0, 1.0, 8.5, 1.0, lego.yellow)
      b.glow.box(at(0, roofY + 16.5, 0), 1.4, 1.4, 1.4, lego.red)
    } else if (rooftop === 'helipad') {
      brickBox(b, at, 0, roofY + 1.2, 0, w * 0.72, 0.7, d * 0.72, lego.darkGray)
      brickBox(b, at, -w * 0.16, roofY + 1.9, 0, 1.1, 0.35, d * 0.38, lego.yellow)
      brickBox(b, at, w * 0.16, roofY + 1.9, 0, 1.1, 0.35, d * 0.38, lego.yellow)
      brickBox(b, at, 0, roofY + 1.9, 0, w * 0.32, 0.35, 1.1, lego.yellow)
    } else if (rooftop === 'watertower') {
      for (const sx of [-1.6, 1.6]) {
        for (const sz of [-1.6, 1.6]) {
          brickBox(b, at, sx, roofY + 1.2, sz, 0.65, 3.2, 0.65, lego.darkGray)
        }
      }
      brickBox(b, at, 0, roofY + 4.4, 0, 5.2, 5.4, 5.2, lego.brown)
      brickBox(b, at, 0, roofY + 9.8, 0, 5.8, 1.4, 5.8, lego.darkGray, 2.2)
    } else {
      // Bright LEGO rooftop billboard sign!
      brickBox(b, at, -w * 0.26, roofY + 1.2, 0, 0.9, 6.2, 0.9, lego.darkGray)
      brickBox(b, at, w * 0.26, roofY + 1.2, 0, 0.9, 6.2, 0.9, lego.darkGray)
      brickBox(b, at, 0, roofY + 3.6, 0, w * 0.76, 4.6, 1.2, accentCol)
      b.glow.box(at(0, roofY + 4.4, 0.7), w * 0.56, 2.8, 0.25, lego.glowYellow)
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
    mesh.name = 'LEGO brick facades'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
