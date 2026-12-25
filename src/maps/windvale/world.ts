import {
  BackSide, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshLambertMaterial, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils,
} from 'three'
import { MathUtils } from 'three'
import { point } from '../../game/types'
import { foam } from '../../world/env/island'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type { GraphicsConfig, MapWorld, Palette, SkyBuildContext, TrackDeckContext } from '../../world/types'
import { AnemoAtlas, applyAnimeCelLighting, paintAnimeMeadowGround, type At } from './anemoAtlas'
import { windvaleCrossings } from './course'

const ivory = 0xf7f0df
const cream = 0xefe3cb
const limestone = 0xd9d0bd
const cliffOchre = 0xc9b48e
const cliffShade = 0x8f8272
const oak = 0x5c3a23
const oakLight = 0x8d5f39
const tealRoof = 0x1d8ea6
const royalRoof = 0x245d9e
const anemoGlow = 0x5ef8eb
const anemoCore = 0xc8fffb
const gold = 0xf4c248
const lanternGlow = 0xffe490
const crimson = 0xc94238

const TRACK_RENDER_ORDER = -10

const windvalePalette: Palette = {
  zenith: 0x1688e0,
  horizon: 0xffe8c2,
  haze: 0xdcf3f8,
  light: 0xfff4d4,
  deep: 0x0e6e94,
  shoal: 0x46e0d4,
  accent: 0x1ebea8,
  pad: 0x22e8d4,
  dark: false,
  elevation: 0.26,
  azimuth: -0.24,
}

