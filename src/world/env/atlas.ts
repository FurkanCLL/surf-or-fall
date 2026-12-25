import {
  CanvasTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace,
} from 'three'

export type AtlasRng = (lo?: number, hi?: number) => number
export type TilePainter = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  index: number,
  rand: AtlasRng,
) => void

export interface AtlasOptions {
  grid?: number
  size?: number
  anisotropy?: number
  cacheKey?: string
}

function makeRng(seed: number): AtlasRng {
  let state = seed >>> 0
  return (lo = 0, hi = 1) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return lo + (hi - lo) * state / 4294967296
  }
}

const ATLAS_CACHE_LIMIT = 8
// LRU cache of painted CPU canvases; Map insertion order tracks recency.
// Keyed by seed, grid, size, and painter source so repeated map visits reuse
// the 2D bitmap without repainting while still issuing a fresh CanvasTexture.
const canvasCache = new Map<string, HTMLCanvasElement>()

// Deterministic 4x4 (1536x1536 by default) procedural canvas atlas helper.
// Safe in Node (returns null when document is absent); tile helpers stay reusable.
export function createCanvasAtlas(seed: number, paintTile: TilePainter, opts?: AtlasOptions): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const grid = opts?.grid ?? 4
  const size = opts?.size ?? 1536
  const tile = Math.floor(size / grid)
  // Cache assumes paintTile is pure unless an explicit cacheKey is supplied.
  const key = opts?.cacheKey
    ? `${seed >>> 0}:${grid}:${size}:${opts.cacheKey}`
    : `${seed >>> 0}:${grid}:${size}:${paintTile.toString()}`
  let canvas = canvasCache.get(key)
  if (canvas) {
    canvasCache.delete(key)
    canvasCache.set(key, canvas)
  } else {
    canvas = document.createElement('canvas')
    canvas.width = canvas.height = tile * grid
    const ctx = canvas.getContext('2d')!
    const rand = makeRng(seed)
    for (let row = 0; row < grid; row++) {
      for (let col = 0; col < grid; col++) {
        const idx = row * grid + col
        ctx.save()
        ctx.beginPath()
        ctx.rect(col * tile, row * tile, tile, tile)
        ctx.clip()
        paintTile(ctx, col * tile, row * tile, tile, idx, rand)
        ctx.restore()
      }
    }
    if (canvasCache.size >= ATLAS_CACHE_LIMIT) {
      const oldest = canvasCache.keys().next().value
      if (oldest !== undefined) canvasCache.delete(oldest)
    }
    canvasCache.set(key, canvas)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = opts?.anisotropy ?? 4
  texture.needsUpdate = true
  return texture
}

// Layered watercolor stucco wash with warm top light and subtle pigment blooms.
export function stuccoWash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  rand: AtlasRng,
  speckle = 42,
) {
  ctx.fillStyle = base
  ctx.fillRect(x, y, w, h)
  const grad = ctx.createLinearGradient(x, y, x, y + h)
  grad.addColorStop(0, 'rgba(255,248,232,0.16)')
  grad.addColorStop(0.55, 'rgba(255,248,232,0.0)')
  grad.addColorStop(1, 'rgba(42,36,48,0.16)')
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)
  for (let i = 0; i < speckle; i++) {
    const px = x + rand(0, w)
    const py = y + rand(0, h)
    const r = rand(w * 0.04, w * 0.16)
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,246,228,0.045)' : 'rgba(60,48,42,0.04)'
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

// Hand-dressed ashlar stone courses with staggered joints and soft highlight lips.
export function stoneCourses(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: number,
  cols: number,
  base: string,
  mortar: string,
  rand: AtlasRng,
) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = mortar
  ctx.fillRect(x, y, w, h)
  const rh = h / rows
  const cw = w / cols
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * cw * 0.5
    for (let c = -1; c <= cols; c++) {
      const bx = x + c * cw + shift + 1.5
      const by = y + r * rh + 1.5
      const bw = cw - 3
      const bh = rh - 3
      ctx.fillStyle = base
      ctx.fillRect(bx, by, bw, bh)
      ctx.fillStyle = rand() > 0.5
        ? `rgba(255,245,225,${rand(0.03, 0.11).toFixed(3)})`
        : `rgba(38,34,42,${rand(0.03, 0.12).toFixed(3)})`
      ctx.fillRect(bx, by, bw, bh)
      ctx.fillStyle = 'rgba(255,250,235,0.12)'
      ctx.fillRect(bx, by, bw, Math.max(1.5, bh * 0.12))
    }
  }
  ctx.restore()
}

