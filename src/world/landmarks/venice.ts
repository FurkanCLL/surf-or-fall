import { add, radial, TAU, type P, type Landscape } from './kit'
import { flock } from './island'
import { bridges } from '../../game/venice'

const stone = 0xffe6be, alabaster = 0xfff3d9, brick = 0xb54d35, slate = 0x304352
const copper = 0x418c87, gold = 0xffbb39, oak = 0x6a392c, shade = 0x3e3139
const plaster = [0xffaf79,0xdb7863,0xffd18c,0xe68c67,0xffe7be,0xc45a43,0xf6b6a2,0xf9cd70]
const tiles = [0xda5e36,0xc34223,0xaa432d,0xc46249]
const fabric = [0xc72d30,0x08767a,0xe6732f,0x26718a,0x9b344e]

// Local X runs along the facade. Positive Z faces the canal.
type At = (x:number,y:number,z:number)=>P
function basis(p:P, yaw:number): At {
  const x = Math.cos(yaw), z = Math.sin(yaw)
  return (a,y,d)=>add(p,x*a-z*d,y,z*a+x*d)
}

function block(b:Landscape,at:At,x:number,y:number,z:number,w:number,h:number,d:number,tint:number) {
  const a=at(x-w/2,y,z-d/2), c=at(x+w/2,y,z-d/2)
  const e=at(x+w/2,y,z+d/2), f=at(x-w/2,y,z+d/2)
  const top=(v:P)=>add(v,0,h,0)
  for(const [u,v] of [[a,c],[c,e],[e,f],[f,a]]) b.quad(u,v,top(v),top(u),tint,.74,1)
  b.quad(top(a),top(c),top(e),top(f),tint)
}

function panel(b:Landscape,at:At,x:number,y:number,z:number,w:number,h:number,tint:number) {
  b.quad(at(x-w/2,y,z),at(x+w/2,y,z),at(x+w/2,y+h,z),at(x-w/2,y+h,z),tint,.82,1)
}

// A recessed Venetian window, with a round or pointed head and limestone trim.
function windowArch(b:Landscape,at:At,x:number,y:number,z:number,r:number,h:number,pointed:boolean,lit:number) {
  const sill=y+h-r
  panel(b,at,x,y,z,2*r+.44,h-r,stone)
  panel(b,at,x,y,z+.05,2*r,h-r,lit)
  for(let i=0;i<6;i++) {
    const arc=(j:number,w:number) => at(x+w*Math.cos(j*Math.PI/6),
      sill+w*Math.sin(j*Math.PI/6)*(pointed ? 1.55-.22*Math.abs(j-3) : 1),z+.05)
    b.tri(at(x,sill,z+.05),arc(i,r),arc(i+1,r),lit)
    b.quad(arc(i,r),arc(i,r+.22),arc(i+1,r+.22),arc(i+1,r),alabaster)
  }
  panel(b,at,x,y,z+.11,.12,h-.14,stone)
  panel(b,at,x,sill-.16,z+.12,r*2.35,.17,alabaster)
}

function canopy(b:Landscape,at:At,x:number,y:number,num:number,tint:number) {
  for(let i=0;i<num;i++) {
    const a=x+i-num/2, cloth=i%2?tint:alabaster
    const l=at(a,y-.93,2.4), r=at(a+1,y-.93,2.4)
    b.quad(at(a,y,.03),l,r,at(a+1,y,.03),cloth)
    b.quad(l,r,add(r,0,-.38,0),add(l,0,-.38,0),cloth)
    b.tri(add(l,0,-.37,0),add(r,0,-.37,0),at(a+.5,y-1.6,2.4),cloth)
  }
}

