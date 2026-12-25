import {
  BackSide, Color, DataTexture, DirectionalLight, Group, HalfFloatType, HemisphereLight,
  LinearFilter, Matrix4, Mesh, Object3D, PerspectiveCamera, Plane, PlaneGeometry, RedFormat,
  RepeatWrapping, RGBAFormat, RGBFormat, ShaderMaterial, SphereGeometry, UnsignedInt101111Type,
  Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer,
} from 'three'
import type { Course } from '../game/types'
import type { MapWorld } from './types'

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
  uniform float seed, peak;
  ${noiseSource}
  void main() {
    vec3 d = normalize(direction);
    float y = d.y;
    if (y <= -.02) {
      gl_FragColor = vec4(haze, 1.);
      #include <colorspace_fragment>
      return;
    }
    float angle = atan(d.x, -d.z);
    float dist = distance(sun, d);
    float warm = exp(-dist * 2.7);
    #ifdef NIGHT
      vec3 top = zenith;
    #else
      vec3 top = mix(zenith, vec3(.12, .55, .88), .44);
    #endif
    vec3 sky = mix(horizon, top, smoothstep(-.04, .255, y));
    sky = mix(sky, zenith * .44, smoothstep(.08, .72, y));
    sky += glow * warm * .24;

    // The high wisps and low cloud banks move at different speeds.
    vec2 p = vec2(angle * 3.2 + seed + t * .004, y * 7.8);
    float wisps = y >= -.06 ? fbm(p * vec2(1., 3.)) : 0.;
    #ifndef NIGHT
      sky += .16 * smoothstep(.54, .81, wisps);
    #else
      vec2 uv = vec2(angle, y) * 250.;
      float stars = step(.993, noise(floor(uv))) * (1. - smoothstep(.03, .24, length(fract(uv) - .5)));
      sky += stars * smoothstep(.035, .31, y);
      #ifdef POLAR
        float curve = .21 + sin(angle * 4.) * .06 + .19 * noise(vec2(angle * 3. + t * .04, 3.2));
        float a = y - curve;
        if (a > -.07) {
          float folds = .34 + .66 * fbm(vec2(angle * 80. + t * .4, t * .08));
          sky += folds * mix(vec3(.02, 1., .52), vec3(.39, .09, .83), smoothstep(.02, .23, a))
            * smoothstep(-.07, 0., a) * exp(-max(0., a) * 9.);
        }
      #endif
    #endif

    sky += glow * (.011 / (.042 + dist) + .24 * exp(-dist * 14.));
    #ifdef POLAR
      float size = .028;
    #else
      float size = .047
      #ifdef FOREST
        + .03
      #endif
      #ifdef METRO
        + .068
      #endif
      #ifdef NEON_MOON
        + .016
      #endif
      ;
    #endif
    #if defined(FOREST) || defined(METRO)
      vec3 aura = glow;
    #else
      vec3 aura = vec3(1., .58, .24);
    #endif
    sky += aura * exp(-abs(dist - size) * 36.) * .36;
    float disc = 1. - smoothstep(size - .001, size + .001, dist);
    #ifdef FOREST
      vec3 orb = vec3(.69, .94, 1.);
    #else
      vec3 orb = vec3(1., .995, .87);
    #endif
    // The lower half of the city sun breaks into increasingly wide bands.
    #ifdef METRO
      float h = (y - sun.y) / size;
      float stripe = abs(fract(h * 6.) - .5);
      disc *= 1. - smoothstep(.48, .51, stripe + clamp(.05 - h * .22, 0., .31));
      orb = mix(vec3(1., .08, .24), vec3(1., .94, .39), smoothstep(-.86, .68, h));
    #endif
    #ifdef NEON_MOON
      orb = vec3(.99, .88, .79);
      float shadow = length(d.xy - sun.xy - vec2(.029, .013));
      disc *= smoothstep(.053, .056, shadow);
    #endif
    sky = mix(sky, orb, disc);
    // A tilted ring crosses in front of the gas giant on its near side.
    #ifdef PLANET
      vec2 q = mat2(.945, -.327, .327, .945) * (d.xy - sun.xy) * 8.;
      float r = length(q);
      float rings = length(q * vec2(1., 4.7));
      float bands = .52 + .19 * sin(q.y * 32. + .14 * sin(q.x * 7.)) + .18 * noise(q * vec2(3., 41.));
      vec3 body = mix(vec3(.29, .11, .62), vec3(1., .61, .42), bands);
      body *= .16 + .94 * max(0., dot(vec3(q, sqrt(max(0., 1. - r * r))), vec3(-.6, .68, .39)));
      sky = mix(sky, body, 1. - smoothstep(.98, 1., r));
      float band = smoothstep(1.23, 1.26, rings) * (1. - smoothstep(1.94, 1.96, rings));
      if (q.y < 0. || r > 1.) sky = mix(sky, vec3(1., .69, .55), band * (.58 + .21 * cos(rings * 87.)) *
        smoothstep(.012, .026, abs(rings - 1.67)));
    #endif

    #ifdef PAPER
      // Subtle sunlit watercolor paper texture and pleated sunburst rays.
      float pulp = noise(vec2(angle * 135., y * 135.)) - .5;
      sky += pulp * .026;
      float sunAngle = atan(d.y - sun.y, d.x - sun.x);
      float rays = smoothstep(.15, .85, abs(sin(sunAngle * 9. + .35)));
      sky += glow * rays * exp(-dist * 4.2) * .13;
    #endif

    // Vary the height of the billows and thin them near the disc of the sun.
    #if !defined(PAPER) || defined(STORM)
      float field = y >= -.06 ? fbm(p + vec2(0., .20 * wisps)) : 0.;
    #endif
    #ifdef PAPER
      // Varied cut-paper storybook clouds built from per-cell asymmetric puffs (no repeated stamps).
      float cx = angle * 3.1 + seed * .27 + t * .0022;
      float cell = floor(cx);
      float h1 = fract(sin(cell * 19.19 + 1.3) * 437.5453);
      float h2 = fract(sin(cell * 47.73 + 7.1) * 281.3141);
      float h3 = fract(sin(cell * 83.11 + 3.7) * 519.1731);
      float h4 = fract(sin(cell * 127.3 + 5.9) * 313.7193);
      float fx = fract(cx) - .5 + (h1 - .5) * .26;
      float row = .18 + .17 * h2;
      float sc = .72 + .56 * h3;
      float dy = (y - row) * (6.2 / sc);
      float dx = fx * (2.15 / sc);
      float rMain = .30 + .12 * h1;
      float rLeft = .20 + .11 * h2;
      float rRight = .19 + .12 * h4;
      float puff = min(
        length(vec2(dx - (h4 - .5) * .12, dy - .09)) - rMain,
        min(
          length(vec2(dx + .25 + h1 * .10, dy - .01)) - rLeft,
          length(vec2(dx - .24 - h2 * .12, dy - .02)) - rRight
        )
      );
      if (h3 > .35) {
        puff = min(puff, length(vec2(dx + .44, dy + .05)) - (.14 + .08 * h4));
      }
      if (h4 > .48) {
        puff = min(puff, length(vec2(dx - .45, dy + .04)) - (.13 + .09 * h1));
      }
      float present = step(.20, h1);
      float shape = max(puff, -(dy + .11));
      float cut = present * (1. - smoothstep(-.018, .018, shape)) * (1. - exp(-dist * 7.));
      float shad = present * (1. - smoothstep(-.018, .018, shape - .030)) * (1. - cut) * (1. - exp(-dist * 7.));
      // Higher wide cut-paper cloud wisps at an independent frequency for atmospheric depth.
      float cx2 = angle * 4.4 - seed * .19 + t * .0014;
      float c2 = floor(cx2);
      float k1 = fract(sin(c2 * 31.7 + 2.4) * 391.2);
      float k2 = fract(sin(c2 * 67.3 + 4.8) * 217.9);
      float dx2 = (fract(cx2) - .5 + (k1 - .5) * .22) * 1.55;
      float dy2 = (y - (.35 + .09 * k2)) * 12.5;
      float wispPuff = min(
        length(vec2(dx2, dy2 - .05)) - .30,
        min(length(vec2(dx2 + .26, dy2 + .02)) - .22, length(vec2(dx2 - .24, dy2 + .01)) - .20)
      );
      float wispCut = step(.45, k1) * (1. - smoothstep(-.02, .02, max(wispPuff, -(dy2 + .09)))) * (1. - exp(-dist * 6.));
      vec3 paperCloud = mix(vec3(.985, .97, .93), vec3(.90, .88, .84), smoothstep(-.10, .38, -dy) * .45);
      sky = mix(sky, vec3(.975, .965, .94), wispCut * .52);
      sky = mix(sky, sky * .89, shad * .40);
      sky = mix(sky, paperCloud, cut * .92);
    #else
      float cloud = field - .51 - .12 * smoothstep(.045, .35, y) - .34 * exp(-dist * 6.);
      float cover = smoothstep(-.012, .03, cloud) * smoothstep(-.06, .08, y);
      vec3 shade = mix(vec3(.44, .57, .81), horizon, .29);
      vec3 lit = mix(vec3(1.), glow, .68 * warm);
      vec3 cloudColor = mix(lit, shade, smoothstep(.01, .20, cloud));
      cloudColor += vec3(.35, .15, .06) * warm;
      float cloudWeight = cover
      #ifdef POLAR
        * .2
      #endif
      #ifdef METRO
        * .15
      #endif
      ;
      #ifdef NIGHT
        sky = mix(sky, mix(cloudColor, zenith * .6, .78), cloudWeight);
      #else
        sky = mix(sky, cloudColor, cloudWeight);
      #endif
    #endif

    #ifdef STORM
      float bank = smoothstep(.33, .69, field - .36 * warm + .08);
      sky = mix(sky, mix(vec3(.026, .053, .092), vec3(.39, .46, .54), wisps), bank * .92);
      sky = mix(sky, sky * vec3(.43, .64, .78), smoothstep(.05, .4, y));
    #endif

    // Two bands of jagged distant peaks meet the shore fog.
    // Skip the mountain loop above its analytical ceiling to save fbm fetches on upper sky.
    #ifdef PAPER
      if (y > -.06 && y < .20) {
        for (int i = 0; i < 2; ++i) {
          float layer = float(i);
          // Asymmetric pleated origami horizon mountains with varied ridge angles and widths.
          float freq = layer < .5 ? 5.8 : 9.4;
          float warp = .28 * sin(angle * (2.4 + layer * 1.7) + seed * .31);
          float u = angle * freq + warp + seed * .13 + layer * 2.1;
          float cell = floor(u);
          float f = fract(u);
          float hVar = .48 + .52 * noise(vec2(cell * 1.7 + layer * 9., seed * .2));
          float apex = .32 + .36 * fract(sin(cell * 37.3 + layer * 11.7) * 412.7);
          float peakY = (.23 - layer * .065) * hVar * (1. - .35 * exp(-dist * 3.0)) - .03;
          float tri = f < apex ? (f / apex) : ((1. - f) / (1. - apex));
          float m = peakY * tri - .015;
          if (y >= m + .0015) continue;
          float crease = step(apex, f);
          vec3 litFace = mix(vec3(.96, .92, .84), haze, .22 + layer * .22);
          vec3 dimFace = mix(vec3(.49, .64, .82), haze, .26 + layer * .24);
          vec3 fold = mix(litFace, dimFace, crease);
          float snowCap = 1. - smoothstep(.018, .024, m - y);
          fold = mix(fold, vec3(1., .985, .94), snowCap * .62 * (1. - layer * .4));
          float ridgeLine = 1. - smoothstep(.003, .016, abs(f - apex));
          fold += vec3(.07, .06, .04) * ridgeLine;
          float mask = 1. - smoothstep(m - .0015, m + .0015, y);
          sky = mix(sky, fold, mask * smoothstep(-.06, .02, y));
        }
      }
    #else
      if (y > -.075 && y < max(peak * 1.26 - .09, .002)) {
        for (int i = 0; i < 2; ++i) {
          float layer = float(i);
          float ridge = fbm(vec2(angle * 9. + seed, layer * 4.8 + .41));
          float m = peak * (.14 + ridge * .82 + .28 * noise(vec2(angle * 3., layer))) - .11 - layer * .043;
          m *= 1. - .7 * exp(-dist * 3.4);
          if (y >= m + .001) continue;
          vec3 rock = mix(zenith * .42, haze, .70 - layer * .25);
          rock = mix(rock, horizon, .18 * warm + .08);
          // Slant gullies away from the ridge. A screen-space derivative of
          // the silhouette used to extrude thin vertical stripes to the sea.
          float slope = max(m - y, 0.);
          float fold = noise(vec2((angle + slope * .62) * 38. + seed, slope * 9. + layer * 17.));
          rock *= .88 + .20 * fold;
          if (peak > .36) {
            float snowline = .009 + .061 * noise(vec2(angle * 26. + slope * 16., seed));
            #ifdef NIGHT
              vec3 cap = mix(haze, vec3(.86, .95, 1.), .21);
            #else
              vec3 cap = mix(haze, vec3(.86, .95, 1.), .74);
            #endif
            rock = mix(rock, cap, (1. - smoothstep(snowline * .6, snowline, slope)) * (.19 + .38 * fold));
          }
          rock = mix(rock, haze, smoothstep(.03, .24, slope) * .63);
          rock += glow * .15 * warm;
          float mask = 1. - smoothstep(m - .001, m + .001, y);
          sky = mix(sky, rock, mask * smoothstep(-.075, .03, y));
        }
      }
    #endif
    sky = mix(sky, haze, 1. - smoothstep(-.02, .08, y));
    gl_FragColor = vec4(sky, 1.);
    #include <colorspace_fragment>
  }
