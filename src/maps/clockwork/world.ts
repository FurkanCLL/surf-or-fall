import {
  BackSide, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry,
} from 'three'
import { point } from '../../game/types'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type {
  GraphicsConfig, MapWorld, Palette, SkyBuildContext, TrackDeckContext, WaterBuildContext,
} from '../../world/types'
import { applyClockworkLighting, BrassAtlas, type At } from './brassAtlas'
import { clockworkCrossings } from './course'

const brass = 0xd9a23b
const brassBright = 0xf4c75c
const brassDark = 0x8e6420
const copper = 0xb8623c
const verdigris = 0x2e8c7e
const mahogany = 0x5c341f
const slate = 0x2c3c56
const stone = 0xdccaa8
const stoneDark = 0x7d756b
const ivory = 0xf6ebd4
const amberGlow = 0xffe084
const cyanGlow = 0x62f2f0
const sunCore = 0xfff5be

const TRACK_RENDER_ORDER = -10

const clockworkPalette: Palette = {
  zenith: 0x162958,
  horizon: 0xf4a964,
  haze: 0xdca77a,
  light: 0xffe3a8,
  deep: 0x1c2b4f,
  shoal: 0xf2ba6b,
  accent: 0xd99b32,
  pad: 0x2de6de,
  dark: false,
  elevation: 0.21,
  azimuth: -0.22,
}

const clockworkGraphics: GraphicsConfig = {
  exposure: 1.04,
  bloomStrength: 0.24,
  bloomThreshold: 0.78,
  bloomRadius: 1.0,
  sunScatter: 0.42,
  wrapDiffuse: 0.44,
  aoStrength: 0.26,
  vignette: 0.14,
  warmShadow: 0.28,
}

function basis(p: P, yaw: number): At {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => add(p, x * c - z * s, y, x * s + z * c)
}

function block(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
  const hw = w * 0.5, hd = d * 0.5
  const a = at(x - hw, y, z - hd), c = at(x + hw, y, z - hd)
  const e = at(x + hw, y, z + hd), f = at(x - hw, y, z + hd)
  const up = (v: P) => add(v, 0, h, 0)
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, up(v), up(u), tint, 0.80, 1.04)
  b.quad(up(a), up(c), up(e), up(f), tint, 1.06, 1.06)
}

// ---------------------------------------------------------------------------
// 1. CUSTOM CELESTIAL TWILIGHT-GOLD SKY (Astrolabe Meridians, Stars & Eclipse Sun)
// ---------------------------------------------------------------------------
const celestialSkyFragment = /* glsl */`
  varying vec3 direction;
  uniform sampler2D grain;
  uniform vec3 zenith, horizon, haze, glow, sun;
  uniform float t, seed;

  float noise(vec2 p) {
    vec2 f = fract(p);
    return texture2D(grain, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r;
  }

  float fbm(vec2 p) {
    mat2 m = mat2(1.62, 1.24, -1.24, 1.62);
    float v = noise(p) * 0.5;
    p = m * p; v += noise(p) * 0.25;
    p = m * p; v += noise(p) * 0.125;
    p = m * p; v += noise(p) * 0.0625;
    return v;
  }

  void main() {
    vec3 d = normalize(direction);
    float y = d.y;
    if (y <= -0.04) {
      gl_FragColor = vec4(haze, 1.0);
      #include <colorspace_fragment>
      return;
    }

    float angle = atan(d.x, -d.z);
    float dist = distance(sun, d);
    float warm = exp(-dist * 2.5);

    // Royal twilight-sapphire upper heavens melting into rose-copper & burnished amber horizon.
    vec3 roseCopper = vec3(0.76, 0.42, 0.44);
    vec3 twilight = mix(horizon, roseCopper, smoothstep(-0.02, 0.22, y));
    vec3 sky = mix(twilight, zenith, smoothstep(0.14, 0.58, y));
    sky = mix(sky, zenith * 0.52, smoothstep(0.54, 0.96, y));
    sky += glow * warm * 0.34;

    // Subtle engraved golden celestial astrolabe meridian arcs & upper starfield.
    if (y > 0.10) {
      float upper = smoothstep(0.10, 0.42, y);
      vec2 starGrid = vec2(angle * 190.0, y * 190.0);
      float st = step(0.991, noise(floor(starGrid))) * (1.0 - smoothstep(0.04, 0.26, length(fract(starGrid) - 0.5)));
      sky += vec3(1.0, 0.92, 0.72) * st * upper * 0.75;

      // Delicate gilded celestial meridian & ecliptic rings arching across the sky dome.
      float lonLine = 1.0 - smoothstep(0.002, 0.007, abs(fract(angle * 1.90986 + 0.5) - 0.5));
      float latLine = 1.0 - smoothstep(0.002, 0.006, abs(fract(y * 5.0) - 0.5));
      float ecliptic = 1.0 - smoothstep(0.003, 0.009, abs(y - (0.38 + 0.14 * sin(angle * 2.0 + 0.4))));
      float astrolabe = max(max(lonLine * 0.35, latLine * 0.30), ecliptic * 0.75);
      sky += vec3(0.98, 0.80, 0.42) * astrolabe * upper * 0.22;
    }

    // Radiant golden eclipse-sun with glowing atmospheric corona & subtle rays.
    float sunAng = atan(d.y - sun.y, d.x - sun.x);
    float rays = smoothstep(0.2, 0.95, 0.5 + 0.5 * sin(sunAng * 12.0 + t * 0.05));
    sky += glow * rays * exp(-dist * 4.0) * 0.18;
    sky += glow * (0.015 / (0.036 + dist) + 0.34 * exp(-dist * 11.0));
    float coronaRing = exp(-abs(dist - 0.054) * 52.0);
    sky += vec3(1.0, 0.86, 0.46) * coronaRing * 0.65;
    float outerDisc = 1.0 - smoothstep(0.052, 0.056, dist);
    float innerEclipse = 1.0 - smoothstep(0.038, 0.043, distance(d.xy, sun.xy + vec2(0.008, 0.004)));
    vec3 sunCol = mix(vec3(1.0, 0.98, 0.84), vec3(0.16, 0.19, 0.34), innerEclipse * 0.78);
    sky = mix(sky, sunCol, outerDisc);

    // Billowing twilight-lit golden cumulus cloud banks above the abyss.
    if (y > -0.03 && y < 0.48) {
      vec2 cp = vec2(angle * 3.0 + seed * 0.13 + t * 0.003, y * 5.8);
      float f = fbm(cp);
      float wisp = fbm(cp * 2.2 - vec2(t * 0.004, f * 0.35));
      float band = smoothstep(-0.02, 0.08, y) * (1.0 - smoothstep(0.20, 0.46, y));
      float mask = smoothstep(0.45, 0.64, f * 0.7 + wisp * 0.3 - y * 0.38 - 0.18 * exp(-dist * 5.0)) * band;
      if (mask > 0.002) {
        vec3 cloudShade = vec3(0.28, 0.25, 0.44);
        vec3 cloudGold = mix(vec3(0.96, 0.72, 0.48), vec3(1.0, 0.94, 0.74), warm * 0.7 + smoothstep(0.06, 0.24, y) * 0.3);
        vec3 cCol = mix(cloudShade, cloudGold, smoothstep(0.42, 0.72, wisp + warm * 0.25));
        sky = mix(sky, cCol, mask * 0.86);
      }
    }

    sky = mix(sky, haze, 1.0 - smoothstep(-0.025, 0.085, y));
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`

function buildCelestialSky({ course, style, grain, sun }: SkyBuildContext) {
  const group = new Group()
  const geo = new SphereGeometry(100, 32, 16)
  const mat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      grain: { value: grain },
      sun: { value: sun },
      t: { value: 0 },
      zenith: { value: new Color(style.zenith) },
      horizon: { value: new Color(style.horizon) },
      haze: { value: new Color(style.haze) },
      glow: { value: new Color(style.light) },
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
    fragmentShader: celestialSkyFragment,
  })
  const sky = new Mesh(geo, mat)
  sky.frustumCulled = false
  sky.renderOrder = 50
  group.add(sky)
  return {
    group,
    update(time: number) { mat.uniforms.t.value = time },
    dispose() { geo.dispose(); mat.dispose() },
  }
}