const windvaleGraphics: GraphicsConfig = {
  exposure: 1.02,
  bloomStrength: 0.20,
  bloomThreshold: 0.80,
  bloomRadius: 1.0,
  sunScatter: 0.38,
  wrapDiffuse: 0.46,
  aoStrength: 0.24,
  vignette: 0.10,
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

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------
// 1. CUSTOM ANIME SKY (Cel-Shaded Towering Cumulus Clouds & Floating Sky-Isle)
// ---------------------------------------------------------------------------
const animeSkyFragment = /* glsl */`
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
    if (y <= -0.025) {
      gl_FragColor = vec4(haze, 1.0);
      #include <colorspace_fragment>
      return;
    }

    float angle = atan(d.x, -d.z);
    float dist = distance(sun, d);
    float warm = exp(-dist * 2.4);

    // Radiant cerulean-to-turquoise anime sky melting into peach-gold horizon.
    vec3 midAqua = vec3(0.24, 0.76, 0.94);
    vec3 sky = mix(horizon, midAqua, smoothstep(-0.02, 0.24, y));
    sky = mix(sky, zenith, smoothstep(0.16, 0.62, y));
    sky = mix(sky, zenith * 0.64, smoothstep(0.55, 0.96, y));
    sky += glow * warm * 0.28;

    // Sweeping anime sunbeams radiating softly from the golden sun.
    float sunAng = atan(d.y - sun.y, d.x - sun.x);
    float rays = smoothstep(0.25, 0.95, 0.5 + 0.5 * sin(sunAng * 10.0 + t * 0.06));
    sky += glow * rays * exp(-dist * 3.8) * 0.15;

    // Bright anime sun halo & crisp solar disc.
    sky += glow * (0.012 / (0.038 + dist) + 0.28 * exp(-dist * 13.0));
    float disc = 1.0 - smoothstep(0.044, 0.047, dist);
    sky = mix(sky, vec3(1.0, 0.99, 0.90), disc);

    // Subtle distant floating Sky-Isle Sanctuary high in the sunlit clouds.
    vec2 isleCenter = vec2(0.42, 0.31);
    vec2 iq = vec2((angle - isleCenter.x) * 3.6, (y - isleCenter.y) * 9.5);
    if (abs(iq.x) < 0.7 && abs(iq.y) < 0.65) {
      float under = smoothstep(0.0, 0.22, iq.y + 0.28 * (1.0 - abs(iq.x) * 2.2));
      float deck = 1.0 - smoothstep(0.04, 0.07, iq.y);
      float islandMask = under * deck * (1.0 - smoothstep(0.26, 0.34, abs(iq.x)));
      float spireC = (1.0 - smoothstep(0.025, 0.05, abs(iq.x))) * smoothstep(0.0, 0.04, iq.y) * (1.0 - smoothstep(0.28, 0.34, iq.y));
      float spireL = (1.0 - smoothstep(0.02, 0.04, abs(iq.x + 0.11))) * smoothstep(0.0, 0.04, iq.y) * (1.0 - smoothstep(0.17, 0.22, iq.y));
      float spireR = (1.0 - smoothstep(0.02, 0.04, abs(iq.x - 0.11))) * smoothstep(0.0, 0.04, iq.y) * (1.0 - smoothstep(0.19, 0.24, iq.y));
      float sil = clamp(islandMask + spireC + spireL + spireR, 0.0, 1.0);
      vec3 isleCol = mix(vec3(0.68, 0.84, 0.96), vec3(1.0, 0.97, 0.88), smoothstep(-0.08, 0.25, iq.y));
      sky = mix(sky, isleCol, sil * 0.62);
    }

    // Billowing painted cel-shaded cumulus cloud towers (crisp cream tops, soft periwinkle undersides).
    if (y > -0.02 && y < 0.68) {
      vec2 cp = vec2(angle * 2.8 + seed * 0.17 + t * 0.0028, y * 5.2);
      float macro = fbm(cp);
      float billow = fbm(cp * 2.1 + vec2(0.0, macro * 0.45 - t * 0.004));
      float domeBand = smoothstep(-0.01, 0.10, y) * (1.0 - smoothstep(0.24, 0.56, y));
      float cloudVal = (macro * 0.68 + billow * 0.32) - (0.43 + y * 0.30) - 0.24 * exp(-dist * 5.2);
      float cloudAlpha = smoothstep(-0.012, 0.022, cloudVal) * domeBand;
      if (cloudAlpha > 0.002) {
        // Two-step anime cel cloud shading: bright sunlit cream crown + cool lavender-blue base.
        float shadeGrad = smoothstep(-0.02, 0.16, y - 0.09 - (macro - 0.5) * 0.16);
        float celLight = smoothstep(0.25, 0.48, shadeGrad);
        float crownRim = smoothstep(0.62, 0.86, shadeGrad + warm * 0.22);
        vec3 cloudBase = vec3(0.62, 0.72, 0.90);
        vec3 cloudMid = mix(vec3(0.95, 0.96, 0.99), vec3(1.0, 0.94, 0.86), warm * 0.55);
        vec3 cloudTop = vec3(1.0, 0.995, 0.96);
        vec3 cloudCol = mix(cloudBase, cloudMid, celLight);
        cloudCol = mix(cloudCol, cloudTop, crownRim);
        sky = mix(sky, cloudCol, cloudAlpha * 0.94);
      }
      // High wispy sunlit anime cirrus ribbons.
      float wisp = fbm(vec2(angle * 5.4 - t * 0.0018, y * 13.0));
      float wispMask = smoothstep(0.62, 0.82, wisp) * smoothstep(0.18, 0.36, y) * (1.0 - smoothstep(0.55, 0.78, y));
      sky = mix(sky, vec3(1.0, 0.98, 0.93), wispMask * 0.38);
    }

    // Dramatic distant pale-blue cel-shaded anime alpine peaks framing the horizon.
    if (y > -0.04 && y < 0.28) {
      for (int i = 0; i < 2; ++i) {
        float layer = float(i);
        float ridge = fbm(vec2(angle * (5.6 + layer * 2.8) + seed + layer * 3.4, layer * 2.7 + 0.5));
        float peakH = (0.215 - layer * 0.062) * (0.28 + ridge * 0.92) - 0.030;
        peakH *= 1.0 - 0.48 * exp(-dist * 3.0);
        if (y >= peakH + 0.002) continue;
        float slope = max(peakH - y, 0.0);
        float snowCap = (1.0 - smoothstep(0.012, 0.036, slope)) * (1.0 - layer * 0.45);
        vec3 farBlue = mix(vec3(0.48, 0.72, 0.93), vec3(0.36, 0.64, 0.80), layer);
        vec3 ridgeCol = mix(farBlue, vec3(0.95, 0.98, 1.0), snowCap * 0.72);
        ridgeCol = mix(ridgeCol, haze, 0.34 - layer * 0.12 + smoothstep(0.025, 0.16, slope) * 0.50);
        ridgeCol += glow * 0.16 * warm;
        float mask = 1.0 - smoothstep(peakH - 0.0015, peakH + 0.0015, y);
        sky = mix(sky, ridgeCol, mask * smoothstep(-0.04, 0.02, y));
      }
    }

    sky = mix(sky, haze, 1.0 - smoothstep(-0.015, 0.075, y));
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`

function buildAnimeSky({ course, style, grain, sun }: SkyBuildContext) {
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
    fragmentShader: animeSkyFragment,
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
// 2. CUSTOM ALABASTER & ANEMO-TEAL FILIGREE SURFWAY DECK
// ---------------------------------------------------------------------------
const anemoDeckFragment = /* glsl */`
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
    vec3 light = normalize(vec3(-0.55, 0.80, -0.52));
    float brightness = max(0.0, dot(normal, light));
    float shine = pow(max(0.0, dot(reflect(normalize(ray), normal), light)), 26.0);

    // Radiant alabaster-ivory carved marble slabs with soft anime sky bounce.
    vec3 shade = mix(vec3(0.70, 0.82, 0.88), vec3(0.99, 0.96, 0.89), 0.36 + 0.58 * brightness);
    shade += vec3(0.025, 0.062, 0.065) * cos(u * 4.5 + s * 0.045);

    float tileS = tiles(s, 7.0);
    float tileU = tiles(u, 0.333333) * 12.0;
    float fleck = grain(floor(vec2(u * 680.0, s * 56.0)));
    float slab = grain(vec2(floor(u * 3.0), floor(s / 7.0)));
    vec3 ink = vec3(0.05, 0.11, 0.19);
    vec3 goldFiligree = vec3(0.95, 0.74, 0.24);
    float gap = min(lip.x, lip.y);

    vec3 paint = shade * (0.975 + 0.036 * slab + 0.034 * (fleck - 0.5)) + 0.22 * shine * sunlight;

    // Carved stone slab seams & subtle gilded inlay medallions near camera.
    float seam = max(band(tileS, 0.017), band(tileU, 0.011));
    paint = mix(paint, ink, 0.32 * seam);
    if (depth < 31.0) {
      float stud = length(vec2(tileS - 0.15, tileU - 0.15));
      paint = mix(paint, goldFiligree, 0.55 * band(stud, 0.036) * (1.0 - smoothstep(8.0, 30.0, depth)));
    }

    // Gleaming Anemo-teal & burnished gold filigree side borders.
    float marker = 1.0 - smoothstep(0.145, 0.148, edge);
    float shimmer = 0.5 + 0.5 * sin(s * 0.22 - clock * 3.2);
    vec3 tealRail = accent * (0.82 + 0.22 * brightness + 0.10 * shimmer);
    paint = mix(paint, tealRail, marker);
    paint = mix(paint, ink, 0.88 * band(edge - 0.026, 0.018));
    paint = mix(paint, goldFiligree, max(band(edge - 0.026, 0.012), band(edge - 0.168, 0.008)));
    paint = mix(paint, vec3(0.84, 1.0, 0.98), 0.90 * band(edge - 0.060, 0.005));
    paint = mix(paint, vec3(1.0), band(edge - 0.007, 0.005));

    // Flowing wind-current directional chevrons along the teal rails.
    float dash = mod(s + abs(edge - 0.106) * 19.0 + 5.0, 20.0) - 5.0;
    float arrows = max(band(dash - 1.0, 0.32), max(band(dash - 2.45, 0.32), band(dash - 3.9, 0.32)));
    paint = mix(paint, vec3(0.95, 1.0, 0.98), arrows * band(edge - 0.106, 0.03) * 0.96);
    paint += vec3(0.06, 0.14, 0.13) * shine;

    // Vivid launch-lip hazard stripes: teal/ivory for single gaps, radiant gold for double glides.
    if (gap < 22.0) {
      float extended = lip.z * step(lip.y, lip.x);
      vec3 launch = mix(accent, vec3(1.0, 0.66, 0.06), extended);
      float lipBand = max(band(gap - 0.7, 0.7), extended * band(gap - 4.1, 0.85));
      paint = mix(paint, ink, lipBand);
      paint = mix(paint, launch, lipBand * band(tiles(u * 12.0 + s * 0.6, 2.0), 0.53));
      paint = mix(paint, launch, max(band(gap - 1.6, 0.11), extended * band(gap - 5.3, 0.14)));
      paint = mix(paint, launch, extended * band(edge - 0.108, 0.052) * band(gap - 9.0, 9.0));
    }

    // Gleaming Anemo wind-rune boost pads with animated wind shimmer & crisp lead-in chevrons.
    if (pad.z > 0.999) {
      float x = abs(pad.x);
      float y = pad.y;
      float halfLength = pad.w;
      float approach = y + 0.52 * x + halfLength - 4.0;
      float cue = band(approach + 12.0, 0.40) + band(approach + 21.0, 0.36) + band(approach + 30.0, 0.32);
      float fade = smoothstep(-36.0, -8.0, y);
      paint = mix(paint, boost, cue * band(x, 1.42) * (0.48 + 0.44 * fade));
      float cut = max(x - 2.21, abs(y) + 0.55 * x - halfLength - 0.45);
      float outline = 1.0 - smoothstep(-0.05, 0.05, cut);
      paint = mix(paint, ink, outline);
      float windWave = 0.84 + 0.16 * cos(x * 0.7 + y * 0.35 - clock * 5.0);
      paint = mix(paint, boost, outline * windWave);
      paint = mix(paint, goldFiligree, band(cut + 0.19, 0.072) * outline);
      float chevron = y + 0.63 * x + halfLength - 2.4;
      float spacing = (halfLength * 2.0 - 3.84) / max(2.0, floor((halfLength * 2.0 - 3.84) / 2.25));
      float mark = band(tiles(chevron, spacing), 0.49) * step(-0.8, chevron) * step(chevron, halfLength * 2.0 - 3.0);
      paint = mix(paint, vec3(1.0), mark * band(x, 1.66) * outline);
    }

    // Chequered finish across the alabaster deck.
    if (abs(s - finish) < 6.0) {
      float flag = mod(floor(u * 12.0) + floor(s - finish), 2.0);
      paint = mix(paint, mix(ink, vec3(1.0), flag), band(s - finish, 2.0));
    }

    paint *= mix(vec3(1.0), vec3(0.44, 0.56, 0.72), lip.w);
    float fog = 1.0 - exp(-pow(depth * fogDensity, 2.0));
    paint = clamp(paint, 0.0, 1.0);
    gl_FragColor = vec4(mix(paint, fogColor, fog), 1.0);
    #include <colorspace_fragment>
  }
`

function buildAnemoDeck({ course, style, fog }: TrackDeckContext) {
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
    fragmentShader: anemoDeckFragment,
  })
  const trimMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyAnimeCelLighting(trimMat, { palette: style, graphics: windvaleGraphics })

  const stripe = new Color(style.accent)
  const goldTrim = new Color(gold)
  const marble = new Color(ivory)
  const keelSlate = new Color(0x2d506b)
  const divisions = 20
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
      // Sculpted pale-marble & teal-and-gold keel profile beneath the surfway.
      const profile: [number, number, Color][] = [
        [-1, 0, marble], [-1, -0.22, goldTrim], [-1, -0.78, stripe], [-0.99, -0.88, marble],
        [-0.98, -1.25, marble], [-0.93, -1.35, goldTrim], [0, -3.25, keelSlate],
        [0.93, -1.35, goldTrim], [0.98, -1.25, marble], [0.99, -0.88, marble], [1, -0.78, stripe], [1, -0.22, goldTrim], [1, 0, marble],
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
// 3. CONTINUOUS SCULPTED EMERALD ANIME HIGHLAND VALLEY (ZERO CONE REPETITION)
// ---------------------------------------------------------------------------
type SitePad = { x: number; z: number; radius: number; blend: number; y: number }

class WindvaleValley {
  private pads: SitePad[] = []
  private shoreLeft: number[] = []
  private shoreRight: number[] = []
  private readonly zStart = 120
  private readonly zStep = 14
  private readonly rows: number
  private readonly endD: number
  private readonly endX: number

  constructor(private b: Landscape) {
    this.endD = b.end + 440
    this.endX = b.course.frame(b.course.length).x
    this.rows = Math.ceil((this.zStart + this.endD) / this.zStep) + 1

    const rawL: number[] = []
    const rawR: number[] = []
    for (let i = 0; i < this.rows; i++) {
      const d = i * this.zStep - this.zStart
      const leftEdge = b.shore(-1, d, 11, 5)[0]
      const rightEdge = b.shore(1, d, 11, 5)[0]
      // Broaden the valley into a sparkling lakeside basin during Act 2 and before the Citadel bluff.
      const act2Basin = Math.exp(-(((d - 1080) / 300) ** 2)) * 22
      const citadelBay = d > b.end - 40 ? smoothstep(b.end - 40, b.end + 115, d) * 32 : 0
      rawL.push(leftEdge - act2Basin - citadelBay)
      rawR.push(rightEdge + act2Basin + citadelBay)
    }

    for (let i = 0; i < this.rows; i++) {
      let sumL = 0, sumR = 0, cnt = 0
      for (let k = -2; k <= 2; k++) {
        const idx = Math.max(0, Math.min(this.rows - 1, i + k))
        sumL += rawL[idx]
        sumR += rawR[idx]
        cnt++
      }
      this.shoreLeft.push(Math.min(rawL[i], sumL / cnt))
      this.shoreRight.push(Math.max(rawR[i], sumR / cnt))
    }
  }

  shoreX(side: number, d: number) {
    const f = (d + this.zStart) / this.zStep
    const i = Math.max(0, Math.min(this.rows - 2, Math.floor(f)))
    const t = Math.max(0, Math.min(1, f - i))
    const arr = side < 0 ? this.shoreLeft : this.shoreRight
    return arr[i] + (arr[i + 1] - arr[i]) * t
  }

  rawHeight(x: number, z: number, side: number): number {
    const d = -z
    const sx = this.shoreX(side, d)
    const lat = (x - sx) * side
    if (lat <= -6) return -2.8
    if (lat < 0) return -2.8 + (lat + 6) / 6 * 2.8

    // Asymmetric multi-tiered anime highland shelves, gentler in the Act 2 lakeside town,
    // rising into towering cliffside plateaus during Act 3 ruins & Act 4 Citadel approach.
    const act2Calm = 1 - 0.36 * Math.exp(-(((d - 1060) / 280) ** 2)) * (1 - smoothstep(40, 155, lat))
    const act3Cliffs = 1 + 0.42 * Math.exp(-(((d - 1860) / 360) ** 2))
    const shelf = smoothstep(0, 18, lat) * 5.8
    const waveA = Math.sin(d * 0.0078 + side * 1.1) * Math.cos(lat * 0.014 + 0.5)
    const waveB = Math.sin(d * 0.0172 - lat * 0.021 + side * 2.1) * 0.52
    const terraceStep = Math.sin(lat * 0.068 + Math.sin(d * 0.011) * 1.6) * 2.4 * smoothstep(14, 75, lat) * (1 - smoothstep(120, 210, lat))
    const hills = smoothstep(10, 148, lat) * (24 + 14 * waveA + 9 * waveB) * act3Cliffs + terraceStep
    const ridge = smoothstep(130, 440, lat) * (76 + 30 * Math.sin(d * 0.0056 + side * 1.9) + 18 * Math.cos(d * 0.0124 - side))
    return Math.max(0.2, (shelf + hills) * act2Calm + ridge)
  }

  height(x: number, z: number, side: number): number {
    let h = this.rawHeight(x, z, side)
    for (const pad of this.pads) {
      const dist = Math.hypot(x - pad.x, z - pad.z)
      if (dist >= pad.radius + pad.blend) continue
      const w = 1 - smoothstep(pad.radius, pad.radius + pad.blend, dist)
      h = h + (pad.y - h) * w
    }
    return h
  }

  addPad(side: number, d: number, inland: number, radius: number, blend = 16, minH = 3.2): P {
    const x = this.shoreX(side, d) + side * inland
    const z = -d
    const y = Math.max(minH, this.rawHeight(x, z, side))
    this.pads.push({ x, z, radius, blend, y })
    return [x, y, z]
  }

  addPadAt(x: number, z: number, radius: number, blend: number, y: number): P {
    this.pads.push({ x, z, radius, blend, y })
    return [x, y, z]
  }

  inPad(x: number, z: number, margin = 2) {
    for (const pad of this.pads) {
      const r = pad.radius + margin
      if ((x - pad.x) ** 2 + (z - pad.z) ** 2 < r * r) return true
    }
    return false
  }

  private groundColor(x: number, y: number, z: number, lat: number, slope: number, out: Color) {
    if (y < 0.7) {
      out.setHex(0xdccaa4)
      return
    }
    // Distant high outer ridges transition into pale cel-shaded azure-slate alpine peaks.
    if (lat > 235 && y > 76) {
      const snow = smoothstep(106, 148, y)
      out.setHex(0x6c9cc4).lerp(new Color(0xdceeff), snow * 0.72)
      return
    }
    // Steep anime cliff faces show warm ochre-ivory stratified rock instead of stretched grass.
    if (slope > 0.52) {
      const t = smoothstep(0.52, 0.86, slope)
      out.setHex(0x69c068).lerp(new Color(y > 42 ? 0xe5d6b6 : 0xd3be96), t)
      return
    }
    if (y < 3.6 && lat < 16) {
      out.setHex(0x4cb072).lerp(new Color(0x7cd86a), smoothstep(0.7, 3.6, y))
      return
    }
    // Sun-drenched anime emerald, mint, and golden-meadow highland patches.
    const patch = Math.sin(x * 0.011 + Math.cos(z * 0.0085) * 1.5) * Math.cos(z * 0.009 - x * 0.005)
    const dapple = Math.sin(x * 0.032 - z * 0.024) * 0.5 + 0.5
    if (patch > 0.45) {
      out.setHex(0x88d85a).lerp(new Color(0xb6e86c), dapple * 0.6)
    } else if (patch < -0.52) {
      out.setHex(0x3ba66a).lerp(new Color(0x5ac478), dapple * 0.55)
    } else {
      out.setHex(0x52bd64).lerp(new Color(0x8be06e), 0.35 + dapple * 0.55)
    }
    out.multiplyScalar(0.92 + smoothstep(12, 95, y) * 0.14)
  }

  buildMesh() {
    const material = new MeshLambertMaterial({
      map: typeof document === 'undefined' ? null : paintAnimeMeadowGround(),
      vertexColors: true,
      side: DoubleSide,
    })
    applyAnimeCelLighting(material, { palette: windvalePalette, graphics: windvaleGraphics })

    const lats = [-8, -1.2, 5, 14, 27, 44, 68, 100, 140, 190, 255, 335, 430]
    const cols = lats.length
    const rowsPerChunk = 34
    const tint = new Color()

    for (let startRow = 0; startRow < this.rows - 1; startRow += rowsPerChunk) {
      const endRow = Math.min(this.rows - 1, startRow + rowsPerChunk)
      const xyz: number[] = [], uv: number[] = [], rgb: number[] = []

      const pushVert = (x: number, y: number, z: number, lat: number, side: number) => {
        xyz.push(x, y, z)
        uv.push(x * 0.028, z * 0.028)
        const hx = this.height(x + 3, z, side) - this.height(x - 3, z, side)
        const hz = this.height(x, z + 3, side) - this.height(x, z - 3, side)
        const slope = Math.hypot(hx, hz) / 6
        this.groundColor(x, y, z, lat, slope, tint)
        rgb.push(tint.r, tint.g, tint.b)
      }

      for (const side of [-1, 1]) {
        for (let r = startRow; r < endRow; r++) {
          const d0 = r * this.zStep - this.zStart
          const d1 = (r + 1) * this.zStep - this.zStart
          const sx0 = this.shoreX(side, d0), sx1 = this.shoreX(side, d1)
          for (let c = 0; c < cols - 1; c++) {
            const l0 = lats[c], l1 = lats[c + 1]
            const x00 = sx0 + side * l0, z00 = -d0, y00 = this.height(x00, z00, side)
            const x10 = sx0 + side * l1, z10 = -d0, y10 = this.height(x10, z10, side)
            const x01 = sx1 + side * l0, z01 = -d1, y01 = this.height(x01, z01, side)
            const x11 = sx1 + side * l1, z11 = -d1, y11 = this.height(x11, z11, side)
            if (side > 0) {
              pushVert(x00, y00, z00, l0, side); pushVert(x10, y10, z10, l1, side); pushVert(x11, y11, z11, l1, side)
              pushVert(x00, y00, z00, l0, side); pushVert(x11, y11, z11, l1, side); pushVert(x01, y01, z01, l0, side)
            } else {
              pushVert(x00, y00, z00, l0, side); pushVert(x11, y11, z11, l1, side); pushVert(x10, y10, z10, l1, side)
              pushVert(x00, y00, z00, l0, side); pushVert(x01, y01, z01, l0, side); pushVert(x11, y11, z11, l1, side)
            }
          }
        }
      }
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
      geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
      geo.computeVertexNormals()
      const mesh = new Mesh(geo, material)
      mesh.name = 'Windvale emerald valley'
      this.b.group.add(mesh)
    }

    // Grand sculpted Citadel Peninsula and distant sunlit alpine backdrop closing the finish horizon.
    const xyz: number[] = [], uv: number[] = [], rgb: number[] = []
    const endZ = -this.b.end
    const endH = (x: number, z: number) => {
      const dx = x - this.endX
      const dz = endZ - z
      if (dz < 80) return -2.6
      const bluff = smoothstep(82, 128, dz) * 26 * Math.exp(-((dx / 155) ** 2))
      const wings = smoothstep(100, 175, dz) * 14
      const backdrop = smoothstep(185, 420, dz) * (68 + 26 * Math.cos(dx * 0.014) + 14 * Math.sin(dx * 0.029))
      let h = -2.6 + bluff + wings + backdrop
      for (const pad of this.pads) {
        const dist = Math.hypot(x - pad.x, z - pad.z)
        if (dist < pad.radius + pad.blend) {
          const w = 1 - smoothstep(pad.radius, pad.radius + pad.blend, dist)
          h = h + (pad.y - h) * w
        }
      }
      return h
    }
    const pushEnd = (x: number, y: number, z: number) => {
      xyz.push(x, y, z)
      uv.push(x * 0.028, z * 0.028)
      const slope = Math.hypot(endH(x + 3, z) - endH(x - 3, z), endH(x, z + 3) - endH(x, z - 3)) / 6
      this.groundColor(x, y, z, Math.max(0, y * 2), slope, tint)
      rgb.push(tint.r, tint.g, tint.b)
    }
    const nx = 26, nz = 12
    for (let iz = 0; iz < nz; iz++) {
      const z0 = endZ - (80 + iz * 32)
      const z1 = endZ - (80 + (iz + 1) * 32)
      for (let ix = 0; ix < nx; ix++) {
        const x0 = this.endX - 390 + ix * 30
        const x1 = this.endX - 390 + (ix + 1) * 30
        const y00 = endH(x0, z0), y10 = endH(x1, z0), y01 = endH(x0, z1), y11 = endH(x1, z1)
        pushEnd(x0, y00, z0); pushEnd(x1, y10, z0); pushEnd(x1, y11, z1)
        pushEnd(x0, y00, z0); pushEnd(x1, y11, z1); pushEnd(x0, y01, z1)
      }
    }
    const endGeo = new BufferGeometry()
    endGeo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
    endGeo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    endGeo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
    endGeo.computeVertexNormals()
    const endMesh = new Mesh(endGeo, material)
    endMesh.name = 'Windvale citadel bluff'
    this.b.group.add(endMesh)
  }
}

// ---------------------------------------------------------------------------
// 4. ANIME FANTASY ARCHITECTURAL & LANDSCAPE PROPS
// ---------------------------------------------------------------------------

// Warm sunlit ochre-ivory layered anime limestone waterfall with emerald draped foliage
// (replaces dark snowy alpine cliff rocks with bright Genshin-inspired highland ledges).
function animeWaterfall(b: Landscape, lip: P, heading: number, width: number) {
  const height = lip[1], dx = Math.sin(heading), dz = Math.cos(heading)
  const at = (x: number, y: number, d: number): P => add(lip, x * dz + d * dx, y, d * dz - x * dx)
  const radius = width * 0.5
  const reach = 2.3 * Math.sqrt(height)

  // Layered warm ochre-ivory limestone terraces flanking the cascade, crowned with emerald grass & foliage.
  for (const sign of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const foot = at(sign * (radius + 3.2 + n * 3.1), -height - 1.5, -5.5 - n * 2.2)
      const h = height * (1.06 + 0.08 * Math.sin(n * 4.2 + sign) - 0.08 * n)
      b.terrace(foot, 8.2 - n * 0.45, 7.6 - n * 0.4, h, 0x5bc768, n % 2 ? 0xe5d6b6 : 0xd4c19a, 10, 0.10)
      if (n < 3) {
        b.canopy(add(foot, 0, h + 0.6, 0), 5.6 - n * 0.6, 4.6, n % 2 ? 0x45b864 : 0x74dc6c, 2, 7)
      }
    }
  }
  // Pale carved ochre cliff backdrop directly behind the ballistic water sheet.
  for (let i = -4; i <= 4; i++) {
    const foot = at(i * width * 0.12, -height - 1.5, -6.5)
    b.terrace(foot, 5.4, 4.8, height + 0.4, 0xd8c7a3, 0xc4b08a, 8, 0.08)
  }

  const xyz: number[] = [], uv: number[] = [], color: number[] = []
  const vertex = (i: number, j: number) => {
    const u = i / 24, t = j / 32
    const x = (u - 0.5) * width * (1 + 0.135 * t) + 0.36 * Math.sin(u * 19) * t
    const d = t < 0 ? t * 110 : t * reach + 0.47 * Math.sin(u * 31) * t
    xyz.push(...at(x, t < 0 ? 0.03 : -t * t * (height + 1.6), d))
    uv.push(u, t)
    color.push(1, 1, 1)
  }
  for (let i = 0; i < 24; i++) {
    for (let j = -4; j < 32; j++) {
      vertex(i, j); vertex(i + 1, j); vertex(i, j + 1)
      vertex(i, j + 1); vertex(i + 1, j); vertex(i + 1, j + 1)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new Float32BufferAttribute(color, 3))
  const material = new ShaderMaterial({
    side: DoubleSide,
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), clock: { value: 0 } },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 stream;
      void main() {
        stream = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 stream;
      uniform float clock;
      float hash(vec2 p) {
        vec3 h = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        float t = stream.y;
        vec2 p = vec2(stream.x, t - clock);
        float current = noise(p * vec2(12.0, 6.0));
        float jet = noise(p * vec2(41.0, 10.0) + current * 0.58);
        float foam = smoothstep(0.48, 0.88, current * 0.55 + jet * 0.64 + 0.11 * t);
        foam += 0.34 * exp(-abs(t) * 28.0) + 0.54 * smoothstep(0.76, 1.0, t);
        vec3 water = mix(vec3(0.10, 0.62, 0.78), vec3(0.32, 0.90, 0.94), current);
        gl_FragColor = vec4(mix(water, vec3(0.96, 1.0, 1.0), min(foam, 1.0)), 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const sheet = new Mesh(geo, material)
  sheet.name = 'Falling water'
  sheet.userData.noShadow = true
  sheet.userData.flow = (time: number) => { material.uniforms.clock.value = time * Math.sqrt(9.81 / (2 * height)) }
  b.group.add(sheet)

  for (let n = 0; n < 64; n++) {
    const x = radius * b.rand(-1.06, 1.06), d = reach + b.rand(-2.4, 4.0)
    const r = b.rand(0.55, 2.2)
    b.glow.rock(at(x, -height + 0.18, d), r, r * b.rand(0.35, 1.05), r * 1.2, b.pick([0xaef8ff, 0xf4ffff, 0xc8fcff]))
  }
}

// Sculpted sunlit pale ochre-ivory anime limestone rock outcrop with emerald mossy cap.
function limestoneOutcrop(b: Landscape, p: P, k: number, yaw: number) {
  const at = basis(p, yaw)
  b.terrace(add(p, 0, -2.5 * k, 0), 8.2 * k, 5.6 * k, 5.4 * k, 0x60ca68, 0xe4d6b8, 9, 0.12)
  b.rock(at(3.6 * k, 1.6 * k, 1.2 * k), 4.6 * k, 3.8 * k, 3.8 * k, 0xd9c7a4)
  b.rock(at(-3.2 * k, 0.8 * k, -1.4 * k), 3.8 * k, 2.9 * k, 3.4 * k, 0xe8dbc0)
}

// Colorful anime meadow wildflower cluster (golden dandelions, sky-blue windwheel asters, pink blooms).
function wildflowerPatch(b: Landscape, p: P, k: number) {
  const palette = [0xffe462, 0x6ae8ff, 0xffa6c9, 0xfffbe6]
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + (p[0] * 0.17)
    const r = (1.6 + (i % 3) * 1.4) * k
    const fp = radial(p, r, 0.35 * k, a)
    b.rock(fp, 0.72 * k, 0.42 * k, 0.72 * k, palette[i % palette.length])
  }
}

// Stylized Mondstadt emerald, mint, and golden-birch broadleaf tree with soft cel canopy.
function animeTree(b: Landscape, p: P, k: number, kind: 'emerald' | 'birch' | 'blossom') {
  const trunk = kind === 'birch' ? 0xe8dfd0 : oak
  b.cone(add(p, 0, -1.6, 0), 0.72 * k, 5.4 * k, 0.38 * k, trunk, 6)
  const fork = add(p, 0, 4.2 * k, 0)
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.45
    b.pole(fork, radial(p, 2.2 * k, 6.6 * k, a), 0.28 * k, trunk, 0.5)
  }
  const tones = kind === 'birch'
    ? [0xdca228, 0xf6ca4c, 0xffe67a]
    : kind === 'blossom'
      ? [0x34a88e, 0x5edbc2, 0xb8fff0]
      : [0x2a8a52, 0x4bc268, 0x8be672]
  b.canopy(add(p, 0, 5.8 * k, 0), 4.8 * k, 5.2 * k, tones[0], 2, 8)
  b.canopy(add(p, 1.8 * k, 7.6 * k, 0.9 * k), 3.4 * k, 3.8 * k, tones[1], 2, 7)
  b.canopy(add(p, -1.5 * k, 8.4 * k, -1.0 * k), 2.8 * k, 3.2 * k, tones[2], 2, 7)
}

// Luminous glowing cyan Anemo Wind-Ring halo (used on archways, floating islands & Citadel finale).
function windRing(b: Landscape, center: P, radius: number, yaw: number, thickness = 0.65, segs = 24) {
  const at = basis(center, yaw)
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    const p0 = at(Math.cos(a0) * radius, Math.sin(a0) * radius, 0)
    const p1 = at(Math.cos(a1) * radius, Math.sin(a1) * radius, 0)
    b.glow.pole(p0, p1, thickness, anemoGlow)
    // Inner luminous core ribbon + drifting cyan rune chevrons around the halo.
    const rIn = radius * 0.88
    if (i % 2 === 0) {
      b.glow.pole(
        at(Math.cos(a0) * rIn, Math.sin(a0) * rIn, 0),
        at(Math.cos(a1) * rIn, Math.sin(a1) * rIn, 0),
        thickness * 0.42,
        anemoCore,
      )
    }
    if (i % 6 === 0) {
      b.glow.rock(at(Math.cos(a0) * (radius + 1.1), Math.sin(a0) * (radius + 1.1), 0), thickness * 1.4, thickness * 1.4, thickness * 0.9, gold)
    }
  }
}

// Act 1 Hero Landmark: Winged Anemo Statue Sanctuary on a stepped marble terrace.
function statueSanctuary(b: Landscape, atlas: AnemoAtlas, p: P, yaw: number) {
  const at = basis(p, yaw)
  // Stepped circular marble sanctuary dais with glowing cyan rune ring.
  b.terrace(add(p, 0, -4, 0), 22, 22, 6.2, ivory, limestone, 12, 0.02)
  b.terrace(add(p, 0, 2.2, 0), 15.5, 15.5, 2.6, cream, ivory, 12, 0.01)
  b.terrace(add(p, 0, 4.8, 0), 9.2, 9.2, 2.2, ivory, gold, 10, 0.01)

  // Sculpted winged Wind-Archon figure rising from the sanctuary dais.
  const baseY = 7.0
  b.cone(at(0, baseY, 0), 4.2, 16.5, 1.9, ivory, 8)
  b.dome(at(0, baseY + 16.2, 0), 2.1, 2.8, ivory, 4, 8)
  // Sweeping twin carved marble wings arching gracefully outward.
  for (const s of [-1, 1]) {
    const sh = at(s * 1.8, baseY + 13.5, -0.4)
    const mid = at(s * 9.5, baseY + 21.0, -2.2)
    const tip = at(s * 15.5, baseY + 27.5, -4.4)
    const low = at(s * 11.2, baseY + 9.2, -2.5)
    b.tri(sh, mid, low, ivory, 1.08, 1.02, 0.90)
    b.tri(mid, tip, low, cream, 1.12, 1.16, 0.88)
    b.pole(sh, tip, 0.55, gold, 0.4)
  }
  // Radiant hovering Anemo orb cradled between the wings + overhead celestial halo.
  b.glow.dome(at(0, baseY + 13.8, 2.8), 1.9, 2.0, anemoCore, 4, 10)
  b.glow.dome(at(0, baseY + 13.8, 2.8), 1.9, -2.0, anemoGlow, 4, 10)
  windRing(b, at(0, baseY + 24.0, 0), 8.2, yaw, 0.45, 20)

  // Six carved rune sanctuary pillars ringing the terrace perimeter.
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.5
    const pp = radial(p, 17.5, 2.0, a)
    atlas.block(basis(pp, a), 0, 0, 0, 2.6, 13.5, 2.6, 9, 15)
    b.glow.rock(add(pp, 0, 14.6, 0), 0.85, 1.35, 0.85, anemoGlow)
  }
}

// Giant glowing cyan Wind-Ring Sky-Arch spanning cleanly above the surfway corridor.
function skyRingArch(b: Landscape, atlas: AnemoAtlas, s: number, ringRadius = 21) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 30 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const pierX = Math.max(f.width + 18, 30)

  for (const dir of [-1, 1]) {
    const px = dir * pierX
    atlas.block(at, px, -3, 0, 6.2, top + 6, 6.2, 9, 15)
    b.bevelBox(at(px, top + 3, 0), 7.2, 2.4, 7.2, ivory, 0.25)
    b.cone(at(px, top + 5.4, 0), 3.4, 9.5, 0.2, tealRoof, 8)
    b.glow.rock(at(px, top + 15.6, 0), 1.1, 1.8, 1.1, anemoGlow)
    // Arching stone wing arms cradling the floating cyan wind-ring.
    b.pole(at(px - dir * 2.5, top + 1.5, 0), at(dir * (ringRadius + 0.8), top + 7.5, 0), 0.72, ivory, 0.6)
  }
  windRing(b, at(0, top + 9.5, 0), ringRadius, f.heading, 0.75, 28)
}

