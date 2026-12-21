import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { mound, foam } from './island'

// Behind the last gate the track continues for another 55 metres. Keep
// structures outside that runout, and frame them with two nearer shores.
export function destination(b:Landscape) {
  const end=b.course.frame(b.course.length)
  return (x:number,y:number,d:number):P=>[end.x+x,y,end.z-d]
}

export function harbourBridge(b:Landscape) {
  const place=destination(b)
  const blue=0x25618b, cable=0xffeed9
  for(const z of [106,120]){
    for(const dir of [-1,1]){
      const x=dir*55
      b.box(place(x,-2,z),12,8,12,0x697584)
      b.box(place(x,6,z),5.24,84,5.24,blue)
      for(const h of [26,54,75,87])b.box(place(x,h,z),6,1.28,6,0xff8844)
      b.glow.rock(place(x,91,z),.75,1.5,.75,0xff4a39)
      for(let j=1;j<=7;j++){
        const span=place(x,87-j*3,z)
        b.pole(span,place(x-dir*(7*j),35,z),.23,cable)
        b.pole(span,place(x+dir*(10*j),35,z),.25,cable)
      }
    }
    b.pole(place(-188,36,z),place(188,36,z),.49,blue)
  }
  b.box(place(0,30,113),389,5,20,blue)
  b.box(place(0,34,113),389,.88,21,cable)
  for(const sign of [-1,1]) {
    // The deck terminates in solid breakwaters, with two intermediate piers.
    b.box(place(205*sign,-1,139),68,34,98,0x646e81)
    b.box(place(205*sign,33,139),69,2,99,0xffddb5)
    for(const x of [105,151]) {
      b.box(place(x*sign,-1,113),6,31,16,0x717583)
      b.box(place(x*sign,27,113),13,3,18,0xd1dad6)
    }
    for(const y of [15,39,69,87]) b.box(place(55*sign,y,113),4,2,15,blue)
    for(let i=0;i<17;i++){
      const p=place(sign*(i*12+9),0,188+18*Math.sin(i))
      const h=b.rand(32,101)
      b.box(p,14,h,16,i%2?0xa9bbc0:0x71819b)
      for(let k=6;k<h-4;k+=6)b.box(add(p,0,k,0),14.24,2.4,16.3,0x365877)
    }
  }
}

function schooner(b:Landscape,p:P) {
  const at=(x:number,y:number,z:number)=>add(p,x,y,z)
  const hull=(i:number,side:number,y:number)=>at(i*4,y+.03*i*i,side*(9-i*i*.071)*(.7+.042*y))
  for(let i=-11;i<11;i++){
    for(const side of [-1,1]){
      for(const [a,z,color] of [[-3,3,0x8e482f],[3,7,0x4f3027],[7,8,0xffba39]]){
        b.quad(hull(i,side,a),hull(i+1,side,a),hull(i+1,side,z),hull(i,side,z),color)
      }
      const port=hull(i,side,5)
      b.box(port,1.37,1.43,1,0x1e2736)
    }
    b.quad(hull(i,-1,8),hull(i,1,8),hull(i+1,1,8),hull(i+1,-1,8),0xd19968)
  }
  for(const [m,h] of [[-24,49],[0,71],[23,58]]){
    const mast=at(m,h,0)
    b.pole(at(m,8,0),mast,.78,0x582e26,.4)
    for(const side of [-1,1])b.pole(at(m+side*12,9,side*4),mast,.14,0x5b4537)
    b.tri(mast,add(mast,-13,-2,2),add(mast,0,-5,0),0xf04731)
    for(let j=0;j<3;j++){
      const y=13+(h-18)*j/3
      const w=12-j*1.6
      const sail=(u:number,v:number)=>at(m+(u-.5)*w*1.66,y+v*((h-18)/3-1.6)+1.2*Math.cos(u*TAU),
        (u-.5)*w+3.1*Math.sin(v*Math.PI))
      b.pole(sail(-.11,1),sail(1.11,1),.31,0x794634)
      for(let i=0;i<6;i++)for(let n=0;n<6;n++) {
        const a=i/6,c=(i+1)/6,v=n/6,t=(n+1)/6
        b.quad(sail(a,v),sail(c,v),sail(c,t),sail(a,t),j===1&&n===2?0xf05735:0xfff4ce,.84,1.15)
      }
    }
  }
  b.tri(at(23,51,0),at(27,13,0),at(53,12,0),0xffead0)
  b.pole(at(38,7,0),at(55,14,0),.56,0x734031)
}