function balcony(b:Landscape,at:At,x:number,y:number,w:number,flowers:boolean) {
  block(b,at,x,y-.3,.68,w,.38,1.52,stone)
  const a=at(x-w/2,y+1.23,1.38), c=at(x+w/2,y+1.23,1.38)
  b.pole(a,c,.105,slate)
  for(let i=0;i<=w;i+=.62) b.pole(at(x-w/2+i,y,1.38),at(x-w/2+i,y+1.19,1.38),.068,slate)
  if (flowers) {
    block(b,at,x,y+.8,1.59,w*.68,.48,.54,brick)
    const petal=b.pick([0xee3563,0xf13b21,0xf6e6f4])
    for(let i=-1;i<=1;i++) {
      const p=at(x+i*.71,y+1.35,1.6)
      b.rock(p,.68,.39,.39,0x4c8638)
      for(let j=0;j<3;j++) b.glow.rock(add(p,b.rand(-.43,.43),.12,.34),.18,.19,.15,petal)
    }
  }
}

function house(b:Landscape,at:At,w:number,floors:number,style:number,tint:number,detail:boolean) {
  const h=5+floors*5.2, depth=14
  const roof=b.pick(tiles), shutters=b.pick([0x18594e,0x23666a,0x644338,0x385d54])
  block(b,at,0,0,-depth/2,w,h,depth,tint)
  block(b,at,0,0,-6.8,w+.15,2.1,14.4,0x877566)
  for(const y of [5,h-.72,h]) block(b,at,0,y,-6.9,w+.46,.43,14.74,stone)
  // Hipped tiled roofs with a ridge, occasional dormers, chimneys and aerials.
  const eave=(i:number,j:number)=>at(i*(w/2+.63),h+.45,j*7.7-7)
  const peak=(i:number)=>at(i*w*.29,h+3.46,-7)
  for (const dir of [-1,1]) {
    b.quad(eave(-1,dir),eave(1,dir),peak(1),peak(-1),roof, .8,1.2)
    b.tri(eave(dir,-1),eave(dir,1),peak(dir),roof)
    const stack=at(b.rand(.08,.38)*w*dir,h+1,b.rand(-10,-4))
    b.cone(stack,.67,3.8,.51,brick,5)
    b.cone(add(stack,0,3.8,0),.55,.93,.91,stone,6)
    b.cone(add(stack,0,4.7,0),.92,.17,.92,roof,6)
  }
  b.pole(peak(-1),peak(1),.23,roof)
  if(style===3) {
    block(b,at,0,h+1,-6,5.6,3.4,4,tint)
    block(b,at,0,h+4.4,-6,6,.47,4.4,roof)
    panel(b,at,0,h+2,-3.96,2,1.97,shade)
  }
  const bays=Math.max(2,Math.floor(w/4.15))
  const step=w/bays
  for(let i=0;i<bays;i++) {
    const x=(i+.5)*step-w/2
    if(detail) windowArch(b,at,x,1.35,.13,1.39,3.4,false,shade)
    else panel(b,at,x,1.15,.2,2.8,3.5,shade)
    for (let level=0;level<floors;level++) {
      const y=6+level*5.2
      const glass=b.pick([0x243b45,0x2a4d5e,0x83594b,0x253444,0x483a42])
      if (detail && (style===0 || style===2 && level===0)) {
        windowArch(b,at,x,y,.08,1.02,3.55,style===0,glass)
      } else {
        panel(b,at,x,y-.15,.08,2.34,3.39,stone)
        panel(b,at,x,y,.15,1.92,2.96,glass)
        panel(b,at,x,y,.19,.13,3,stone)
        if (style!==1 || level%2===0) {
          for (const sign of [-1,1]) panel(b,at,x+sign*1.52,y,.21,.94,3.12,shutters)
        }
      }
      panel(b,at,x,y-.22,.26,2.68,.22,alabaster)
    }
    if (detail && i===1 && style!==1) balcony(b,at,x,6,4,style===2)
  }
  // Side elevations stay visible on the outside of tight bends.
  for(const dir of [-1,1]) {
    for(let level=0;level<floors;level++) for(const z of [-3,-7,-11]) {
      const ax=dir*(w/2+.06), y=level*5.2+6
      b.quad(at(ax,y,z-1),at(ax,y,z+1),at(ax,y+3,z+1),at(ax,y+3,z-1),shutters)
    }
  }
  if(detail && (style===1||style===3)) canopy(b,at,0,4.96,Math.floor(w*.88),b.pick(fabric))
  // Rooftop terraces and pergolas break up the roofline as the course climbs.
  if (style===2 && h>20) {
    block(b,at,0,h+3,-6,9,.55,6,oak)
    for (const sign of [-1,1]) {
      for (const x of [-4,0,4]) b.pole(at(x,h+3,-6+sign*2.7),at(x,h+7,-6+sign*2.7),.12,oak)
      b.pole(at(-4,h+7,-6+sign*2.7),at(4,h+7,-6+sign*2.7),.18,oak)
    }
    for(let i=0;i<6;i++) {
      const x=-4+i*1.6
      b.pole(at(x,h+7,-9),at(x,h+7,-3),.15,oak)
      b.rock(at(x,h+7.3,-4.8),1.4,.74,2.4,i%2?0x487847:0x88aa52)
    }
  }
  if(detail && style===0) balcony(b,at,0,11.1,w*.79,false)
}

