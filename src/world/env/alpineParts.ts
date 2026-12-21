import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { islandSnow } from './snow'

export function pine(b: Landscape, p: P, h: number, heavy: boolean) {
  const shade = b.pick([0x214950, 0x20624d, 0x355d64, 0x223f4b])
  b.cone(p, 0.045 * h, h * 0.35, 0.038 * h, 0x593e37, 5)
  for (let i = 0; i < 3; i++) {
    const base = add(p, 0, (0.17 + i * 0.21) * h, 0)
    const radius = h * (0.21 - 0.04 * i), height = h * (0.48 - 0.03 * i)
    // Each whorl has drooping boughs, offset from the ones below.
    const tip = add(base, .04*radius, height, 0)
    const bough = (n:number) => radial(base,radius*(n%2 ? .69 : 1),
      (n%2 ? .14 : -.055)*height, i*.7+n*TAU/14)
    for(let n=0;n<14;n++) b.tri(bough(n),bough(n+1),tip,shade,n%2 ? .54 : .8,.73,1.26)
    if (heavy || i === 2) {
      const drift=(n:number)=>add(bough(n),0,height*(.20+.065*Math.sin(n*4+i)),0)
      for(let n=0;n<14;n++) b.tri(drift(n),drift(n+1),add(tip,0,.08*height,0),0xe6f4ff,.75,.91,1.28)
    }
  }
}

export function chalet(b: Landscape, p: P, size: number) {
  const at = (x: number, y: number, z: number) => add(p, size * x, size * y, size * z)
  b.box(p, 10 * size, 4 * size, 7 * size, 0x7d432f)
  b.box(at(0, 0, 0), 10.1 * size, 0.7 * size, 7.1 * size, 0x463d46)
  for (const sign of [-1, 1]) {
    const z = sign * 3.5
    b.tri(at(0, 7, z), at(5, 4, z), at(-5, 4, z), 0x9f4e2a)
    for (const x of [-3, 0, 3]) {
      b.glow.box(at(x, 1.65, z), size * 1.65, size * 1.47, size * 0.15, 0xffc763)
      b.box(at(x, 1.65, z), size * 0.11, size * 1.5, size * 0.23, 0x543529)
    }
    // Crossed timbers, shutters and a sheltered porch.
    for(const dir of [-1,1]) {
      b.pole(at(0,6.96,z*1.04),at(dir*4.9,4,z*1.04),.2*size,0x522722)
      b.box(at(dir*4.81,.5,z),.34*size,3.8*size,.44*size,0x542a27)
    }
    for(const x of [-3,0,3]) {
      b.box(at(x,2.4,z),1.74*size,.12*size,.33*size,0x542a27)
      for(const dir of [-1,1]) b.box(at(x+dir*1.07,1.54,z),.37*size,1.64*size,.32*size,0x226262)
    }
    b.box(at(0,1.25,z*1.1),9*size,.32*size,1.46*size,0x5c3025)
    b.pole(at(-4.4,2.46,z*1.29),at(4.4,2.46,z*1.29),size*.11,0xf5faff)
    for(let x=-4;x<=4;x++) b.pole(at(x,1.35,z*1.29),at(x,2.44,z*1.29),size*.085,0x613629)
    const x = sign * 6
    b.quad(at(x, 4, 4.7), at(x, 4, -4.7), at(0, 7.35, -4.7), at(0, 7.35, 4.7), 0xffffff)
    b.quad(at(x, 4, 4.7), at(x, 4, -4.7), at(x, 3.45, -4.7), at(x, 3.45, 4.7), 0x66332a)
  }
  b.box(at(2.5, 5.3, -1), 1.3 * size, 2.8 * size, size, 0x953e26)
  b.box(at(2.5, 8.1, -1), 1.52 * size, 0.4 * size, size * 1.26, 0xffffff)
}

export function balloon(b: Landscape, p: P, k: number, color: number) {
  // Narrow individual gores toward a lower vent and the crown.
  const profile = [[3, 8], [8, 15], [10, 21], [9, 25], [6.8, 28], [0, 30]]
  for (let i = 0; i < 16; i++) {
    const at = (j: number, n: number) => radial(p, profile[j][0] * k, profile[j][1] * k, TAU * n / 16)
    for (let j = 1; j < profile.length; j++) {
      const tint = i % 4 < 2 ? color : 0xfff1bc
      if (j === profile.length - 1) b.tri(at(j - 1, i), at(j - 1, i + 1), at(j, i), tint)
      else b.quad(at(j - 1, i), at(j - 1, i + 1), at(j, i + 1), at(j, i), tint)
    }
    if (i % 4 === 0) b.pole(radial(p, 1.3 * k, 1.7 * k, TAU * i / 16), at(0, i), 0.09 * k, 0x513a33)
  }
  b.cone(p, 1.67 * k, 2.6 * k, 1.84 * k, 0x855239)
}

// The mill sits on a low ledge opposite the pine forest. Keep the
// wooden axle and bucket spokes on the side facing the approaching rider.
export function millHouse(b: Landscape, p: P) {
  chalet(b,p,2.4)
  const axle=add(p,6,6,10)
  const rim=(i:number,r:number,z:number)=>add(axle,r*Math.cos(i*TAU/24),r*Math.sin(i*TAU/24),z)
  for(let i=0;i<24;i++){
    for(const z of [-1,2]) {
      b.pole(rim(i,6,z),rim(i+1,6,z),.58,0x73402b)
      if(i%3===0)b.pole(add(axle,0,0,z),rim(i,6,z),.27,0x5e2e1c)
    }
    b.quad(rim(i,6,-1),rim(i,6,2),rim(i,7,2),rim(i,7,-1),0xbc7842)
  }
  b.pole(add(axle,0,0,-6),add(axle,0,0,3),.91,0x4c3021)
}

