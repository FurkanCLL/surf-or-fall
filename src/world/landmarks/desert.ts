import { destination, ropeCrossing } from './headlands'
import { badlands, desertTown } from './basins'
import { add, Landscape, radial, TAU, type P } from './kit'
import { flock, mound } from './island'

const strata = [0xb44c34, 0xd86939, 0x9e412f, 0xe87f41, 0xeea451]
const green = [0x49794b, 0x548353, 0x7d994d]

function cactus(b: Landscape, p: P, h: number, angle: number) {
  const tint = b.pick(green)
  const r = h * 0.075
  b.cone(p, r, h, r * 0.84, tint, 7)
  b.rock(add(p, 0, h, 0), r * 0.89, r * 0.82, r * 0.85, tint)
  // Little clusters of prickly pear flowers on the taller plants.
  if (h > 9.2) {
    for (let j = 0; j < 3; j++) {
      const bud = radial(p, r * 0.67, h + 0.46 * r, angle + j * 2.1)
      b.rock(bud, 0.31 * r, 0.57 * r, 0.31 * r, j ? 0xfe4141 : 0xffc33f)
    }
  }
  for (const sign of [-1, 1]) {
    const fork = add(p, 0, h * b.rand(0.28, 0.56), 0)
    const elbow = radial(fork, sign * h * 0.24, h * 0.07, angle)
    const length = h * b.rand(0.15, 0.39)
    b.pole(fork, elbow, r * 0.9, tint)
    b.cone(elbow, r * 0.73, length, r * 0.69, tint, 6)
    b.rock(add(elbow, 0, length, 0), r * 0.68, r * 0.6, r * 0.64, tint)
  }
}

function mesa(b: Landscape, p: P, r: number, h: number) {
  const ledge = h < 36 ? 0.71 : 0.54
  const top = mound(b, p, r, [
    [1, -3, 0, 0.64], [0.86, 2, 0xf0ac60, 1],
    [0.83, h * 0.21, 0xe69252, 0.78], [ledge + 0.1, h * 0.42, 0xb54a30, 0.9],
    [ledge, h * 0.53, 0xb95b36, 0.94], [ledge, h * 0.61, 0xec9356, 0.93],
    // Thin seams and deeper overhangs break up the vertical sandstone.
    [ledge - 0.02,h*.72,0xc55833,.74], [ledge+.01,h*.735,0xffac5d,1.07],
    [ledge - 0.04,h*.815,0xab482a,.72], [ledge-.038,h*.83,0x823329,.87],
    [ledge - 0.02, h * 0.91, 0xbc502c, 0.57], [ledge + 0.01, h * 0.95, 0x9c3d30, 0.81],
    [ledge, h, 0xf99850, 1.13],
  ], 13)
  for (let i = 0; i < 16; i++) {
    const angle = i * TAU / 16
    const base = radial(p, r * b.rand(0.65, 0.91), h * 0.12, angle)
    const size = r * b.rand(0.09, 0.23)
    b.rock(base, size, h * b.rand(0.15, 0.35), size, b.pick(strata))

    const patch = radial(top, r * b.rand(0.31, ledge * 0.82), -0.46, angle)
    b.rock(patch, size * 0.56, size * 0.28, size * 0.58, b.pick(strata))
    if (i % 4 === 1) cactus(b, patch, b.rand(4, 12), b.rand(0, TAU))
  }
  return top
}

// A sandstone bridge built from concentric, chipped courses of stone.
function arch(b: Landscape, p: P, k: number, angle: number) {
  const n = 15
  const rim: P[][] = []
  for (let j = 0; j <= n; j++) {
    const a = j * Math.PI / n
    const at = (r: number, depth: number) =>
      radial(radial(p, r * k * Math.cos(a), r * k * Math.sin(a) * 1.24, angle), depth * k, 0, angle + Math.PI / 2)
    const outer = b.rand(28, 30)
    const inner = b.rand(18, 20)
    const shape = [
      at(inner, 6), at(inner + 2.4, 8), at(outer - 2.1, 7.3), at(outer, 6),
      at(outer, -6), at(outer - 2.1, -7.3), at(inner + 2.4, -8), at(inner, -6),
    ]
    rim.push(shape)
    if (!j) continue
    for (let i = 0; i < shape.length; i++) {
      const prev = rim[j - 1], next = (i + 1) % shape.length
      const color = [0x9c422f, 0xd66537, 0xe8864a, 0xf8a65d, 0xe8864a, 0xcd5b31, 0xab402c, 0x8e3c2a][i]
      b.quad(prev[i], prev[next], shape[next], shape[i], color, 0.95, b.rand(0.92, 1.08))
    }
  }
  for (const sign of [-1, 1]) {
    b.rock(radial(p, sign * 24 * k, 0, angle), 10 * k, 12 * k, 11 * k, 0xb84d2d)
  }
}