// A gold weather vane caps the belfry. The openings are separate arches on
// each side, so the silhouette stays legible at the top of a sweeping turn.
function bellTower(b:Landscape,p:P,k:number) {
  const lift=(y:number)=>add(p,0,k*y,0)
  b.box(p,11*k,52*k,11*k,brick)
  for (let face=0;face<4;face++) {
    const loc=basis(p,face*TAU/4)
    const at:At=(x,y,z)=>loc(x*k,y*k,z*k)
    for(const x of [-3,0,3]) {
      panel(b,at,x,3,5.55,2.3,46,0x9b3e31)
      for(const y of [14,25,36,45]) panel(b,at,x,y,5.61,.84,2,shade)
    }
    for(const x of [-4,4]) b.pole(at(x,53,4),at(x,62,4),.84*k,stone,1)
    for (const x of [-3.6,-1.2,1.2,3.6]) windowArch(b,at,x,52,5.62,.92,8,false,shade)
  }
  b.box(lift(51),11*k,11*k,11*k,alabaster)
  for(const y of [49,51,60,62]) b.box(lift(y),12.8*k,.78*k,12.8*k,stone)
  b.box(lift(62),9*k,3*k,9*k,stone)
  b.cone(lift(65),8.36*k,17*k,.32*k,copper,4)
  b.cone(lift(82),.6*k,3.5*k,0,gold,6)
  b.rock(lift(84),k,.83*k,k,gold)
}

function dome(b:Landscape,p:P,k:number) {
  const layer=(y:number)=>add(p,0,y*k,0)
  const segments=16
  b.cone(p,k,1.04*k,k,stone,segments)
  for(let j=0;j<segments;j++) {
    const a=j*TAU/segments
    b.pole(radial(p,k,.02*k,a),radial(p,k,.98*k,a),.08*k,alabaster)
    b.pole(radial(p,k,.22*k,a+Math.PI/segments),radial(p,k,.79*k,a+Math.PI/segments),.11*k,slate)
  }
  b.cone(layer(.97),1.1*k,.09*k,k,alabaster,segments)
  for(let i=0;i<6;i++) {
    const angle=i*Math.PI/12
    const y=1.06+Math.sin(angle), r=Math.cos(angle)
    const next=angle+Math.PI/12, yn=1.06+Math.sin(next), rn=Math.cos(next)
    b.cone(layer(y),k*r,k*(yn-y),k*rn,0x599a93,segments,0,0,false)
    for(let j=0;j<segments;j+=2) {
      const a=j*TAU/segments
      b.pole(radial(p,k*r,k*y,a),radial(p,k*rn,k*yn,a),.024*k,0xadd6bc)
    }
  }
  b.cone(layer(2),k*.14,k*.26,k*.14,stone,8)
  b.cone(layer(2.26),k*.19,k*.19,.01*k,copper,8)
  b.rock(layer(2.47),k*.062,k*.065,k*.062,gold)
}

