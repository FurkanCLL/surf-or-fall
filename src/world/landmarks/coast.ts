import { add, Landscape, mix, radial, TAU, type P } from './kit'
import { flock, foam, mound } from './island'

const leaves = [0x337859, 0x5da641, 0x7ab845, 0x3e9652, 0x9dc43e]
const stones = [0x806765, 0xc98e69, 0xb47d61, 0xdda779]
const white = 0xfff2d5, red = 0xf13921, iron = 0x243b4c

function palm(b: Landscape, p: P, h: number, bend: number, close = false) {
  // Lean toward the water, then straighten the top of the trunk.
  const sections = close ? 12 : 5
  let base = p
  for (let i = 1; i <= sections; i++) {
    const t = i / sections
    const end = radial(p, h * 0.3 * Math.sin(t * 1.65), h * t, bend)
    const r = (0.046 - t * 0.025) * h
    b.cone(base, r, h / sections, r * 0.82, i % 2 ? 0x926142 : 0xad7547,
      close ? 7 : 5, end[0] - base[0], end[2] - base[2], false)
    base = end
  }

  // Each pair of leaflets falls away from a raised spine. A small gap at
  // the edge of each joint cuts the notched silhouette of a coconut palm.
  const phase = b.rand(0, TAU)
  const count = close ? 17 : 12, cuts = close ? 14 : 6
  for (let i = 0; i < count; i++) {
    const t = i / count, angle = phase + i * 2.4
    const size = h * b.rand(0.39, 0.51)
    const reach = size * (1 - 0.29 * t * t)
    const tint = leaves[Math.floor(t * 4.99)]
    const spine = (u: number) => radial(base, reach * u,
      size * ((-0.64 + t * 0.98) * u + 1.52 * u * (1 - u)), angle + 0.1 * u)
    let a = base, prevWidth = 0
    for (let j = 1; j <= cuts; j++) {
      const u = j / cuts, c = spine(u)
      const width = Math.sin(Math.PI * u) ** 0.71 * size * 0.155
      for (const side of [-1, 1]) {
        const across = angle + side * 1.19
        const edgeA = radial(a, prevWidth * 0.71, -prevWidth * 0.27, across)
        const edgeC = radial(c, width, -width * 0.72, across - 0.25 * side)
        const shade = (side < 0 ? 1.16 : 0.81) * (j % 2 ? 1.13 : 0.91)
        if (j === 1) b.tri(a, c, edgeC, tint, shade)
        else if (j === cuts) b.tri(a, c, edgeA, tint, shade)
        else {
          // Short interior ribs join the fan without closing the outer slits.
          b.tri(a, edgeA, edgeC, tint, shade * 0.86, shade, shade)
          b.tri(a, edgeC, c, tint, shade * 0.8, shade, shade * 0.88)
          const rib = radial(c, width * 0.62, -width * 0.24, across)
          b.tri(c, edgeC, rib, tint, shade * 0.83)
        }
      }
      a = c
      prevWidth = width
    }
  }
  if (close) {
    for (let i = 0; i < 5; i++) {
      b.rock(radial(base, h * 0.035, -h * 0.04, i * 1.3), h * 0.026, h * 0.04, h * 0.024, 0x664334)
    }
  }
}

