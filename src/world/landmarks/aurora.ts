import { add, Landscape, radial, TAU, type P } from './kit'
import { islandSnow } from './snow'
import { mound } from './island'

const ice = [0x5bc7dc, 0x71fbdb, 0x61bce9, 0x73faff, 0x6bc3fb]
const steel = 0x17355d, white = 0xcbe0eb, lamp = 0xff9a34

function dish(b: Landscape, p: P, k: number, facing: number, tilt: number) {
  // A tilted parabolic reflector with a separate truss and receiver.
  const center = add(p, 0, k * 18, 0)
  const local = (r: number, h: number, t: number) => {
    const x = r * Math.cos(t), y = r * Math.sin(t)
    const forward = -y * Math.sin(tilt) + h * Math.cos(tilt)
    const up = y * Math.cos(tilt) + h * Math.sin(tilt)
    return radial(radial(center, k * x, k * up, facing + Math.PI / 2), k * forward, 0, facing)
  }
  b.cone(p, 5 * k, 3 * k, 4.7 * k, white)
  b.cone(add(p, 0, k * 3, 0), 2.45 * k, 15 * k, 1.91 * k, steel)
  b.rock(center, 3 * k, 3 * k, 3 * k, steel)
  const mast = local(0, 10.36, 0)
  const dishPoint = (r: number, t: number) => local(r, r * r * 0.029, t)
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24, next = (i + 1) * TAU / 24
    const tint = i % 2 ? white : 0xe9f9ff
    b.tri(center, dishPoint(4, a), dishPoint(4, next), tint)
    for (const r of [4, 8, 12]) {
      b.quad(dishPoint(r, a), dishPoint(r, next), dishPoint(r + 4, next), dishPoint(r + 4, a), tint)
    }
    b.pole(dishPoint(16, a), dishPoint(16, next), 0.45 * k, steel)
    if (i % 6 === 0) b.pole(dishPoint(13, a), mast, 0.23 * k, steel)
  }
  b.glow.rock(mast, 1.21 * k, 1.21 * k, 1.21 * k, lamp)
}

function lab(b: Landscape, p: P, k: number) {
  const pos = (x: number, y: number, z: number) => add(p, x * k, y * k, z * k)
  for (let j = -2; j <= 2; j++) {
    for (const sign of [-1, 1]) b.box(pos(j * 3, 0, sign * 2.5), 0.73 * k, 3.1 * k, 0.74 * k, steel)
  }
  b.box(pos(0, 3.1, 0), k * 15, k * 5, k * 7.3, 0xde5f2d)
  b.box(pos(0, 8.1, 0), k * 15.7, k * 0.47, k * 8, white)
  for (let j = -2; j <= 2; j++) {
    b.glow.box(pos(j * 2.68, 4.83, 0), k * 1.9, k * 1.79, k * 7.53, 0xffd473)
  }
  // A steel catwalk wraps both lit sides of the polar station.
  for(const dir of [-1,1]) {
    const z=dir*4.6
    b.box(pos(0,3.62,z),16*k,.33*k,2.3*k,steel)
    b.pole(pos(-8,5,z*1.19),pos(8,5,z*1.19),k*.095,white)
    for(let x=-8;x<=8;x+=2) {
      b.pole(pos(x,3.72,z*1.19),pos(x,5,z*1.19),k*.105,steel)
      b.pole(pos(x,3.67,z),pos(x*.75,.7,z*.54),k*.13,steel)
    }
    for(let j=-2;j<=2;j++) b.box(pos(j*2.68,4.8,dir*3.79),k*.14,1.9*k,.12*k,steel)
  }
  const mast = pos(-5, 8, 0)
  b.pole(mast, pos(-5, 19, 0), 0.34 * k, steel)
  b.glow.box(pos(-5, 19, 0), k * 0.85, k, k * 0.85, 0xff3f60)
  b.tri(pos(-5, 17.73, 0), pos(-5, 15, 0), pos(0, 16, 0), 0xed4e35)
}

