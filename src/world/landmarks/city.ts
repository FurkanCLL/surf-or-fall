import { cityFinale, riversideStage } from './cityFinale'
import { lightbox, midway, stationHall } from './nightlife'
import { add, Landscape, mix, radial, TAU, type P } from './kit'
import { Windows } from './cityGlass'
import { tower } from './cityBlocks'
import { market, radio, station, suspension } from './cityPort'

const ink = 0x15162f
const neon = [0xff4e95, 0x50f1ff, 0x50bbff, 0xffae59, 0xcc72ff]

function needle(b: Landscape, p: P, k: number) {
  const shaft = 0x4a4a77
  const at = (h: number) => add(p, 0, h * k, 0)
  b.cone(p, 10 * k, 88 * k, 3.2 * k, shaft)
  b.cone(p,22*k,6*k,18*k,ink,24)
  for (let i=0;i<8;i++) {
    const angle = TAU*i/8
    b.pole(radial(at(6),16*k,0,angle),radial(at(80),8*k,0,angle+.87),1.13*k,0x738fc4)
    b.glow.pole(radial(at(6),13*k,0,angle),radial(at(80),6*k,0,angle),.41*k,0x33e7fb)
  }
  for(const height of [9,28,69]) {
    const r = (height>29 ? 8:16)*k
    b.cone(at(height),r,1.3*k,r,ink,20)
    b.glow.cone(at(height+1.3),r,.45*k,r,0xf6558e,20)
  }
  b.cone(at(74), 4 * k, 6 * k, 16 * k, ink, 24)
  b.glow.cone(at(80), 16 * k, 1.16 * k, 16 * k, 0xff388e, 24)
  b.cone(at(81.16), 15 * k, 6 * k, 16.3 * k, 0x202741, 24)
  for (let i = 0; i < 32; i++) {
    const angle = TAU * i / 32
    b.glow.pole(radial(at(81), 15.14 * k, 0, angle), radial(at(87), 16.5 * k, 0, angle),
      0.43 * k, i % 2 ? 0x92fbff : 0x667ae9)
  }
  b.glow.cone(at(87), 17 * k, 1.3 * k, 17 * k, 0x59e4ff, 24)
  b.cone(at(88.3), 17 * k, 3.88 * k, 7 * k, shaft, 24)
  b.cone(at(92), 5 * k, 12 * k, 3 * k, ink)
  b.glow.cone(at(104), 3 * k, 1 * k, 3 * k, 0xff559e)
  b.cone(at(105), 1.82 * k, 22 * k, 0.43 * k, shaft)
  for (let i = 1; i < 5; i++) b.glow.box(at(105 + i * 5.5), 1.8 * k, 1.5 * k, 1.8 * k, 0xff385d)
}

function wheel(b: Landscape, p: P, side: number) {
  const hub = add(p, 0, 43, 0)
  const at = (t: number, r: number, depth = 0) =>
    radial(radial(hub, r * Math.cos(t), r * Math.sin(t), side * 0.48), depth, 0, side * 0.48 + Math.PI / 2)
  for (const z of [-3, 3]) {
    for (const x of [-15, 15]) b.pole(add(p, x, 0, z * 2), at(0, 0, z), 1.46, 0x7d5992)
    for (let i = 0; i < 48; i++) {
      const t = TAU * i / 48, u = TAU * (i + 1) / 48
      b.glow.pole(at(t, 38, z), at(u, 38, z), 0.48, 0xff62cd)
      b.glow.pole(at(t, 32, z), at(u, 32, z), 0.35, 0x47eeff)
      b.pole(at(t, 32, z), at(u, 38, z), 0.36, 0x5f5489)
      if (i % 2 === 0) {
        b.glow.pole(at(0, 0, z), at(t, 38, z), 0.17, 0x9775f7)
        if (z > 0) {
          const cab = at(t, 38)
          b.box(add(cab, 0, -4.5, 0), 4.31, 4.5, 4.71, ink)
          b.glow.box(add(cab, 0, -3.27, 0), 4.53, 1.73, 4.89, b.pick(neon))
        }
      }
    }
  }
  b.glow.pole(at(0, 0, -5), at(0, 0, 5), 4, 0xffce81)
}

