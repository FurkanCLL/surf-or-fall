import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { islandSnow } from './snow'

export const ice = [0x5bc7dc, 0x71fbdb, 0x61bce9, 0x73faff, 0x6bc3fb]
export const steel = 0x17355d
export const white = 0xcbe0eb
export const lamp = 0xff9a34

export function dish(b: Landscape, p: P, k: number, facing: number, tilt: number) {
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

export function lab(b: Landscape, p: P, k: number) {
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

export function observatory(b: Landscape, p: P) {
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

export function crystal(b: Landscape, p: P, r: number, h: number, angle: number, tint: number) {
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

export function berg(b: Landscape, p: P, r: number, h: number) {
  const top = islandSnow(b, p, r, h, true)
  for (let j = 0; j < 8; j++) {
    const a = TAU * j / 8
    const pos = radial(top, j === 0 ? 0 : r * b.rand(0.24, 0.41), -2.72, a)
    crystal(b, pos, r * b.rand(0.092, 0.203), j ? h * b.rand(0.33, 1.04) : h * 1.33, a, b.pick(ice))
  }
}

// Shape each serac as an irregular, leaning prism with a jagged snow lip.
// Neighbouring columns have shared roots and separate blue faces.
export function seracs(b:Landscape,p:P,k:number) {
  for(let i=0;i<18;i++) {
    const foot=radial(p,k*b.rand(0,20),-3,i*2.39)
    const h=k*b.rand(23,69)
    const w=b.rand(4,8)*k
    const tip=radial(foot,w*.96,h,i*1.93)
    const tint=b.pick([0x009dca,0x33d6ea,0x67d9ff,0x479edd])
    const ring=(j:number,t:number)=>radial(mix(foot,tip,t),
      w*(1.17-.53*t),w*.55*Math.sin(j*TAU/5+i)*t,j*TAU/5)
    for(let n=0;n<5;n++){
      const lo=ring(n,0),hi=ring(n,.9)
      b.quad(lo,ring(n+1,0),ring(n+1,.9),hi,tint,.24,1.35)
      b.quad(hi,ring(n+1,.9),ring(n+1,1),ring(n,1),0xc4faff,.68,1.27)
      b.tri(tip,ring(n,1),ring(n+1,1),0xffffff)
      if(n%2)b.pole(ring(n,.31),hi,.23*k,0x9beaff,.12)
    }
  }
}

export function iceVault(b:Landscape,d:number) {
  const x=b.shore(-1,d,16,6)[0],z=b.shore(1,d,16,6)[0]
  const mid=(x+z)/2,r=(z-x)/2
  const height=Math.max(...b.route.filter(f=>Math.abs(f.z+d)<20).map(f=>f.y),22)+45
  for(const u of [x,z]) {
    const foot:P=[u,-2,-d]
    b.cone(foot,15,height,11,0x28bfe2,9)
    for(let i=0;i<14;i++){
      const base=radial(foot,12,0,i*TAU/14)
      b.cone(base,3.8,height*b.rand(.61,1.2),1.9,b.pick(ice),5)
    }
  }
  for(let j=0;j<34;j++){
    const at=(i:number,side:number,y:number):P=>{
      const t=i/17-1
      return [mid+t*r,height-16*t*t+y,-d+side*(8+.61*Math.cos(i))]
    }
    const a=at(j,-1,0),c=at(j,1,0)
    b.quad(a,c,at(j+1,1,0),at(j+1,-1,0),0x079bc4)
    for(const dir of [-1,1]) {
      b.quad(at(j,dir,0),at(j+1,dir,0),at(j+1,dir,11),at(j,dir,11),b.pick(ice),.51,1.21)
      b.cone(at(j,dir,0),b.rand(.47,1.65),-b.rand(2,12),0,0x99f4ff,5)
    }
    b.quad(at(j,-1,11),at(j,1,11),at(j+1,1,11),at(j+1,-1,11),white)
  }
}

// Concentric brass hoops mark the astronomy terraces. Each ring sits in
// its own plane, with the smaller planets fixed to its orbital rail.
export function armillary(b:Landscape,p:P,k:number) {
  const centre=add(p,0,24*k,0)
  b.cone(p,k*8,k*6,k*5,steel,12)
  b.cone(add(p,0,6*k,0),k*3,k*18,k*2,0xd78d43,9)
  b.glow.rock(centre,5*k,5*k,5*k,0xffbb60)
  for(let i=0;i<4;i++){
    const ring=(n:number)=>{
      const a=TAU*n/48, tilt=.34+i*.74, r=(12+i*2.32)*k
      return add(centre,r*Math.cos(a),r*Math.sin(a)*Math.sin(tilt),r*Math.sin(a)*Math.cos(tilt))
    }
    for(let j=0;j<48;j++) {
      b.glow.pole(ring(j),ring(j+1),.26*k,i%2?0xd293ff:0xffbb63)
      if(j%8===0)b.glow.rock(ring(j),.55*k,.55*k,.55*k,0xffe6be)
    }
    b.glow.rock(ring(17+i*8),1.72*k,1.72*k,1.72*k,ice[i])
  }
}