function lighthouse(b: Landscape, p: P, k: number) {
  const pos = (x: number, y: number, z: number) => add(p, x * k, y * k, z * k)
  function drum(y: number, h: number, lower: number, upper: number, color: number) {
    b.cone(pos(0, y, 0), lower * k, h * k, upper * k, color, 18)
  }

  // A masonry plinth under the painted tower and a small keeper's entrance.
  drum(-0.15, 1.65, 7.1, 6.7, 0x9d8d80)
  drum(1.5, 1.5, 6.1, 5.3, white)
  for (let i = 0; i < 5; i++) {
    const r = 5.3 - i * 0.36
    drum(3 + 4.8 * i, 4.8, r, r - 0.36, i % 2 ? red : white)
    const center = radial(p, (r - 0.19) * k, (4.65 + 4.8 * i) * k, 2.24)
    b.box(center, 0.96 * k, 1.73 * k, 0.96 * k, iron)
  }
  b.box(pos(0, 1.4, 5.2), 3.8 * k, 4.5 * k, 2.15 * k, white)
  b.box(pos(0, 1.4, 6.31), 2 * k, 3.55 * k, 0.16 * k, iron)
  b.box(pos(0, 5.9, 5.4), 4.2 * k, 0.48 * k, 2.55 * k, red)
  // Brace the lantern gallery with cast-iron brackets above the masonry.
  for(let i=0;i<12;i++) {
    const a=TAU*i/12
    b.pole(radial(p,3.65*k,25.25*k,a),radial(p,4.78*k,28.5*k,a),.19*k,iron)
    b.pole(radial(p,4.69*k,29.67*k,a),radial(p,4.69*k,29.67*k,a+TAU/12),.076*k,iron)
  }
  for(const x of [-1,1]) b.glow.box(pos(x*1.43,4.14,6.47),.38*k,.69*k,.29*k,0xffcb70)
  drum(27, 1.4, 3.5, 4.8, white)
  drum(28.4, 0.56, 4.9, 4.9, iron)
  drum(28.96, 1.8, 3.12, 3.12, red)

  // The railing and panes read as separate silhouettes against the sky.
  b.glow.cone(pos(0, 30.76, 0), 2.84 * k, 4.1 * k, 2.84 * k, 0xffd76d, 12)
  for (let i = 0; i < 12; i++) {
    const angle = TAU * i / 12
    const rail = radial(p, 4.68 * k, 30.36 * k, angle)
    const next = radial(p, 4.68 * k, 30.36 * k, angle + TAU / 12)
    b.pole(rail, next, 0.12 * k, iron)
    b.pole(rail, add(rail, 0, -1.62 * k, 0), 0.1 * k, iron)
    const pane = radial(p, 2.89 * k, 30.5 * k, angle)
    b.pole(pane, add(pane, 0, 4.38 * k, 0), 0.18 * k, iron)
  }
  drum(34.85, 0.5, 3.49, 3.49, iron)
  drum(35.35, 2.55, 3.55, 0.55, red)
  b.tri(pos(0,40.31,0),pos(-4,39.82,.38),pos(0,38.44,0),red)
  drum(37.9, 2.6, 0.18, 0.12, iron)
  b.rock(pos(0, 40.5, 0), 0.37 * k, 0.43 * k, 0.37 * k, 0xffc742)
}

function yacht(b: Landscape, p: P, k: number, angle: number, color: number) {
  const at = (x: number, y: number, z = 0) =>
    radial(radial(p, x * k, y * k, angle), z * k, 0, angle + Math.PI / 2)
  const mast = at(0, 17)
  b.pole(p, mast, 0.16 * k, iron)
  b.tri(mast, at(0, 16.2), at(2.4, 16.6), color)
  for (const sign of [-1, 1]) {
    const beam = at(0, 1.42, 1.65 * sign)
    b.quad(at(-5.4, -0.5), at(0, -0.5, 1.25 * sign), beam, at(-6.42, 1.42), white)
    b.quad(at(6.7, -0.5), at(0, -0.5, 1.25 * sign), beam, at(8.43, 1.9), white)
    b.tri(at(-6.42, 1.42), beam, at(8.43, 1.9), 0xb17b53)
    const tip = at(sign * 0.17, sign > 0 ? 14.8 : 16.1)
    const heel = at(sign * 0.2, 2.7), clew = at(sign > 0 ? 7.65 : -5.68, 3.1)
    const belly = at(sign * 2.45, 6.6, 1.06)
    const stripe = sign > 0 ? white : color
    b.tri(tip, heel, belly, stripe)
    b.tri(tip, belly, clew, stripe)
    b.tri(heel, clew, belly, white)
    b.tri(at(-5, 0.16, sign), at(-20, 0.16, sign * 4.5),
      at(-13, 0.16, sign * 4), 0xcdfffa)
  }
}

// Tall offshore turbines break the open horizon on Typhoon.
function turbine(b: Landscape, p: P, h: number, roll: number) {
  const hub = add(p, 0, h, h * 0.044)
  b.cone(p, 4.3, h * 0.14, 3.2, 0xf5a122)
  b.cone(add(p, 0, h * 0.14, 0), 2.71, h * 0.86, 1.33, 0xe6edf1)
  b.box(add(hub, 0, -2, -3.4), 4, 4.8, 8, 0xecebe9)
  b.rock(add(hub, 0, 0, 1.23), 2.36, 2.36, 2.76, 0xdddccd)
  for (let i = 0; i < 3; i++) {
    const a = roll + i * TAU / 3
    const blade = (length: number, width: number) => add(hub,
      h * (Math.cos(a) * length + Math.sin(a) * width),
      h * (Math.sin(a) * length - Math.cos(a) * width), 1.34 + 1.4 * length)
    const wide = blade(0.16, 0.048), heel = blade(0.16, -0.02)
    b.quad(blade(0, -0.013), blade(0, 0.013), wide, heel, 0xe4f6fd)
    b.quad(heel, wide, blade(0.39, 0.017), blade(0.39, -0.006), 0xffffff)
    b.tri(blade(0.39, -0.006), blade(0.39, 0.017), blade(0.48, 0), red)
  }
}

