import { destination } from './headlands'
import { kyoto, parasol } from './kyoto'
import { add, Landscape, radial, TAU, type P } from './kit'
import { flock, mound } from './island'

const coral = 0xc93425, umber = 0x4a2b36, tile = 0x28304c, gold = 0xffc15a
const petals = [0xff94be, 0xffb6cc, 0xffdde3, 0xed639e, 0xffadc3]

function cherry(b: Landscape, p: P, k: number) {
  const phase = b.rand(0, TAU)
  const canopy = b.variant===1 ? [0xde5624,0xe68c21,0xc73122,0xffb52c] : petals
  const fork = radial(p, k * 0.9, k * 4.1, phase)
  b.cone(p, k * 0.81, k * 4.1, k * 0.42, umber, 6, fork[0] - p[0], fork[2] - p[2])
  // Branches divide beneath layered clusters of blossoms.
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + phase
    const branch = radial(fork, (i ? 2 : 0.6) * k, k * b.rand(0.7, 2.6), a)
    const tip = radial(branch, k * 1.31, k * (i ? 1.7 : 3.36), a - 0.48)
    b.pole(fork, branch, 0.55 * k, umber, 0.66)
    b.pole(branch, tip, k * 0.39, umber, 0.32)
    b.rock(tip, k * 3.3, k * 2.38, k * 3.33, b.pick(canopy))
    b.rock(radial(tip, k * 1.84, k * 0.95, a), k * 2.54, k * 1.92, k * 2.55, b.pick(canopy))
    // Small sunlit sprays break up the crown of the cherry tree.
    for(let j=0;j<2;j++) {
      const spray=radial(tip,2.32*k,(1.05+.43*Math.cos(i+j))*k,a+j*1.95)
      b.rock(spray,k*.96,k*.62,k*.91,canopy[(i+j)%3])
    }
    if (k > 1.46) {
      for (let j = 0; j < 5; j++) {
        const bud = radial(tip, 2.95 * k, k * b.rand(-0.2, 1.26), a + j)
        b.rock(bud, k * 1.1, k, k, b.pick(canopy))
      }
    }
  }
}

function torii(b: Landscape, p: P, k: number) {
  const pos = (x: number, y: number, z = 0) => add(p, k * x, k * y, k * z)
  for (const x of [-9, 9]) {
    const base = pos(x, 0)
    b.cone(base, k * 1.26, k * 19, k * 0.94, coral, 10, -x * k * 0.12)
    b.cone(base, k * 1.5, k * 3.8, k * 1.39, tile, 10)
    b.cone(pos(0.882 * x, 18), 1.45 * k, k * 0.45, k * 1.45, tile)
  }
  b.box(pos(0, 14), k * 24, k * 1.24, k * 1.41, coral)
  b.box(pos(0, 18.4), k * 27, k * 1.32, k * 2.1, coral)
  b.box(pos(0, 15), k * 2.47, k * 3.41, k, gold)
  b.box(pos(0, 15.26, 0.51), k * 1.98, k * 2.98, k * 0.16, tile)
  for (let i = -5; i < 5; i++) {
    const x = i * 3, y = 19.51 + i * i * 0.054
    const next = 19.51 + (i + 1) ** 2 * 0.054
    const a = pos(x, y, 1.7), d = pos(x + 3, next, 1.7)
    b.quad(a, d, pos(x + 3, next + 1.21, 1.7), pos(x, y + 1.21, 1.7), tile)
    b.quad(pos(x, y + 1.21, -1.7), pos(x, y + 1.21, 1.7),
      pos(x + 3, next + 1.21, 1.7), pos(x + 3, next + 1.21, -1.7), tile)
  }
}

// Timber garden bridge over a quiet inlet. The buttresses sit on their
// own islets, so both ends meet land even around sharp bends.
function bridge(b: Landscape, p: P, k: number, angle: number) {
  const at = (i: number, y: number, side: number) =>
    radial(radial(p, i * k * 3.3, (6 + y + 9 * (1 - (i / 9) ** 2)) * k, angle),
      side * k * 3, 0, angle + Math.PI / 2)
  for (const sign of [-1, 1]) {
    const pier = radial(p, sign * k * 29, 0, angle)
    // Carry the bridge onto a planted stone landing on both banks.
    b.rock(pier,14*k,6.1*k,14*k,0x735e6e)
    b.cone(add(pier,0,4.9*k,0),13*k,1.16*k,11*k,0x709445,12)
    for(let i=0;i<5;i++){
      const q=radial(pier,sign*k*(i*1.7),6.1*k,angle)
      b.box(q,2.1*k,.19*k,2.3*k,0xb4a28f)
    }
    for(const dir of [-1,1]){
      const root=radial(pier,7*k*dir,5.98*k,angle+Math.PI/2)
      b.pole(root,add(root,0,6*k,0),.46*k,umber)
      for(let j=0;j<6;j++)b.rock(radial(root,2*k,6*k+k*Math.sin(j),j*1.7),2.6*k,2.23*k,2.71*k,
        b.variant===0?petals[j%4]:j%2?0xc34a2b:0xec8d32)
    }
    for (let j = -9; j < 9; j++) {
      const base = at(j, 0, sign), next = at(j + 1, 0, sign)
      b.quad(base, next, at(j + 1, -2.37, sign), at(j, -2.37, sign), umber)
      if (sign > 0) b.quad(base, next, at(j + 1, 0, -sign), at(j, 0, -sign), coral)
      b.pole(base, at(j, 3.23, sign), k * 0.34, coral)
      b.pole(at(j, 2.67, sign), at(j + 1, 2.67, sign), k * 0.38, coral)
      if (j % 4 === 0) {
        b.pole(base, add(base, 0, -16 * k, 0), 0.68 * k, umber)
        b.glow.rock(at(j, 3.7, sign), 0.63 * k, 1.09 * k, 0.63 * k, 0xffc15a)
      }
    }
  }
}

