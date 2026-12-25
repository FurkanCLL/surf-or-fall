import {
  BackSide, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry,
} from 'three'
import { point } from '../../game/types'
import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type {
  GraphicsConfig, MapWorld, Palette, SkyBuildContext, TrackDeckContext, WaterBuildContext,
} from '../../world/types'
import { BrassAtlas, applyClockworkLighting, type At } from './brassAtlas'
import { clockworkCrossings } from './course'

// Warm burnished brass, antique bronze, oxidized verdigris, mahogany, and glowing forge light.
const BRASS = 0xd9a84c
const BRASS_HI = 0xf2ca72
const BRASS_DK = 0x8f6326
const BRONZE = 0x563922
const IRON = 0x262936
const IRON_LT = 0x3b4052
const COPPER = 0xb9683d
const VERDIGRIS = 0x3f8f82
const VERDIGRIS_DK = 0x2c6860
const STONE_DK = 0x8d795f
const MAHOGANY = 0x5a301f
const CREAM = 0xf0e0c0
const CRIMSON = 0xa63932
const AMBER_GLOW = 0xffbd5c
const FORGE_GLOW = 0xff822e
const CYAN_GLOW = 0x6ae4f0

const TRACK_RENDER_ORDER = -10

const clockworkPalette: Palette = {
  zenith: 0x162958,
  horizon: 0xf4ae68,
  haze: 0xc9966a,
  light: 0xffe3a8,
  deep: 0x1a130d,
  shoal: 0xd99b3a,
  accent: 0xd99b32,
  pad: 0x2de6de,
  dark: false,
  elevation: 0.21,
  azimuth: -0.22,
}

const clockworkGraphics: GraphicsConfig = {
  exposure: 1.05,
  bloomStrength: 0.24,
  bloomThreshold: 0.80,
  bloomRadius: 1.0,
  sunScatter: 0.40,
  wrapDiffuse: 0.44,
  aoStrength: 0.26,
  vignette: 0.14,
  warmShadow: 0.28,
}

const atRot = (base: P, yaw: number): At => {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => [base[0] + x * c - z * s, base[1] + y, base[2] + x * s + z * c]
}