// A crescent of coral islands shelters a single tall ship.
export function islandsEnd(b:Landscape) {
  const place=destination(b)
  schooner(b,place(0,0,105))
  for(let j=0;j<11;j++) {
    const a=TAU*j/22
    const base=place(138*Math.cos(a),0,91+137*Math.sin(a))
    const h=b.rand(36,107)
    const p=mound(b,base,51,[[1,-2,0,.57],[.88,2,0xffdea6,1.1],[.62,h*.83,0x986955,.73],[.51,h,0x71a444,1.18]])
    for(let i=0;i<23;i++){
      const a=i*2.4
      b.rock(radial(p,19,0,a),9,b.rand(4,16),8,i%2?0x238055:0x75af3c)
      b.rock(radial(base,34,h*.25,a),8,h*b.rand(.32,.68),9,i%2?0x9b624c:0xda935c)
    }
    foam(b,base,48)
  }
}

// A needle of rock and a classic stone sea arch at the end of the wind farm.
export function seaArch(b:Landscape,p:P) {
  for(let i=0;i<32;i++) {
    const pt=(j:number,r:number,z:number)=>add(p,r*Math.cos(j*Math.PI/32),1.22*r*Math.sin(j*Math.PI/32),z)
    const inner=(n:number)=>36+3*Math.sin(n*1.7)+5*Math.cos(n*.74)
    const outer=(n:number)=>64+7*Math.cos(n*.6)+3*Math.sin(n*1.9)
    const a=inner(i),z=inner(i+1)
    for(const dir of [-1,1]) {
      b.quad(pt(i,a,dir*14),pt(i+1,z,dir*14),pt(i+1,outer(i+1),dir*14),pt(i,outer(i),dir*14),0xb29876,.48,1.4)
    }
    b.quad(pt(i,a,-14),pt(i,a,14),pt(i+1,z,14),pt(i+1,z,-14),0x6f584a)
    for(let j=0;j<4;j++) {
      const centre=pt(i,a+(outer(i)-a)*(.17+.24*j),13)
      b.rock(centre,b.rand(5,12),b.rand(4,10),b.rand(3,10),b.pick([0xb49675,0xd4bea0,0x98765c]))
    }
    if(i>7&&i<25)b.rock(pt(i,outer(i),0),11,8,18,0x87964e)
  }
  for(const side of [-1,1])for(let n=0;n<8;n++) {
    const foot=add(p,side*(76+n*18),0,b.rand(-73,35))
    const h=b.rand(37,103)
    const crown=mound(b,foot,41,[[1,-2,0,.5],[.86,h*.39,0x917156,.69],
      [.64,h*.53,0xeebf92,1],[.55,h*.94,0xbaa783,.83],[.45,h,0x8ea448,1.23]],13)
    for(let j=0;j<17;j++){
      b.rock(radial(foot,27,.24*h,j*2.4),10,h*b.rand(.31,.53),7,0xa18e77)
      b.rock(radial(crown,12,0,j*.9),6,4,8,j%2?0x477046:0x778932)
    }
  }
}

export function ropeCrossing(b:Landscape,d:number) {
  const l=b.shore(-1,d,17),r=b.shore(1,d,17)
  const h=Math.max(...b.route.filter(f=>Math.abs(f.z+d)<14).map(f=>f.y),32)+45
  for(const foot of [l,r])b.cone(foot,13,h,8,0x96432f,9)
  const pt=(i:number,y:number,z:number)=>add(mix(l,r,i/30),0,h+y-11*Math.sin(i*Math.PI/30),z)
  for(let i=0;i<30;i++) {
    b.quad(pt(i,0,-3),pt(i,0,3),pt(i+.92,0,3),pt(i+.92,0,-3),i%2?0x77412d:0x99512e)
    for(const z of [-3,3]){
      b.pole(pt(i,4,z),pt(i+1,4,z),.23,0x572a22)
      b.pole(pt(i,0,z),pt(i,4,z),.14,0xba8d68)
    }
  }
}
