import { add, Landscape, mix, radial, TAU, type P } from './kit'

const slate = [0x232750, 0x34336b, 0x22284b, 0x3f3577, 0x47346b]
const ink = 0x15162f
const neon = [0xff4e95, 0x50f1ff, 0x50bbff, 0xffae59, 0xcc72ff]
const glass = [0x4ea7eb, 0x858ee9, 0xf4a4b9, 0xfbc980, 0x99dcfd]

function tower(b: Landscape, p: P, w: number, h: number, depth: number, side: number, detail: boolean) {
  const tint = b.pick(slate), edge = b.pick(neon), pane = b.pick(glass)
  const roof = add(p, 0, h, 0)
  b.box(p, w, h, depth, tint, 0.28)
  b.box(roof, w + 0.48, 1, depth + 0.48, ink)
  b.box(add(roof, 0, 1, 0), 0.53 * w, 4, 0.66 * depth, tint)
  if (b.rand() > 0.56) {
    b.glow.box(add(roof, 0, 0.98, 0), w + 0.39, 0.67, depth + 0.39, edge)
    b.pole(roof, add(roof, 0, 14, 0), 0.47, ink)
    b.glow.box(add(roof, 0, 14, 0), 0.9, 1.48, 0.9, 0xff375c)
  }
  // Draw only the street and approach faces. Each bank of lights has gaps,
  // color variation and a separate rhythm from the neighboring building.
  const strip = b.rand() < 0.39
  for (const front of [true, false]) {
    const span = front ? w : depth
    const at = (u: number, y: number) => front ?
      add(p, u, y, depth / 2 + 0.052) : add(p, -side * (w / 2 + 0.052), y, u)
    const n = detail && !strip ? Math.max(3, Math.floor(span / 3)) : 1
    const step = detail ? 4.2 : 6
    for (let y = 6; y < h - 4; y += step) {
      for (let j = 0; j < n; j++) {
        const x = span * (-0.43 + j * 0.86 / n)
        const end = x + span / n * (n === 1 ? 0.86 : 0.63)
        const light = b.rand() > (n === 1 ? 0.32 : 0.46)
        if (!light && !detail) continue
        const batch = light ? b.glow : b
        const size = n === 1 ? 1.09 : 1.9
        batch.quad(at(x, y), at(end, y), at(end, y + size), at(x, y + size),
          light ? pane : ink, b.rand(0.39, 1))
      }
    }
    if (detail && b.rand() > 0.53) {
      // Uninterrupted luminous fins help distinguish silhouettes at speed.
      for (const sign of [-1, 1]) {
        const x = sign * span * 0.47
        b.glow.quad(at(x - 0.32, 4), at(x + 0.32, 4), at(x + 0.32, h), at(x - 0.32, h), edge)
      }
    }
    if (detail && strip) {
      // Corner braces sit just proud of the glass, casting dark diagonals.
      for (let j = 0; j < 4; j++) {
        const x = (j % 2 ? 1 : -1) * span * 0.43
        b.pole(at(x, h * j / 4), at(-x, h * (j + 1) / 4), 1.14, ink)
      }
    }
  }
}

function needle(b: Landscape, p: P, k: number) {
  const shaft = 0x4a4a77
  const at = (h: number) => add(p, 0, h * k, 0)
  b.cone(p, 10 * k, 88 * k, 3.2 * k, shaft)
  b.cone(at(74), 4 * k, 6 * k, 16 * k, ink, 24)
  b.glow.cone(at(80), 16 * k, 1.16 * k, 16 * k, 0xff388e, 24)
  b.cone(at(81.16), 15 * k, 6 * k, 16.3 * k, 0x202741, 24)
  for (let i = 0; i < 32; i++) {
    const angle = TAU * i / 32
    b.glow.pole(radial(at(81), 15.14 * k, 0, angle), radial(at(87), 16.5 * k, 0, angle),
      0.43 * k, i % 2 ? 0x92fbff : 0x667ae9)
  }
  b.glow.cone(at(87), 17 * k, 1.3 * k, 17 * k, 0x59e4ff, 24)
  b.cone(at(88.3), 17 * k, 3.88 * k, 7 * k, shaft, 24)
  b.cone(at(92), 5 * k, 12 * k, 3 * k, ink)
  b.glow.cone(at(104), 3 * k, 1 * k, 3 * k, 0xff559e)
  b.cone(at(105), 1.82 * k, 22 * k, 0.43 * k, shaft)
  for (let i = 1; i < 5; i++) b.glow.box(at(105 + i * 5.5), 1.8 * k, 1.5 * k, 1.8 * k, 0xff385d)
}