function basilica(b:Landscape,p:P,k:number) {
  const loc=basis(p,.35)
  const at:At=(x,y,z)=>loc(x*k,y*k,z*k)
  block(b,at,0,0,0,42,18,31,stone)
  block(b,at,0,17,0,43.2,2,32,alabaster)
  dome(b,at(0,19,0),13*k)
  for(const x of [-16,16]) {
    dome(b,at(x,19,10),4.8*k)
    dome(b,at(x,19,-9),4*k)
  }
  for(const side of [-1,1]) {
    for(let i=-2;i<=2;i++) {
      const x=i*7.5
      windowArch(b,at,x,1.4,side*16,2.9,13,true,0x615254)
      b.pole(at(x+3.55,0,side*16.1),at(x+3.55,17,side*16.1),.83*k,alabaster)
      b.cone(at(x,18,side*15),1.43*k,4*k,0,stone,5)
    }
  }
}

// High canal crossings use a real vaulted underside and stepped parapets.
function bridge(b:Landscape,s:number,covered:boolean) {
  const f=b.course.frame(s)
  const at=basis([f.x,0,f.z],f.heading)
  const top=f.y+26+(f.bowl ?? 0)+Math.abs(f.bank)*f.width
  const y=(x:number)=>top-11*(x/24)**2
  const depth=covered ? 7 : 3.2
  for(let x=-24;x<24;x+=2) {
    const a=y(x), d=y(x+2)
    for(const dir of [-1,1]) {
      const z=dir*depth
      b.quad(at(x,a,z),at(x+2,d,z),at(x+2,d+4,z),at(x,a+4,z),covered?0xd89a79:stone)
      b.quad(at(x,a,z+dir*.09),at(x+2,d,z+dir*.09),at(x+2,d+1.5,z+dir*.09),at(x,a+1.5,z+dir*.09),x%4?alabaster:0xe8c097)
      b.pole(at(x,a+4,z),at(x+2,d+4,z),.38,alabaster)
      b.pole(at(x,a+6,z),at(x+2,d+6,z),.26,stone)
      b.pole(at(x,a+4,z),at(x,a+6,z),.26,stone)
      if(covered && x%4===0) {
        b.pole(at(x,a+4,z),at(x,top+14,z),.69,alabaster)
        b.pole(at(x,top+13,z),at(x+4,top+13,z),.9,stone)
      }
    }
    b.quad(at(x,a,-depth),at(x,a,depth),at(x+2,d,depth),at(x+2,d,-depth),0xb88b6d)
    b.quad(at(x,a+4,-depth),at(x,a+4,depth),at(x+2,d+4,depth),at(x+2,d+4,-depth),stone)
  }
  for(const dir of [-1,1]) {
    block(b,at,dir*27,0,0,7,top-5,depth*2+2,stone)
    if(covered) b.quad(at(-32,top+14,dir*8),at(32,top+14,dir*8),at(32,top+18,0),at(-32,top+18,0),brick)
    else {
      b.pole(at(dir*13,top,3),at(dir*13,top+8,3),.17,slate)
      b.glow.rock(at(dir*13,top+8,3),.73,1.3,.73,0xffdb77)
    }
  }
}

function gondola(b:Landscape,p:P,yaw:number,canopyColor:number) {
  const at=basis(p,yaw)
  const hull=(x:number,side:number)=>at(x,.92+x*x*.035,side*(1.9-.032*x*x))
  for(let x=-7;x<7;x++) {
    for(const dir of [-1,1]) {
      const a=hull(x,dir), d=hull(x+1,dir)
      b.quad(a,d,at(x+1,-.28,0),at(x,-.28,0),0x10233b)
      b.pole(a,d,.10,gold)
    }
    b.quad(hull(x,-1),hull(x,1),hull(x+1,1),hull(x+1,-1),oak)
  }
  b.pole(at(7,1,0),at(8.7,4.2,0),.28,stone,.27)
  b.pole(at(-4,3.8,0),at(1,.17,4.6),.14,oak)
  for(const dir of [-1,1]) {
    for(const x of [-2,1.5]) b.pole(at(x,1,dir),at(x,3,dir),.11,slate)
    b.quad(at(-2,3,dir*1.6),at(1.5,3,dir*1.6),at(1.5,3.65,0),at(-2,3.65,0),canopyColor)
  }
}

