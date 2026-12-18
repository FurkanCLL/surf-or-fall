import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Points, ShaderMaterial,
} from 'three'
import type { Course } from '../game/types'

// Snow, petals, and wind use one moving volume per course. Wrap positions
// around the camera in world space so they keep their parallax on turns.
export function makeMotion(course: Course) {
  const snow = course.theme === 'alpine' || course.theme === 'aurora'
  const bloom = course.theme === 'sakura'
  const group = new Group()
  const geo = new BufferGeometry()
  const cells: number[] = []
  let seed = course.seed
  for (let i=0; i<2700; i++) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    cells.push(seed/4294967296)
  }
  geo.setAttribute('position',new Float32BufferAttribute(cells,3))
  const material = new ShaderMaterial({
    uniforms: {
      time: { value:0 }, wind: { value:0 }, resolution: { value:1 },
      tint: { value:new Color(bloom ? 0xffb5cc : 0xffffff) },
      petals:{ value:+bloom },
    },
    transparent:true, depthWrite:false,
    vertexShader:`
      uniform float time, resolution, petals, wind;
      varying float opacity, angle, trail;
      void main() {
        vec3 p=position*vec3(78.,38.,78.);
        angle=time*3.+position.y*26.;
        p+=vec3(cos(angle*.5)*1.1+time*2.,-time*(1.6+position.x*1.2),sin(angle));
        vec3 delta=mod(p-cameraPosition,vec3(78.,38.,78.))-vec3(39.,19.,39.);
        vec4 v=viewMatrix*vec4(delta+cameraPosition,1.);
        gl_Position=projectionMatrix*v;
        if (petals < .5) angle=atan(v.x,v.y+.00001);
        float z=-v.z;
        float dist=length(delta);
        trail=wind;
        float size=(.036+.035*position.x+.042*petals)*resolution;
        gl_PointSize=clamp(size*(1.+wind*2.)/max(z,.5),1.,42.);
        opacity=(1.-smoothstep(20.,36.,dist))*smoothstep(.85,3.,z)*.74;
        if(cameraPosition.y<0.) opacity=0.;
      }`,
    fragmentShader:`
      varying float opacity, angle, trail;
      uniform float petals;
      uniform vec3 tint;
      void main() {
        vec2 v=gl_PointCoord*2.-1.;
        float a=angle;
        v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
        v.x*=1.+petals*abs(cos(angle*2.))+trail*1.8;
        float cover=1.-smoothstep(.55,1.,length(v));
        gl_FragColor=vec4(tint,opacity*cover);
        #include <colorspace_fragment>
      }`,
  })
  const particles = new Points(geo,material)
  particles.frustumCulled = false
  group.add(particles)
  return {
    group,
    update(time: number, height: number, speed: number, kick: number) {
      group.visible = time>0
      const wind = Math.min(1,Math.max((speed-35)/18,kick))
      material.uniforms.time.value = time
      material.uniforms.resolution.value = height
      material.uniforms.wind.value = wind
      geo.setDrawRange(0,snow ? 900 : bloom ? 620 : 65+Math.round(wind*190))
    },
    dispose() {
      geo.dispose()
      material.dispose()
    },
  }
}
