import { fireflyBloom } from '../../world/env/relics'
import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial,
} from 'three'
import { add, Landscape, mix, radial, TAU, type P } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import type { MapWorld } from '../../world/types'

const bark = 0x5d4164, shadow = 0x302849, brass = 0xd89562
const gold = 0xffc167, dew = 0xaaffed, lotus = 0xff88ca
const moss = [0x28ad93, 0x47d7ac, 0x3497a3, 0x228575, 0x315e87]
const leaves = [0x17616e, 0x457a9c, 0x319c99, 0x257682, 0x3c868b]

// Many tiny point lights would cost a lighting pass on every surface.
// Batch their soft fringes as facing quads. The trees still occlude them.
class Glimmers {
  private positions: number[] = []
  private colors: number[] = []
  private corners: number[] = []

  light(p: P, size: number, tint: number) {
    const c = new Color(tint)
    for (const [x, y] of [[-1,-1], [1,-1], [1,1], [-1,-1], [1,1], [-1,1]]) {
      this.positions.push(...p)
      this.colors.push(c.r, c.g, c.b)
      this.corners.push(x, y, size)
    }
  }

  flush(b: Landscape) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('corner', new Float32BufferAttribute(this.corners, 3))
    const material = new ShaderMaterial({
      depthWrite: false, transparent: true, blending: AdditiveBlending, vertexColors: true,
      vertexShader: `
        attribute vec3 corner;
        varying vec2 uvGlow;
        varying vec4 tint;
        void main() {
          vec4 center = modelViewMatrix * vec4(position,1.);
          float distanceToGlow = length(center.xyz);
          uvGlow = corner.xy;
          float strength = (1.-smoothstep(42.,310.,distanceToGlow)) * smoothstep(0.,3.,distanceToGlow);
          tint = vec4(color, strength);
          center.xy += corner.xy * corner.z;
          center.z += corner.z * .31;
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader: `
        varying vec2 uvGlow;
        varying vec4 tint;
        void main() {
          float falloff = max(0.,1.-length(uvGlow));
          gl_FragColor = vec4(tint.rgb,tint.a*.65*falloff*falloff*falloff);
          #include <colorspace_fragment>
        }`,
    })
    b.group.add(new Mesh(geometry,material))
  }
}

// A long diamond with a slightly lighter upper half catches the moonlight.
function jewel(b: Landscape, p: P, radius: number, length: number, tint: number) {
  const high = add(p,0,length,0), low = add(p,0,-length,0)
  for (let i=0; i<5; i++) {
    const a = radial(p,radius,0,i*TAU/5), c = radial(p,radius,0,(i+1)*TAU/5)
    b.glow.tri(a,c,high,tint,.82,1,1.4)
    b.glow.tri(a,c,low,tint,.75,.9,.36)
  }
}

function lantern(b: Landscape, glow: Glimmers, p: P, r: number) {
  b.glow.rock(p,r,1.46*r,r,0xffdb8a)
  b.cone(add(p,0,.94*r,0),r,.89*r,.2*r,brass,6)
  b.cone(add(p,0,-.8*r,0),.78*r,-1.24*r,0,brass,6)
  glow.light(p,r*6,0xff8e43)
}

// The forest floor appears and disappears below the water as mossy crags.
function islet(b: Landscape, p: P, radius: number, height: number) {
  const top = mound(b,p,radius,[
    [1,-2,0,.25], [.87,height*.27,0x4c446a,.83], [.71,height*.82,0x645980,1],
    [.62,height*.95,0x227685,1], [.54,height,0x53c998,1.24],
  ],9)
  for (let i=0; i<9; i++) {
    const r = radius*b.rand(.08,.2)
    const root = radial(top,radius*b.rand(.44,.55),-r*.25,2.4*i)
    b.rock(root,r,r*.75,r,b.pick(moss))
    if (i%2) {
      // A few folded fronds around each clump break up the round silhouette.
      for (let j=0; j<5; j++) {
        const a = j*2.4
        const base = add(root,0,-r*.25,0)
        const tip = radial(root,r*1.25,b.rand(.94,2.1)*r,a)
        const mid = radial(root,r*.61,r*.86,a)
        const tint = b.pick(moss)
        for (const sign of [-1,1]) {
          const side = radial(mid,r*.26,-r*.12,a+sign*TAU/4)
          b.tri(base,side,mid,tint,.14,.56,1.3)
          b.tri(tip,side,mid,tint,1.84,.56,1.3)
        }
      }
    }
  }
  return top
}

// A bent stem flares into a cap. Each rim segment has its own illuminated
// gill, from the warm centre to a thin stripe just under the scalloped brim.
function toadstool(b: Landscape, glow: Glimmers, base: P, h: number, tint: number, hero = false) {
  const n = hero ? 28 : 13
  const phi = b.rand(0,TAU)
  const k = h*b.rand(.35,.47)
  const waist = radial(base,k*.23,h*.4,phi)
  const cap = radial(base,k*.22,h*.76,phi-.8)
  const roll = b.rand(-.28,.28)
  const edge = (i: number, r: number, y: number) => {
    const a = TAU*i/n
    const radius = r*k*(1+.06*Math.sin(3*a+phi)+.045*Math.sin(5*a))
    return radial(cap,radius,y*k+radius*(roll*Math.cos(a)+.045*Math.sin(4*a+phi)),a)
  }
  const warm = tint === 0xff5186 || tint === 0xff734a
  const light = warm ? 0xffba70 : 0x68fff0
  for (let i=0; i<n; i++) {
    const ring = (centre:P, r:number, j:number) => radial(centre,r*k,0,j*TAU/n)
    const a = ring(waist,.124,i), c = ring(waist,.124,i+1)
    const shade = .61+.16*Math.cos(TAU*i/n)+.11*(i%2)
    const stem = warm ? 0xffbead : 0x8acfe8
    b.glow.quad(ring(base,.33,i),ring(base,.33,i+1),c,a,stem,.07,shade*.34)
    b.glow.quad(a,c,edge(i+1,.235,-.08),edge(i,.235,-.08),stem,shade*.34,shade)
    b.glow.quad(edge(i,.235,-.08),edge(i+1,.235,-.08),edge(i+1,1,-.28),edge(i,1,-.28),
      light,i%2 ? 1.22 : .91,i%2 ? .82 : .48)
    b.glow.quad(edge(i,1,-.28),edge(i+1,1,-.28),edge(i+1,1.01,-.19),edge(i,1.01,-.19),
      0xffeed9,.96,1.32)
    b.glow.quad(edge(i,1.01,-.19),edge(i+1,1.01,-.19),edge(i+1,.7,.27),edge(i,.7,.27),
      tint,shade*.25,shade*.96)
    b.glow.quad(edge(i,.7,.27),edge(i+1,.7,.27),edge(i+1,.35,.47),edge(i,.35,.47),
      tint,shade*.96,shade*1.27)
    b.glow.tri(edge(i,.35,.47),edge(i+1,.35,.47),edge(i,0,.54),tint,shade*1.27,shade*1.27,1.28)
    // Fit spots directly to the individual cap facets so they never hover.
    if (i%2===0 || hero) {
      const row = i%4===0 ? 0 : 1
      const spot = (u:number,v:number) => {
        const along = (j:number) => row ?
          mix(edge(j,.68,.29),edge(j,.38,.48),v) :
          mix(edge(j,1.02,-.18),edge(j,.72,.28),v)
        return mix(along(i),along(i+1),u)
      }
      const span = i%2===0 ? .42 : .22
      const v = i%2===0 ? .50 : .22
      const top = spot(.5,v+span*.5), right = spot(.5+span,v)
      const low = spot(.5,v-span*.5), left = spot(.5-span,v)
      b.glow.quad(low,left,top,right,0xffefd0,.7,1.1)
    }
    if (hero && i%5===1) {
      const anchor = edge(i,.91,-.26)
      const pendant = add(anchor,0,-b.rand(.23,.66)*k,0)
      b.pole(anchor,pendant,.07,brass)
      jewel(b,pendant,.025*k,.07*k,light)
      glow.light(pendant,k*.21,light)
    }
  }
  glow.light(add(cap,0,-k*.36,0),k*1.16,light)
  // Tiny spores float in a spiral beneath the largest mushroom canopies.
  if (hero) {
    for (let i=0; i<31; i++) {
      const orb = radial(cap,k*(.61+.28*Math.sin(i*.27)),-k*(.24+i*.038),i*.75)
      const size = k*(.007+.005*Math.cos(i))
      jewel(b,orb,size,size*1.22,light)
      glow.light(orb,k*.15,light)
    }
  }
}

function mushrooms(b: Landscape, glow: Glimmers, p: P, size: number, hero = false) {
  toadstool(b,glow,p,size,b.pick([0xff5186,0xff734a,0x9f74ff]),hero)
  const a = b.rand(0,TAU)
  for (let j=0; j<3; j++) {
    const q = radial(p,size*.26,-.46,a+TAU*j/3)
    toadstool(b,glow,q,size*b.rand(.22,.6),b.pick([0x4acfe9,0xc164e4,0xff5186]))
  }
}

// Crooked roofs and tiny bay windows make the tree village legible from a distance.
function house(b: Landscape, glow: Glimmers, p: P, r: number) {
  const pos = (t: number) => add(p,0,t*r,0)
  const roof = b.pick([0x4a98b4,0x297798,0x735195,0xbb5c86])
  b.cone(pos(-.56),r*.27,r*.56,r*1.28,bark,10)
  b.cone(p,r*1.4,r*.12,r*1.4,brass,12)
  b.cone(pos(.12),r*.86,r*1.08,r,0xe89b60,10)
  // Shape each arched light on the flat of the wall.
  for (let i=0; i<10; i++) {
    const angle = (i+.5)*TAU/10
    const at = (u:number, y:number) => radial(radial(p,r*(.824+y*.125),y*r,angle),r*u,0,angle+Math.PI/2)
    b.glow.quad(at(-.15,.36),at(.15,.36),at(.15,.9),at(-.15,.9),0xff913c,1.08,1.74)
    b.glow.tri(at(-.15,.9),at(.15,.9),at(0,1.04),0xffda73)
    b.pole(at(0,.35),at(0,.98),.021*r,bark)
    b.pole(at(-.16,.71),at(.16,.71),.022*r,bark)
    b.pole(at(-.288,.12),at(-.31,1.22),.082*r,bark)
    // Copper railings catch the warm light below the tree houses.
    const rail=(j:number,y:number)=>radial(p,1.32*r,y*r,j*TAU/10)
    b.pole(rail(i,.39),rail(i+1,.39),r*.026,brass)
    b.pole(rail(i,.09),rail(i,.41),r*.032,bark)
    if(i%2===0)b.glow.rock(rail(i,.45),r*.053,r*.076,r*.053,gold)
    glow.light(at(0,.65),.98*r,gold)
  }
  b.cone(pos(1.09),1.3*r,r*.12,r*1.34,bark,12)
  b.cone(pos(1.21),1.34*r,r*.48,r*.8,roof,12)
  b.cone(pos(1.63),r*.94,r*.74,r*.43,roof,12,r*.12)
  b.cone(add(pos(2.31),r*.12,0,0),r*.54,r*.91,r*.12,roof,12,r*.28)
  b.cone(add(pos(3.21),r*.4,0,0),r*.125,r*.5,0,brass,8)
  jewel(b,add(pos(3.42),r*.4,0,0),.14*r,.24*r,gold)
}

function willow(b: Landscape, glow: Glimmers, p: P, h: number, inhabited = false) {
  const phase = b.rand(0,TAU)
  const step = (x:number,y:number) => radial(p,x*h,y*h,phase)
  const spine = [step(0,0),step(.055,.21),step(-.033,.44),step(.043,.63),step(-.04,.81)]
  const widths = [.172,.083,.073,.06,.025]
  // Twist the grain by a different angle at each bend of the trunk.
  for (let i=0; i<12; i++) {
    const rib = (index:number,j:number) => radial(spine[j],
      h*widths[j]*(1+.17*(index%2)),0,index*TAU/12+j*.21)
    for (let j=0; j<4; j++) {
      b.quad(rib(i,j),rib(i+1,j),rib(i+1,j+1),rib(i,j+1), i%3===0 ? shadow : bark,.8,1.35)
    }
    const root = radial(p,.21*h,-h*.047,i*TAU/12)
    b.pole(rib(i,1),root,h*.044,bark,.16)
  }
  for (let i=0; i<7; i++) {
    const a = i*2.4+phase
    const bottom = i<4 ? spine[2] : spine[3]
    const bough = radial(bottom,h*.16,h*.123,a-.45)
    const tip = radial(p,h*(i<4 ? .268 : .208),h*(.69+.043*i),a)
    b.pole(bottom,bough,h*.067,bark,.62)
    b.pole(bough,tip,h*.042,bark,.5)
    b.pole(bough,radial(tip,h*.11,0,a+1.3),h*.029,bark,.31)

    // Each bough holds several flat sprays of leaves and a curtain of moss.
    const tint = b.pick(leaves)
    b.rock(tip,h*.205,h*.116,h*.205,tint)
    for (let j=0; j<5; j++) {
      const t = a+.98*j-2
      const end = radial(tip,.14*h,h*b.rand(-.04,.04),t)
      const outer = radial(end,h*.06,-h*.054,t)
      b.rock(end,h*.119,h*.079,h*.13,b.pick(leaves))
      b.rock(outer,h*.085,h*.055,h*.08,b.pick(moss))
      if ((i+j)%2===0) {
        const bud = radial(outer,h*.083,0,t)
        const hue = (i+j)%4===0 ? dew : gold
        jewel(b,bud,h*.0036,h*.005,hue)
        glow.light(bud,h*.032,hue)
      }
      const trail = h*b.rand(.10,.24)
      for (let k=0; k<3; k++) {
        const start = radial(outer,h*.046*k,0,t+TAU/4)
        const tail = add(start,0,-trail*b.rand(.57,1.1),0)
        b.tri(radial(start,h*.025,0,t),radial(start,h*.025,0,t+2),tail,tint,.85,1.3,.74)
        if (k===0 && (i+j)%3===1) {
          const cord = add(tail,0,-h*b.rand(.04,.18),0)
          b.pole(start,cord,h*.0016,brass)
          lantern(b,glow,cord,h*.014)
        }
      }
    }
  }
  b.rock(spine[4],h*.23,h*.22,h*.23,0x429e97)

  if (!inhabited) return
  // The main cabin faces back towards approaching riders. Little steps wrap
  // around the trunk and connect the balcony to its hanging side room.
  const facing = 1.98
  const balcony = radial(spine[2],.131*h,-.07*h,facing)
  b.pole(spine[1],balcony,.035*h,bark,.57)
  house(b,glow,balcony,h*.082)
  const side = radial(spine[2],h*.19,h*.043,facing-1.42)
  b.pole(spine[2],side,.05*h,bark,.48)
  house(b,glow,side,h*.061)
  for (let j=0; j<26; j++) {
    const a = facing-.35+j*.17
    const hStep = h*j*.014
    const anchor = mix(spine[0],spine[2],j/30)
    const loc = (angle:number, r:number, y:number) => radial([anchor[0],p[1]+hStep,anchor[2]],r*h,y*h,angle)
    b.quad(loc(a,.06,0),loc(a,.168,0),loc(a+.2,.168,0),loc(a+.2,.06,0),brass)
    b.pole(loc(a,.16,0),loc(a,.16,.03),h*.0025,shadow)
    b.pole(loc(a,.16,.03),loc(a+.17,.16,.044),h*.0025,brass)
    if (j%4===0) jewel(b,loc(a,.16,.03),h*.006,h*.012,gold)
  }
}

// Stagger the skirts of each fir. A slightly windblown crown and the
// notches between branches keep the distant forest from looking uniform.
function fir(b: Landscape, p:P, h:number) {
  const tint = b.pick([0x254972,0x215474,0x36538a,0x195d70])
  b.cone(p,h*.035,h*.75,.5,bark,6)
  const lean = h*.034*Math.sin(p[0])
  for (let i=0; i<4; i++) {
    const r = h*(.168-.02*i)
    const root = add(p,lean*i*.26,h*(.18+i*.149),0)
    const top = add(root,lean,h*.39,0)
    const shoulder = add(root,lean*.12,h*.089,0)
    const step = TAU/8
    for (let j=0; j<8; j++) {
      const a = step*j+i*.45+p[2]
      const q = radial(shoulder,r*.56,0,a)
      const s = radial(shoulder,r*.56,0,a+step)
      const tip = radial(root,r*(.83+.23*Math.sin(a*4)),-r*.23,a+step*.5)
      b.tri(q,s,top,tint,.86,.92,1.42)
      b.tri(q,s,tip,tint,.75,.91,1.35)
      b.tri(q,tip,radial(root,r*.81,0,a-.31),tint,.71,.96,1.13)
      // Fill the inner silhouette regardless of viewing angle.
      b.tri(q,s,root,tint,.76,.76,.36)
    }
  }
}

// Carve a crescent between two arcs sharing their tips. The inner arc
// runs through the centre, leaving an open side for the suspended star.
function moonDial(b: Landscape, glow: Glimmers, p: P, r: number, yaw: number) {
  const pos = (x:number,y:number,d=0) => radial(radial(p,x*r,y*r,yaw),d*r,0,yaw+Math.PI/2)
  const moon = (i:number,inside:boolean,depth:number) => {
    const t = i/29
    const a = Math.PI+(t-.5)*Math.PI*1.35
    const x = Math.cos(a) + (inside ? .46*Math.sin(t*Math.PI) : 0)
    const y = Math.sin(a)
    return pos(.91*x-.414*y,.414*x+.91*y,depth)
  }
  for (let i=0; i<29; i++) {
    for (const z of [-.08,.08]) {
      b.glow.quad(moon(i,false,z),moon(i+1,false,z),moon(i+1,true,z),moon(i,true,z),
        i%2 ? 0xffc674 : 0xffdf8b,.78,1.3)
    }
    for (const inside of [true,false]) {
      b.quad(moon(i,inside,-.08),moon(i,inside,.08),moon(i+1,inside,.08),moon(i+1,inside,-.08),brass)
    }
  }
  const circle = (t:number,d:number,z=0) => pos(Math.cos(t)*d,Math.sin(t)*d,z)
  for (let i=0;i<48;i++) {
    const a = i*TAU/48, end = (i+1)*TAU/48
    b.glow.quad(circle(a,1.17),circle(a,1.2),circle(end,1.2),circle(end,1.17),0xbafff4,.89,.54)
    b.pole(circle(a,1.3),circle(end,1.3),.038*r,brass)
    const inscribed = i%4===0
    b.glow.tri(circle(a-.031,1.26),circle(a+.031,1.26),circle(a,inscribed ? 1.43 : 1.32),gold)
    if (inscribed) jewel(b,circle(a,1.53),r*.043,r*.082,dew)
  }
  const star = pos(.11,.10)
  jewel(b,star,r*.21,r*.47,dew)
  for (const sign of [-1,1]) {
    b.glow.tri(pos(.11,.29),pos(.11,-.09),pos(.11+.45*sign,.10),0xdeffff)
  }
  glow.light(star,.91*r,0x44fff2)
  glow.light(pos(-.58,-.52),r*1.2,gold)
}

function shrine(b: Landscape, glow: Glimmers, base: P, scale: number, yaw: number) {
  const pos = (x:number,y:number,z=0) => radial(radial(base,x*scale,y*scale,yaw),z*scale,0,yaw+TAU/4)
  const stone = 0x746b9b
  b.cone(base,17*scale,2*scale,16*scale,shadow,12)
  b.cone(pos(0,2),16*scale,2*scale,15*scale,stone,12)
  for (const sign of [-1,1]) {
    for (let i=0; i<3; i++) {
      const col = pos(sign*(11-1.6*i),4,5*i-5)
      const h = (i===1 ? 27 : 21)*scale
      b.cone(col,2*scale,h,1.16*scale,stone,6)
      b.cone(add(col,0,h,0),1.25*scale,4*scale,0,brass,6)
      b.glow.cone(add(col,0,h-.6*scale,0),1.25*scale,.6*scale,1.25*scale,dew,6)
      jewel(b,add(col,0,h+5*scale,0),scale*.51,scale*1.26,dew)
    }
    const a = pos(sign*12,6), end = pos(sign*6,10)
    b.pole(a,end,1.71*scale,stone)
    b.pole(end,pos(0,10),1.71*scale,stone)
  }
  moonDial(b,glow,pos(0,24),scale*10,yaw)
}

function waterlily(b: Landscape, glow: Glimmers, p: P, r:number, bloom:boolean) {
  const tint = b.pick([0x227e83,0x2daba0,0x3e92a1])
  const phase = b.rand(0,TAU)
  const center=add(p,0,.20,0)
  for (let i=0; i<12; i++) {
    const a = phase+i*TAU/13
    const width = r*b.rand(.88,1.04)
    b.tri(center,radial(center,width,r*.056,a),radial(center,r,r*.056,a+TAU/13+.08),tint,.38,1.1,1)
  }
  if (!bloom) return
  const k = .74*r
  const petals = b.pick([lotus,0x65ffde,0xbb83ff])
  for (let i=0; i<15; i++) {
    const a = phase+i*2.4
    const v = i/15
    const tip = radial(center,k*(1-.83*v),k*(.46+.6*v),a)
    const middle = radial(center,k*(.61-.49*v),k*(.1+.36*v),a)
    for (const s of [-1,1]) {
      const side = radial(middle,k*.24,k*.16,a+s*TAU/4)
      b.glow.tri(center,middle,side,petals,.13,.54,.87)
      b.glow.tri(middle,side,tip,petals,.54,.87,1.58)
    }
  }
  glow.light(add(center,0,k*.83,0),k*1.8,petals)
}

// Preserve a patch of open sky between the mushroom on the left and
// the inhabited tree on the right so the moon is visible at launch.
function lanternPath(b: Landscape, glow: Glimmers) {
  const close = islet(b,[-59,0,-38],27,12)
  toadstool(b,glow,close,52,0xff5186,true)
  toadstool(b,glow,add(close,9,-.6,6),24,0xff734a,true)
  toadstool(b,glow,add(close,6,-.6,-8),35,0x9664ff)
  const tree = islet(b,[96,0,-111],35,11)
  willow(b,glow,tree,79,true)
  const twin = islet(b,[-19,0,-124],30,10)
  mushrooms(b,glow,twin,31,true)
  const base = islet(b,[-44,0,-189],32,16)
  shrine(b,glow,base,1.56,.125)
  const near = islet(b,[51,0,-46],21,9)
  mushrooms(b,glow,near,36)
  const isle = islet(b,[76,0,-217],44,20)
  willow(b,glow,isle,67)
  waterlily(b,glow,[-9,0,-56],13,true)
  waterlily(b,glow,[13,0,-90],9,true)
  waterlily(b,glow,[58,0,-124],11,true)
  for (const sign of [-1,1]) {
    for (let i=0; i<16; i++) {
      const p = b.shore(sign,13*i,32,b.rand(67,148))
      b.rock(p,29,25,29,0x344263)
      fir(b,p,b.rand(54,133))
    }
  }
  b.section()
}

// The timber footbridge is laid out in world space above the whole
// corridor. Allow for the rider's double jump and the height of the gates.
function bridge(b: Landscape, glow: Glimmers, distance:number) {
  const anchors = [b.shore(-1,distance,21),b.shore(1,distance,21)]
  const y = 41+Math.max(...b.route.filter(f=>Math.abs(f.z+distance)<8).map(f=>f.y))
  for (const root of anchors) {
    const top = islet(b,root,20,13)
    b.cone(top,6,y-13,3.8,bark,8)
    // Narrow brass seams follow the timber and meet the balcony beams.
    for (let band=1; band<=3; band++) {
      const k = band/4
      const at = add(top,0,(y-13)*k,0)
      const radius = 6.32-2.2*k
      b.cone(at,radius,1.7,radius,brass,8)
      b.glow.cone(add(at,0,.57,0),radius+.052,.29,radius+.052,gold,8)
    }
    for (let j=0; j<8; j++) {
      const a = TAU*j/8
      const end = add(root,0,y,0)
      b.pole(radial(top,6,0,a),radial(end,3.86,0,a),.42,0x998592)
      b.pole(radial(end,3.7,-9,a),radial(end,8,0,a),.79,bark)
      if (j%2) {
        const anchor = radial(end,8,0,a)
        const base = add(anchor,0,-13-7*Math.cos(a*2+distance),0)
        b.pole(anchor,base,.09,brass)
        lantern(b,glow,base,1.35)
      }
    }
    house(b,glow,add(root,0,y,0),6.1)
    for (let j=0; j<4; j++) {
      const t = TAU*j/4
      b.pole(radial(top,8,0,t),add(root,0,y-18,0),1.2,bark)
    }
  }
  const pos = (i:number,height:number,z:number) => {
    const v = i/26
    return add(mix(anchors[0],anchors[1],v),0,y+height-9*Math.sin(v*Math.PI),z)
  }
  for (let i=0; i<26; i++) {
    b.quad(pos(i,0,-2.5),pos(i,0,2.5),pos(i+.93,0,2.5),pos(i+.93,0,-2.5),i%2 ? brass : bark)
    for (const sign of [-1,1]) {
      const side = sign*2.35
      b.pole(pos(i,-.31,side),pos(i+1,-.31,side),.51,bark)
      b.pole(pos(i,2.3,side),pos(i+1,2.3,side),.22,brass)
      if (i%2===0) b.pole(pos(i,0,side),pos(i,2.45,side),.24,bark)
    }
    if (i%4===1) {
      const end = pos(i,b.rand(-6,-1.7),2.33)
      b.pole(pos(i,0,2.33),end,.12,bark)
      lantern(b,glow,end,1.08)
    }
  }
}

// A stone hoop is set directly on the course centreline. The keystone
// stays high over the track, even when the ring leans into the bend.
function portal(b: Landscape, glow: Glimmers, station:number, tilt:number) {
  const f = b.course.frame(station)
  const centre: P = [f.x,f.y-4,f.z]
  const point = (r:number,angle:number,depth:number) => {
    const across = Math.cos(angle)*r
    const vertical = Math.sin(angle)*r
    const lateral = across*Math.cos(tilt)+vertical*Math.sin(tilt)
    const up = vertical*Math.cos(tilt)-across*Math.sin(tilt)
    return radial(radial(centre,lateral,up,f.heading),depth,0,f.heading+TAU/4)
  }
  for (let i=0; i<36; i++) {
    const a = i*TAU/36
    const z = i%6===0 ? 2 : 1.4
    const end = a+TAU/36-.009
    const ring = (radius:number, depth:number) => [point(radius,a,depth),point(radius,end,depth)] as const
    b.quad(...ring(34,-z),point(34,end,z),point(34,a,z),shadow)
    b.quad(...ring(34,z),point(38,end,z),point(38,a,z),i%2 ? 0x7d638b : 0x5c5b88)
    b.quad(...ring(38,-z),point(38,end,z),point(38,a,z),brass)
    b.glow.quad(...ring(34.4,z+.03),point(34.93,end,z+.03),point(34.93,a,z+.03),dew)
    if (i%3===0) {
      const bead = point(36.5,a+.084,z+.19)
      jewel(b,bead,.84,1.64,gold)
      glow.light(bead,5.1,gold)
    }
    if (i%6===0) {
      const at = point(43,a+.084,0)
      b.pole(point(37,a+.084,0),at,2.75,brass,.23)
      jewel(b,at,.98,1.6,dew)
    }
  }
}

// Taper the crystals to a cut face with an off-centre spike. A smaller
// bright core along one edge mimics light trapped inside the geode.
function crystals(b: Landscape, glow:Glimmers, p:P, h:number) {
  const n = 11
  for (let j=0; j<n; j++) {
    const a = TAU*j/n
    const rise = h*(j===0 ? 1 : b.rand(.14,.79))
    const base = radial(p,j===0 ? 0 : b.rand(2,9),-1,a)
    const cut = radial(base,rise*.14,rise*.78,a)
    const tip = radial(base,rise*.26,rise,a)
    const r = rise*.14
    const tint = b.pick([0x7358fa,0x3ecdf4,0xbe6cff,0x3afbdc])
    for (let i=0; i<6; i++) {
      const v = TAU*i/6
      const start = radial(base,r,0,v)
      const ridge = radial(cut,r*.67,0,v)
      const shoulder = radial(cut,r*.67,0,v+TAU/6)
      const accent = .35+.25*(i%2)+.16*Math.sin(v+a)
      b.glow.quad(start,radial(base,r,0,v+TAU/6),shoulder,ridge,tint,.026,accent)
      b.glow.tri(shoulder,ridge,tip,tint,accent,accent*1.24,2.1)
      if (i===1 || i===3) {
        b.glow.pole(start,ridge,r*.032,tint,.44)
        b.glow.pole(ridge,tip,r*.046,dew,.18)
      }
    }
    if (j<5) glow.light(cut,r*3.1,tint)
  }
}

// The rays swim in the air as well as over the lily pond. Draw both
// wings from the same swept curve and trail two long luminous ribbons.
function ray(b: Landscape, glow: Glimmers, p:P, size:number, angle:number) {
  const at = (x:number,y:number,z:number) => radial(radial(p,x*size,y*size,angle),z*size,0,angle+Math.PI/2)
  const tint = b.pick([0x7681ee,0x52bbdb,0xa872e3])
  for (const sign of [-1,1]) {
    const edge = (i:number,t:number) => {
      const u = i/14
      return at(sign*u,Math.sin(u*5.2)*.13+.095*Math.sin(Math.PI*t)-u*.135*sign,
        .45-u*.74 - (1-u)*t*(1+.08*Math.sin(u*15)))
    }
    for (let i=0; i<14; i++) {
      for (let row=0; row<5; row++) {
        const u = row/5, v = (row+1)/5
        b.glow.quad(edge(i,u),edge(i+1,u),edge(i+1,v),edge(i,v),tint,.74-.61*u,.74-.61*v)
      }
      b.glow.pole(edge(i,0),edge(i+1,0),size*.008,dew)
      b.glow.pole(edge(i,1),edge(i+1,1),size*.007,lotus)
      if (i%2===0) {
        const dot = edge(i,.21)
        jewel(b,dot,size*.018,size*.018,dew)
        glow.light(dot,size*.12,dew)
      }
    }
    const tail = (j:number) => at(sign*(.057+.173*Math.sin(.28*j)),.14*Math.sin(.42*j),-.48-j*.11)
    for (let i=0; i<22; i++) b.glow.pole(tail(i),tail(i+1),size*(.018-i*.0007),dew,.92)
    b.glow.pole(at(sign*.075,0,.4),at(sign*.116,.05,.62),size*.045,tint,.22)
    const eye = at(.11*sign,.045,.36)
    jewel(b,eye,size*.028,size*.021,gold)
  }
}


// Populate the outside banks first, varying the tree line by district.
// The largest firs are behind the detailed foreground islands.
function backwoods(b: Landscape, glow:Glimmers, d:number, reach:number) {
  for (const sign of [-1,1]) {
    const gap = d>2760 && d<3320
    const geodes = d>1670 && d<2210
    for (let j=0; j<9; j++) {
      const distance = d+reach*(j+.5)/9+b.rand(-8,8)
      const root = b.shore(sign,distance,36,b.rand(35,128)+(gap ? 46 : 0))
      b.rock(root,39,b.rand(12,40),39,b.pick([0x3c4773,0x35456b,0x2d5375]))
      if (geodes && j%2===0) {
        b.cone(root,23,b.rand(64,150),5,b.pick([0x564f93,0x47497c,0x575487]),6,b.rand(-18,18))
      } else {
        fir(b,root,b.rand(58,146)*(gap ? .62 : 1))
      }
    }
    for (let j=0; j<5; j++) {
      const water = b.shore(sign,d+reach*j/5,6,b.rand(-15,28))
      waterlily(b,glow,water,b.rand(4,gap ? 18 : 10),j%3===0 || gap)
    }
  }
}

function forest(b: Landscape, glow: Glimmers) {
  // The footbridges mark distinct crossings over the village channel.
  const bridges = [645,963,2560,3710]
  const rings = [1280,1970,3650,4640]
  for (let d=220,i=0; d<b.end+115; d+=166,i++) {
    backwoods(b,glow,d,166)
    for (const cross of bridges) {
      if (cross>=d && cross<d+166) bridge(b,glow,cross)
    }
    for (const s of rings) {
      const z = -b.course.frame(s).z
      if (z>=d && z<d+166) portal(b,glow,s,Math.sin(s)*.42)
    }

    // Stagger the islands to keep the middle of the water clear on bends.
    const side = i%2 ? -1 : 1
    for (let j=0; j<3; j++) {
      const distance = d+35+j*51
      const dir = j===1 ? -side : side
      const setback = bridges.some(z=>Math.abs(distance-z)<53) ? 29 : 0
      if (distance<580) {
        const hill = islet(b,b.shore(dir,distance,32,setback),30,b.rand(6,19))
        mushrooms(b,glow,hill,b.rand(27,52),j===1)
      } else if (distance<1100) {
        const hill = islet(b,b.shore(dir,distance,38,setback),32,b.rand(10,22))
        if (j===2) mushrooms(b,glow,hill,35)
        else willow(b,glow,hill,b.rand(61,82),true)
      } else if (distance<1660) {
        // A willow's crown projects beyond its island near a rising bank.
        const hill = islet(b,b.shore(dir,distance,33,j===0 ? 13 : 0),33,b.rand(12,26))
        if (j===1) shrine(b,glow,hill,b.rand(1.05,1.8),dir*.67)
        else if (j===0) willow(b,glow,hill,72)
        else crystals(b,glow,hill,52)
      } else if (distance<2200) {
        const hill = islet(b,b.shore(dir,distance,36),36,b.rand(8,21))
        crystals(b,glow,hill,b.rand(45,95))
        const foot = b.shore(-dir,distance,20,19)
        crystals(b,glow,foot,b.rand(27,51))
      } else if (distance<2780) {
        const hill = islet(b,b.shore(dir,distance,46,setback),35,b.rand(14,32))
        if (j===2) mushrooms(b,glow,hill,42)
        else willow(b,glow,hill,b.rand(75,106),j===1)
      } else if (distance<3330) {
        // A wide lagoon with rays gliding above immense waterlilies.
        const pool = b.shore(dir,distance,22,10)
        waterlily(b,glow,pool,21,true)
        ray(b,glow,add(pool,0,b.rand(43,75),0),b.rand(13,25),dir*.42)
        if (j===0) {
          willow(b,glow,islet(b,b.shore(-dir,distance,39),36,10),81)
        }
      } else {
        const hill = islet(b,b.shore(dir,distance,35,setback),32,b.rand(9,19))
        if(j===0 && i%2)shrine(b,glow,hill,1.5,dir*.87)
        else if(j===0)fireflyBloom(b,hill,32)
        if (j===1) willow(b,glow,hill,71,true)
        if (j===2) mushrooms(b,glow,hill,42)
      }
    }
    b.section()
  }
}

export function grove(b: Landscape) {
  const glow = new Glimmers()
  lanternPath(b,glow)
  forest(b,glow)
  const final=b.course.frame(b.course.length+147)
  const root=islet(b,[final.x,0,final.z],71,17)
  fireflyBloom(b,root,54)
  moonDial(b,glow,add(root,0,65,0),30,0)
  for(const side of [-1,1]) {
    const bank=add(root,side*76,-17,-26)
    const hill=islet(b,bank,41,20)
    toadstool(b,glow,hill,87,side===1?0xff5186:0x9664ff,true)
    for(let i=0;i<8;i++)fir(b,add(bank,side*i*17,0,-54),74+19*Math.sin(i))
  }
  glow.flush(b)
}

export const moonveilWorld: MapWorld = {
  palette: {
    zenith: 0x170e44, horizon: 0x809de2, haze: 0x364b89, light: 0x97e2ff,
    deep: 0x100c3d, shoal: 0x159fa5, accent: 0x7dffcf, pad: 0xffaa43,
    dark: true, elevation: .18, azimuth: .06,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, forest: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'fireflies', tint: 0xffffff, count: 620 },
  camera: {},
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: null,
  buildScenery: grove,
}