function mooring(b:Landscape,p:P,paint:number) {
  b.cone(p,.54,6,.45,alabaster,7)
  for(let n=0;n<3;n++) b.cone(add(p,0,.81+n*1.8,0),.56,.84,.54,paint,7)
  b.cone(add(p,0,6,0),.65,.85,0,gold,7)
}

function waterfront(b:Landscape,s:number,side:number,detail:boolean) {
  const f=b.course.frame(s)
  const offset=f.width+b.rand(12.3,14.4)
  const onCanal=(distance:number,height:number)=>[
    f.x+side*Math.cos(f.heading)*distance,height,f.z+side*Math.sin(f.heading)*distance,
  ] as P
  const pos=onCanal(offset,0)
  const yaw=side*Math.PI/2+f.heading
  const at=basis(pos,yaw)
  // Vary the street boundary with recessed squares, stepped quays and side canals.
  block(b,at,0,-1,-11,25,2.4,32,0xc9a180)
  block(b,at,0,1.25,-11,25.25,.42,32.33,stone)
  const style=Math.floor(b.rand(0,4))
  house(b,at,b.rand(17.8,23),Math.floor(b.rand(3,6)),style,b.pick(plaster),detail)
  if (detail) {
    const pole=at(-6,1.6,4)
    b.pole(pole,add(pole,0,5,0),.16,slate)
    b.glow.rock(add(pole,0,5.75,0),.62,1,.62,0xffe099)
    b.cone(add(pole,0,6.5,0),.83,.56,0,slate,6)
    if (b.rand()<.68) {
      mooring(b,at(5,0,5.6),style===0?brick:0x186c86)
      mooring(b,at(9,0,5.6),style===0?brick:0x186c86)
    }
    if (style===2) gondola(b,onCanal(offset-7.4,0),yaw,0x964052)
    if (style===3) {
      const tree=at(8,1.65,2.9)
      b.cone(tree,.42,4,.37,oak)
      b.rock(add(tree,0,7,0),2.1,6.8,2.2,0x317354)
    }
  }
}

// A long colonnade, tricolour cloth and a clock face mark the customs quay.
function arcade(b:Landscape,p:P,yaw:number,count:number) {
  const at=basis(p,yaw)
  block(b,at,0,0,-7,count*4.8,21,14,0xf2bd95)
  block(b,at,0,21,-7,count*4.8+1,1,15,stone)
  for(let i=0;i<count;i++) {
    const x=(i-(count-1)/2)*4.8
    for(const base of [1.7,11.8]) {
      windowArch(b,at,x,base,.22,1.91,7.9,true,0x364058)
      b.pole(at(x-2.37,base,.8),at(x-2.37,base+7,.8),.49,alabaster)
    }
    b.cone(at(x,22,0),.54,2.04,0,stone,6)
    if(i%3===0) {
      const post=at(x,0,3.8)
      b.pole(post,add(post,0,19,0),.14,oak)
      for(let j=0;j<3;j++) {
        const c=b.pick([0xbd2a25,0x117d64,0xd66e34])
        b.quad(at(x+j*1.3,18,3.8),at(x+(j+1)*1.3,18,3.8),at(x+(j+1)*1.3,15,3.8),at(x+j*1.3,15,3.8),c)
      }
    }
  }
  block(b,at,0,22,-4,12,10,9,stone)
  for(let i=0;i<24;i++) {
    const rim=(j:number,r:number)=>at(Math.sin(j*TAU/24)*r,27+Math.cos(j*TAU/24)*r,.85)
    b.tri(at(0,27,.85),rim(i,4),rim(i+1,4),slate)
    b.pole(rim(i,4),rim(i+1,4),.15,gold)
    if (i%2===0) b.pole(rim(i,3.1),rim(i,3.7),.12,gold)
  }
  b.pole(at(0,27,1),at(-2.2,28,1),.18,alabaster)
  b.pole(at(0,27,1),at(.8,29.8,1),.18,alabaster)
}

