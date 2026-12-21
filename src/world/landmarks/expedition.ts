import { add, mix, radial, TAU, type P, type Landscape } from './kit'
import { islandSnow } from './snow'
import { destination } from './headlands'

const snow=0xd6faff, iron=0x203c5a, gold=0xffbc41

// Open geodesic research shelters show their struts against the snow.
export function geodesic(b:Landscape,p:P,r:number) {
  const pos=(i:number,j:number)=>radial(p,r*Math.cos(j*Math.PI/12),r*Math.sin(j*Math.PI/12),
    TAU*(i+.5*(j%2))/14)
  for(let j=0;j<6;j++)for(let i=0;i<14;i++){
    const a=pos(i,j),v=pos(i+1,j),c=pos(i,j+1),d=pos(i+1,j+1)
    if(i>1||j>1) {
      b.quad(a,v,d,c,(i+j)%3===1?0x59bad2:0xb6edff,.51,1.22)
      b.pole(a,c,r*.013,iron)
      b.pole(a,v,r*.012,snow)
      b.pole(v,c,r*.011,iron)
    }
  }
  b.glow.cone(p,r*.77,r*.4,r*.62,0xffbb5c,12)
}

export function sled(b:Landscape,p:P) {
  // Tracked rescue vehicle, towing a small weather station.
  const at=(x:number,y:number,z:number)=>add(p,x,y,z)
  for(const sign of [-1,1]) {
    b.box(at(sign*3,0,0),2.82,3,14,iron)
    for(let i=-6;i<=6;i++)b.box(at(sign*3,0,i),3.1,.36,.33,0x8495a4)
    for(const z of [-5,-2,1,4]) b.rock(at(sign*4.29,1.5,z),.38,1.11,1.11,0x967465)
    b.glow.box(at(2*sign,3,6.6),1.3,1,.4,0xffdd97)
  }
  b.box(at(0,2,0),7,3,13,0xe34923)
  b.box(at(0,5,3),7,3,6,0x214061)
  b.box(at(0,8,3),7.8,.66,6.7,0xf1631c)
  b.box(at(0,5,6),.33,3,.44,0xd66a48)
  b.pole(at(0,5,-4),at(0,14,-4),.12,iron)
  b.glow.rock(at(0,14,-4),.47,.5,.5,0xffad48)
}

export function telescope(b:Landscape,p:P) {
  const tip=add(p,0,42,0)
  b.cone(p,21,5,19,iron,18)
  b.cone(add(p,0,5,0),16,21,13,0x6199bb,16)
  for(let n=0;n<16;n++)b.glow.pole(radial(p,16,5,n*TAU/16),radial(p,13.4,26,n*TAU/16),.49,gold)
  for(const sign of [-1,1])b.box(add(p,sign*10,26,0),4,18,8,snow)
  // Circular cross sections perpendicular to the barrel axis, with a
  // recessed lens and two brass retaining rings around its front element.
  const rim=(t:number,j:number,r:number)=>{
    const a=TAU*j/22,x=Math.cos(a)*r,y=Math.sin(a)*r
    const point=mix(add(tip,-10,-14,-13),add(tip,23,36,33),t)
    return add(point,.813*x-.385*y,.75*y,-.583*x-.538*y)
  }
  for(let j=0;j<22;j++){
    const tube=(from:number,to:number,r:number,tint:number)=>
      b.quad(rim(from,j,r),rim(to,j,r),rim(to,j+1,r),rim(from,j+1,r),tint)
    tube(0,1.05,8,0x799dd1)
    for(let i=0;i<6;i++)tube(.18*i,.18*i+.035,8.35,i%2?iron:gold)
    tube(.98,1.05,8.44,gold)
    b.quad(rim(1.05,j,8.44),rim(1.05,j+1,8.44),rim(1.05,j+1,6.8),rim(1.05,j,6.8),iron)
    b.glow.tri(rim(1.01,j,7.8),rim(1.01,j+1,7.8),rim(1.01,j,0),0x6bbdff)
  }
}