`

const oceanShader = `
  varying vec4 projected;
  varying vec3 world;
  uniform vec3 deep, shoal, glow;
  uniform sampler2D tDiffuse;
  uniform float mirrors;
  ${noiseSource}
  void main() {
    vec3 ray = world - cameraPosition;
    float distanceToSea = length(ray);
    if (distanceToSea >= 570.0) {
      gl_FragColor = vec4(haze, 1.);
      #include <colorspace_fragment>
      return;
    }
    vec2 p = world.xz;
    float reef = fbm(p * .024 + vec2(5., 3.));
    vec3 sea;
    #if defined(LAVA)
      float crust = fbm(p * .078 + vec2(.036 * t, reef * .92));
      float seam = abs(crust - .49);
      sea = mix(deep, shoal, smoothstep(.28, .65, crust)) * .39;
      sea += vec3(1., .09, .003) * exp(-seam * 19.) + vec3(1., .52, .07) * exp(-seam * 110.);
    #elif defined(SNOW)
      float drift = sin(p.x * .2 + reef * 21.) * .04;
      sea = mix(deep, shoal, .21 + .62 * reef + drift);
    #elif defined(DRY)
      float dune = sin(p.y * .51 + reef * 14. + sin(p.x * .2));
      float ripple = sin(p.y * 6. + p.x * 1.3 + reef * 31.);
      sea = mix(deep, shoal, reef + .17 * dune + .05 * ripple * (1. - smoothstep(24., 85., distanceToSea)));
    #elif defined(CLOUDS)
      // In Sky Castle this plane is the top of a drifting cloud layer.
      vec3 view = ray / distanceToSea;
      vec2 drift = p * .018 + vec2(.009, -.007) * t;
      float cloud = fbm(drift + reef * .28);
      float crest = fbm(drift * 1.6 + view.xz * .19);
      float rim = smoothstep(.5, .75, crest + .16 * reef);
      sea = mix(deep, shoal, smoothstep(.15, .72, cloud + .21 * rim));
      sea += glow * .13 * rim;
    #elif defined(PAPER)
      // Folded origami paper sea with faceted triangular pleats, bay tonal shifts and crisp crease ridges.
      vec3 view = ray / distanceToSea;
      float a = noise(p * vec2(.34, 1.21) + t * vec2(.18, .48));
      float b = noise(p * vec2(.61, 1.93) - t * vec2(.2, .3));
      float c = noise(p * vec2(1.5, 4.1) + t * .7);
      #ifdef ROUGH
        vec2 waves = vec2(a + b + c - 1.5, b - a + .4 * c - .2) * 1.95;
      #else
        vec2 waves = vec2(a + b + c - 1.5, b - a + .4 * c - .2);
      #endif
      float f1 = 1. - abs(view.y);
      float fresnel = f1 * f1 * f1;
      vec3 reflection = haze;
      if (mirrors > .5) {
        vec2 uv = projected.xy / max(projected.w, .01);
        reflection = texture2D(tDiffuse, clamp(uv + waves * vec2(.008, .04), .001, .999)).rgb;
      }
      vec3 normal = normalize(vec3(waves.x * .22, 1., waves.y * .24));
      float glint = max(0., dot(reflect(view, normal), sun));
      vec2 g = p * .042;
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float diag = step(f.x, f.y);
      vec2 id = cell + vec2(diag * .37, (1. - diag) * .63);
      float phase = noise(id * .27) * 6.283 + (id.x * .34 + id.y * .22) - t * 1.05;
      float tilt = .5 + .5 * sin(phase);
      float bay = fbm(p * .0055 + vec2(1.7, 3.1));
      float shade = mix(.76, 1.06, diag * .42 + tilt * .58);
      float edgeDist = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
      float diagDist = abs(f.x - f.y) * .707;
      float crease = 1. - smoothstep(.012, .042, min(edgeDist, diagDist));
      float fiber = (noise(p * .95) - .5) * .045 * (1. - smoothstep(25., 140., distanceToSea));
      vec3 deepBay = mix(deep, vec3(.12, .45, .56), smoothstep(.42, .72, bay) * .55);
      vec3 shoalBay = mix(shoal, vec3(.82, .92, .90), smoothstep(.45, .75, bay) * .42);
      sea = mix(deepBay, shoalBay, clamp(.22 + .52 * tilt + .24 * reef, 0., 1.)) * shade;
      sea = mix(sea, reflection, clamp(.08 + fresnel * .30, 0., .38));
      sea += glow * pow(glint, 90.) * .38;
      sea += vec3(.13, .16, .18) * crease * (1. - smoothstep(50., 240., distanceToSea));
      sea += fiber;
    #else
      vec3 view = ray / distanceToSea;
      float a = noise(p * vec2(.34, 1.21) + t * vec2(.18, .48));
      float b = noise(p * vec2(.61, 1.93) - t * vec2(.2, .3));
      float c = noise(p * vec2(1.5, 4.1) + t * .7);
      #ifdef ROUGH
        vec2 waves = vec2(a + b + c - 1.5, b - a + .4 * c - .2) * 1.95;
      #else
        vec2 waves = vec2(a + b + c - 1.5, b - a + .4 * c - .2);
      #endif
      float shallow = clamp(reef * 1.52 - .07 + .095 * waves.y, 0., 1.);
      sea = mix(deep, shoal, shallow * shallow);
      float f1 = 1. - abs(view.y);
      float fresnel = f1 * f1 * f1;
      vec3 reflection = haze;
      if (mirrors > .5) {
        vec2 uv = projected.xy / max(projected.w, .01);
        reflection = texture2D(tDiffuse, clamp(uv + waves * vec2(.008, .04), .001, .999)).rgb;
      }
      #ifdef NIGHT
        sea = mix(sea, reflection, clamp(.33 + fresnel * .87, 0., .92));
      #else
        sea = mix(sea, reflection, clamp(.19 + fresnel * .87, 0., .92));
      #endif
      vec3 normal = normalize(vec3(waves.x * .22, 1., waves.y * .24));
      float glint = max(0., dot(reflect(view, normal), sun));
      sea += glow * (pow(glint, 25.) * .15 + pow(glint, 520.) * 2.7);
      #ifdef NIGHT
        sea += vec3(.45, .65, .7) * smoothstep(.86, 1., (a + b + c) / 3.) * .2;
      #else
        sea += vec3(.45, .65, .7) * smoothstep(.86, 1., (a + b + c) / 3.);
      #endif
      #ifdef ROUGH
        sea += vec3(.6, .81, .94) * smoothstep(.78, .96, a * .7 + b * .3);
      #endif
    #endif
    sea = mix(sea, haze, smoothstep(230., 570., distanceToSea));
    gl_FragColor = vec4(sea, 1.);
    #include <colorspace_fragment>
  }