function festival(b:Landscape,s:number) {
  const f=b.course.frame(s), at=basis([f.x,f.y+28,f.z],f.heading)
  const cable=(x:number)=>at(x,.011*x*x,0)
  for(let x=-26;x<26;x+=2) {
    b.pole(cable(x),cable(x+2),.069,shade)
    b.glow.tri(cable(x),cable(x+1.82),add(cable(x+1),0,-2.45,0),b.pick([0xffcf4e,0xfc644c,0x27ccb9,alabaster]))
  }
}

export function venice(b:Landscape) {
  // Start in the lagoon with a clear view of the belfry and basilica.
  const quay:P=[79,0,-106]
  b.box(quay,64,2,70,stone)
  bellTower(b,[60,1,-89],.87)
  basilica(b,[114,1,-112],1.34)
  b.box([118,0,-109],62,2,54,stone)
  gondola(b,[-9,0,-36],.66,0xe14232)
  garden(b,[-66,0,-45])
  sailboat(b,[-38,0,-117],-.22,1.1,0xd63126)
  sailboat(b,[145,0,-68],-.62,1.12,0xcf4923)
  sailboat(b,[151,0,-51],-.64,.72,0x028b9b)
  arcade(b,[84,0,-76],0,6)
  house(b,basis([-39,0,-52],-.62),24,5,2,0xf3a07e,true)
  house(b,basis([-22,0,-68],-.62),22,4,0,0xfadeaf,true)
  house(b,basis([-7,0,-86],-.62),22,4,1,0xd67253,true)
  gondola(b,[-1,0,-56],-.86,0xee4230)
  gondola(b,[8,0,-75],-.88,0x12837f)
  for(let i=0;i<6;i++) mooring(b,[-24+i*3.4,0,-42-i*4],brick)
  flock(b,[15,51,-114],8)
  b.section()

  // Different districts open and close around the rider at different heights.
  for(const crossing of bridges) bridge(b,crossing.s,crossing.covered)
  for(const s of [265,292,780,844,1875,1918,1969]) festival(b,s)
  for (const s of [2575,2601,2654,2677]) laundry(b,s)
  for (const [s,side,kind] of [[443,-1,0],[618,1,1],[968,-1,2],[1194,1,0],[1437,-1,1],[1667,-1,2],
      [1810,1,0],[1960,-1,1],[2110,1,2],[2294,-1,0],[2494,1,1],[2731,1,2],[2890,-1,0]]) {
    const f=b.course.frame(s)
    const p=b.shore(side,-f.z,kind===1?36:20,6)
    b.box(p,49,1.8,54,stone)
    if(kind===0) bellTower(b,p,b.rand(.62,1.04))
    else if(kind===1) basilica(b,p,b.rand(.64,1.15))
    else arcade(b,p,side*Math.PI/2+f.heading,8)
  }
  b.section()

  // Sail past the old customs house, then the gardens and shipyards.
  for (const [s,side,scale,colour] of [[1060,1,1,brick],[1125,1,1.2,0xdb7430],
       [1160,1,.8,0x148b87],[1510,-1,1.4,0xda4531],[1580,-1,1.7,0xda9a30],
       [1620,-1,.87,0x008997],[1700,-1,1.32,0xd97242],[2250,1,1.32,0x086c81]]) {
    const f=b.course.frame(s)
    sailboat(b,b.shore(side,-f.z,19*scale),.4*side,scale,colour)
  }
  for(const s of [498,528,564,1475,1519,2165,2230,2360,2474,2830]) {
    const f=b.course.frame(s)
    garden(b,b.shore(1,-f.z,21))
  }
  b.section()
  for(let i=0,s=153;s<b.course.length+28;s+=22,i++) {
    for(const side of [-1,1]) {
      const f=b.course.frame(s)
      const canal = f.y<21
      const open = (s>1030 && s<1190) || (s>1510 && s<1735) || (s>2180 && s<2330)
      if(!bridges.some(t=>Math.abs(t.s-s)<13) && (!open || side===(s<1600?-1:1))) {
        waterfront(b,s,side,canal || i%3===0)
      }
      if(i%3===0) {
        const rear=b.shore(side,-f.z,23,b.rand(29,55))
        for(let j=0;j<3;j++) {
          const p=add(rear,b.rand(-12,12),0,(j-1)*21)
          const h=b.rand(15,35)
          b.box(p,22,h,21,b.pick(plaster))
          b.cone(add(p,0,h,0),16,4.5,2,b.pick(tiles),4)
          for(let level=5;level<h-2;level+=5) for(const x of [-7,-2.3,2.3,7]) {
            const pos=add(p,-side*11.06,level,x)
            b.quad(add(pos,0,0,-1),add(pos,0,0,1),add(pos,0,2.9,1),add(pos,0,2.9,-1),slate)
            const front=add(p,x,level,10.57)
            b.quad(add(front,-1,0,0),add(front,1,0,0),add(front,1,2.9,0),add(front,-1,2.9,0),slate)
          }
          if (j===0) b.cone(add(p,0,h,0),2,b.rand(5,18),1.6,stone,7)
        }
      }
      if (open && i%4===1) {
        const boat=b.shore(side,-f.z,9)
        gondola(b,boat,b.rand(-1,1),b.pick(fabric))
      }
    }
    if (i%8===7) b.section()
  }
  const end=b.course.frame(b.course.length+115)
  const piazza:P=[end.x,0,end.z]
  b.box(piazza,143,2,87,stone)
  basilica(b,piazza,1.53)
  bellTower(b,add(piazza,52,0,26),.91)
  arcade(b,add(piazza,-52,0,22),0,8)
}

