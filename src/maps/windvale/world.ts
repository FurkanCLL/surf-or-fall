import {
  BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group,
  MathUtils, Mesh, MeshLambertMaterial, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils,
} from 'three'
import { point } from '../../game/types'
import { foam } from '../../world/env/island'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type { GraphicsConfig, MapWorld, Palette, SkyBuildContext, TrackDeckContext } from '../../world/types'
import {
  AnemoAtlas, applyAnimeCelLighting, createInkOutlineMaterial, makeInkOutlineMesh,
  paintAnimeMeadowGround, type At,
} from './anemoAtlas'
import { windvaleCrossings } from './course'

const ivory = 0xfaf3e4
const cream = 0xf2e6cf
const limestone = 0xe0d6c2
const karstWarm = 0xdcb98a
const karstCream = 0xecd9b6
const karstShade = 0xb58d64
const oak = 0x5c3a23
const oakLight = 0x8f623c
const tealRoof = 0x1f9ab5
const vermilion = 0xc93b2e
const anemoGlow = 0x5ef8eb
const anemoCore = 0xd2fffb
const gold = 0xf5c54a
const lanternGlow = 0xffe48c

const TRACK_RENDER_ORDER = -10

const windvalePalette: Palette = {
  zenith: 0x1486e6,
  horizon: 0xffe9c4,
  haze: 0xdaf3fa,
  light: 0xfff4d4,
  deep: 0x0d729c,
  shoal: 0x4ce6d8,
  accent: 0x1bc4ad,
  pad: 0x20eed8,
  dark: false,
  elevation: 0.26,
  azimuth: -0.24,
}

const windvaleGraphics: GraphicsConfig = {
  exposure: 1.04,
  bloomStrength: 0.22,
  bloomThreshold: 0.80,
  bloomRadius: 1.0,
  sunScatter: 0.36,
  wrapDiffuse: 0.44,
  aoStrength: 0.20,
  vignette: 0.08,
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
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, up(v), up(u), tint, 0.84, 1.04)
  b.quad(up(a), up(c), up(e), up(f), tint, 1.06, 1.06)
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

// Flush current landscape section and attach a crisp smooth-normal BackSide anime
// ink-outline twin to every solid MeshLambertMaterial batch (skipping emissive glow).
function flushWithOutline(b: Landscape, outlineMat: ShaderMaterial) {
  const before = b.group.children.length
  b.section()
  for (let i = before; i < b.group.children.length; i++) {
    const m = b.group.children[i]
    if (m instanceof Mesh && m.material instanceof MeshLambertMaterial) {
      b.group.add(makeInkOutlineMesh(m.geometry, outlineMat, 'Windvale scenery ink'))
    }
  }
}