// A passing orbital laboratory, with a pressurised spine and four solar wings.
export function orbiter(b:Landscape,p:P,k:number) {
  const at=(x:number,y:number,z:number)=>add(p,k*(x*.91+y*.34),k*(y*.91-x*.34),z*k)
  b.pole(at(0,0,-12),at(0,0,16),5.5*k,snow)
  b.pole(at(-31,0,0),at(31,0,0),1.25*k,iron)
  for(const side of [-1,1]) {
    b.glow.pole(at(0,0,side*9),at(0,0,side*11),6*k,0x77edff)
    for(const row of [-1,1]) {
      const px=(i:number,j:number)=>at(side*(12+i*4),row*(1+j*4),0)
      for(let i=0;i<6;i++)for(let j=0;j<4;j++) {
        b.glow.quad(px(i,j),px(i+.96,j),px(i+.96,j+.96),px(i,j+.96),
          (i+j)%2?0x425dac:0x536cbf,.7,1.24)
        b.pole(px(i,j),px(i,j+1),.13*k,gold)
      }
      for(const i of [0,6]) b.pole(px(i,0),px(i,4),.41*k,snow)
    }
  }
}

function launchPad(b:Landscape,p:P) {
  const up=(y:number)=>add(p,0,y,0)
  b.box(p,58,8,47,iron)
  for(const x of [-18,-11])for(const z of [-5,5])b.pole(add(p,x,7,z),add(p,x,102,z),1.1,iron)
  for(let y=8;y<99;y+=9) {
    b.box(add(p,-14,y,0),11,.88,13,0x9c4871)
    b.pole(add(p,-18,y,5),add(p,-11,y+9,5),.69,snow)
    b.glow.pole(add(p,-20,y,7),add(p,-9,y,7),.24,0xff712c)
  }
  b.cone(up(9),7,72,7,snow,24)
  for(const y of [12,45,68])b.cone(up(y),7.07,4,7.07,iron,24)
  b.cone(up(81),7,12,4.7,0xff9739,24)
  b.cone(up(93),4.7,10,0,snow,24)
  for(const side of [-1,1]){
    const foot=add(p,10*side,9,0)
    b.cone(foot,3.8,43,3.8,0xd45a32,12)
    b.cone(add(foot,0,43,0),3.8,9,.2,snow,12)
    b.glow.pole(add(foot,0,12,4),add(foot,0,45,4),.35,0xf6c776)
  }
}

export function polarEnd(b:Landscape) {
  const end=destination(b)
  for(let i=-4;i<=4;i++)islandSnow(b,end(i*55,0,255),80,b.rand(105,187),true,true)
  if(b.variant===2){
    islandSnow(b,end(0,0,130),87,13,true)
    launchPad(b,end(0,13,130))
    orbiter(b,end(87,106,201),1.27)
  } else if(b.variant===1) {
    // Tall broken ice shelves fan out around a translucent frozen rose.
    for(let i=-9;i<=9;i++){
      const origin=end(i*9,0,140+5*Math.sin(i))
      const h=65+Math.cos(i*.72)*21+b.rand(0,21)
      b.cone(origin,12,h,6,0x1da9dc,7,i*4)
      b.cone(add(origin,i*4,h,0),6,9,0,snow,7)
    }
    for(let i=0;i<19;i++) {
      const stem=end(0,0,101), tip=radial(stem,45,32+i*2,i*2.4)
      b.pole(stem,tip,8,0x42d5dc,.17)
      b.glow.pole(add(stem,0,10,0),tip,.73,0x93faff)
    }
  } else {
    islandSnow(b,end(0,0,141),98,29,true)
    geodesic(b,end(0,29,141),32)
    for(const side of [-1,1]) {
      geodesic(b,end(41*side,29,124),14)
      const mast=end(32*side,29,153)
      b.pole(mast,add(mast,0,59,0),1.12,iron,.35)
      b.glow.rock(add(mast,0,59,0),1.24,1.7,1.24,0xff6147)
      for(const n of [-1,1])b.pole(add(mast,n*22,0,-6),add(mast,0,52,0),.22,snow)
    }
  }
}