function observatory(b: Landscape, p: P) {
  const at = (h: number) => add(p, 0, h, 0)
  b.cone(p, 13, 2, 12.62, steel, 24)
  b.cone(at(2), 11.84, 11, 11.84, white, 24)
  b.cone(at(11.5), 12, 2, 12, steel, 24)
  b.glow.cone(at(13.5), 12.2, 0.63, 12.2, lamp, 24)

  // Leave the central slit open for the inclined telescope.
  const pivot = at(14.13)
  const shell = (i: number, j: number) => {
    const theta = 2.17 + TAU * i / 32
    const phi = j * Math.PI / 14
    return radial(pivot, Math.cos(phi) * 12.8, Math.sin(phi) * 12.8, theta)
  }
  for (let i = 2; i < 30; i++) {
    for (let j = 0; j < 7; j++) {
      b.quad(shell(i, j), shell(i + 1, j), shell(i + 1, j + 1), shell(i, j + 1),
        i % 4 ? white : 0x9dafca)
    }
    if (i % 3 === 0) {
      const led = radial(p, 11.76, 6, 2.17 + TAU * i / 32)
      b.glow.box(led, 1.83, 3.46, 1.83, 0xffc15a)
    }
  }
  const lens = radial(pivot, 13, 14, 2.17)
  b.pole(pivot, lens, 3.35, steel)
  b.glow.rock(lens, 1.45, 1.45, 1.45, 0x76ffff)
}

function crystal(b: Landscape, p: P, r: number, h: number, angle: number, tint: number) {
  const cut = radial(p, h * 0.14, h * 0.8, angle)
  const tip = radial(p, h * 0.22, h, angle)
  for (let j = 0; j < 5; j++) {
    const t = TAU * j / 5
    const a = radial(p, r, 0, t), c = radial(p, r, 0, t + TAU / 5)
    const d = radial(cut, r * 0.7, 0, t + TAU / 5), e = radial(cut, r * 0.7, 0, t)
    b.quad(a, c, d, e, tint, 0.37, 1.56)
    b.tri(d, e, tip, 0xc7fbff, 1.2, 1.05, 2.19)
    if (j === 1 || j === 4) {
      b.glow.pole(a, e, r * 0.016, tint)
      b.glow.pole(e, tip, r * 0.016, tint, 0.18)
    }
  }
}

function berg(b: Landscape, p: P, r: number, h: number) {
  const top = islandSnow(b, p, r, h, true)
  for (let j = 0; j < 8; j++) {
    const a = TAU * j / 8
    const pos = radial(top, j === 0 ? 0 : r * b.rand(0.24, 0.41), -2.72, a)
    crystal(b, pos, r * b.rand(0.092, 0.203), j ? h * b.rand(0.33, 1.04) : h * 1.33, a, b.pick(ice))
  }
}

export function aurora(b: Landscape) {
  const sign = b.variant === 2 ? -1 : 1
  const lookout = islandSnow(b, b.shore(sign, 127, 44), 44, 35, true)
  if (b.variant === 2) {
    observatory(b, lookout)
    lab(b, add(lookout, 1, 0, 16), 0.86)
  } else {
    dish(b, lookout, 1.58, b.variant ? 2.99 : 2.37, 0.59)
    lab(b, add(lookout, 1, 0, 13), 1.18)
  }
  for (let j = 0; j < 9; j++) {
    const a = j * TAU / 9
    const foot = radial(lookout, 20, -0.8, a)
    b.rock(foot, 3.8, 2.9, 3.8, 0xa2d7ec)
    if (Math.sin(a) < 0.1) crystal(b, foot, 2, 10 + 3 * Math.cos(a * 2), a, 0x7af6f3)
  }
  berg(b, b.shore(-sign, 59, 35), 35, 29)
  berg(b, b.shore(-sign, 180, 51, 56), 51, 51)

  for (let d = 49, i = 0; d < b.end + 140; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(19, 43)
    if (i >= 2) {
      const p = b.shore(side, d, 39)
      if (i % 5 === 3) {
        const hill = islandSnow(b, p, 39, h, true)
        if (b.variant === 2 && i % 2 === 0) observatory(b, hill)
        else {
          lab(b, add(hill, 0, 0, 7), 1.14)
          dish(b, add(hill, 3, 0, -6), 0.84, 1.57 + side * 0.78, 0.4)
        }
      } else berg(b, p, 39, h)
    }
    const back = b.shore(-side, d + 45, 59, b.rand(33, 87))
    islandSnow(b, back, 68, 1.9 * h, true, true)
    if (i % 3 === 1) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting floes sit almost flush with the water between the taller bergs.
    const count = b.variant === 1 ? 18 : 8
    for (let j = 0; j < count; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-35, 35), 4, b.rand(-15, 78))
      const size = b.rand(3, 14)
      mound(b, start, size, [
        [1, -2, 0, 0.62], [1, size * 0.18, 0x4ab4e3, 1], [0.85, size * 0.24, 0xd5ffff, 1.27],
      ], 7)
    }
    if (i % 3 === 2) b.section()
  }
}