// Monumental Mondstadt rotating timber-and-sail Windmill (GPU userData.spin, noShadow).
function mondstadtWindmill(
  b: Landscape, atlas: AnemoAtlas, rotorMat: MeshLambertMaterial,
  p: P, scale: number, yaw: number, speed: number, phase: number,
) {
  const at = basis(p, yaw)
  const k = scale
  const h = 25 * k
  const hub = at(0, h + 0.8 * k, 4.9 * k)

  // Dressed limestone bastion plinth + timbered windmill shaft.
  b.cone(add(p, 0, -5 * k, 0), 7.8 * k, 7.2 * k, 6.6 * k, limestone, 10)
  atlas.tower(add(p, 0, 2.0 * k, 0), 5.6 * k, h * 0.82, 12, 4, 8.2 * k)
  // Timber gallery balcony circling the upper mill neck.
  b.cone(add(p, 0, h * 0.66, 0), 6.2 * k, 0.85 * k, 6.2 * k, oak, 10)
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10
    const post = radial(add(p, 0, h * 0.68, 0), 5.9 * k, 0, a)
    b.pole(post, add(post, 0, 1.8 * k, 0), 0.14 * k, oak)
  }
  // Glowing lantern turret & timber tail-pole brace.
  b.pole(at(0, h * 0.84, -4.0 * k), at(0, 2.5 * k, -10.2 * k), 0.28 * k, oak)
  b.rock(hub, 1.15 * k, 1.15 * k, 1.45 * k, gold)

  // Sweeping 4-blade Mondstadt lattice sails (cream cloth + vibrant turquoise tip trim).
  const sailLen = 15.2 * k
  const xyz: number[] = [], rgb: number[] = []
  const cWood = new Color(oak), cSail = new Color(0xfff9ea), cTeal = new Color(tealRoof), cGold = new Color(gold)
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

  for (let i = 0; i < 4; i++) {
    const a = phase + i * TAU / 4
    const ca = Math.cos(a), sa = Math.sin(a)
    const pt = (r: number, t: number, z = 0): P => [r * ca - t * sa, r * sa + t * ca, z]
    pushQuad(pt(0, -0.24 * k, 0), pt(sailLen, -0.15 * k, 0), pt(sailLen, 0.15 * k, 0), pt(0, 0.24 * k, 0), cWood, 0.94)
    const r0 = 2.6 * k, r1 = sailLen - 2.4 * k, r2 = sailLen
    pushQuad(pt(r0, 0.20 * k, 0.08 * k), pt(r1, 0.18 * k, 0.08 * k), pt(r1, 2.75 * k, 0.28 * k), pt(r0, 2.95 * k, 0.28 * k), cSail, 1.08)
    pushQuad(pt(r1, 0.18 * k, 0.08 * k), pt(r2, 0.16 * k, 0.08 * k), pt(r2, 2.55 * k, 0.28 * k), pt(r1, 2.75 * k, 0.28 * k), cTeal, 1.05)
    // Gold pennant band & dark oak lattice rungs.
    pushQuad(pt(r1 - 0.55 * k, 0.18 * k, 0.11 * k), pt(r1, 0.18 * k, 0.11 * k), pt(r1, 2.75 * k, 0.30 * k), pt(r1 - 0.55 * k, 2.78 * k, 0.30 * k), cGold, 1.1)
    for (let j = 0; j < 5; j++) {
      const rr = r0 + (j / 4) * (r2 - r0)
      pushQuad(pt(rr - 0.08 * k, 0.1 * k, 0.12 * k), pt(rr + 0.08 * k, 0.1 * k, 0.12 * k), pt(rr + 0.08 * k, 2.82 * k, 0.30 * k), pt(rr - 0.08 * k, 2.82 * k, 0.30 * k), cWood, 0.86)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const rotor = new Mesh(geo, rotorMat)
  rotor.name = 'Windvale windmill sails'
  rotor.userData.noShadow = true
  rotor.position.set(hub[0], hub[1], hub[2])
  rotor.rotation.order = 'YXZ'
  rotor.rotation.y = -yaw
  rotor.userData.spin = (time: number) => {
    rotor.rotation.z = time * speed
  }
  b.group.add(rotor)
}

// Overhead stone lakeside bridge, aqueduct, or Citadel Gothic Wind-Arch aligned with windvaleCrossings.
function crossingBridge(b: Landscape, atlas: AnemoAtlas, s: number, kind: 'bridge' | 'aqueduct' | 'arch') {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 27 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const spanHalf = 27
  const halfDepth = kind === 'bridge' ? 5.6 : 3.4
  const archY = (x: number) => top - 4.4 * (x / (spanHalf + 1)) ** 2

  for (let x = -spanHalf; x < spanHalf; x += 4.5) {
    const y0 = archY(x), y1 = archY(x + 4.5)
    b.quad(at(x, y0, -halfDepth), at(x, y0, halfDepth), at(x + 4.5, y1, halfDepth), at(x + 4.5, y1, -halfDepth), limestone, 0.78, 0.90)
    b.quad(at(x, y0 + 2.6, -halfDepth), at(x, y0 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, -halfDepth), ivory, 1.0, 1.08)
    for (const zDir of [-1, 1]) {
      const z = zDir * halfDepth
      atlas.quadTile(kind === 'arch' ? 8 : 11, at(x, y0, z), at(x + 4.5, y1, z), at(x + 4.5, y1 + 3.6, z), at(x, y0 + 3.6, z), 0.9, 1.06)
      b.pole(at(x, y0 + 3.8, z), at(x + 4.5, y1 + 3.8, z), 0.30, kind === 'arch' ? gold : ivory)
      if (Math.abs(x) < 20 && Math.abs(Math.round(x)) % 9 === 0) {
        const post = at(x + 2.25, y0 + 3.8, z)
        b.pole(post, add(post, 0, 3.2, 0), 0.14, oak)
        b.glow.rock(add(post, 0, 3.6, 0), 0.65, 0.95, 0.65, kind === 'arch' ? anemoGlow : lanternGlow)
      }
    }
  }

  // Twin anchored bridge gatehouse piers firmly outside the ride corridor.
  const pierX = 32.5
  for (const dir of [-1, 1]) {
    const px = dir * pierX
    atlas.block(at, px, -3, 0, 8.2, top + 6, halfDepth * 2 + 3.6, kind === 'arch' ? 8 : 13, 15)
    atlas.tower(at(px, top + 3, 0), 4.6, kind === 'arch' ? 14 : 9, kind === 'arch' ? 6 : 0, kind === 'arch' ? 5 : 4, kind === 'arch' ? 14 : 9)
    b.glow.rock(at(px, top + (kind === 'arch' ? 32 : 22), 0), 0.9, 1.4, 0.9, kind === 'arch' ? anemoGlow : gold)
  }

  // Grand Citadel arch gets a luminous central Anemo rose crest high over the keystone.
  if (kind === 'arch') {
    windRing(b, at(0, top + 12.5, 0), 7.5, f.heading, 0.55, 20)
  }
}

// Levitating moss-and-rune floating rock island for Act 3, encircled by a glowing cyan wind-ring.
function floatingRuneIsland(b: Landscape, atlas: AnemoAtlas, center: P, radius: number, yaw: number, withArch: boolean) {
  const at = basis(center, yaw)
  // Inverted tapered craggy cliff underside + lush emerald grassy plateau top.
  b.cone(add(center, 0, -radius * 1.45, 0), 0.6, radius * 1.45, radius * 0.98, cliffOchre, 9)
  b.cone(add(center, 0, -radius * 1.15, 0), radius * 0.35, radius * 0.72, radius * 0.76, cliffShade, 7, radius * 0.18, -radius * 0.14)
  b.terrace(add(center, 0, -0.4, 0), radius * 1.04, radius * 0.96, 2.8, 0x52c468, cliffOchre, 10, 0.10)

  // Glowing cyan Anemo halo ring encircling the floating island + shimmering tether wind-ribbons below.
  windRing(b, add(center, 0, -radius * 0.25, 0), radius * 1.38, yaw, 0.42, 22)
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + yaw
    const topP = radial(center, radius * 0.55, -radius * 0.45, a)
    const botP = radial(center, radius * 0.28, -radius * 1.95 - i * 3.5, a + 0.5)
    b.glow.pole(topP, botP, 0.18, anemoGlow, 0.35)
  }

  // Miniature ancient ruin arch, rune obelisk & golden birch perched atop the floating cliff.
  if (withArch) {
    b.arch(at(0, 2.4, 0), radius * 0.72, radius * 0.78, 1.4, 2.2, yaw, ivory, 8)
    atlas.block(at, -radius * 0.42, 2.4, 1.5, 2.2, 6.5, 2.2, 9, 15)
  } else {
    atlas.block(at, 0, 2.4, 0, 3.0, 9.5, 3.0, 9, 15)
    b.glow.rock(at(0, 13.0, 0), 1.1, 1.7, 1.1, anemoGlow)
  }
  animeTree(b, at(radius * 0.38, 2.4, -radius * 0.2), Math.max(0.75, radius * 0.085), withArch ? 'birch' : 'blossom')
}

