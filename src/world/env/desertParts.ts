import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { mound } from './island'

export const strata = [0xb44c34, 0xd86939, 0x9e412f, 0xe87f41, 0xeea451]
export const green = [0x49794b, 0x548353, 0x7d994d]
export const lime = 0xffe6af
export const blue = 0x036889
export const timber = 0x713630

export function cactus(b: Landscape, p: P, h: number, angle: number) {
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

export function mesa(b: Landscape, p: P, r: number, h: number) {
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
export function arch(b: Landscape, p: P, k: number, angle: number) {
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

export function windpump(b: Landscape, p: P, h: number) {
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

export function stack(b: Landscape, p: P, k: number) {
  // A wind-eroded cap balanced on a fluted neck.
  mound(b, p, k * 12, [
    [1, -1, 0, 0.82], [0.61, 8 * k, 0xb8512d, 0.91],
    [0.36, 20 * k, 0xdc6940, 0.88], [0.31, 24 * k, 0xffaa52, 0.8],
    [0.26, 30 * k, 0xc25329, 0.51], [0.8, 33 * k, 0x9a3724, 0.9],
    [0.89, 37 * k, 0xb94f2f, 0.95], [0.8, 40 * k, 0xf89a53, 1.14],
  ], 9)
}

// The light and steep sides of a dune meet at a wandering, wind-cut ridge.
export function dune(b:Landscape,p:P,r:number,h:number) {
  const side=Math.sign(p[0]-b.course.frame(Math.max(0,-p[2])).x)
  const edge=(i:number,j:number):P=>{
    const v=i/10, sway=Math.sin(v*4+p[2])*.23
    const a=[-1,-.38,.13,.22,.52,1][j]
    const height=[0,.58,.96,1,.47,0][j]
    return add(p,side*r*(a+sway),-2+height*h*(1-v*v),v*r*1.52)
  }
  for(let i=-10;i<10;i++) for(let j=0;j<5;j++) {
    b.quad(edge(i,j),edge(i+1,j),edge(i+1,j+1),edge(i,j+1),
      [0xf8ac54,0xffcb71,0xffdf8c,0xe5873e,0xdb7e3e][j],.86,1.12)
  }
}

export function datePalm(b:Landscape,p:P,h:number) {
  const head=add(p,1.5,h,0)
  for(let n=0;n<9;n++) b.cone(mix(p,head,n/9),.61,h/9,.46,n%2?0xa35c33:0x894627,6,1.5/9,0,false)
  for(let i=0;i<15;i++) {
    const a=i*2.4
    const mid=radial(head,h*.23,2,a)
    const tip=radial(head,h*.48,h*(i*.024-.24),a)
    for(const dir of [-1,1]) {
      const leaf=radial(mid,h*.09,-.6,a+dir*Math.PI/2)
      b.quad(head,mid,tip,leaf,[0x2a6844,0x67963b,0x94af47][i%3],.65,1.18)
    }
  }
}

export function cupola(b:Landscape,p:P,r:number) {
  for(let j=0;j<6;j++){
    const a=j*Math.PI/12, next=a+Math.PI/12
    b.cone(add(p,0,r*Math.sin(a),0),r*Math.cos(a),r*(Math.sin(next)-Math.sin(a)),
      r*Math.cos(next),j===0?0xffcc48:blue,16,0,0,false)
  }
  b.cone(add(p,0,r,0),.38,r*.41,0,0xffc246)
}

// Deep gateways, blue tile bands and narrow cooling towers above the bazaar.
export function kasbah(b:Landscape,p:P,k:number,royal:boolean) {
  const at=(x:number,y:number,z:number)=>add(p,x*k,y*k,z*k)
  const block=(x:number,z:number,h:number,w:number,tint:number)=>{
    b.box(at(x,0,z),w*k,h*k,w*k,tint)
    b.box(at(x,h-.83,z),(w+.8)*k,1.1*k,(w+.8)*k,lime)
    b.box(at(x,h-1.6,z),(w+.3)*k,.6*k,(w+.3)*k,blue)
    for(const dir of [-1,1]) for(let i=-2;i<=2;i++) {
      const u=x+w*.172*i
      b.box(at(u,h,z+dir*(w/2-.6)),k*1.17,k*1.68,k*1.3,tint)
      for(let y=4;y<h-2;y+=5) {
        const a=at(u,y,z+dir*(w/2+.1))
        b.box(a,1.22*k,2.44*k,.27*k,timber)
        b.tri(add(a,-.61*k,2.43*k,0),add(a,.61*k,2.43*k,0),add(a,0,3.21*k,0),timber)
        b.box(at(x+dir*w*.5,y,z+w*.172*i),.32*k,2.53*k,k,timber)
      }
    }
  }
  block(0,0,22,18,0xed9b62)
  cupola(b,at(0,22,0),k*8.15)
  for(const dir of [-1,1]){
    const h=royal?34:17
    block(15*dir,-4,h,8,0xda8054)
    cupola(b,at(15*dir,h,-4),3.9*k)
    block(14*dir,7,10,10,0xfab673)
    for(let i=0;i<10;i++) {
      const x=dir*9+i
      b.quad(at(x,6,12.3),at(x+1,6,12.3),at(x+1,4,16),at(x,4,16),i%2?lime:0xb42f31)
    }
    datePalm(b,at(dir*20,0,14),k*14)
  }
  for(let j=0;j<11;j++) {
    const angle=(j-5)*.24
    b.pole(at(4*Math.sin(angle),5+4*Math.cos(angle),9.38),
      at(4*Math.sin(angle+.24),5+4*Math.cos(angle+.24),9.38),.53*k,lime)
  }
  b.box(at(0,0,9.23),7*k,6.8*k,.5*k,0x663425)
  for(const dir of [-1,1]) b.pole(at(dir*4,0,9.4),at(dir*4,7,9.4),.6*k,lime)
}

// A caldera has a hollow rim. The emissive inner wall spills downhill in
// several narrow tongues, each with a hotter filament down its centre.
export function caldera(b:Landscape,p:P,r:number,h:number) {
  const ring=(j:number,t:number,y:number)=>radial(p,t*r,y*h*(1+.033*Math.sin(j*TAU/5)),j*TAU/20)
  for(let i=0;i<20;i++) {
    const foot=ring(i,1,0), lip=ring(i,.27,1)
    b.quad(foot,ring(i+1,1,0),ring(i+1,.27,1),lip,i%2?0x493040:0x39263b,.47,1.32)
    b.glow.quad(lip,ring(i+1,.27,1),ring(i+1,.2,.91),ring(i,.2,.91),0xff6913)
    if(i%4===0) {
      let a=lip
      for(let j=1;j<=16;j++) {
        const v=mix(lip,foot,j/16)
        const c=radial(v,3.45,0,i*TAU/20+.53*Math.sin(j))
        b.glow.pole(a,c,r*.025,0xf43a0a)
        b.glow.pole(add(a,0,.9,0),add(c,0,.9,0),r*.009,0xffca22)
        a=c
      }
    }
    // Fractured scree on the volcanic slopes, catching the lava glow.
    for(let j=0;j<10;j++){
      const v=b.rand(.08,.73)
      const c=radial(p,r*(1-v*.73),v*h,i*TAU/20+j*.019)
      b.rock(c,r*.078,b.rand(.05,.17)*h,r*.086,b.pick([0x361c32,0x542a37,0x652e31]))
    }
    for(let j=0;j<4;j++) b.glow.rock(radial(p,b.rand(2,.27*r),b.rand(h,h+26),i+j),.39,.95,.47,0xff9a26)
  }
}
