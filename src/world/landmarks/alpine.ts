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

function cascade(b:Landscape,p:P,side:number,r:number,h:number) {
  for(let i=-7;i<=7;i++){
    const at=(t:number,x:number)=>add(p,-side*r*(.49+.53*t),h*(1-t*t)+.18,i*1.25+x+.3*Math.sin(i+6*t))
    for(let j=0;j<9;j++)b.quad(at(j/9,0),at(j/9,1.38),at((j+1)/9,1.38),at((j+1)/9,0),
      i%3?0xa9efff:0x55cae4,1.16,.83)
    b.glow.rock(at(1,0),2.2,b.rand(.63,2.3),2.17,0xd0ffff)
  }
}

export function alpine(b: Landscape) {
  const high = b.variant === 2
  const near = b.variant === 1 ? -1 : 1
  if(high)for(const d of [149,839,1460])express(b,d)
  if(b.variant===1)gondola(b,119,122)
  if (b.variant===0) {
    balloon(b, add(b.shore(near, 139, 20, 7), 0, 76, 0), 1.15, 0xfb462b)
    balloon(b, add(b.shore(near, 210, 26, 43), 0, 98, 0), 0.97, 0xff9d20)
  }
  for (let d = 48, i = 0; d < b.end + 95; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41,58), mountain = b.variant!==1 && sign!==near && i<2
      const center = b.shore(sign, d + sign * 18, r, b.rand(0, 10))
      const h = mountain ? b.rand(63,84) : b.variant===1 && i<2 ? 40 : b.rand(18,54)
      const hill = islandSnow(b, center, r, h, false)

      const resort=b.variant===1 && (i+Number(sign>0))%3===1
      if(resort) {
        hotel(b,hill,1.36)
        for(const x of [-21,21])chalet(b,add(hill,x,0,5),.9)
      }
      else if(sign===near && i%3===1)chalet(b,hill,1.36)
      if(b.variant===0 && (i+sign)%3===0)cascade(b,center,sign,r,h)
      for(let j=0;j<(resort?10:21);j++) {
        const radius=r*b.rand(.13,.41),angle=j*2.41
        const base=radial(hill,radius,-.75,angle)
        if(resort && radius<18 || sign===near && i%3===1 && radius<10)continue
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
    if(b.variant===1) {
      // Mark the ski run with paired slalom flags and festoon lights.
      for(const sign of [-1,1])for(let n=0;n<4;n++){
        const pos=b.shore(sign,d+n*22,5), y=12+4*Math.sin(d+n)
        b.pole(pos,add(pos,0,y,0),.19,0xe43f3a)
        const marker=add(pos,0,y,0)
        b.glow.tri(marker,add(marker,0,-3.6,0),add(marker,0,-1.7,-5),n%2?0xffbe53:0xe65745)
      }
    }
    if(b.variant===1 && i%3===2)gondola(b,d,112)
    if(high && i%5===2)flock(b,add(b.shore(1,d,27),0,79,0),9)
    if (i % 2 === 1) b.section()
  }
}