// Give the regatta a lateen rig. Cloth curves out between the yard and boom.
function sailboat(b:Landscape,p:P,yaw:number,k:number,cloth:number) {
  const local=basis(p,yaw)
  const at:At=(x,y,z)=>local(x*k,y*k,z*k)
  for(const sign of [-1,1]) {
    const side=(x:number)=>at(x,1.9+.008*x*x,sign*(3-.014*x*x))
    for(let x=-14;x<14;x+=2) {
      b.quad(at(x,-1,0),at(x+2,-1,0),side(x+2),side(x),slate)
      b.pole(side(x),side(x+2),k*.2,gold)
    }
  }
  block(b,at,0,1.6,0,21,.65,4.2,oak)
  b.pole(at(2,1.7,0),at(2,32,0),.32*k,oak,.36)
  b.pole(at(-12,10,0),at(5,34,0),.23*k,oak)
  const sail=(u:number,v:number)=>at(-11+15*u+14*(1-u)*v,10+22*u-5*v*(1-u),.5+2.7*Math.sin(Math.PI*v)*(1-u))
  for(let i=0;i<7;i++) for(let j=0;j<4;j++) {
    const a=i/7,c=(i+1)/7,d=j/4,e=(j+1)/4
    b.quad(sail(a,d),sail(a,e),sail(c,e),sail(c,d),i===1 || j===3?alabaster:cloth)
  }
  b.tri(at(4,28,0),at(4,5,0),at(13,5,0),alabaster)
}

function garden(b:Landscape,p:P) {
  b.box(p,20,2,38,stone)
  for(let i=0;i<7;i++) {
    const a=add(p,Math.sin(i*4)*4,1,i*5-15)
    b.cone(a,.64,5,.46,oak,6)
    b.rock(add(a,0,9,0),2.6,7+2*Math.cos(i),2.5,i%2?0x376c52:0x255447)
  }
}

function laundry(b:Landscape,s:number) {
  const f=b.course.frame(s)
  const at=basis([f.x,f.y+26,f.z],f.heading)
  const rope=(x:number)=>at(x,x*x*.009,0)
  for(let i=-6;i<6;i++) {
    const x=i*3.7
    b.pole(rope(x),rope(x+3.7),.056,oak)
    if(i===1||i===-2) continue
    const tint=[alabaster,0x93d8f6,0xee8d73,0xffd24b,0xebe2dc][(i+6)%5]
    const low=(a:number)=>add(rope(a),0,-(i%2?3.6:2.55),.83*Math.cos(i))
    b.quad(rope(x),rope(x+2.9),low(x+2.9),low(x),tint)
  }
}
