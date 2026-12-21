import { add, radial, TAU, type Landscape, type P } from './kit'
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

export function mountainEnd(
  b: Landscape,
  heavy: boolean,
  buildCenter: (at: (x: number, y: number, d: number) => P) => void,
) {
  const f = b.course.frame(b.course.length)
  const at = (x: number, y: number, d: number): P => [f.x + x, y, f.z - d]
  for (let i = -4; i <= 4; i++) {
    islandSnow(b, at(i * 60, 0, 218 + 22 * Math.cos(i)), 78, b.rand(113, 225), false, true)
  }
  buildCenter(at)
  for (const side of [-1, 1]) {
    const crown = islandSnow(b, at(82 * side, 0, 71), 52, side === 1 ? 38 : 49, false)
    for (let i = 0; i < 18; i++) pine(b, radial(crown, b.rand(5, 23), 0, i * 2.4), b.rand(9, 24), heavy)
  }
}