function island(b: Landscape, p: P, radius: number, h: number, hero = false) {
  const top = mound(b, p, radius, [
    [1, -2, 0, 0.45], [0.92, 1.5, 0xffdda0, 1.24],
    [0.8, 2.1, 0xffe6aa, 1], [0.72, 2.35, 0xe7a274, 0.58],
    [0.65, h * 0.66, 0xc68464, 0.95], [0.55, h - 1.9, 0xe0a273, 0.76],
    [0.54, h - 1.2, 0x65943e, 0.69], [0.47, h, 0x9fc44a, 1],
  ], hero ? 18 : 10)
  foam(b, p, radius, hero ? 10 : 6)
  for (let i = 0; i < (hero ? 39 : 13); i++) {
    const angle = i * 2.4
    const size = radius * b.rand(0.058, 0.178)
    const trunk = radial(p, radius * b.rand(0.56, 0.68), h * 0.32, angle)
    b.rock(trunk, size, h * b.rand(0.28, 0.63), size * 1.15, b.pick(stones))
    if (i % 2 === 0) {
      const stone = radial(p, radius * b.rand(0.76, 0.84), 1.94, angle + 0.05)
      b.rock(stone, size * 0.69, size * b.rand(0.34, 0.72), size * 0.62, b.pick(stones))
      b.rock(radial(stone, size * 0.68, -0.3, angle), size * 0.31, size * 0.36, size * 0.33, b.pick(stones))
    }
    if (i % 3 === 0) {
      const rock = radial(p, radius * b.rand(0.86, 1.07), 0, angle)
      b.rock(rock, size, size * 0.6, size * 0.78, b.pick(stones))
    }
    const crown = radial(top, radius * b.rand(0.29, 0.465), -0.5, angle)
    b.rock(crown, size, size * b.rand(0.59, 1.07), size, b.pick(leaves))
    for (let j = 0; j < (hero ? 3 : 1); j++) {
      const leaf = radial(crown, size * 0.75, size * b.rand(0.12, 0.6), angle + j * 2.4)
      b.rock(leaf, size * 0.48, size * b.rand(0.25, 0.49), size * 0.51, b.pick(leaves))
    }
    if (hero) {
      const vine = radial(top, radius * 0.54, -2.2, angle)
      b.rock(vine, size * 0.62, size * b.rand(0.62, 1.78), size * 0.67, b.pick(leaves))
      // Narrow hanging vines catch the light below the leafy canopy.
      for (let j = 0; j < 3; j++) {
        const end = radial(vine, size * 0.37, 0, angle + j - 1)
        const len = size * b.rand(0.8, 2.2)
        b.pole(end, add(end, 0, -len, 0), size * 0.19, b.pick(leaves), 0.09)
      }
    }
  }
  return top
}

function village(b: Landscape, p: P, radius: number) {
  for (let i = 0; i < 5; i++) {
    const origin = radial(p, radius * 0.21, 0, i * 1.26)
    const h = b.rand(2.7, 5)
    b.box(origin, 5.3, h, 5.4, white)
    b.box(add(origin, 0, 0, 2.72), 1.2, 2.2, 0.15, 0x21818c)
    b.cone(add(origin, 0, h, 0), 4.6, 1.9, 0, 0xc7482e, 4)
  }
}

// A long pier punctuated by navigation lights on the harbour map.
function jetty(b: Landscape, start: P, end: P) {
  const n = Math.ceil(Math.hypot(start[0] - end[0], start[2] - end[2]) / 4)
  for (let i = 0; i <= n; i++) {
    const p = mix(start, end, i / n)
    b.rock(p, 4.75, b.rand(3, 5), 4.75, 0x81797a)
    b.box(add(p, 0, 4, 0), 5, 1, 5, 0xede6cb)
    if (i % 5 === 0) {
      b.cone(add(p, 0, 5, 0), 0.65, 2.5, 0.6, red)
      b.glow.box(add(p, 0, 7.5, 0), 0.67, 1.1, 0.67, 0xffdf77)
    }
  }
}