// ---------------------------------------------------------------------------
// 1. CUSTOM GENSHIN-STYLE ANIME SKY (Cel-Shaded Cloud Castles & Floating Sky-Isle)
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
    vec3 midAqua = vec3(0.24, 0.78, 0.96);
    vec3 sky = mix(horizon, midAqua, smoothstep(-0.02, 0.24, y));
    sky = mix(sky, zenith, smoothstep(0.16, 0.62, y));
    sky = mix(sky, zenith * 0.62, smoothstep(0.56, 0.96, y));
    sky += glow * warm * 0.28;

    // Sweeping anime sunbeams and crisp solar disc.
    float sunAng = atan(d.y - sun.y, d.x - sun.x);
    float rays = smoothstep(0.25, 0.95, 0.5 + 0.5 * sin(sunAng * 10.0 + t * 0.06));
    sky += glow * rays * exp(-dist * 3.8) * 0.16;
    sky += glow * (0.013 / (0.036 + dist) + 0.28 * exp(-dist * 13.0));
    float disc = 1.0 - smoothstep(0.044, 0.047, dist);
    sky = mix(sky, vec3(1.0, 0.99, 0.90), disc);

    // Subtle distant floating Celestia-like Sky-Isle Sanctuary high in the clouds.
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
      vec3 isleCol = mix(vec3(0.66, 0.84, 0.96), vec3(1.0, 0.98, 0.90), smoothstep(-0.08, 0.25, iq.y));
      sky = mix(sky, isleCol, sil * 0.68);
    }

    // Bold cel-shaded billowing anime cumulus cloud castles (crisp cream tops, periwinkle shadows).
    if (y > -0.02 && y < 0.68) {
      vec2 cp = vec2(angle * 2.8 + seed * 0.17 + t * 0.0028, y * 5.0);
      float macro = fbm(cp);
      float billow = fbm(cp * 2.2 + vec2(0.0, macro * 0.45 - t * 0.004));
      float domeBand = smoothstep(-0.01, 0.10, y) * (1.0 - smoothstep(0.26, 0.58, y));
      float cloudVal = (macro * 0.66 + billow * 0.34) - (0.42 + y * 0.28) - 0.22 * exp(-dist * 5.0);
      float cloudAlpha = smoothstep(-0.008, 0.014, cloudVal) * domeBand;
      if (cloudAlpha > 0.002) {
        float shadeGrad = smoothstep(-0.02, 0.16, y - 0.09 - (macro - 0.5) * 0.16);
        float celLight = smoothstep(0.32, 0.40, shadeGrad);
        float crownRim = smoothstep(0.68, 0.76, shadeGrad + warm * 0.22);
        vec3 cloudBase = vec3(0.58, 0.70, 0.92);
        vec3 cloudMid = mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.95, 0.87), warm * 0.52);
        vec3 cloudTop = vec3(1.0, 0.996, 0.96);
        vec3 cloudCol = mix(cloudBase, cloudMid, celLight);
        cloudCol = mix(cloudCol, cloudTop, crownRim);
        sky = mix(sky, cloudCol, cloudAlpha * 0.96);
      }
      float wisp = fbm(vec2(angle * 5.4 - t * 0.0018, y * 13.0));
      float wispMask = smoothstep(0.62, 0.82, wisp) * smoothstep(0.18, 0.36, y) * (1.0 - smoothstep(0.55, 0.78, y));
      sky = mix(sky, vec3(1.0, 0.98, 0.93), wispMask * 0.38);
    }

    // Dramatic distant snow-capped Dragonspine-style cel-shaded anime alpine peaks.
    if (y > -0.04 && y < 0.30) {
      for (int i = 0; i < 2; ++i) {
        float layer = float(i);
        float ridge = fbm(vec2(angle * (5.4 + layer * 2.9) + seed + layer * 3.4, layer * 2.7 + 0.5));
        float peakH = (0.235 - layer * 0.068) * (0.30 + ridge * 0.92) - 0.028;
        peakH *= 1.0 - 0.46 * exp(-dist * 3.0);
        if (y >= peakH + 0.002) continue;
        float slope = max(peakH - y, 0.0);
        float snowCap = (1.0 - smoothstep(0.015, 0.032, slope)) * (1.0 - layer * 0.45);
        vec3 farBlue = mix(vec3(0.46, 0.70, 0.93), vec3(0.35, 0.62, 0.82), layer);
        vec3 ridgeCol = mix(farBlue, vec3(0.96, 0.99, 1.0), snowCap * 0.78);
        ridgeCol = mix(ridgeCol, haze, 0.30 - layer * 0.10 + smoothstep(0.025, 0.16, slope) * 0.50);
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
// 2. CRISP INK-LINED ANIME ALABASTER & ANEMO-TEAL SURFWAY DECK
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
    float rawB = max(0.0, dot(normal, light));
    // Crisp 2-step anime cel shading on the marble surfway.
    float brightness = mix(rawB, 0.42 + 0.58 * smoothstep(0.35, 0.46, rawB), 0.72);
    float shine = smoothstep(0.28, 0.52, pow(max(0.0, dot(reflect(normalize(ray), normal), light)), 24.0)) * 0.34;

    vec3 shade = mix(vec3(0.76, 0.86, 0.94), vec3(1.0, 0.97, 0.90), 0.36 + 0.62 * brightness);
    float tileS = tiles(s, 7.0);
    float tileU = tiles(u, 0.333333) * 12.0;
    float slab = grain(vec2(floor(u * 3.0), floor(s / 7.0)));
    vec3 ink = vec3(0.08, 0.12, 0.21);
    vec3 goldFiligree = vec3(0.97, 0.76, 0.24);
    float gap = min(lip.x, lip.y);

    vec3 paint = shade * (0.98 + 0.03 * slab) + shine * sunlight;

    // Crisp hand-drawn anime ink stone slab seams & gilded studs.
    float seam = max(band(tileS, 0.022), band(tileU, 0.015));
    paint = mix(paint, ink, 0.56 * seam);
    if (depth < 31.0) {
      float stud = length(vec2(tileS - 0.15, tileU - 0.15));
      paint = mix(paint, goldFiligree, 0.68 * band(stud, 0.038) * (1.0 - smoothstep(8.0, 30.0, depth)));
    }

    // Crisp ink-outlined Anemo-teal & burnished gold side borders.
    float marker = 1.0 - smoothstep(0.145, 0.148, edge);
    float shimmer = 0.5 + 0.5 * sin(s * 0.22 - clock * 3.2);
    vec3 tealRail = accent * (0.86 + 0.22 * brightness + 0.08 * shimmer);
    paint = mix(paint, tealRail, marker);
    paint = mix(paint, ink, 0.96 * max(band(edge - 0.025, 0.018), band(edge - 0.152, 0.009)));
    paint = mix(paint, goldFiligree, max(band(edge - 0.025, 0.010), band(edge - 0.168, 0.008)));
    paint = mix(paint, vec3(0.86, 1.0, 0.98), 0.92 * band(edge - 0.060, 0.005));
    paint = mix(paint, ink, 0.95 * band(edge - 0.004, 0.004));

    float dash = mod(s + abs(edge - 0.106) * 19.0 + 5.0, 20.0) - 5.0;
    float arrows = max(band(dash - 1.0, 0.32), max(band(dash - 2.45, 0.32), band(dash - 3.9, 0.32)));
    paint = mix(paint, vec3(0.98, 1.0, 0.99), arrows * band(edge - 0.106, 0.03) * 0.96);

    // Bold ink-and-gold double-jump launch stripes.
    if (gap < 18.5) {
      float extended = lip.z * step(lip.y, lip.x);
      vec3 launch = mix(accent, vec3(1.0, 0.68, 0.06), extended);
      float lipBand = max(band(gap - 0.7, 0.7), extended * band(gap - 4.1, 0.85));
      paint = mix(paint, ink, lipBand);
      paint = mix(paint, launch, lipBand * band(tiles(u * 12.0 + s * 0.6, 2.0), 0.53));
      paint = mix(paint, launch, max(band(gap - 1.6, 0.11), extended * band(gap - 5.3, 0.14)));
      paint = mix(paint, launch, extended * band(edge - 0.108, 0.052) * band(gap - 9.0, 9.0));
    }

    // Crisp cel-shaded Anemo wind-rune boost pads & animated lead-in chevrons.
    if (pad.z > 0.999) {
      float x = abs(pad.x);
      float y = pad.y;
      float halfLength = pad.w;
      float approach = y + 0.52 * x + halfLength - 4.0;
      float cue = band(approach + 12.0, 0.40) + band(approach + 21.0, 0.36) + band(approach + 30.0, 0.32);
      float fade = smoothstep(-36.0, -8.0, y);
      paint = mix(paint, boost, cue * band(x, 1.42) * (0.52 + 0.42 * fade));
      float cut = max(x - 2.21, abs(y) + 0.55 * x - halfLength - 0.45);
      float outline = 1.0 - smoothstep(-0.05, 0.05, cut);
      paint = mix(paint, ink, outline);
      float windWave = 0.86 + 0.14 * cos(x * 0.7 + y * 0.35 - clock * 5.0);
      paint = mix(paint, boost, outline * windWave);
      paint = mix(paint, ink, band(cut + 0.19, 0.085) * outline);
      float chevron = y + 0.63 * x + halfLength - 2.4;
      float spacing = (halfLength * 2.0 - 3.84) / max(2.0, floor((halfLength * 2.0 - 3.84) / 2.25));
      float mark = band(tiles(chevron, spacing), 0.49) * step(-0.8, chevron) * step(chevron, halfLength * 2.0 - 3.0);
      paint = mix(paint, vec3(1.0), mark * band(x, 1.66) * outline);
    }

    if (abs(s - finish) < 2.5) {
      float flag = mod(floor(u * 12.0) + floor(s - finish), 2.0);
      paint = mix(paint, mix(ink, vec3(1.0), flag), band(s - finish, 2.0));
    }

    paint *= mix(vec3(1.0), vec3(0.46, 0.56, 0.76), lip.w);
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

  const inkC = new Color(0x182238)
  const stripe = new Color(style.accent)
  const goldTrim = new Color(gold)
  const marble = new Color(ivory)
  const keelSlate = new Color(0x284b68)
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
      // Crisp ink-trimmed marble, gold, and Anemo-teal keel beneath the surfway.
      const profile: [number, number, Color][] = [
        [-1, 0, inkC], [-1, -0.22, goldTrim], [-1, -0.78, stripe], [-0.99, -0.92, inkC],
        [-0.98, -1.28, marble], [-0.93, -1.38, goldTrim], [0, -3.25, keelSlate],
        [0.93, -1.38, goldTrim], [0.98, -1.28, marble], [0.99, -0.92, inkC], [1, -0.78, stripe], [1, -0.22, goldTrim], [1, 0, inkC],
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
// 3. DENSE GPU-SWAYING ANIME GRASS & WILDFLOWER CARPET (ZERO BARE GREEN SLOPES!)
// ---------------------------------------------------------------------------
class AnimeMeadow {
  private material: ShaderMaterial
  private xyz = new Float32Array(131072)
  private uv = new Float32Array(87384)
  private rgb = new Float32Array(131072)
  private vCount = 0
  private palette = new Map<number, Color>()

  constructor() {
    this.material = new ShaderMaterial({
      side: DoubleSide,
      fog: true,
      uniforms: { ...UniformsUtils.clone(UniformsLib.fog), clock: { value: 0 } },
      vertexShader: `
        #include <fog_pars_vertex>
        attribute vec3 color;
        uniform float clock;
        varying vec3 vColor;
        varying float vTip;
        varying float vWave;
        void main() {
          vColor = color;
          vTip = uv.y;
          vec3 p = position;
          float gustA = sin(p.x * 0.055 + p.z * 0.042 - clock * 2.2);
          float gustB = sin(p.x * 0.12 - p.z * 0.08 - clock * 3.1 + uv.x * 5.0);
          float bend = (gustA * 0.72 + gustB * 0.28) * (uv.y * uv.y);
          p.x += bend * 0.75;
          p.z += bend * 0.38;
          p.y -= abs(bend) * 0.18 * uv.y;
          vWave = gustA * 0.5 + 0.5;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec3 vColor;
        varying float vTip;
        varying float vWave;
        void main() {
          // Crisp 2-step anime cel blade shading: dark blue-green root -> vibrant sunlit crown.
          float cel = smoothstep(0.28, 0.42, vTip);
          vec3 rootTint = vColor * vec3(0.45, 0.62, 0.72);
          vec3 topTint = vColor * (1.05 + 0.16 * smoothstep(0.55, 0.85, vWave));
          vec3 col = mix(rootTint, topTint, cel);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
  }

  private ensure(extraVerts: number) {
    if ((this.vCount + extraVerts) * 3 <= this.xyz.length) return
    const next = this.xyz.length * 2
    const nx = new Float32Array(next), nr = new Float32Array(next)
    const nu = new Float32Array(Math.ceil((next / 3) * 2))
    nx.set(this.xyz); nr.set(this.rgb); nu.set(this.uv)
    this.xyz = nx; this.rgb = nr; this.uv = nu
  }

  private push(p: P, u: number, v: number, hex: number, shade: number) {
    let col = this.palette.get(hex)
    if (!col) {
      col = new Color(hex)
      this.palette.set(hex, col)
    }
    const i3 = this.vCount * 3, i2 = this.vCount * 2
    this.xyz[i3] = p[0]; this.xyz[i3 + 1] = p[1]; this.xyz[i3 + 2] = p[2]
    this.rgb[i3] = col.r * shade; this.rgb[i3 + 1] = col.g * shade; this.rgb[i3 + 2] = col.b * shade
    this.uv[i2] = u; this.uv[i2 + 1] = v
    this.vCount++
  }

  // Stylized anime grass tuft (3 crossed curved blades + colorful Genshin wildflower bloom).
  tuft(b: Landscape, root: P, scale = 1, act = 1) {
    const phase = b.rand(0, 1)
    const a0 = b.rand(0, TAU)
    this.ensure(12)
    for (let i = 0; i < 3; i++) {
      const a = a0 + i * (Math.PI / 3) + b.rand(-0.22, 0.22)
      const cx = Math.cos(a), cz = Math.sin(a)
      const h = b.rand(1.45, 2.55) * scale
      const hw = 0.42 * scale
      const leanX = -cz * h * 0.26, leanZ = cx * h * 0.26
      const ox = cx * b.rand(-0.6, 0.6) * scale, oz = cz * b.rand(-0.6, 0.6) * scale
      const baseHex = act === 2 ? (i % 2 ? 0x62c458 : 0x8cd64c) : (i % 2 ? 0x4cc462 : 0x7be668)
      const tipHex = act === 2 ? 0xd8f062 : 0xb8f674
      const bL: P = [root[0] + ox - cx * hw, root[1] - 0.35, root[2] + oz - cz * hw]
      const bR: P = [root[0] + ox + cx * hw, root[1] - 0.35, root[2] + oz + cz * hw]
      const tip: P = [root[0] + ox + leanX, root[1] + h, root[2] + oz + leanZ]
      this.push(bL, phase, 0, baseHex, 0.85)
      this.push(bR, phase, 0, baseHex, 0.92)
      this.push(tip, phase, 1, tipHex, 1.12)
    }
    if (b.rand() < 0.48) {
      // Bright Genshin dandelions, sky-blue windwheel asters, coral poppies & cream blooms!
      const flower = act === 2
        ? (b.rand() < 0.55 ? 0xffd84a : 0xff7048)
        : (b.rand() < 0.38 ? 0xffe864 : b.rand() < 0.72 ? 0x62eaff : b.rand() < 0.88 ? 0xff9ec8 : 0xfffce8)
      const fx = root[0] + b.rand(-0.9, 0.9) * scale
      const fz = root[2] + b.rand(-0.9, 0.9) * scale
      const fy = root[1] + b.rand(1.15, 2.0) * scale
      const sz = 0.44 * scale
      this.push([fx - sz, fy, fz], phase, 0.8, flower, 1.06)
      this.push([fx + sz, fy, fz + sz * 0.5], phase, 0.8, flower, 1.08)
      this.push([fx, fy + sz * 1.45, fz - sz * 0.3], phase, 0.96, flower, 1.18)
    }
  }

  flush(b: Landscape) {
    if (!this.vCount) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(this.xyz.slice(0, this.vCount * 3), 3))
    geo.setAttribute('uv', new BufferAttribute(this.uv.slice(0, this.vCount * 2), 2))
    geo.setAttribute('color', new BufferAttribute(this.rgb.slice(0, this.vCount * 3), 3))
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Swaying anime meadow'
    mesh.userData.noShadow = true
    mesh.userData.flow = (time: number) => { this.material.uniforms.clock.value = time }
    b.group.add(mesh)
    this.vCount = 0
  }
}

// ---------------------------------------------------------------------------
// 4. CONTINUOUS SCULPTED EMERALD ANIME VALLEY WITH LEVEL CITY & RUIN PADS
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
      const bayOpen = Math.exp(-(((d - 1080) / 300) ** 2)) * 18
      const citadelBay = d > b.end - 40 ? smoothstep(b.end - 40, b.end + 115, d) * 32 : 0
      rawL.push(leftEdge - bayOpen - citadelBay)
      rawR.push(rightEdge + bayOpen + citadelBay)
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

    const shelf = smoothstep(0, 18, lat) * 6.0
    const waveA = Math.sin(d * 0.0082 + side * 1.1) * Math.cos(lat * 0.015 + 0.5)
    const waveB = Math.sin(d * 0.0175 - lat * 0.021 + side * 2.1) * 0.54
    const terraceStep = Math.sin(lat * 0.072 + Math.sin(d * 0.011) * 1.5) * 2.8 * smoothstep(12, 72, lat) * (1 - smoothstep(130, 210, lat))
    const hills = smoothstep(10, 145, lat) * (25 + 14 * waveA + 9 * waveB) + terraceStep
    const ridge = smoothstep(125, 435, lat) * (88 + 34 * Math.sin(d * 0.0058 + side * 1.9) + 20 * Math.cos(d * 0.0124 - side))
    return Math.max(0.2, shelf + hills + ridge)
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

  addPad(side: number, d: number, inland: number, radius: number, blend = 14, minH = 3.2): P {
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
    const d = -z
    if (y < 0.7) {
      out.setHex(0xe2d0aa)
      return
    }
    // Far outer Dragonspine-style cel-shaded azure-and-snow alpine peaks.
    if (lat > 225 && y > 78) {
      const snow = smoothstep(104, 148, y)
      out.setHex(0x6496c8).lerp(new Color(0xe4f4ff), snow * 0.78)
      return
    }
    // Steep anime cliff walls show warm ochre-terracotta Liyue / Mondstadt limestone strata.
    if (slope > 0.50) {
      const t = smoothstep(0.50, 0.84, slope)
      const rockHex = d > 700 && d < 1480 ? 0xd8a872 : 0xe5d4b2
      out.setHex(0x66c464).lerp(new Color(rockHex), t)
      return
    }
    if (y < 3.6 && lat < 16) {
      out.setHex(0x46b472).lerp(new Color(0x7ade68), smoothstep(0.7, 3.6, y))
      return
    }
    const patch = Math.sin(x * 0.011 + Math.cos(z * 0.0085) * 1.5) * Math.cos(z * 0.009 - x * 0.005)
    const dapple = Math.sin(x * 0.032 - z * 0.024) * 0.5 + 0.5
    // Act 2 Liyue highlands pick up warm autumn-gold meadow patches alongside emerald grass.
    if (d > 720 && d < 1460 && patch > 0.25) {
      out.setHex(0x9ed44c).lerp(new Color(0xe4cc54), dapple * 0.65)
    } else if (patch > 0.42) {
      out.setHex(0x88dc56).lerp(new Color(0xbcf06c), dapple * 0.62)
    } else if (patch < -0.50) {
      out.setHex(0x36a468).lerp(new Color(0x56c878), dapple * 0.55)
    } else {
      out.setHex(0x4ec062).lerp(new Color(0x8ae66a), 0.36 + dapple * 0.54)
    }
    out.multiplyScalar(0.94 + smoothstep(12, 95, y) * 0.14)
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
    const rowsPerChunk = 50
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

    // Grand Citadel peninsula and towering snow-capped cel-shaded alpine backdrop behind FINISH.
    const xyz: number[] = [], uv: number[] = [], rgb: number[] = []
    const endZ = -this.b.end
    const endH = (x: number, z: number) => {
      const dx = x - this.endX
      const dz = endZ - z
      if (dz < 80) return -2.6
      const bluff = smoothstep(82, 128, dz) * 26 * Math.exp(-((dx / 155) ** 2))
      const wings = smoothstep(100, 175, dz) * 16
      const backdrop = smoothstep(185, 420, dz) * (88 + 32 * Math.cos(dx * 0.014) + 18 * Math.sin(dx * 0.029))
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
      const lat = Math.max(0, endZ - z)
      this.groundColor(x, y, z, lat, slope, tint)
      rgb.push(tint.r, tint.g, tint.b)
    }
    const nx = 26, nz = 12
    for (let iz = 0; iz < nz; iz++) {
      const z0 = endZ - (80 + iz * 32), z1 = endZ - (80 + (iz + 1) * 32)
      for (let ix = 0; ix < nx; ix++) {
        const x0 = this.endX - 390 + ix * 30, x1 = this.endX - 390 + (ix + 1) * 30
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
// 5. GENSHIN ANIME ARCHITECTURE, KARST PILLARS, RUINS & STYLIZED TREES
// ---------------------------------------------------------------------------

// Lean, striking anime trees (pine spire, golden Liyue ginkgo, sakura/mint blossom)
// built with crisp silhouettes so ink outlines pop like sticker art!
function animeTree(b: Landscape, p: P, k: number, kind: 'pine' | 'ginkgo' | 'blossom' | 'oak') {
  const trunk = kind === 'blossom' ? 0x6d4b42 : oak
  if (kind === 'pine') {
    b.cone(add(p, 0, -2.2, 0), 0.72 * k, 6.2 * k, 0.34 * k, trunk, 6)
    const tiers = [
      [3.8, 4.4, 5.2, 0x22784e],
      [7.2, 3.6, 5.0, 0x2f9958],
      [10.4, 2.7, 4.8, 0x48be66],
      [13.2, 1.7, 4.2, 0x76df72],
    ] as const
    for (const [y, r, h, hex] of tiers) {
      b.cone(add(p, 0, y * k, 0), r * k, h * k, 0.25 * k, hex, 7)
    }
    return
  }
  b.cone(add(p, 0, -2.2, 0), 0.82 * k, 6.0 * k, 0.42 * k, trunk, 6)
  const fork = add(p, 0, 4.4 * k, 0)
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.45
    b.pole(fork, radial(p, 2.6 * k, 6.8 * k, a), 0.32 * k, trunk, 0.5)
  }
  const tones = kind === 'ginkgo'
    ? [0xdc941e, 0xf8c636, 0xffe870]
    : kind === 'blossom'
      ? [0xdf6e96, 0xff9ec0, 0xffd6e6]
      : [0x268a4e, 0x4ac464, 0x86ea70]
  b.rock(add(p, 0, 6.8 * k, 0), 4.6 * k, 2.7 * k, 4.4 * k, tones[0])
  b.rock(add(p, 2.4 * k, 8.2 * k, 1.1 * k), 3.6 * k, 2.3 * k, 3.4 * k, tones[1])
  b.rock(add(p, -2.2 * k, 8.6 * k, -1.0 * k), 3.3 * k, 2.2 * k, 3.2 * k, tones[1])
  b.rock(add(p, 0.4 * k, 10.2 * k, 0.2 * k), 3.0 * k, 2.0 * k, 2.8 * k, tones[2])
}

// Liyue Jueyun Karst towering vertical layered stone crag pillar with emerald moss crown!
function karstPillar(b: Landscape, p: P, radius: number, height: number, yaw: number) {
  const at = basis(p, yaw)
  const segs = 7
  // Three asymmetric stacked stepped limestone shafts tapering gracefully upward with flat crown!
  b.cone(add(p, 0, -8, 0), radius * 1.18, height * 0.42 + 8, radius * 0.94, karstShade, segs)
  b.cone(at(radius * 0.12, height * 0.36, -radius * 0.08), radius * 0.98, height * 0.38, radius * 0.84, karstWarm, segs)
  b.cone(at(-radius * 0.08, height * 0.68, radius * 0.06), radius * 0.86, height * 0.32, radius * 0.92, karstCream, segs)
  // Lush emerald grass & moss cap overhanging the flat karst summit.
  b.terrace(at(-radius * 0.08, height - 1.5, radius * 0.06), radius * 0.98, radius * 0.94, 3.4, 0x52c864, karstCream, 8, 0.08)
  // Flanking secondary crag buttress shoulder so no two karst spires read like plain cylinders.
  b.cone(at(radius * 0.82, -6, radius * 0.28), radius * 0.64, height * 0.56 + 6, radius * 0.42, karstWarm, 6)
  b.terrace(at(radius * 0.82, height * 0.56 - 1.2, radius * 0.28), radius * 0.48, radius * 0.46, 2.4, 0x62d46a, karstWarm, 7, 0.10)
  // Clinging pine or golden ginkgo perched right on the dramatic karst summit!
  animeTree(b, at(radius * 0.16, height + 1.4, -radius * 0.12), Math.max(0.85, radius * 0.095), height > 60 ? 'ginkgo' : 'pine')
}

// Fortified Mondstadt dressed stone city curtain wall & battlements hugging the hillside.
function cityWallSegment(b: Landscape, atlas: AnemoAtlas, a: P, c: P, height: number, watchtower = false) {
  const dx = c[0] - a[0], dz = c[2] - a[2]
  const len = Math.hypot(dx, dz)
  if (len < 4) return
  const yaw = Math.atan2(dz, dx)
  const mid: P = [(a[0] + c[0]) * 0.5, Math.min(a[1], c[1]) - 6, (a[2] + c[2]) * 0.5]
  const at = basis(mid, yaw)
  const wallH = height + 6 + Math.abs(a[1] - c[1])
  atlas.block(at, 0, 0, 0, len + 2, wallH, 4.2, 13, 13)
  // Crenellated stone merlons along the top parapet.
  const count = Math.max(3, Math.floor(len / 5.5))
  for (let i = 0; i < count; i++) {
    const lx = -len * 0.44 + (i / Math.max(1, count - 1)) * len * 0.88
    block(b, at, lx, wallH, 1.4, 2.2, 2.0, 1.4, ivory)
  }
  if (watchtower) {
    atlas.tower(add(a, 0, -5, 0), 4.6, height + 9, 8, 4, 10)
    b.glow.rock(add(a, 0, height + 15.2, 0), 0.8, 1.3, 0.8, lanternGlow)
  }
}

// Warm sunlit ochre-ivory layered anime limestone waterfall draped with emerald foliage.
function animeWaterfall(b: Landscape, lip: P, heading: number, width: number) {
  const height = lip[1], dx = Math.sin(heading), dz = Math.cos(heading)
  const at = (x: number, y: number, d: number): P => add(lip, x * dz + d * dx, y, d * dz - x * dx)
  const radius = width * 0.5
  const reach = 2.3 * Math.sqrt(height)

  // Outward-wound stepped ochre-ivory limestone cliff pillars & emerald foliage drapes
  // (avoids inward-wound terrace walls so BackSide ink outlines stay razor-clean at all distances).
  for (const sign of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const foot = at(sign * (radius + 3.2 + n * 3.1), -height - 1.5, -5.5 - n * 2.2)
      const h = height * (1.06 + 0.08 * Math.sin(n * 4.2 + sign) - 0.08 * n)
      b.cone(foot, 8.6 - n * 0.45, h, 7.2 - n * 0.4, n % 2 ? karstCream : karstWarm, 8)
      b.rock(add(foot, 0, h + 1.0, 0), 7.4 - n * 0.45, 2.4, 6.8 - n * 0.4, 0x56cc68)
      if (n < 3) {
        b.rock(add(foot, 0, h + 3.2, 0), 5.2 - n * 0.5, 3.0, 4.8 - n * 0.5, n % 2 ? 0x3eb862 : 0x76e66e)
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    const foot = at(i * width * 0.12, -height - 1.5, -6.5)
    b.cone(foot, 5.6, height + 0.4, 4.9, karstWarm, 7)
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
        float foam = smoothstep(0.46, 0.84, current * 0.55 + jet * 0.64 + 0.11 * t);
        foam += 0.36 * exp(-abs(t) * 28.0) + 0.56 * smoothstep(0.75, 1.0, t);
        vec3 water = mix(vec3(0.10, 0.64, 0.82), vec3(0.36, 0.94, 0.96), smoothstep(0.35, 0.65, current));
        gl_FragColor = vec4(mix(water, vec3(0.97, 1.0, 1.0), smoothstep(0.35, 0.55, min(foam, 1.0))), 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const sheet = new Mesh(geo, material)
  sheet.name = 'Falling water'
  sheet.userData.noShadow = true
  sheet.userData.flow = (time: number) => { material.uniforms.clock.value = time * Math.sqrt(9.81 / (2 * height)) }
  b.group.add(sheet)

  for (let n = 0; n < 52; n++) {
    const x = radius * b.rand(-1.06, 1.06), d = reach + b.rand(-2.4, 4.0)
    const r = b.rand(0.55, 2.1)
    b.glow.rock(at(x, -height + 0.18, d), r, r * b.rand(0.35, 1.0), r * 1.2, b.pick([0xb2f8ff, 0xf6ffff, 0xcdfcff]))
  }
}

// Luminous glowing cyan Anemo Wind-Ring halo.
function windRing(b: Landscape, center: P, radius: number, yaw: number, thickness = 0.65, segs = 24) {
  const at = basis(center, yaw)
  for (let i = 0; i < segs; i++) {
    const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
    const p0 = at(Math.cos(a0) * radius, Math.sin(a0) * radius, 0)
    const p1 = at(Math.cos(a1) * radius, Math.sin(a1) * radius, 0)
    b.glow.pole(p0, p1, thickness, anemoGlow)
    const rIn = radius * 0.88
    if (i % 2 === 0) {
      b.glow.pole(at(Math.cos(a0) * rIn, Math.sin(a0) * rIn, 0), at(Math.cos(a1) * rIn, Math.sin(a1) * rIn, 0), thickness * 0.42, anemoCore)
    }
    if (i % 6 === 0) {
      b.glow.rock(at(Math.cos(a0) * (radius + 1.1), Math.sin(a0) * (radius + 1.1), 0), thickness * 1.4, thickness * 1.4, thickness * 0.9, gold)
    }
  }
}

// Hero Opening Landmark: Grand Statue of the Wind Archon on a terraced Mondstadt marble plaza.
function statueSanctuary(b: Landscape, atlas: AnemoAtlas, p: P, yaw: number) {
  const at = basis(p, yaw)
  b.terrace(add(p, 0, -8, 0), 24, 24, 10.2, ivory, limestone, 12, 0.02)
  b.terrace(add(p, 0, 2.2, 0), 16.5, 16.5, 2.8, cream, ivory, 12, 0.01)
  b.terrace(add(p, 0, 5.0, 0), 9.6, 9.6, 2.4, ivory, gold, 10, 0.01)

  const baseY = 7.4
  b.cone(at(0, baseY, 0), 4.6, 19.5, 2.1, ivory, 8)
  b.dome(at(0, baseY + 19.2, 0), 2.3, 3.0, ivory, 4, 8)
  for (const s of [-1, 1]) {
    const sh = at(s * 2.0, baseY + 15.5, -0.4)
    const mid = at(s * 11.2, baseY + 24.5, -2.4)
    const tip = at(s * 18.2, baseY + 32.0, -4.8)
    const low = at(s * 12.6, baseY + 10.5, -2.6)
    b.tri(sh, mid, low, ivory, 1.08, 1.02, 0.90)
    b.tri(mid, tip, low, cream, 1.12, 1.16, 0.88)
    b.pole(sh, tip, 0.62, gold, 0.4)
  }
  b.glow.dome(at(0, baseY + 15.8, 3.0), 2.2, 2.2, anemoCore, 4, 10)
  b.glow.dome(at(0, baseY + 15.8, 3.0), 2.2, -2.2, anemoGlow, 4, 10)
  windRing(b, at(0, baseY + 27.5, 0), 9.5, yaw, 0.52, 20)

  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.5
    const pp = radial(p, 19.0, 2.0, a)
    atlas.block(basis(pp, a), 0, 0, 0, 2.8, 15.5, 2.8, 9, 13)
    b.glow.rock(add(pp, 0, 16.6, 0), 0.95, 1.5, 0.95, anemoGlow)
  }
}

// Giant glowing cyan Wind-Ring Sky-Arch spanning cleanly above the surfway corridor.
function skyRingArch(b: Landscape, atlas: AnemoAtlas, s: number, ringRadius = 22) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 30 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const pierX = Math.max(f.width + 18, 30)

  for (const dir of [-1, 1]) {
    const px = dir * pierX
    atlas.block(at, px, -3, 0, 6.4, top + 6, 6.4, 9, 13)
    b.bevelBox(at(px, top + 3, 0), 7.4, 2.4, 7.4, ivory, 0.25)
    b.cone(at(px, top + 5.4, 0), 3.6, 10.5, 0.2, tealRoof, 8)
    b.glow.rock(at(px, top + 16.6, 0), 1.1, 1.8, 1.1, anemoGlow)
    b.pole(at(px - dir * 2.5, top + 1.5, 0), at(dir * (ringRadius + 0.8), top + 7.5, 0), 0.72, ivory, 0.6)
  }
  windRing(b, at(0, top + 9.5, 0), ringRadius, f.heading, 0.78, 28)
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

  b.cone(add(p, 0, -9 * k, 0), 8.6 * k, 11.2 * k, 6.8 * k, limestone, 10)
  atlas.tower(add(p, 0, 2.0 * k, 0), 5.6 * k, h * 0.82, 12, 15, 8.6 * k)
  b.cone(add(p, 0, h * 0.66, 0), 6.4 * k, 0.9 * k, 6.4 * k, oak, 10)
  b.pole(at(0, h * 0.84, -4.0 * k), at(0, -1.5 * k, -10.2 * k), 0.30 * k, oak)
  b.rock(hub, 1.2 * k, 1.2 * k, 1.5 * k, gold)

  const sailLen = 15.8 * k
  const xyz: number[] = [], rgb: number[] = []
  const cInk = new Color(0x182238), cSail = new Color(0xfffaf0), cTeal = new Color(tealRoof), cGold = new Color(gold)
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
    pushQuad(pt(0, -0.28 * k, 0), pt(sailLen, -0.18 * k, 0), pt(sailLen, 0.18 * k, 0), pt(0, 0.28 * k, 0), cInk, 1.0)
    const r0 = 2.6 * k, r1 = sailLen - 2.6 * k, r2 = sailLen
    pushQuad(pt(r0, 0.22 * k, 0.08 * k), pt(r1, 0.20 * k, 0.08 * k), pt(r1, 2.9 * k, 0.28 * k), pt(r0, 3.1 * k, 0.28 * k), cSail, 1.08)
    pushQuad(pt(r1, 0.20 * k, 0.08 * k), pt(r2, 0.18 * k, 0.08 * k), pt(r2, 2.7 * k, 0.28 * k), pt(r1, 2.9 * k, 0.28 * k), cTeal, 1.06)
    pushQuad(pt(r1 - 0.55 * k, 0.20 * k, 0.11 * k), pt(r1, 0.20 * k, 0.11 * k), pt(r1, 2.9 * k, 0.30 * k), pt(r1 - 0.55 * k, 2.92 * k, 0.30 * k), cGold, 1.12)
    for (let j = 0; j < 5; j++) {
      const rr = r0 + (j / 4) * (r2 - r0)
      pushQuad(pt(rr - 0.10 * k, 0.1 * k, 0.12 * k), pt(rr + 0.10 * k, 0.1 * k, 0.12 * k), pt(rr + 0.10 * k, 2.95 * k, 0.30 * k), pt(rr - 0.10 * k, 2.95 * k, 0.30 * k), cInk, 1.0)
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

// Overhead Liyue vermilion-and-gold arched bridges (Act 2) and Gothic Citadel Arch (Act 4).
function crossingBridge(b: Landscape, atlas: AnemoAtlas, s: number, kind: 'bridge' | 'aqueduct' | 'arch') {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 27 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const spanHalf = 27
  const halfDepth = kind === 'bridge' ? 5.6 : 3.6
  const archY = (x: number) => top - 4.4 * (x / (spanHalf + 1)) ** 2
  const isLiyue = kind !== 'arch'

  for (let x = -spanHalf; x < spanHalf; x += 4.5) {
    const y0 = archY(x), y1 = archY(x + 4.5)
    b.quad(at(x, y0, -halfDepth), at(x, y0, halfDepth), at(x + 4.5, y1, halfDepth), at(x + 4.5, y1, -halfDepth), isLiyue ? 0xdccaa4 : limestone, 0.84, 0.96)
    b.quad(at(x, y0 + 2.6, -halfDepth), at(x, y0 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, halfDepth), at(x + 4.5, y1 + 2.6, -halfDepth), ivory, 1.0, 1.08)
    for (const zDir of [-1, 1]) {
      const z = zDir * halfDepth
      atlas.quadTile(isLiyue ? 11 : 8, at(x, y0, z), at(x + 4.5, y1, z), at(x + 4.5, y1 + 3.8, z), at(x, y0 + 3.8, z), 0.94, 1.08)
      b.pole(at(x, y0 + 4.0, z), at(x + 4.5, y1 + 4.0, z), 0.34, isLiyue ? vermilion : gold)
      if (Math.abs(x) < 20 && Math.abs(Math.round(x)) % 9 === 0) {
        const post = at(x + 2.25, y0 + 4.0, z)
        b.pole(post, add(post, 0, 3.4, 0), 0.16, isLiyue ? vermilion : ivory)
        b.glow.rock(add(post, 0, 3.8, 0), 0.75, 1.05, 0.75, isLiyue ? 0xff9a44 : anemoGlow)
      }
    }
  }

  const pierX = 32.5
  for (const dir of [-1, 1]) {
    const px = dir * pierX
    atlas.block(at, px, -3, 0, 8.6, top + 6, halfDepth * 2 + 3.8, isLiyue ? 13 : 8, 13)
    if (isLiyue) {
      atlas.jadePavilion(at(px, top + 3, 0), 6.2, 11)
      b.glow.rock(at(px, top + 19.2, 0), 1.0, 1.5, 1.0, lanternGlow)
    } else {
      atlas.tower(at(px, top + 3, 0), 4.8, 15, 6, 5, 15)
      b.glow.rock(at(px, top + 34, 0), 1.0, 1.6, 1.0, anemoGlow)
    }
  }

  if (kind === 'arch') {
    windRing(b, at(0, top + 12.5, 0), 8.2, f.heading, 0.58, 20)
  }
}

// Stormterror-inspired curved circular ruined sky-temple amphitheater colonnade for Act 3!
function ruinAmphitheater(b: Landscape, atlas: AnemoAtlas, p: P, yaw: number, radius = 22, bays = 5) {
  const at = basis(p, yaw)
  for (let i = 0; i <= bays; i++) {
    const a = -0.85 + (i / bays) * 1.7
    const px = Math.sin(a) * radius
    const pz = (Math.cos(a) - 1) * radius
    const intact = i !== bays - 1
    const colH = intact ? 18.5 : 10.5
    atlas.block(at, px, -8, pz, 3.4, colH + 8, 3.4, 9, 13)
    b.bevelBox(at(px, colH, pz), 4.2, 1.4, 4.2, ivory, 0.16)
    if (intact && i < bays && i !== bays - 2) {
      const aNext = -0.85 + ((i + 1) / bays) * 1.7
      const nx = Math.sin(aNext) * radius, nz = (Math.cos(aNext) - 1) * radius
      const midP = at((px + nx) * 0.5, colH + 1.2, (pz + nz) * 0.5)
      const span = Math.hypot(nx - px, nz - pz)
      const segYaw = yaw + Math.atan2(nz - pz, nx - px)
      b.arch(at((px + nx) * 0.5, colH - 4.5, (pz + nz) * 0.5), span * 0.72, 6.2, 1.5, 2.4, segYaw, ivory, 6)
      atlas.block(basis(midP, segYaw), 0, 0.5, 0, span + 1.4, 2.4, 2.8, 10, 13)
    }
  }
  b.glow.rock(at(0, 6.5, 4), 1.4, 2.2, 1.4, anemoGlow)
}

// Levitating moss-and-rune floating rock island for Act 3 archipelago.
function floatingRuneIsland(b: Landscape, atlas: AnemoAtlas, center: P, radius: number, yaw: number, withArch: boolean) {
  const at = basis(center, yaw)
  b.cone(add(center, 0, -radius * 1.45, 0), 0.6, radius * 1.45, radius * 0.98, karstWarm, 8)
  b.cone(add(center, 0, -radius * 1.15, 0), radius * 0.35, radius * 0.72, radius * 0.76, karstShade, 6, radius * 0.18, -radius * 0.14)
  b.terrace(add(center, 0, -0.4, 0), radius * 1.06, radius * 0.98, 3.0, 0x56cc68, karstCream, 9, 0.10)

  windRing(b, add(center, 0, -radius * 0.25, 0), radius * 1.40, yaw, 0.44, 20)
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + yaw
    b.glow.pole(radial(center, radius * 0.55, -radius * 0.45, a), radial(center, radius * 0.28, -radius * 2.0 - i * 3.5, a + 0.5), 0.20, anemoGlow, 0.35)
  }

  if (withArch) {
    b.arch(at(0, 2.4, 0), radius * 0.74, radius * 0.80, 1.5, 2.4, yaw, ivory, 7)
    atlas.block(at, -radius * 0.42, 2.4, 1.5, 2.4, 7.2, 2.4, 9, 13)
  } else {
    atlas.block(at, 0, 2.4, 0, 3.2, 10.5, 3.2, 9, 13)
    b.glow.rock(at(0, 14.0, 0), 1.2, 1.8, 1.2, anemoGlow)
  }
  animeTree(b, at(radius * 0.38, 2.4, -radius * 0.2), Math.max(0.8, radius * 0.088), withArch ? 'ginkgo' : 'blossom')
}

// Lakeside white-sailed skiff + wooden harbor pier.
function lakeBoat(b: Landscape, p: P, yaw: number, sailHex: number) {
  const at = basis(p, yaw)
  b.quad(at(-1.8, 0.9, -4.5), at(1.8, 0.9, -4.5), at(2.1, 0.9, 4.2), at(-2.1, 0.9, 4.2), oakLight, 0.92, 1.0)
  b.tri(at(-1.8, 0.9, -4.5), at(0, 1.2, -7.2), at(1.8, 0.9, -4.5), oak, 0.95)
  b.pole(at(0, 0.8, 0), at(0, 11.4, 0), 0.16, oak)
  b.tri(at(0, 10.8, 0.2), at(0, 2.4, 0.2), at(0, 2.6, 5.8), sailHex, 1.06, 0.96, 1.12)
  b.tri(at(0, 9.8, -0.2), at(0, 2.6, -4.6), at(0, 2.6, -0.2), ivory, 1.08, 0.98, 1.0)
  foam(b, p, 5.4, 2, 0xd8fff9)
}

// Helper to place a richly detailed Mondstadt half-timbered house deeply grounded into the hillside.
function mondstadtHouse(
  b: Landscape, atlas: AnemoAtlas, p: P, yaw: number,
  w: number, d: number, h: number, wallTile: number, roofTile: number, hip: boolean,
) {
  const at = basis(p, yaw)
  // Deep dressed limestone foundation plinth guarantees zero floating corners on sloped hills!
  atlas.block(at, 0, -9.5, 0, w + 2.8, 9.6, d + 2.8, 13, 13)
  atlas.house(at, w, d, h, wallTile, 4.6 + (w * 0.12), roofTile, hip)
  block(b, at, w * 0.28, h + 0.6, -d * 0.2, 1.5, 6.2, 1.5, limestone)
}

// Act 4 Finale: Colossal Ink-Outlined Twin-Spire Gothic Fantasy Cathedral & Fortress Citadel.
function cathedralCitadelFinale(b: Landscape, atlas: AnemoAtlas, valley: WindvaleValley) {
  const end = b.course.frame(b.course.length)
  const cx = end.x
  const cz = end.z - 178
  const deckY = 26
  valley.addPadAt(cx, cz, 62, 34, deckY)
  const p: P = [cx, deckY, cz]
  const at = basis(p, 0)

  atlas.block(at, 0, -deckY - 2, 46, 128, deckY + 4, 28, 13, 13)
  atlas.block(at, 0, 0, 18, 104, 16, 48, 8, 13)
  for (let i = 0; i < 6; i++) {
    block(b, at, 0, -14 + i * 5.2, 56 - i * 4.2, 26 - i * 1.4, 5.4, 5.6, i % 2 ? ivory : cream)
  }

  const plazaY = 16
  atlas.cathedralWall(basis(at(0, plazaY, 6), 0), 36, 50, 54, true, 5)
  atlas.cathedralWall(basis(at(0, plazaY, -4), Math.PI * 0.5), 24, 40, 68, false, 4)

  for (const s of [-1, 1]) {
    atlas.tower(at(s * 23, plazaY, 22), 8.2, 66, 6, 5, 38)
    atlas.tower(at(s * 48, 0, 34), 7.6, 44, 8, 4, 24)
    atlas.tower(at(s * 58, -4, 10), 6.8, 36, 0, 15, 22)
    b.glow.rock(at(s * 23, plazaY + 105.5, 22), 1.8, 3.0, 1.8, gold)
    b.glow.rock(at(s * 48, 69.5, 34), 1.4, 2.4, 1.4, anemoGlow)
    b.pole(at(s * 29, plazaY + 12, 6), at(s * 18, plazaY + 36, 6), 1.3, ivory, 0.75)
    b.pole(at(s * 29, plazaY + 26, -6), at(s * 18, plazaY + 44, -6), 1.2, ivory, 0.75)
  }

  atlas.tower(at(0, plazaY + 28, -4), 9.0, 54, 6, 5, 44)
  b.glow.rock(at(0, plazaY + 127.5, -4), 2.4, 4.0, 2.4, anemoCore)
  windRing(b, at(0, plazaY + 115, -4), 17.5, 0, 0.90, 28)

  b.glow.dome(at(0, plazaY + 37, 33.6), 7.6, 7.6, anemoGlow, 4, 12)
  b.glow.dome(at(0, plazaY + 37, 33.6), 7.6, -7.6, gold, 4, 12)

  // Cascading royal capital townhouses framing the Cathedral cliff wings.
  for (const s of [-1, 1]) {
    mondstadtHouse(b, atlas, at(s * 36, 4, 42), s * -0.25, 15, 11, 13, 1, 15, false)
    mondstadtHouse(b, atlas, at(s * 62, 4, 28), s * -0.52, 14, 10, 12, 2, 4, true)
    mondstadtHouse(b, atlas, at(s * 76, 12, 8), s * -0.38, 15, 11, 13, 0, 5, false)
    animeTree(b, at(s * 30, 16, 28), 1.25, 'ginkgo')
    animeTree(b, at(s * 42, 16, 14), 1.35, 'pine')
  }
}

// ---------------------------------------------------------------------------
// 6. FULL 4-ACT PACKED GENSHIN ANIME WORLD BUILDER
// ---------------------------------------------------------------------------
function buildWindvale(b: Landscape) {
  const valley = new WindvaleValley(b)
  const outlineMat = createInkOutlineMaterial(1.0, 0x161f34)
  const atlas = new AnemoAtlas(windvalePalette, windvaleGraphics, outlineMat)
  const meadow = new AnimeMeadow()
  const rotorMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyAnimeCelLighting(rotorMat, { palette: windvalePalette, graphics: windvaleGraphics })

  // Register level terrain pads for hero sanctuaries, 5 windmills, and cascading city rows!
  const shrinePad = valley.addPad(1, 128, 42, 24, 18, 22)
  const millPads = [
    // 3 hero Act 1 Mondstadt Harbor windmills (visible right from the opening stretch!)
    { side: -1, d: 135, p: valley.addPad(-1, 135, 50, 18, 15, 22), yaw: 0.68, speed: -0.44, phase: 0.2 },
    { side: 1, d: 215, p: valley.addPad(1, 215, 54, 18, 15, 24), yaw: -0.72, speed: 0.40, phase: 1.0 },
    { side: -1, d: 490, p: valley.addPad(-1, 490, 52, 18, 15, 20), yaw: 0.62, speed: -0.38, phase: 1.8 },
    // 2 towering Act 4 Mondstadt Capital windmills flanking the final Cathedral approach!
    { side: -1, d: 2425, p: valley.addPad(-1, 2425, 54, 18, 15, 24), yaw: 0.64, speed: -0.42, phase: 0.6 },
    { side: 1, d: 2635, p: valley.addPad(1, 2635, 54, 18, 15, 24), yaw: -0.66, speed: 0.39, phase: 1.5 },
  ]

  // Act 1 PACKED 3-TIER MONDSTADT WALLED HARBOR CITY (d = 35..670)
  type HouseSite = { side: number; d: number; p: P; w: number; depth: number; h: number; wall: number; roof: number; hip: boolean }
  const act1Houses: HouseSite[] = []
  const roofs = [4, 15, 4, 5, 15]
  for (const [tierIdx, inlandBase, step] of [[0, 20, 42], [1, 46, 54], [2, 76, 68]] as const) {
    for (let d = 35 + tierIdx * 16; d <= 665; d += step) {
      for (const side of [-1, 1]) {
        if (side === 1 && Math.abs(d - 128) < 44 && tierIdx <= 1) continue
        if (side === -1 && Math.abs(d - 325) < 42) continue
        if (millPads.some(m => m.side === side && Math.abs(m.d - d) < 38 && tierIdx === 1)) continue
        const inland = inlandBase + b.rand(-4, 6)
        const p = valley.addPad(side, d, inland, 11, 11, 5 + tierIdx * 9)
        act1Houses.push({
          side, d, p,
          w: b.rand(12.5, 17.5), depth: b.rand(9.5, 13.0), h: b.rand(9.0, 14.5),
          wall: Math.floor(b.rand(0, 4)),
          roof: roofs[Math.floor(b.rand(0, roofs.length))],
          hip: b.rand() > 0.6,
        })
      }
    }
  }

  // Act 4 PACKED 3-TIER MONDSTADT CAPITAL CITY (d = 2280..2860)
  const act4Houses: HouseSite[] = []
  for (const [tierIdx, inlandBase, step] of [[0, 22, 46], [1, 50, 58], [2, 82, 74]] as const) {
    for (let d = 2280 + tierIdx * 18; d <= 2860; d += step) {
      for (const side of [-1, 1]) {
        if (millPads.some(m => m.side === side && Math.abs(m.d - d) < 40 && tierIdx === 1)) continue
        const p = valley.addPad(side, d, inlandBase + b.rand(-4, 6), 11, 11, 8 + tierIdx * 10)
        act4Houses.push({
          side, d, p,
          w: b.rand(13.0, 18.0), depth: b.rand(10.0, 13.5), h: b.rand(10.0, 15.5),
          wall: Math.floor(b.rand(0, 4)),
          roof: roofs[Math.floor(b.rand(0, roofs.length))],
          hip: b.rand() > 0.55,
        })
      }
    }
  }

  // Register Cathedral finale peninsula pad, then build the continuous valley terrain!
  cathedralCitadelFinale(b, atlas, valley)
  valley.buildMesh()

  // -------------------------------------------------------------------------
  // ACT 1 (0 - 720 m): PACKED MONDSTADT WALLED HARBOR CITY & WIND ARCHON PLAZA
  // -------------------------------------------------------------------------
  statueSanctuary(b, atlas, shrinePad, -0.56)
  skyRingArch(b, atlas, 236, 22)

  // Fortified Mondstadt waterfront stone city walls & crenellated watchtowers along both banks!
  for (const side of [-1, 1]) {
    let prevW: P | null = null
    for (let d = 28; d <= 650; d += 56) {
      if (side === -1 && Math.abs(d - 325) < 46) { prevW = null; continue }
      const wx = valley.shoreX(side, d) + side * 9.5
      const wz = -d
      const wy = Math.max(4.5, valley.height(wx, wz, side))
      const cur: P = [wx, wy, wz]
      if (prevW) cityWallSegment(b, atlas, prevW, cur, 7.5, Math.floor(d / 56) % 2 === 0)
      prevW = cur
    }
  }

  for (const h of act1Houses) {
    const yaw = h.side < 0 ? -Math.PI * 0.44 + b.rand(-0.22, 0.22) : Math.PI * 0.44 + b.rand(-0.22, 0.22)
    mondstadtHouse(b, atlas, h.p, yaw, h.w, h.depth, h.h, h.wall, h.roof, h.hip)
  }

  // Three giant spinning Mondstadt Windmills right in Act 1!
  for (const mill of millPads.slice(0, 3)) {
    mondstadtWindmill(b, atlas, rotorMat, mill.p, 1.22, mill.yaw, mill.speed, mill.phase)
  }

  // Act 1 sunlit anime limestone waterfall + waterfront sailboats.
  const wf1 = b.shore(-1, 325, 22, 30)
  animeWaterfall(b, [wf1[0], 46, wf1[2]], 1.38, 13)
  for (const [side, d, sail] of [[-1, 95, tealRoof], [1, 265, vermilion], [-1, 430, gold], [1, 585, tealRoof]] as const) {
    const bx = valley.shoreX(side, d) - side * 11
    lakeBoat(b, [bx, 0, -d], side * 0.42 + 0.25, sail)
  }
  flushWithOutline(b, outlineMat)
  atlas.flush(b, true)

  // -------------------------------------------------------------------------
  // ACT 2 (720 - 1,480 m): LIYUE KARST STONE PILLARS & CURVED-EAVE JADE PAVILIONS
  // -------------------------------------------------------------------------
  for (const c of windvaleCrossings) {
    crossingBridge(b, atlas, c.s, c.kind)
  }

  // Towering Jueyun Karst vertical stone pillars soaring along BOTH banks!
  for (let d = 745; d <= 1455; d += 68) {
    for (const side of [-1, 1]) {
      if (side === 1 && Math.abs(d - 1045) < 48) continue
      // Near karst spire overlooking the river gorge.
      const r1 = b.rand(10.5, 16.5)
      const h1 = b.rand(42, 74)
      const x1 = valley.shoreX(side, d) + side * b.rand(24, 48)
      const z1 = -d + b.rand(-16, 16)
      const y1 = valley.height(x1, z1, side)
      karstPillar(b, [x1, Math.max(0, y1 - 4), z1], r1, h1, b.rand(0, TAU))

      // Dramatic curved-eave jade-and-vermilion Liyue Pavilion perched on alternate karst summits!
      if (Math.floor(d / 68) % 2 === (side > 0 ? 0 : 1)) {
        atlas.jadePavilion([x1, Math.max(0, y1 - 4) + h1 + 1.5, z1], Math.min(8.5, r1 * 0.62), 11.5)
        b.glow.rock([x1, Math.max(0, y1 - 4) + h1 + 18.8, z1], 1.1, 1.6, 1.1, lanternGlow)
      }

      // Towering outer background karst spire (80-130 m inland) for breathtaking Liyue depth!
      const r2 = b.rand(15, 22)
      const h2 = b.rand(68, 108)
      const x2 = valley.shoreX(side, d + 24) + side * b.rand(86, 142)
      const z2 = -(d + 24)
      const y2 = valley.height(x2, z2, side)
      karstPillar(b, [x2, Math.max(4, y2 - 8), z2], r2, h2, b.rand(0, TAU))
    }
  }

  // Riverside Liyue Jade Terrace Pavilions & glowing red-gold harbor lanterns.
  for (let d = 770; d <= 1420; d += 110) {
    for (const side of [-1, 1]) {
      const px = valley.shoreX(side, d) + side * 16
      const pz = -d
      const py = valley.height(px, pz, side)
      atlas.block(basis([px, py - 6, pz], 0), 0, 0, 0, 16, 8, 16, 13, 13)
      atlas.jadePavilion([px, py + 2, pz], 7.4, 11.5)
      b.glow.rock([px, py + 19.5, pz], 1.0, 1.5, 1.0, lanternGlow)
    }
  }

  // Liyue terraced karst waterfall plunging down the right gorge wall!
  const wfLiyue = b.shore(1, 1045, 22, 30)
  animeWaterfall(b, [wfLiyue[0], 54, wfLiyue[2]], -1.42, 14)
  flushWithOutline(b, outlineMat)
  atlas.flush(b, true)

  // -------------------------------------------------------------------------
  // ACT 3 (1,480 - 2,260 m): STORMTERROR SKY-TEMPLE RUINS & FLOATING ARCHIPELAGO
  // -------------------------------------------------------------------------
  // Six colossal circular ruined marble sky-temple amphitheater arcades flanking the canyon!
  for (const [side, d, inland] of [
    [-1, 1555, 36], [1, 1685, 40], [-1, 1825, 38], [1, 1955, 42], [-1, 2095, 36], [1, 2205, 40],
  ] as const) {
    const rx = valley.shoreX(side, d) + side * inland
    const rz = -d
    const ry = valley.height(rx, rz, side)
    ruinAmphitheater(b, atlas, [rx, ry, rz], side < 0 ? -Math.PI * 0.42 : Math.PI * 0.42, 20, 5)
  }

  // Rich archipelago of 10 levitating moss-and-rune floating rock islands!
  const floatingSpecs: Array<[side: number, d: number, extra: number, y: number, r: number, arch: boolean]> = [
    [1, 1525, 34, 68, 11.5, true],
    [-1, 1615, 42, 82, 13.0, false],
    [1, 1715, 38, 76, 12.0, true],
    [-1, 1795, 44, 88, 13.5, true],
    [1, 1875, 36, 74, 12.2, false],
    [-1, 1955, 42, 86, 13.5, true],
    [1, 2045, 40, 78, 11.8, true],
    [-1, 2125, 38, 72, 11.5, false],
    [1, 2185, 44, 84, 12.5, true],
    [-1, 2245, 46, 86, 13.0, true],
  ]
  for (const [side, d, extra, y, r, withArch] of floatingSpecs) {
    const pos = b.shore(side, d, r + 6, extra)
    floatingRuneIsland(b, atlas, [pos[0], y, pos[2]], r, side * 0.45, withArch)
  }

  // Upper-ridge ruined sky-temple colonnades & hillside karst crags enriching Act 3's high slopes!
  for (const [side, d, inland] of [
    [-1, 1640, 108], [1, 1775, 112], [-1, 1915, 104], [1, 2060, 110], [-1, 2175, 106],
  ] as const) {
    const rx = valley.shoreX(side, d) + side * inland
    const rz = -d
    const ry = valley.height(rx, rz, side)
    ruinAmphitheater(b, atlas, [rx, ry, rz], side < 0 ? -Math.PI * 0.36 : Math.PI * 0.36, 18, 4)
    karstPillar(b, [rx + side * 26, Math.max(8, ry - 4), rz - 18], 12, 42, side * 0.8)
  }

  // Twin high sunlit anime limestone waterfalls in Act 3 + glowing Sky-Ring Arch.
  const wf2 = b.shore(-1, 1665, 22, 34)
  animeWaterfall(b, [wf2[0], 56, wf2[2]], 1.44, 14)
  const wf3 = b.shore(1, 2025, 22, 36)
  animeWaterfall(b, [wf3[0], 54, wf3[2]], -1.42, 14)
  skyRingArch(b, atlas, 1918, 23)
  flushWithOutline(b, outlineMat)
  atlas.flush(b, true)

  // -------------------------------------------------------------------------
  // ACT 4 (2,260 - 2,920+ m): GRAND MONDSTADT CAPITAL CITY & CATHEDRAL FINALE
  // -------------------------------------------------------------------------
  // Walled capital city ramparts lining both flanks into the Grand Cathedral!
  for (const side of [-1, 1]) {
    let prevW: P | null = null
    for (let d = 2280; d <= 2840; d += 62) {
      const wx = valley.shoreX(side, d) + side * 11
      const wz = -d
      const wy = Math.max(5, valley.height(wx, wz, side))
      const cur: P = [wx, wy, wz]
      if (prevW) cityWallSegment(b, atlas, prevW, cur, 8.5, Math.floor(d / 62) % 2 === 0)
      prevW = cur
    }
  }

  for (const h of act4Houses) {
    const yaw = h.side < 0 ? -Math.PI * 0.44 + b.rand(-0.2, 0.2) : Math.PI * 0.44 + b.rand(-0.2, 0.2)
    mondstadtHouse(b, atlas, h.p, yaw, h.w, h.depth, h.h, h.wall, h.roof, h.hip)
  }

  for (const mill of millPads.slice(3)) {
    mondstadtWindmill(b, atlas, rotorMat, mill.p, 1.24, mill.yaw, mill.speed, mill.phase)
  }

  skyRingArch(b, atlas, 2778, 24)
  flushWithOutline(b, outlineMat)
  atlas.flush(b, true)

  // -------------------------------------------------------------------------
  // 7. LUSH MULTI-SPECIES ANIME FORESTS & CLIFF OUTCROPS (ZERO BARE SLOPES!)
  // -------------------------------------------------------------------------
  let forestRow = 0
  for (let d = 18; d <= b.end + 120; d += 26) {
    forestRow++
    const isLiyue = d > 720 && d < 1480
    const isRuins = d >= 1480 && d < 2260
    for (const side of [-1, 1]) {
      const sx = valley.shoreX(side, d)
      if (forestRow % 3 === 0) {
        foam(b, [sx - side * 2.2, 0, -d], 7.8, 2, 0xd8fff9)
      }
      // Dense clustered anime forests across 5 depth bands (near shore up to high mountain ridges!).
      for (const band of [16, 36, 64, 102, 152, 205]) {
        if (band >= 102 && band < 190 && b.rand() > 0.58) continue
        if (band >= 190 && b.rand() > 0.44) continue
        const tx = sx + side * (band + b.rand(-8, 8))
        const tz = -d + b.rand(-11, 11)
        if (valley.inPad(tx, tz, 7.5)) continue
        const ty = valley.height(tx, tz, side)
        if (ty < 2.2) continue
        const r = b.rand()
        const kind = band >= 150
          ? (r < 0.72 ? 'pine' : 'ginkgo')
          : isLiyue
            ? (r < 0.56 ? 'ginkgo' : r < 0.84 ? 'pine' : 'oak')
            : isRuins
              ? (r < 0.36 ? 'blossom' : r < 0.68 ? 'pine' : 'ginkgo')
              : (r < 0.38 ? 'pine' : r < 0.66 ? 'oak' : r < 0.86 ? 'ginkgo' : 'blossom')
        animeTree(b, [tx, ty, tz], b.rand(0.95, band >= 150 ? 1.85 : 1.48), kind)
      }
    }
  }
  flushWithOutline(b, outlineMat)

  // -------------------------------------------------------------------------
  // 8. DENSE GPU-SWAYING ANIME GRASS & WILDFLOWER CARPET ACROSS ALL HILLS!
  // -------------------------------------------------------------------------
  const meadowChunks = 5
  const totalD = b.end + 100
  for (let chunk = 0; chunk < meadowChunks; chunk++) {
    const d0 = -20 + (chunk / meadowChunks) * (totalD + 20)
    const d1 = -20 + ((chunk + 1) / meadowChunks) * (totalD + 20)
    for (let d = d0; d < d1; d += 7.5) {
      const act = d > 720 && d < 1480 ? 2 : 1
      for (const side of [-1, 1]) {
        const sx = valley.shoreX(side, d)
        for (const band of [9, 18, 29, 44, 62, 86, 114]) {
          if (band >= 62 && b.rand() > 0.55) continue
          const gx = sx + side * (band + b.rand(-4.2, 4.2))
          const gz = -d + b.rand(-3.5, 3.5)
          if (valley.inPad(gx, gz, 3.2)) continue
          const gy = valley.height(gx, gz, side)
          if (gy < 1.6) continue
          meadow.tuft(b, [gx, gy, gz], b.rand(0.9, 1.38), act)
        }
      }
    }
    meadow.flush(b)
  }
}

const windvaleSurfaceFragment = /* glsl */`
  float grass = smoothstep(0.02, 0.22, color.g - color.r * 0.85);
  float rock = (1.0 - grass) * (1.0 - smoothstep(0.18, 0.52, abs(color.r - color.b)));
  float tuft = smoothstep(0.32, 0.62, sin(pos.x * 0.52 + pos.z * 0.34 + coarse * 6.5) * 0.5 + 0.5);
  color *= 1.0 + grass * (0.12 * tuft - 0.05 + 0.14 * (fine - 0.5));
  color += grass * vec3(0.06, 0.09, 0.015) * smoothstep(0.56, 0.86, coarse);
  float strata = pos.y * 0.58 + coarse * 2.1 + 0.07 * (pos.x + pos.z);
  float ledge = smoothstep(0.42, 0.56, 0.5 + 0.5 * cos(strata * 4.2));
  color *= 1.0 + rock * (0.16 * ledge - 0.08 + 0.10 * (coarse - 0.5));
  float wet = exp(-max(0.0, pos.y) * 0.52);
  color = mix(color, color * vec3(0.76, 0.94, 0.92), wet * 0.32);
`

export const windvaleWorld: MapWorld = {
  palette: windvalePalette,
  fogDensity: 0.0022,
  shadowOffset: [-190, 255, -130],
  sky: { custom: buildAnimeSky },
  water: { reflections: true },
  track: { customDeck: buildAnemoDeck, gateColor: 0xede4d4 },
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
      surfaceKey: 'windvale-terrain-cel2',
      surfaceFragment: windvaleSurfaceFragment,
    })
  },
  buildScenery: buildWindvale,
}
