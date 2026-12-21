import { add, mix, radial, TAU, type Landscape, type P } from './kit'

const lacquer=0xb8331e, indigo=0x333358, wood=0x502538
const cloth=[0xdb4231,0x307785,0x514b9c,0xa93565,0xffcb70]

// The ribs meet slightly below the crown, so light catches the paper folds.
export function parasol(b:Landscape,p:P,k:number,tint:number) {
  const peak=add(p,0,k*6,0)
  b.pole(p,add(peak,0,.4,0),k*.13,wood)
  for(let n=0;n<18;n++){
    const at=(i:number,r:number,h:number)=>radial(peak,r*k,h*k,i*TAU/18)
    const a=at(n,4,-1.23),c=at(n+1,4,-1.23)
    b.tri(peak,a,c,tint,1.42,.83,1)
    b.pole(peak,a,.042*k,wood)
    b.quad(at(n,3,-.89),at(n+1,3,-.89),at(n+1,3.32,-.98),at(n,3.32,-.98),0xffedbe)
  }
}

function lantern(b:Landscape,p:P,tint:number) {
  b.glow.cone(p,.69,2.52,.79,tint,8)
  for(const y of [-.18,2.43])b.cone(add(p,0,y,0),.81,.26,.81,wood,7)
  b.pole(add(p,0,-.8,0),p,.12,lacquer)
}

// Timber townhouses are built in local street coordinates. Each storey
// has paper screens, projecting tile eaves and a separate lattice layer.
function shop(b:Landscape,p:P,side:number,h:number) {
  const at=(x:number,y:number,d:number)=>add(p,side*d,y,x)
  const plaster=b.pick([0xedaf83,0xde9574,0xffddaa,0xc96b52])
  const warm=b.pick([0xffae5f,0xff7748,0xffdb94,0x914742])
  const roof=b.pick([indigo,0x503b5b,0x494e72])
  b.box(at(0,-1,6),25,3,18,0x625771)
  b.box(at(0,2,7),14,h,16,plaster)
  for(let level=0;level<2;level++) {
    const y=2+level*h/2
    b.glow.quad(at(-7,y+.9,-.08),at(7,y+.9,-.08),at(7,y+h*.42,-.08),at(-7,y+h*.42,-.08),warm,.43,1.2)
    for(let i=-8;i<=8;i++) {
      const w=i%4 ? .14 : .34
      b.quad(at(i-w,y,-.28),at(i+w,y,-.28),at(i+w,y+h*.51,-.28),at(i-w,y+h*.51,-.28),wood)
    }
    for(let i=1;i<=3;i++)b.pole(at(-8,y+i*h*.13,-.29),at(8,y+i*h*.13,-.29),.14,wood)
    for(const dir of [-1,1]){
      b.glow.quad(at(dir*8.08,y+1,2),at(dir*8.08,y+1,12),at(dir*8.08,y+h*.39,12),at(dir*8.08,y+h*.39,2),warm)
      for(let j=2;j<=12;j+=2)b.quad(at(dir*8.2,y,j),at(dir*8.2,y,j+.28),at(dir*8.2,y+h*.5,j+.28),at(dir*8.2,y+h*.5,j),wood)
    }
    const edge=(x:number)=>at(x,y+h*.44+.77*(x/9)**4,-2.62)
    for(let x=-9;x<9;x+=3){
      b.quad(edge(x),edge(x+3),at(x+3,y+h*.52,0),at(x,y+h*.52,0),roof)
      b.pole(edge(x),edge(x+3),.19,lacquer)
    }
  }
  for(const dir of [-1,1]){
    const z=dir*8+7
    b.quad(at(-9,h+2,z),at(9,h+2,z),at(9,h+7,7),at(-9,h+7,7),roof)
    b.tri(at(8.1*dir,h+2,0),at(8.1*dir,h+2,14),at(8.1*dir,h+7,7),wood)
  }
  b.pole(at(-9,h+7,7),at(9,h+7,7),.4,indigo)
  const dye=b.pick(cloth)
  for(let i=-2;i<=2;i++) {
    const x=i*1.52
    b.quad(at(x-.71,6,-1.22),at(x+.71,6,-1.22),at(x+.71,8.75,-1),at(x-.71,8.75,-1),dye)
  }
  lantern(b,at(-6,5,-2.5),0xff5325)
}

