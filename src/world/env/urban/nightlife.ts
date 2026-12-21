import { add, mix, radial, TAU, type Landscape, type P } from '../kit'

const iron = 0x272440, rose = 0xff3981, ice = 0x48f5ff, amber = 0xffb03f

// Neon picture signs are drawn in tubing so the outlines and the box
// holding them both have depth when the rider passes close to a building.
export function lightbox(b: Landscape, p: P, k: number, art: number) {
  const pos = (x: number, y: number, d = 1.44) => add(p, x * k, y * k, d * k)
  const stroke = (color: number, points: number[][], r = .22) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [u, v] = points[i]
      b.glow.pole(pos(x, y), pos(u, v), r * k, color)
    }
  }
  const ellipse = (x: number, y: number, w: number, h: number, tint: number) => {
    stroke(tint, Array.from({ length: 29 }, (_, i) => [x + w * Math.cos(i * TAU / 28), y + h * Math.sin(i * TAU / 28)]))
  }
  b.box(pos(0, -11, 0), 17 * k, 22 * k, 2.4 * k, iron)
  stroke(art % 2 ? rose : ice, [[-8, -10], [-8, 10], [8, 10], [8, -10], [-8, -10]])
  // An owl, a steaming ramen bowl, a koi and a mountain sunrise.
  if (art === 0) {
    stroke(rose, [[-6, 7], [0, 4], [6, 7], [5, -3], [3, -6], [0, -8], [-3, -6], [-5, -3], [-6, 7]])
    for (const dir of [-1, 1]) {
      ellipse(dir * 2.7, 1, 2.1, 2.15, amber)
      stroke(ice, [[dir * 2.7, 0], [dir * 2.7, 2]], .49)
    }
    stroke(ice, [[-1, -1], [0, -3], [1, -1]])
  } else if (art === 1) {
    ellipse(0, 0, 6.6, 1.31, amber)
    stroke(rose, [[-6.56, 0], [-5, -4], [-2, -6], [2, -6], [5, -4], [6.56, 0]])
    stroke(amber, [[-2, -7], [2, -7]])
    for (let n = -1; n <= 1; n++) stroke(ice, Array.from({ length: 10 }, (_, i) => [2.5 * n + Math.sin(i * .64) * .68, 2.4 + i * .62]))
  } else if (art === 2) {
    stroke(ice, [[-4, 8], [1, 8], [4, 6], [4, 3], [2, 0], [-2, -3], [-1, -7], [-5, -9], [-4, -3], [-2, 1], [0, 3], [-4, 8]])
    stroke(rose, [[1, 2], [5, 0], [6, -4], [1, -2]])
    stroke(amber, [[-5, 2], [-1, 0], [1, -1], [-2, -3]])
    ellipse(1.42, 5.92, .62, .62, amber)
  } else {
    ellipse(2, 3.8, 3.63, 3.63, rose)
    stroke(ice, [[-7, -4], [-1, 4], [6, -4]])
    stroke(amber, [[-3, 1], [-1, 0], [1, 1]])
    for (let i = 0; i < 3; i++) stroke(rose, [[-6 + i, -4 - i * 1.6], [6 - i, -4 - i * 1.6]])
  }
  for (const x of [-5, 5]) b.pole(pos(x, -11, 0), pos(x, -21, 0), .62 * k, iron)
}

function palm(b: Landscape, p: P, h: number) {
  const crown = add(p, 2, h, 0)
  b.pole(p, crown, .66, iron, .65)
  for (let i = 0; i < 13; i++) {
    const a = 2.41 * i
    const spine = radial(crown, 4.7, 1.6 + i * .24, a)
    const tip = radial(crown, 10.6 - i * .2, -4 + i * .52, a)
    for (const dir of [-1, 1]) {
      const leaf = radial(spine, 1.6, -.6, a + dir * Math.PI / 2)
      b.quad(crown, spine, tip, leaf, dir === 1 ? 0x106579 : 0x173260)
    }
    b.glow.pole(crown, spine, .093, i % 2 ? rose : ice, .02)
  }
}