// ---------------------------------------------------------------------------
// 2. CUSTOM GOLDEN CLOUD-AND-GEAR CHASM (water.custom, reflections: false)
// ---------------------------------------------------------------------------
const cloudAbyssFragment = /* glsl */`
  varying vec3 world;
  uniform sampler2D grain;
  uniform vec3 haze, deep, shoal, glow;
  uniform float t;

  float noise(vec2 p) {
    vec2 f = fract(p);
    return texture2D(grain, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r;
  }

  float fbm(vec2 p) {
    mat2 m = mat2(1.61, 1.25, -1.25, 1.61);
    float v = noise(p) * 0.5;
    p = m * p; v += noise(p) * 0.25;
    p = m * p; v += noise(p) * 0.125;
    p = m * p; v += noise(p) * 0.0625;
    return v;
  }

  // Subtle sunken rotating gear silhouette glimpsed beneath the golden cloud sea.
  float sunkenGear(vec2 uv, float teeth, float spin) {
    float r = length(uv);
    float a = atan(uv.y, uv.x) + spin;
    float tooth = 0.5 + 0.5 * cos(a * teeth);
    float rim = smoothstep(0.32, 0.34, r) * (1.0 - smoothstep(0.42 + tooth * 0.06, 0.45 + tooth * 0.06, r));
    float hub = 1.0 - smoothstep(0.11, 0.14, r);
    float spokes = (1.0 - smoothstep(0.05, 0.09, abs(sin(a * 3.0)))) * smoothstep(0.12, 0.34, r) * (1.0 - smoothstep(0.34, 0.37, r));
    return clamp(rim + hub + spokes, 0.0, 1.0);
  }

  void main() {
    vec3 ray = world - cameraPosition;
    float dist = length(ray);
    if (dist >= 920.0) {
      gl_FragColor = vec4(haze, 1.0);
      #include <colorspace_fragment>
      return;
    }

    vec2 p = world.xz;
    vec2 drift = vec2(t * 2.4, -t * 1.8);
    float swirlA = fbm(p * 0.0042 + drift * 0.004);
    float swirlB = fbm(p * 0.0095 - drift * 0.006 + swirlA * 1.4);
    float cloudDensity = smoothstep(0.24, 0.78, swirlA * 0.62 + swirlB * 0.38);

    // Repeating tiled giant sunken brass gears rotating slowly beneath the clouds.
    vec2 cell = fract(p * 0.0048) - 0.5;
    vec2 id = floor(p * 0.0048);
    float dir = mod(id.x + id.y, 2.0) > 0.5 ? 1.0 : -1.0;
    float gearMask = sunkenGear(cell, 14.0, t * 0.08 * dir + (id.x * 0.7 + id.y * 1.3));

    vec3 abyssIndigo = mix(deep, vec3(0.11, 0.16, 0.31), 0.45);
    vec3 brassAbyss = mix(abyssIndigo, vec3(0.74, 0.50, 0.22), gearMask * 0.58);
    vec3 cloudWarm = mix(vec3(0.95, 0.72, 0.44), vec3(1.0, 0.94, 0.78), smoothstep(0.45, 0.85, swirlB));
    vec3 col = mix(brassAbyss, cloudWarm, cloudDensity * 0.86);
    // Warm golden updraft radiance gleaming through breaks in the clouds.
    col += glow * smoothstep(0.62, 0.90, swirlA) * 0.18;

    float fog = smoothstep(260.0, 900.0, dist);
    col = mix(col, haze, fog);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

function buildCloudAbyss({ course, style, grain }: WaterBuildContext) {
  const group = new Group()
  const end = course.frame(course.length)
  const geo = new PlaneGeometry(5600, 5600)
  geo.rotateX(-Math.PI * 0.5)
  const mat = new ShaderMaterial({
    uniforms: {
      grain: { value: grain },
      haze: { value: new Color(style.haze) },
      deep: { value: new Color(style.deep) },
      shoal: { value: new Color(style.shoal) },
      glow: { value: new Color(style.light) },
      t: { value: 0 },
    },
    vertexShader: `
      varying vec3 world;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        world = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: cloudAbyssFragment,
  })
  const plane = new Mesh(geo, mat)
  plane.position.set(end.x * 0.5, 0, end.z * 0.5)
  plane.renderOrder = 10
  group.add(plane)
  return {
    group,
    update(time: number) { mat.uniforms.t.value = time },
    dispose() { geo.dispose(); mat.dispose() },
  }
}

// ---------------------------------------------------------------------------
// 3. CUSTOM WATCHMAKER DIAL & ROSE-GOLD CHRONOMETER SURF DECK
// ---------------------------------------------------------------------------
const watchDeckFragment = /* glsl */`
  uniform vec3 accent, boost, fogColor, sunlight;
  uniform float fogDensity, finish, clock;
  varying vec2 lane;
  varying vec4 lip;
  varying vec4 pad;
  varying vec3 world, up;

  float band(float d, float r) {
    float w = max(fwidth(d) * 0.65, 0.0001);
    return 1.0 - smoothstep(r - w, r + w, abs(d));
  }
  float tiles(float v, float interval) {
    return abs(mod(v + 0.5 * interval, interval) - 0.5 * interval);
  }
  float grain(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * 0.1031);
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }

  void main() {
    float s = lane.y;
    float u = lane.x;
    float edge = 1.0 - abs(u);
    vec3 ray = world - cameraPosition;
    float depth = length(ray);
    vec3 normal = normalize(up);
    vec3 light = normalize(vec3(-0.55, 0.78, -0.54));
    float brightness = max(0.0, dot(normal, light));
    float shine = pow(max(0.0, dot(reflect(normalize(ray), normal), light)), 26.0);

    // Satin ivory-porcelain center dial flanked by brushed twilight-gunmetal shoulders.
    vec3 porcelain = mix(vec3(0.68, 0.65, 0.64), vec3(0.98, 0.93, 0.84), 0.34 + 0.60 * brightness);
    vec3 gunmetal = mix(vec3(0.16, 0.21, 0.32), vec3(0.32, 0.38, 0.50), brightness);
    float shoulder = 1.0 - smoothstep(0.24, 0.25, edge);
    vec3 shade = mix(porcelain, gunmetal, shoulder * 0.82);

    float tileS = tiles(s, 7.0);
    float tileU = tiles(u, 0.333333) * 12.0;
    float fleck = grain(floor(vec2(u * 700.0, s * 58.0)));
    float slab = grain(vec2(floor(u * 3.0), floor(s / 7.0)));
    vec3 ink = vec3(0.06, 0.09, 0.16);
    vec3 roseGold = vec3(0.95, 0.72, 0.32);
    float gap = min(lip.x, lip.y);

    vec3 paint = shade * (0.975 + 0.04 * slab + 0.036 * (fleck - 0.5)) + 0.26 * shine * sunlight;

    // Fine watchmaker dial seams & gilded rivets close to camera.
    float seam = max(band(tileS, 0.017), band(tileU, 0.011));
    paint = mix(paint, ink, 0.38 * seam);
    if (depth < 31.0) {
      float rivet = length(vec2(tileS - 0.15, tileU - 0.15));
      paint = mix(paint, roseGold, 0.65 * band(rivet, 0.036) * (1.0 - smoothstep(8.0, 30.0, depth)));
      // Precision chronometer minute-ticks etched along the inner rose-gold bezel.
      float tick = band(tiles(s, 1.5), 0.055) * band(edge - 0.215, 0.018) * (1.0 - smoothstep(10.0, 30.0, depth));
      paint = mix(paint, roseGold, 0.78 * tick);
    }

    // Gleaming rose-gold & twilight-brass chronometer rails + directional chevrons.
    float marker = 1.0 - smoothstep(0.145, 0.148, edge);
    paint = mix(paint, accent * (0.78 + 0.28 * brightness), marker);
    paint = mix(paint, ink, 0.90 * band(edge - 0.026, 0.018));
    paint = mix(paint, roseGold, max(band(edge - 0.026, 0.012), band(edge - 0.170, 0.008)));
    paint = mix(paint, vec3(1.0, 0.95, 0.80), 0.88 * band(edge - 0.060, 0.005));
    paint = mix(paint, vec3(1.0), band(edge - 0.007, 0.005));
    float dash = mod(s + abs(edge - 0.106) * 19.0 + 5.0, 20.0) - 5.0;
    float arrows = max(band(dash - 1.0, 0.32), max(band(dash - 2.45, 0.32), band(dash - 3.9, 0.32)));
    paint = mix(paint, vec3(1.0, 0.97, 0.88), arrows * band(edge - 0.106, 0.03) * 0.96);
    paint += vec3(0.12, 0.09, 0.04) * shine;

    // Blazing high-contrast double-jump gold launch stripes (critical for rapid Hard chains!).
    if (gap < 22.0) {
      float extended = lip.z * step(lip.y, lip.x);
      vec3 launch = mix(vec3(0.24, 0.86, 0.88), vec3(1.0, 0.68, 0.06), extended);
      float lipBand = max(band(gap - 0.7, 0.7), extended * band(gap - 4.1, 0.85));
      paint = mix(paint, ink, lipBand);
      paint = mix(paint, launch, lipBand * band(tiles(u * 12.0 + s * 0.6, 2.0), 0.53));
      paint = mix(paint, launch, max(band(gap - 1.6, 0.11), extended * band(gap - 5.3, 0.14)));
      paint = mix(paint, launch, extended * band(edge - 0.108, 0.052) * band(gap - 9.0, 9.0));
    }

    // Glowing cyan-and-gold gear-tooth landing boost pads with animated energy pulse.
    if (pad.z > 0.999) {
      float x = abs(pad.x);
      float y = pad.y;
      float halfLength = pad.w;
      float approach = y + 0.52 * x + halfLength - 4.0;
      float cue = band(approach + 12.0, 0.40) + band(approach + 21.0, 0.36) + band(approach + 30.0, 0.32);
      float fade = smoothstep(-36.0, -8.0, y);
      paint = mix(paint, boost, cue * band(x, 1.42) * (0.50 + 0.44 * fade));
      float cut = max(x - 2.21, abs(y) + 0.55 * x - halfLength - 0.45);
      float outline = 1.0 - smoothstep(-0.05, 0.05, cut);
      paint = mix(paint, ink, outline);
      float pulse = 0.82 + 0.18 * cos(x * 0.75 + y * 0.4 - clock * 5.4);
      paint = mix(paint, boost, outline * pulse);
      paint = mix(paint, roseGold, band(cut + 0.19, 0.075) * outline);
      float chevron = y + 0.63 * x + halfLength - 2.4;
      float spacing = (halfLength * 2.0 - 3.84) / max(2.0, floor((halfLength * 2.0 - 3.84) / 2.25));
      float mark = band(tiles(chevron, spacing), 0.49) * step(-0.8, chevron) * step(chevron, halfLength * 2.0 - 3.0);
      paint = mix(paint, vec3(1.0), mark * band(x, 1.66) * outline);
    }

    // Chequered finish across the watch-dial deck.
    if (abs(s - finish) < 6.0) {
      float flag = mod(floor(u * 12.0) + floor(s - finish), 2.0);
      paint = mix(paint, mix(ink, vec3(1.0), flag), band(s - finish, 2.0));
    }

    paint *= mix(vec3(1.0), vec3(0.42, 0.48, 0.62), lip.w);
    float fog = 1.0 - exp(-pow(depth * fogDensity, 2.0));
    paint = clamp(paint, 0.0, 1.0);
    gl_FragColor = vec4(mix(paint, fogColor, fog), 1.0);
    #include <colorspace_fragment>
  }
`

