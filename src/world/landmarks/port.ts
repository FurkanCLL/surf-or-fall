import { add, mix, type P, type Landscape } from './kit'

const steel=0x20384d, cream=0xfff1cf, orange=0xf4582e
const cargo=[0xe05330,0x0d807e,0x1770af,0xe5a02c,0x9c3d30,0xe1d2bc]

function container(b:Landscape,p:P) {
  const tint=b.pick(cargo)
  b.box(p,5.6,5.24,12,tint)
  // Narrow corrugations on the outer face, locking bars on the doors.
  for(const side of [-1,1]) {
    for(let i=-5;i<=5;i+=2.5)b.pole(add(p,2.84*side,.3,i),add(p,2.84*side,4.91,i),.14,tint)
    b.pole(add(p,side*1.7,.3,6.1),add(p,side*1.7,4.9,6.1),.085,steel)
  }
}

function gantry(b:Landscape,p:P,side:number,k:number) {
  const at=(x:number,y:number,z:number)=>add(p,x*k*side,y*k,z*k)
  // Both trusses carry the trolley out over the freighter.
  for(const z of [-6,6]) {
    for(const dir of [-1,1]){
      b.pole(at(11*dir,0,z),at(6*dir,46,z),1.64*k,orange)
      b.box(at(11*dir,0,z),6*k,k*4,k*4,steel)
      b.pole(at(9*dir,18,z),at(-6*dir,45,z),.7*k,orange)
    }
    b.pole(at(5,42,z),at(1,63,z),1*k,orange)
    b.pole(at(1,63,z),at(-43,44,z),.23*k,steel)
    b.pole(at(1,63,z),at(17,44,z),.24*k,steel)
    for(const y of [41,45])b.pole(at(-46,y,z),at(21,y,z),1.1*k,orange)
    for(let x=-46;x<20;x+=6) {
      b.pole(at(x,41,z),at(x+3,45,z),.47*k,cream)
      b.pole(at(x+3,45,z),at(x+6,41,z),.47*k,cream)
    }
  }
  b.box(at(0,40,0),24*k,2*k,15*k,cream)
  b.box(at(16,45,0),10*k,6*k,14*k,steel)
  b.box(at(-9,35,0),6*k,k*6,7*k,cream)
  b.box(at(-9.45,37,0),6*k,2.7*k,7.26*k,steel)
  b.pole(at(1,63,-6),at(1,63,6),.86*k,orange)
  b.glow.rock(at(1,64,0),.78*k,.86*k,.78*k,0xff4025)
  for(const z of [-4,4])b.pole(at(-27,41,z),at(-27,26,z),.17,steel)
  container(b,at(-27,21,0))
}

// A chine and a separate waterline follow the curved hull all the way to the bow.
export function ship(b:Landscape,p:P,polar=false) {
  const at=(x:number,y:number,z:number)=>add(p,x,y,z)
  const bow=polar?0xef4825:0x154267
  const rim=(i:number,side:number,y:number)=>{
    const t=i/10
    return at(side*(11-10*Math.pow(Math.abs(t),4))*(.8+.02*y),y+Math.max(0,t)**6*4,48*t)
  }
  for(let i=-10;i<10;i++){
    for(const side of [-1,1]) {
      for(const [a,h,tint] of [[-5,1.8,0x9f3026],[1.8,8.5,bow],[8.5,9.3,cream]]) {
        b.quad(rim(i,side,a),rim(i+1,side,a),rim(i+1,side,h),rim(i,side,h),tint,.62,1.2)
      }
      b.pole(rim(i,side,10.3),rim(i+1,side,10.3),.12,steel)
      b.pole(rim(i,side,9.3),rim(i,side,10.3),.1,steel)
    }
    b.quad(rim(i,1,9.3),rim(i,-1,9.3),rim(i+1,-1,9.3),rim(i+1,1,9.3),0x6a6d6d)
  }
  const z=polar?4:-23
  for(let j=0;j<(polar?4:3);j++){
    const y=9.4+j*4
    b.box(at(0,y,z),16,4,14,cream)
    b.box(at(0,y+1.6,z),16.33,1.63,14.4,steel)
    for(let n=-7;n<=7;n+=2)b.box(at(n,y+1,z),.28,2.4,14.6,cream)
    b.box(at(0,y+3.54,z),17.84,.47,15.7,bow)
  }
  b.cone(at(0,10,z-11),2.6,14,2.22,orange)
  b.cone(at(0,24,z-11),2.23,1.76,2.23,steel)
  b.pole(at(0,20,z),at(0,34,z),.52,steel)
  for(const y of [27,30]) b.pole(at(-4,y,z),at(4,y,z),.32,cream)
  b.glow.rock(at(0,34,z),.64,.8,.64,0xff3232)
  if(polar) {
    b.cone(at(0,9.7,23),7.4,.74,7.4,0x357169,16)
    for(const x of [-2,2])b.box(at(x,10.5,23),1,.2,6,cream)
    b.box(at(0,10.5,23),4,.2,1,cream)
    b.rock(at(4,27,z),2.45,2.46,2.45,cream)
  } else {
    for(let x=-1;x<=1;x++)for(let row=0;row<3;row++)
      for(let j=0;j<(row===2?1:2);j++)container(b,at(x*5.88,9.5+5.33*j,row*12.33-7))
  }
}