export function gondola(b: Landscape, distance: number, height: number) {
  const iron = 0x3e4555
  const p = b.shore(1, distance, 14, 15), q = b.shore(-1, distance + 36, 14, 15)
  for (const base of [p, q]) {
    b.cone(base, 4, height, 1.57, iron)
    b.box(add(base, 0, height, 0), 4, 2, 15, iron)
    b.box(add(base, 0, height + 2, 0), 4.3, 0.65, 15.5, 0xf8fdff)
  }

  // Crossing cables clear the highest jumps, including the cabin below them.
  for (const side of [-1, 1]) {
    const line = (t: number) => add(mix(p, q, t), 0, height - 14 * Math.sin(t * Math.PI), side * 6.5)
    for (let j = 0; j < 20; j++) b.pole(line(j / 20), line((j + 1) / 20), 0.23, iron)
    for (let i = 0; i < 3; i++) {
      const top = line((i + (side > 0 ? 0.3 : 0.74)) / 3)
      b.pole(top, add(top, 0, -4, 0), 0.32, iron)
      b.box(add(top, 0, -9, 0), 6.8, 5.4, 4.8, 0xe63426)
      b.box(add(top, 0, -7, 0), 7, 2.76, 5, 0x153950)
      b.box(add(top, 0, -3.72, 0), 7.5, 0.6, 5.3, 0xfff9ec)
      for (const x of [-2.7, 0, 2.7]) b.box(add(top, x, -7, 0), 0.25, 2.84, 5.1, 0xc32e22)
    }
  }
}

// A little lake village climbs up the base of a clock tower.
export function clockVillage(b: Landscape, p: P, k: number, lit: boolean) {
  const pos = (x: number, y: number, z: number) => add(p, x * k, y * k, z * k)
  const wood = 0x5b3931
  b.box(p, 14 * k, 34 * k, 13 * k, 0xffd7a1)
  for (const y of [2, 17, 31, 34]) b.box(pos(0, y, 0), 16 * k, k, 15 * k, wood)
  b.cone(pos(0, 35, 0), 12.4 * k, 24 * k, .35 * k, 0x325865, 4)
  b.glow.rock(pos(0, 59, 0), k, 1.3 * k, k, 0xffcc48)
  for (const side of [-1, 1]) {
    const dial = (j: number, r: number) => pos(r * Math.sin(j * TAU / 24), 24 + r * Math.cos(j * TAU / 24), side * 6.7)
    for (let i = 0; i < 24; i++) {
      b.glow.tri(dial(i, 0), dial(i, 4.54), dial(i + 1, 4.54), lit ? 0xffbe53 : 0xffe6be)
      if (i % 2 === 0) b.pole(dial(i, 3.54), dial(i, 4.26), .18 * k, wood)
    }
    const hub = pos(0, 24, 7 * side)
    b.pole(hub, add(hub, 2 * k, 2.6 * k, 0), .28 * k, wood)
    b.pole(hub, add(hub, -2.14 * k, k, 0), .38 * k, wood)
    for (let i = 0; i < 4; i++) chalet(b, pos((12 + i * 9) * side, 0, Math.sin(i * 2) * 6), k * (.72 + (i % 3) * .06))
  }
}

export function skiJump(b: Landscape, p: P) {
  // A curved wooden inrun and snowy takeoff, seen in profile across the valley.
  const path = (n: number, s: number) => add(p, 0, 10 + 78 * (1 - n / 22) ** 2 + Math.max(0, n - 19), n * 4 + s)
  for (let n = 0; n < 22; n++) {
    const a = path(n, 0), c = path(n + 1, 0)
    b.quad(add(a, -6, 0, 0), add(a, 6, 0, 0), add(c, 6, 0, 0), add(c, -6, 0, 0), 0xe0f3ff)
    for (const dir of [-1, 1]) {
      const rail = add(a, dir * 6, 1, 0)
      b.glow.pole(rail, add(c, dir * 6, 1, 0), .29, dir === 1 ? 0x45ddff : 0xff6330)
      if (n % 3 === 0) {
        b.pole(rail, add(p, dir * 7, 0, 4 * n), .97, 0x344055)
        b.pole(rail, add(p, dir * 7, 0, 4 * n + 12), .51, 0x876964)
      }
    }
  }
  chalet(b, path(0, 0), 1.6)
}

export function mountainEnd(
  b: Landscape,
  heavy: boolean,
  buildCenter: (at: (x: number, y: number, d: number) => P) => void,
  meadow = false,
) {
  const f = b.course.frame(b.course.length)
  const at = (x: number, y: number, d: number): P => [f.x + x, y, f.z - d]
  for (let i = -4; i <= 4; i++) {
    islandSnow(b, at(i * 60, 0, 218 + 22 * Math.cos(i)), 78, b.rand(113, 225), false, true)
  }
  buildCenter(at)
  for (const side of [-1, 1]) {
    const crown = islandSnow(b, at(82 * side, 0, 71), 52, side === 1 ? 38 : 49, false, false, meadow)
    for (let i = 0; i < 18; i++) pine(b, radial(crown, b.rand(5, 23), 0, i * 2.4), b.rand(9, 24), heavy)
  }
}
