import { add, TAU, type Landscape, type P } from '../kit'
import { destination } from '../headlands'

const cyan = 0x5befff, cream = 0xffdb94, dark = 0x24203d, rose = 0xff418a

// Giant concert shells on the water. Each segment has two curved skins
// and its own lit seam rather than a stack of shrinking cylinders.
function opera(b: Landscape, p: P) {
  b.box(p, 158, 12, 70, 0x443570)
  for (let n = -3; n <= 3; n++) {
    const s = n < 0 ? -1 : 1, h = 78 - 14 * Math.abs(n)
    const at = (i: number, j: number): P => {
      const t = i / 16, a = j * Math.PI / 14
      return add(p, n * 18 + s * t * 26 + Math.cos(a) * 14 * (1 - t), 12 + t * h, 18 * Math.sin(a) * (1 - t * t) - t * t * 19)
    }
    for (let i = 0; i < 16; i++) for (let j = 0; j < 14; j++) {
      b.glow.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j),
        n % 2 ? 0x80eaff : 0xff9bc5, .18 + .66 * i / 16, .24 + .73 * i / 16)
      if (j % 4 === 0) b.glow.pole(at(i, j), at(i + 1, j), .24, 0xffeee0)
    }
  }
  for (let i = -16; i <= 16; i++) {
    const q = add(p, i * 4.6, 12, 29)
    b.pole(q, add(q, 0, 8, 0), .7, 0x9358a7)
    b.glow.box(add(q, 0, 2, 0), .37, 5, .82, cream)
  }
  b.glow.box(add(p, 0, 10, 0), 160, .86, 72, rose)
}

// A lantern float shaped like a folding fan. Draw the ribs separately
// from the paper so the two colours meet on real folds.
function fan(b: Landscape, p: P, k: number) {
  const pos = (i: number, r: number) => {
    const a = .27 + i * (Math.PI - .54) / 48
    return add(p, k * r * Math.cos(a), r * k * Math.sin(a), k * (i % 2 ? 2 : 0))
  }
  for (let i = 0; i < 48; i++) {
    b.pole(p, pos(i, 48), .25 * k, cream)
    const paint = i % 2 ? 0xc22546 : 0xf9443e
    for (const [a, d, c] of [[13, 32, paint], [32, 33, cream], [33, 43, paint], [43, 45, cream], [45, 52, paint]]) {
      b.glow.quad(pos(i, a), pos(i + 1, a), pos(i + 1, d), pos(i, d), c, .44, 1)
    }
  }
  for (let i = -2; i <= 2; i++) {
    const q = add(p, i * 13 * k, (25 - 1.6 * i * i) * k, 4 * k)
    for (let j = 0; j < 5; j++) b.glow.rock(add(q, Math.cos(j * TAU / 5) * 2 * k, Math.sin(j * TAU / 5) * 2 * k, 0), k * 1.6, k * 1.6, .4 * k, cream)
  }
  b.pole([p[0], 0, p[2]], p, 3, k > 1 ? dark : rose)
}

function terminal(b: Landscape, p: P) {
  const at = (x: number, y: number, d = 0) => add(p, x, y, d)
  b.box(p, 171, 43, 29, 0x483453)
  b.box(at(0, 43), 49, 34, 32, 0x513850)
  for (let i = -8; i <= 8; i++) {
    b.box(at(i * 10, 3, 15), 7, 36, 1, dark)
    for (let j = 0; j < 4; j++) b.glow.box(at(i * 10, 6 + j * 8, 15.7), 6.4, 6, .45, (i + j) % 3 ? cream : 0x9a5d6e)
    b.pole(at(i * 10, 0, 16.3), at(i * 10, 38, 16.3), .32, dark)
  }
  for (const y of [3, 33, 42]) b.glow.box(at(0, y, 16), 172, 1.3, 1, 0xff752b)
  const point = (n: number, r: number) => at(r * Math.sin(n * TAU / 60), 58 + r * Math.cos(n * TAU / 60), 17)
  for (let i = 0; i < 60; i++) {
    b.tri(at(0, 58, 16.3), point(i, 17), point(i + 1, 17), dark)
    b.glow.pole(point(i, 17), point(i + 1, 17), .61, cream)
    b.glow.pole(point(i, 16), point(i, i % 5 ? 15 : 13), .36, cream)
  }
  b.glow.pole(at(0, 58, 18), at(-7, 64, 18), .81, cream)
  b.glow.pole(at(0, 58, 18), at(9, 65, 18), .63, cream)
  for (const side of [-1, 1]) {
    const x = side * 37
    for (let i = 0; i < 5; i++) {
      const y = 43 + i * 7, w = 23 - i * 2.7
      b.box(at(x, y), w, 7, w, 0x583956)
      b.glow.box(at(x, y + 5), w + 1, .65, w + 1, cyan)
    }
    b.glow.pole(at(x, 76), at(x, 104), .54, cream)
  }
}

export function cityFinale(b: Landscape, kind: 'opera' | 'fan' | 'terminal') {
  const at = destination(b)
  if (kind === 'opera') opera(b, at(0, 0, 142))
  else if (kind === 'fan') {
    fan(b, at(0, 25, 132), 1.3)
    for (const side of [-1, 1]) fan(b, at(66 * side, 22, 157), .69)
  } else terminal(b, at(0, 0, 143))
  // Return the skyline across the far bank so the city does not split
  // open in the centre of the frame on the last turn.
  for (let i = -8; i <= 8; i++) {
    const p = at(i * 21, 0, b.rand(214, 282)), h = b.rand(62, 157)
    b.box(p, 19, h, 18, dark)
    for (let y = 17; y < h - 5; y += 5) for (let x = -7; x < 8; x += 4) {
      if (b.rand() < .68) b.glow.box(add(p, x, y, 9.12), 2.7, 2.4, .4, b.pick([cream, rose, cyan, 0x7376a4]))
    }
    b.glow.box(add(p, 0, h, 0), 19.6, 1, 18.3, i % 2 ? cyan : rose)
  }
}

export function riversideStage(b: Landscape, p: P) {
  b.box(p, 33, 13, 38, dark)
  for (let i = 0; i < 21; i++) {
    const q = add(p, 12 * Math.cos(i * TAU / 21), 13, 12 * Math.sin(i * TAU / 21))
    const h = 12 + 29 * (.5 + .5 * Math.sin(i * 4.2))
    b.glow.pole(q, add(q, 0, h, 0), .97, i % 3 ? rose : cyan)
    b.glow.rock(add(q, 0, h, 0), 1.2, 1.53, 1.2, cream)
  }
}