function buildWatchDeck({ course, style, fog }: TrackDeckContext) {
  const group = new Group()
  const deckMat = new ShaderMaterial({
    uniforms: {
      accent: { value: new Color(style.accent) },
      boost: { value: new Color(style.pad) },
      fogColor: { value: fog.color },
      fogDensity: { value: fog.density },
      sunlight: { value: new Color(style.light) },
      finish: { value: course.length },
      clock: { value: 0 },
    },
    vertexShader: `
      attribute vec4 ends;
      attribute vec4 boostLine;
      varying vec2 lane;
      varying vec4 lip;
      varying vec4 pad;
      varying vec3 world, up;
      void main() {
        lane = uv; pad = boostLine; lip = ends;
        world = position; up = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: watchDeckFragment,
  })
  const trimMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyClockworkLighting(trimMat, { palette: style, graphics: clockworkGraphics })

  const cGold = new Color(brassBright)
  const cBrass = new Color(brass)
  const cWood = new Color(mahogany)
  const cCopper = new Color(copper)
  const divisions = 18
  const crossings = course.crossings
  const disposables: BufferGeometry[] = []

  const addSegment = (start: number, end: number) => {
    const pos: number[] = [], uv: number[] = [], pads: number[] = [], ends: number[] = [], faces: number[] = []
    const hull: number[] = [], colors: number[] = [], triangles: number[] = []
    const steps = Math.ceil((end - start) / 1.4)
    const double = course.gaps.some(gap => gap.start === end && gap.double)
    for (let i = 0; i <= steps; i++) {
      const s = start + (end - start) * i / steps
      const f = course.frame(s)
      const bridge = crossings?.find(c => Math.abs(s - c.s) < (c.range ?? 24))
      const boost = course.boosts.find((b, index) => {
        const prev = course.boosts[index - 1]
        return s < b.s + b.length / 2 + 2 && s > b.s - b.length / 2 - 31 && (!prev || s > prev.s + prev.length / 2 + 4)
      })
      for (let j = 0; j <= divisions; j++) {
        const u = j * 2 / divisions - 1
        const p = point(f, u * f.width)
        const k = pos.length / 3
        pos.push(p.x, p.y, p.z)
        uv.push(u, s)
        pads.push((u - (boost?.side ?? 0)) * f.width, boost ? s - boost.s : 12, boost ? 1 : 0, boost ? boost.length / 2 : 4)
        const span = bridge ? bridge.span : 0
        const shade = bridge ? MathUtils.smoothstep(span - Math.abs(s - bridge.s - 2 - u * 2.7), -2, 3) : 0
        ends.push(s - start, end - s, +double, shade)
        if (i && j) {
          const a = k - divisions - 2
          faces.push(a, a + 1, k, a, k, k - 1)
        }
      }
      // Sculpted burnished brass, copper, and dark mahogany ribbed keel beneath each sky-island deck.
      const profile: [number, number, Color][] = [
        [-1, 0, cGold], [-1, -0.24, cBrass], [-1, -0.82, cWood], [-0.99, -0.92, cCopper],
        [-0.97, -1.32, cWood], [-0.92, -1.42, cGold], [0, -3.45, cWood],
        [0.92, -1.42, cGold], [0.97, -1.32, cWood], [0.99, -0.92, cCopper], [1, -0.82, cWood], [1, -0.24, cBrass], [1, 0, cGold],
      ]
      for (let j = 0; j < profile.length; j++) {
        const [u, h, c] = profile[j]
        const p = point(f, u * f.width, h)
        const k = hull.length / 3
        hull.push(p.x, p.y, p.z)
        colors.push(c.r, c.g, c.b)
        if (i && j) {
          const a = k - profile.length - 1
          triangles.push(a, k, a + 1, a, k - 1, k)
        }
        if ((i === 0 || i === steps) && j > 0 && j < profile.length - 1) {
          triangles.push(k - j, k, k + 1)
        }
      }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geo.setAttribute('boostLine', new Float32BufferAttribute(pads, 4))
    geo.setAttribute('ends', new Float32BufferAttribute(ends, 4))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    const base = new BufferGeometry()
    base.setAttribute('position', new Float32BufferAttribute(hull, 3))
    base.setAttribute('color', new Float32BufferAttribute(colors, 3))
    base.setIndex(triangles)
    base.computeVertexNormals()
    disposables.push(geo, base)

    const deckMesh = new Mesh(geo, deckMat)
    deckMesh.renderOrder = TRACK_RENDER_ORDER
    const hullMesh = new Mesh(base, trimMat)
    hullMesh.renderOrder = TRACK_RENDER_ORDER
    deckMesh.add(hullMesh)
    group.add(deckMesh)
  }

  let start = -44
  for (const gap of course.gaps) {
    addSegment(start, gap.start)
    start = gap.end
  }
  addSegment(start, course.length + 55)

  return {
    group,
    update(time: number) { deckMat.uniforms.clock.value = time },
    dispose() {
      for (const g of disposables) g.dispose()
      deckMat.dispose()
      trimMat.dispose()
    },
  }
}

// ---------------------------------------------------------------------------
// 4. CLOCKWORK MECHANICAL & SKY-SANCTUARY ARCHITECTURE BUILDERS
// ---------------------------------------------------------------------------

// Monumental 3D GPU-rotating interlocking filigree brass gear (noShadow, swept-clearance verified).
function spinningBrassGear(
  b: Landscape, rotorMat: MeshLambertMaterial, center: P, radius: number, thickness: number,
  teeth: number, yaw: number, tilt: number, speed: number, colorHex = brass, rimHex = brassBright,
) {
  const xyz: number[] = [], rgb: number[] = []
  const cMain = new Color(colorHex), cRim = new Color(rimHex), cDark = new Color(brassDark)
  const pushTri = (u: P, v: P, w: P, col: Color, shade = 1) => {
    for (const pt of [u, v, w]) {
      xyz.push(pt[0], pt[1], pt[2])
      rgb.push(col.r * shade, col.g * shade, col.b * shade)
    }
  }
  const pushQuad = (u: P, v: P, w: P, q: P, col: Color, shade = 1) => {
    pushTri(u, v, w, col, shade)
    pushTri(u, w, q, col, shade)
  }

  const hz = thickness * 0.5
  const rInner = radius * 0.72
  const rOuter = radius * 0.90
  const rTooth = radius * 1.04
  const rHub = radius * 0.24
  const segs = teeth * 2

  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1)
    const isTooth = i % 2 === 0
    const rOut = isTooth ? rTooth : rOuter

    // Front & back faces of the toothed rim.
    for (const sz of [-1, 1]) {
      const z = sz * hz
      const shade = sz > 0 ? 1.06 : 0.84
      pushQuad(
        [c0 * rInner, s0 * rInner, z], [c1 * rInner, s1 * rInner, z],
        [c1 * rOut, s1 * rOut, z], [c0 * rOut, s0 * rOut, z],
        isTooth ? cRim : cMain, shade,
      )
      // Central brass hub disc.
      pushTri([0, 0, z], [c0 * rHub, s0 * rHub, z], [c1 * rHub, s1 * rHub, z], cRim, shade)
    }
    // Outer toothed rim thickness wall + inner aperture thickness wall.
    pushQuad(
      [c0 * rOut, s0 * rOut, -hz], [c1 * rOut, s1 * rOut, -hz],
      [c1 * rOut, s1 * rOut, hz], [c0 * rOut, s0 * rOut, hz],
      cDark, 0.95,
    )
    pushQuad(
      [c1 * rInner, s1 * rInner, -hz], [c0 * rInner, s0 * rInner, -hz],
      [c0 * rInner, s0 * rInner, hz], [c1 * rInner, s1 * rInner, hz],
      cDark, 0.82,
    )
  }

  // Six tapered clockwork filigree spokes connecting hub to outer rim.
  const spokes = 6
  const sw = Math.max(0.55, radius * 0.055)
  for (let i = 0; i < spokes; i++) {
    const a = i * TAU / spokes
    const ca = Math.cos(a), sa = Math.sin(a)
    const tx = -sa * sw, ty = ca * sw
    for (const sz of [-1, 1]) {
      const z = sz * hz * 0.72
      pushQuad(
        [ca * rHub - tx, sa * rHub - ty, z], [ca * rHub + tx, sa * rHub + ty, z],
        [ca * rInner + tx * 0.75, sa * rInner + ty * 0.75, z], [ca * rInner - tx * 0.75, sa * rInner - ty * 0.75, z],
        cMain, sz > 0 ? 1.02 : 0.82,
      )
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const rotor = new Mesh(geo, rotorMat)
  rotor.name = 'Clockwork brass gear'
  rotor.userData.noShadow = true
  rotor.position.set(center[0], center[1], center[2])
  rotor.rotation.order = 'YXZ'
  rotor.rotation.y = -yaw
  rotor.rotation.x = tilt
  rotor.userData.spin = (time: number) => {
    rotor.rotation.z = time * speed
  }
  b.group.add(rotor)
}

// Rotating concentric gilded planetary armillary ring for the Grand Celestial Orrery!
function orreryRing(
  b: Landscape, rotorMat: MeshLambertMaterial, center: P, radius: number, thickness: number,
  tiltX: number, tiltZ: number, speed: number, planetHex: number,
) {
  const xyz: number[] = [], rgb: number[] = []
  const cGold = new Color(brassBright), cRim = new Color(brass), cPlanet = new Color(planetHex)
  const pushTri = (u: P, v: P, w: P, col: Color, shade = 1) => {
    for (const pt of [u, v, w]) {
      xyz.push(pt[0], pt[1], pt[2])
      rgb.push(col.r * shade, col.g * shade, col.b * shade)
    }
  }
  const pushQuad = (u: P, v: P, w: P, q: P, col: Color, shade = 1) => {
    pushTri(u, v, w, col, shade)
    pushTri(u, w, q, col, shade)
  }

  const segs = 32
  const r0 = radius - thickness, r1 = radius + thickness
  const hz = thickness * 0.55
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1)
    for (const sz of [-1, 1]) {
      const z = sz * hz
      pushQuad([c0 * r0, s0 * r0, z], [c1 * r0, s1 * r0, z], [c1 * r1, s1 * r1, z], [c0 * r1, s0 * r1, z], cGold, sz > 0 ? 1.12 : 0.88)
    }
    pushQuad([c0 * r1, s0 * r1, -hz], [c1 * r1, s1 * r1, -hz], [c1 * r1, s1 * r1, hz], [c0 * r1, s0 * r1, hz], cRim, 0.96)
    pushQuad([c1 * r0, s1 * r0, -hz], [c0 * r0, s0 * r0, -hz], [c0 * r0, s0 * r0, hz], [c1 * r0, s1 * r0, hz], cRim, 0.84)
  }

  // Two opposing faceted celestial planetary orbs mounted directly on the orbiting ring.
  const pr = thickness * 2.4
  for (const ang of [0, Math.PI]) {
    const px = Math.cos(ang) * radius, py = Math.sin(ang) * radius
    const top: P = [px, py, pr], bot: P = [px, py, -pr]
    const eq: P[] = []
    for (let k = 0; k < 6; k++) {
      const ka = k * TAU / 6
      eq.push([px + Math.cos(ka) * pr, py + Math.sin(ka) * pr, 0])
    }
    for (let k = 0; k < 6; k++) {
      const n = (k + 1) % 6
      pushTri(top, eq[k], eq[n], cPlanet, 1.14)
      pushTri(bot, eq[n], eq[k], cPlanet, 0.82)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, rotorMat)
  mesh.name = 'Celestial orrery ring'
  mesh.userData.noShadow = true
  mesh.position.set(center[0], center[1], center[2])
  mesh.rotation.order = 'XYZ'
  mesh.rotation.x = tiltX
  mesh.rotation.z = tiltZ
  mesh.userData.spin = (time: number) => {
    mesh.rotation.y = time * speed
  }
  b.group.add(mesh)
}

// Terraced floating sky-sanctuary island with 4 distinct architectural/mechanical
// underside silhouettes (jagged crag reactor, stepped buttress pier, clockwork truss
// undercarriage, or tiered stone mesa) so islands never repeat the same saucer shape.
function skyBastion(b: Landscape, atlas: BrassAtlas, p: P, radius: number, topH: number, grounded = false, styleOverride?: number) {
  const style = styleOverride ?? (grounded ? 1 : Math.abs(Math.round(p[0] * 0.13 + p[2] * 0.17)) % 4)
  const drop = grounded ? p[1] + 4 : radius * 1.38

  if (style === 1) {
    // Stepped stone-and-brass architectural pier descending into the clouds with arched buttresses.
    const pierH = grounded ? p[1] + 2 : Math.min(p[1] + 2, radius * 2.1)
    atlas.block(basis(p, 0), 0, -pierH, 0, radius * 1.05, pierH, radius * 1.05, 10, 14)
    b.terrace(add(p, 0, -3.2, 0), radius * 1.08, radius * 1.08, 3.2 + topH, stone, brass, 8, 0.02)
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + Math.PI * 0.25
      const topOut = radial(p, radius * 0.96, -1.2, a)
      const lowIn = radial(p, radius * 0.56, -Math.min(pierH * 0.65, radius * 1.5), a)
      const midOut = radial(p, radius * 0.92, -Math.min(pierH * 0.34, radius * 0.78), a)
      b.pole(topOut, midOut, 0.52, brass)
      b.pole(midOut, lowIn, 0.48, copper)
      b.glow.rock(radial(p, radius * 0.94, topH + 1.4, a), 0.55, 0.85, 0.55, amberGlow)
    }
  } else if (style === 2) {
    // Mechanical clockwork undercarriage platform: brass truss cage, copper boilers & pendulum bob.
    b.terrace(add(p, 0, -1.8, 0), radius * 1.06, radius * 1.06, 1.8 + topH, stone, brassBright, 10, 0.02)
    const cageDrop = radius * 0.82
    b.bevelBox(add(p, 0, -cageDrop - 1.6, 0), radius * 0.72, 2.2, radius * 0.72, mahogany, 0.25)
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6
      const aNext = (i + 1) * TAU / 6
      const up0 = radial(p, radius * 0.88, -1.2, a)
      const dn0 = radial(p, radius * 0.44, -cageDrop, a)
      const dn1 = radial(p, radius * 0.44, -cageDrop, aNext)
      b.pole(up0, dn0, 0.38, brass)
      b.pole(up0, dn1, 0.26, mahogany)
      b.pole(dn0, dn1, 0.32, copper)
    }
    // Twin horizontal copper steam boilers + gleaming hanging pendulum bob.
    for (const s of [-1, 1]) {
      b.pole(add(p, s * radius * 0.52, -cageDrop * 0.52, -radius * 0.45), add(p, s * radius * 0.52, -cageDrop * 0.52, radius * 0.45), radius * 0.16, copper)
    }
    b.pole(add(p, 0, -cageDrop, 0), add(p, 0, -cageDrop - radius * 0.62, 0), 0.24, brassBright)
    b.glow.dome(add(p, 0, -cageDrop - radius * 0.62, 0), radius * 0.18, radius * 0.18, amberGlow, 3, 8)
    b.glow.dome(add(p, 0, -cageDrop - radius * 0.62, 0), radius * 0.18, -radius * 0.18, brassBright, 3, 8)
  } else if (style === 3) {
    // Tiered terraced stone mesa with lower limestone collar, rock apron & brass deck balustrade.
    b.terrace(add(p, 0, -4.6, 0), radius * 0.92, radius * 0.88, 4.6, stoneDark, copper, 10, 0.08)
    b.terrace(add(p, 0, -0.6, 0), radius * 1.08, radius * 1.04, topH + 0.6, stone, brass, 10, 0.05)
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.35
      b.rock(radial(p, radius * 0.45, -5.8 - (i % 2) * 2.2, a), radius * 0.42, radius * 0.38, radius * 0.38, i % 2 ? stoneDark : 0x998b78)
    }
    for (let i = 0; i < 8; i++) {
      const a0 = i * TAU / 8, a1 = (i + 1) * TAU / 8
      const r0 = radial(p, radius * 0.98, topH, a0), r1 = radial(p, radius * 0.98, topH, a1)
      b.pole(r0, add(r0, 0, 1.8, 0), 0.16, brass)
      b.pole(add(r0, 0, 1.6, 0), add(r1, 0, 1.6, 0), 0.14, brassBright)
    }
    b.glow.cone(add(p, 0, -radius * 0.85, 0), 0.25, 3.6, radius * 0.18, cyanGlow, 6)
  } else {
    // Jagged layered stone crag underside with glowing cyan crystal-reactor core & brass pipes.
    b.terrace(add(p, 0, -1.2, 0), radius * 1.04, radius * 1.0, topH + 1.2, stone, brass, 10, 0.09)
    b.rock(add(p, 0, -radius * 0.48, 0), radius * 0.82, radius * 0.56, radius * 0.78, stoneDark)
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + 0.4
      const cragR = radius * (0.44 + (i % 2) * 0.12)
      b.rock(radial(p, radius * 0.48, -radius * (0.28 + (i % 3) * 0.16), a), cragR, radius * 0.42, cragR * 0.9, i % 2 ? 0x9c8e7a : stoneDark)
      b.pole(radial(p, radius * 0.72, -1.2, a), add(p, 0, -drop * 0.88, 0), 0.28, copper)
    }
    b.glow.cone(add(p, 0, -drop - 2.6, 0), 0.35, 5.2, radius * 0.22, cyanGlow, 8)
    b.glow.dome(add(p, 0, -drop + 2.4, 0), radius * 0.22, radius * 0.18, sunCore, 3, 8)
  }
}

// Monumental non-cone far-horizon sky-sanctuary structures rising out of the golden clouds.
function horizonMonument(b: Landscape, atlas: BrassAtlas, p: P, scale: number, kind: number) {
  const k = scale
  const yaw = ((p[0] * 0.017 + p[2] * 0.013) % 1) * 0.65 - 0.32
  const at = basis(p, yaw)

  if (kind === 0) {
    // Monumental Ruined Celestial Sky-Viaduct Arch spanning twin stepped stone-and-brass piers.
    const h = 92 * k
    const span = 44 * k
    for (const s of [-1, 1]) {
      const px = s * (span * 0.52)
      atlas.block(at, px, -4, 0, 18 * k, h * 0.62, 18 * k, 10, 14)
      atlas.block(at, px, h * 0.58, 0, 13 * k, h * 0.42, 13 * k, 0, 14)
      b.bevelBox(at(px, h - 2, 0), 15 * k, 4.5 * k, 15 * k, brass, 0.35)
      b.dome(at(px, h + 2.5 * k, 0), 6.2 * k, 7.5 * k, verdigris, 4, 10)
      b.glow.rock(at(px, h + 11.2 * k, 0), 1.8 * k, 2.8 * k, 1.8 * k, amberGlow)
    }
    b.arch(at(0, h * 0.38, 0), span * 0.82, h * 0.56, 5.5 * k, 10 * k, yaw, stone, 10)
    b.glow.box(at(0, h * 0.78, 0), 8 * k, 3.2 * k, 11 * k, amberGlow)
  } else if (kind === 1) {
    // Multi-tiered Stepped Brass-and-Stone Observatory Sky-Bastion with copper dome cupolas.
    const h1 = 44 * k, h2 = 34 * k, h3 = 26 * k
    b.terrace(add(p, 0, -4, 0), 42 * k, 38 * k, h1, stoneDark, copper, 10, 0.06)
    b.terrace(add(p, 0, h1 - 6, 0), 30 * k, 28 * k, h2, stone, brass, 10, 0.04)
    atlas.block(at, 0, h1 + h2 - 8, 0, 26 * k, h3, 24 * k, 0, 14)
    b.dome(add(p, 0, h1 + h2 + h3 - 8, 0), 11.5 * k, 13 * k, verdigris, 5, 10)
    b.glow.rock(add(p, 0, h1 + h2 + h3 + 6.5 * k, 0), 2.4 * k, 3.6 * k, 2.4 * k, amberGlow)
    for (const s of [-1, 1]) {
      atlas.tower(at(s * 22 * k, h1 - 4, 8 * k), 5.8 * k, 28 * k, 2, 9, 10 * k)
      b.dome(at(s * 22 * k, h1 + 24 * k, 8 * k), 6.2 * k, 7.2 * k, copper, 4, 8)
    }
  } else {
    // Jagged Stratified Crag Citadel Spire with brass girder buttresses & glowing observatory bays.
    const h = 112 * k
    b.terrace(add(p, 0, -4, 0), 38 * k, 34 * k, h * 0.34, stoneDark, 0x6c655c, 9, 0.14)
    b.terrace(add(p, 6 * k, h * 0.28, -4 * k), 26 * k, 24 * k, h * 0.32, 0x9b8d7a, copper, 9, 0.12)
    b.rock(add(p, -12 * k, h * 0.36, 8 * k), 18 * k, 24 * k, 16 * k, stoneDark)
    b.rock(add(p, 14 * k, h * 0.44, -10 * k), 15 * k, 22 * k, 14 * k, 0x8f8374)
    atlas.block(at, 4 * k, h * 0.56, -2 * k, 20 * k, h * 0.38, 18 * k, 2, 14)
    b.bevelBox(at(4 * k, h * 0.92, -2 * k), 22 * k, 4 * k, 20 * k, brass, 0.35)
    b.dome(at(4 * k, h * 0.95, -2 * k), 9.5 * k, 11 * k, verdigris, 4, 10)
    b.glow.box(at(4 * k, h * 0.72, 7.4 * k), 8 * k, 12 * k, 1.2 * k, amberGlow)
    for (const s of [-1, 1]) {
      b.pole(at(s * 24 * k, h * 0.24, 2 * k), at(s * 12 * k, h * 0.76, -2 * k), 1.3 * k, brass, 0.7)
    }
  }
}

// Brass Sky-Galleon Dirigible Airship with striped envelope, mahogany gondola & optional spinning prop.
function brassDirigible(
  b: Landscape, atlas: BrassAtlas, rotorMat: MeshLambertMaterial | null,
  center: P, scale: number, yaw: number, speed = 2.6,
) {
  const at = basis(center, yaw)
  const k = scale
  const rings: Array<[z: number, rx: number, ry: number]> = [
    [-22, 0.2, 0.2], [-17, 4.6, 4.4], [-9, 7.6, 7.2], [0, 8.4, 7.8], [9, 7.2, 6.8], [17, 4.2, 4.0], [22, 0.2, 0.2],
  ]
  const segs = 10
  for (let i = 0; i < rings.length - 1; i++) {
    const [z0, rx0, ry0] = rings[i], [z1, rx1, ry1] = rings[i + 1]
    for (let j = 0; j < segs; j++) {
      const a0 = j * TAU / segs, a1 = (j + 1) * TAU / segs
      const p00 = at(Math.cos(a0) * rx0 * k, Math.sin(a0) * ry0 * k, z0 * k)
      const p10 = at(Math.cos(a1) * rx0 * k, Math.sin(a1) * ry0 * k, z0 * k)
      const p11 = at(Math.cos(a1) * rx1 * k, Math.sin(a1) * ry1 * k, z1 * k)
      const p01 = at(Math.cos(a0) * rx1 * k, Math.sin(a0) * ry1 * k, z1 * k)
      atlas.quadTile(15, p00, p10, p11, p01, 0.88, 1.08)
    }
  }
  // Burnished brass bow nose-cap & stabilizing copper tail fins.
  b.cone(at(0, 0, -21.8 * k), 1.4 * k, 0.1, 0.1, brassBright, 6)
  for (const s of [-1, 1]) {
    b.tri(at(s * 3.8 * k, 0, 12 * k), at(s * 10.2 * k, 0, 19 * k), at(s * 2.6 * k, 0, 20.5 * k), copper, 1.04)
  }
  b.tri(at(0, 3.8 * k, 12 * k), at(0, 10.0 * k, 19.5 * k), at(0, 2.4 * k, 20.5 * k), copper, 1.08)

  // Suspended dark-mahogany sky-galleon gondola & glowing cabin lanterns.
  const gonY = -12.2 * k
  atlas.block(at, 0, gonY, 0, 4.8 * k, 3.8 * k, 16.5 * k, 12, 6)
  b.glow.box(at(0, gonY + 1.2 * k, 0), 5.1 * k, 1.4 * k, 12.2 * k, amberGlow)
  for (const sx of [-2.1, 2.1]) for (const sz of [-6.5, 0, 6.5]) {
    b.pole(at(sx * k, gonY + 3.8 * k, sz * k), at(sx * 2.6 * k, -4.5 * k, sz * k), 0.12 * k, brass)
  }

  // Optional GPU-spinning stern brass propeller.
  if (rotorMat) {
    const propPos = at(0, gonY + 1.8 * k, 9.6 * k)
    spinningBrassGear(b, rotorMat, propPos, 3.4 * k, 0.35 * k, 6, yaw, 0, speed, brassBright, copper)
  }
}

// Gliding brass-and-canvas mechanical Ornithopter patrolling the sky canyon.
function ornithopter(b: Landscape, center: P, scale: number, yaw: number, bank: number) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  const cb = Math.cos(bank), sb = Math.sin(bank)
  const at = (x: number, y: number, z: number): P => {
    const rx = (x * cb - y * sb) * scale, ry = (x * sb + y * cb) * scale, rz = z * scale
    return add(center, rx * cy - rz * sy, ry, rx * sy + rz * cy)
  }
  b.cone(at(0, 0, -4.5), 0.4, 0.1, 0.1, brassBright, 6)
  b.pole(at(0, 0, -5.0), at(0, 0.4, 5.8), 0.72 * scale, copper, 0.45)
  b.glow.rock(at(0, 0.5, -1.2), 0.55 * scale, 0.55 * scale, 1.2 * scale, cyanGlow)
  for (const s of [-1, 1]) {
    const rF = at(s * 0.7, 0.2, -2.0), rB = at(s * 0.7, 0.1, 1.8)
    const mF = at(s * 4.8, 1.4, -0.8), tip = at(s * 9.5, 0.6, 2.2)
    b.tri(rF, mF, rB, ivory, 1.08, 1.04, 0.92)
    b.tri(rB, mF, tip, brassBright, 0.96, 1.12, 1.0)
    b.pole(rF, tip, 0.18 * scale, brassDark)
  }
}

// Monumental tilted Golden Astrolabe Sky-Ring circling safely around the high-altitude flight path!
// Radius 29-33 m guarantees >= 13 m clearance from every corner of the ride corridor.
function astrolabeSkyRing(b: Landscape, s: number, radius: number, tiltX: number, tiltZ: number, segs = 32) {
  const f = b.course.frame(s)
  const center: P = [f.x, f.y + 6.5, f.z]
  const cy = Math.cos(f.heading), sy = Math.sin(f.heading)
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX)
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ)
  const ringPt = (ang: number, r: number, zOff = 0): P => {
    const lx = Math.cos(ang) * r, ly = Math.sin(ang) * r, lz = zOff
    // Z-roll -> X-tilt -> course heading yaw.
    const x1 = lx * cz - ly * sz, y1 = lx * sz + ly * cz, z1 = lz
    const x2 = x1, y2 = y1 * cx - z1 * sx, z2 = y1 * sx + z1 * cx
    return add(center, x2 * cy - z2 * sy, y2, x2 * sy + z2 * cy)
  }
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    b.pole(ringPt(a0, radius), ringPt(a1, radius), 0.78, brassBright)
    b.pole(ringPt(a0, radius + 2.2), ringPt(a1, radius + 2.2), 0.42, copper)
    if (i % 2 === 0) {
      b.glow.pole(ringPt(a0, radius - 0.95), ringPt(a1, radius - 0.95), 0.34, i % 4 === 0 ? cyanGlow : amberGlow)
    }
    if (i % 4 === 0) {
      b.pole(ringPt(a0, radius), ringPt(a0, radius + 2.2), 0.32, brass)
      b.glow.rock(ringPt(a0, radius + 3.0), 0.9, 0.9, 0.9, amberGlow)
    }
  }
}

// Overhead Clockwork Pendulum Viaduct or Grand Gilded Gear-Arch aligned with clockworkCrossings.
function clockworkBridge(b: Landscape, atlas: BrassAtlas, s: number, kind: 'viaduct' | 'gearArch') {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 28 + Math.abs(f.bank) * f.width
  const spanHalf = 27
  const halfDepth = kind === 'viaduct' ? 5.2 : 4.2
  const archY = (x: number) => top - 4.2 * (x / (spanHalf + 1)) ** 2

  for (let x = -spanHalf; x < spanHalf; x += 4.5) {
    const y0 = archY(x), y1 = archY(x + 4.5)
    b.quad(at(x, y0, -halfDepth), at(x, y0, halfDepth), at(x + 4.5, y1, halfDepth), at(x + 4.5, y1, -halfDepth), 0x7a6858, 0.88, 1.02)
    b.quad(at(x, y0 + 2.6, -halfDepth), at(x, y0 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, -halfDepth), brass, 1.0, 1.1)
    for (const zDir of [-1, 1]) {
      const z = zDir * halfDepth
      atlas.quadTile(13, at(x, y0, z), at(x + 4.5, y1, z), at(x + 4.5, y1 + 3.8, z), at(x, y0 + 3.8, z), 0.95, 1.12)
      b.pole(at(x, y0 + 4.0, z), at(x + 4.5, y1 + 4.0, z), 0.32, brassBright)
      if (Math.abs(x) < 20 && Math.abs(Math.round(x)) % 9 === 0) {
        const lp = at(x + 2.25, y0 + 4.0, z)
        b.pole(lp, add(lp, 0, 3.4, 0), 0.16, copper)
        b.glow.rock(add(lp, 0, 3.8, 0), 0.72, 1.0, 0.72, kind === 'gearArch' ? cyanGlow : amberGlow)
      }
    }
  }

  // Twin Clocktower Viaduct Piers firmly anchored outside the corridor (±33 m).
  const pierX = 33
  for (const dir of [-1, 1]) {
    const px = dir * pierX
    atlas.block(at, px, -4, 0, 9.2, top + 10, halfDepth * 2 + 4.2, 10, 14)
    atlas.tower(at(px, top + 6, 0), 5.2, 14, kind === 'gearArch' ? 2 : 0, kind === 'gearArch' ? 8 : 9, 13)
    atlas.clockFace(at, px, top + 12, halfDepth + 2.4, 6.8, kind === 'gearArch')
    b.glow.rock(at(px, top + 34.2, 0), 1.0, 1.6, 1.0, amberGlow)
    // Hanging golden viaduct pendulum suspended safely outside the corridor beside each pier.
    const pendX = px - dir * 7.2
    b.pole(at(pendX, archY(24), 0), at(pendX, Math.max(8, f.y - 12), 0), 0.24, brassBright)
    b.glow.dome(at(pendX, Math.max(8, f.y - 12), 0), 2.4, 2.4, brassBright, 3, 8)
    b.glow.dome(at(pendX, Math.max(8, f.y - 12), 0), 2.4, -2.4, amberGlow, 3, 8)
  }

  if (kind === 'gearArch') {
    // Central grand illuminated clock medallion crowning the Act 4 Gear-Arch.
    atlas.clockFace(at, 0, top + 9.2, halfDepth + 0.4, 9.6, false)
    b.glow.dome(at(0, top + 16.5, 0), 2.2, 2.2, cyanGlow, 3, 8)
  }
}

// Act 4 Finale: Monumental Grand Celestial Orrery crowning a Twin-Spire Chronometer Cathedral!
function grandOrreryCathedralFinale(b: Landscape, atlas: BrassAtlas, rotorMat: MeshLambertMaterial) {
  const end = b.course.frame(b.course.length)
  const cx = end.x
  const cz = end.z - 190
  const baseY = 38
  const p: P = [cx, baseY, cz]
  const at = basis(p, 0)

  // Colossal terraced Sky-Citadel Sanctuary rising from the glowing twilight clouds.
  skyBastion(b, atlas, p, 68, 12, true)
  atlas.block(at, 0, 10, 12, 104, 18, 56, 10, 14)

  // Grand Chronometer Cathedral Central Nave & Astronomical Rose-Clock Facade facing the finish!
  const plazaY = 28
  atlas.block(at, 0, plazaY, 0, 42, 48, 48, 2, 14)
  atlas.clockFace(at, 0, plazaY + 26, 24.4, 22, false)
  // Glowing stained-glass lancet arcade beneath the Great Clock.
  for (const ox of [-12, 0, 12]) {
    b.glow.box(at(ox, plazaY + 4, 24.3), 4.6, 12.5, 0.6, amberGlow)
  }

  // Towering Twin Chronometer Bell-Spires flanking the central nave (reaching y ~ 170 m!).
  for (const s of [-1, 1]) {
    atlas.tower(at(s * 28, plazaY, 14), 9.6, 72, 0, 8, 38)
    atlas.clockFace(at, s * 28, plazaY + 54, 23.6, 10.5, true)
    b.glow.rock(at(s * 28, plazaY + 112, 14), 2.0, 3.4, 2.0, amberGlow)
    // Flanking astronomical dome observatories on the lower Citadel wings.
    atlas.tower(at(s * 54, 10, 22), 8.2, 34, 3, 9, 14)
    b.dome(at(s * 54, 44, 22), 8.8, 10.5, verdigris, 5, 12)
    b.glow.rock(at(s * 54, 55.5, 22), 1.4, 2.2, 1.4, cyanGlow)
    // Dramatic flying brass buttress arches bracing the twin spires.
    b.pole(at(s * 44, plazaY + 8, 14), at(s * 28, plazaY + 42, 14), 1.4, brass, 0.7)
  }

  // MONUMENTAL GRAND CELESTIAL ORRERY crowning the Cathedral Sanctuary!
  const orreryCenter = at(0, plazaY + 82, 0)
  // Four gilded cradle pillars supporting the celestial armillary sphere.
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + Math.PI * 0.25
    b.pole(radial(at(0, plazaY + 48, 0), 16, 0, a), radial(orreryCenter, 26, -12, a), 1.35, brassBright, 0.7)
  }
  // Blazing golden celestial sun-core at the heart of the Orrery!
  b.glow.dome(orreryCenter, 8.8, 8.8, sunCore, 5, 14)
  b.glow.dome(orreryCenter, 8.8, -8.8, amberGlow, 5, 14)
  // Three massive concentric GPU-rotating planetary armillary rings!
  orreryRing(b, rotorMat, orreryCenter, 19.5, 1.15, 0.38, 0.16, 0.52, cyanGlow)
  orreryRing(b, rotorMat, orreryCenter, 28.0, 1.35, -0.44, 0.28, -0.34, verdigris)
  orreryRing(b, rotorMat, orreryCenter, 36.5, 1.55, 0.24, -0.36, 0.22, copper)

  // Flanking giant interlocking facade gears framing the base of the Citadel!
  spinningBrassGear(b, rotorMat, at(-46, 36, 36), 14, 1.6, 14, 0.2, 0, 0.35, brass, brassBright)
  spinningBrassGear(b, rotorMat, at(46, 36, 36), 14, 1.6, 14, -0.2, 0, -0.35, copper, brassBright)

  // Flanking terraced sky-citadel satellite colonnades & glowing astrolabe beacon spires.
  for (const s of [-1, 1]) {
    const satP = at(s * 76, 6, 48)
    skyBastion(b, atlas, satP, 18, 5, false)
    atlas.tower(add(satP, 0, 5, 0), 5.6, 38, 0, 8, 22)
    b.glow.rock(add(satP, 0, 67, 0), 1.4, 2.4, 1.4, amberGlow)
    b.pole(at(s * 54, 40, 22), add(satP, 0, 36, 0), 0.38, brassBright)
    // Ornate golden finial needle spires ringing the Cathedral terrace.
    for (const ox of [24, 38]) {
      const sp = at(s * ox, 16, 40)
      b.cone(sp, 1.8, 18, 0.25, brass, 6)
      b.glow.rock(add(sp, 0, 19.2, 0), 0.75, 1.2, 0.75, cyanGlow)
    }
  }
}

// ---------------------------------------------------------------------------
// 5. FULL 4-ACT CLOCKWORK SKY-SANCTUARY BUILDER
// ---------------------------------------------------------------------------
function buildClockwork(b: Landscape) {
  const atlas = new BrassAtlas(clockworkPalette, clockworkGraphics)
  const rotorMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyClockworkLighting(rotorMat, { palette: clockworkPalette, graphics: clockworkGraphics })

  // Helper to place a landmark cleanly outside the whole ride corridor at world distance d.
  const outside = (side: number, d: number, radius: number, extra: number, y: number): P => {
    const p = b.shore(side, d, radius, extra)
    return [p[0], y, p[2]]
  }

  // -------------------------------------------------------------------------
  // ACT 1 (0 - 760 m): Astrolabe Launch Quay, Chronometer Lighthouse & Twin Gears
  // -------------------------------------------------------------------------
  // Hero Opening Landmark: Copper-domed Chronometer Lighthouse Tower visible right in the menu shot!
  const lhPos = outside(1, 142, 22, 24, 34)
  skyBastion(b, atlas, lhPos, 20, 6, true)
  atlas.tower(add(lhPos, 0, 6, 0), 8.2, 46, 0, 8, 12)
  b.dome(add(lhPos, 0, 52, 0), 8.8, 11.5, verdigris, 5, 12)
  atlas.clockFace(basis(lhPos, -0.58), 0, 38, 8.6, 8.6, false)
  b.glow.dome(add(lhPos, 0, 65, 0), 2.8, 3.2, amberGlow, 4, 10)
  b.glow.dome(add(lhPos, 0, 65, 0), 2.8, -3.2, sunCore, 4, 10)
  // Encircling brass observatory gallery ring & glowing navigation lanterns around the lighthouse dome.
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    const lp = radial(add(lhPos, 0, 51, 0), 9.6, 0, a)
    b.pole(lp, add(lp, 0, 3.2, 0), 0.18, brassBright)
    if (i % 2 === 0) b.glow.rock(add(lp, 0, 3.8, 0), 0.65, 0.9, 0.65, cyanGlow)
  }

  // Opening Astrolabe Sky-Ring framing the dramatic first jump out of the Launch Quay!
  astrolabeSkyRing(b, 168, 31, 0.16, -0.14)

  // Two massive GPU-rotating interlocking filigree brass gears flanking the Act 1 canyon!
  const g1Pos = outside(-1, 225, 22, 22, 52)
  skyBastion(b, atlas, [g1Pos[0], 30, g1Pos[2]], 15, 5, true)
  b.pole([g1Pos[0], 34, g1Pos[2]], g1Pos, 1.8, brassDark)
  spinningBrassGear(b, rotorMat, g1Pos, 17.5, 2.0, 14, 0.55, 0.08, 0.38, brass, brassBright)

  const g2Pos = outside(1, 415, 22, 24, 58)
  skyBastion(b, atlas, [g2Pos[0], 34, g2Pos[2]], 16, 5, true)
  b.pole([g2Pos[0], 38, g2Pos[2]], g2Pos, 1.8, brassDark)
  spinningBrassGear(b, rotorMat, g2Pos, 18.5, 2.0, 16, -0.52, -0.06, -0.34, copper, brassBright)

  // Hovering Hero Brass Dirigible Airship with spinning propeller floating above the Act 1 quay!
  const airship1 = outside(-1, 345, 28, 36, 98)
  brassDirigible(b, atlas, rotorMat, airship1, 1.35, 0.34, 2.8)

  // Act 1 terraced floating observatory islets framing the opening double jumps.
  for (const [side, d, y, tile] of [[-1, 92, 42, 1], [1, 565, 52, 2], [-1, 665, 58, 0]] as const) {
    const ip = outside(side, d, 18, 22, y)
    skyBastion(b, atlas, ip, 16, 4.5, false)
    atlas.workshop(basis(add(ip, 0, 4.5, 0), side * -0.55), 14, 11, 13, tile, 5.5, tile === 1 ? 8 : 9, true)
  }
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 2 (760 - 1,560 m): Watchmaker Guild Islands, Pendulum Viaducts & Ornithopters
  // -------------------------------------------------------------------------
  for (const c of clockworkCrossings) {
    clockworkBridge(b, atlas, c.s, c.kind)
  }

  // Tiered Watchmaker Guildhouses perched on floating brass-cored sky-islands along both sides.
  const guildSpecs: Array<[side: number, d: number, extra: number, y: number, tile: number, roof: number]> = [
    [1, 795, 24, 42, 1, 8],
    [-1, 905, 26, 38, 0, 9],
    [1, 1015, 24, 46, 2, 8],
    [-1, 1135, 28, 44, 1, 9],
    [1, 1240, 26, 42, 3, 8],
    [-1, 1345, 24, 48, 0, 8],
    [1, 1485, 28, 56, 2, 9],
  ]
  for (const [side, d, extra, y, tile, roof] of guildSpecs) {
    const gp = outside(side, d, 20, extra, y)
    skyBastion(b, atlas, gp, 17.5, 5, d % 2 === 0)
    const yaw = side < 0 ? -Math.PI * 0.42 : Math.PI * 0.42
    atlas.workshop(basis(add(gp, 0, 5, 0), yaw), 15, 11.5, 14, tile, 5.8, roof, true)
    atlas.tower(add(gp, side * 9, 5, -5), 4.2, 20, 3, roof, 10)
    b.glow.rock(add(gp, side * 9, 36.2, -5), 0.9, 1.4, 0.9, amberGlow)
  }

  // Two monumental spinning canyon gear-wheels flanking the Act 2 double jumps.
  const g3Pos = outside(-1, 1020, 24, 24, 56)
  spinningBrassGear(b, rotorMat, g3Pos, 19.5, 2.2, 16, 0.48, 0.05, 0.32, brass, brassBright)
  const g4Pos = outside(1, 1340, 24, 26, 62)
  spinningBrassGear(b, rotorMat, g4Pos, 18.0, 2.0, 14, -0.45, -0.05, -0.36, copper, brassBright)

  // Mechanical brass Ornithopters gliding through the twilight canyon.
  for (const [side, d, y, bank] of [[-1, 860, 74, 0.22], [1, 1170, 76, -0.25], [-1, 1465, 84, 0.18]] as const) {
    const op = outside(side, d, 14, 18, y)
    ornithopter(b, op, 1.55, side * -0.35, bank)
  }
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 3 (1,560 - 2,380 m): Celestial Armillary Sky-Rings, Observatories & Sky-Armada
  // -------------------------------------------------------------------------
  // Monumental tilted Golden Astrolabe Sky-Rings soaring cleanly around the high double jumps!
  astrolabeSkyRing(b, 1655, 31, 0.22, 0.18)
  astrolabeSkyRing(b, 1848, 30, -0.18, -0.24)
  astrolabeSkyRing(b, 2175, 32, 0.20, -0.18)
  astrolabeSkyRing(b, 2360, 31, -0.22, 0.20)

  // Three distinct moored Brass Sky-Galleon Dirigibles docked at floating sky-spires!
  const armadaSpecs: Array<[side: number, d: number, extra: number, y: number, scale: number, yaw: number]> = [
    [-1, 1630, 36, 106, 1.45, 0.28],
    [1, 1935, 38, 112, 1.55, -0.34],
    [-1, 2245, 36, 108, 1.40, 0.22],
  ]
  for (const [side, d, extra, y, scale, yaw] of armadaSpecs) {
    const ap = outside(side, d, 28, extra, y)
    brassDirigible(b, atlas, null, ap, scale, yaw)
    // Floating mooring dock spire anchored below each Sky-Galleon.
    const dockP: P = [ap[0] + side * 14, y - 34, ap[2] + 10]
    skyBastion(b, atlas, dockP, 14, 4, false)
    atlas.tower(add(dockP, 0, 4, 0), 5.0, 26, 3, 8, 10)
    b.pole(add(dockP, 0, 36, 0), add(ap, 0, -4 * scale, 0), 0.24, brassBright)
  }

  // Astronomical Observatory Domes perched on soaring highland floating islands.
  for (const [side, d, y] of [[1, 1745, 68], [-1, 2065, 74], [1, 2310, 66]] as const) {
    const op = outside(side, d, 22, 26, y)
    skyBastion(b, atlas, op, 19, 5, false, 2)
    atlas.tower(add(op, 0, 5, 0), 9.2, 22, 0, 9, 4)
    b.dome(add(op, 0, 27, 0), 9.6, 11.5, verdigris, 5, 12)
    // Projecting gilded brass refractor telescope barrel aimed at the twilight heavens.
    b.pole(add(op, 0, 34, 0), add(op, -side * 12, 46, -8), 1.5, brassBright, 0.72)
  }

  // Two high-altitude spinning astrolabe gears flanking Act 3.
  spinningBrassGear(b, rotorMat, outside(1, 1820, 24, 30, 96), 19, 2.0, 16, -0.5, 0.14, 0.28, brassBright, copper)
  spinningBrassGear(b, rotorMat, outside(-1, 2150, 24, 30, 94), 19, 2.0, 16, 0.5, -0.14, -0.30, brass, brassBright)
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 4 (2,380 - 3,080+ m): Twin Clockwork Pillars & Grand Celestial Orrery Finale
  // -------------------------------------------------------------------------
  for (const [side, d, y] of [[-1, 2465, 58], [1, 2565, 54], [-1, 2785, 52], [1, 2865, 50]] as const) {
    const tp = outside(side, d, 20, 24, y)
    skyBastion(b, atlas, tp, 16, 5, true)
    atlas.tower(add(tp, 0, 5, 0), 6.2, 30, 2, 8, 16)
    atlas.clockFace(basis(tp, side * -0.45), 0, 24, 6.6, 6.6, side > 0)
    b.glow.rock(add(tp, 0, 52.5, 0), 1.1, 1.8, 1.1, amberGlow)
  }

  // Monumental Astrolabe Sky-Ring framing the final 74 m double glide into the Orrery Cathedral!
  astrolabeSkyRing(b, 2922, 32, 0.14, 0.12)

  // Grand Celestial Orrery & Twin-Spire Chronometer Cathedral symmetrically behind FINISH!
  grandOrreryCathedralFinale(b, atlas, rotorMat)
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // 6. MULTI-BAND DISTANT FLOATING SKY-BASTIONS, BUOYS & SILHOUETTE DEPTH
  // -------------------------------------------------------------------------
  for (let d = 60; d <= b.end + 220; d += 105) {
    for (const side of [-1, 1]) {
      // Near-mid floating celestial brass beacon buoys & ornate sky-arches keeping speed cues rich.
      if (Math.floor(d / 105) % 2 === 1) {
        const bp = outside(side, d + b.rand(-18, 18), 10, b.rand(24, 44), b.rand(36, 76))
        b.cone(add(bp, 0, -9, 0), 0.4, 9, 2.8, copper, 6)
        b.bevelBox(bp, 4.6, 2.2, 4.6, brass, 0.2)
        b.arch(add(bp, 0, 2.2, 0), 3.6, 5.4, 0.7, 1.2, side * 0.4, brassBright, 8)
        b.glow.dome(add(bp, 0, 4.6, 0), 1.15, 1.4, Math.floor(d / 105) % 4 === 1 ? cyanGlow : amberGlow, 3, 8)
      }

      // Mid-far band (85 - 150 m out): terraced floating cliff islands with copper-domed spires.
      const rMid = b.rand(20, 32)
      const yMid = b.rand(32, 74)
      const pMid = outside(side, d + b.rand(-28, 28), rMid, b.rand(72, 130), yMid)
      skyBastion(b, atlas, pMid, rMid, 5, false)
      if (b.rand() > 0.35) {
        atlas.tower(add(pMid, 0, 5, 0), rMid * 0.32, b.rand(18, 36), b.rand() > 0.5 ? 0 : 2, b.rand() > 0.5 ? 8 : 9, b.rand(12, 22))
      } else {
        b.dome(add(pMid, 0, 5, 0), rMid * 0.45, rMid * 0.48, b.rand() > 0.5 ? verdigris : copper, 4, 10)
      }

      // Far horizon band (190 - 310 m out): monumental non-cone sky-viaducts, stepped
      // brass-and-stone bastions, and stratified crag citadels rising from the clouds.
      if (Math.floor(d / 105) % 2 === 0) {
        const kFar = b.rand(0.92, 1.38)
        const pFar = outside(side, d + b.rand(-45, 45), 48 * kFar, b.rand(185, 285), 0)
        const kind = (Math.floor(d / 210) + (side > 0 ? 1 : 0)) % 3
        horizonMonument(b, atlas, pFar, kFar, kind)
      }
    }
    if (Math.floor(d / 105) % 10 === 9) {
      b.section()
      atlas.flush(b)
    }
  }
  b.section()
  atlas.flush(b)
}

const clockworkSurfaceFragment = /* glsl */`
  float stoneFace = smoothstep(0.02, 0.22, color.r + color.g - color.b * 1.4);
  float masonry = abs(fract(pos.y * 0.32 + coarse * 0.14) - 0.5);
  color *= 1.0 - stoneFace * (1.0 - smoothstep(0.02, 0.08, masonry)) * 0.14;
  color *= 1.0 + 0.14 * (coarse - 0.5);
  float warmGlow = exp(-max(0.0, pos.y - 4.0) * 0.08);
  color += vec3(0.09, 0.055, 0.015) * warmGlow;
`

export const clockworkWorld: MapWorld = {
  palette: clockworkPalette,
  fogDensity: 0.0020,
  shadowOffset: [-185, 255, -130],
  sky: { custom: buildCelestialSky },
  water: { reflections: false, custom: buildCloudAbyss },
  track: { customDeck: buildWatchDeck, gateColor: 0x3b2a1e },
  particles: { kind: 'fireflies', tint: 0xffdf8a, count: 170 },
  camera: {
    landscape: { position: [-16, 15, 22], pitch: -0.17, yaw: -0.22, narrowX: 9, narrowYaw: -0.32, mirrorByBank: false, absoluteY: false },
    portrait: { position: [-13, 18, 34], yaw: -0.14 },
  },
  graphics: clockworkGraphics,
  surfaceFinish(material, _course, grain) {
    applyClockworkLighting(material, {
      palette: clockworkPalette,
      graphics: clockworkGraphics,
      grain,
      surfaceKey: 'clockwork-stone',
      surfaceFragment: clockworkSurfaceFragment,
    })
  },
  buildScenery: buildClockwork,
}