`

const waterVertexShader = `
  uniform mat4 textureMatrix;
  varying vec4 projected;
  varying vec3 world;
  void main() {
    projected = textureMatrix * vec4(position, 1.);
    world = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`

function createReflectionTarget(packed: boolean) {
  return new WebGLRenderTarget(512, 320, packed ? {
    format: RGBFormat,
    type: UnsignedInt101111Type,
    internalFormat: 'R11F_G11F_B10F',
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    samples: 0,
  } : {
    format: RGBAFormat,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    samples: 0,
  })
}

export function makeAtmosphere(course: Course, world: MapWorld) {
  const style = world.palette
  const skyCfg = world.sky
  const waterCfg = world.water
  const shadowOffset = world.shadowOffset ?? [-197, 248, -126]
  const group = new Group()
  const grain = makeNoise()
  const sun = new Vector3(style.azimuth, style.elevation, -1).normalize()

  let updateSky: (time: number) => void
  let disposeSky: (() => void) | undefined
  if (skyCfg?.custom) {
    const customSky = skyCfg.custom({ course, style, grain, sun })
    group.add(customSky.group)
    updateSky = time => customSky.update?.(time)
    disposeSky = () => customSky.dispose?.()
  } else {
    const skyDefines: Record<string, number> = {}
    if (style.dark) skyDefines.NIGHT = 1
    if (skyCfg?.polar) skyDefines.POLAR = 1
    if (skyCfg?.forest) skyDefines.FOREST = 1
    if (skyCfg?.metro) skyDefines.METRO = 1
    if (skyCfg?.planet) skyDefines.PLANET = 1
    if (skyCfg?.storm) skyDefines.STORM = 1
    if (skyCfg?.neonMoon) skyDefines.NEON_MOON = 1
    if (skyCfg?.paper) skyDefines.PAPER = 1

    const sky = new Mesh(new SphereGeometry(100, 32, 16), new ShaderMaterial({
      side: BackSide, depthWrite: false,
      defines: skyDefines,
      uniforms: {
        grain: { value: grain }, sun: { value: sun }, t: { value: 0 },
        zenith: { value: new Color(style.zenith) }, horizon: { value: new Color(style.horizon) },
        haze: { value: new Color(style.haze) }, glow: { value: new Color(style.light) },
        peak: { value: skyCfg?.peak ?? .236 },
        seed: { value: course.seed % 177 },
      },
      vertexShader: `
        varying vec3 direction;
        void main() {
          direction = position;
          vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
          gl_Position = vec4(p.xy, p.w * 0.999999, p.w);
        }
      `,
      fragmentShader: skyShader,
    }))
    sky.frustumCulled = false
    sky.renderOrder = 50
    group.add(sky)
    updateSky = time => { sky.material.uniforms.t.value = time }
  }

  let updateWater: (time: number, quality: boolean) => void
  let renderReflection: (
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    active: boolean,
    hideObject?: Object3D,
  ) => void = () => {}
  let disposeWater: (() => void) | undefined
  if (waterCfg?.custom) {
    const customWater = waterCfg.custom({ course, style, grain, sun })
    group.add(customWater.group)
    const allowMirrors = waterCfg.reflections !== false
    updateWater = (time, quality) => customWater.update?.(time, quality && allowMirrors)
    disposeWater = () => customWater.dispose?.()
  } else {
    const useReflector = waterCfg?.reflections !== false
    const waterDefines: Record<string, number> = {}
    if (waterCfg?.dry) waterDefines.DRY = 1
    if (waterCfg?.lava) waterDefines.LAVA = 1
    if (waterCfg?.snow) waterDefines.SNOW = 1
    if (waterCfg?.clouds) waterDefines.CLOUDS = 1
    if (waterCfg?.paper) waterDefines.PAPER = 1
    if (waterCfg?.rough) waterDefines.ROUGH = 1
    if (style.dark) waterDefines.NIGHT = 1

    const textureMatrix = new Matrix4()
    const waterMaterial = new ShaderMaterial({
      defines: waterDefines,
      uniforms: {
        textureMatrix: { value: textureMatrix },
        tDiffuse: { value: null },
        grain: { value: grain },
        sun: { value: sun },
        t: { value: 0 },
        mirrors: { value: 0 },
        deep: { value: new Color(style.deep) },
        shoal: { value: new Color(style.shoal) },
        glow: { value: new Color(style.light) },
        haze: { value: new Color(style.haze) },
      },
      vertexShader: waterVertexShader,
      fragmentShader: oceanShader,
    })

    const plane = new PlaneGeometry(6200, course.length + 3600)
    const water = new Mesh(plane, waterMaterial)
    water.rotation.x = -Math.PI / 2
    water.position.z = -course.length / 2
    // Draw water after track and scenery so hardware Early-Z discards occluded sea pixels.
    water.renderOrder = 10
    water.updateMatrix()
    water.updateMatrixWorld(true)
    group.add(water)

    if (useReflector) {
      ;(water as Mesh & { isReflector?: boolean }).isReflector = true
      const clipBias = .002
      const reflectorPlane = new Plane()
      const normal = new Vector3()
      const reflectorWorldPosition = new Vector3()
      const cameraWorldPosition = new Vector3()
      const rotationMatrix = new Matrix4()
      const lookAtPosition = new Vector3(0, 0, -1)
      const clipPlane = new Vector4()
      const view = new Vector3()
      const target = new Vector3()
      const q = new Vector4()
      const reflectionCamera = new PerspectiveCamera()

      let reflectionTarget: WebGLRenderTarget | undefined
      let reflectionValidated = false
      let reflectionSupported = true
      let usePackedHdr: boolean | undefined

      const releaseTarget = () => {
        if (!reflectionTarget) return
        reflectionTarget.dispose()
        reflectionTarget = undefined
        reflectionValidated = false
        waterMaterial.uniforms.tDiffuse.value = null
      }

      updateWater = (time, quality) => {
        waterMaterial.uniforms.mirrors.value = quality && reflectionSupported && reflectionTarget ? 1 : 0
        waterMaterial.uniforms.t.value = time
      }

      // Render planar reflections in a pre-pass before PostPipeline binds its MSAA FBO.
      renderReflection = (renderer, scene, camera, active, hideObject) => {
        if (!active || !reflectionSupported) {
          releaseTarget()
          waterMaterial.uniforms.mirrors.value = 0
          return
        }
        camera.updateMatrixWorld()
        if (camera.position.y <= 0) {
          waterMaterial.uniforms.mirrors.value = 0
          return
        }

        reflectorWorldPosition.setFromMatrixPosition(water.matrixWorld)
        cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld)
        rotationMatrix.extractRotation(water.matrixWorld)
        normal.set(0, 0, 1).applyMatrix4(rotationMatrix)
        view.subVectors(reflectorWorldPosition, cameraWorldPosition)
        if (view.dot(normal) > 0) {
          waterMaterial.uniforms.mirrors.value = 0
          return
        }

        const currentRenderTarget = renderer.getRenderTarget()
        if (usePackedHdr === undefined) {
          const gl = renderer.getContext()
          usePackedHdr = Boolean(renderer.capabilities.isWebGL2 && gl.getExtension('EXT_color_buffer_float'))
        }
        if (!reflectionTarget) {
          reflectionTarget = createReflectionTarget(usePackedHdr)
          reflectionValidated = false
        }
        if (!reflectionValidated) {
          const gl = renderer.getContext()
          renderer.setRenderTarget(reflectionTarget)
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            if (usePackedHdr) {
              usePackedHdr = false
              reflectionTarget.dispose()
              reflectionTarget = createReflectionTarget(false)
              renderer.setRenderTarget(reflectionTarget)
            }
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
              reflectionSupported = false
              releaseTarget()
              waterMaterial.uniforms.mirrors.value = 0
              renderer.setRenderTarget(currentRenderTarget)
              return
            }
          }
          waterMaterial.uniforms.tDiffuse.value = reflectionTarget.texture
          reflectionValidated = true
        }

        view.reflect(normal).negate()
        view.add(reflectorWorldPosition)

        rotationMatrix.extractRotation(camera.matrixWorld)
        lookAtPosition.set(0, 0, -1)
        lookAtPosition.applyMatrix4(rotationMatrix)
        lookAtPosition.add(cameraWorldPosition)

        target.subVectors(reflectorWorldPosition, lookAtPosition)
        target.reflect(normal).negate()
        target.add(reflectorWorldPosition)

        reflectionCamera.position.copy(view)
        reflectionCamera.up.set(0, 1, 0)
        reflectionCamera.up.applyMatrix4(rotationMatrix)
        reflectionCamera.up.reflect(normal)
        reflectionCamera.lookAt(target)

        reflectionCamera.fov = camera.fov
        reflectionCamera.aspect = camera.aspect
        reflectionCamera.zoom = camera.zoom
        reflectionCamera.near = camera.near
        reflectionCamera.far = Math.min(camera.far, 780)
        reflectionCamera.updateMatrixWorld()
        reflectionCamera.updateProjectionMatrix()

        // Mirror horizontal view offset identically to Three's Reflector.
        reflectionCamera.projectionMatrix.elements[8] *= -1
        reflectionCamera.projectionMatrix.elements[12] *= -1

        textureMatrix.set(
          0.5, 0.0, 0.0, 0.5,
          0.0, 0.5, 0.0, 0.5,
          0.0, 0.0, 0.5, 0.5,
          0.0, 0.0, 0.0, 1.0,
        )
        textureMatrix.multiply(reflectionCamera.projectionMatrix)
        textureMatrix.multiply(reflectionCamera.matrixWorldInverse)
        textureMatrix.multiply(water.matrixWorld)

        // Oblique near-clip plane along the water surface (Lengyel).
        reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition)
        reflectorPlane.applyMatrix4(reflectionCamera.matrixWorldInverse)
        clipPlane.set(
          reflectorPlane.normal.x,
          reflectorPlane.normal.y,
          reflectorPlane.normal.z,
          reflectorPlane.constant,
        )

        const projectionMatrix = reflectionCamera.projectionMatrix
        q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0]
        q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5]
        q.z = -1.0
        q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14]
        clipPlane.multiplyScalar(2.0 / clipPlane.dot(q))
        projectionMatrix.elements[2] = clipPlane.x
        projectionMatrix.elements[6] = clipPlane.y
        projectionMatrix.elements[10] = clipPlane.z + 1.0 - clipBias
        projectionMatrix.elements[14] = clipPlane.w

        const prevWaterVisible = water.visible
        const prevHideVisible = hideObject?.visible
        water.visible = false
        if (hideObject) hideObject.visible = false

        const currentXrEnabled = renderer.xr.enabled
        renderer.xr.enabled = false

        // Keep renderer.shadowMap.autoUpdate enabled so an initial or 100 m shadow bake
        // populates key.shadow.map before reflective MeshLambertMaterials sample it.
        // Because key.shadow.autoUpdate is false, steady frames skip shadow work automatically.
        renderer.setRenderTarget(reflectionTarget)
        renderer.state.buffers.depth.setMask(true)
        if (renderer.autoClear === false) renderer.clear()
        renderer.render(scene, reflectionCamera)

        renderer.xr.enabled = currentXrEnabled
        renderer.setRenderTarget(currentRenderTarget)

        water.visible = prevWaterVisible
        if (hideObject && prevHideVisible !== undefined) hideObject.visible = prevHideVisible
        waterMaterial.uniforms.mirrors.value = 1
      }

      disposeWater = releaseTarget
    } else {
      // Skip allocating a reflection render target when reflections are disabled.
      updateWater = time => {
        waterMaterial.uniforms.mirrors.value = 0
        waterMaterial.uniforms.t.value = time
      }
    }
  }

  // The key light is steeper than the visible sun to keep the sloping run readable.
  const key = new DirectionalLight(style.dark ? 0xb1c3ff : style.light, style.dark ? 1.45 : 2.48)
  const fill = new HemisphereLight(style.dark ? 0xc3ceff : 0xe7f4ff, style.dark ? 0x74538b : 0xffc7aa, style.dark ? 1.3 : 1.55)
  group.add(key, key.target, fill)
  // The scenery is static. Bake the nearby shadow once, then only move it
  // after the rider has travelled a long way beyond its previous centre.
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -205, right: 205, top: 205, bottom: -205, near: 1, far: 720 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = .19
  key.shadow.bias = -.00027
  key.shadow.intensity = .68
  key.shadow.radius = 2.5
  key.shadow.autoUpdate = false
  let shadowStation = -Infinity
  return {
    group, grain,
    update(time: number, quality: boolean, station: number) {
      key.castShadow = quality && !style.dark
      if (Math.abs(station - shadowStation) > 100) {
        const centre = course.frame(station + 80)
        key.target.position.set(centre.x, centre.y, centre.z)
        key.position.set(shadowOffset[0], shadowOffset[1], shadowOffset[2])
        key.position.add(key.target.position)
        key.shadow.needsUpdate = true
        shadowStation = station
      }
      updateWater(time, quality)
      updateSky(time)
    },
    renderReflection,
    dispose() {
      key.shadow.dispose()
      grain.dispose()
      disposeSky?.()
      disposeWater?.()
    },
  }
}