function windpump(b: Landscape, p: P, h: number) {
  const rusty = 0x7d3b29
  const width = 0.14 * h
  for (const sign of [-1, 1]) {
    const a = add(p, sign * width, 0, -width)
    const c = add(p, -sign * width, 0, width)
    const mast = add(p, 0, h, 0)
    b.pole(a, mast, 0.76, rusty)
    b.pole(c, mast, 0.76, rusty)
    for (let j = 0; j < 4; j++) {
      const place = (i: number, side: number) =>
        add(p, side * (1 - i / 5) * width, h * i / 5, sign * width * (1 - i / 5))
      b.pole(place(j, 1), place(j + 1, -1), 0.35, rusty)
      b.pole(place(j, -1), place(j + 1, 1), 0.35, rusty)
    }
  }
  const center = add(p, 0, h, 3.5)
  b.box(add(center, 0, -1.02, -3), 2.6, 2.22, 7, rusty)
  for (let j = 0; j < 18; j++) {
    const at = (turn: number, r: number) => {
      const a = (turn + j) * TAU / 18
      return add(center, Math.cos(a) * r * h, Math.sin(a) * r * h, 0)
    }
    b.pole(center, at(0, 0.36), 0.23, rusty)
    b.pole(at(0, 0.326), at(1, 0.326), 0.21, rusty)
    b.quad(at(0, 0.16), at(0.57, 0.16), at(0.84, 0.42), at(0, 0.42),
      j % 3 ? 0xe9c9a1 : 0xc63c22, 0.72, 1)
  }
  b.rock(center, 1.53, 1.53, 1.64, 0xbd351b)
}

function stack(b: Landscape, p: P, k: number) {
  // A wind-eroded cap balanced on a fluted neck.
  mound(b, p, k * 12, [
    [1, -1, 0, 0.82], [0.61, 8 * k, 0xb8512d, 0.91],
    [0.36, 20 * k, 0xdc6940, 0.88], [0.31, 24 * k, 0xffaa52, 0.8],
    [0.26, 30 * k, 0xc25329, 0.51], [0.8, 33 * k, 0x9a3724, 0.9],
    [0.89, 37 * k, 0xb94f2f, 0.95], [0.8, 40 * k, 0xf89a53, 1.14],
  ], 9)
}

export function desert(b: Landscape) {
  if(b.variant===1)return desertTown(b)
  if(b.variant===2)return badlands(b)
  const side = -1
  ropeCrossing(b,508)
  const intro = mesa(b, b.shore(side, 102, 47), 47, 33)
  arch(b,intro,1.09,side*.52)
  windpump(b,b.shore(1,153,23),53)
  flock(b, add(intro, 0, 49, 4), 7)
  const corner = mesa(b, b.shore(-side, 33, 22), 22, 43)
  cactus(b, corner, 17, -side * 0.52)

  for (let d = 13, i = 0; d < b.end - 12; d += 81, i++) {
    for (const sign of [-1, 1]) {
      const back = b.shore(sign, d + 47, 64, b.rand(29, 95))
      const h = b.rand(49,115)
      const crown = mesa(b, back, 65, h)
      if (i===0 || i===9) {
        // Narrow, eroded sandstone spires above the skyline.
        for (const x of [-1, 1]) {
          const base = add(crown, x * 14, 0, x * 7)
          const spike = b.rand(23, 50)
          mound(b, base, 15, [
            [1, -1, 0, 0.7], [0.6, spike * 0.4, 0xd86a32, 1],
            [0.49, spike * 0.89, 0xab462a, 0.61],
            [0.63, spike * 0.92, 0x99432b, 0.68], [0.6, spike, 0xff9f4b, 1.1],
          ], 8)
        }
      }
      if (!i || (i === 1 && sign === side)) continue
      const r = b.rand(28, 43)
      const close = b.shore(sign, d + sign * 21, r, b.rand(0, 6))
      const ledge = mesa(b,close,r,b.rand(12,52))
      if (i===6 && sign===side)stack(b,ledge,.78)
      if (i===8 && sign===-side) {
        // Split the canyon into an abandoned mining stretch and open river.
        for(let n=-2;n<=2;n++) {
          const q=add(ledge,n*4,0,0)
          b.pole(q,add(q,0,15,0),.45,0x6a3929)
          b.pole(q,add(q,4,15,0),.34,0x754028)
        }
        b.box(add(ledge,0,15,0),24,2,9,0x914524)
        b.box(add(ledge,0,17,0),15,9,8,0xc35736)
        for(let x=-5;x<=5;x+=2.5)b.box(add(ledge,x,19,4),1.6,4,.27,0x331d22)
        flock(b, add(ledge, -sign * 18, 41, 0), 5)
      }
    }
    if (i % 3 === 2) b.section()
  }
  const end=destination(b)
  for(const side of [-1,1]) {
    const p=mesa(b,end(side*93,0,117),66,side>0?76:49)
    stack(b,p,side>0?1.38:.79)
  }
  arch(b,end(0,0,148),2.14,.08)
  for(let j=-3;j<=3;j++)mesa(b,end(j*62,0,253),54,b.rand(60,125))
}