// A raised commuter line above the fast turns of Overdrive.
function skytrain(b: Landscape, d: number, y: number) {
  const left = b.shore(-1, d, 8, 14), right = b.shore(1, d, 8, 14)
  const point = (t: number, h: number, z = 0) => add(mix(left, right, t), 0, y + h, z)
  for (const p of [left, right]) {
    b.cone(p, 3.8, y, 2.4, ink)
    b.box(add(p, 0, y - 4.5, 0), 5, 4.5, 9.2, ink)
    b.glow.box(add(p, 0, y - 4.8, 0), 5.32, 0.59, 9.48, 0x4af2ff)
  }
  const width = right[0] - left[0]
  b.box(point(0.5, 0), width + 37, 2.49, 7.6, 0x232750)
  b.glow.box(point(0.5, 1.22), width + 37, 0.26, 7.71, 0x59ddfa)
  // Channel girders carry the rail over the water. Use a short eave so
  // the roofline still reads at steep viewing angles under the viaduct.
  for (const z of [-3.6,3.6]) {
    const n = Math.round((width+37)/4.3)
    const at = (i:number,h:number) => add(point(.5,h,z), (width+37)*(i/n-.5),0,0)
    b.pole(at(0,-2.14),at(n,-2.14),.52,ink)
    for (let i=0;i<n;i++) b.pole(at(i,i%2 ? 0 : -2.14),at(i+1,i%2 ? -2.14 : 0),.35,0x646087)
    b.glow.pole(at(0,-2.47),at(n,-2.47),.21,0xff704a)
  }
  const cabins = Math.floor(width / 15)
  for (let i = 0; i < cabins; i++) {
    const cab = point((i + 0.5) / cabins, 2.49)
    const len = width / cabins
    b.box(cab, len - 0.53, 5.35, 5.8, 0x5b6186)
    b.glow.box(add(cab, 0, 0.56, 0), len - 0.32, 0.48, 5.95, 0xff3683)
    b.box(add(cab,0,5.35,0),len-.59,.66,6.11,ink)
    b.glow.box(add(cab,0,4.59,0),len-.4,.34,5.99,0xff7339)
    b.box(add(cab,0,6.01,0),len*.54,.64,3.77,0x817487)
    for (const side of [-1,1]) {
      b.box(add(cab,side*(len*.5-.6),0,0),.45,5.3,5.99,ink)
      b.box(add(cab,side*1.35,0,0),.16,4.58,5.99,ink)
    }
    for (let j = -2; j <= 2; j++) {
      b.glow.box(add(cab, j * len / 5.55, 1.86, 0), len*.132, 2.12, 5.95, j ? 0x94ecfa : 0x4977b1)
    }
  }
}

// The three opening bends face different parts of town. Keep the centre
// clear for the sunset and frame the curve with the tallest landmark.
function harbour(b: Landscape, glass: Windows) {
  if (b.variant===0) {
    needle(b,[55,0,-141],1)
    wheel(b,b.shore(-1,152,42),-1)
    tower(b,glass,[57,0,-40],12,98,1,0,0)
    tower(b,glass,[-49,0,-35],14,39,-1,0,1)
  } else if (b.variant===1) {
    radio(b,[-43,0,-128],.86)
    tower(b,glass,[59,0,-63],15,108,1,0,3)
    tower(b,glass,[-42,0,-36],11,45,-1,0,0)
  } else {
    skytrain(b,128,88)
    station(b,[47,0,-112],89)
    tower(b,glass,[-55,0,-42],13,83,-1,0,2)
  }
}