function wheel(b: Landscape, p: P, side: number) {
  const hub = add(p, 0, 43, 0)
  const at = (t: number, r: number, depth = 0) =>
    radial(radial(hub, r * Math.cos(t), r * Math.sin(t), side * 0.48), depth, 0, side * 0.48 + Math.PI / 2)
  for (const z of [-3, 3]) {
    for (const x of [-15, 15]) b.pole(add(p, x, 0, z * 2), at(0, 0, z), 1.46, 0x7d5992)
    for (let i = 0; i < 48; i++) {
      const t = TAU * i / 48, u = TAU * (i + 1) / 48
      b.glow.pole(at(t, 38, z), at(u, 38, z), 0.48, 0xff62cd)
      b.glow.pole(at(t, 32, z), at(u, 32, z), 0.35, 0x47eeff)
      b.pole(at(t, 32, z), at(u, 38, z), 0.36, 0x5f5489)
      if (i % 2 === 0) {
        b.glow.pole(at(0, 0, z), at(t, 38, z), 0.17, 0x9775f7)
        if (z > 0) {
          const cab = at(t, 38)
          b.box(add(cab, 0, -4.5, 0), 4.31, 4.5, 4.71, ink)
          b.glow.box(add(cab, 0, -3.27, 0), 4.53, 1.73, 4.89, b.pick(neon))
        }
      }
    }
  }
  b.glow.pole(at(0, 0, -5), at(0, 0, 5), 4, 0xffce81)
}

// A raised commuter line above the fast turns of Overdrive.
function skytrain(b: Landscape, d: number, y: number) {
  const left = b.shore(-1, d, 8, 14), right = b.shore(1, d, 8, 14)
  const point = (t: number, h: number, z = 0) => add(mix(left, right, t), 0, y + h, z)
  for (const p of [left, right]) {
    b.cone(p, 3.8, y, 2.4, ink)
    b.box(add(p, 0, y - 4.5, 0), 5, 4.5, 9.2, ink)
    b.glow.box(add(p, 0, y - 4.8, 0), 5.32, 0.59, 9.48, 0x4af2ff)
  }
  const width = right[0] - left[0]
  b.box(point(0.5, 0), width + 37, 2.49, 7.6, slate[0])
  b.glow.box(point(0.5, 1.22), width + 37, 0.26, 7.71, 0x59ddfa)
  const cabins = Math.floor(width / 15)
  for (let i = 0; i < cabins; i++) {
    const cab = point((i + 0.5) / cabins, 2.49)
    const len = width / cabins
    b.box(cab, len - 0.53, 5.35, 5.8, 0x5b6186)
    b.glow.box(add(cab, 0, 0.56, 0), len - 0.32, 0.48, 5.95, 0xff3683)
    for (let j = -2; j <= 2; j++) {
      b.glow.box(add(cab, j * 2.78, 1.86, 0), 2.38, 2, 5.95, j ? 0x94ecfa : 0x4977b1)
    }
  }
}

export function city(b: Landscape) {
  // Long boulevards open into a waterfront with a skyline landmark.
  const side = b.variant === 1 ? -1 : 1
  const gap = b.variant === 2 ? 39 : 46
  if (b.variant === 2) {
    skytrain(b, 127, 91)
    wheel(b, b.shore(-side, 391, 42), -side)
  } else {
    needle(b, b.shore(side, 154, 25), 0.92)
    wheel(b, b.shore(-side, 141, 42), -side)
  }
  for (let d = 14, i = 0; d < b.end + 185; d += gap, i++) {
    for (const sign of [-1, 1]) {
      const z = d + sign * 11
      if (z < 63 || z > 196) {
        const tall = b.variant === 2 || b.rand() > 0.6
        const p = b.shore(sign, z, 22, b.rand(0, 14))
        const h = z < 63 && sign === -side ? 23 : tall ? b.rand(48, 98) : b.rand(14, 45)
        tower(b, p, b.rand(18, 30), h, 29, sign, true)
        const quay = add(p, 0, -1, 0)
        b.box(quay, 38, 4.2, 36, ink)
        b.glow.box(add(quay, 0, 4.2, 0), 38.1, 0.37, 36.1, b.pick(neon))
      }
      for (let layer = 0; layer < 3; layer++) {
        const p = b.shore(sign, z + layer * 19, 28, b.rand(45, 54) + layer * 47)
        const h = b.rand(39, 126) + layer * b.rand(6, 39)
        tower(b, p, b.rand(21, 38), h, b.rand(24, 35), sign, layer === 0 && i % 2 === 0)
      }
    }
    if (b.variant === 2 && i % 11 === 8) skytrain(b, d, 103)
    if (i % 4 === 3) b.section()
  }
}
