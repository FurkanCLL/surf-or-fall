import {
  BackSide, Color, DataTexture, DirectionalLight, Group, HemisphereLight, LinearFilter,
  Mesh, PlaneGeometry, RedFormat, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import type { Course } from '../game/types'
import type { Palette } from './palette'

// A tiny, tileable noise texture supplies both the cloud field and the ocean ripples.
function makeNoise() {
  let state = 42323
  const pixels = new Uint8Array(256 * 256)
  for (let i = 0; i < pixels.length; i++) {
    state = Math.imul(1664525, state) + 1013904223 | 0
    pixels[i] = state >>> 24
  }
  const noise = new DataTexture(pixels, 256, 256, RedFormat)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  return noise
}

const noiseSource = `
  uniform sampler2D grain;
  uniform vec3 sun, haze;
  uniform float t;
  float noise(vec2 p) {
    vec2 f = fract(p);
    return texture2D(grain, (floor(p) + f*f*(3.-2.*f) + .5)/256.).r;
  }
  float fbm(vec2 p) {
    mat2 twist = mat2(1.61,1.27,-1.27,1.61);
    float v = noise(p)*.5;
    p = twist*p; v += noise(p)*.25;
    p = twist*p; v += noise(p)*.125;
    p = twist*p; v += noise(p)*.0625;
    p = twist*p; v += noise(p)*.03125;
    return v;
  }
`

// Sample by viewing direction so the horizon doesn't move with the rider.
// Draw after opaque objects to avoid shading the pixels behind the ramp.
const skyShader = `
  varying vec3 direction;
  uniform vec3 zenith, horizon, glow;
  uniform float seed, peak, night, polar, forest, metro, planet, storm, neonMoon;
  ${noiseSource}
  void main() {
    vec3 d = normalize(direction);
    float y = d.y;
    float angle = atan(d.x, -d.z);
    float dist = distance(sun,d);
    float warm = exp(-dist*2.7);
    vec3 top = mix(zenith, vec3(.12,.55,.88), .44*(1.-night));
    vec3 sky = mix(horizon, top, smoothstep(-.04,.255,y));
    sky = mix(sky, zenith*.44, smoothstep(.08,.72,y));
    sky += glow*warm*.24;

    // The high wisps and low cloud banks move at different speeds.
    vec2 p = vec2(angle*3.2+seed+t*.004, y*7.8);
    float wisps = fbm(p*vec2(1.,3.));
    sky += (1.-night)*.16*smoothstep(.54,.81,wisps);
    if (night > .5) {
      vec2 uv = vec2(angle, y)*250.;
      float stars = step(.993,noise(floor(uv)))*(1.-smoothstep(.03,.24,length(fract(uv)-.5)));
      sky += stars*smoothstep(.035,.31,y);
      if (polar > .5) {
        float curve = .21+sin(angle*4.)*.06+.19*noise(vec2(angle*3.+t*.04,3.2));
        float a = y-curve;
        float folds = .34+.66*fbm(vec2(angle*80.+t*.4,t*.08));
        sky += folds*mix(vec3(.02,1.,.52),vec3(.39,.09,.83),smoothstep(.02,.23,a))
          *smoothstep(-.07,0.,a)*exp(-max(0.,a)*9.);
      }
    }

    sky += glow*(.011/(.042+dist)+.24*exp(-dist*14.));
    float size = polar>.5 ? .028 : .047+forest*.03+metro*.068+neonMoon*.016;
    vec3 aura = mix(vec3(1.,.58,.24),glow,max(forest,metro));
    sky += aura*exp(-abs(dist-size)*36.)*.36;
    float disc = 1.-smoothstep(size-.001,size+.001,dist);
    vec3 orb = mix(vec3(1.,.995,.87),vec3(.69,.94,1.),forest);
    // The lower half of the city sun breaks into increasingly wide bands.
    if (metro>.5) {
      float h=(y-sun.y)/size;
      float stripe=abs(fract(h*6.)-.5);
      disc*=1.-smoothstep(.48,.51,stripe+clamp(.05-h*.22,0.,.31));
      orb=mix(vec3(1.,.08,.24),vec3(1.,.94,.39),smoothstep(-.86,.68,h));
    }
    if(neonMoon>.5) {
      orb=vec3(.99,.88,.79);
      float shadow=length(d.xy-sun.xy-vec2(.029,.013));
      disc*=smoothstep(.053,.056,shadow);
    }
    sky=mix(sky,orb,disc);
    // A tilted ring crosses in front of the gas giant on its near side.
    if(planet>.5) {
      vec2 q=mat2(.945,-.327,.327,.945)*(d.xy-sun.xy)*8.;
      float r=length(q);
      float rings=length(q*vec2(1.,4.7));
      float bands=.52+.19*sin(q.y*32.+.14*sin(q.x*7.))+.18*noise(q*vec2(3.,41.));
      vec3 body=mix(vec3(.29,.11,.62),vec3(1.,.61,.42),bands);
      body*=.16+.94*max(0.,dot(vec3(q,sqrt(max(0.,1.-r*r))),vec3(-.6,.68,.39)));
      sky=mix(sky,body,1.-smoothstep(.98,1.,r));
      float band=smoothstep(1.23,1.26,rings)*(1.-smoothstep(1.94,1.96,rings));
      if(q.y<0. || r>1.) sky=mix(sky,vec3(1.,.69,.55),band*(.58+.21*cos(rings*87.))*
        smoothstep(.012,.026,abs(rings-1.67)));
    }

    // Vary the height of the billows and thin them near the disc of the sun.
    float field = fbm(p+vec2(0.,.20*wisps));
    float cloud = field-.51-.12*smoothstep(.045,.35,y)-.34*exp(-dist*6.);
    float cover = smoothstep(-.012,.03,cloud)*smoothstep(-.06,.08,y);
    vec3 shade = mix(vec3(.44,.57,.81),horizon,.29);
    vec3 lit = mix(vec3(1.),glow,.68*warm);
    vec3 cloudColor = mix(lit,shade,smoothstep(.01,.20,cloud));
    cloudColor += vec3(.35,.15,.06)*warm;
    sky = mix(sky, mix(cloudColor,zenith*.6,night*.78), cover*(1.-polar*.8)*(1.-metro*.85));

    if(storm>.5) {
      float bank=smoothstep(.33,.69,field-.36*warm+.08);
      sky=mix(sky,mix(vec3(.026,.053,.092),vec3(.39,.46,.54),wisps),bank*.92);
      sky=mix(sky,sky*vec3(.43,.64,.78),smoothstep(.05,.4,y));
    }

    // Two bands of jagged distant peaks meet the shore fog.
    for (int i=0; i<2; ++i) {
      float layer = float(i);
      float ridge = fbm(vec2(angle*9.+seed,layer*4.8+.41));
      float m = peak*(.14+ridge*.82 + .28*noise(vec2(angle*3.,layer))) - .11 - layer*.043;
      m *= 1.-.7*exp(-dist*3.4);
      vec3 rock = mix(zenith*.42,haze,.70-layer*.25);
      rock=mix(rock,horizon,.18*warm+.08);
      // Slant gullies away from the ridge. A screen-space derivative of
      // the silhouette used to extrude thin vertical stripes to the sea.
      float slope=max(m-y,0.);
      float fold=noise(vec2((angle+slope*.62)*38.+seed,slope*9.+layer*17.));
      rock*=.88+.20*fold;
      if(peak>.36){
        float snowline=.009+.061*noise(vec2(angle*26.+slope*16.,seed));
        vec3 cap=mix(haze,vec3(.86,.95,1.),.74-.53*night);
        rock=mix(rock,cap,(1.-smoothstep(snowline*.6,snowline,slope))*(.19+.38*fold));
      }
      rock=mix(rock,haze,smoothstep(.03,.24,slope)*.63);
      rock += glow*.15*warm;
      float mask = 1.-smoothstep(m-.001,m+.001,y);
      sky = mix(sky,rock,mask*smoothstep(-.075,.03,y));
    }
    sky = mix(sky,haze,1.-smoothstep(-.02,.08,y));
    gl_FragColor = vec4(sky,1.);
    #include <colorspace_fragment>
  }
`

const oceanShader = `
  varying vec4 projected;
  varying vec3 world;
  uniform vec3 deep, shoal, glow;
  uniform sampler2D tDiffuse;
  uniform float dry, night, mirrors, clouds, lava, snow, rough;
  ${noiseSource}
  void main() {
    vec3 ray = world-cameraPosition;
    float distanceToSea = length(ray);
    vec3 view = ray/distanceToSea;
    vec2 p = world.xz;
    float reef = fbm(p*.024+vec2(5.,3.));
    float a = noise(p*vec2(.34,1.21)+t*vec2(.18,.48));
    float b = noise(p*vec2(.61,1.93)-t*vec2(.2,.3));
    float c = noise(p*vec2(1.5,4.1)+t*.7);
    vec2 waves = vec2(a+b+c-1.5,b-a+.4*c-.2)*(1.+rough*.95);
    float shallow = clamp(reef*1.52-.07 + .095*waves.y,0.,1.);
    vec3 sea = mix(deep,shoal,shallow*shallow);
    float fresnel = pow(1.-abs(view.y),3.);
    vec2 uv = projected.xy/max(projected.w,.01);
    vec3 reflection = haze;
    if (mirrors > .5) {
      reflection = texture2D(tDiffuse, clamp(uv+waves*vec2(.008,.04),.001,.999)).rgb;
    }
    sea = mix(sea,reflection,clamp(.19+fresnel*.87+night*.14,0.,.92));
    vec3 normal = normalize(vec3(waves.x*.22,1.,waves.y*.24));
    float glint = max(0.,dot(reflect(view,normal),sun));
    sea += glow*(pow(glint,25.)*.15+pow(glint,520.)*2.7);
    sea += vec3(.45,.65,.7)*smoothstep(.86,1.,(a+b+c)/3.)*(1.-night*.8);
    sea+=rough*vec3(.6,.81,.94)*smoothstep(.78,.96,a*.7+b*.3);
    if(lava>.5) {
      float crust=fbm(p*.078+vec2(.036*t,reef*.92));
      float seam=abs(crust-.49);
      sea=mix(deep,shoal,smoothstep(.28,.65,crust))*.39;
      sea+=vec3(1.,.09,.003)*exp(-seam*19.)+vec3(1.,.52,.07)*exp(-seam*110.);
    }
    if(snow>.5) {
      float drift=sin(p.x*.2+reef*21.)*.04;
      sea=mix(deep,shoal,.21+.62*reef+drift);
    }
    if (dry>.5) {
      float dune = sin(p.y*.51+reef*14.+sin(p.x*.2));
      float ripple=sin(p.y*6.+p.x*1.3+reef*31.);
      sea=mix(deep,shoal,reef+.17*dune+.05*ripple*(1.-smoothstep(24.,85.,distanceToSea)));
    }
    // In Sky Castle this plane is the top of a drifting cloud layer.
    if (clouds>.5) {
      vec2 drift = p*.018+vec2(.009,-.007)*t;
      float cloud = fbm(drift+reef*.28);
      float crest = fbm(drift*1.6+view.xz*.19);
      float rim = smoothstep(.5,.75,crest+.16*reef);
      sea = mix(deep,shoal,smoothstep(.15,.72,cloud+.21*rim));
      sea += glow*.13*rim;
    }
    sea = mix(sea,haze,smoothstep(230.,570.,distanceToSea));
    gl_FragColor = vec4(sea,1.);
    #include <colorspace_fragment>
  }
`

export function makeAtmosphere(course: Course, style: Palette) {
  const group = new Group()
  const grain = makeNoise()
  const sun = new Vector3(style.azimuth, style.elevation, -1).normalize()
  const sky = new Mesh(new SphereGeometry(1200, 40, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: {
      grain: { value: grain }, sun: { value: sun }, t: { value: 0 },
      zenith: { value: new Color(style.zenith) }, horizon: { value: new Color(style.horizon) },
      haze: { value: new Color(style.haze) }, glow: { value: new Color(style.light) },
      peak: { value: course.theme === 'alpine' ? .42 : ['city','venice'].includes(course.theme) ? .12 : .236 },
      night: { value: +style.dark }, polar: { value: +(course.theme === 'aurora') },
      planet: { value: +(course.id==='eventide') }, storm: { value: +(course.id==='typhoon') },
      forest: { value: +(course.theme === 'grove') }, metro: { value: +(course.id==='skyline') }, neonMoon:{value:+(course.id==='night-shift')},
      seed: { value: course.seed % 177 },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }
    `,
    fragmentShader: skyShader,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 50
  const water = new Reflector(new PlaneGeometry(6200, course.length+3600), {
    textureWidth: 512, textureHeight: 320, multisample: 0, clipBias: .002,
    shader: {
      name: 'Tidal water',
      uniforms: {
        color: { value: null }, textureMatrix: { value: null }, tDiffuse: { value: null },
        grain: { value: null }, sun: { value: sun }, t: { value: 0 }, mirrors: { value: 1 },
        deep: { value: new Color(style.deep) }, shoal: { value: new Color(style.shoal) },
        glow: { value: new Color(style.light) }, haze: { value: new Color(style.haze) },
        dry: { value: +(course.id==='dry-river') }, lava:{value:+(course.id==='viper-canyon')},
        snow:{value:+(course.id==='avalanche')}, rough:{value:+(course.id==='typhoon')}, night: { value: +style.dark },
        clouds: { value: +(course.theme === 'cloud') },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 world;
        void main() {
          projected=textureMatrix*vec4(position,1.);
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }
      `,
      fragmentShader: oceanShader,
    },
  })
  water.rotation.x = -Math.PI/2
  water.position.z = -course.length / 2
  const waterMaterial = water.material as ShaderMaterial
  waterMaterial.uniforms.grain.value = grain
  const reflect = water.onBeforeRender
  // The key light is steeper than the visible sun to keep the sloping run readable.
  const key = new DirectionalLight(style.dark ? 0xb1c3ff : style.light, style.dark ? 1.45 : 2.48)
  const fill = new HemisphereLight(style.dark ? 0xc3ceff : 0xe7f4ff, style.dark ? 0x74538b : 0xffc7aa, style.dark ? 1.3 : 1.55)
  group.add(key,key.target,fill,sky,water)
  // The scenery is static. Bake the nearby shadow once, then only move it
  // after the rider has travelled a long way beyond its previous centre.
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-205,right:205,top:205,bottom:-205,near:1,far:720})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = .19
  key.shadow.bias = -.00027
  key.shadow.intensity = .82
  key.shadow.autoUpdate = false
  let shadowStation = -Infinity
  return {
    group, grain,
    update(time: number, quality: boolean, station: number) {
      key.castShadow = quality && !style.dark
      if (Math.abs(station-shadowStation)>100) {
        const centre = course.frame(station+80)
        key.target.position.set(centre.x,centre.y,centre.z)
        if (course.theme==='venice') key.position.set(-164,228,124)
        else key.position.set(-197,248,-126)
        key.position.add(key.target.position)
        key.shadow.needsUpdate = true
        shadowStation = station
      }
      const mirrors = quality && !['dry-river','viper-canyon','avalanche','cloudspire'].includes(course.id)
      water.onBeforeRender = mirrors ? reflect : skipReflection
      waterMaterial.uniforms.mirrors.value = +mirrors
      waterMaterial.uniforms.t.value = sky.material.uniforms.t.value = time
    },
    dispose() {
      key.shadow.dispose()
      grain.dispose()
      water.getRenderTarget().dispose()
    },
  }
}

function skipReflection() { /* Lower quality draws the surface without a second scene pass. */ }