// Scalloped storybook roof tiles with sunlit crown rims and soft row shadows.
export function roofTiles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: number,
  cols: number,
  base: string,
  shadow: string,
  rand: AtlasRng,
) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = base
  ctx.fillRect(x, y, w, h)
  const rh = h / rows
  const cw = w / cols
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5
    const ty = y + r * rh
    ctx.fillStyle = shadow
    ctx.globalAlpha = 0.24
    ctx.fillRect(x, ty + rh * 0.72, w, rh * 0.28)
    ctx.globalAlpha = 1
    for (let c = -1; c <= cols; c++) {
      const tx = x + c * cw + off
      ctx.fillStyle = rand() > 0.5
        ? `rgba(255,232,200,${rand(0.04, 0.12).toFixed(3)})`
        : `rgba(48,26,20,${rand(0.05, 0.14).toFixed(3)})`
      ctx.beginPath()
      ctx.roundRect(tx + 1, ty + 1, cw - 2, rh - 2, [2, 2, cw * 0.35, cw * 0.35])
      ctx.fill()
      ctx.strokeStyle = shadow
      ctx.globalAlpha = 0.22
      ctx.lineWidth = Math.max(1, cw * 0.04)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
  ctx.restore()
}

// Warm timber planks with grain streaks and subtle bevel seams.
export function woodPlanks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  planks: number,
  base: string,
  seam: string,
  rand: AtlasRng,
) {
  ctx.fillStyle = base
  ctx.fillRect(x, y, w, h)
  const pw = w / planks
  for (let i = 0; i < planks; i++) {
    const px = x + i * pw
    ctx.fillStyle = rand() > 0.5
      ? `rgba(255,238,210,${rand(0.03, 0.09).toFixed(3)})`
      : `rgba(38,24,14,${rand(0.04, 0.12).toFixed(3)})`
    ctx.fillRect(px, y, pw, h)
    for (let g = 0; g < 5; g++) {
      ctx.strokeStyle = 'rgba(42,26,16,0.08)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      const gx = px + rand(0.15, 0.85) * pw
      ctx.moveTo(gx, y)
      ctx.bezierCurveTo(gx + rand(-3, 3), y + h * 0.33, gx + rand(-3, 3), y + h * 0.66, gx, y + h)
      ctx.stroke()
    }
    ctx.fillStyle = seam
    ctx.globalAlpha = 0.45
    ctx.fillRect(px, y, Math.max(1.5, pw * 0.045), h)
    ctx.globalAlpha = 1
  }
}

// Painted louvered shutter panel framed inside a crisp wood border.
export function shutterLouvers(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  slats = 10,
) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
  const pad = Math.max(3, w * 0.11)
  ctx.strokeStyle = 'rgba(255,248,236,0.22)'
  ctx.lineWidth = Math.max(1.5, pad * 0.35)
  ctx.strokeRect(x + pad * 0.5, y + pad * 0.5, w - pad, h - pad)
  const innerY = y + pad
  const innerH = h - pad * 2
  const step = innerH / slats
  for (let i = 0; i < slats; i++) {
    const sy = innerY + i * step
    ctx.fillStyle = 'rgba(18,22,28,0.28)'
    ctx.fillRect(x + pad, sy + step * 0.55, w - pad * 2, Math.max(1.5, step * 0.32))
    ctx.fillStyle = 'rgba(255,248,236,0.14)'
    ctx.fillRect(x + pad, sy + step * 0.15, w - pad * 2, Math.max(1, step * 0.22))
  }
}
