import { destination } from './headlands'
import { add, mix, radial, TAU, type Landscape, type P } from './kit'
import { mound } from './island'

const lime=0xffe6af, blue=0x036889, timber=0x713630

// The light and steep sides of a dune meet at a wandering, wind-cut ridge.
function dune(b:Landscape,p:P,r:number,h:number) {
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

function datePalm(b:Landscape,p:P,h:number) {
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

function cupola(b:Landscape,p:P,r:number) {
  for(let j=0;j<6;j++){
    const a=j*Math.PI/12, next=a+Math.PI/12
    b.cone(add(p,0,r*Math.sin(a),0),r*Math.cos(a),r*(Math.sin(next)-Math.sin(a)),
      r*Math.cos(next),j===0?0xffcc48:blue,16,0,0,false)
  }
  b.cone(add(p,0,r,0),.38,r*.41,0,0xffc246)
}

// Deep gateways, blue tile bands and narrow cooling towers above the bazaar.
function kasbah(b:Landscape,p:P,k:number,royal:boolean) {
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

export function desertTown(b:Landscape) {
  const palace=b.shore(1,116,53)
  kasbah(b,palace,1.83,true)
  const oasis=b.shore(-1,60,48)
  b.cone(add(oasis,0,-1,0),30,1.32,28,0x179ba2,21)
  b.cone(add(oasis,0,.32,0),25,.09,25,0x007e98,21)
  for(let n=0;n<9;n++) datePalm(b,radial(oasis,28,0,1.3+n*.46),b.rand(14,32))
  for(let d=0,i=0;d<b.end+16;d+=82,i++){
    for(const side of [-1,1]) {
      dune(b,b.shore(side,d,151,b.rand(111,157)),95,b.rand(43,91))
      // A low medina follows the dunes. Flat, sandy rooftops leave the
      // tall blue domes visible from the other side of the valley.
      for(let j=0;j<(d>700 && d<1100?2:6);j++){
        const pos=b.shore(side,d+j*14,22,100+9*Math.sin(d))
        const h=b.rand(9,24)
        const tint=b.pick([0xbd6640,0xffb965,0xf5c587,0xffeca3])
        b.box(pos,17,h,14,tint)
        b.box(add(pos,0,h,0),17.63,.65,14.4,lime)
        for(let y=3;y<h-2;y+=5)for(let x=-6;x<=6;x+=4) {
          b.box(add(pos,x,y,7),1.6,2.7,.3,timber)
          b.box(add(pos,-side*8.46,y,x*.83),.35,2.7,1.56,blue)
        }
        if(j%3===0)cupola(b,add(pos,0,h+.5,0),5)
      }
      if(d<184)continue
      if(i===7 && side===-1)kasbah(b,b.shore(side,d,47),1.08,false)
      else if((i===4 || i===10) && side===1) {
        // An excavation and its avenue of broken columns.
        const p=b.shore(side,d,38)
        for(let x=-2;x<=2;x++)for(let j=-1;j<=1;j++){
          const q=add(p,x*11,0,j*15),h=b.rand(9,43)
          b.cone(q,3.8,h,2.52,0xc17a40,9)
          b.box(add(q,0,h,0),7,1.72,7,lime)
          for(let t=0;t<h-4;t+=5)b.cone(add(q,0,t,0),3.94-t/h,1,3.9-t/h,0x885334,9)
        }
      }
      else {
        dune(b,b.shore(side,d,61),27,b.rand(18,46))
        if(i%3===0) for(let j=0;j<5;j++)
          datePalm(b,b.shore(side,d-27+j*7,12),b.rand(9,24))
      }
    }
    if(i%3===0)b.section()
  }
  const end=destination(b)
  for(const [x,r,d] of [[-16,81,184],[97,57,152],[-134,53,140]]){
    // Offset cuts between the limestone courses make the pyramid legible in silhouette.
    for(let n=0;n<26;n++){
      const radius=r*(1-n/26)
      b.cone(end(x,n*r*.048,d),radius*1.25,r*.048,radius*1.25-r*.038,n===25?0xffbe40:n%4?0xe8974d:0xfbb760,4)
    }
  }
  for(const side of [-1,1])for(let n=0;n<8;n++)
    datePalm(b,end(side*(38+5*n),0,78+12*Math.sin(n)),b.rand(17,34))
}

// A caldera has a hollow rim. The emissive inner wall spills downhill in
// several narrow tongues, each with a hotter filament down its centre.
function caldera(b:Landscape,p:P,r:number,h:number) {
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

export function badlands(b:Landscape) {
  caldera(b,b.shore(1,165,83),77,93)
  for(let i=0,d=38;d<b.end+100;d+=62,i++){
    for(const side of [-1,1]) {
      if(side===1 && d<219)continue
      if(i===18 && side===-1)caldera(b,b.shore(side,d,88,27),90,b.rand(96,158))
      else {
        const p=b.shore(side,d,51,52)
        mound(b,p,64,[[1,-3,0,.74],[.91,23,0x4f2c39,.84],[.53,54,0x462333,.65],
          [.48,59,0x9b4835,.95],[.34,b.rand(68,111),0x301b32,1]],10)
      }
      for(let n=0;n<12;n++){
        const ember=add(b.shore(side,d+n*3,9),0,b.rand(3,29),0)
        b.glow.pole(ember,add(ember,.23,.8,0),.11,0xff9931,.12)
      }
      // A fossil rib cage rises out of the lava in the middle basin.
      if(d>530 && d<695 || d>1280 && d<1560) {
        const foot=b.shore(side,d,32)
        const tall=b.rand(44,91)
        if(d>1280) {
          for(let n=0;n<8;n++) {
            // A cluster spans 56 m. Use the actual bend at each spike's
            // station, allowing room for its radius and tilted summit.
            const point=b.shore(side,d+32-n*8,29,b.rand(5,20))
            const crown=tall*b.rand(.4,1.1)
            // Lower the teeth inside the hairpin so the far landing stays visible.
            b.cone(point,8.62,side===1 && d>1400 ? crown*.29 : crown,0,0x502535,5,b.rand(-11,11))
          }
        } else for(let n=0;n<3;n++) {
          const pt=(j:number)=>add(foot,side*(15*Math.sin(j*.42)-j*2),tall*Math.sin(j*.14),n*18-19)
          for(let j=0;j<12;j++)b.pole(pt(j),pt(j+1),3.7-j*.25,0xe29d6d,.82)
        }
        continue
      }
      // Columnar basalt fractures into clusters of hexagonal organ pipes.
      const centre=b.shore(side,d,29)
      const h=b.rand(16,54)
      for(let j=-2;j<=2;j++)for(let row=0;row<3;row++){
        const a=add(centre,side*row*8.2,-2,j*9+row%2*4.5)
        const tall=h*(.57+.32*row)*b.rand(.62,1.25)
        b.cone(a,5.25,tall,5.02,b.pick([0x42253b,0x583346,0x392338]),6)
        b.cone(add(a,0,tall,0),5.03,.82,4.4,0x95514a,6)
        if(j===0 && row===0) b.glow.pole(add(a,-side*4.9,1,0),add(a,-side*4.9,tall,0),.23,0xff5414)
      }
    }
    if(i%4===2)b.section()
  }
  const end=destination(b)
  for(let j=-6;j<=6;j++){
    const p=end(j*31,0,165+6*Math.sin(j))
    const h=b.rand(66,133)
    b.cone(p,35,h,9,0x3c2032,7)
    for(let n=0;n<9;n++){
      const q=add(p,n*2-8,0,27)
      b.glow.pole(q,add(q,0,h*.84,-12),1.36,n%2?0xff5508:0xff9d14)
    }
  }
  // An obsidian eclipse at the basin rim.
  for(let i=0;i<64;i++){
    const rim=(j:number,r:number)=>end(r*Math.cos(j*TAU/64),46+r*Math.sin(j*TAU/64),105)
    b.glow.tri(end(0,46,105),rim(i,38),rim(i+1,38),0x241527)
    b.glow.pole(rim(i,38),rim(i+1,38),1.4,0xffcf4d)
    b.glow.tri(rim(i,39),rim(i+1,39),rim(i,42+7*Math.sin(i*53)),0xff500a)
  }
}
