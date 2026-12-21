import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'

// Silk lantern dragon over the market. Each cloth ring is cut in the
// plane perpendicular to the spine, right down to the tapered tail.
export function procession(b:Landscape,d:number) {
  const centre=b.course.frame(1040)
  const y=Math.max(...b.route.filter(f=>Math.abs(f.z+d)<120).map(f=>f.y),42)+50
  const spine=(t:number):P=>[centre.x+72*Math.cos(t*7.2)-8,y+12*Math.sin(t*16),-d+75-t*174]
  const at=(t:number,h:number,w:number)=>{
    const a=spine(t)
    const dx=-72*7.2*Math.sin(t*7.2)
    const len=Math.hypot(dx,174)
    return add(a,w*174/len,h,w*dx/len)
  }
  const gold=0xffb636,red=0xe83e35,ink=0x291832
  const r=(t:number)=>6.1*(1-.95*t*t)
  const ring=(t:number,j:number)=>at(t,Math.cos(j*TAU/14)*r(t),Math.sin(j*TAU/14)*r(t))
  for(let i=0;i<100;i++){
    const t=i/100,v=(i+1)/100
    for(let j=0;j<14;j++){
      const tint=j>4 && j<9?0xffbe5b:i%4===0?0xf66127:0xc42438
      b.glow.quad(ring(t,j),ring(v,j),ring(v,j+1),ring(t,j+1),tint,.56,1.04)
      if(i%4===0)b.glow.pole(ring(t,j),ring(t,j+1),.115,gold)
    }
    if(i%2===0)b.glow.tri(ring(t,0),ring(v,0),at(t+.021,r(t)*1.76,0),gold)
    for(const dir of [-1,1]){
      const a=ring(t,dir*3)
      b.glow.tri(a,ring(v,dir*3),add(a,dir*.41,-1.7,-1),0xff8a30)
    }
  }
  const head=(x:number,h:number,z:number)=>add(spine(0),x,h,z)
  b.glow.rock(head(0,0,3),9,7.6,8.5,red)
  b.glow.rock(head(0,-2.5,11),7,3.8,6.6,0xff882c)
  b.rock(head(0,-5,12),6,1.4,6,ink)
  for(const dir of [-1,1]){
    b.glow.rock(head(dir*5,2,8),2.7,2.4,2.1,0xffee8c)
    b.rock(head(dir*5.2,2,10),1.2,1.65,1.2,ink)
    b.pole(head(dir*2,3.6,10),head(dir*10,8,2),1.4,ink,.2)
    b.glow.pole(head(dir*4,4,0),head(dir*10,17,-11),1.1,gold,.12)
    b.glow.pole(head(dir*7,10,-5),head(dir*14,13,-4),.84,gold,.09)
    b.rock(head(dir*3,-1,16),1.3,.77,.94,ink)
    b.glow.cone(head(dir*4,-4,15),.77,-3.6,0,0xfff0a3)
    const whisker=(i:number)=>head(dir*(4+.88*i),-3+4*Math.sin(i*.27),15-i*.42)
    for(let i=0;i<32;i++)b.glow.pole(whisker(i),whisker(i+1),.31,gold)
    for(let j=0;j<9;j++){
      const tip=radial(head(dir*4,-1,1),10,2*j-7,dir*.1+j)
      b.glow.tri(head(0,-4,0),head(dir*8,3,4),add(tip,dir*6,0,-12),j%2?red:gold)
    }
  }
}