export function coast(b: Landscape) {
  const side = b.variant === 1 ? -1 : 1
  const head = b.shore(side, b.variant ? 99 : 89, 36, 1)
  const platform = island(b, head, 36, 32, true)
  lighthouse(b, platform, 0.94)
  for (let i = 0; i < 4; i++) {
    const angle = (i + 0.28) * 1.57
    palm(b, radial(platform, 12, 0, angle), b.rand(10, 17), angle, true)
  }

  // A pair of palms brackets the opening view without blocking the first bend.
  const shelf = b.shore(-side, 19, 20, b.variant ? 0 : 9)
  const crown = island(b, shelf, 21, b.variant ? 34 : 37, true)
  palm(b, add(crown, 4 * side, 0, -4), 24, side === 1 ? 0.1 : Math.PI, true)
  palm(b, add(crown, -5 * side, 0, 3), 18, side === 1 ? 3.5 : 0, true)
  palm(b, add(crown, side, 0, -1), 15, 1.5, true)
  const harbor = b.shore(-side, 142, 41, 12)
  const hill = island(b, harbor, 39, 17, true)
  village(b, hill, 39)
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6
    palm(b, radial(hill, 13, 0, a), b.rand(12, 23), a)
  }
  if (b.variant === 1) jetty(b, harbor, b.shore(-side, 72, 10))
  if (b.variant === 0) {
    // Keep the taller sail visible above the desktop map title.
    yacht(b, [-4, 0, -112], 1.28, 0.35, 0xff6935)
    yacht(b, [12, 0, -138], 0.81, -0.28, 0x318bd0)
  } else if (b.variant === 1) {
    yacht(b, b.shore(-side, 77, 12, 27), 1.28, 0.35, 0xff6935)
    yacht(b, b.shore(-side, 98, 10, 61), 1.14, -0.28, 0x318bd0)
  } else {
    yacht(b, b.shore(-side, 80, 10, 13), 1.28, 0.35, 0xff6935)
    yacht(b, b.shore(-side, 86, 9, 66), 0.81, -0.28, 0x318bd0)
  }
  if (b.variant === 2) {
    turbine(b, b.shore(-1, 128, 45, 50), 90, 0.15)
    turbine(b, b.shore(-1, 195, 40, 84), 80, -0.44)
    turbine(b, b.shore(-1, 261, 38, 89), 76, 1.12)
  }
  flock(b, add(head, -side * 38, 64, -43), 7)
  flock(b, add(hill, 0, 28, -24), 5)
  b.section()

  for (let d = 236, i = 0; d < b.end + 95; d += b.rand(80, 113), i++) {
    const sign = i % 2 ? -side : side
    const r = b.rand(26, 43)
    const pos = b.shore(sign, d, r, b.rand(0, 15))
    const up = i % 4 === 1 ? 12 : b.rand(23, 52)
    const crest = island(b, pos, r, up)
    if (i % 7 === 4) lighthouse(b, crest, 0.64)
    else if (i % 5 === 1) village(b, crest, r)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.56 + i
      palm(b, radial(crest, r * 0.3, 0, a), b.rand(9, 19), a)
    }
    if (i % 3 === 0) {
      yacht(b, b.shore(-sign, d, 12), b.rand(0.91, 1.68), b.rand(-0.5, 0.5), b.pick([red, white, 0xffbc38]))
      flock(b, add(crest, -sign * 24, 52, -22), 6)
    }
    if (b.variant === 1 && i % 4 === 2) jetty(b, pos, b.shore(sign, d - 56, 11))
    if (b.variant === 2 && i % 3 === 1) turbine(b, b.shore(-sign, d, 29), 58, i * 0.63)
    const far = b.shore(-sign, d + 45, 45, b.rand(62, 125))
    const peak = b.rand(27, 72)
    // Break the horizon with lower stacks and vegetation spilling over rock.
    const ridge = island(b, far, 54, peak * 0.74)
    const shoulder = radial(far, 37, 0, i * 2.4)
    island(b, shoulder, 33, peak * b.rand(0.3, 0.58))
    for (let j = 0; j < 6; j++) {
      const base = radial(ridge, j * 2.7, 0, j * 2.4)
      if (j % 2) palm(b, base, b.rand(11, 24), j * 2.4)
      else b.rock(base, 12, peak * b.rand(0.1, 0.24), 12, b.pick(leaves))
    }
    if (i % 3 === 2) b.section()
  }
}
