import { geodesic, sled, telescope, orbiter, polarEnd } from './expedition'
import { ship } from './port'
import { add, Landscape, mix, radial, TAU, type P } from './kit'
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

// Shape each serac as an irregular, leaning prism with a jagged snow lip.
// Neighbouring columns have shared roots and separate blue faces.
function seracs(b:Landscape,p:P,k:number) {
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

function iceVault(b:Landscape,d:number) {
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

function glacier(b:Landscape) {
  iceVault(b,157)
  iceVault(b,1188)
  for(let d=62,i=0;d<b.end+18;d+=62,i++) {
    for(const side of [-1,1]){
      const k=b.rand(.76,1.32)
      if(d<351 || d>1050 && d<1340)seracs(b,b.shore(side,d,31*k),k)
      else if(d<700) {
        const base=islandSnow(b,b.shore(side,d,37),37,b.rand(15,35),true)
        if(i===8 && side===1) geodesic(b,base,14)
        else if(i===9 && side===-1)sled(b,base)
        else for(let j=0;j<4;j++) b.rock(add(base,j*6-9,0,9),9,b.rand(6,15),8,0xb7e6ff)
      } else if(d>1320 || d>820 && side===1) {
        const pos=b.shore(side,d,37)
        const height=b.rand(32,87)
        mound(b,pos,37,[[1,-2,0,.43],[.92,height*.34,0x1682b3,.71],[.73,height*.82,0x3bb5df,.9],
          [.53,height,0xabf8ff,1.4],[.16,height+4,0xffffff,1]],13)
        for(let j=-4;j<=4;j++) {
          const base=add(pos,-side*17,2,j*5)
          b.rock(base,8,b.rand(9,36),6,j%2?0xa2e8fc:0x5bb3df)
        }
      } else {
        const pos=b.shore(side,d,31)
        const height=b.rand(26,79)
        for(let j=0;j<13;j++) {
          const root=add(pos,side*b.rand(-5,6),0,j*5-31)
          const h=height+6*Math.cos(j*.81)
          b.cone(root,12,h,8,j%3?0x51bcdc:0x0b82c1,6)
          b.cone(add(root,0,h,0),8,3,7,0xd3ffff,6)
          b.cone(add(root,-side*8,h,0),1.88,-b.rand(7,23),0,0xd3ffff,6)
        }
      }
      const peak=b.shore(side,d+26,74,46)
      islandSnow(b,peak,83,b.rand(96,208),true,true)
      for(let j=0;j<6;j++){
        const point=b.shore(side,d+5*j,1,b.rand(-9,6))
        b.cone(point,b.rand(3,8),b.rand(.3,1.8),4.3,0xe3fbff,6)
      }
    }
    if(i%3===0)b.section()
  }
}

// Concentric brass hoops mark the astronomy terraces. Each ring sits in
// its own plane, with the smaller planets fixed to its orbital rail.
function armillary(b:Landscape,p:P,k:number) {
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

export function aurora(b: Landscape) {
  if(b.variant===1){glacier(b);polarEnd(b);return}
  const sign = b.variant === 2 ? -1 : 1
  const lookout = islandSnow(b,b.shore(sign,b.variant===0?187:127,44),44,35,true)
  if (b.variant === 2) {
    observatory(b, lookout)
    lab(b, add(lookout, 1, 0, 16), 0.86)
    armillary(b,add(lookout,3,0,-23),1.27)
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
  if(b.variant===0) {
    ship(b,b.shore(1,99,36),true)
    berg(b,b.shore(-1,56,35),35,26)
  }
  else berg(b,b.shore(-sign,78,35,11),35,21)
  berg(b, b.shore(-sign, 180, 51, 56), 51, 51)

  for (let d = 49, i = 0; d < b.end + 20; d += 79, i++) {
    const side = i % 2 ? -sign : sign
    const h = b.rand(19, 43)
    if (i >= 2) {
      const p = b.shore(side, d, 39)
      if(b.variant===0 && i===5) {
        const base=islandSnow(b,p,37,8,true)
        for(let j=-1;j<=1;j++){
          const q=add(base,10*j,0,Math.sin(j)*4)
          b.cone(q,5.63,8.52,.83,j?0xeb5030:0xe9aa39,9)
          b.glow.tri(add(q,-2,0,5.61),add(q,2,0,5.61),add(q,0,5,3),0xffcf61)
          // Hoop seams, guy ropes, flagged stakes and expedition crates.
          b.pole(q,add(q,0,11,0),.15,steel)
          b.tri(add(q,0,11,0),add(q,0,9,0),add(q,3,10,0),0xff4721)
          for(let n=0;n<9;n++) {
            const a=n*TAU/9
            const base=radial(q,5.63,0,a)
            b.pole(base,radial(q,.83,8.52,a),.11,white)
            if(n%3===0)b.pole(radial(q,7.5,0,a),radial(q,3,5,a),.058,steel)
          }
          b.cone(q,5.8,1,5.27,steel,9)
          b.cone(add(q,0,6.7,0),1.96,.6,1.63,white,9)
          b.box(add(q,3,.1,7),2.3,1.6,2.4,0x307091)
        }
      } else if (b.variant===0 && [4,8,11].includes(i)) {
        const hill=islandSnow(b,p,37,i===8?14:23,true)
        if(i===4) sled(b,hill)
        if(i===8){
          // A red warning beacon and its three tripod legs overlook the pack.
          const lantern=add(hill,0,23,0)
          for(let j=0;j<3;j++){
            const angle=TAU*j/3
            b.pole(radial(hill,7,0,angle),lantern,.82,0xd5593b)
            for(let level=0;level<4;level++){
              const rad=7-1.42*level
              b.pole(radial(hill,rad,level*4.6,angle),radial(hill,rad-1.42,level*4.6+4.6,angle+TAU/3),.19,white)
            }
          }
          b.cone(lantern,6,1,6,steel,12)
          b.glow.cone(add(lantern,0,1,0),3,5,3,0xff8844,12)
          b.cone(add(lantern,0,6,0),4,2,0,white,12)
        }
        if(i===11) {
          lab(b,hill,1.72)
          sled(b,add(hill,-12,0,11))
        }
      } else if(b.variant===2 && [5,10,18,23].includes(i)) {
        // Keep the tube clear of the landing silhouette during the long jump.
        const hill=islandSnow(b,i===5?add(p,78,0,0):p,41,h,true)
        if(i===5)telescope(b,hill)
        if(i===10)orbiter(b,add(hill,-67,92,0),.74)
        if(i===18)geodesic(b,hill,20)
        if(i===23)observatory(b,hill)
      } else if(i%3===0)berg(b,p,39,h)
      else islandSnow(b,p,38,h,true,true)
    }
    // Ice shelves catch a thin blue stripe below the snow at the waterline.
    if(b.variant===0)for(let j=0;j<4;j++) {
      const centre=b.shore(side,d+j*23,36,64)
      const h=b.rand(9,28)
      mound(b,centre,38,[[1,-2,0,.4],[.88,h*.68,0x1956a2,.78],
        [.94,h*.84,0x6deffe,1],[.84,h,0xeaffff,1.22]],12)
    }
    const back = b.shore(-side, d + 45, 59, b.rand(33, 87))
    islandSnow(b, back, 68, 1.9 * h, true, true)
    if (i===6 || i===15) berg(b, add(back, side * 34, 0, -13), 35, h)

    // Drifting floes sit almost flush with the water between the taller bergs.
    const count = b.variant===0 ? 17 : 8
    for (let j = 0; j < count; j++) {
      const start = b.shore(j % 2 ? 1 : -1, d + b.rand(-35, 35), 4, b.rand(-15, 78))
      const size = b.rand(3, 14)
      mound(b, start, size, [
        [1, -2, 0, 0.62], [1, size * 0.18, 0x4ab4e3, 1], [0.85, size * 0.24, 0xd5ffff, 1.27],
      ], 7)
    }
    if (i % 3 === 2) b.section()
  }
  polarEnd(b)
}