// Oriented architectural trim box anchored at base centre inside local basis `at`.
function rotBox(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
  const hw = w * 0.5, hd = d * 0.5
  const a = at(x - hw, y, z - hd), c = at(x + hw, y, z - hd)
  const e = at(x + hw, y, z + hd), f = at(x - hw, y, z + hd)
  const up = (v: P) => add(v, 0, h, 0)
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, up(v), up(u), tint, 0.78, 1.05)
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

    // Royal twilight-sapphire upper heavens melting into warm copper-amber horizon.
    vec3 roseCopper = vec3(0.74, 0.44, 0.40);
    vec3 twilight = mix(horizon, roseCopper, smoothstep(-0.02, 0.22, y));
    vec3 sky = mix(twilight, zenith, smoothstep(0.14, 0.58, y));
    sky = mix(sky, zenith * 0.52, smoothstep(0.54, 0.96, y));
    sky += glow * warm * 0.34;

    // Engraved golden celestial astrolabe meridian arcs & subtle twilight starfield.
    if (y > 0.10) {
      float upper = smoothstep(0.10, 0.42, y);
      vec2 starGrid = vec2(angle * 190.0, y * 190.0);
      float st = step(0.991, noise(floor(starGrid))) * (1.0 - smoothstep(0.04, 0.26, length(fract(starGrid) - 0.5)));
      sky += vec3(1.0, 0.92, 0.72) * st * upper * 0.75;

      float lonLine = 1.0 - smoothstep(0.002, 0.007, abs(fract(angle * 1.90986 + 0.5) - 0.5));
      float latLine = 1.0 - smoothstep(0.002, 0.006, abs(fract(y * 5.0) - 0.5));
      float ecliptic = 1.0 - smoothstep(0.003, 0.009, abs(y - (0.38 + 0.14 * sin(angle * 2.0 + 0.4))));
      float astrolabe = max(max(lonLine * 0.35, latLine * 0.30), ecliptic * 0.75);
      sky += vec3(0.98, 0.80, 0.42) * astrolabe * upper * 0.24;
    }

    // Radiant golden eclipse-sun with glowing atmospheric corona & subtle rays.
    float sunAng = atan(d.y - sun.y, d.x - sun.x);
    float rays = smoothstep(0.2, 0.95, 0.5 + 0.5 * sin(sunAng * 12.0 + t * 0.05));
    sky += glow * rays * exp(-dist * 4.0) * 0.18;
    sky += glow * (0.015 / (0.036 + dist) + 0.34 * exp(-dist * 11.0));
    float coronaRing = exp(-abs(dist - 0.054) * 52.0);
    sky += vec3(1.0, 0.88, 0.52) * coronaRing * 0.45;
    sky += vec3(1.0, 0.96, 0.82) * smoothstep(0.038, 0.012, dist);

    // Sunlit copper-and-gold twilight cloud bands across the mid-sky.
    if (y > 0.01) {
      vec2 uv = d.xz / (y + 0.26) * 0.85 + vec2(t * 0.007 + seed * 0.03, -t * 0.003);
      float wisp = fbm(uv * 1.35);
      float mask = smoothstep(0.46, 0.76, wisp) * smoothstep(0.01, 0.14, y) * smoothstep(0.76, 0.24, y);
      if (mask > 0.001) {
        vec3 cloudShade = vec3(0.32, 0.24, 0.34);
        vec3 cloudGold = mix(vec3(0.96, 0.72, 0.46), vec3(1.0, 0.94, 0.74), warm * 0.7 + smoothstep(0.06, 0.24, y) * 0.3);
        vec3 cCol = mix(cloudShade, cloudGold, smoothstep(0.42, 0.72, wisp + warm * 0.25));
        sky = mix(sky, cCol, mask * 0.78);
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
// 2. SOLID DARK-BRONZE & BURNISHED-BRASS MECHANICAL UNDERCITY FLOOR
//    (Zero wavy blue water or cloud swirls: crisp riveted girder bays, sharp
//    counter-rotating watch-movement gear wells, and pulsing amber foundry grates.)
// ---------------------------------------------------------------------------
const mechanicalFloorFragment = /* glsl */`
  uniform float t;
  uniform vec3 haze, sun;
  varying vec3 world;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 toCam = world - cameraPosition;
    float dist = length(toCam);
    if (dist >= 720.0) {
      gl_FragColor = vec4(haze, 1.0);
      #include <colorspace_fragment>
      return;
    }

    vec2 p = world.xz;

    // Heavy structural dark-iron/bronze girder grid (46 m bays) + riveted sub-plates (15.33 m).
    vec2 bayId = floor(p / 46.0);
    vec2 bayUv = fract(p / 46.0) - 0.5;
    vec2 bayAbs = abs(bayUv);
    float girder = smoothstep(0.452, 0.474, max(bayAbs.x, bayAbs.y));
    float girderInner = smoothstep(0.422, 0.444, max(bayAbs.x, bayAbs.y)) - girder;

    vec2 subUv = abs(fract(p / 15.3333) - 0.5);
    float seam = smoothstep(0.474, 0.494, max(subUv.x, subUv.y));
    vec2 rivetGrid = abs(fract(p / 3.8333) - 0.5);
    float rivet = (1.0 - smoothstep(0.08, 0.16, length(rivetGrid))) * girderInner;

    // Base metallic deck plates: oil-rubbed dark espresso bronze and cast iron.
    float tileRnd = hash21(bayId);
    vec3 darkIron = vec3(0.052, 0.044, 0.040);
    vec3 oilBronze = vec3(0.115, 0.078, 0.046);
    vec3 burnishedBrass = vec3(0.46, 0.31, 0.12);
    vec3 brightGold = vec3(0.74, 0.53, 0.21);

    vec3 col = mix(darkIron, oilBronze, 0.36 + 0.48 * tileRnd);
    col = mix(col, vec3(0.028, 0.022, 0.019), seam * 0.78);

    // Recessed watch-movement circular gear well inside each 46 m bay.
    float r = length(bayUv);
    float ang = atan(bayUv.y, bayUv.x);
    float baySpin = (mod(bayId.x + bayId.y, 2.0) < 0.5 ? 1.0 : -1.0) * t * (0.14 + 0.10 * tileRnd);

    float wellRim = smoothstep(0.398, 0.376, r) * smoothstep(0.324, 0.346, r);
    float insideWell = smoothstep(0.346, 0.324, r);
    float wellPit = smoothstep(0.336, 0.10, r);

    // Deep dark machinery shaft inside the circular well.
    col = mix(col, vec3(0.024, 0.018, 0.015), insideWell * 0.92);

    // Warm molten-copper foundry furnace grates glowing up from deep mechanical pits.
    float isForge = step(0.42, hash21(bayId + 19.3));
    float grateBars = smoothstep(0.36, 0.58, abs(sin(bayUv.x * 58.0))) *
                      smoothstep(0.32, 0.54, abs(sin(bayUv.y * 58.0)));
    float pulse = 0.84 + 0.16 * sin(t * 1.45 + tileRnd * 6.283);
    vec3 forgeLight = vec3(0.92, 0.36, 0.08) * pulse;
    col += forgeLight * isForge * insideWell * grateBars * (0.45 + 0.55 * wellPit);

    // Crisp counter-rotating gilded brass gear ring & spokes inside each well.
    float teeth = step(0.0, sin((ang + baySpin) * 20.0));
    float outerR = 0.304 + 0.026 * teeth;
    float gearBody = smoothstep(outerR + 0.008, outerR - 0.006, r) * smoothstep(0.184, 0.20, r);
    float spokes = smoothstep(0.14, 0.085, abs(sin((ang + baySpin) * 3.0))) *
                   smoothstep(0.21, 0.19, r) * smoothstep(0.065, 0.08, r);
    float hub = smoothstep(0.095, 0.08, r);
    float jewel = smoothstep(0.042, 0.03, r);
    float brushed = 0.82 + 0.18 * sin(ang * 2.0 + 0.9);
    vec3 gearCol = mix(burnishedBrass, brightGold, 0.48 * brushed);
    float gearMask = clamp(gearBody + spokes + hub, 0.0, 1.0);
    col = mix(col, gearCol, gearMask * 0.94);
    col = mix(col, vec3(0.96, 0.36, 0.14), jewel * 0.92);

    // Macro gilded watch-bridge ring spanning 92 m x 92 m super-bays.
    vec2 bigUv = fract(p / 92.0) - 0.5;
    float bigR = length(bigUv);
    float bigAng = atan(bigUv.y, bigUv.x);
    float bigTeeth = step(0.0, sin((bigAng - t * 0.07) * 32.0));
    float bigRing = smoothstep(0.452 + 0.016 * bigTeeth, 0.436 + 0.016 * bigTeeth, bigR) *
                    smoothstep(0.392, 0.408, bigR);
    col = mix(col, brightGold * 0.88, bigRing * 0.68);

    // Beveled bronze well rim and structural steel girders with golden rivets.
    col = mix(col, burnishedBrass * 0.84, wellRim * 0.86);
    col = mix(col, vec3(0.20, 0.145, 0.095), girder * 0.90);
    col = mix(col, burnishedBrass * 0.74, girderInner * 0.56);
    col = mix(col, brightGold, rivet * 0.78);

    // Warm foundry amber glow seams along girder vent slits.
    float ventSlit = smoothstep(0.460, 0.469, bayAbs.x) * (1.0 - smoothstep(0.469, 0.478, bayAbs.x)) *
                     smoothstep(0.34, 0.24, bayAbs.y);
    col += vec3(0.95, 0.46, 0.12) * ventSlit * 0.38 * pulse;

    // Warm metallic brass specular sheen toward the sunset light.
    vec3 viewDir = normalize(-toCam);
    vec3 halfVec = normalize(normalize(sun) + viewDir);
    float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), halfVec), 0.0), 22.0);
    col += vec3(0.54, 0.36, 0.14) * spec * (0.28 + 0.72 * max(gearMask, bigRing));

    // Blend cleanly into warm golden-bronze twilight mist at distance.
    float fog = smoothstep(230.0, 680.0, dist);
    col = mix(col, haze, fog);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

function buildMechanicalFloor({ course, style, sun }: WaterBuildContext) {
  const group = new Group()
  const end = course.frame(course.length)
  const geo = new PlaneGeometry(5600, 6600)
  geo.rotateX(-Math.PI * 0.5)
  const mat = new ShaderMaterial({
    uniforms: {
      haze: { value: new Color(style.haze) },
      sun: { value: sun },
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
    fragmentShader: mechanicalFloorFragment,
  })
  const plane = new Mesh(geo, mat)
  plane.name = 'Clockwork mechanical floor'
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

    float seam = max(band(tileS, 0.017), band(tileU, 0.011));
    paint = mix(paint, ink, 0.38 * seam);
    if (depth < 31.0) {
      float rivet = length(vec2(tileS - 0.15, tileU - 0.15));
      paint = mix(paint, roseGold, 0.65 * band(rivet, 0.036) * (1.0 - smoothstep(8.0, 30.0, depth)));
      float tick = band(tiles(s, 1.5), 0.055) * band(edge - 0.215, 0.018) * (1.0 - smoothstep(10.0, 30.0, depth));
      paint = mix(paint, roseGold, 0.78 * tick);
    }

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

    if (gap < 22.0) {
      float extended = lip.z * step(lip.y, lip.x);
      vec3 launch = mix(vec3(0.24, 0.86, 0.88), vec3(1.0, 0.68, 0.06), extended);
      float lipBand = max(band(gap - 0.7, 0.7), extended * band(gap - 4.1, 0.85));
      paint = mix(paint, ink, lipBand);
      paint = mix(paint, launch, lipBand * band(tiles(u * 12.0 + s * 0.6, 2.0), 0.53));
      paint = mix(paint, launch, max(band(gap - 1.6, 0.11), extended * band(gap - 5.3, 0.14)));
      paint = mix(paint, launch, extended * band(edge - 0.108, 0.052) * band(gap - 9.0, 9.0));
    }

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

  const cGold = new Color(BRASS_HI)
  const cBrass = new Color(BRASS)
  const cWood = new Color(MAHOGANY)
  const cCopper = new Color(COPPER)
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
// 4. CLOCKWORK CANYON METROPOLIS & INTERLOCKING GEAR ARCHITECTURE
// ---------------------------------------------------------------------------

// Single merged GPU-spinning toothed brass gear wheel (noShadow, 1 draw batch).
function spinningBrassGear(
  b: Landscape,
  center: P,
  outerR: number,
  thickness: number,
  teeth: number,
  spokes: number,
  yaw: number,
  speed: number,
  color: number,
  mat: MeshLambertMaterial,
  tiltX = 0,
  tiltZ = 0,
) {
  const xyz: number[] = []
  const rgb: number[] = []
  const baseC = new Color(color)
  const darkC = new Color(BRONZE)
  const hiC = new Color(BRASS_HI)
  const pushTri = (a: P, bPt: P, cPt: P, tint: Color, l0 = 1, l1 = l0, l2 = l0) => {
    xyz.push(a[0], a[1], a[2], bPt[0], bPt[1], bPt[2], cPt[0], cPt[1], cPt[2])
    rgb.push(
      tint.r * l0, tint.g * l0, tint.b * l0,
      tint.r * l1, tint.g * l1, tint.b * l1,
      tint.r * l2, tint.g * l2, tint.b * l2,
    )
  }
  const pushQuad = (a: P, bPt: P, cPt: P, dPt: P, tint: Color, lo = 0.86, hi = 1.06) => {
    pushTri(a, bPt, dPt, tint, lo, lo, hi)
    pushTri(dPt, bPt, cPt, tint, hi, lo, hi)
  }

  const hz = thickness * 0.5
  const rimOut = outerR * 0.87
  const rimIn = outerR * 0.67
  const hubR = outerR * 0.25
  const segs = Math.max(12, teeth)

  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs
    const a1 = (i + 1) * TAU / segs
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)

    const ro0f: P = [c0 * rimOut, s0 * rimOut, hz]
    const ro1f: P = [c1 * rimOut, s1 * rimOut, hz]
    const ri0f: P = [c0 * rimIn, s0 * rimIn, hz]
    const ri1f: P = [c1 * rimIn, s1 * rimIn, hz]
    const ro0b: P = [c0 * rimOut, s0 * rimOut, -hz]
    const ro1b: P = [c1 * rimOut, s1 * rimOut, -hz]
    const ri0b: P = [c0 * rimIn, s0 * rimIn, -hz]
    const ri1b: P = [c1 * rimIn, s1 * rimIn, -hz]

    pushQuad(ri0f, ri1f, ro1f, ro0f, baseC, 0.90, 1.12)
    pushQuad(ro0b, ro1b, ri1b, ri0b, baseC, 0.82, 1.02)
    pushQuad(ro0b, ro0f, ro1f, ro1b, hiC, 0.88, 1.10)
    pushQuad(ri0f, ri0b, ri1b, ri1f, darkC, 0.72, 0.92)

    const tA0 = a0 + (a1 - a0) * 0.18
    const tA1 = a0 + (a1 - a0) * 0.72
    const tc0 = Math.cos(tA0), ts0 = Math.sin(tA0)
    const tc1 = Math.cos(tA1), ts1 = Math.sin(tA1)
    const p0f: P = [tc0 * rimOut, ts0 * rimOut, hz * 0.94]
    const p1f: P = [tc1 * rimOut, ts1 * rimOut, hz * 0.94]
    const p2f: P = [tc1 * outerR, ts1 * outerR, hz * 0.82]
    const p3f: P = [tc0 * outerR, ts0 * outerR, hz * 0.82]
    const p0b: P = [tc0 * rimOut, ts0 * rimOut, -hz * 0.94]
    const p1b: P = [tc1 * rimOut, ts1 * rimOut, -hz * 0.94]
    const p2b: P = [tc1 * outerR, ts1 * outerR, -hz * 0.82]
    const p3b: P = [tc0 * outerR, ts0 * outerR, -hz * 0.82]
    pushQuad(p0f, p1f, p2f, p3f, hiC, 0.92, 1.16)
    pushQuad(p3b, p2b, p1b, p0b, baseC, 0.80, 1.04)
    pushQuad(p3b, p3f, p2f, p2b, hiC, 0.96, 1.18)
    pushQuad(p0b, p0f, p3f, p3b, darkC, 0.82, 1.02)
    pushQuad(p1f, p1b, p2b, p2f, darkC, 0.82, 1.02)

    const h0f: P = [c0 * hubR, s0 * hubR, hz * 1.24]
    const h1f: P = [c1 * hubR, s1 * hubR, hz * 1.24]
    const h0b: P = [c0 * hubR, s0 * hubR, -hz * 1.24]
    const h1b: P = [c1 * hubR, s1 * hubR, -hz * 1.24]
    pushTri([0, 0, hz * 1.38], h0f, h1f, hiC, 1.16, 0.96, 0.96)
    pushTri([0, 0, -hz * 1.38], h1b, h0b, darkC, 0.92, 0.80, 0.80)
    pushQuad(h0b, h0f, h1f, h1b, darkC, 0.82, 1.02)
  }

  const spokeW = outerR * 0.085
  for (let i = 0; i < spokes; i++) {
    const a = i * TAU / spokes
    const ca = Math.cos(a), sa = Math.sin(a)
    const px = -sa * spokeW, py = ca * spokeW
    const x0 = ca * hubR * 0.85, y0 = sa * hubR * 0.85
    const x1 = ca * (rimIn + outerR * 0.04), y1 = sa * (rimIn + outerR * 0.04)
    const a0f: P = [x0 - px, y0 - py, hz * 0.72], a1f: P = [x0 + px, y0 + py, hz * 0.72]
    const b1f: P = [x1 + px * 0.72, y1 + py * 0.72, hz * 0.72], b0f: P = [x1 - px * 0.72, y1 - py * 0.72, hz * 0.72]
    const a0b: P = [x0 - px, y0 - py, -hz * 0.72], a1b: P = [x0 + px, y0 + py, -hz * 0.72]
    const b1b: P = [x1 + px * 0.72, y1 + py * 0.72, -hz * 0.72], b0b: P = [x1 - px * 0.72, y1 - py * 0.72, -hz * 0.72]
    pushQuad(a0f, a1f, b1f, b0f, baseC, 0.86, 1.08)
    pushQuad(b0b, b1b, a1b, a0b, baseC, 0.78, 0.98)
    pushQuad(a0b, a0f, b0f, b0b, darkC, 0.78, 0.96)
    pushQuad(a1f, a1b, b1b, b1f, darkC, 0.78, 0.96)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, mat)
  mesh.name = 'Spinning brass gear'
  mesh.position.set(center[0], center[1], center[2])
  mesh.rotation.set(tiltX, yaw, tiltZ)
  mesh.userData.noShadow = true
  const baseAngle = b.rand(0, TAU)
  const spin = (time: number) => { mesh.rotation.z = baseAngle + time * speed }
  mesh.userData.spin = spin
  b.group.add(mesh)
  b.animate({ target: mesh, update: spin })
}

// Bake sculpted brass wall gear reliefs directly onto canyon piers (0 extra draws).
function wallGearRelief(
  b: Landscape,
  at: At,
  x: number,
  y: number,
  z: number,
  radius: number,
  thickness: number,
  teeth: number,
  color: number,
) {
  const rimOut = radius * 0.88
  const rimIn = radius * 0.66
  const hubR = radius * 0.24
  for (let i = 0; i < teeth; i++) {
    const a0 = i * TAU / teeth
    const a1 = (i + 1) * TAU / teeth
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)
    const ro0 = at(x + c0 * rimOut, y + s0 * rimOut, z + thickness)
    const ro1 = at(x + c1 * rimOut, y + s1 * rimOut, z + thickness)
    const ri0 = at(x + c0 * rimIn, y + s0 * rimIn, z + thickness)
    const ri1 = at(x + c1 * rimIn, y + s1 * rimIn, z + thickness)
    b.quad(ri0, ri1, ro1, ro0, color, 0.86, 1.12)

    const b0 = at(x + c0 * rimOut, y + s0 * rimOut, z)
    const b1 = at(x + c1 * rimOut, y + s1 * rimOut, z)
    b.quad(b0, b1, ro1, ro0, BRONZE, 0.74, 0.96)

    const t0 = a0 + (a1 - a0) * 0.22
    const t1 = a0 + (a1 - a0) * 0.74
    const p0 = at(x + Math.cos(t0) * rimOut, y + Math.sin(t0) * rimOut, z + thickness * 0.92)
    const p1 = at(x + Math.cos(t1) * rimOut, y + Math.sin(t1) * rimOut, z + thickness * 0.92)
    const p2 = at(x + Math.cos(t1) * radius, y + Math.sin(t1) * radius, z + thickness * 0.82)
    const p3 = at(x + Math.cos(t0) * radius, y + Math.sin(t0) * radius, z + thickness * 0.82)
    b.quad(p0, p1, p2, p3, BRASS_HI, 0.90, 1.16)

    const h0 = at(x + c0 * hubR, y + s0 * hubR, z + thickness * 1.15)
    const h1 = at(x + c1 * hubR, y + s1 * hubR, z + thickness * 1.15)
    b.tri(at(x, y, z + thickness * 1.35), h0, h1, BRASS_HI, 1.16, 0.92, 0.92)
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + 0.35
    const ca = Math.cos(a), sa = Math.sin(a)
    const sw = radius * 0.09
    const px = -sa * sw, py = ca * sw
    const s0 = at(x + ca * hubR - px, y + sa * hubR - py, z + thickness * 0.8)
    const s1 = at(x + ca * hubR + px, y + sa * hubR + py, z + thickness * 0.8)
    const e1 = at(x + ca * rimIn + px * 0.8, y + sa * rimIn + py * 0.8, z + thickness * 0.8)
    const e0 = at(x + ca * rimIn - px * 0.8, y + sa * rimIn - py * 0.8, z + thickness * 0.8)
    b.quad(s0, s1, e1, e0, color, 0.84, 1.04)
  }
}

// GPU-spinning golden celestial orrery ring for the Grand Finale Cathedral plaza.
function orreryRing(
  b: Landscape,
  center: P,
  radius: number,
  tube: number,
  tiltX: number,
  tiltZ: number,
  speed: number,
  color: number,
  mat: MeshLambertMaterial,
) {
  const xyz: number[] = []
  const rgb: number[] = []
  const baseC = new Color(color)
  const hiC = new Color(BRASS_HI)
  const pushQuad = (a: P, bPt: P, cPt: P, dPt: P, tint: Color, lo = 0.86, hi = 1.14) => {
    xyz.push(a[0], a[1], a[2], bPt[0], bPt[1], bPt[2], dPt[0], dPt[1], dPt[2])
    rgb.push(tint.r * lo, tint.g * lo, tint.b * lo, tint.r * lo, tint.g * lo, tint.b * lo, tint.r * hi, tint.g * hi, tint.b * hi)
    xyz.push(dPt[0], dPt[1], dPt[2], bPt[0], bPt[1], bPt[2], cPt[0], cPt[1], cPt[2])
    rgb.push(tint.r * hi, tint.g * hi, tint.b * hi, tint.r * lo, tint.g * lo, tint.b * lo, tint.r * hi, tint.g * hi, tint.b * hi)
  }
  const segs = 28
  const rIn = radius - tube
  const rOut = radius + tube
  const hy = tube * 0.65
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs
    const a1 = (i + 1) * TAU / segs
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)
    const io0: P = [c0 * rIn, hy, s0 * rIn], io1: P = [c1 * rIn, hy, s1 * rIn]
    const oo0: P = [c0 * rOut, hy, s0 * rOut], oo1: P = [c1 * rOut, hy, s1 * rOut]
    const ib0: P = [c0 * rIn, -hy, s0 * rIn], ib1: P = [c1 * rIn, -hy, s1 * rIn]
    const ob0: P = [c0 * rOut, -hy, s0 * rOut], ob1: P = [c1 * rOut, -hy, s1 * rOut]
    pushQuad(io0, io1, oo1, oo0, hiC, 0.94, 1.18)
    pushQuad(ob0, ob1, ib1, ib0, baseC, 0.78, 1.00)
    pushQuad(ob0, oo0, oo1, ob1, hiC, 0.88, 1.14)
    pushQuad(io0, ib0, ib1, io1, baseC, 0.76, 0.98)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, mat)
  mesh.name = 'Celestial orrery ring'
  mesh.position.set(center[0], center[1], center[2])
  mesh.rotation.set(tiltX, 0, tiltZ)
  mesh.userData.noShadow = true
  const baseAngle = b.rand(0, TAU)
  const spin = (time: number) => { mesh.rotation.y = baseAngle + time * speed }
  mesh.userData.spin = spin
  b.group.add(mesh)
  b.animate({ target: mesh, update: spin })
}

// Ribbed copper/verdigris observatory cupola with glowing lantern collar and spire finial.
function observatoryDome(b: Landscape, p: P, r: number, domeColor: number, trimColor = BRASS_HI, glowRing = true) {
  const segs = 10
  b.cone(p, r * 1.02, r * 0.28, r * 0.98, trimColor, segs)
  const baseY = r * 0.26
  const rings: Array<[number, number]> = [
    [1.0, 0.0],
    [0.92, 0.34],
    [0.70, 0.68],
    [0.36, 0.92],
  ]
  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const [r0, h0] = rings[rIdx]
    const [r1, h1] = rings[rIdx + 1]
    for (let i = 0; i < segs; i++) {
      const a0 = i * TAU / segs
      const a1 = (i + 1) * TAU / segs
      const p0 = radial(p, r * r0, baseY + r * h0, a0)
      const p1 = radial(p, r * r0, baseY + r * h0, a1)
      const q1 = radial(p, r * r1, baseY + r * h1, a1)
      const q0 = radial(p, r * r1, baseY + r * h1, a0)
      b.quad(p0, p1, q1, q0, domeColor, 0.80 + rIdx * 0.08, 0.96 + rIdx * 0.08)
    }
  }
  const topP = add(p, 0, baseY + r * 0.90, 0)
  b.cone(topP, r * 0.36, r * 0.24, r * 0.14, trimColor, 8)
  if (glowRing) {
    b.glow.cone(add(topP, 0, r * 0.05, 0), r * 0.26, r * 0.14, r * 0.24, AMBER_GLOW, 8, 0, 0, false)
  }
  b.cone(add(topP, 0, r * 0.22, 0), r * 0.12, r * 0.68, 0, BRASS_HI, 6)
}

// Riveted copper foundry smokestack with brass tension bands and warm glowing flue rim.
function copperSmokestack(b: Landscape, p: P, r: number, h: number) {
  b.cone(p, r * 1.38, h * 0.20, r * 1.06, IRON, 8)
  b.cone(add(p, 0, h * 0.19, 0), r * 1.06, h * 0.72, r * 0.72, COPPER, 8)
  for (const frac of [0.36, 0.60, 0.82]) {
    const rr = r * (1.06 - (frac - 0.19) * 0.44)
    b.cone(add(p, 0, h * frac, 0), rr * 1.12, 1.3, rr * 1.12, BRASS, 8)
  }
  b.cone(add(p, 0, h * 0.90, 0), r * 0.74, h * 0.10, r * 1.02, IRON_LT, 8)
  b.glow.cone(add(p, 0, h * 0.98, 0), r * 0.68, 1.1, r * 0.42, FORGE_GLOW, 8)
}

// Multi-story Victorian steampunk building sitting solidly on a masonry terrace at `p`.
function steampunkWorkshopBlock(
  b: Landscape,
  atlas: BrassAtlas,
  p: P,
  yaw: number,
  w: number,
  d: number,
  h: number,
  wallTile: number,
  roofTile: number,
  clockFront: boolean,
  hasDome: boolean,
  hasChimney: boolean,
) {
  const at = atRot(p, yaw)
  rotBox(b, at, 0, -1.6, 0, w + 1.4, 2.2, d + 1.4, STONE_DK)
  const rise = Math.min(w, d) * 0.36
  atlas.workshop(at, w, d, h, wallTile, rise, roofTile, clockFront)

  const wy = h * 0.54
  const hw = w * 0.5, hd = d * 0.5
  b.glow.quad(
    at(-hw * 0.56, wy - 1.5, hd + 0.14),
    at(-hw * 0.24, wy - 1.5, hd + 0.14),
    at(-hw * 0.24, wy + 1.8, hd + 0.14),
    at(-hw * 0.56, wy + 1.8, hd + 0.14),
    AMBER_GLOW,
    1.15,
  )
  b.glow.quad(
    at(hw * 0.24, wy - 1.5, hd + 0.14),
    at(hw * 0.56, wy - 1.5, hd + 0.14),
    at(hw * 0.56, wy + 1.8, hd + 0.14),
    at(hw * 0.24, wy + 1.8, hd + 0.14),
    AMBER_GLOW,
    1.15,
  )
  b.quad(
    at(-hw - 1.0, h + rise, -0.35),
    at(hw + 1.0, h + rise, -0.35),
    at(hw + 1.0, h + rise + 0.9, 0.35),
    at(-hw - 1.0, h + rise + 0.9, 0.35),
    BRASS_HI,
    0.92,
    1.15,
  )

  // Ornate brass roof cornice, window trim ledges, and rooftop dormer cupola.
  rotBox(b, at, 0, h - 0.5, hd + 0.35, w + 1.0, 1.1, 0.9, BRASS)
  rotBox(b, at, 0, wy - 2.0, hd + 0.32, w * 0.84, 0.7, 0.7, BRONZE)
  b.arch(at(0, h * 0.14, hd + 0.35), Math.min(4.2, w * 0.34), Math.min(5.2, h * 0.42), 0.75, 0.9, -yaw, BRASS_DK, 6)
  b.glow.quad(
    at(-Math.min(1.6, w * 0.13), h * 0.16, hd + 0.20),
    at(Math.min(1.6, w * 0.13), h * 0.16, hd + 0.20),
    at(Math.min(1.6, w * 0.13), h * 0.44, hd + 0.20),
    at(-Math.min(1.6, w * 0.13), h * 0.44, hd + 0.20),
    AMBER_GLOW,
    1.18,
  )

  if (hasDome) {
    observatoryDome(b, at(hw * 0.28, h + rise * 0.45, -hd * 0.18), Math.min(w, d) * 0.28, VERDIGRIS, BRASS_HI, true)
  }
  if (hasChimney) {
    copperSmokestack(b, at(-hw * 0.36, h * 0.78, -hd * 0.28), 1.45, 11 + b.rand(0, 6))
  }
}

// Towering Roman-numeral clock tower anchored solidly onto a terrace or mechanical floor.
function clockTower(
  b: Landscape,
  atlas: BrassAtlas,
  p: P,
  yaw: number,
  w: number,
  h: number,
  wallTile: number,
  cyanDial: boolean,
) {
  const at = atRot(p, yaw)
  atlas.tallBlock(at, 0, 0, 0, w * 1.18, h * 0.26, w * 1.18, 10, 18, 6)
  atlas.tallBlock(at, 0, h * 0.25, 0, w, h * 0.75, w, wallTile, 18, 14)

  const hw = w * 0.5
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      rotBox(b, at, sx * hw, h * 0.25, sz * hw, 1.6, h * 0.76, 1.6, BRASS_DK)
    }
  }

  const dialSz = w * 0.74
  const dialY = h * 0.80
  atlas.clockFace(at, 0, dialY, hw + 0.22, dialSz, cyanDial)
  atlas.clockFace(atRot(p, yaw + Math.PI), 0, dialY, hw + 0.22, dialSz, cyanDial)
  atlas.clockFace(atRot(p, yaw + Math.PI * 0.5), 0, dialY, hw + 0.22, dialSz, cyanDial)
  atlas.clockFace(atRot(p, yaw - Math.PI * 0.5), 0, dialY, hw + 0.22, dialSz, cyanDial)

  rotBox(b, at, 0, h - 0.8, 0, w * 1.24, 2.6, w * 1.24, BRASS)
  const belfryBase = add(p, 0, h + 1.6, 0)
  b.glow.cone(belfryBase, w * 0.42, 6.2, w * 0.38, cyanDial ? CYAN_GLOW : AMBER_GLOW, 8, 0, 0, false)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      rotBox(b, at, sx * w * 0.38, h + 1.6, sz * w * 0.38, 1.3, 6.5, 1.3, BRONZE)
    }
  }
  atlas.tower(add(p, 0, h + 7.8, 0), w * 0.54, 4.5, 6, 8, 16 + w * 0.65)
  b.cone(add(p, 0, h + 26 + w * 0.65, 0), 0.7, 7.5, 0, BRASS_HI, 6)
}

// Row 1: Continuous inner canyon viaduct retaining wall rising from y = -2 up to wallH,
// crowned with Victorian workshops, glowing canyon streetlamps, steam pipes & wall gears.
function canyonViaductWall(
  b: Landscape,
  atlas: BrassAtlas,
  p: P,
  side: number,
  w: number,
  d: number,
  wallH: number,
  seedIdx: number,
) {
  // Orient local +Z inward toward the track canyon (side > 0 points -X; side < 0 points +X).
  const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
  const at = atRot(p, yaw)
  const baseY = -2
  const totalH = wallH + 2

  const wallTile = seedIdx % 3 === 0 ? 13 : 10
  const upperTile = seedIdx % 2 === 0 ? 0 : 1
  atlas.tallBlock(at, 0, baseY, 0, d, totalH * 0.72, w, wallTile, 22, 14, 10)
  atlas.tallBlock(at, 0, baseY + totalH * 0.71, 0, d * 0.96, totalH * 0.29, w * 0.94, upperTile, 18, 14)

  const hw = w * 0.5
  const hd = d * 0.5
  for (const lx of [-hd * 0.72, hd * 0.72]) {
    rotBox(b, at, lx, baseY, hw + 0.85, 3.4, totalH + 1.2, 2.6, BRONZE)
    b.cone(at(lx, wallH + 0.6, hw + 1.0), 0.65, 4.4, 0.35, IRON, 6)
    b.glow.box(at(lx, wallH + 4.8, hw + 1.0), 1.5, 2.2, 1.5, AMBER_GLOW, 1.2)
  }
  rotBox(b, at, 0, wallH - 1.8, hw + 1.0, d + 1.8, 2.6, 3.4, BRASS_DK)

  const pipeY = wallH * 0.52
  b.quad(
    at(-hd, pipeY - 1.1, hw + 1.5),
    at(hd, pipeY - 1.1, hw + 1.5),
    at(hd, pipeY + 1.1, hw + 1.5),
    at(-hd, pipeY + 1.1, hw + 1.5),
    COPPER,
    0.80,
    1.12,
  )

  const archY = Math.max(8, wallH * 0.24)
  for (const lx of [-hd * 0.36, hd * 0.36]) {
    b.glow.quad(
      at(lx - 4.4, archY - 4.0, hw + 0.22),
      at(lx + 4.4, archY - 4.0, hw + 0.22),
      at(lx + 4.4, archY + 5.2, hw + 0.22),
      at(lx - 4.4, archY + 5.2, hw + 0.22),
      FORGE_GLOW,
      1.05,
    )
    // Vaulted foundry arch frame flush along the canyon facade (span parallel to world Z).
    b.arch(at(lx, archY - 4.4, hw + 0.65), 8.2, 9.6, 1.4, 1.6, Math.PI * 0.5, IRON, 8)
  }

  // Interlocking baked brass canyon wall gear pairs facing directly into the canyon!
  const gR = Math.min(10.5, wallH * 0.24)
  wallGearRelief(b, at, -hd * 0.22, wallH * 0.66, hw + 0.5, gR, 1.6, 12, seedIdx % 2 === 0 ? BRASS : COPPER)
  wallGearRelief(b, at, hd * 0.30, wallH * 0.56, hw + 0.45, gR * 0.64, 1.4, 10, BRASS_HI)
  // Solid brass-and-iron rear sky-walkway gantry bridging Row 1 back into Row 2 terrace.
  rotBox(b, at, 0, wallH * 0.78, -hw - 8.0, 5.4, 2.2, 16.5, BRONZE)
  rotBox(b, at, -2.5, wallH * 0.78 + 2.2, -hw - 8.0, 0.5, 1.6, 16.5, BRASS_DK)
  rotBox(b, at, 2.5, wallH * 0.78 + 2.2, -hw - 8.0, 0.5, 1.6, 16.5, BRASS_DK)

  const shop1W = d * 0.44
  const shop2W = d * 0.40
  const shopD = w * 0.72
  const s1H = 12 + b.rand(0, 10)
  const s2H = 14 + b.rand(0, 12)
  steampunkWorkshopBlock(
    b, atlas, at(-hd * 0.46, wallH + 0.2, 0), yaw,
    shop1W, shopD, s1H,
    seedIdx % 3, seedIdx % 2 === 0 ? 8 : 9,
    seedIdx % 4 === 0, seedIdx % 3 === 1, seedIdx % 2 === 0,
  )
  steampunkWorkshopBlock(
    b, atlas, at(hd * 0.44, wallH + 0.2, -0.6), yaw,
    shop2W, shopD * 0.92, s2H,
    (seedIdx + 1) % 4, seedIdx % 2 === 1 ? 8 : 9,
    seedIdx % 4 === 2, seedIdx % 3 === 0, seedIdx % 2 === 1,
  )
}

// Row 2: Towering Mid-Canyon Metropolis Terrace crowned with clock towers, libraries & stacks.
function metropolisTerraceBlock(
  b: Landscape,
  atlas: BrassAtlas,
  p: P,
  side: number,
  w: number,
  d: number,
  podiumH: number,
  seedIdx: number,
) {
  const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
  const at = atRot(p, yaw)

  atlas.tallBlock(at, 0, -2, 0, d, podiumH + 2, w, seedIdx % 2 === 0 ? 10 : 13, 24, 14, 10)
  rotBox(b, at, 0, podiumH - 1.6, 0, d + 2.0, 2.4, w + 2.0, STONE_DK)

  const variant = seedIdx % 4
  if (variant === 0) {
    clockTower(b, atlas, at(-d * 0.22, podiumH, 0), yaw, 13.5, 36 + b.rand(0, 18), 0, seedIdx % 8 === 0)
    steampunkWorkshopBlock(
      b, atlas, at(d * 0.26, podiumH, 0), yaw,
      d * 0.42, w * 0.76, 18 + b.rand(0, 10), 1, 8, false, true, true,
    )
  } else if (variant === 1) {
    atlas.tallBlock(at, 0, podiumH, 0, d * 0.86, 24, w * 0.80, 2, 14, 14)
    observatoryDome(b, at(-d * 0.20, podiumH + 24, 0), 8.2, VERDIGRIS, BRASS_HI, true)
    observatoryDome(b, at(d * 0.22, podiumH + 24, 0), 6.8, COPPER, BRASS_HI, true)
    for (const lx of [-d * 0.26, 0, d * 0.26]) {
      b.glow.quad(
        at(lx - 3.2, podiumH + 6, w * 0.40 + 0.2),
        at(lx + 3.2, podiumH + 6, w * 0.40 + 0.2),
        at(lx + 3.2, podiumH + 17, w * 0.40 + 0.2),
        at(lx - 3.2, podiumH + 17, w * 0.40 + 0.2),
        AMBER_GLOW,
        1.14,
      )
    }
  } else if (variant === 2) {
    steampunkWorkshopBlock(
      b, atlas, at(0, podiumH, 0), yaw,
      d * 0.82, w * 0.78, 22, 3, 9, true, false, false,
    )
    copperSmokestack(b, at(-d * 0.30, podiumH + 10, -w * 0.16), 2.5, 34 + b.rand(0, 14))
    copperSmokestack(b, at(d * 0.28, podiumH + 10, -w * 0.12), 2.2, 28 + b.rand(0, 12))
  } else {
    steampunkWorkshopBlock(
      b, atlas, at(-d * 0.22, podiumH, 0), yaw,
      d * 0.48, w * 0.80, 20 + b.rand(0, 8), 2, 8, false, false, true,
    )
    atlas.tower(at(d * 0.25, podiumH, 0), 8.2, 28 + b.rand(0, 14), 0, 8, 20)
    atlas.clockFace(at, d * 0.25, podiumH + 20, 8.2, 7.6, true)
  }
}

// Row 3: Upper Observatory Citadel & Spire District towering up to 120-165 m.
function upperCitadelSpire(
  b: Landscape,
  atlas: BrassAtlas,
  p: P,
  side: number,
  w: number,
  d: number,
  baseH: number,
  seedIdx: number,
) {
  const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
  const at = atRot(p, yaw)

  atlas.tallBlock(at, 0, -2, 0, d, baseH + 2, w, seedIdx % 2 === 0 ? 10 : 0, 28, 14, 10)
  rotBox(b, at, 0, baseH - 1.5, 0, d + 2.4, 2.6, w + 2.4, BRONZE)

  if (seedIdx % 3 === 0) {
    atlas.tallBlock(at, 0, baseH, 0, d * 0.72, 22, w * 0.72, 2, 16, 14)
    const domeCenter = at(0, baseH + 22, 0)
    observatoryDome(b, domeCenter, Math.min(w, d) * 0.36, VERDIGRIS_DK, BRASS_HI, true)
    const tDir = side > 0 ? -1 : 1
    b.cone(add(domeCenter, 0, 7, 0), 2.2, 18, 1.4, BRASS_HI, 8, tDir * 14, -4)
  } else if (seedIdx % 3 === 1) {
    clockTower(b, atlas, at(0, baseH, 0), yaw, 16.5, 48 + b.rand(0, 18), 2, seedIdx % 2 === 0)
    observatoryDome(b, at(-d * 0.32, baseH, 0), 7.5, COPPER, BRASS, false)
    observatoryDome(b, at(d * 0.32, baseH, 0), 7.5, COPPER, BRASS, false)
  } else {
    atlas.tallBlock(at, 0, baseH, 0, d * 0.80, 26, w * 0.76, 13, 18, 6)
    observatoryDome(b, at(0, baseH + 26, 0), 10.5, BRASS, BRASS_HI, true)
    copperSmokestack(b, at(-d * 0.34, baseH + 14, 0), 3.0, 42)
    copperSmokestack(b, at(d * 0.34, baseH + 14, 0), 3.0, 38)
  }
}

// Row 4: Outer Grand Skyline Silhouette Battlements framing the upper horizon.
function outerSkylineBastion(b: Landscape, atlas: BrassAtlas, p: P, side: number, w: number, d: number, h: number, seedIdx: number) {
  const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
  const at = atRot(p, yaw)
  atlas.tallBlock(at, 0, -2, 0, d, h + 2, w, seedIdx % 2 === 0 ? 10 : 2, 34, 6)
  if (seedIdx % 2 === 0) {
    atlas.tower(at(0, h, 0), Math.min(w, d) * 0.34, 28, 0, 8, 28)
    b.glow.box(at(0, h + 18, w * 0.36), 6.5, 9.0, 1.5, AMBER_GLOW, 1.15)
  } else {
    observatoryDome(b, at(0, h, 0), Math.min(w, d) * 0.38, VERDIGRIS_DK, BRASS, true)
    copperSmokestack(b, at(-d * 0.32, h - 8, 0), 3.2, 40)
  }
}

// Monumental Overhead Brass Viaduct Bridge or Triumphal Gear-Arch Crossing.
function clockworkCrossing(
  b: Landscape,
  atlas: BrassAtlas,
  s: number,
  kind: 'viaduct' | 'gearArch',
  gearMat: MeshLambertMaterial,
) {
  const f = b.course.frame(s)
  const leftEdge = point(f, -f.width)
  const rightEdge = point(f, f.width)
  const topY = Math.max(leftEdge.y, rightEdge.y) + 19.2
  const at = atRot([f.x, 0, f.z], f.heading)
  const pierX = f.width + 11.2
  const pierW = kind === 'viaduct' ? 11.5 : 10.0
  const pierD = kind === 'viaduct' ? 13.0 : 10.5
  const spanW = pierX * 2 + pierW

  for (const side of [-1, 1]) {
    atlas.tallBlock(at, side * pierX, -2, 0, pierW, topY + 12, pierD, 10, 22, 6)
    rotBox(b, at, side * pierX, topY + 9.2, 0, pierW + 2.2, 2.4, pierD + 2.2, BRASS)
    atlas.tower(at(side * pierX, topY + 11.4, 0), pierW * 0.46, 10, 0, 8, 16)
    b.glow.box(at(side * pierX, topY + 16, pierD * 0.5 + 0.3), 3.2, 5.2, 1.2, AMBER_GLOW, 1.2)
  }

  const archSpan = pierX * 2 - pierW * 0.9
  b.arch(at(0, topY - 2.0, 0), archSpan, 14.0, 2.6, pierD * 0.72, -f.heading, BRONZE, 12)
  atlas.block(at, 0, topY + 4.5, 0, spanW, 5.2, pierD * 0.86, 13, 14)
  rotBox(b, at, 0, topY + 9.6, 0, spanW + 1.6, 1.8, pierD * 0.94, BRASS_HI)

  if (kind === 'viaduct') {
    for (const lx of [-14, -7, 0, 7, 14]) {
      b.cone(at(lx, topY + 11.4, pierD * 0.42), 0.55, 4.2, 0.3, IRON, 6)
      b.glow.box(at(lx, topY + 15.4, pierD * 0.42), 1.4, 2.0, 1.4, AMBER_GLOW, 1.25)
    }
    atlas.clockFace(at, 0, topY + 7.0, pierD * 0.44 + 0.25, 6.2, false)
    atlas.clockFace(atRot([f.x, 0, f.z], f.heading + Math.PI), 0, topY + 7.0, pierD * 0.44 + 0.25, 6.2, false)
  } else {
    atlas.clockFace(at, 0, topY + 14.2, pierD * 0.36 + 0.25, 10.2, true)
    atlas.clockFace(atRot([f.x, 0, f.z], f.heading + Math.PI), 0, topY + 14.2, pierD * 0.36 + 0.25, 10.2, true)
    observatoryDome(b, at(0, topY + 19.0, 0), 6.2, VERDIGRIS, BRASS_HI, true)
    for (const side of [-1, 1]) {
      const gp = at(side * (pierX + pierW * 0.58), topY + 2.0, 0)
      spinningBrassGear(b, gp, 7.6, 1.5, 14, 6, f.heading + Math.PI * 0.5, side * 0.45, BRASS_HI, gearMat)
    }
  }
}

// Dramatic tilted Golden Astrolabe Sky-Ring framing wide double jumps safely outside the corridor.
function astrolabeSkyRing(b: Landscape, gapStart: number, gapEnd: number, tiltSign: number) {
  const s = Math.round((gapStart + gapEnd) * 0.5)
  const f = b.course.frame(s)
  const radius = 32.0
  const tube = 1.65
  const center: P = [f.x, f.y + 8.5, f.z]
  const yaw = f.heading
  const tilt = tiltSign * 0.34
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  const ct = Math.cos(tilt), st = Math.sin(tilt)
  const ringPt = (lx: number, ly: number, lz: number): P => {
    const ty = ly * ct - lz * st
    const tz = ly * st + lz * ct
    return [center[0] + lx * cy - tz * sy, center[1] + ty, center[2] + lx * sy + tz * cy]
  }

  const segs = 32
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs
    const a1 = (i + 1) * TAU / segs
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)
    const rIn = radius - tube, rOut = radius + tube
    const hz = tube * 0.72
    const fIn0 = ringPt(c0 * rIn, s0 * rIn, hz), fIn1 = ringPt(c1 * rIn, s1 * rIn, hz)
    const fOut0 = ringPt(c0 * rOut, s0 * rOut, hz), fOut1 = ringPt(c1 * rOut, s1 * rOut, hz)
    const bIn0 = ringPt(c0 * rIn, s0 * rIn, -hz), bIn1 = ringPt(c1 * rIn, s1 * rIn, -hz)
    const bOut0 = ringPt(c0 * rOut, s0 * rOut, -hz), bOut1 = ringPt(c1 * rOut, s1 * rOut, -hz)
    b.quad(fIn0, fIn1, fOut1, fOut0, BRASS_HI, 0.92, 1.16)
    b.quad(bOut0, bOut1, bIn1, bIn0, BRASS, 0.80, 1.02)
    b.quad(bOut0, fOut0, fOut1, bOut1, BRASS_HI, 0.88, 1.14)
    b.quad(fIn0, bIn0, bIn1, fIn1, BRONZE, 0.72, 0.94)

    if (i % 4 === 0) {
      const m0 = ringPt(c0 * (rIn - 1.4), s0 * (rIn - 1.4), 0.7)
      const m1 = ringPt(c1 * (rIn - 1.4), s1 * (rIn - 1.4), 0.7)
      b.glow.quad(m0, m1, fIn1, fIn0, i % 8 === 0 ? CYAN_GLOW : AMBER_GLOW, 1.25)
    }
  }
}

// Ornate Victorian Brass Dirigible Airship patrolling high above the steampunk canyon.
function brassDirigible(b: Landscape, atlas: BrassAtlas, p: P, yaw: number, scale: number, crimsonStripe: boolean) {
  const at = atRot(p, yaw)
  const len = 34 * scale
  const rad = 8.4 * scale
  const segs = 10
  const rings: Array<[number, number]> = [
    [-0.52, 0.08],
    [-0.36, 0.68],
    [-0.14, 0.98],
    [0.14, 1.0],
    [0.36, 0.72],
    [0.52, 0.08],
  ]
  const stripeA = crimsonStripe ? CRIMSON : VERDIGRIS
  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const [z0, r0] = rings[rIdx]
    const [z1, r1] = rings[rIdx + 1]
    for (let i = 0; i < segs; i++) {
      const a0 = i * TAU / segs
      const a1 = (i + 1) * TAU / segs
      const p0 = at(Math.cos(a0) * rad * r0, Math.sin(a0) * rad * r0, z0 * len)
      const p1 = at(Math.cos(a1) * rad * r0, Math.sin(a1) * rad * r0, z0 * len)
      const q1 = at(Math.cos(a1) * rad * r1, Math.sin(a1) * rad * r1, z1 * len)
      const q0 = at(Math.cos(a0) * rad * r1, Math.sin(a0) * rad * r1, z1 * len)
      const col = i % 2 === 0 ? CREAM : stripeA
      b.quad(p0, p1, q1, q0, col, 0.84, 1.08)
    }
  }
  b.cone(at(0, 0, len * 0.52), rad * 0.24, 0, 0, BRASS_HI, 6, 0, len * 0.08)
  for (const s of [-1, 1]) {
    b.quad(
      at(s * rad * 0.52, 0, -len * 0.34),
      at(s * rad * 1.38, 0, -len * 0.44),
      at(s * rad * 1.12, 0, -len * 0.52),
      at(s * rad * 0.26, 0, -len * 0.50),
      BRASS,
      0.86,
      1.10,
    )
  }
  b.quad(
    at(0, rad * 0.48, -len * 0.32),
    at(0, rad * 1.35, -len * 0.44),
    at(0, rad * 1.05, -len * 0.52),
    at(0, rad * 0.24, -len * 0.50),
    BRASS_HI,
    0.90,
    1.14,
  )
  const gonY = -rad - 4.4 * scale
  atlas.block(at, 0, gonY, 0, 4.2 * scale, 3.6 * scale, 14 * scale, 12, 6)
  for (const gz of [-4.2, -1.4, 1.4, 4.2]) {
    b.glow.box(at(2.15 * scale, gonY + 1.8 * scale, gz * scale), 0.3, 1.3 * scale, 1.5 * scale, AMBER_GLOW, 1.22)
    b.glow.box(at(-2.15 * scale, gonY + 1.8 * scale, gz * scale), 0.3, 1.3 * scale, 1.5 * scale, AMBER_GLOW, 1.22)
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-5, 5]) {
      b.quad(
        at(sx * 1.8 * scale, gonY + 3.4 * scale, sz * scale),
        at(sx * 2.1 * scale, gonY + 3.4 * scale, sz * scale),
        at(sx * rad * 0.58, -rad * 0.62, sz * scale),
        at(sx * rad * 0.52, -rad * 0.62, sz * scale),
        BRONZE,
        0.82,
      )
    }
  }
}

// Gliding articulated Brass & Parchment Mechanical Ornithopter.
function brassOrnithopter(b: Landscape, p: P, yaw: number, span: number) {
  const at = atRot(p, yaw)
  rotBox(b, at, 0, 0, 0, 1.4, 1.4, 8.2, BRASS)
  b.glow.box(at(0, 0.3, 3.8), 1.1, 0.9, 1.1, CYAN_GLOW, 1.22)
  for (const s of [-1, 1]) {
    const mid = at(s * span * 0.45, 2.2, 0.8)
    const tip = at(s * span, 0.6, -2.6)
    const rootF = at(s * 0.7, 0.4, 2.6)
    const rootB = at(s * 0.7, 0.2, -2.2)
    b.tri(rootF, mid, rootB, CREAM, 0.90, 1.12, 0.86)
    b.tri(mid, tip, rootB, BRASS_HI, 1.06, 1.16, 0.86)
  }
  b.tri(at(0, 0.4, -3.6), at(-2.6, 0.8, -6.8), at(2.6, 0.8, -6.8), COPPER, 0.92, 1.08, 1.08)
}

// Grand Finale: Monumental Twin-Spire Chronometer Cathedral + Packed Citadel Ramparts
// + Colossal Rotating Golden Celestial Orrery framing the entire finish horizon!
function finishChronometerCathedral(
  b: Landscape,
  atlas: BrassAtlas,
  end: P,
  gearMat: MeshLambertMaterial,
) {
  const baseZ = end[2] - 188
  const center: P = [end[0], 0, baseZ]
  const at = atRot(center, 0)

  atlas.tallBlock(at, 0, -2, 0, 108, 48, 66, 10, 22, 14)
  rotBox(b, at, 0, 44.5, 0, 112, 3.2, 70, BRASS_DK)

  atlas.tallBlock(at, 0, 46, 0, 68, 52, 46, 2, 18, 8)
  const hw = 34, hd = 23, ny = 98, rise = 22
  atlas.quadTile(8, at(-hw, ny, hd), at(hw, ny, hd), at(hw, ny + rise, 0), at(-hw, ny + rise, 0), 0.96, 1.18)
  atlas.quadTile(8, at(hw, ny, -hd), at(-hw, ny, -hd), at(-hw, ny + rise, 0), at(hw, ny + rise, 0), 0.86, 1.06)
  atlas.clockFace(at, 0, 74, hd + 0.45, 28, false)
  for (const lx of [-24, -18, 18, 24]) {
    b.glow.quad(
      at(lx - 2.0, 52, hd + 0.35),
      at(lx + 2.0, 52, hd + 0.35),
      at(lx + 2.0, 86, hd + 0.35),
      at(lx - 2.0, 86, hd + 0.35),
      AMBER_GLOW,
      1.20,
    )
  }
  observatoryDome(b, add(center, 0, 114, -4), 16.5, VERDIGRIS, BRASS_HI, true)

  for (const sx of [-1, 1]) {
    clockTower(b, atlas, at(sx * 44, 46, 14), 0, 22, 82, 0, sx > 0)
    atlas.tallBlock(at, sx * 86, -2, 8, 54, 72, 46, 13, 22, 14, 10)
    steampunkWorkshopBlock(b, atlas, at(sx * 84, 70, 10), 0, 44, 34, 24, 1, 8, true, true, true)
    clockTower(b, atlas, at(sx * 124, -2, 22), 0, 18, 104, 2, sx < 0)
    atlas.tallBlock(at, sx * 164, -2, 34, 52, 86, 44, 10, 24, 14)
    observatoryDome(b, at(sx * 164, 84, 34), 15.0, COPPER, BRASS_HI, true)
    copperSmokestack(b, at(sx * 144, 52, 16), 3.4, 52)
  }

  // Colossal Rotating Golden Celestial Orrery centered cleanly before the Cathedral!
  const orreryPos: P = [end[0], 86, end[2] - 118]
  b.glow.cone(add(orreryPos, 0, -5.8, 0), 6.2, 5.8, 0.2, AMBER_GLOW, 10)
  b.glow.cone(orreryPos, 6.2, 5.8, 0.2, BRASS_HI, 10)
  orreryRing(b, orreryPos, 17, 1.25, 0.42, 0.22, 0.56, BRASS_HI, gearMat)
  orreryRing(b, orreryPos, 24, 1.35, -0.52, 0.34, -0.40, BRASS, gearMat)
  orreryRing(b, orreryPos, 31, 1.50, 0.26, -0.48, 0.28, COPPER, gearMat)
  orreryRing(b, orreryPos, 38, 1.65, -0.18, 0.16, -0.18, BRASS_HI, gearMat)

  // Twin Triumphal Finish Harbor Citadel Gate Towers framing the final straight!
  for (const sx of [-1, 1]) {
    const gp: P = [end[0] + sx * 52, 0, end[2] - 58]
    atlas.tallBlock(atRot(gp, 0), 0, -2, 0, 32, 62, 34, 10, 20, 14)
    clockTower(b, atlas, add(gp, 0, 60, 0), 0, 16, 46, 0, sx > 0)
    spinningBrassGear(b, add(gp, -sx * 16.8, 44, 4), 11.5, 2.0, 16, 6, Math.PI * 0.5, sx * 0.36, BRASS_HI, gearMat)
  }
}

function buildClockwork(b: Landscape) {
  const atlas = new BrassAtlas(clockworkPalette, clockworkGraphics)

  // Shared burnished-brass material for the 20 live GPU-spinning hero gear trains & orrery.
  const gearMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyClockworkLighting(gearMat, { palette: clockworkPalette, graphics: clockworkGraphics })
  b.onDispose(() => gearMat.dispose())

  const routeY = (dist: number) => {
    let best = b.route[0]
    let bestErr = Infinity
    for (const f of b.route) {
      const err = Math.abs(-f.z - dist)
      if (err < bestErr) {
        bestErr = err
        best = f
      }
    }
    return best.y
  }

  const endFrame = b.course.frame(b.course.length)
  const endZ = -endFrame.z
  const sections = 8
  const sectionSpan = (endZ + 60) / sections

  // 12 canyon gears + 2 gearArch gears + 2 finish gate gears + 4 orrery rings = 20 dynamic meshes.
  const heroGearDists = [88, 220, 440, 680, 940, 1180, 1460, 1740, 2020, 2280, 2560, 2780]
  let heroGearIdx = 0
  let seedCounter = 0

  for (let sec = 0; sec < sections; sec++) {
    const dStart = sec === 0 ? -24 : sec * sectionSpan
    const dEnd = (sec + 1) * sectionSpan

    // ROW 1: Continuous inner canyon viaduct walls & parapet workshops on BOTH flanks
    // (stop cleanly before the Finish Gate so the Cathedral & Orrery plaza opens wide).
    for (let dist = Math.ceil(dStart / 44) * 44; dist < Math.min(dEnd, endZ - 24); dist += 44) {
      const ry = routeY(Math.max(0, dist))
      for (const side of [-1, 1]) {
        const w = 22
        const d = 44
        const radius = Math.hypot(w * 0.5 + 2.8, d * 0.5) + 2.0
        const extra = 3.5 + b.rand(0, 4.5)
        const p = b.shore(side, dist, radius, extra)
        const wallH = Math.max(30, Math.min(72, ry - 4 + b.rand(-6, 12)))
        canyonViaductWall(b, atlas, p, side, w, d, wallH, seedCounter++)
      }
    }

    // Hero GPU-spinning giant brass gears embedded cleanly along the canyon walls.
    while (heroGearIdx < heroGearDists.length && heroGearDists[heroGearIdx] < dEnd) {
      const dist = heroGearDists[heroGearIdx]
      const side = heroGearIdx % 2 === 0 ? 1 : -1
      const ry = routeY(dist)
      const gearR = 10.5 + (heroGearIdx % 3) * 2.4
      const gp = b.shore(side, dist, gearR + 6.5, 5.0)
      const gy = Math.max(24, ry + 6 + (heroGearIdx % 2 === 0 ? 10 : -4))
      spinningBrassGear(
        b,
        [gp[0], gy, gp[2]],
        gearR,
        2.1,
        14 + (heroGearIdx % 3) * 2,
        6,
        Math.PI * 0.5,
        side * (0.34 + (heroGearIdx % 3) * 0.08),
        heroGearIdx % 3 === 0 ? BRASS_HI : heroGearIdx % 3 === 1 ? BRASS : COPPER,
        gearMat,
      )
      heroGearIdx++
    }

    // ROW 2: Towering Mid-Canyon Steampunk Metropolis Terraces, Clock Towers & Libraries.
    for (let dist = Math.ceil(dStart / 48) * 48; dist < Math.min(dEnd, endZ - 16); dist += 48) {
      const ry = routeY(Math.max(0, dist))
      for (const side of [-1, 1]) {
        const w = 28
        const d = 46
        const radius = Math.hypot(w * 0.5, d * 0.5) + 2.5
        const extra = 26 + b.rand(0, 9)
        const p = b.shore(side, dist, radius, extra)
        const podiumH = Math.max(46, Math.min(92, ry + 14 + b.rand(-6, 14)))
        metropolisTerraceBlock(b, atlas, p, side, w, d, podiumH, seedCounter++)
      }
    }

    // ROW 3: Upper Observatory Citadel Cliffs & Cathedral Spire District.
    for (let dist = Math.ceil(dStart / 66) * 66; dist < dEnd; dist += 66) {
      const ry = routeY(Math.max(0, dist))
      for (const side of [-1, 1]) {
        const w = 34
        const d = 54
        const radius = Math.hypot(w * 0.5, d * 0.5) + 3.0
        const extra = 62 + b.rand(0, 14)
        const p = b.shore(side, dist, radius, extra)
        const baseH = Math.max(66, Math.min(110, ry + 32 + b.rand(-8, 16)))
        upperCitadelSpire(b, atlas, p, side, w, d, baseH, seedCounter++)
      }
    }

    // ROW 4: Outer Grand Canyon Skyline Battlements framing the distant horizon.
    for (let dist = Math.ceil(dStart / 96) * 96; dist < dEnd; dist += 96) {
      for (const side of [-1, 1]) {
        const w = 42
        const d = 62
        const radius = Math.hypot(w * 0.5, d * 0.5) + 3.5
        const extra = 114 + b.rand(0, 22)
        const p = b.shore(side, dist, radius, extra)
        const h = 104 + b.rand(0, 38)
        outerSkylineBastion(b, atlas, p, side, w, d, h, seedCounter++)
      }
    }

    // Overhead Monumental Viaduct Bridges & Triumphal Gear-Arch Crossings inside this section.
    for (const c of clockworkCrossings) {
      const cz = -b.course.frame(c.s).z
      if (cz >= dStart && cz < dEnd) {
        clockworkCrossing(b, atlas, c.s, c.kind, gearMat)
      }
    }

    // Dramatic Tilted Golden Astrolabe Sky-Rings framing signature wide double jumps.
    const ringGapIndices = [1, 3, 6, 8, 10, 12]
    for (let gi = 0; gi < ringGapIndices.length; gi++) {
      const g = b.course.gaps[ringGapIndices[gi]]
      if (!g) continue
      const gz = -b.course.frame(Math.round((g.start + g.end) * 0.5)).z
      if (gz >= dStart && gz < dEnd) {
        astrolabeSkyRing(b, g.start, g.end, gi % 2 === 0 ? 1 : -1)
      }
    }

    // Hovering Brass Dirigible Airship & Gliding Ornithopter high above each section.
    const shipDist = Math.max(120, mix([dStart, 0, 0], [dEnd, 0, 0], 0.45)[0])
    const shipSide = sec % 2 === 0 ? -1 : 1
    const shipPos = b.shore(shipSide, shipDist, 26, 26 + b.rand(0, 24))
    const shipY = Math.max(114, routeY(shipDist) + 38 + b.rand(0, 18))
    brassDirigible(b, atlas, [shipPos[0], shipY, shipPos[2]], shipSide * 0.24, 1.0 + b.rand(0, 0.28), sec % 2 === 0)

    if (sec % 2 === 1) {
      const ornDist = mix([dStart, 0, 0], [dEnd, 0, 0], 0.72)[0]
      const ornPos = b.shore(-shipSide, ornDist, 18, 14 + b.rand(0, 18))
      const ornY = Math.max(106, routeY(ornDist) + 28 + b.rand(0, 14))
      brassOrnithopter(b, [ornPos[0], ornY, ornPos[2]], -shipSide * 0.35, 13 + b.rand(0, 4))
    }

    if (sec === 0) {
      const heroShip = b.shore(1, 210, 24, 22)
      brassDirigible(b, atlas, [heroShip[0], 118, heroShip[2]], -0.28, 1.18, true)
    }

    if (sec === sections - 1) {
      finishChronometerCathedral(b, atlas, [endFrame.x, endFrame.y, endFrame.z], gearMat)
    }

    b.section()
    atlas.flush(b)
  }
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
  fogDensity: 0.00215,
  shadowOffset: [-185, 255, -130],
  sky: { custom: buildCelestialSky },
  water: { reflections: false, custom: buildMechanicalFloor },
  track: { customDeck: buildWatchDeck, gateColor: 0x3b2a1e },
  particles: { kind: 'fireflies', tint: 0xffdf8a, count: 165 },
  camera: {
    landscape: {
      position: [-14, 13.5, 21],
      pitch: -0.17,
      yaw: -0.20,
      narrowX: 9,
      narrowYaw: -0.28,
      mirrorByBank: false,
      absoluteY: false,
    },
    portrait: {
      position: [-12, 16, 32],
      yaw: -0.14,
    },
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