// Ancient weathered marble temple colonnade & broken ruin archway for Act 3.
function ruinColonnade(b: Landscape, atlas: AnemoAtlas, p: P, yaw: number, bays = 4) {
  const at = basis(p, yaw)
  const step = 6.2
  const span = bays * step
  // Stepped mossy marble stylobate platform.
  atlas.block(at, 0, -2.5, 0, span + 6, 4.2, 9.2, 11, 15)
  for (let i = 0; i <= bays; i++) {
    const x = -span * 0.5 + i * step
    const intact = i !== bays - 1
    const colH = intact ? 12.8 : 6.4
    b.cone(at(x, 1.7, 0), 1.15, colH, 0.96, ivory, 8)
    b.bevelBox(at(x, 1.7 + colH, 0), 2.6, 0.95, 2.6, cream, 0.14)
    if (intact && i < bays && i !== bays - 2) {
      atlas.block(at, x + step * 0.5, 1.7 + colH + 0.95, 0, step + 1.2, 2.2, 2.6, 9, 15)
    }
  }
  // Glowing cyan rune brazier beside the colonnade.
  b.cone(at(-span * 0.5 - 3.6, 1.6, 2.6), 1.4, 3.2, 1.1, limestone, 6)
  b.glow.rock(at(-span * 0.5 - 3.6, 5.4, 2.6), 0.9, 1.4, 0.9, anemoGlow)
}

