import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Points, ShaderMaterial, Mesh, DoubleSide,
} from 'three'
import type { Course } from '../game/types'
import type { MotionHandle, ParticleConfig } from './types'

// Snow, petals, and wind use one moving volume per course. Wrap positions
// around the camera in world space so they keep their parallax on turns.
export function makeMotion(course: Course, particlesConfig?: ParticleConfig): MotionHandle {
  if (particlesConfig?.custom) return particlesConfig.custom(course)
  const kind = particlesConfig?.kind ?? 'wind'
  const snow = kind === 'snow'
  const bloom = kind === 'petals'
  const sparks = kind === 'embers' ? 2 : kind === 'fireflies' ? 1 : 0
  const seeds = kind === 'seeds'
  const scraps = kind === 'scraps'
  const defaultTint = bloom ? 0xffb5cc : seeds ? 0xfff5c4 : 0xffffff
  const tint = new Color(particlesConfig?.tint ?? defaultTint)
  const fixedCount = particlesConfig?.count
  const group = new Group()
  const geo = new BufferGeometry()
  const cells: number[] = []
  let seed = course.seed
  for (let i = 0; i < 2700; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    cells.push(seed / 4294967296)
  }
  geo.setAttribute('position', new Float32BufferAttribute(cells, 3))
  const material = new ShaderMaterial({
    uniforms: {
      time: { value: 0 }, wind: { value: 0 }, resolution: { value: 1 },
      tint: { value: tint },
      petals: { value: +bloom }, sparks: { value: sparks },
      seeds: { value: +seeds }, scraps: { value: +scraps },
    },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time, resolution, petals, wind, sparks, seeds, scraps;
      varying float opacity, angle, trail, kind;
      void main() {
        vec3 p=position*vec3(78.,38.,78.);
        angle=time*3.+position.y*26.;
        kind=fract(position.z*17.31);
        p+=vec3(cos(angle*.5)*1.1+time*2.,-time*(1.6+position.x*1.2),sin(angle));
        if (sparks>.5) p=position*vec3(78.,38.,78.)+vec3(sin(angle*.32),cos(angle*.53),sin(angle*.4));
        if(sparks>1.5)p.y+=time*(2.+position.x*2.7);
        if (seeds>.5) p=position*vec3(78.,38.,78.)+vec3(time*(2.4+position.x*1.4)+sin(angle*.35)*1.8,time*(.55+position.z*.75)+cos(angle*.42)*.9,cos(angle*.3)*1.5);
        if (scraps>.5) p=position*vec3(78.,38.,78.)+vec3(sin(angle*.55)*2.1+time*1.3,-time*(.9+position.x*.9),cos(angle*.45)*1.7);
        vec3 delta=mod(p-cameraPosition,vec3(78.,38.,78.))-vec3(39.,19.,39.);
        vec4 v=viewMatrix*vec4(delta+cameraPosition,1.);
        gl_Position=projectionMatrix*v;
        if (petals < .5 && seeds < .5 && scraps < .5) angle=atan(v.x,v.y+.00001);
        float z=-v.z;
        float dist=length(delta);
        trail=wind;
        float size=(.036+.035*position.x+.042*petals+.032*seeds+.028*scraps)*resolution;
        gl_PointSize=clamp(size*(1.+wind*2.)/max(z,.5),1.,42.);
        opacity=(1.-smoothstep(20.,36.,dist))*smoothstep(.85,3.,z)*.74;
        if(sparks>.5) {
          gl_PointSize=clamp(size*4./max(z,.5),1.,48.);
          opacity*=.93+.37*sin(time*1.6+position.z*102.);
        }
        if(seeds>.5) {
          // Keep floating dandelion seeds gentle and airy, never crowding the rider's view.
          gl_PointSize=clamp(size*1.15/max(z,.5),1.5,17.);
          opacity*=.42+.18*sin(time*1.8+position.z*73.);
        }
        if(scraps>.5) {
          gl_PointSize=clamp(size*1.15/max(z,.5),1.5,15.);
          opacity*=.46;
        }
        if(cameraPosition.y<0.) opacity=0.;
      }`,
    fragmentShader: `
      varying float opacity, angle, trail, kind;
      uniform float petals, sparks, seeds, scraps;
      uniform vec3 tint;
      void main() {
        vec2 v=gl_PointCoord*2.-1.;
        if(sparks>.5) {
          float dist=length(v);
          float halo=.45*exp(-dist*3.5)+1.-smoothstep(.08,.27,dist);
          vec3 amber=sparks>1.5?vec3(1.,.26,.02):mix(vec3(1.,.94,.43),vec3(.39,1.,.83),step(0.,sin(angle)));
          gl_FragColor=vec4(amber,halo*opacity);
          return;
        }
        if(seeds>.5) {
          // Sunlit dandelion seed plume with soft silk rays and golden kernel.
          vec2 q=mat2(cos(angle*.3),-sin(angle*.3),sin(angle*.3),cos(angle*.3))*v;
          float r=length(q);
          float a=atan(q.y,q.x);
          float fluff=(.55+.45*cos(a*7.))*(1.-smoothstep(.15,.95,r));
          float core=1.-smoothstep(.06,.24,length(q-vec2(0.,.22)));
          float glow=exp(-r*3.2)*.48+fluff*.58+core*.85;
          vec3 col=mix(vec3(1.,.95,.72),vec3(1.,.99,.92),core);
          gl_FragColor=vec4(col,clamp(glow,0.,1.)*opacity);
          #include <colorspace_fragment>
          return;
        }
        if(scraps>.5) {
          // Tumbling folded origami paper slips with a crisp centre crease.
          vec2 q=mat2(cos(angle*.6),-sin(angle*.6),sin(angle*.6),cos(angle*.6))*v;
          q.x*=.65+1.15*abs(cos(angle*1.3));
          float diamond=abs(q.x)+abs(q.y);
          float cover=1.-smoothstep(.74,.86,diamond);
          vec3 paperCol=kind<.34?vec3(.99,.96,.88):kind<.62?vec3(.93,.34,.24):kind<.82?vec3(.99,.78,.28):vec3(.28,.69,.82);
          paperCol*=mix(.84,1.08,step(0.,q.x));
          gl_FragColor=vec4(paperCol,opacity*cover*.92);
          #include <colorspace_fragment>
          return;
        }
        float a=angle;
        v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
        v.x*=1.+petals*abs(cos(angle*2.))+trail*1.8;
        float cover=1.-smoothstep(.55,1.,length(v));
        gl_FragColor=vec4(tint,opacity*cover);
        #include <colorspace_fragment>
      }`,
  })
  const particles = new Points(geo, material)
  particles.renderOrder = 80
  particles.frustumCulled = false
  group.add(particles)
  // Tapered slips of air in the periphery. Only the thin ribbons are
  // rasterised. A full-screen blur would obscure the takeoff stripes.
  const strips = new BufferGeometry()
  const verts: number[] = []
  for (let i = 0; i < 52; i++) {
    for (const [x, y] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) verts.push(x, y, i)
  }
  strips.setAttribute('position', new Float32BufferAttribute(verts, 3))
  const gusts = new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, depthTest: false,
    uniforms: { time: { value: 0 }, wind: { value: 0 } },
    vertexShader: `
      uniform float time, wind;
      varying float strength;
      void main() {
        float id=position.z;
        float seed=fract(id*.75487766);
        float age=fract(.37*id+time*(1.15+1.6*seed));
        float a=id*2.39996;
        vec2 ray=vec2(cos(a),sin(a));
        ray/=max(abs(ray.x),abs(ray.y));
        float r=.56+seed*.24+age*.60;
        r+=position.x*(.045+wind*.22);
        vec2 off=vec2(-ray.y,ray.x)*position.y*.0022*(1.-position.x*.94);
        gl_Position=vec4(ray*r+off,0.,1.);
        strength=wind*wind*.52*sin(3.14159*age)*(1.-position.x);
        if(cameraPosition.y<0.) strength=0.;
      }`,
    fragmentShader: `
      varying float strength;
      void main() { gl_FragColor=vec4(.88,.97,1.,strength); }`,
  })
  const streaks = new Mesh(strips, gusts)
  streaks.renderOrder = 90
  streaks.frustumCulled = false
  group.add(streaks)
  return {
    group,
    update(time: number, height: number, speed: number, kick: number) {
      group.visible = time > 0
      const wind = Math.min(1, Math.max(0, (speed - 27) / 30) + kick * .64)
      gusts.uniforms.time.value = time
      gusts.uniforms.wind.value = wind
      streaks.visible = wind > .08
      material.uniforms.time.value = time
      material.uniforms.resolution.value = height
      material.uniforms.wind.value = wind
      const defaultCount = snow ? 900 : bloom || sparks > 0 ? 620 : seeds || scraps ? 165 : 65 + Math.round(wind * 190)
      geo.setDrawRange(0, fixedCount ?? defaultCount)
    },
    dispose() {
      geo.dispose()
      material.dispose()
      strips.dispose()
      gusts.dispose()
    },
  }
}
