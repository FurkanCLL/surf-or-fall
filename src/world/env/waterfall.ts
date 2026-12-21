import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
  UniformsLib, UniformsUtils,
} from 'three'
import { add, type Landscape, type P } from './kit'

// Place the lip on a projecting stone shelf. A single continuous sheet
// follows a ballistic arc from the stream bed down into the lake.
export function waterfall(b:Landscape, lip:P, heading:number, width:number) {
  const height=lip[1], dx=Math.sin(heading), dz=Math.cos(heading)
  const at=(x:number,y:number,d:number):P=>add(lip,x*dz+d*dx,y,d*dz-x*dx)
  const radius=width*.5
  const reach=2.3*Math.sqrt(height)
  for(const sign of [-1,1]) {
    for(let n=0;n<6;n++) {
      const foot=at(sign*(radius+3+n*2.35),-height-1,-5-n*1.76)
      const h=height*(1.08+.07*Math.sin(n*5+sign)-.065*n)
      b.cone(foot,9,h,5.3,n%2?0x536e76:0x445964,7)
      b.rock(add(foot,0,h-.3,0),5.5,1.87,5.7,0xf4fffc)
    }
  }
  for(let i=-5;i<=5;i++) {
    const foot=at(i*width*.1,-height-1,-6)
    b.cone(foot,5.6,height+.72,4.7,0x324654,6)
    b.rock(at(i*width*.1,-1.84,-2),4,1.66,3.55,0x537888)
  }

  const xyz:number[]=[],uv:number[]=[],color:number[]=[]
  const vertex=(i:number,j:number)=>{
    const u=i/24,t=j/32
    const x=(u-.5)*width*(1+.135*t)+.36*Math.sin(u*19)*t
    // Time is proportional to the square root of the drop. Keep it as
    // the vertical texture coordinate so individual streaks accelerate.
    const d=t<0?t*110:t*reach+.47*Math.sin(u*31)*t
    xyz.push(...at(x,t<0?.03:-t*t*(height+1.6),d))
    uv.push(u,t)
    color.push(1,1,1)
  }
  for(let i=0;i<24;i++)for(let j=-4;j<32;j++) {
    vertex(i,j);vertex(i+1,j);vertex(i,j+1)
    vertex(i,j+1);vertex(i+1,j);vertex(i+1,j+1)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new Float32BufferAttribute(color,3))
  const material=new ShaderMaterial({
    side:DoubleSide,fog:true,
    uniforms:{...UniformsUtils.clone(UniformsLib.fog),clock:{value:0}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec2 stream;
      void main(){
        stream=uv;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec2 stream;
      uniform float clock;
      float hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=smoothstep(0.,1.,fract(p));
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float t=stream.y;
        vec2 p=vec2(stream.x,t-clock);
        float current=noise(p*vec2(12.,6.));
        float jet=noise(p*vec2(41.,10.)+current*.58);
        float foam=smoothstep(.51,.91,current*.55+jet*.64+.11*t);
        foam+=.32*exp(-abs(t)*28.)+.52*smoothstep(.78,1.,t);
        vec3 water=mix(vec3(.026,.37,.48),vec3(.16,.71,.83),current);
        gl_FragColor=vec4(mix(water,vec3(.93,1.,1.),min(foam,1.)),1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const sheet=new Mesh(geo,material)
  sheet.name='Falling water'
  sheet.userData.flow=(time:number)=>{material.uniforms.clock.value=time*Math.sqrt(9.81/(2*height))}
  b.group.add(sheet)
  // Broken foam and low ripples around the impact point hide the water seam.
  for(let n=0;n<82;n++){
    const x=radius*b.rand(-1.06,1.06), d=reach+b.rand(-2.6,4.2)
    const r=b.rand(.48,2.4)
    b.glow.rock(at(x,-height+.18,d),r,r*b.rand(.36,1.2),r*1.24,b.pick([0xa8efff,0xf0ffff,0xc3f9ff]))
  }
  for(let i=0;i<7;i++)for(let n=0;n<19;n++){
    const arc=(j:number)=>at((radius+4+i*1.38)*Math.cos(j*.165),.18-height,
      reach+(i*1.36+3)*Math.sin(j*.165))
    if(b.rand()>.19)b.glow.pole(arc(n),arc(n+1),.072,0xc0faff)
  }
}