// Charming lakeside timber pier & white-sailed skiff for Act 2.
function lakeBoat(b: Landscape, p: P, yaw: number, sailHex: number) {
  const at = basis(p, yaw)
  b.quad(at(-1.8, 0.9, -4.5), at(1.8, 0.9, -4.5), at(2.1, 0.9, 4.2), at(-2.1, 0.9, 4.2), oakLight, 0.92, 1.0)
  b.tri(at(-1.8, 0.9, -4.5), at(0, 1.2, -7.2), at(1.8, 0.9, -4.5), oak, 0.95)
  b.pole(at(0, 0.8, 0), at(0, 11.2, 0), 0.16, oak)
  b.tri(at(0, 10.6, 0.2), at(0, 2.4, 0.2), at(0, 2.6, 5.8), sailHex, 1.04, 0.94, 1.10)
  b.tri(at(0, 9.6, -0.2), at(0, 2.6, -4.6), at(0, 2.6, -0.2), ivory, 1.08, 0.96, 1.0)
  foam(b, p, 5.4, 2, 0xd8fff9)
}

// Act 4 Finale: Monumental Soaring Twin-Spire Gothic Fantasy Cathedral & Cliffside Citadel
// directly behind the FINISH line (guaranteed strong skyline silhouette above the ramp).
function cathedralCitadelFinale(b: Landscape, atlas: AnemoAtlas, valley: WindvaleValley) {
  const end = b.course.frame(b.course.length)
  const cx = end.x
  const cz = end.z - 178
  const deckY = 26
  valley.addPadAt(cx, cz, 56, 34, deckY)
  const p: P = [cx, deckY, cz]
  const at = basis(p, 0)

  // Tiered monumental ivory citadel terraces & curtain ramparts rising from the lake.
  atlas.block(at, 0, -deckY - 2, 46, 118, deckY + 4, 28, 13, 15)
  atlas.block(at, 0, 0, 18, 96, 16, 48, 8, 15)
  // Grand ceremonial stair cascade leading up from the lakefront quay to the Cathedral plaza.
  for (let i = 0; i < 6; i++) {
    block(b, at, 0, -14 + i * 5.2, 56 - i * 4.2, 26 - i * 1.4, 5.4, 5.6, i % 2 ? ivory : cream)
  }

  // Soaring Gothic Cathedral Central Nave & Grand Rose-Window Facade facing the finish line!
  const plazaY = 16
  atlas.cathedralWall(basis(at(0, plazaY, 6), 0), 34, 48, 52, true, 5)
  // Grand transept wings & luminous stained-glass clerestory.
  atlas.cathedralWall(basis(at(0, plazaY, -4), Math.PI * 0.5), 24, 38, 66, false, 4)

  // Towering Twin Gothic Bell-Spires flanking the Grand Rose Window facade (soaring to y ~ 142 m!).
  for (const s of [-1, 1]) {
    atlas.tower(at(s * 22, plazaY, 22), 7.8, 64, 6, 5, 36)
    // Flanking lower citadel bastion turrets with radiant turquoise roofs.
    atlas.tower(at(s * 46, 0, 34), 7.2, 42, 8, 4, 24)
    atlas.tower(at(s * 54, -4, 10), 6.4, 34, 0, 4, 20)
    // Glowing golden spire finials & flying stone buttresses.
    b.glow.rock(at(s * 22, plazaY + 101.5, 22), 1.6, 2.8, 1.6, gold)
    b.glow.rock(at(s * 46, 67.5, 34), 1.3, 2.2, 1.3, anemoGlow)
    b.pole(at(s * 28, plazaY + 12, 6), at(s * 17, plazaY + 34, 6), 1.25, ivory, 0.75)
    b.pole(at(s * 28, plazaY + 26, -6), at(s * 17, plazaY + 42, -6), 1.15, ivory, 0.75)
  }

  // Central Royal Crossing Spire crowned with a celestial glowing Anemo Halo!
  atlas.tower(at(0, plazaY + 28, -4), 8.6, 52, 6, 5, 42)
  b.glow.rock(at(0, plazaY + 123.5, -4), 2.2, 3.8, 2.2, anemoCore)
  windRing(b, at(0, plazaY + 112, -4), 16.5, 0, 0.85, 28)

  // Radiant glowing stained-glass sanctuary rose beacon visible from 250+ m down the final jump.
  b.glow.dome(at(0, plazaY + 36, 32.6), 7.2, 7.2, anemoGlow, 4, 12)
  b.glow.dome(at(0, plazaY + 36, 32.6), 7.2, -7.2, gold, 4, 12)

  // Noble townhouses and golden-birch gardens clustering along the lower Citadel walls.
  for (const s of [-1, 1]) {
    atlas.house(basis(at(s * 34, 2, 42), s * -0.25), 14, 11, 12, 1, 5.2, 4, false)
    atlas.house(basis(at(s * 58, 2, 26), s * -0.55), 13, 10, 11, 2, 4.8, 5, true)
    animeTree(b, at(s * 30, 16, 28), 1.25, 'birch')
    animeTree(b, at(s * 40, 16, 14), 1.35, 'emerald')
  }
}