export function city(b: Landscape) {
  const glass = new Windows()
  // Keep the new landmarks in front of the second line of towers.
  const piers=[68,285,645]
  const halls=[250,1510]
  if(b.variant===0) {
    for(const [i,d] of piers.entries()){
      const side=i%2?1:-1
      if(i===0)midway(b,b.shore(side,d,34),side)
      else if(i===1)riversideStage(b,b.shore(side,d,29))
      else needle(b,b.shore(side,d,36),.61)
    }
  } else if(b.variant===1){
    lightbox(b,[46,72,-44],1.28,1)
    lightbox(b,[-39,52,-20],1.04,0)
    lightbox(b,[53,43,-42],.93,2)
  } else {
    for(const d of halls)stationHall(b,d)
  }
  b.section()
  harbour(b,glass)
  const trains = [128,714,1785]
  const stalls = [362,1284]
  const bridges = [477]
  // Keep the horizon open at the preview camera, including roofs one or
  // two blocks back. Angles are measured in the same frame as the sky.
  const heading = [-.07,.16,-.3][b.variant]
  const camera = b.course.frame(0)
  const block = b.variant===2 ? 43 : 48
  for (let d=18,i=0;d<b.end+235;d+=block,i++) {
    for (const side of [-1,1]) {
      const z = d+side*7
      let special = z<202 || z>b.end+60
      if (b.variant===0) {
        if (bridges.some(s=>Math.abs(s-z)<30) || piers.some(s=>Math.abs(s-z)<53)) special=true
        if (side===1 && i===17) {
          station(b,b.shore(side,z,40),71)
          special=true
        }
      } else if (b.variant===1) {
        if (stalls.some(s=>Math.abs(s-z)<37)) special=true
        if (side===1 && i===21) {
          wheel(b,b.shore(side,z,44),side)
          special=true
        }
      } else {
        if (side===1 && d>750 && d<1050) special=true
        if (trains.some(s=>Math.abs(s-z)<28) || halls.some(s=>Math.abs(s-z)<52)) special=true
        if (i===24 && side===-1) {
          suspension(b,z)
          special=true
        }
      }
      // Smaller foreground blocks leave room for a parade of roof tanks,
      // hotel marquees and restaurants. Rear rows build up the silhouette.
      for (let layer=special?1:0;layer<=3;layer++) {
        const r = layer===0 ? b.rand(10,14) : b.rand(12,18)
        const offset = layer===0 ? b.rand(0,7) : 42*layer+b.rand(1,8)
        const p = b.shore(side,z+layer*11,r*1.46+3,offset)
        // Keep the sightline to the station clock open beyond the last gate.
        if(b.variant===2 && z>b.end-42) {
          const x=b.course.frame(b.course.length).x
          p[0]=x+side*Math.max(67+layer*27,side*(p[0]-x))
        }
        const horizon = -Math.sign(camera.bank)*20+heading*(19-p[2])
        const nearSun = Math.abs(p[0]-horizon)<(19-p[2])*.1+24
        let height = layer===0 ? b.rand(34,90) : b.rand(46,102)+layer*b.rand(5,23)
        let style = Math.floor(b.rand(0,4))
        if (layer===0 && i%4===0) style=[0,3,2][b.variant]
        if (z<430 && nearSun) {
          height = Math.min(height,camera.y+b.rand(-12,10))
          if (style===0) style=3
        }
        tower(b,glass,p,r,height,side,layer,style)
        if(b.variant===1 && layer===0 && height>42 && ((side===1 && [6,12,17,23].includes(i)) || (side===-1 && [8,14,20].includes(i)))) {
          const index=(i+(side===1?2:1))%4
          lightbox(b,add(p,-side*r*.28,height*.64,r+2),.98,index)
        }
      }
    }
    // A group contains about 200 metres of quay and its nearest crossings.
    const here = (s:number) => s>=d && s<d+block
    if (b.variant===0) bridges.filter(here).forEach(s=>suspension(b,s))
    if (b.variant===1) stalls.filter(here).forEach(s=>market(b,s))
    if (b.variant===2) trains.slice(1).filter(here).forEach(s=>skytrain(b,s,94))
    if(b.variant===2 && d>750 && d<1050) {
      // The service line parallels the platform on a row of tapered pylons.
      const a=b.shore(1,d-block/2,24)
      const c=b.shore(1,d+block/2,24)
      const at=(x:number,y:number,t:number)=>add(mix(a,c,t),x,y,0)
      b.cone(a,4.2,34,2,ink)
      if(d+block>=1050)b.cone(c,4.2,34,2,ink)
      b.quad(at(-6,35,0),at(6,35,0),at(6,35,1),at(-6,35,1),0x423e62)
      for(const x of [-5,5]){
        b.quad(at(x,35,0),at(x,33,0),at(x,33,1),at(x,35,1),0x593553)
        b.glow.pole(at(x,35,0),at(x,35,1),.36,0xff9135)
      }
      if(d>810 && d<960)for(const t of [.02,.52]){
        const v=t+.46
        b.quad(at(-4,42,t),at(4,42,t),at(4,42,v),at(-4,42,v),0xb7bac4)
        for(const x of [-4,4]){
          b.quad(at(x,35,t),at(x,42,t),at(x,42,v),at(x,35,v),0x87333c)
          for(let n=0;n<8;n++){
            const l=t+.012+n*.055,w=x*1.04
            b.glow.quad(at(w,37,l),at(w,40,l),at(w,40,l+.04),at(w,37,l+.04),n%3?0xffdd97:0x6799bc)
          }
        }
        for(const end of [t,v]) b.quad(at(-4,35,end),at(4,35,end),at(4,42,end),at(-4,42,end),ink)
      }
    }
    if (i%5===4) {
      b.section()
      glass.flush(b.group)
    }
  }
  glass.flush(b.group)
  cityFinale(b)
}