function pagoda(b: Landscape, p: P, k: number, floors: number) {
  const at = (x: number, y: number, z: number) => add(p, k * x, k * y, k * z)
  b.box(p, k * 16, k * 2, k * 16, 0x736376)
  for (let i = 0; i < floors; i++) {
    const r = 6 - i * 0.63, y = 2 + i * 6.4
    b.box(at(0, y, 0), 2 * r * k, 4.6 * k, 2 * r * k, coral)
    b.box(at(0, y + 0.7, 0), (r + 0.12) * 2 * k, 2.36 * k, (r + 0.12) * 2 * k, 0xffcb97)
    b.box(at(0, y - 0.2, 0), (2 * r + 2.2) * k, 0.58 * k, (2 * r + 2.2) * k, umber)
    for (let j = -2; j <= 2; j++) {
      for (const side of [-1, 1]) {
        b.box(at(j * r * 0.5, y, r * side), 0.47 * k, 4 * k, 0.53 * k, umber)
        if (Math.abs(j) !== 2) b.box(at(r * side, y, j * r * 0.5), 0.53 * k, 4 * k, 0.47 * k, umber)
      }
    }
    // Upturned eaves flare at the corners, with a bright trim underneath.
    for (let face = 0; face < 4; face++) {
      const row = (width: number, j: number, h: number, bend: number) => {
        const u = j / 3, v = width * u, z = width
        const rise = h + bend * u ** 4
        if (face === 0) return at(v, rise, z)
        if (face === 1) return at(z, rise, -v)
        if (face === 2) return at(-v, rise, -z)
        return at(-z, rise, v)
      }
      for (let j = -3; j < 3; j++) {
        const eave = row(r + 3.32, j, y + 4.1, 1.37), next = row(r + 3.32, j + 1, y + 4.1, 1.37)
        const mid = row(r + 0.8, j, y + 4.53, 0.6), end = row(r + 0.8, j + 1, y + 4.53, 0.6)
        const top = i === floors - 1 ? 0.35 : r - 1.58
        b.quad(eave, next, end, mid, tile, 1.43, 1.22)
        b.quad(mid, end, row(top, j + 1, y + 6.4, 0), row(top, j, y + 6.4, 0), tile, 1.2, 0.67)
        b.quad(eave, next, add(next, 0, -0.5 * k, 0), add(eave, 0, -0.5 * k, 0), coral)
        b.pole(eave, next, k * 0.114, gold)
      }
    }
  }
  const cap = 2 + 6.4 * floors
  b.cone(at(0, cap, 0), 0.67 * k, k * 8, 0, gold)
  for (let j = 0; j < 5; j++) b.cone(at(0, cap + j, 0), k * (1.3 - j * 0.15), k * 0.4, k * 0.5, gold)
}

function garden(b: Landscape, p: P, r: number, h: number, hero = false) {
  const top = mound(b, p, r, [
    [1, -3, 0, 0.61], [0.85, h * 0.35, 0x61405b, 0.95],
    [0.71, h * 0.92, 0x866974, 0.81], [0.64, h, 0x879851, 1],
  ])
  for (let j = 0; j < 16; j++) {
    const foot = radial(p, r * 0.82, h * 0.27, j * 2.4)
    b.rock(foot, r * 0.18, h * b.rand(0.42, 0.72), r * 0.16, b.pick([0x6a5565, 0x5d4352, 0x897783]))
    const root = radial(top, r * b.rand(0.37, 0.51), -0.58, j * 2.4)
    if (j % 4 === 1) cherry(b, root, hero ? b.rand(1.47, 2.33) : b.rand(0.8, 1.37))
    else b.rock(root, 3.6, 2.45, 3.7, b.pick([0x43623d, 0x869b5b, 0x394147]))
  }
  return top
}