// ---------------------------------------------------------------------------
// 5. FULL 4-ACT WINDVALE WORLD BUILDER
// ---------------------------------------------------------------------------
function buildWindvale(b: Landscape) {
  const valley = new WindvaleValley(b)
  const atlas = new AnemoAtlas(windvalePalette, windvaleGraphics)
  const rotorMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyAnimeCelLighting(rotorMat, { palette: windvalePalette, graphics: windvaleGraphics })

  // Register level terrain pads BEFORE building the continuous valley mesh so every
  // sanctuary, town terrace, windmill, and ruin colonnade sits completely flush!
  const shrinePad = valley.addPad(1, 154, 40, 26, 20, 18)
  const millPads = [
    { side: 1, d: 830, p: valley.addPad(1, 830, 52, 18, 16, 16), yaw: -0.75, speed: 0.44, phase: 0.3 },
    { side: -1, d: 1105, p: valley.addPad(-1, 1105, 50, 18, 16, 18), yaw: 0.68, speed: -0.38, phase: 1.1 },
    { side: 1, d: 1315, p: valley.addPad(1, 1315, 54, 18, 16, 20), yaw: -0.62, speed: 0.41, phase: 2.0 },
  ]

  // Act 2 Lakeside Town terraces on both banks.
  const townSites: Array<{ side: number; d: number; p: P; style: number; roof: number; w: number; depth: number; h: number }> = []
  for (let d = 740; d <= 1410; d += 56) {
    for (const side of [-1, 1]) {
      // Leave clear room around the three giant windmill pads.
      if (millPads.some(m => m.side === side && Math.abs(m.d - d) < 52)) continue
      const inland = 24 + (Math.floor(d / 56) % 2) * 16
      const p = valley.addPad(side, d, inland, 14, 14, 4.2)
      townSites.push({
        side,
        d,
        p,
        style: Math.floor(b.rand(0, 4)),
        roof: b.rand() > 0.35 ? 4 : 5,
        w: b.rand(12, 16.5),
        depth: b.rand(9.5, 13),
        h: b.rand(8.5, 13.5),
      })
    }
  }

  // Act 3 Ancient Ruin Colonnade pads.
  const ruinPads = [
    { side: -1, d: 1580, p: valley.addPad(-1, 1580, 44, 20, 16, 22), yaw: 0.42 },
    { side: 1, d: 1790, p: valley.addPad(1, 1790, 48, 20, 16, 28), yaw: -0.46 },
    { side: -1, d: 2040, p: valley.addPad(-1, 2040, 46, 20, 16, 26), yaw: 0.38 },
    { side: 1, d: 2180, p: valley.addPad(1, 2180, 44, 20, 16, 24), yaw: -0.32 },
  ]

  // Act 4 Noble Citadel Approach manor pads.
  const manorPads: Array<{ side: number; d: number; p: P }> = []
  for (let d = 2340; d <= 2780; d += 88) {
    for (const side of [-1, 1]) {
      const p = valley.addPad(side, d, 38 + (d % 3 === 0 ? 12 : 0), 16, 15, 16)
      manorPads.push({ side, d, p })
    }
  }

  // Act 1, 2, 3, and 4 hillside chapels, cottages & scenic ruin arches filling the emerald slopes!
  const hillChapels: Array<{ side: number; d: number; p: P; kind: 'cottage' | 'chapel' | 'ruin' }> = []
  for (const [side, d, inland, kind] of [
    [-1, 365, 58, 'cottage'], [1, 455, 62, 'chapel'], [-1, 595, 54, 'ruin'],
    [1, 980, 74, 'cottage'], [-1, 1185, 72, 'chapel'], [1, 1210, 82, 'cottage'],
    [-1, 1740, 68, 'ruin'], [1, 1935, 74, 'ruin'], [-1, 2145, 64, 'chapel'],
    [-1, 2450, 68, 'cottage'], [1, 2530, 70, 'chapel'], [-1, 2650, 64, 'cottage'],
  ] as const) {
    const p = valley.addPad(side, d, inland, 14, 14, 18)
    hillChapels.push({ side, d, p, kind })
  }

  // Register the Grand Cathedral Citadel peninsula pad, then build the continuous valley terrain!
  cathedralCitadelFinale(b, atlas, valley)
  valley.buildMesh()
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 1 (0 - 700 m): Hero Wind-Shrine Sanctuary, Sky-Ring Arch & Gorge Falls
  // -------------------------------------------------------------------------
  statueSanctuary(b, atlas, shrinePad, -0.58)
  skyRingArch(b, atlas, 242, 22)

  // Turquoise waterfall tumbling down sunlit ochre-ivory anime limestone ledges in Act 1.
  const wf1 = b.shore(-1, 318, 22, 30)
  animeWaterfall(b, [wf1[0], 44, wf1[2]], 1.38, 12)

  // Sunlit stone terrace pavilions and rune obelisks framing Act 1 bends.
  for (const [side, d, inland] of [[-1, 95, 34], [-1, 480, 38], [1, 560, 42]] as const) {
    const px = valley.shoreX(side, d) + side * inland
    const pz = -d
    const py = valley.height(px, pz, side)
    atlas.tower([px, py - 1.5, pz], 5.2, 12, 9, 4, 9)
    b.glow.rock([px, py + 21, pz], 0.9, 1.5, 0.9, anemoGlow)
  }
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 2 (700 - 1,480 m): Mondstadt Lakeside Town, Bridges & 3 Rotating Windmills
  // -------------------------------------------------------------------------
  for (const c of windvaleCrossings) {
    crossingBridge(b, atlas, c.s, c.kind)
  }

  for (const site of townSites) {
    const yaw = site.side < 0 ? -Math.PI * 0.44 + b.rand(-0.2, 0.2) : Math.PI * 0.44 + b.rand(-0.2, 0.2)
    const at = basis(site.p, yaw)
    // Dressed stone lakeside terrace under every town cottage.
    atlas.block(at, 0, -5.5, 0, site.w + 3.4, 5.6, site.depth + 3.4, 13, 15)
    atlas.house(at, site.w, site.depth, site.h, site.style, 4.4 + b.rand(0, 2.2), site.roof, site.style === 2)
    // Stone chimney + warm lakeside streetlamp.
    block(b, at, site.w * 0.28, site.h + 0.6, -site.depth * 0.2, 1.5, 6.2, 1.5, limestone)
    const lampP = at(-site.w * 0.45, 0, site.depth * 0.62)
    b.pole(lampP, add(lampP, 0, 4.8, 0), 0.14, oak)
    b.glow.rock(add(lampP, 0, 5.1, 0), 0.55, 0.78, 0.55, lanternGlow)
  }

  // Three monumental rotating Mondstadt windmills overlooking the mirror lake.
  for (const mill of millPads) {
    mondstadtWindmill(b, atlas, rotorMat, mill.p, 1.18, mill.yaw, mill.speed, mill.phase)
  }

  // Charming white-and-teal sailboats gliding on the shimmering Act 2 lake.
  for (const [side, d, sail] of [
    [-1, 820, tealRoof], [1, 935, crimson], [-1, 1045, gold], [1, 1185, tealRoof], [-1, 1290, royalRoof],
  ] as const) {
    const bx = valley.shoreX(side, d) - side * 12
    lakeBoat(b, [bx, 0, -d], side * 0.45 + 0.3, sail)
  }
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 3 (1,480 - 2,260 m): Ancient Ruin Colonnades, Twin Falls & Floating Islands
  // -------------------------------------------------------------------------
  for (const ruin of ruinPads) {
    ruinColonnade(b, atlas, ruin.p, ruin.yaw, 4)
  }

  // Six levitating moss-and-rune floating islands encircled by glowing cyan wind-rings.
  const floatingSpecs: Array<[side: number, d: number, extra: number, y: number, r: number, arch: boolean]> = [
    [1, 1545, 36, 70, 11.5, true],
    [-1, 1690, 44, 82, 13.0, false],
    [1, 1865, 38, 76, 12.5, true],
    [-1, 1965, 42, 86, 13.5, true],
    [1, 2110, 40, 74, 11.0, false],
    [-1, 2245, 46, 84, 12.8, true],
  ]
  for (const [side, d, extra, y, r, withArch] of floatingSpecs) {
    const pos = b.shore(side, d, r + 6, extra)
    floatingRuneIsland(b, atlas, [pos[0], y, pos[2]], r, side * 0.45, withArch)
  }

  // Dramatic twin waterfalls cascading down sunlit ochre-ivory Act 3 highland ledges.
  const wf2 = b.shore(-1, 1665, 22, 34)
  animeWaterfall(b, [wf2[0], 56, wf2[2]], 1.44, 14)
  const wf3 = b.shore(1, 2025, 22, 36)
  animeWaterfall(b, [wf3[0], 54, wf3[2]], -1.42, 14)

  // Luminous sky-ring framing the Act 3 double glide.
  skyRingArch(b, atlas, 1918, 23)
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // ACT 4 (2,260 - 2,920 m): Noble Manors, Wind-Shrine Obelisks & Sky-Rings
  // -------------------------------------------------------------------------
  for (const m of manorPads) {
    const yaw = m.side < 0 ? -Math.PI * 0.42 : Math.PI * 0.42
    const at = basis(m.p, yaw)
    atlas.block(at, 0, -6, 0, 19, 6.2, 15, 8, 15)
    atlas.house(at, 16, 12, 13, 2, 5.8, 5, true)
    atlas.tower(at(m.side * -7.5, 0, 5.2), 3.6, 19, 8, 4, 11)
    // Tall glowing wind-shrine obelisk lining the royal Citadel approach.
    const obP = at(0, 0, 10.5)
    atlas.block(basis(obP, yaw), 0, 0, 0, 2.4, 11.5, 2.4, 9, 15)
    b.glow.rock(add(obP, 0, 12.6, 0), 0.95, 1.6, 0.95, anemoGlow)
  }

  // Final giant luminous sky-ring framing the penultimate glide toward the Grand Cathedral!
  skyRingArch(b, atlas, 2778, 24)

  // Upper hillside Mondstadt cottages, wind-chapels & stone ruins enriching all 4 acts.
  for (const hc of hillChapels) {
    const yaw = hc.side < 0 ? -Math.PI * 0.42 : Math.PI * 0.42
    const at = basis(hc.p, yaw)
    if (hc.kind === 'cottage') {
      atlas.block(at, 0, -5, 0, 17, 5.2, 13, 13, 15)
      atlas.house(at, 14, 10.5, 10, 0, 4.8, 4, false)
    } else if (hc.kind === 'chapel') {
      atlas.block(at, 0, -5, 0, 18, 5.2, 14, 8, 15)
      atlas.house(at, 13, 12, 12, 6, 5.6, 5, true)
      atlas.tower(at(0, 0, 7.2), 3.8, 18, 8, 4, 12)
      b.glow.rock(at(0, 31, 7.2), 0.9, 1.4, 0.9, anemoGlow)
    } else {
      b.arch(at(0, 0, 0), 11, 13, 2.2, 3.2, yaw, ivory, 8)
      atlas.block(at, -8.5, 0, 0, 3.2, 9.5, 3.2, 9, 15)
      b.glow.rock(at(-8.5, 10.6, 0), 0.8, 1.3, 0.8, anemoGlow)
    }
  }
  b.section()
  atlas.flush(b)

  // -------------------------------------------------------------------------
  // 6. LUSH EMERALD/BIRCH GROVES, LIMESTONE OUTCROPS, WILDFLOWERS & FOAM
  // -------------------------------------------------------------------------
  let groveStep = 0
  for (let d = 30; d <= b.end + 110; d += 44) {
    groveStep++
    for (const side of [-1, 1]) {
      const sx = valley.shoreX(side, d)
      // Gentle shoreline turquoise foam accents.
      if (groveStep % 2 === 0) {
        foam(b, [sx - side * 2.2, 0, -d], 7.8, 2, 0xd8fff9)
      }
      // Sculpted sunlit pale-limestone anime outcrops & wildflower patches breaking up green slopes.
      if (groveStep % 2 === 1) {
        const ox = sx + side * b.rand(26, 68)
        const oz = -d + b.rand(-10, 10)
        if (!valley.inPad(ox, oz, 9)) {
          const oy = valley.height(ox, oz, side)
          if (oy > 4) limestoneOutcrop(b, [ox, oy, oz], b.rand(0.85, 1.45), b.rand(0, TAU))
        }
      }
      const fx = sx + side * b.rand(18, 52)
      const fz = -d + b.rand(-14, 14)
      if (!valley.inPad(fx, fz, 5)) {
        const fy = valley.height(fx, fz, side)
        if (fy > 2.2) wildflowerPatch(b, [fx, fy, fz], b.rand(1.0, 1.65))
      }
      // Mid-band and upper-band anime trees distributed naturally without cone repetition.
      for (const band of [16, 42, 76, 124]) {
        if (band >= 76 && b.rand() > 0.56) continue
        const tx = sx + side * (band + b.rand(-7, 7))
        const tz = -d + b.rand(-12, 12)
        if (valley.inPad(tx, tz, 6.5)) continue
        const ty = valley.height(tx, tz, side)
        if (ty < 2.2) continue
        const kind = d > 1450 && d < 2260
          ? (b.rand() < 0.42 ? 'blossom' : b.rand() < 0.72 ? 'birch' : 'emerald')
          : (b.rand() < 0.34 ? 'birch' : b.rand() < 0.18 ? 'blossom' : 'emerald')
        animeTree(b, [tx, ty, tz], b.rand(0.88, 1.38), kind)
      }
    }
    if (groveStep % 22 === 0) b.section()
  }
  b.section()
  atlas.flush(b)
}

