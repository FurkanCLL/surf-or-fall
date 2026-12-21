import { waterfall } from './waterfall'
import { add, Landscape, mix, radial, TAU, type P } from './kit'
import { flock } from './island'
import { islandSnow } from './snow'

function pine(b: Landscape, p: P, h: number, heavy: boolean) {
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

function chalet(b: Landscape, p: P, size: number) {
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

function balloon(b: Landscape, p: P, k: number, color: number) {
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

function gondola(b: Landscape, distance: number, height: number) {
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

// The Bernina-style viaduct sits high enough for a rider to pass through
// one clear span. Only its end piers touch the sides of the route.
function express(b:Landscape,d:number) {
  const a=b.shore(-1,d,12,8),z=b.shore(1,d,12,8)
  const mid=(z[0]+a[0])/2, r=(z[0]-a[0])/2
  const height=Math.max(...b.route.filter(f=>Math.abs(f.z+d)<14).map(f=>f.y),22)+44
  const at=(x:number,y:number,v:number):P=>[mid+x,y,-d+v]
  const stone=0x93806a
  for(const dir of [-1,1]) {
    b.box(at(dir*r,0,0),12,height,14,stone)
    for(let i=0;i<4;i++) b.box(at(dir*r,i*height/4,0),12.8,1,14.7,0xc3ac8f)
  }
  for(let i=0;i<32;i++) {
    const low=(j:number,v:number)=>at((j/16-1)*r,height-4-15*((j-16)/16)**2,v)
    for(const dir of [-1,1]) {
      const v=dir*5
      const x=low(i,v), y=low(i+1,v)
      b.quad(x,y,at((i/16-15/16)*r,height,v),at((i/16-1)*r,height,v),stone,.8,1.14)
      b.pole(x,y,1.05,i%2?0xc2ac95:0xdbcdb2)
    }
    b.quad(low(i,-5),low(i,5),low(i+1,5),low(i+1,-5),0x6f584a)
  }
  // Embed both ends in the mountain. A second pair of smaller arches
  // carries the tracks between the central span and the tunnel mouths.
  for(const dir of [-1,1]) {
    const head=at(dir*(r+104),0,0)
    islandSnow(b,head,48,height+88,false,true)
    islandSnow(b,at(dir*(r+112),0,-6),42,height+23,false)
    for(let n=0;n<2;n++){
      const x0=dir*(r+43*n)
      b.box(at(x0+dir*43,0,0),10,height,13,stone)
      for(let j=0;j<14;j++){
        const arc=(u:number,z:number)=>at(x0+dir*43*u,height-4-16*(2*u-1)**2,z)
        for(const z of [-5,5]){
          const x=arc(j/14,z),y=arc((j+1)/14,z)
          b.quad(x,y,[y[0],height,y[2]],[x[0],height,x[2]],stone,.68,1.14)
          b.pole(x,y,1,0xdec79d)
        }
        b.quad(arc(j/14,-5),arc((j+1)/14,-5),arc((j+1)/14,5),arc(j/14,5),0x6f584a)
      }
    }
  }
  b.box(at(0,height,0),2*r+216,1.35,11,0x443630)
  for(let i=-4;i<=4;i++) {
    const x=i*16
    b.box(at(x,height+1.5,0),15.6,5.3,5.4,0xd62426)
    b.box(at(x,height+6.8,0),15.6,.68,5.42,0xf6efda)
    for(let n=-2;n<=2;n++)b.box(at(x+2.94*n,height+3.46,0),2.52,2.38,5.53,0x233d50)
    b.box(at(x,height+2.7,0),15.65,.27,5.55,0xffdfa7)
    if(i%2===0) b.pole(at(x,height,4),at(x,height+10,4),.19,0x493533)
  }
  b.pole(at(-68,height+10,4),at(68,height+10,4),.13,0x37242b)
}

function hotel(b:Landscape,p:P,k:number) {
  const at=(x:number,y:number,z:number)=>add(p,x*k,y*k,z*k)
  const wood=0x623429
  b.box(p,k*31,k*20,k*17,wood)
  for(const dir of [-1,1]) {
    b.quad(at(dir*18,19,10),at(dir*18,19,-10),at(0,27,-10),at(0,27,10),0xfffaff)
    b.tri(at(-16,20,dir*8.6),at(16,20,dir*8.6),at(0,27,dir*8.6),0x9a5843)
    for(let j=0;j<4;j++) {
      const y=j*5
      b.box(at(0,y+.32,dir*9.5),32*k,.55*k,2.74*k,0xd7b8a1)
      for(let x=-13;x<=13;x+=4.3) {
        b.glow.box(at(x,y+1.26,dir*8.58),2.9*k,3*k,.2*k,b.pick([0xffc15d,0xff9254,0x412f48]))
        b.pole(at(x,y+1,dir*8.8),at(x,y+4.4,dir*8.8),.12*k,wood)
        b.pole(at(x,y+.5,dir*10.6),at(x,y+2,dir*10.6),.15*k,wood)
      }
      b.pole(at(-16,y+2,dir*10.6),at(16,y+2,dir*10.6),.18*k,wood)
      for(const x of [-6,-2,2,6]) b.glow.box(at(dir*15.51,y+1,x),.15*k,3*k,2.7*k,0xffb066)
    }
    for(let i=0;i<=24;i++) {
      const x=(i/12-1)*17
      b.glow.rock(at(x,26.86-Math.abs(x)*.45,dir*10),.28*k,.39*k,.3*k,i%3?0xffbe56:0xff4c67)
    }
  }
  b.box(at(9,20,2),3*k,8*k,3*k,0xbd5030)
}

// A little lake village climbs up the base of a clock tower.
function clockVillage(b:Landscape,p:P,k:number,lit:boolean) {
  const pos=(x:number,y:number,z:number)=>add(p,x*k,y*k,z*k)
  const wood=0x5b3931
  b.box(p,14*k,34*k,13*k,0xffd7a1)
  for(const y of [2,17,31,34])b.box(pos(0,y,0),16*k,k,15*k,wood)
  b.cone(pos(0,35,0),12.4*k,24*k,.35*k,0x325865,4)
  b.glow.rock(pos(0,59,0),k,1.3*k,k,0xffcc48)
  for(const side of [-1,1]) {
    const dial=(j:number,r:number)=>pos(r*Math.sin(j*TAU/24),24+r*Math.cos(j*TAU/24),side*6.7)
    for(let i=0;i<24;i++) {
      b.glow.tri(dial(i,0),dial(i,4.54),dial(i+1,4.54),lit?0xffbe53:0xffe6be)
      if(i%2===0)b.pole(dial(i,3.54),dial(i,4.26),.18*k,wood)
    }
    const hub=pos(0,24,7*side)
    b.pole(hub,add(hub,2*k,2.6*k,0),.28*k,wood)
    b.pole(hub,add(hub,-2.14*k,k,0),.38*k,wood)
    for(let i=0;i<4;i++)chalet(b,pos((12+i*9)*side,0,Math.sin(i*2)*6),k*(.72+(i%3)*.06))
  }
}

function skiJump(b:Landscape,p:P) {
  // A curved wooden inrun and snowy takeoff, seen in profile across the valley.
  const path=(n:number,s:number)=>add(p,0,10+78*(1-n/22)**2+Math.max(0,n-19),n*4+s)
  for(let n=0;n<22;n++){
    const a=path(n,0),c=path(n+1,0)
    b.quad(add(a,-6,0,0),add(a,6,0,0),add(c,6,0,0),add(c,-6,0,0),0xe0f3ff)
    for(const dir of [-1,1]) {
      const rail=add(a,dir*6,1,0)
      b.glow.pole(rail,add(c,dir*6,1,0),.29,dir===1?0x45ddff:0xff6330)
      if(n%3===0) {
        b.pole(rail,add(p,dir*7,0,4*n),.97,0x344055)
        b.pole(rail,add(p,dir*7,0,4*n+12),.51,0x876964)
      }
    }
  }
  chalet(b,path(0,0),1.6)
}

// The mill sits on a low ledge opposite the pine forest. Keep the
// wooden axle and bucket spokes on the side facing the approaching rider.
function millHouse(b:Landscape,p:P) {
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

function valleyEnd(b:Landscape) {
  const f=b.course.frame(b.course.length)
  const at=(x:number,y:number,d:number):P=>[f.x+x,y,f.z-d]
  for(let i=-4;i<=4;i++)islandSnow(b,at(i*60,0,218+22*Math.cos(i)),78,
    b.rand(113,225),false,true)
  if(b.variant===0) {
    // A broad two-part cascade runs out of the hanging lake.
    const top=islandSnow(b,at(5,0,181),89,85,false)
    waterfall(b,add(top,0,.2,76),0,35)
    waterfall(b,add(top,-41,.2,67),-.27,14)
  } else {
    const base=islandSnow(b,at(0,0,148),113,32,false)
    if(b.variant===1)clockVillage(b,base,1.35,true)
    else {
      // A lakeside abbey closes the Alpine pass.
      for(let i=-1;i<=1;i++) {
        const tower=add(base,i*27,0,9),h=i===0?61:38
        b.box(tower,16,h,15,0xffdba8)
        b.box(add(tower,0,h-2,0),18,2,17,0x85482c)
        b.cone(add(tower,0,h,0),13,31,0,0x26796c,4)
        for(const x of [-4,0,4])b.box(add(tower,x,h-14,7.56),2.6,9,.25,0x392937)
        b.glow.rock(add(tower,0,h+31,0),1,1.6,1,0xffce42)
      }
      for(const x of [-41,-14,14,41])chalet(b,add(base,x,0,20),1.81)
    }
    if(b.variant===1) {
      for(let j=0;j<3;j++)for(let n=0;n<26;n++){
        const a=n*TAU/26
        const flare=(r:number)=>at((j-1)*74+r*Math.cos(a),96+26*(j%2)+r*Math.sin(a),134)
        b.glow.pole(flare(11),flare(b.rand(18,30)),.35,[0xffb84f,0x6fdcff,0xff6688][j],.06)
      }
    }
  }
  for(const side of [-1,1]){
    const crown=islandSnow(b,at(82*side,0,71),52,side===1?38:49,false)
    for(let i=0;i<18;i++) pine(b,radial(crown,b.rand(5,23),0,i*2.4),b.rand(9,24),b.variant!==2)
  }
}

export function alpine(b: Landscape) {
  const high = b.variant === 2
  const near = b.variant === 1 ? -1 : 1
  if(high)express(b,149)
  if(b.variant===1){gondola(b,119,122); skiJump(b,b.shore(-1,696,32))}
  if(high)gondola(b,1152,131)
  if (b.variant===0) {
    balloon(b, add(b.shore(near, 139, 20, 7), 0, 76, 0), 1.15, 0xfb462b)
    balloon(b, add(b.shore(near, 210, 26, 43), 0, 98, 0), 0.97, 0xff9d20)
  }
  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41,58), mountain = b.variant!==1 && sign!==near && i<2
      const falls=b.variant===0 && i===1 && sign<0
      if(b.variant===1 && sign===-1 && i===8)continue
      const center = b.shore(sign,d+sign*18,r+(falls?20:0),b.rand(0,10))
      const h = mountain ? b.rand(63,84) : b.variant===1 && i<2 ? 40 : b.rand(18,54)
      const hill = islandSnow(b, center, r, h, false)

      // Cliff ladders and a rest stop mark the transition to the uplands.
      if(high && i===13 && sign===-1){
        const at=(x:number,y:number)=>add(hill,x,y,0)
        for(const x of [-9,9])b.pole(at(x,0),at(x,19),.6,0x773f31)
        b.box(at(0,19),21,.71,12,0xac6233)
        chalet(b,at(0,19.5),1.23)
        b.pole(at(-9,0),at(9,19),.38,0x592f2b)
        b.pole(at(9,0),at(-9,19),.38,0x592f2b)
        for(let n=0;n<21;n++)b.box(add(hill,-10+.9*n,.9*n,7),1.4,.33,2,0x884522)
        continue
      }
      const resort=b.variant===1 && (i===0 && sign===1 || i===1 && sign===-1 || i===10 && sign===1)
      if(resort) {
        hotel(b,hill,1.36)
        for(const x of [-21,21])chalet(b,add(hill,x,0,5),.9)
      }
      else if(sign===near && i%3===1 && !(b.variant===0 && i===7))chalet(b,hill,1.36)
      if(falls)waterfall(b,add(hill,-sign*r*.84,.24,r*.23),-sign*1.25,21)
      if(b.variant===0 && i===7 && sign>0)millHouse(b,hill)
      if(high && i===6 && sign<0)clockVillage(b,hill,.64,false)
      for(let j=0;j<(resort?10:21);j++) {
        const radius=r*b.rand(.13,.41),angle=j*2.41
        const base=radial(hill,radius,-.75,angle)
        if(resort && radius<18 || sign===near && i%3===1 && radius<10 || b.variant===0 && i===7 && sign>0 && radius<18)continue
        pine(b,base,b.rand(6.7,21),!high && (b.variant===1 || b.rand()>.38))
      }

      // A second line of staggered peaks gives the valley visible depth.
      const back = b.shore(sign, d + 59, 76, b.rand(18, 68))
      const peak = b.rand(82, 162) + (high ? 42 : 0)
      for (let j = 0; j < 3; j++) {
        const rock = radial(back, j * 14, 0, b.rand(0, TAU))
        islandSnow(b, rock, j ? 59 : 85, peak * (1 - 0.17 * j), false, true)
      }
    }
    if(b.variant===1 && i===9)balloon(b,add(b.shore(1,d,23),0,66,0),1.21,0xff6239)
    if(b.variant===1 && [2,3,7,9,10,12].includes(i)) {
      // Mark the ski run with paired slalom flags and festoon lights.
      for(const sign of [-1,1])for(let n=0;n<4;n++){
        const pos=b.shore(sign,d+n*22,5), y=12+4*Math.sin(d+n)
        b.pole(pos,add(pos,0,y,0),.19,0xe43f3a)
        const marker=add(pos,0,y,0)
        b.glow.tri(marker,add(marker,0,-3.6,0),add(marker,0,-1.7,-5),n%2?0xffbe53:0xe65745)
      }
    }
    if(b.variant===1 && (i===4 || i===12))gondola(b,d,112)
    if(high && i%5===2)flock(b,add(b.shore(1,d,27),0,79,0),9)
    if (i % 2 === 1) b.section()
  }
  valleyEnd(b)
}