function shrineApproach(b:Landscape,d:number,side:number) {
  const centre=b.shore(side,d,38)
  const at=(x:number,y:number,z:number)=>add(centre,x,y,z)
  // Stone steps and pairs of lanterns lead through successively smaller gates.
  b.box(at(0,0,-18),44,25,32,0x76504a)
  for(let n=0;n<28;n++) {
    const z=30-n*1.25, y=1+.86*n
    b.box(at(0,0,z),26,y,1.3,0x968577)
    if(n%7===1) torii(b,at(0,y,z),1.08-n*.009)
    if(n%4===0)for(const dir of [-1,1]) {
      const p=at(11.6*dir,y,z)
      b.cone(p,.73,3,.44,0x635256,5)
      b.glow.box(add(p,0,3,0),1.71,1.9,1.71,0xffb353)
      b.cone(add(p,0,4.9,0),2.1,1.54,.12,tile,4)
    }
  }
  pagoda(b,at(0,25,-17),1.55,4)
}

function gardenEnd(b:Landscape) {
  const end=destination(b)
  for(let i=-5;i<=5;i++){
    const p=end(i*43,0,221+27*Math.sin(i))
    mound(b,p,64,[[1,-2,0,.4],[.86,37,0x563e59,.8],[.44,b.rand(76,127),0x526455,1]])
  }
  const bank=mound(b,end(0,0,150),92,[[1,-3,0,.6],[.81,10,0x73516a,1],[.65,24,0x759849,.96]],20)
  if(b.variant===0) {
    // A single ancient cherry with low, spreading branches above the lake.
    b.cone(bank,8,24,5,umber,11,-8)
    const fork=add(bank,-8,22,0)
    for(let i=0;i<18;i++){
      const elbow=radial(fork,b.rand(12,21),b.rand(8,21),i*2.39)
      const tip=radial(elbow,b.rand(14,32),b.rand(3,18),i*2.39+.34)
      b.pole(fork,elbow,4.7,umber,.54)
      b.pole(elbow,tip,2.7,umber,.32)
      for(let j=0;j<12;j++){
        const point=radial(tip,b.rand(0,14),b.rand(-6,7),j*2.4)
        b.rock(point,b.rand(7,15),b.rand(6,11),10,b.pick(petals))
        if(j%4===0)b.glow.pole(point,add(point,0,-13,0),.21,0xffbd9d)
      }
    }
  } else {
    // A long worship hall with a pair of flared roofs, gold ridge caps
    // and a deep colonnade, unique to the plaza after the last jump.
    for(let j=0;j<2;j++) {
      const w=57-j*12, y=24+22*j
      b.box(end(0,y,151),w*1.53,18,33,0x6a2a27)
      for(let n=-6;n<=6;n++){
        const x=n*w*.132
        b.cone(end(x,y,129),1.11,21,.94,coral,8)
        b.glow.box(end(x,y+3,134),w*.1,11,1.3,0xffba57)
        for(let l=0;l<3;l++)b.box(end(x,y+l*5,130),w*.16,1,1,umber)
      }
      for(const dir of [-1,1]) for(let n=-15;n<15;n++){
        const at=(i:number,u:number)=>end(i*w/15,y+18+13*u*u+6*(i/15)**4,151+dir*(32-32*u))
        for(let v=0;v<4;v++) b.quad(at(n,v/4),at(n+1,v/4),at(n+1,(v+1)/4),at(n,(v+1)/4),tile)
        b.pole(at(n,0),at(n+1,0),.56,gold)
        b.pole(at(n,1),at(n+1,1),.68,gold)
      }
    }
  }
  for(const side of [-1,1]) {
    const p=garden(b,end(83*side,0,103),39,33)
    cherry(b,p,2.44)
  }
}

function temples(b:Landscape) {
  for(let i=0,d=96;d<b.end-14;i++,d+=104) {
    const side=i%2===0 ? -1 : 1
    if(i===0||i===8)shrineApproach(b,d-16,side)
    else {
      const top=garden(b,b.shore(side,d,40),39,b.rand(15,35))
      if(i===4 || i===10)pagoda(b,top,1.48,5)
      else if(i===7 || i===11) torii(b,top,1.42)
      else for(let j=0;j<5;j++)cherry(b,radial(top,10,0,1.25*j),1.62)
    }
    const p=b.shore(-side,d,45,34)
    const top=garden(b,p,47,b.rand(25,49))
    // Tall tapering pines flank the complex behind the red maples.
    for(let n=-4;n<=4;n++){
      const q=add(top,n*4,0,-8)
      const h=b.rand(18,33)
      b.cone(q,.78,h,.24,umber,6)
      for(let j=0;j<4;j++) b.cone(add(q,0,h*(.18+j*.18),0),6-j,h*.46,0,j%2?0x306657:0x154b48,7)
    }
    if(i===0 || i===7)bridge(b,b.shore(-side,d,29),.72,1.04)
    if(i%3===1)b.section()
  }
}