function warehouse(b:Landscape,p:P,side:number) {
  const at=(x:number,y:number,z:number)=>add(p,x*side,y,z)
  const h=b.rand(15,26)
  b.box(p,28,h,32,b.pick([0xbd5741,0x9e4c40,0xd78f4f,0x9a705b]))
  for(const dir of [-1,1]) {
    b.quad(at(dir*15,h,17),at(dir*15,h,-17),at(0,h+7,-17),at(0,h+7,17),steel)
    b.tri(at(-14,h,dir*16),at(14,h,dir*16),at(0,h+7,dir*16),0xd6ac8a)
    for(let x=-10;x<=10;x+=5)b.box(at(x,h-7,dir*16),3,5,.3,steel)
  }
  for(let n=-2;n<=2;n++) {
    b.box(at(-14,1,n*6.2),.4,9,5.2,steel)
    b.box(at(-14,h-5,n*6.2),.5,3.54,4.82,0x76a8af)
    b.box(at(-14,h-5,n*6.2),.7,3.54,.27,cream)
    b.box(at(-14,0,n*6.2+3.1),1,h,.62,cream)
  }
}

// Harbour master's control room, with a wraparound gallery and radar bar.
export function signalTower(b:Landscape,p:P) {
  const at=(h:number)=>add(p,0,h,0)
  b.cone(p,10,4,8,steel,12)
  b.cone(at(4),5.2,36,3.4,cream,12)
  for(const y of [8,18,28])b.cone(at(y),5.65-(y-4)*.05,2,5.55-(y-4)*.05,0x057595,12)
  b.cone(at(39),5,4,12,steel,16)
  b.cone(at(43),11,.83,11,orange,16)
  b.cone(at(43.83),7,6,9,0x186180,16)
  b.cone(at(49.83),9.8,1.2,9.8,cream,16)
  for(let n=0;n<16;n++) {
    const point=(j:number,y:number,r:number)=>add(p,r*Math.cos(j*Math.PI/8),y,r*Math.sin(j*Math.PI/8))
    b.pole(point(n,43,7.12),point(n,50,9.2),.24,steel)
    b.pole(point(n,43,10.64),point(n,45.46,10.64),.15,cream)
    b.pole(point(n,45.46,10.64),point(n+1,45.46,10.64),.14,cream)
  }
  b.pole(at(50),at(62),.56,steel)
  b.box(at(57),10,.87,1.26,orange)
  b.glow.rock(at(62),.65,.85,.66,0xff3926)
}

export function port(b:Landscape) {
  for(let i=0,d=38;d<b.end+140;d+=113,i++){
    for(const side of [-1,1]) {
      const quay=b.shore(side,d,52,21)
      // A city beyond the sheds keeps the port connected to land.
      for(let j=0;j<4;j++){
        const point=add(quay,side*(129+j%2*34),0,27*j-46)
        const high=24+40*(.5+.5*Math.sin(i*9+j*2))
        b.box(point,22,high,22,j%2?0x508090:0x879aab)
        for(let y=5;y<high-3;y+=10)b.box(add(point,0,y,0),22.22,2.5,22.2,0x2a4257)
      }
      const wharf=add(quay,side*32,-1,0)
      b.box(wharf,107,4,112,0xa58e74)
      for(let j=-1;j<=1;j++) warehouse(b,add(quay,side*61,3,36*j),side)
      const at=(x:number,y:number,z:number)=>add(quay,side*x,3+y,z)
      for(let r=0;r<3;r++)for(let col=-2;col<3;col++) {
        const height=Math.ceil(b.rand(1,3))
        for(let level=0;level<height;level++)container(b,at(18+6*r,level*5.4,col*13))
      }
      if((i%3===0 && side===-1) || (i%3===2 && side===1)){
        gantry(b,at(-4,0,9),side,1.38)
        ship(b,b.shore(side,d+12,36))
      } else {
        for(const z of [-27,21]) {
          b.cone(at(0,0,z),14,33,14,cream,16)
          for(const y of [5,23,31])b.cone(at(0,y,z),14.12,1.6,14.12,orange,16)
          b.cone(at(0,33,z),14,3,3,steel,16)
        }
      }
    }
    if(i%3===1)b.section()
  }
}
