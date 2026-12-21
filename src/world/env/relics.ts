import { add, radial, TAU, type Landscape, type P } from './kit'

// Suspended harps frame the palace gardens. Strings stop at the swept
// neck of the instrument instead of passing through its gold rim.
export function windHarp(b:Landscape,p:P,k:number) {
  const pos=(x:number,y:number,d=0)=>add(p,k*x,k*y,k*d)
  const rim=(i:number)=>pos(i-11,30-8*Math.sin(i*.18)+i*.55)
  const brass=0xe69d36
  b.cone(p,k*13,k*3,k*11,0xf4ddbb,20)
  for(const z of [-1,1]){
    b.pole(pos(-12,3,z),pos(11,2,z),1.6*k,brass)
    b.pole(pos(-12,3,z),pos(11,44,z),2*k,0x195d74,1.56)
  }
  b.cone(pos(11,2),1.29*k,44*k,1.12*k,brass,12)
  b.glow.rock(pos(11,47),2*k,3*k,2*k,0x9bfefa)
  for(let i=0;i<22;i++) {
    b.pole(rim(i),rim(i+1),1.02*k,brass)
    b.glow.pole(rim(i),pos(i-11,3),.12*k,0xffd989)
    if(i%3===0) {
      const a=rim(i)
      b.glow.rock(a,.86*k,1.06*k,1.44*k,0x75eeff)
    }
  }
}

// A large festival mask above the canal. Gold filigree follows both eyes,
// and fans of coloured feathers break its outline against the sky.
export function carnival(b:Landscape,p:P) {
  const at=(x:number,y:number,z:number)=>add(p,x,y,z)
  for(const dir of [-1,1]){
    const eye=(j:number,w:number,h:number)=>{
      const a=j*TAU/32
      return at(dir*(9+w*Math.cos(a)),h*Math.sin(a)+w*.29*Math.cos(a),3*Math.sin(a))
    }
    for(let i=0;i<32;i++){
      b.quad(eye(i,6,3),eye(i,11,9),eye(i+1,11,9),eye(i+1,6,3),i%4?0x622758:0xeb7443)
      b.glow.pole(eye(i,6,3),eye(i+1,6,3),.42,0xffdf7b)
      b.glow.pole(eye(i,11,9),eye(i+1,11,9),.48,0xffc246)
      if(i%2===0)b.rock(eye(i,9,7),.67,.67,.67,0x34d8b7)
    }
    for(let j=0;j<7;j++){
      const origin=at(dir*(5+j*2),6,-1)
      const tip=at(dir*(5+j*5.2),36-j*3.48,-9)
      const hue=[0x087575,0x068f89,0xe04435,0xd78a33,0x861958,0x275f72,0xaf2358][j]
      b.quad(origin,add(tip,-4,-8,2),tip,add(tip,3,-13,4),hue,.58,1.18)
      b.pole(origin,tip,.31,0xffc359,.06)
    }
    b.tri(at(0,6,2),at(4*dir,-4,2),at(0,-14,8),0xffbd30)
    b.pole(at(0,6,2),at(dir*57,10,-10),.12,0x462c37)
    b.pole(at(dir*57,-p[1],-10),at(dir*57,11,-10),.59,0x73432a)
  }
}

export function fireflyBloom(b:Landscape,p:P,r:number) {
  // Overlapping translucent-looking petals with a star in each cup.
  for(let row=0;row<3;row++)for(let n=0;n<11;n++){
    const a=TAU*(n+row*.43)/11
    const petal=(t:number,u:number)=>{
      const reach=t*r*(1-row*.23),curl=r*t*t*(.24+row*.35)
      return radial(p,reach,curl+Math.abs(u)*r*.056,a+.32*Math.sin(t*Math.PI)*u)
    }
    for(let i=0;i<8;i++)for(const dir of [-1,1]){
      const t=i/8,v=t+.125
      b.glow.quad(petal(t,0),petal(v,0),petal(v,dir),petal(t,dir),
        row===1?0xf758b8:0xb289ff,.21+t,.21+v)
    }
    b.glow.pole(p,radial(p,r*.14,r*.55,a),r*.009,0xffeb73)
  }
  b.glow.rock(add(p,0,.62*r,0),r*.13,r*.18,r*.13,0xffeda5)
}