// Carp streamers hang from the festival poles, with a folded tail and
// contrasting bands of scales that follow the bend of the cloth.
function streamers(b:Landscape,p:P) {
  b.pole(p,add(p,0,29,0),.24,umber)
  b.glow.rock(add(p,0,29,0),.54,.59,.56,gold)
  for(let n=0;n<3;n++) {
    const k=1.38-.2*n
    const tint=[0x23537f,0xeb4250,0x2a9388][n]
    const ring=(j:number,i:number)=>{
      const a=i*TAU/10,r=(1.61-j*.075)*k
      return add(p,k*(2+j*1.14),25-7*n+Math.sin(j*.47+n)+r*Math.sin(a),r*Math.cos(a)-j*.26)
    }
    for(let i=0;i<10;i++)for(let j=0;j<11;j++){
      const c=j===0||j===3||j===7 ? 0xffe6be : tint
      b.quad(ring(j,i),ring(j+1,i),ring(j+1,i+1),ring(j,i+1),c,.86,1)
    }
    for(const dir of [-1,1]){
      const eye=ring(2,dir===1 ? 0 : 5)
      b.rock(eye,.61*k,.61*k,.37*k,0xfff1d3)
      b.rock(add(eye,0,0,dir*.31*k),.37*k,.37*k,.18*k,umber)
      const tail=ring(11,dir===1?2:7)
      b.tri(ring(11,0),tail,add(tail,4,dir*1.43,0),tint)
      b.pole(add(p,0,26-7*n,0),ring(0,dir===1?2:7),.063,umber)
    }
  }
}

export function sakura(b: Landscape) {
  if(b.variant===1){temples(b);gardenEnd(b);return}
  if(b.variant===2)return kyoto(b,pagoda,bridge)
  const sign=1
  streamers(b,b.shore(-1,66,21))
  const hill=garden(b,b.shore(sign,122,36),36,27,true)
  pagoda(b,hill,1.23,5)
  const near=garden(b,b.shore(-sign,28,24,8),24,28)
  cherry(b,near,2.36)
  torii(b,b.shore(-sign,88,27),2.24)
  flock(b, add(hill, -sign * 23, 47, 9), 5)

  for (let d = 193, i = 0; d < b.end - 15; d += 84, i++) {
    const side = i % 2 ? sign : -sign
    const p = b.shore(side, d, 34)
    const crest = garden(b, p, 34, b.rand(14, 53))
    if (i===6) pagoda(b,crest,.97,3)
    const q = b.shore(-side, d + 45, 39, b.rand(29, 98))
    garden(b, q, 42, b.rand(34, 86))
    if (i%4===2) bridge(b, b.shore(-side, d, 29), 0.86, -side * 0.73)
    if(i===6)streamers(b,add(crest,-8,0,3))
    if(i===3 || i===8)for(let n=-1;n<=1;n++){
      const place=add(crest,8*n,.2,4*Math.cos(n*4))
      parasol(b,place,1.06,b.pick([0xed454e,0xf5a445,0xad3761]))
      b.box(add(place,0,.28,1),6,.75,2.3,umber)
    }
    if (i===5)torii(b, b.shore(-side, d, 18), b.rand(0.84, 1.48))

    // Keep the inlet dotted with a bed of floating leaves.
    for(let n=0;n<22;n++){
      const leaf=b.shore(side,d+b.rand(-28,28),1,b.rand(-9,13))
      const q=add(leaf,0,.27,0)
      b.cone(q,1.1,.07,1.1,0x579666,7)
      if(n%3===1)for(let petal=0;petal<6;petal++) {
        const tip=radial(q,.82,.77,petal*TAU/6)
        b.tri(q,tip,radial(q,.58,.77,(petal+1)*TAU/6),petals[petal%4])
      }
    }
    // Small illuminated paper lanterns mark the channel between islands.
    for (let j = 0; j < 6; j++) {
      const pos = add(b.shore(-side, d + j * 13, 3, b.rand(0, 11)), 0, b.rand(6, 49), 0)
      b.glow.cone(pos, 0.87, 2.81, 1.24, b.pick([0xffae38, 0xffda73, 0xff7c39]))
      b.cone(pos, 0.97, 0.38, 0.91, umber)
    }
    if(i===1 || i===4 || i===9){
      const rock=garden(b,b.shore(side,d+48,25,51),28,22)
      for(let n=-2;n<=2;n++)cherry(b,add(rock,n*5,0,6*Math.cos(n)),1.6)
    }
    if (i % 3 === 2) b.section()
  }
  gardenEnd(b)
}