// Custom anime cel-shaded world-space surface finish for static landscape geometry.
const windvaleSurfaceFragment = /* glsl */`
  float grass = smoothstep(0.02, 0.22, color.g - color.r * 0.85);
  float rock = (1.0 - grass) * (1.0 - smoothstep(0.18, 0.52, abs(color.r - color.b)));
  // Stylized emerald-mint grass brushwork & sunlit golden dappled tufts.
  float tuft = sin(pos.x * 0.52 + pos.z * 0.34 + coarse * 6.5) * 0.5 + 0.5;
  color *= 1.0 + grass * (0.14 * tuft - 0.06 + 0.16 * (fine - 0.5));
  color += grass * vec3(0.06, 0.09, 0.015) * smoothstep(0.56, 0.88, coarse);
  // Warm ochre-ivory cel-stepped limestone cliff strata.
  float strata = pos.y * 0.58 + coarse * 2.1 + 0.07 * (pos.x + pos.z);
  float ledge = smoothstep(0.35, 0.72, 0.5 + 0.5 * cos(strata * 4.2));
  color *= 1.0 + rock * (0.14 * ledge - 0.07 + 0.12 * (coarse - 0.5));
  // Subtle turquoise shoreline sheen near water level.
  float wet = exp(-max(0.0, pos.y) * 0.52);
  color = mix(color, color * vec3(0.76, 0.94, 0.92), wet * 0.35);
`

export const windvaleWorld: MapWorld = {
  palette: windvalePalette,
  fogDensity: 0.0023,
  shadowOffset: [-190, 255, -130],
  sky: { custom: buildAnimeSky },
  water: { reflections: true },
  track: { customDeck: buildAnemoDeck, gateColor: 0xe8dfd0 },
  particles: { kind: 'seeds', tint: 0xd8fff0, count: 165 },
  camera: {
    landscape: { position: [-16, 15, 22], pitch: -0.18, yaw: -0.22, narrowX: 9, narrowYaw: -0.32, mirrorByBank: false, absoluteY: false },
    portrait: { position: [-13, 18, 34], yaw: -0.14 },
  },
  graphics: windvaleGraphics,
  surfaceFinish(material, _course, grain) {
    applyAnimeCelLighting(material, {
      palette: windvalePalette,
      graphics: windvaleGraphics,
      grain,
      surfaceKey: 'windvale-terrain',
      surfaceFragment: windvaleSurfaceFragment,
    })
  },
  buildScenery: buildWindvale,
}