// A lit boardwalk with striped confectionery stalls. The two rails on the
// pier follow a small roller coaster above it, including the banked return.
export function midway(b: Landscape, p: P, side: number) {
  const at = (x: number, y: number, z: number) => add(p, x * side, y, z)
  b.box(at(0, 4, 0), 27, 2, 94, 0x6f3a5a)
  for (const x of [-12, 11]) {
    b.glow.pole(at(x, 6, -47), at(x, 6, 47), .24, ice)
    for (let n = -45; n <= 45; n += 10) b.pole(at(x, 0, n), at(x, 7, n), .69, iron)
  }
  for (let j = -2; j <= 2; j++) {
    palm(b, at(-10, 6, j * 19), 22 + 7 * Math.sin(1 + j))
    b.box(at(-1, 6, j * 17), 10, 6, 12, iron)
    for (let i = 0; i < 10; i++) {
      const z = j * 17 + i - 5
      b.glow.quad(at(-1, 13, z), at(-1, 13, z + 1), at(-8, 10, z + 1), at(-8, 10, z), i % 2 ? 0xffdda7 : j % 2 ? rose : 0x408be8)
    }
  }
  const rail = (j: number, w: number) => {
    const a = j * TAU / 96
    return at(5 + (8 + w) * Math.sin(a), 32 + 10 * Math.sin(3 * a) + 6 * Math.cos(4 * a) + w * Math.sin(4 * a), 36 * Math.cos(a))
  }
  for (let n = 0; n < 96; n++) {
    for (const w of [-1, 1]) b.glow.pole(rail(n, w), rail(n + 1, w), .3, rose)
    b.pole(rail(n, -1.3), rail(n, 1.3), .29, 0xff945d)
    if (n % 4 === 0) {
      const u = rail(n, 0), v = rail(n + 4, 0)
      b.pole(u, [u[0], 6, u[2]], .44, iron)
      b.pole(v, [u[0], 6, u[2]], .27, 0xd45994)
    }
  }
}

// Ribbed steel canopy. Both feet stay outside the widest part of the bend.
export function stationHall(b: Landscape, d: number) {
  const left = b.shore(-1, d, 31), right = b.shore(1, d, 31)
  const start = mix(left, right, .5), radius = (right[0] - left[0]) * .5
  const lift = Math.max(...b.route.filter(f => Math.abs(f.z + d) < 38).map(f => f.y), 22) + 22
  const at = (j: number, z: number, r = radius) => add(start, r * Math.cos(j * Math.PI / 22), lift + 32 * Math.sin(j * Math.PI / 22), z)
  for (let z = -30; z <= 30; z += 10) {
    for (let j = 0; j < 22; j++) {
      b.pole(at(j, z), at(j + 1, z), 1.37, iron)
      b.glow.pole(add(at(j, z), 0, -1.16, 0), add(at(j + 1, z), 0, -1.16, 0), .35, z % 20 ? amber : ice)
      if (z < 30) {
        b.pole(at(j, z), at(j + 1, z + 10), .28, 0x866076)
        if (j % 3 !== 0) b.quad(at(j, z), at(j + 1, z), at(j + 1, z + 10), at(j, z + 10), j % 2 ? 0x424765 : 0x655575)
      }
    }
    for (const j of [0, 22]) {
      const v = at(j, z)
      b.pole([v[0], 0, v[2]], v, 1.6, iron, 1.47)
      b.glow.pole([v[0], 0, v[2] + 1.5], add(v, 0, 0, 1.5), .44, amber)
    }
  }
  for (let j = 0; j <= 22; j += 2) {
    b.pole(at(j, -31), at(j, 31), .82, iron)
    if (j % 4 === 0) b.glow.pole(add(at(j, -30), 0, -1.18, 0), add(at(j, 30), 0, -1.18, 0), .31, ice)
  }
}