function festival(b:Landscape,d:number) {
  const west=b.shore(-1,d,7),east=b.shore(1,d,7)
  const height=Math.max(...b.route.filter(f=>Math.abs(f.z+d)<9).map(f=>f.y),22)+42
  const point=(v:number)=>add(mix(west,east,v),0,height-8*Math.sin(v*Math.PI),0)
  for(const u of [0,1]) b.pole(mix(west,east,u),point(u),.44,wood)
  for(let i=0;i<16;i++){
    b.pole(point(i/16),point((i+1)/16),.09,wood)
    if(i>0)lantern(b,add(point(i/16),0,-2.68,0),i%2?0xff6542:0xffcc66)
  }
}

export function kyoto(b:Landscape,pagoda:(b:Landscape,p:P,k:number,floors:number)=>void,
  bridge:(b:Landscape,p:P,k:number,a:number)=>void) {
  for(let i=0,d=17;d<b.end+116;d+=21,i++) {
    for(const side of [-1,1]){
      // Vary the setbacks at the alleys, and leave the canal open by the shrines.
      const temple=(side===1 && i%18===6)||(side===-1 && i%23===14)
      if(temple) {
        const base=b.shore(side,d,34,8)
        b.box(base,55,17,50,0x714251)
        pagoda(b,add(base,0,17,0),1.81,5)
      } else if((i%18!==5 && i%18!==7 || side<0) && (i%23!==13 && i%23!==15 || side>0)) {
        const p=b.shore(side,d,13,b.rand(-3,4))
        shop(b,p,side,b.rand(15,27))
      }
      // Warm squares of light climb away from the river behind the shops.
      for(let row=1;row<=3;row++){
        const style=(row*5+i*7+(side>0?1:0))%11
        const p=b.shore(side,d,24,28*row+6*Math.cos(i*1.57+row))
        const h=b.rand(23,36)+row*8+9*Math.sin(i*.72+side)
        const peak=style%3===0?10:5
        const tile=[0x3e4263,0x26355b,0x833e55,0x393754][style%4]
        const base=(x:number,y:number,d:number)=>add(p,x,y,d)
        b.box(p,23,h,20,b.pick([0x784c60,0x714450,0x826058,0x664a63]))
        // A tiled gable with an illuminated band under the eaves. Use
        // four sliding paper doors instead of a continuous glass ribbon.
        for(const dir of [-1,1]){
          // Alternate full-width gables with hip roofs over the taller houses.
          const hip=style%2===0 ? 6.4 : 12.4
          b.quad(base(-12.4,h,dir*11),base(12.4,h,dir*11),base(hip,h+peak,0),base(-hip,h+peak,0),tile)
          b.tri(base(dir*12.4,h,11),base(dir*12.4,h,-11),base(dir*hip,h+peak,0),hip<10?tile:0xa56457)
          if(style%3===0)b.pole(base(12.4,h,dir*11),base(-12.4,h,dir*11),.33,0x963c37)
        }
        if(style===3 || style===7) {
          b.box(base(5,h+1,0),3,9,3,wood)
          b.box(base(5,h+10,0),4,1,4,indigo)
        }
        for(const y of [h-7,h-16,h-25]) {
          const tint=b.pick([0xffae6c,0xab5545,0x543a56,0xff7849])
          if(y<3)continue
          // Dark rooms break up the repeating bands between the streets.
          const spacing=style%3===1 ? 7 : 5
          for(let x=-9;x<=9;x+=spacing){
            if(Math.sin(x*11+y+row)> .53)continue
            b.glow.quad(base(x,y,10.1),base(x+spacing-2,y,10.1),base(x+spacing-2,y+4,10.1),base(x,y+4,10.1),tint,.4,.85)
            b.glow.quad(base(-side*11.6,y,x),base(-side*11.6,y,x+spacing-2),base(-side*11.6,y+4,x+spacing-2),base(-side*11.6,y+4,x),tint,.43,1)
          }
          b.quad(base(-12,y+4,12),base(12,y+4,12),base(12,y+6,10),base(-12,y+6,10),indigo)
        }
      }
    }
    if(i%8===3) festival(b,d)
    if(i%21===16)bridge(b,b.shore(-1,d,24),.64,1.4)
    if(i%9===8)b.section()
  }
}
