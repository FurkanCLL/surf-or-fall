import {
  BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, DoubleSide,
  Float32BufferAttribute, Group, MathUtils, Mesh, MeshLambertMaterial,
  NearestFilter, PlaneGeometry, RGBAFormat, ShaderMaterial, UnsignedByteType,
  Vector3, type Texture,
} from 'three'
import { point, type Course } from '../../game/types'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type { MapWorld, Palette, TrackDeckContext, WaterBuildContext } from '../../world/types'
import { brickCrossings } from './course'
import {
  BrickBuilder, brickBox, brickPalm, brickSlope, brickTree, lego, stud, studdedPlate,
  studGrid, type At,
} from './brickAtlas'

const TRACK_RENDER_ORDER = -10
const WATER_RENDER_ORDER = 10

const brickBayPalette: Palette = {
  zenith: 0x1b78d6,
  horizon: 0xdff5ff,
  haze: 0xdaf1fc,
  light: 0xfff4d6,
  deep: 0x006cb7,
  shoal: 0x36c8e0,
  accent: lego.red,
  pad: 0x00bcd4,
  dark: false,
  elevation: 0.38,
  azimuth: 0.34,
}

function basis(p: P, yaw: number): At {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => add(p, x * c - z * s, y, x * s + z * c)
}

// -----------------------------------------------------------------------------
// 1. CUSTOM GLOSSY ABS PLASTIC SURFACE FINISH (Functional surfaceFinish hook)
// Combines soft storybook wrap-diffuse, grounded height/slope AO, directional
// sun-scatter fog, crisp molded ABS clearcoat specular shine, subtle subsurface
// warmth, and near-view horizontal brick-course micro-seams.
// -----------------------------------------------------------------------------
const absLambertPars = /* glsl */`
varying vec3 vViewPosition;
uniform float uWrapDiffuse;
uniform float uWarmShadow;
uniform vec3 uShadowBounce;
uniform vec3 uSunColor;

struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};

void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float rawNL = dot( geometryNormal, directLight.direction );
  float wrap = uWrapDiffuse;
  float dotNL = saturate( ( rawNL + wrap ) / ( 1.0 + wrap ) );
  dotNL = mix( dotNL, dotNL * dotNL, 0.20 * ( 1.0 - wrap ) );
  vec3 irradiance = dotNL * directLight.color;
  float back = saturate( 1.0 - saturate( rawNL * 1.35 + 0.18 ) );
  vec3 bounce = uShadowBounce * back * uWarmShadow * directLight.color * 0.42;
  float sss = saturate( rawNL * 0.5 + 0.5 ) * ( 1.0 - saturate( rawNL ) ) * 0.10;
  reflectedLight.directDiffuse += ( irradiance + bounce + directLight.color * sss ) * BRDF_Lambert( material.diffuseColor );

  vec3 halfVec = normalize( directLight.direction + geometryViewDir );
  float ndh = max( dot( geometryNormal, halfVec ), 0.0 );
  float ndv = max( dot( geometryNormal, geometryViewDir ), 0.0 );
  float specTight = pow( ndh, 46.0 ) * 0.36;
  float specBroad = pow( ndh, 10.0 ) * 0.07;
  float fresnel = pow( 1.0 - ndv, 3.0 ) * 0.11;
  float litMask = smoothstep( -0.15, 0.25, rawNL );
  reflectedLight.directSpecular += ( ( specTight + specBroad ) * litMask + fresnel * 0.55 ) * uSunColor;
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`

function applyAbsPlasticFinish(
  material: MeshLambertMaterial,
  _course?: Course,
  _grain?: Texture,
  onDispose?: (fn: () => void) => void,
) {
  const sunDir = new Vector3(brickBayPalette.azimuth, brickBayPalette.elevation, -1).normalize()
  const bounceColor = new Color(brickBayPalette.horizon).lerp(new Color(brickBayPalette.light), 0.35)
  const skyFillColor = new Color(brickBayPalette.zenith).lerp(new Color(brickBayPalette.horizon), 0.55)
  const scatterColor = new Color(brickBayPalette.light).lerp(new Color(brickBayPalette.horizon), 0.25)
  const sunColor = new Color(brickBayPalette.light)

  const key = material.map ? 'brick-bay-abs-tex' : 'brick-bay-abs-solid'
  material.userData.storybook = true
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = shader => {
    shader.uniforms.uWrapDiffuse = { value: 0.46 }
    shader.uniforms.uAoStrength = { value: 0.22 }
    shader.uniforms.uSunScatter = { value: 0.22 }
    shader.uniforms.uWarmShadow = { value: 0.20 }
    shader.uniforms.uSunDir = { value: sunDir }
    shader.uniforms.uShadowBounce = { value: bounceColor }
    shader.uniforms.uSkyFillColor = { value: skyFillColor }
    shader.uniforms.uSunScatterColor = { value: scatterColor }
    shader.uniforms.uSunColor = { value: sunColor }

    let vert = 'varying vec3 vAbsWorldPos;\nvarying vec3 vAbsWorldNormal;\n' + shader.vertexShader
    vert = vert.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      vec3 absLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        absLocalNormal = mat3( instanceMatrix ) * absLocalNormal;
      #endif
      vAbsWorldNormal = normalize( mat3( modelMatrix ) * absLocalNormal );`,
    )
    vert = vert.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 absWorldPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        absWorldPos = instanceMatrix * absWorldPos;
      #endif
      vAbsWorldPos = ( modelMatrix * absWorldPos ).xyz;`,
    )
    shader.vertexShader = vert

    let frag =
      'varying vec3 vAbsWorldPos;\n' +
      'varying vec3 vAbsWorldNormal;\n' +
      'uniform float uAoStrength;\n' +
      'uniform float uSunScatter;\n' +
      'uniform vec3 uSunDir;\n' +
      'uniform vec3 uSkyFillColor;\n' +
      'uniform vec3 uSunScatterColor;\n' +
      shader.fragmentShader

    frag = frag.replace('#include <lights_lambert_pars_fragment>', absLambertPars)

    frag = frag.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float absDist = length( vAbsWorldPos - cameraPosition );
        float absNear = 1.0 - smoothstep( 44.0, 150.0, absDist );
        if ( absNear > 0.0 ) {
          vec3 nAbs = length( vAbsWorldNormal ) > 1e-5 ? normalize( vAbsWorldNormal ) : vec3( 0.0, 1.0, 0.0 );
          float wallMask = 1.0 - smoothstep( 0.55, 0.85, abs( nAbs.y ) );
          float courseY = abs( fract( vAbsWorldPos.y * 0.45 ) - 0.5 );
          float seamLine = 1.0 - smoothstep( 0.015, 0.045, courseY );
          float gridXZ = min( abs( fract( vAbsWorldPos.x * 0.25 ) - 0.5 ), abs( fract( vAbsWorldPos.z * 0.25 ) - 0.5 ) );
          float tileLine = ( 1.0 - smoothstep( 0.012, 0.038, gridXZ ) ) * ( 1.0 - wallMask );
          diffuseColor.rgb *= 1.0 - absNear * ( seamLine * wallMask * 0.08 + tileLine * 0.045 );
          diffuseColor.rgb += absNear * smoothstep( 0.72, 0.98, nAbs.y ) * vec3( 0.024, 0.024, 0.022 );
        }
      }`,
    )

    frag = frag.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        vec3 sbN = length( vAbsWorldNormal ) > 1e-5 ? normalize( vAbsWorldNormal ) : vec3( 0.0, 1.0, 0.0 );
        if ( !gl_FrontFacing ) sbN = -sbN;
        float sbHeightAO = exp( -max( 0.0, vAbsWorldPos.y ) * 0.42 );
        float sbSlopeAO = 1.0 - smoothstep( -0.25, 0.55, sbN.y );
        float sbAO = 1.0 - uAoStrength * ( sbHeightAO * 0.65 + sbSlopeAO * 0.35 );
        reflectedLight.indirectDiffuse *= clamp( sbAO, 0.62, 1.0 );
        reflectedLight.directDiffuse *= mix( 1.0, clamp( sbAO, 0.76, 1.0 ), 0.52 );
        float sbSkyFill = smoothstep( -0.1, 0.85, sbN.y ) * 0.15;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSkyFillColor * sbSkyFill;
      }`,
    )

    frag = frag.replace(
      '#include <fog_fragment>',
      `#ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        if ( fogFactor > 0.001 ) {
          vec3 sbViewDir = normalize( vAbsWorldPos - cameraPosition );
          float sbDot = max( dot( sbViewDir, uSunDir ), 0.0 );
          float sbDot2 = sbDot * sbDot;
          float sbSunGlow = sbDot2 * sbDot2;
          vec3 sbScatter = linearToOutputTexel( vec4( uSunScatterColor, 1.0 ) ).rgb;
          vec3 sbFogCol = mix( fogColor, sbScatter, sbSunGlow * uSunScatter );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, sbFogCol, fogFactor );
        }
      #endif`,
    )

    shader.fragmentShader = frag
  }

  onDispose?.(() => {
    material.dispose()
  })
}

// -----------------------------------------------------------------------------
// 2. CUSTOM GLOSSY LEGO TILE RAMP DECK (renderOrder = -10)
// Smooth pearl-white LEGO 2x2 tiles, alternating primary-color studded brick
// curbs along both edges, vivid cyan boost arrow tiles, yellow-and-black LEGO
// hazard chevron launch lips, and solid multicolored brick hull underneath.
// -----------------------------------------------------------------------------
const legoDeckFragment = /* glsl */`
  uniform vec3 boost, fogColor, sunlight;
  uniform float fogDensity, finish;
  varying vec2 lane;
  varying vec4 lip;
  varying vec4 pad;
  varying vec3 world, up;

  float band(float distanceFromCenter, float radius) {
    float w = max(fwidth(distanceFromCenter) * 0.65, 0.0001);
    return 1.0 - smoothstep(radius - w, radius + w, abs(distanceFromCenter));
  }
  float tiles(float value, float interval) {
    return abs(mod(value + 0.5 * interval, interval) - 0.5 * interval);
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
    float shine = pow(max(0.0, dot(reflect(normalize(ray), normal), light)), 44.0);
    float broadShine = pow(max(0.0, dot(reflect(normalize(ray), normal), light)), 10.0);

    vec3 baseTile = mix(vec3(0.76, 0.82, 0.88), vec3(0.97, 0.97, 0.95), 0.35 + 0.65 * brightness);
    float tileS = tiles(s, 4.0);
    float tileU = tiles(u, 0.25) * 11.0;
    vec3 ink = vec3(0.06, 0.09, 0.13);

    float checker = mod(floor(s / 4.0) + floor((u + 1.0) * 4.0), 2.0);
    vec3 paint = baseTile * (0.985 + 0.022 * checker);
    float seam = max(band(tileS, 0.024), band(tileU, 0.020));
    paint = mix(paint, vec3(0.56, 0.62, 0.70), 0.42 * seam);
    paint = mix(paint, vec3(0.00, 0.42, 0.72) * (0.85 + 0.20 * brightness), band(u, 0.026) * 0.42);

    // Alternating primary-color studded LEGO brick curbs along both edges.
    float curbMask = 1.0 - smoothstep(0.152, 0.156, edge);
    float curbBlock = mod(floor(s / 4.5) + step(0.0, u) * 2.0, 4.0);
    vec3 curbCol = curbBlock < 0.5 ? vec3(0.85, 0.14, 0.14)
      : curbBlock < 1.5 ? vec3(1.00, 0.82, 0.00)
      : curbBlock < 2.5 ? vec3(0.00, 0.42, 0.72)
      : vec3(0.96, 0.96, 0.94);
    curbCol *= (0.80 + 0.24 * brightness);

    if (curbMask > 0.01 && depth < 95.0) {
      vec2 studCell = vec2(fract(edge / 0.078) - 0.5, fract(s / 1.5) - 0.5);
      float sr = length(studCell);
      float fadeStud = 1.0 - smoothstep(32.0, 92.0, depth);
      float studBody = 1.0 - smoothstep(0.28, 0.34, sr);
      float studRim = band(sr - 0.31, 0.045);
      float studSpec = (1.0 - smoothstep(0.14, 0.22, length(studCell + vec2(0.09, 0.09)))) * studBody;
      curbCol = mix(curbCol, curbCol * 0.68, studRim * 0.55 * fadeStud);
      curbCol += vec3(0.22, 0.22, 0.20) * studSpec * fadeStud;
    }
    paint = mix(paint, curbCol, curbMask);
    paint = mix(paint, ink, 0.72 * band(edge - 0.156, 0.007));
    paint = mix(paint, ink, 0.55 * band(tiles(s, 4.5), 0.032) * curbMask);

    // Yellow-and-black LEGO hazard chevron launch lips before every gap.
    float gap = min(lip.x, lip.y);
    if (gap < 14.0) {
      float lipBand = band(gap - 1.1, 1.1);
      vec3 hazardYellow = vec3(1.00, 0.82, 0.02);
      float stripe = band(tiles(u * 10.0 + s * 0.65, 2.0), 0.52);
      paint = mix(paint, ink, lipBand);
      paint = mix(paint, hazardYellow, lipBand * stripe);
      paint = mix(paint, hazardYellow, band(gap - 2.45, 0.14));
      paint = mix(paint, ink, band(gap - 2.72, 0.07));
    }

    // Glossy cyan LEGO boost arrow tiles matching exact pad footprints.
    if (pad.z > 0.999) {
      float x = abs(pad.x);
      float y = pad.y;
      float halfLength = pad.w;
      float approach = y + 0.52 * x + halfLength - 4.0;
      float cue = band(approach + 12.0, 0.42) + band(approach + 21.0, 0.38) + band(approach + 30.0, 0.34);
      float fade = smoothstep(-36.0, -8.0, y);
      paint = mix(paint, boost, cue * band(x, 1.46) * (0.50 + 0.44 * fade));

      float cut = max(x - 2.24, abs(y) + 0.55 * x - halfLength - 0.45);
      float outline = 1.0 - smoothstep(-0.05, 0.05, cut);
      paint = mix(paint, ink, outline);
      paint = mix(paint, boost, outline * (0.86 + 0.14 * cos(x * 0.6)));
      paint = mix(paint, vec3(1.0), band(cut + 0.18, 0.065) * outline * 0.85);
      float chevron = y + 0.63 * x + halfLength - 2.4;
      float spacing = (halfLength * 2.0 - 3.84) / max(2.0, floor((halfLength * 2.0 - 3.84) / 2.25));
      float mark = band(tiles(chevron, spacing), 0.50) * step(-0.8, chevron) * step(chevron, halfLength * 2.0 - 3.0);
      paint = mix(paint, vec3(1.0), mark * band(x, 1.68) * outline);
    }

    // Chequered 1x1 LEGO tile finish line.
    if (abs(s - finish) < 6.0) {
      float flag = mod(floor(u * 12.0) + floor(s - finish), 2.0);
      paint = mix(paint, mix(ink, vec3(1.0), flag), band(s - finish, 2.2));
    }

    paint *= mix(vec3(1.0), vec3(0.42, 0.54, 0.68), lip.w);
    paint += (0.28 * shine + 0.06 * broadShine) * sunlight;

    float fog = 1.0 - exp(-pow(depth * fogDensity, 2.0));
    paint = clamp(paint, 0.0, 1.0);
    gl_FragColor = vec4(mix(paint, fogColor, fog), 1.0);
    #include <colorspace_fragment>
  }
`

function buildLegoTrackDeck({ course, style, fog }: TrackDeckContext) {
  const group = new Group()
  group.name = 'LEGO tile ramp'
  const disposables: Array<{ dispose(): void }> = []

  const deckMat = new ShaderMaterial({
    uniforms: {
      boost: { value: new Color(style.pad) },
      fogColor: { value: fog.color },
      fogDensity: { value: fog.density },
      sunlight: { value: new Color(style.light) },
      finish: { value: course.length },
    },
    vertexShader: `
      attribute vec4 ends;
      attribute vec4 boostLine;
      varying vec2 lane;
      varying vec4 lip;
      varying vec4 pad;
      varying vec3 world, up;
      void main() {
        lane = uv;
        pad = boostLine;
        lip = ends;
        world = position;
        up = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: legoDeckFragment,
  })
  const hullMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyAbsPlasticFinish(hullMat)
  disposables.push(deckMat, hullMat)

  const cWhite = new Color(lego.white)
  const cRed = new Color(lego.red)
  const cYellow = new Color(lego.yellow)
  const cBlue = new Color(lego.blue)
  const cLightGray = new Color(lego.lightGray)
  const cDarkGray = new Color(lego.darkGray)
  const primaryCycle = [cRed, cYellow, cBlue, cWhite]

  const buildSegment = (start: number, end: number) => {
    const pos: number[] = [], uv: number[] = [], pads: number[] = [], ends: number[] = [], faces: number[] = []
    const hull: number[] = [], colors: number[] = [], triangles: number[] = []
    const steps = Math.ceil((end - start) / 1.4)
    const divisions = 12
    const crossings = course.crossings

    for (let i = 0; i <= steps; i++) {
      const s = start + ((end - start) * i) / steps
      const f = course.frame(s)
      const bridge = crossings?.find(c => Math.abs(s - c.s) < (c.range ?? 24))
      const boost = course.boosts.find((b, index) => {
        const prev = course.boosts[index - 1]
        return s < b.s + b.length / 2 + 2 && s > b.s - b.length / 2 - 31 && (!prev || s > prev.s + prev.length / 2 + 4)
      })
      for (let j = 0; j <= divisions; j++) {
        const u = (j * 2) / divisions - 1
        const p = point(f, u * f.width)
        const k = pos.length / 3
        pos.push(p.x, p.y, p.z)
        uv.push(u, s)
        pads.push(
          (u - (boost?.side ?? 0)) * f.width,
          boost ? s - boost.s : 12,
          boost ? 1 : 0,
          boost ? boost.length / 2 : 4,
        )
        const span = bridge ? bridge.span : 0
        const shade = bridge
          ? MathUtils.smoothstep(span - Math.abs(s - bridge.s - 2 - u * 2.7), -2, 3)
          : 0
        ends.push(s - start, end - s, 0, shade)
        if (i && j) {
          const a = k - divisions - 2
          faces.push(a, a + 1, k, a, k, k - 1)
        }
      }

      const bandColL = primaryCycle[((Math.floor(s / 4.5) % 4) + 4) % 4]
      const bandColR = primaryCycle[(((Math.floor(s / 4.5) + 2) % 4) + 4) % 4]
      const profile: [number, number, Color][] = [
        [-1.0, 0.0, cWhite],
        [-1.0, -0.22, bandColL],
        [-1.0, -0.88, bandColL],
        [-0.985, -0.96, cYellow],
        [-0.985, -1.42, cYellow],
        [-0.92, -1.55, cLightGray],
        [0.0, -3.35, cDarkGray],
        [0.92, -1.55, cLightGray],
        [0.985, -1.42, cYellow],
        [0.985, -0.96, cYellow],
        [1.0, -0.88, bandColR],
        [1.0, -0.22, bandColR],
        [1.0, 0.0, cWhite],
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

    const deckGeo = new BufferGeometry()
    deckGeo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    deckGeo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    deckGeo.setAttribute('boostLine', new Float32BufferAttribute(pads, 4))
    deckGeo.setAttribute('ends', new Float32BufferAttribute(ends, 4))
    deckGeo.setIndex(faces)
    deckGeo.computeVertexNormals()

    const hullGeo = new BufferGeometry()
    hullGeo.setAttribute('position', new Float32BufferAttribute(hull, 3))
    hullGeo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    hullGeo.setIndex(triangles)
    hullGeo.computeVertexNormals()
    disposables.push(deckGeo, hullGeo)

    const deckMesh = new Mesh(deckGeo, deckMat)
    deckMesh.renderOrder = TRACK_RENDER_ORDER
    const hullMesh = new Mesh(hullGeo, hullMat)
    hullMesh.renderOrder = TRACK_RENDER_ORDER
    deckMesh.add(hullMesh)
    group.add(deckMesh)
  }

  let start = -44
  for (const gap of course.gaps) {
    buildSegment(start, gap.start)
    start = gap.end
  }
  buildSegment(start, course.length + 55)

  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose()
    },
  }
}

// -----------------------------------------------------------------------------
// 3. SOLID WALL-TO-WALL STUDDED LEGO BASEPLATE & ROAD-PLATE EXHIBITION FLOOR
// Replaces open ocean completely! Uses a tiny 1D centerline lookup texture so
// printed dark-gray LEGO Road Plates (with white lane dashes & crosswalks),
// light-gray studded city sidewalks, bright-green studded park/meadow plates,
// Classic-Space gray crater plates, and ONLY two crisp brick-walled water
// exhibits (Harbor Canal on right in Zone 1, Pirate Lagoon on left in Zone 3)
// align seamlessly with the winding course!
// -----------------------------------------------------------------------------
function centerXAtD(course: Course, d: number): number {
  const endZ = -course.frame(course.length).z
  if (d <= 0) return 0
  if (d >= endZ) return course.frame(course.length).x
  // Binary search along station s since -frame(s).z is strictly increasing.
  let lo = 0, hi = course.length
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) * 0.5
    if (-course.frame(mid).z < d) lo = mid
    else hi = mid
  }
  return course.frame((lo + hi) * 0.5).x
}

function buildLegoWorldFloor({ course, style, sun }: WaterBuildContext) {
  const group = new Group()
  group.name = 'LEGO studded world baseplate'

  // Bake exact course centerline X(d) for d in [-160, endD + 440] into a 512x1 RG16 texture.
  const endD = -course.frame(course.length).z
  const dMin = -160
  const dMax = endD + 440
  const samples = 512
  const data = new Uint8Array(samples * 4)
  for (let i = 0; i < samples; i++) {
    const d = dMin + ((dMax - dMin) * i) / (samples - 1)
    const cx = centerXAtD(course, d)
    const enc = Math.max(0, Math.min(65535, Math.round(((cx + 300) / 600) * 65535)))
    data[i * 4] = (enc >> 8) & 255
    data[i * 4 + 1] = enc & 255
    data[i * 4 + 2] = 0
    data[i * 4 + 3] = 255
  }
  const centerTex = new DataTexture(data, samples, 1, RGBAFormat, UnsignedByteType)
  centerTex.wrapS = centerTex.wrapT = ClampToEdgeWrapping
  centerTex.minFilter = centerTex.magFilter = NearestFilter
  centerTex.needsUpdate = true

  const material = new ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      sun: { value: sun },
      centerTex: { value: centerTex },
      dRange: { value: [dMin, dMax] },
      endD: { value: endD },
      glow: { value: new Color(style.light) },
      haze: { value: new Color(style.haze) },
      deep: { value: new Color(style.deep) },
      shoal: { value: new Color(style.shoal) },
    },
    vertexShader: `
      varying vec3 worldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        worldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float t, endD;
      uniform vec2 dRange;
      uniform sampler2D centerTex;
      uniform vec3 sun, glow, haze, deep, shoal;
      varying vec3 worldPos;

      float decodeCenter(float idx) {
        vec4 s = texture2D(centerTex, vec2((idx + 0.5) / 512.0, 0.5));
        float v = (s.r * 255.0 * 256.0 + s.g * 255.0) / 65535.0;
        return v * 600.0 - 300.0;
      }

      float sampleCenterX(float d) {
        float u = clamp((d - dRange.x) / (dRange.y - dRange.x), 0.0, 1.0) * 511.0;
        float i0 = floor(u);
        float i1 = min(511.0, i0 + 1.0);
        return mix(decodeCenter(i0), decodeCenter(i1), fract(u));
      }

      float hash21(vec2 p) {
        vec3 h = fract(vec3(p.xyx) * 0.1031);
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }

      void main() {
        vec3 ray = worldPos - cameraPosition;
        float dist = length(ray);
        if (dist > 780.0) {
          gl_FragColor = vec4(haze, 1.0);
          #include <colorspace_fragment>
          return;
        }
        vec3 viewDir = ray / dist;
        float d = -worldPos.z;
        float cx = sampleCenterX(d);
        float lat = worldPos.x - cx;
        float absLat = abs(lat);

        // Classic LEGO baseplate colors.
        vec3 legoGreen = vec3(0.145, 0.635, 0.255);
        vec3 legoLime = vec3(0.320, 0.720, 0.240);
        vec3 legoDarkGreen = vec3(0.095, 0.455, 0.205);
        vec3 legoSidewalk = vec3(0.680, 0.705, 0.730);
        vec3 legoSpaceGray = vec3(0.610, 0.640, 0.675);
        vec3 legoRoad = vec3(0.285, 0.315, 0.355);
        vec3 legoTan = vec3(0.875, 0.770, 0.545);
        vec3 legoDarkTan = vec3(0.735, 0.605, 0.395);

        // Determine solid LEGO world zone ground material (90%+ solid land & city streets!).
        vec3 col = legoGreen;
        float isRoad = 0.0;
        float isWater = 0.0;
        float isCurb = 0.0;

        // Zone 1 (d < 540): Sunlit LEGO City Main Street + narrow brick-walled Harbor Canal on right!
        if (d < 540.0) {
          float crossRoad = step(abs(mod(d + 16.0, 68.0) - 34.0), 5.5) * step(absLat, 130.0);
          if (absLat < 16.5) {
            col = legoRoad;
            isRoad = 1.0;
          } else if (lat > 23.0 && lat < 55.0 && d > 15.0 && d < 515.0) {
            // Crisp brick-walled Harbor Canal exhibit on the right side.
            if (lat < 25.5 || lat > 52.5 || d < 18.0 || d > 512.0) {
              col = legoSidewalk;
              isCurb = 1.0;
            } else {
              isWater = 1.0;
            }
          } else if (crossRoad > 0.5 && !(lat > 20.0 && lat < 58.0)) {
            col = legoRoad;
            isRoad = 1.0;
          } else if (absLat < 118.0) {
            // Alternating studded city sidewalks, pocket green parks, and warm brick plazas.
            float blockId = floor(d / 68.0) + floor((lat + 180.0) / 42.0);
            float blockKind = mod(blockId, 3.0);
            col = blockKind < 0.5 ? legoSidewalk : blockKind < 1.5 ? legoGreen : legoTan;
          } else {
            float gMix = smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(worldPos.x * 0.02 + worldPos.z * 0.018));
            col = mix(legoGreen, legoLime, gMix * 0.45);
          }
        }
        // Zone 2 (540 <= d < 1140): 100% Solid Downtown LEGO Metropolis Grid!
        else if (d < 1140.0) {
          float crossRoad = step(abs(mod(d, 64.0) - 32.0), 6.0) * step(absLat, 165.0);
          if (absLat < 19.5 || crossRoad > 0.5) {
            col = legoRoad;
            isRoad = 1.0;
          } else if (absLat < 148.0) {
            float parkMask = step(0.68, hash21(floor(vec2(lat / 44.0, d / 64.0))));
            col = parkMask > 0.5 ? legoGreen : legoSidewalk;
          } else {
            col = mix(legoGreen, legoDarkGreen, 0.25);
          }
        }
        // Zone 3 (1140 <= d < 1700): Classic-Space Base + Amusement Park (Right) & Pirate Lagoon Exhibit (Left)!
        else if (d < 1700.0) {
          if (absLat < 15.0) {
            col = legoRoad;
            isRoad = 1.0;
          } else if (lat >= 15.0) {
            // Right flank: Solid Classic-Space Moon Baseplate (1140-1475) -> Amusement Park Promenade (1475-1700)!
            if (d < 1475.0) {
              col = absLat < 125.0 ? legoSpaceGray : legoGreen;
              // Crisp yellow-and-black Classic-Space taxiway border stripe!
              if (lat > 15.0 && lat < 19.0) {
                float hz = mod(floor(d * 0.5), 2.0);
                col = hz < 0.5 ? vec3(1.0, 0.82, 0.0) : vec3(0.14, 0.16, 0.20);
                isCurb = 1.0;
              }
            } else {
              // LEGOLAND Amusement Park plaza & green lawns!
              col = absLat < 78.0 ? legoTan : legoGreen;
              if (lat > 15.0 && lat < 18.5) {
                col = vec3(0.85, 0.14, 0.14);
                isCurb = 1.0;
              }
            }
          } else {
            // Left flank: Solid sandy-tan boardwalk framing ONE crisp brick-walled Pirate Lagoon pond!
            if (lat < -25.0 && lat > -86.0 && d > 1320.0 && d < 1595.0) {
              if (lat > -28.0 || lat < -83.0 || d < 1323.5 || d > 1591.5) {
                col = legoDarkTan;
                isCurb = 1.0;
              } else {
                isWater = 1.0;
              }
            } else if (absLat < 118.0) {
              col = d > 1280.0 && d < 1640.0 ? legoTan : legoGreen;
            } else {
              col = legoGreen;
            }
          }
        }
        // Zone 4 (d >= 1700): 100% Solid Medieval LEGO Kingdom Highlands & Royal Castle Road!
        else {
          // Crisp narrow Castle Moat directly in front of the Grand Fortress Castle drawbridge!
          float moat = step(endD + 66.0, d) * step(d, endD + 106.0) * step(absLat, 78.0) * step(9.5, absLat);
          if (moat > 0.5) {
            if (d < endD + 69.0 || d > endD + 103.0 || absLat > 75.0) {
              col = legoSidewalk;
              isCurb = 1.0;
            } else {
              isWater = 1.0;
            }
          } else if (absLat < 13.5 && d < endD + 135.0) {
            // Warm cobblestone-tan LEGO Royal Castle Road!
            col = legoTan;
            float cobble = mod(floor(d * 0.45) + floor(lat * 0.45), 2.0);
            col *= 0.94 + 0.08 * cobble;
            if (absLat > 11.6) {
              col = legoSidewalk;
              isCurb = 1.0;
            }
          } else {
            float hillTone = 0.5 + 0.5 * sin(worldPos.x * 0.025 + cos(worldPos.z * 0.022) * 1.4);
            col = mix(legoGreen, legoLime, hillTone * 0.42);
            if (absLat > 130.0) col = mix(col, legoDarkGreen, 0.30);
          }
        }

        // Printed LEGO City Road Plate markings (white center dashes, yellow lane edges, zebra crosswalks!).
        if (isRoad > 0.5) {
          float nearRoad = 1.0 - smoothstep(140.0, 420.0, dist);
          if (nearRoad > 0.01) {
            // Dashed white centerline along main boulevard.
            float dash = step(0.45, fract(d * 0.08)) * (1.0 - smoothstep(0.32, 0.48, absLat));
            // Crisp white side lane lines & bright yellow curb edge lines.
            float roadHalf = (d >= 540.0 && d < 1140.0) ? 19.5 : (d < 540.0 ? 16.5 : 15.0);
            float curbLine = 1.0 - smoothstep(0.35, 0.55, abs(absLat - (roadHalf - 1.1)));
            // Zebra crosswalk stripes every 64 m!
            float crossBand = 1.0 - smoothstep(2.4, 2.8, abs(mod(d + 22.0, 64.0) - 32.0));
            float zebra = step(0.45, fract(lat * 0.42)) * crossBand * step(absLat, roadHalf - 1.6);
            // Road plate 16x16 square baseplate seam lines.
            float plateSeam = max(
              1.0 - smoothstep(0.06, 0.14, abs(fract(worldPos.x * 0.0625) - 0.5)),
              1.0 - smoothstep(0.06, 0.14, abs(fract(worldPos.z * 0.0625) - 0.5))
            );
            col = mix(col, vec3(0.18, 0.20, 0.24), plateSeam * 0.25 * nearRoad);
            col = mix(col, vec3(0.98, 0.98, 0.96), max(dash * 0.92, zebra * 0.90) * nearRoad);
            col = mix(col, vec3(1.00, 0.82, 0.04), curbLine * 0.88 * nearRoad);
          }
        }

        // Translucent-blue LEGO brick-stud water ONLY inside the narrow Harbor Canal, Pirate Lagoon & Castle Moat!
        vec3 surfNormal = vec3(0.0, 1.0, 0.0);
        float gridFade = 1.0 - smoothstep(130.0, 410.0, dist);
        if (isWater > 0.5) {
          float waveA = sin(worldPos.x * 0.06 + worldPos.z * 0.05 + t * 1.9);
          float waveB = cos(worldPos.x * 0.04 - worldPos.z * 0.07 - t * 1.4);
          float swell = 0.5 + 0.5 * (waveA * 0.6 + waveB * 0.4);
          col = mix(deep, shoal, 0.35 + swell * 0.35);
          if (gridFade > 0.01) {
            vec2 p = worldPos.xz * 0.65;
            vec2 f = fract(p) - 0.5;
            float r = length(f);
            float studTop = 1.0 - smoothstep(0.28, 0.34, r);
            float studRim = smoothstep(0.24, 0.31, r) * (1.0 - smoothstep(0.32, 0.39, r));
            col += vec3(0.08, 0.18, 0.22) * studTop * (0.5 + 0.5 * waveA) * gridFade;
            col *= 1.0 - studRim * 0.18 * gridFade;
            vec2 rimDir = r > 0.001 ? f / r : vec2(0.0);
            surfNormal = normalize(vec3(rimDir.x * studRim * 0.5, 1.0, rimDir.y * studRim * 0.5));
          }
        } else if (isRoad < 0.5 && gridFade > 0.01) {
          // Crisp molded 1x1 circular LEGO stud grid across ALL solid grass, sidewalk, plaza, and space baseplates!
          vec2 p = worldPos.xz * 0.52;
          vec2 f = fract(p) - 0.5;
          float r = length(f);
          float studTop = 1.0 - smoothstep(0.27, 0.33, r);
          float studRim = smoothstep(0.24, 0.31, r) * (1.0 - smoothstep(0.32, 0.40, r));
          float plateSeam = 1.0 - smoothstep(0.46, 0.495, max(abs(f.x), abs(f.y)));
          vec2 rimDir = r > 0.001 ? f / r : vec2(0.0);
          surfNormal = normalize(vec3(rimDir.x * studRim * 0.45, 1.0, rimDir.y * studRim * 0.45));
          col *= mix(0.89, 1.0, plateSeam * gridFade + (1.0 - gridFade));
          col *= 1.0 - studRim * 0.16 * gridFade;
          col += vec3(0.065, 0.070, 0.060) * studTop * gridFade;
          // Crisp large 32x32 LEGO baseplate junction seams.
          float bigSeam = max(
            1.0 - smoothstep(0.03, 0.08, abs(fract(worldPos.x * 0.03125) - 0.5)),
            1.0 - smoothstep(0.03, 0.08, abs(fract(worldPos.z * 0.03125) - 0.5))
          );
          col *= 1.0 - bigSeam * 0.12 * gridFade;
        }

        // Sunlit glossy ABS plastic lighting & crisp specular sheen across the LEGO exhibition floor.
        vec3 refl = reflect(viewDir, surfNormal);
        float specPow = isWater > 0.5 ? 56.0 : (isRoad > 0.5 ? 24.0 : 38.0);
        float specStr = isWater > 0.5 ? 0.72 : (isRoad > 0.5 ? 0.12 : 0.24);
        float sunSpec = pow(max(0.0, dot(refl, sun)), specPow) * specStr;
        float ndl = 0.84 + 0.16 * max(0.0, dot(surfNormal, sun));
        col = col * ndl + glow * sunSpec;

        float fog = 1.0 - exp(-pow(dist * 0.0018, 2.0));
        float farFade = smoothstep(500.0, 760.0, dist);
        col = mix(col, haze, max(fog, farFade));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })

  const geo = new PlaneGeometry(6200, course.length + 3600)
  const mesh = new Mesh(geo, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.z = -course.length / 2
  mesh.renderOrder = WATER_RENDER_ORDER
  group.add(mesh)

  return {
    group,
    update(time: number) {
      material.uniforms.t.value = time
    },
    dispose() {
      geo.dispose()
      material.dispose()
      centerTex.dispose()
    },
  }
}

// -----------------------------------------------------------------------------
// 4. GROUNDED LEGO VEHICLES, QUAYS, PARKS, BUILDINGS & HERO SET BUILDERS
// Every single asset rests flush on y = 0 or its explicit brick terrace!
// -----------------------------------------------------------------------------

// Iconic Red LEGO Double-Decker City Bus (h ~ 5.6 m, safely clear below the ramp!).
function brickBus(b: Landscape, p: P, yaw: number, col: number = lego.red) {
  const at = basis(p, yaw)
  brickBox(b, at, 0, 0.7, 0, 3.6, 2.2, 10.6, col)
  brickBox(b, at, 0, 2.9, 0, 3.6, 0.45, 10.6, lego.white)
  brickBox(b, at, 0, 3.35, 0, 3.5, 2.0, 10.2, col)
  brickBox(b, at, 0, 5.35, 0, 3.6, 0.45, 10.4, lego.white, 2.6)
  // Upper & lower glowing sky-blue window bands + headlights.
  b.glow.box(at(0, 1.4, -5.35), 2.8, 1.1, 0.2, lego.glowCyan)
  b.glow.box(at(0, 3.9, -5.15), 2.8, 1.1, 0.2, lego.glowCyan)
  for (const sx of [-1.85, 1.85]) {
    b.glow.box(at(sx, 3.9, 0), 0.18, 1.1, 8.2, lego.glowCyan)
    b.glow.box(at(sx, 1.4, 0), 0.18, 1.0, 8.2, lego.glowCyan)
  }
  for (const wx of [-1.85, 1.85]) {
    for (const wz of [-3.2, 3.2]) {
      brickBox(b, at, wx, 0, wz, 0.55, 1.5, 1.5, lego.black)
    }
  }
}

// Chunky LEGO Cargo Delivery Truck (h ~ 4.4 m).
function brickTruck(b: Landscape, p: P, yaw: number, cabCol: number, boxCol: number) {
  const at = basis(p, yaw)
  brickBox(b, at, 0, 0.65, -3.4, 3.2, 2.8, 3.2, cabCol, 1.6)
  b.glow.box(at(0, 2.0, -5.05), 2.6, 1.2, 0.2, lego.glowCyan)
  brickBox(b, at, 0, 0.85, 1.6, 3.5, 3.4, 6.4, boxCol, 2.4)
  for (const wx of [-1.75, 1.75]) {
    for (const wz of [-3.4, 0.4, 3.4]) {
      brickBox(b, at, wx, 0, wz, 0.5, 1.35, 1.35, lego.black)
    }
  }
}

// Cheerful miniature LEGO City Car / Taxi / Police Cruiser (h ~ 3.1 m).
function brickCar(b: Landscape, at: At, x: number, y: number, z: number, col: number, siren = false) {
  brickBox(b, at, x, y + 0.5, z, 2.8, 1.3, 5.4, col)
  brickBox(b, at, x, y + 1.8, z + 0.2, 2.4, 1.25, 2.8, lego.white, 1.4)
  b.glow.box(at(x, y + 2.0, z - 1.25), 2.0, 0.9, 0.25, lego.glowCyan)
  if (siren) {
    b.glow.box(at(x - 0.45, y + 3.05, z + 0.2), 0.7, 0.45, 0.6, lego.blue)
    b.glow.box(at(x + 0.45, y + 3.05, z + 0.2), 0.7, 0.45, 0.6, lego.red)
  }
  for (const wx of [-1.45, 1.45]) {
    for (const wz of [-1.6, 1.6]) {
      brickBox(b, at, x + wx, y, z + wz, 0.45, 1.1, 1.1, lego.black)
    }
  }
}

// Blocky LEGO Park Fountain & Benches for city plazas!
function brickFountainPlaza(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 22, 0.8, 22, lego.tan, 4.4, true)
  brickBox(b, at, 0, 0.8, 0, 10.5, 1.4, 10.5, lego.lightGray)
  brickBox(b, at, 0, 1.6, 0, 8.6, 0.7, 8.6, lego.azur, 2.8)
  brickBox(b, at, 0, 2.2, 0, 2.4, 3.2, 2.4, lego.white)
  b.glow.box(at(0, 5.4, 0), 1.8, 2.2, 1.8, lego.glowCyan)
  for (const sx of [-7.8, 7.8]) {
    brickBox(b, at, sx, 0.8, 0, 1.4, 1.0, 4.6, lego.brown)
    brickTree(b, at(sx, 0.8, 7.6), 1.15, 'broad')
    brickTree(b, at(sx, 0.8, -7.6), 1.15, 'pine')
  }
}

// Stepped studded LEGO grass/tan terrace hill sitting flush on the solid world baseplate!
function brickTerraceHill(
  b: Landscape,
  bricks: BrickBuilder,
  p: P,
  w: number,
  d: number,
  h: number,
  yaw: number,
  topCol: number = lego.green,
  baseCol: number = lego.darkGreen,
) {
  const at = basis(p, yaw)
  const midH = Math.max(3.2, h * 0.56)
  brickBox(b, at, 0, 0, 0, w, midH, d, baseCol)
  const topW = w * 0.78
  const topD = d * 0.78
  const topH = Math.max(2.2, h - midH)
  brickBox(b, at, 0, midH, 0, topW, topH, topD, topCol)
  if (topCol === lego.green || topCol === lego.lime) {
    bricks.quadTile(
      14,
      at(-topW * 0.49, midH + topH + 0.04, topD * 0.49),
      at(topW * 0.49, midH + topH + 0.04, topD * 0.49),
      at(topW * 0.49, midH + topH + 0.04, -topD * 0.49),
      at(-topW * 0.49, midH + topH + 0.04, -topD * 0.49),
      1.02,
      1.06,
      topCol === lego.lime ? 0xd8ff96 : 0xffffff,
    )
  }
  // Crisp 3D studs on the 4 corners of both tiers!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stud(b, at(sx * w * 0.44, midH, sz * d * 0.44), 1.25, 0.8, baseCol)
      stud(b, at(sx * topW * 0.42, midH + topH, sz * topD * 0.42), 1.15, 0.75, topCol)
    }
  }
  return midH + topH
}

// Stepped interlocking LEGO brick mountain with crisp 3D terrace studs,
// asymmetric side buttress peak, and miniature brick chalet or summit flag!
function brickMountain(b: Landscape, p: P, w: number, d: number, h: number, yaw: number, style: number) {
  const at = basis(p, yaw)
  const tiers = 5
  const palettes: Array<[number, number, number, number]> = [
    [lego.darkGreen, lego.green, lego.sandGreen, lego.lime],
    [lego.darkGray, lego.lightGray, lego.lightGray, lego.white],
    [lego.brown, lego.darkTan, lego.orange, lego.green],
  ]
  const [c0, c1, c2, cTop] = palettes[((style % 3) + 3) % 3]
  const cols = [c0, c1, c1, c2, cTop]

  let y = 0
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const shrink = 1 - t * 0.72
    const tw = w * shrink
    const td = d * shrink
    const th = h / tiers
    const ox = (i % 2 === 0 ? 1 : -1) * w * 0.05 * t
    const oz = (i % 2 === 1 ? 1 : -1) * d * 0.05 * t
    const col = cols[i]
    brickBox(b, at, ox, y, oz, tw, th, td, col)
    if (i < tiers - 1) {
      const sr = Math.min(2.6, Math.max(1.3, tw * 0.045))
      const sh = sr * 0.65
      const ex = tw * 0.43
      const ez = td * 0.43
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          stud(b, at(ox + sx * ex, y + th, oz + sz * ez), sr, sh, col)
        }
      }
    } else {
      studGrid(b, at, ox, y + th, oz, 2, 2, Math.min(tw, td) * 0.42, Math.min(tw, td) * 0.14, 1.8, col)
      const flagCol = style % 3 === 0 ? lego.red : style % 3 === 1 ? lego.blue : lego.yellow
      brickBox(b, at, ox, y + th, oz, 1.2, 8.5, 1.2, lego.white)
      brickBox(b, at, ox + 3.6, y + th + 4.8, oz, 6.4, 3.0, 0.8, flagCol)
    }
    y += th
  }

  // Asymmetric interlocking side-shoulder brick peak.
  const sideDir = style % 2 === 0 ? 1 : -1
  const subX = sideDir * w * 0.34
  const subZ = -sideDir * d * 0.14
  const subH = h * 0.56
  let sy = 0
  for (let i = 0; i < 3; i++) {
    const sw = w * (0.48 - i * 0.12)
    const sd = d * (0.44 - i * 0.10)
    const sh = subH / 3
    const col = i === 0 ? c0 : i === 1 ? c1 : cTop
    brickBox(b, at, subX, sy, subZ, sw, sh, sd, col)
    sy += sh
  }
  if (h >= 72) {
    brickBox(b, at, subX, sy, subZ, 9.0, 5.2, 7.6, lego.white)
    brickBox(b, at, subX, sy + 5.2, subZ, 10.4, 2.2, 8.8, style % 2 === 0 ? lego.red : lego.blue, 3.2)
    b.glow.box(at(subX, sy + 1.8, subZ + 3.9), 2.4, 2.2, 0.35, lego.glowYellow)
  } else {
    studGrid(b, at, subX, sy, subZ, 2, 2, w * 0.10, 1.4, 1.1, cTop)
  }
}

// Giant playful loose 2x4 LEGO brick sculpture!
function giantLooseBrick(b: Landscape, p: P, yaw: number, unit: number, color: number) {
  const at = basis(p, yaw)
  const w = unit * 4
  const d = unit * 2
  const h = unit * 1.2
  brickBox(b, at, 0, 0, 0, w, h, d, color)
  studGrid(b, at, 0, h, 0, 4, 2, unit, unit * 0.30, unit * 0.24, color)
}

// Giant stacked primary-color LEGO brick arch!
function giantBrickArch(b: Landscape, p: P, yaw: number, scale = 1.0) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, -10, 0, 0, 7.5, 18.0, 7.5, lego.red)
  brickBox(b, at, 10, 0, 0, 7.5, 18.0, 7.5, lego.blue)
  brickBox(b, at, 0, 18.0, 0, 29.0, 7.2, 8.2, lego.yellow, 4.2)
  brickBox(b, at, 0, 25.2, 0, 16.0, 5.2, 7.6, lego.green, 4.0)
}

// Zone 1 Hero: Red-and-White Brick-Built Lighthouse with Rotating Yellow Beacon!
function brickLighthouse(b: Landscape, spinMat: MeshLambertMaterial, p: P, baseY: number) {
  const at = basis([p[0], baseY, p[2]], 0.2)
  studdedPlate(b, at, 0, 0, 0, 16, 3.2, 16, lego.lightGray, 4.0, true)
  const bands: Array<[w: number, h: number, col: number]> = [
    [10.8, 5.4, lego.white],
    [9.8, 5.4, lego.red],
    [9.0, 5.4, lego.white],
    [8.2, 5.4, lego.red],
    [7.4, 5.4, lego.white],
    [6.6, 5.0, lego.red],
  ]
  let y = 3.2
  for (const [bw, bh, col] of bands) {
    brickBox(b, at, 0, y, 0, bw, bh, bw, col)
    y += bh
  }
  brickBox(b, at, 0, 3.2, 5.5, 2.8, 4.4, 0.8, lego.black)
  b.glow.box(at(0, 14.2, 4.6), 1.6, 2.2, 0.4, lego.glowYellow)
  b.glow.box(at(0, 25.0, 3.8), 1.5, 2.0, 0.4, lego.glowYellow)

  brickBox(b, at, 0, y, 0, 10.2, 1.4, 10.2, lego.black)
  for (const sx of [-4.4, 4.4]) {
    for (const sz of [-4.4, 4.4]) {
      brickBox(b, at, sx, y + 1.4, sz, 0.9, 2.0, 0.9, lego.white, 0.9)
    }
  }
  const lanternY = y + 1.4
  b.glow.box(at(0, lanternY, 0), 4.8, 5.6, 4.8, lego.glowYellow)
  for (const sx of [-2.5, 2.5]) {
    for (const sz of [-2.5, 2.5]) {
      brickBox(b, at, sx, lanternY, sz, 0.65, 5.8, 0.65, lego.black)
    }
  }
  brickBox(b, at, 0, lanternY + 5.8, 0, 7.2, 1.8, 7.2, lego.red)
  brickBox(b, at, 0, lanternY + 7.6, 0, 4.6, 1.6, 4.6, lego.red)
  brickBox(b, at, 0, lanternY + 9.2, 0, 2.2, 1.4, 2.2, lego.yellow)
  stud(b, at(0, lanternY + 10.6, 0), 0.72, 0.65, lego.yellow)

  const hub = at(0, lanternY + 2.8, 0)
  const xyz: number[] = []
  const rgb: number[] = []
  const cGlow = new Color(lego.glowYellow)
  const cAmber = new Color(lego.yellow)
  const pushTri = (u: P, v: P, w: P, col: Color, shade: number) => {
    xyz.push(u[0], u[1], u[2], v[0], v[1], v[2], w[0], w[1], w[2])
    for (let i = 0; i < 3; i++) rgb.push(col.r * shade, col.g * shade, col.b * shade)
  }
  for (const dir of [-1, 1]) {
    const r0 = 2.6, r1 = 15.5
    const y0 = 1.0, y1 = 2.6
    const w0 = 0.8, w1 = 2.2
    const a: P = [dir * r0, -y0, -w0], c: P = [dir * r1, -y1, -w1]
    const e: P = [dir * r1, y1, -w1], f: P = [dir * r0, y0, -w0]
    const a2: P = [dir * r0, -y0, w0], c2: P = [dir * r1, -y1, w1]
    const e2: P = [dir * r1, y1, w1], f2: P = [dir * r0, y0, w0]
    pushTri(a, c, e, cGlow, 1.15); pushTri(a, e, f, cGlow, 1.15)
    pushTri(a2, e2, c2, cGlow, 1.10); pushTri(a2, f2, e2, cGlow, 1.10)
    pushTri(f, e, e2, cAmber, 1.18); pushTri(f, e2, f2, cAmber, 1.18)
    pushTri(a, a2, c2, cAmber, 0.92); pushTri(a, c2, c, cAmber, 0.92)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const beacon = new Mesh(geo, spinMat)
  beacon.name = 'Lighthouse brick beacon'
  beacon.castShadow = false
  beacon.userData.noShadow = true
  beacon.position.set(hub[0], hub[1], hub[2])
  beacon.userData.spin = (time: number) => {
    beacon.rotation.y = time * 1.15
  }
  b.group.add(beacon)
}

// Zone 1 Hero: Yellow Brick Harbor Crane standing solidly on the masonry canal quay!
function harborCrane(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 22, 2.2, 16, lego.lightGray, 4.4, true)
  brickBox(b, at, 5.5, 2.2, 3.2, 6.2, 3.6, 3.4, lego.red, 1.8)
  brickBox(b, at, 5.5, 5.8, 3.2, 6.2, 3.6, 3.4, lego.orange, 1.8)
  brickBox(b, at, 5.5, 2.2, -3.4, 6.2, 3.6, 3.4, lego.green, 1.8)
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-3.6, 3.6]) {
      brickBox(b, at, sx, 2.2, sz, 1.6, 13.5, 1.6, lego.yellow)
    }
  }
  brickBox(b, at, 0, 15.2, 0, 10.6, 2.0, 9.2, lego.yellow, 2.6)
  brickBox(b, at, -1.5, 17.2, 0, 4.8, 4.4, 4.6, lego.yellow)
  b.glow.box(at(-1.5, 18.4, 2.4), 3.4, 2.2, 0.3, lego.glowCyan)
  brickBox(b, at, -1.5, 21.6, 0, 5.2, 1.0, 5.0, lego.black, 2.0)
  brickBox(b, at, -4.5, 20.2, 0, 22, 2.2, 2.2, lego.yellow, 2.6)
  brickBox(b, at, 5.8, 20.2, 0, 4.2, 3.0, 3.4, lego.darkGray)
  b.pole(at(-12.2, 20.2, 0), at(-12.2, 11.4, 0), 0.16, lego.black)
  brickBox(b, at, -12.2, 7.4, 0, 5.8, 3.8, 3.2, lego.blue, 1.8)
}

// Colorful LEGO brick-built sailboat floating neatly inside the Harbor Canal!
function brickSailboat(b: Landscape, p: P, yaw: number, scale: number, hullCol: number, stripeCol: number) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, 0, 0, 0, 3.4, 1.4, 7.2, hullCol)
  brickSlope(b, at, 0, 0, -4.6, 3.4, 1.4, 2.2, '-z', hullCol)
  brickBox(b, at, 0, 1.4, 1.2, 2.8, 1.1, 3.0, lego.white, 1.4)
  brickBox(b, at, 0, 1.4, -0.5, 0.55, 9.2, 0.55, lego.brown)
  brickBox(b, at, 0, 3.0, 1.4, 0.45, 2.0, 3.4, lego.white)
  brickBox(b, at, 0, 5.0, 1.0, 0.45, 2.0, 2.6, stripeCol)
  brickBox(b, at, 0, 7.0, 0.6, 0.45, 2.0, 1.8, lego.white)
  brickBox(b, at, 0, 9.0, 0.2, 0.45, 1.2, 1.1, stripeCol)
}

// Chunky red-and-yellow LEGO tugboat docked along the Harbor Canal quay!
function brickTugboat(b: Landscape, p: P, yaw: number, scale = 1.15) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, 0, 0, 0, 4.8, 1.8, 8.8, lego.red)
  brickSlope(b, at, 0, 0, -5.4, 4.8, 1.8, 2.0, '-z', lego.red)
  brickBox(b, at, 0, 1.8, 0, 5.2, 0.6, 9.2, lego.yellow, 2.4)
  brickBox(b, at, 0, 2.4, 0.8, 3.6, 3.2, 4.0, lego.white)
  b.glow.box(at(0, 3.6, -1.3), 2.6, 1.4, 0.3, lego.glowCyan)
  brickBox(b, at, 0, 5.6, 0.8, 4.0, 0.8, 4.4, lego.blue, 2.0)
  brickBox(b, at, 0, 6.4, 1.5, 1.5, 3.0, 1.5, lego.yellow)
  brickBox(b, at, 0, 9.4, 1.5, 1.6, 0.8, 1.6, lego.black)
  brickBox(b, at, 0, 10.8, 2.4, 1.6, 1.2, 1.6, lego.white, 0.9)
  brickBox(b, at, 0, 12.0, 3.6, 2.2, 1.2, 2.2, lego.white, 1.1)
}

// Joyful red-and-yellow LEGO brick biplane soaring high over Brick City!
function brickBiplane(b: Landscape, p: P, yaw: number, scale = 1.4) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, 0, 0, 0, 2.4, 2.4, 10.2, lego.red, 2.2)
  brickBox(b, at, 0, 0.4, -5.8, 2.0, 1.8, 1.4, lego.yellow)
  brickBox(b, at, 0, 1.0, -6.7, 5.6, 0.6, 0.4, lego.black)
  b.glow.box(at(0, 2.4, 0.6), 1.8, 1.2, 2.4, lego.glowCyan)
  brickBox(b, at, 0, 0.2, -1.2, 13.6, 0.7, 2.8, lego.yellow, 2.6)
  brickBox(b, at, 0, 3.6, -1.2, 14.2, 0.7, 2.8, lego.yellow, 2.6)
  for (const sx of [-4.6, 4.6]) {
    brickBox(b, at, sx, 0.9, -1.2, 0.55, 2.7, 0.55, lego.white)
  }
  brickBox(b, at, 0, 1.8, 4.4, 5.2, 0.6, 1.8, lego.white, 1.8)
  brickBox(b, at, 0, 2.4, 4.4, 0.6, 2.6, 2.0, lego.red)
}

// Zone 2 Hero: Classic Red-and-White LEGO Fire Station HQ + Hose Tower + Parked Fire Trucks!
function brickFireStation(b: Landscape, bricks: BrickBuilder, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 34, 1.0, 26, lego.lightGray, 5.0, true)
  bricks.boxTile(at, -3.5, 1.0, -2.0, 18, 14.0, 14, 10, 0)
  brickBox(b, at, -3.5, 15.0, -2.0, 19, 1.4, 15, lego.white, 3.4)
  brickBox(b, at, -3.5, 16.4, -2.0, 18.2, 1.8, 14.2, lego.red, 3.6)
  bricks.boxTile(at, 8.8, 1.0, -2.0, 7.2, 25.0, 7.2, 0, 0)
  brickBox(b, at, 8.8, 13.0, -2.0, 7.8, 1.5, 7.8, lego.white)
  brickBox(b, at, 8.8, 26.0, -2.0, 8.2, 1.4, 8.2, lego.white)
  brickBox(b, at, 8.8, 27.4, -2.0, 6.8, 2.4, 6.8, lego.yellow, 2.2)
  b.glow.box(at(8.8, 20.0, 1.8), 2.6, 3.4, 0.4, lego.glowYellow)
  stud(b, at(7.4, 29.8, -2.0), 0.9, 0.9, lego.blue)
  stud(b, at(10.2, 29.8, -2.0), 0.9, 0.9, lego.red)
  // Parked LEGO Red Fire Truck out front!
  brickBox(b, at, -4.5, 1.0, 8.6, 8.8, 2.4, 3.6, lego.red)
  brickBox(b, at, -7.2, 3.4, 8.6, 3.2, 2.2, 3.4, lego.red)
  b.glow.box(at(-8.9, 3.9, 8.6), 0.3, 1.3, 2.6, lego.glowCyan)
  brickBox(b, at, -2.2, 3.4, 8.6, 5.2, 1.1, 2.0, lego.white, 1.8)
}

// Zone 2 Hero: Classic Blue-and-White LEGO Police HQ + Helipad + Police Cruisers!
function brickPoliceHQ(b: Landscape, bricks: BrickBuilder, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 32, 1.0, 24, lego.lightGray, 5.0, true)
  bricks.skyscraper(b, basis(at(-4.5, 1.0, -2.0), yaw), 15, 13, 30, 5, lego.blue, 'helipad')
  bricks.boxTile(at, 8.2, 1.0, -2.0, 10, 13, 12, 5, 2)
  brickBox(b, at, 8.2, 14.0, -2.0, 10.8, 1.4, 12.8, lego.blue, 3.2)
  brickBox(b, at, 8.2, 15.4, -2.0, 6.2, 1.2, 2.4, lego.yellow)
  brickCar(b, at, -5.0, 1.0, 8.5, lego.black, true)
  brickCar(b, at, 6.5, 1.0, 8.5, lego.white, true)
}

// Classic Brick Clock Tower & City Hall!
function brickClockTower(b: Landscape, bricks: BrickBuilder, p: P, yaw: number, height = 38) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 16, 1.2, 16, lego.lightGray, 4.0, true)
  const shaftH = height - 10
  bricks.boxTile(at, 0, 1.2, 0, 11.0, shaftH, 11.0, 6, 3)
  brickBox(b, at, 0, 1.2 + shaftH * 0.5, 0, 12.0, 1.2, 12.0, lego.yellow)
  const cy = 1.2 + shaftH - 4.4
  brickBox(b, at, 0, cy - 3.0, 0, 11.8, 6.2, 11.8, lego.white)
  for (const [fx, fz, fw, fd] of [
    [0, 6.0, 4.4, 0.3], [0, -6.0, 4.4, 0.3], [6.0, 0, 0.3, 4.4], [-6.0, 0, 0.3, 4.4],
  ] as Array<[number, number, number, number]>) {
    b.glow.box(at(fx, cy - 2.0, fz), fw, 4.4, fd, lego.glowYellow)
  }
  let sy = 1.2 + shaftH + 0.4
  for (let i = 0; i < 4; i++) {
    const sw = 12.8 - i * 2.7
    brickBox(b, at, 0, sy, 0, sw, 2.5, sw, lego.blue, i === 3 ? 2.2 : 0)
    sy += 2.5
  }
  stud(b, at(0, sy, 0), 1.1, 1.4, lego.yellow)
}

// Zone 2 Hero Crossing: Elevated Brick Arch Train Viaduct + Red-Yellow-Blue LEGO Toy Train!
function brickTrainViaduct(b: Landscape, bricks: BrickBuilder, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const soffitY = f.y + 24.5 + Math.abs(f.bank) * f.width
  const spanHalf = 30
  const pierX = f.width + 20.5
  const deckW = 9.2

  for (const side of [-1, 1]) {
    const px = side * pierX
    studdedPlate(b, at, px, 0, 0, 11.5, 2.5, 13.5, lego.darkGray, 3.8, true)
    bricks.boxTile(at, px, 2.5, 0, 9.2, soffitY + 3.5, 11.0, 12, 12)
    brickBox(b, at, px, soffitY + 6.0, 0, 10.6, 1.6, 12.2, lego.lightGray, 3.4)
    for (const step of [1, 2, 3]) {
      const ax = side * (pierX + step * 24)
      bricks.boxTile(at, ax, 0, 0, 8.2, soffitY + 6.0, 10.2, 12, 12)
      brickBox(b, at, ax - side * 12, soffitY + 2.4, 0, 24.5, 3.8, deckW, lego.lightGray)
      brickBox(b, at, ax - side * 12, soffitY + 6.2, -deckW * 0.46, 24.5, 1.8, 1.1, lego.darkGray, 3.4)
      brickBox(b, at, ax - side * 12, soffitY + 6.2, deckW * 0.46, 24.5, 1.8, 1.1, lego.darkGray, 3.4)
    }
  }

  const segs = 12
  const segW = (spanHalf * 2) / segs
  for (let i = 0; i < segs; i++) {
    const x = -spanHalf + (i + 0.5) * segW
    const u = x / spanHalf
    const archDrop = 2.6 * u * u
    const yBot = soffitY + 2.6 - archDrop
    const h = (soffitY + 6.2) - yBot
    brickBox(b, at, x, yBot, 0, segW + 0.15, h, deckW, i % 2 === 0 ? lego.lightGray : lego.white)
  }
  for (const sz of [-deckW * 0.46, deckW * 0.46]) {
    brickBox(b, at, 0, soffitY + 6.2, sz, spanHalf * 2 + 4, 1.8, 1.1, lego.darkGray, 3.2)
  }
  const trackY = soffitY + 6.2
  brickBox(b, at, 0, trackY, -1.8, 166, 0.45, 0.45, lego.darkGray)
  brickBox(b, at, 0, trackY, 1.8, 166, 0.45, 0.45, lego.darkGray)

  // Red, Yellow & Blue LEGO Steam & Passenger Train perched across the viaduct!
  const trainY = trackY + 0.45
  brickBox(b, at, -14, trainY, 0, 14.5, 1.4, 5.2, lego.red)
  brickSlope(b, at, -22.2, trainY, 0, 2.0, 1.8, 5.0, '-x', lego.yellow)
  brickBox(b, at, -16.5, trainY + 1.4, 0, 8.4, 4.0, 4.2, lego.black)
  brickBox(b, at, -10.0, trainY + 1.4, 0, 5.4, 6.2, 4.8, lego.red)
  b.glow.box(at(-10.0, trainY + 4.4, 2.5), 2.8, 2.2, 0.25, lego.glowYellow)
  b.glow.box(at(-10.0, trainY + 4.4, -2.5), 2.8, 2.2, 0.25, lego.glowYellow)
  brickBox(b, at, -10.0, trainY + 7.6, 0, 6.0, 0.9, 5.4, lego.yellow, 2.0)
  brickBox(b, at, -18.5, trainY + 5.4, 0, 2.0, 3.2, 2.0, lego.black)
  brickBox(b, at, -18.5, trainY + 8.6, 0, 2.6, 0.8, 2.6, lego.yellow)
  brickBox(b, at, -16.2, trainY + 10.0, 0, 2.4, 1.6, 2.4, lego.white, 1.2)
  brickBox(b, at, -12.6, trainY + 11.4, 0, 3.2, 1.8, 3.0, lego.white, 1.5)
  brickBox(b, at, -8.2, trainY + 12.2, 0, 2.8, 1.4, 2.6, lego.white, 1.4)
  b.glow.box(at(-21.3, trainY + 2.8, 0), 0.35, 1.4, 1.4, lego.glowYellow)

  brickBox(b, at, 3.0, trainY, 0, 15.6, 1.4, 5.2, lego.darkGray)
  brickBox(b, at, 3.0, trainY + 1.4, 0, 15.0, 5.2, 4.8, lego.blue)
  brickBox(b, at, 3.0, trainY + 1.8, 0, 15.2, 1.1, 4.9, lego.yellow)
  for (const wx of [-2.2, 3.0, 8.2]) {
    b.glow.box(at(wx, trainY + 3.4, 2.5), 3.0, 2.2, 0.25, lego.glowYellow)
    b.glow.box(at(wx, trainY + 3.4, -2.5), 3.0, 2.2, 0.25, lego.glowYellow)
  }
  brickBox(b, at, 3.0, trainY + 6.6, 0, 15.6, 1.0, 5.2, lego.white, 2.6)

  brickBox(b, at, 21.0, trainY, 0, 15.6, 1.4, 5.2, lego.darkGray)
  brickBox(b, at, 21.0, trainY + 1.4, 0, 15.0, 5.2, 4.8, lego.yellow)
  brickBox(b, at, 21.0, trainY + 1.8, 0, 15.2, 1.1, 4.9, lego.red)
  for (const wx of [15.8, 21.0, 26.2]) {
    b.glow.box(at(wx, trainY + 3.4, 2.5), 3.0, 2.2, 0.25, lego.glowYellow)
    b.glow.box(at(wx, trainY + 3.4, -2.5), 3.0, 2.2, 0.25, lego.glowYellow)
  }
  brickBox(b, at, 21.0, trainY + 6.6, 0, 15.6, 1.0, 5.2, lego.red, 2.6)
}

// Zone 3 Left Hero: Classic LEGO Brick-Built Pirate Galleon floating inside the Pirate Lagoon Exhibit!
function pirateGalleon(b: Landscape, p: P, yaw: number, scale = 1.25) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)

  // Seat lower hull flush into the water matching the upper hull width so there is zero overhang shadow.
  brickBox(b, at, 0, -0.35, 0, 10.4, 4.15, 23.6, lego.darkBrown)
  brickBox(b, at, 0, 3.8, 0, 10.6, 2.2, 24.0, lego.yellow)
  brickBox(b, at, 0, 6.0, 0, 10.8, 1.4, 24.4, lego.brown, 3.6)
  brickSlope(b, at, 0, -0.35, -13.9, 9.2, 4.55, 4.4, '-z', lego.darkBrown)
  brickSlope(b, at, 0, 4.0, -14.8, 6.4, 2.2, 4.0, '-z', lego.yellow)
  b.pole(at(0, 6.2, -13.5), at(0, 9.6, -22.2), 0.42 * scale, lego.brown)

  for (const cz of [-6.0, -1.5, 3.0]) {
    for (const sx of [-1, 1]) {
      brickBox(b, at, sx * 5.6, 4.4, cz, 1.6, 1.1, 1.1, lego.black)
    }
  }

  brickBox(b, at, 0, 7.4, 9.0, 10.0, 6.4, 7.4, lego.brown)
  brickBox(b, at, 0, 13.8, 9.0, 10.8, 1.2, 8.2, lego.red, 2.8)
  for (const wx of [-2.8, 0, 2.8]) {
    b.glow.box(at(wx, 9.2, 12.8), 1.8, 3.0, 0.35, lego.glowYellow)
  }
  b.glow.box(at(0, 15.4, 12.2), 1.4, 1.8, 1.4, lego.glowYellow)

  // Compact iconic masts & billowing red-white sails staying cleanly clear of the distant ramp horizon.
  for (const [mz, mh, sw] of [[-5.0, 16.5, 13.0], [3.5, 14.5, 11.2]] as Array<[number, number, number]>) {
    const mastTop = 7.4 + mh
    const flagTop = mastTop - 0.5
    const flagH = 2.0
    const sailTop = mastTop - 4.6
    const sailBot = Math.max(8.8, sailTop - 6.6)
    const sailH = sailTop - sailBot
    brickBox(b, at, 0, 7.4, mz, 1.1, mh, 1.1, lego.darkBrown)
    stud(b, at(0, mastTop, mz), 0.72 * scale, 0.55 * scale, lego.yellow)
    brickBox(b, at, 0, sailTop + 0.5, mz, 3.2, 1.4, 3.2, lego.brown, 1.6)
    brickBox(b, at, 0, sailTop, mz - 0.8, sw + 1.4, 0.65, 0.65, lego.brown)
    brickBox(b, at, 0, sailBot - 0.35, mz - 0.8, sw + 1.8, 0.65, 0.65, lego.brown)
    const stripes = 5
    const pw = sw / stripes
    for (let i = 0; i < stripes; i++) {
      const sx = -sw * 0.5 + (i + 0.5) * pw
      const bulge = Math.cos((sx / (sw * 0.5)) * 1.1) * 1.3
      brickBox(b, at, sx, sailBot, mz - 1.1 - bulge, pw + 0.05, sailH, 0.55, i % 2 === 0 ? lego.red : lego.white)
    }
    // Jolly Roger flag connected directly into the mast pole (x = 0.25..4.05) below the gold stud finial.
    brickBox(b, at, 2.15, flagTop - flagH, mz, 3.8, flagH, 0.35, lego.black)
    brickBox(b, at, 2.25, flagTop - flagH + 0.5, mz, 1.1, 0.9, 0.48, lego.white)
  }
}

// Zone 3 Left Hero: Blocky LEGO Skull-Rock Treasure Cave sitting solidly on tan boardwalk land!
function skullRockCave(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 28, 3.2, 24, lego.darkTan, 4.8, true)
  const topY = 3.2
  brickBox(b, at, 0, topY, -2, 18, 13.5, 14, lego.lightGray)
  brickBox(b, at, 0, topY + 13.5, -2, 14.5, 5.8, 11.5, lego.white, 3.6)
  for (const sx of [-4.0, 4.0]) {
    brickBox(b, at, sx, topY + 6.8, 5.1, 3.8, 3.8, 1.2, lego.black)
    b.glow.box(at(sx, topY + 7.8, 5.6), 1.6, 1.6, 0.4, lego.glowYellow)
  }
  brickBox(b, at, 0, topY, 5.1, 8.2, 4.6, 1.2, lego.black)
  for (const tx of [-2.4, 0, 2.4]) {
    brickBox(b, at, tx, topY + 3.4, 5.6, 1.3, 1.3, 0.6, lego.white)
  }
  b.glow.box(at(0, topY + 0.4, 5.5), 3.8, 1.6, 1.4, lego.gold)
  brickPalm(b, at(-11.5, topY, 4.5), 1.4, -0.5)
  brickPalm(b, at(11.5, topY, 3.5), 1.45, 0.6)
  brickPalm(b, at(7.5, topY + 13.5, -3.0), 1.15, 0.2)
}

// Zone 3 Right Hero: Elevated Retro Classic-Space Launchpad, Gantry, Rocket & Spinning Radar Dish!
function classicSpaceLaunchpad(b: Landscape, spinMat: MeshLambertMaterial, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 56, 5.0, 48, lego.darkGray, 6.2, true)
  studdedPlate(b, at, 0, 5.0, 0, 48, 5.0, 42, lego.lightGray, 5.6, true)
  studdedPlate(b, at, 0, 10.0, 0, 42, 4.0, 36, lego.lightGray, 5.2, true)
  const deckY = 14.0
  brickBox(b, at, 0, deckY, 0, 24, 1.4, 24, lego.darkGray)
  for (const sz of [-11.2, 11.2]) {
    for (let i = -3; i <= 3; i++) {
      brickBox(b, at, i * 3.0, deckY + 1.4, sz, 2.8, 0.5, 1.6, i % 2 === 0 ? lego.yellow : lego.black)
    }
  }

  const rx = -2.4, rz = 0
  const rY = deckY + 2.0
  for (const dir of ['+x', '-x', '+z', '-z'] as const) {
    const ox = dir === '+x' ? 5.2 : dir === '-x' ? -5.2 : 0
    const oz = dir === '+z' ? 5.2 : dir === '-z' ? -5.2 : 0
    const w = dir === '+x' || dir === '-x' ? 5.4 : 1.7
    const d = dir === '+z' || dir === '-z' ? 5.4 : 1.7
    brickSlope(b, at, rx + ox, rY, rz + oz, w, 12.0, d, dir, lego.blue)
  }
  b.glow.box(at(rx, rY - 0.5, rz), 5.6, 2.2, 5.6, lego.glowOrange)
  brickBox(b, at, rx, rY + 1.5, rz, 8.2, 13.5, 8.2, lego.white)
  brickBox(b, at, rx, rY + 15.0, rz, 8.4, 4.4, 8.4, lego.blue)
  brickBox(b, at, rx, rY + 19.4, rz, 7.6, 12.0, 7.6, lego.white)
  b.glow.box(at(rx, rY + 23.0, rz + 3.9), 4.4, 4.0, 0.45, lego.glowYellow)
  b.glow.box(at(rx - 3.9, rY + 23.0, rz), 0.45, 4.0, 4.4, lego.glowYellow)
  brickBox(b, at, rx, rY + 31.4, rz, 6.2, 5.0, 6.2, lego.blue)
  brickBox(b, at, rx, rY + 36.4, rz, 4.4, 4.2, 4.4, lego.white)
  brickBox(b, at, rx, rY + 40.6, rz, 2.6, 3.6, 2.6, lego.red)
  stud(b, at(rx, rY + 44.2, rz), 0.9, 2.2, lego.yellow)

  const gx = 10.6
  for (let tier = 0; tier < 7; tier++) {
    const ty = deckY + 1.4 + tier * 6.2
    const col = tier % 2 === 0 ? lego.red : lego.white
    for (const sx of [-2.8, 2.8]) {
      for (const sz of [-2.8, 2.8]) {
        brickBox(b, at, gx + sx, ty, sz, 1.2, 6.2, 1.2, col)
      }
    }
    brickBox(b, at, gx, ty + 5.2, 0, 7.0, 1.0, 7.0, col, tier === 6 ? 2.4 : 0)
  }
  brickBox(b, at, 4.2, deckY + 18.0, 0, 8.6, 1.4, 2.0, lego.yellow)
  brickBox(b, at, 4.2, deckY + 30.0, 0, 8.6, 1.4, 2.0, lego.yellow)

  const bx = -14.0, bz = 10.0
  brickBox(b, at, bx, deckY, bz, 11.5, 5.6, 9.6, lego.blue)
  b.glow.box(at(bx, deckY + 5.6, bz), 6.6, 2.8, 5.6, lego.glowYellow)
  brickBox(b, at, bx + 3.4, deckY + 5.6, bz - 2.6, 2.2, 5.0, 2.2, lego.lightGray)

  brickBox(b, at, -14.0, deckY + 0.6, -9.2, 6.4, 1.5, 3.8, lego.blue)
  brickBox(b, at, -15.2, deckY + 2.1, -9.2, 2.6, 1.7, 2.6, lego.white)
  b.glow.box(at(-16.6, deckY + 2.4, -9.2), 0.3, 1.1, 1.9, lego.glowYellow)

  const hub = at(bx + 3.4, deckY + 11.6, bz - 2.6)
  const xyz: number[] = []
  const rgb: number[] = []
  const cBlue = new Color(lego.blue)
  const cWhite = new Color(lego.white)
  const cYellow = new Color(lego.yellow)
  const tri = (u: P, v: P, w: P, col: Color, shade: number) => {
    xyz.push(u[0], u[1], u[2], v[0], v[1], v[2], w[0], w[1], w[2])
    for (let i = 0; i < 3; i++) rgb.push(col.r * shade, col.g * shade, col.b * shade)
  }
  const segs = 8
  const dishR = 5.2
  const centerDish: P = [0, 0.4, 0.8]
  const tip: P = [0, 2.0, 4.2]
  for (let i = 0; i < segs; i++) {
    const a0 = (i * TAU) / segs, a1 = ((i + 1) * TAU) / segs
    const p0: P = [Math.cos(a0) * dishR, Math.sin(a0) * dishR * 0.78 + 1.0, Math.sin(a0) * 1.5 + 2.2]
    const p1: P = [Math.cos(a1) * dishR, Math.sin(a1) * dishR * 0.78 + 1.0, Math.sin(a1) * 1.5 + 2.2]
    tri(centerDish, p0, p1, i % 2 === 0 ? cWhite : cBlue, 1.06)
    tri(centerDish, p1, p0, cBlue, 0.82)
    if (i % 2 === 0) tri(p0, tip, [p0[0] * 0.88, p0[1] * 0.88, p0[2]], cYellow, 1.12)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const dish = new Mesh(geo, spinMat)
  dish.name = 'Classic-Space radar dish'
  dish.castShadow = false
  dish.userData.noShadow = true
  dish.position.set(hub[0], hub[1], hub[2])
  dish.userData.spin = (time: number) => {
    dish.rotation.y = time * 0.85
  }
  b.group.add(dish)
}

// Zone 3 Right Amusement Park Hero: Giant Spinning Colorful LEGO Toy Ferris Wheel!
function brickFerrisWheel(b: Landscape, spinMat: MeshLambertMaterial, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 38, 2.4, 28, lego.lightGray, 5.0, true)
  studdedPlate(b, at, 0, 2.4, 0, 32, 1.8, 22, lego.green, 4.6, true)
  brickBox(b, at, -11.5, 4.2, 6.5, 6.2, 5.2, 5.4, lego.red)
  brickBox(b, at, -11.5, 9.4, 6.5, 7.0, 1.4, 6.2, lego.yellow, 2.4)
  b.glow.box(at(-11.5, 6.2, 9.3), 3.4, 2.2, 0.3, lego.glowYellow)

  const hubY = 32.0
  for (const sz of [-4.6, 4.6]) {
    b.pole(at(-11.5, 4.0, sz), at(0, hubY, sz), 1.05, lego.white)
    b.pole(at(11.5, 4.0, sz), at(0, hubY, sz), 1.05, lego.white)
    brickBox(b, at, 0, hubY - 1.4, sz, 4.2, 2.8, 2.2, lego.blue, 1.8)
  }
  b.pole(at(0, hubY, -5.2), at(0, hubY, 5.2), 1.2, lego.yellow)

  const hub = at(0, hubY, 0)
  const xyz: number[] = []
  const rgb: number[] = []
  const pushBox = (cx: number, cy: number, cz: number, bw: number, bh: number, bd: number, hex: number) => {
    const col = new Color(hex)
    const x0 = cx - bw * 0.5, x1 = cx + bw * 0.5
    const y0 = cy - bh * 0.5, y1 = cy + bh * 0.5
    const z0 = cz - bd * 0.5, z1 = cz + bd * 0.5
    const q = (a: P, c: P, d: P, e: P, sh: number) => {
      for (const v of [a, c, d, a, d, e]) {
        xyz.push(v[0], v[1], v[2])
        rgb.push(col.r * sh, col.g * sh, col.b * sh)
      }
    }
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1.04)
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.86)
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.96)
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.90)
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1.12)
    q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0.78)
  }
  const pushBeam = (a: P, c: P, r: number, hex: number) => {
    const col = new Color(hex)
    const dx = c[0] - a[0], dy = c[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    const nx = (-dy / len) * r, ny = (dx / len) * r
    const z0 = a[2] - r, z1 = a[2] + r
    const q = (p0: P, p1: P, p2: P, p3: P, sh: number) => {
      for (const v of [p0, p1, p2, p0, p2, p3]) {
        xyz.push(v[0], v[1], v[2])
        rgb.push(col.r * sh, col.g * sh, col.b * sh)
      }
    }
    q([a[0] - nx, a[1] - ny, z1], [c[0] - nx, c[1] - ny, z1], [c[0] + nx, c[1] + ny, z1], [a[0] + nx, a[1] + ny, z1], 1.06)
    q([c[0] - nx, c[1] - ny, z0], [a[0] - nx, a[1] - ny, z0], [a[0] + nx, a[1] + ny, z0], [c[0] + nx, c[1] + ny, z0], 0.88)
    q([a[0] + nx, a[1] + ny, z1], [c[0] + nx, c[1] + ny, z1], [c[0] + nx, c[1] + ny, z0], [a[0] + nx, a[1] + ny, z0], 1.00)
    q([c[0] - nx, c[1] - ny, z1], [a[0] - nx, a[1] - ny, z1], [a[0] - nx, a[1] - ny, z0], [c[0] - nx, c[1] - ny, z0], 0.84)
  }

  const radius = 21.0
  const spokes = 12
  const cabinCols = [lego.red, lego.yellow, lego.blue, lego.green, lego.orange, lego.azur]
  for (let i = 0; i < spokes; i++) {
    const a = (i * TAU) / spokes
    const aNext = ((i + 1) * TAU) / spokes
    const gx = Math.cos(a) * radius, gy = Math.sin(a) * radius
    const nx = Math.cos(aNext) * radius, ny = Math.sin(aNext) * radius
    for (const sz of [-2.4, 2.4]) {
      pushBeam([0, 0, sz], [gx, gy, sz], 0.42, lego.white)
      pushBeam([gx, gy, sz], [nx, ny, sz], 0.62, i % 2 === 0 ? lego.yellow : lego.blue)
      pushBeam([gx * 0.62, gy * 0.62, sz], [nx * 0.62, ny * 0.62, sz], 0.36, lego.white)
    }
    pushBox(gx, gy, 0, 3.8, 3.6, 3.8, cabinCols[i % cabinCols.length])
    pushBox(gx, gy + 2.0, 0, 4.2, 0.8, 4.2, lego.white)
  }
  pushBox(0, 0, 0, 5.2, 5.2, 6.2, lego.red)

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const wheel = new Mesh(geo, spinMat)
  wheel.name = 'LEGO Ferris wheel'
  wheel.castShadow = false
  wheel.userData.noShadow = true
  wheel.position.set(hub[0], hub[1], hub[2])
  wheel.rotation.order = 'YXZ'
  wheel.rotation.y = -yaw
  wheel.userData.spin = (time: number) => {
    wheel.rotation.z = time * 0.36
  }
  b.group.add(wheel)
}

// Zone 3 Amusement Park Accent: Bright Red-and-Yellow LEGO Roller-Coaster Loop & Arches!
function brickRollerCoaster(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, 0, 0, 36, 1.4, 24, lego.tan, 5.0, true)
  const pts: Array<[x: number, y: number]> = [
    [-16, 8], [-11, 16], [-5, 24], [0, 26], [5, 22], [10, 14], [16, 10],
  ]
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]
    brickBox(b, at, x, 1.4, -2.2, 1.4, y - 1.4, 1.4, lego.white)
    brickBox(b, at, x, 1.4, 2.2, 1.4, y - 1.4, 1.4, lego.white)
    if (i < pts.length - 1) {
      const [nx, ny] = pts[i + 1]
      b.pole(at(x, y, -2.0), at(nx, ny, -2.0), 0.72, lego.red)
      b.pole(at(x, y, 2.0), at(nx, ny, 2.0), 0.72, lego.red)
      brickBox(b, at, (x + nx) * 0.5, (y + ny) * 0.5 - 0.5, 0, 1.2, 0.8, 4.4, lego.yellow)
    }
  }
  // Colorful LEGO coaster train perched right at the crest!
  brickBox(b, at, -1.5, 26.2, 0, 4.2, 2.4, 3.8, lego.blue, 1.6)
  brickBox(b, at, 3.2, 24.4, 0, 4.2, 2.4, 3.8, lego.yellow, 1.6)
  // Striped carnival tent stall below.
  brickBox(b, at, -9.5, 1.4, 7.2, 7.2, 4.2, 5.6, lego.white)
  brickBox(b, at, -9.5, 5.6, 7.2, 8.2, 2.0, 6.4, lego.red, 2.4)
  brickBox(b, at, 8.5, 1.4, 7.2, 7.2, 4.2, 5.6, lego.yellow)
  brickBox(b, at, 8.5, 5.6, 7.2, 8.2, 2.0, 6.4, lego.blue, 2.4)
}

// Zone 4 Approach: Medieval Yellow/Gray LEGO Castle Watchtower with Royal-Blue Spire!
function castleWatchtower(b: Landscape, bricks: BrickBuilder, p: P, yaw: number, height: number, yellow: boolean) {
  const at = basis(p, yaw)
  const w = 11.5
  const tile = yellow ? 13 : 12
  const wallCol = yellow ? lego.yellow : lego.lightGray
  bricks.boxTile(at, 0, 0, 0, w, height, w, tile, tile)
  brickBox(b, at, 0, height, 0, w + 1.6, 1.8, w + 1.6, wallCol)
  for (const sx of [-w * 0.48, 0, w * 0.48]) {
    for (const sz of [-w * 0.48, w * 0.48]) {
      brickBox(b, at, sx, height + 1.8, sz, 2.4, 2.0, 1.6, wallCol, 1.4)
    }
  }
  let sy = height + 1.8
  for (let i = 0; i < 4; i++) {
    const sw = (w - 1.2) * (1 - i * 0.22)
    brickBox(b, at, 0, sy, 0, sw, 3.0, sw, lego.blue)
    sy += 3.0
  }
  brickBox(b, at, 0, sy, 0, 0.9, 4.4, 0.9, lego.yellow)
  brickBox(b, at, 2.4, sy + 2.0, 0, 4.4, 1.8, 0.4, yellow ? lego.red : lego.yellow)
}

// Zone 4 Hero Destination: Colossal Classic Yellow & Gray LEGO Fortress Castle + Brick Dragon!
function grandBrickCastleFinale(b: Landscape, bricks: BrickBuilder) {
  const end = b.course.frame(b.course.length)
  const cx = end.x
  const cz = end.z - 158
  const at = basis([cx, 0, cz], 0)

  // Solid stepped royal green-and-tan castle bastion mound!
  const islandY = brickTerraceHill(b, bricks, [cx, 0, cz], 118, 80, 11.0, 0, lego.green, lego.darkGreen)

  const wallH = 23
  bricks.boxTile(at, 0, islandY, 20, 78, wallH, 10, 13, 13)
  bricks.boxTile(at, -36, islandY, -2, 10, wallH, 48, 12, 12)
  bricks.boxTile(at, 36, islandY, -2, 10, wallH, 48, 12, 12)
  bricks.boxTile(at, 0, islandY, -24, 78, wallH + 4, 10, 12, 12)

  for (let x = -34; x <= 34; x += 6.8) {
    brickBox(b, at, x, islandY + wallH, 24.4, 3.4, 2.8, 1.8, lego.yellow, 1.8)
  }

  // Grand Drawbridge Gatehouse Arch with glowing courtyard & brick bridge over the moat!
  bricks.boxTile(at, 0, islandY, 22, 23, 32, 13, 13, 13)
  brickBox(b, at, 0, islandY + 32, 22, 25, 2.2, 14.5, lego.yellow, 3.8)
  brickBox(b, at, 0, islandY, 28.6, 11.0, 14.5, 1.2, lego.black)
  b.glow.box(at(0, islandY + 1.0, 29.0), 8.4, 11.6, 0.4, lego.glowYellow)
  brickSlope(b, at, 0, 0, 44.0, 12.0, islandY, 24.0, '+z', lego.brown)
  for (const sx of [-8.2, 8.2]) {
    brickBox(b, at, sx, islandY + 14, 29.0, 2.8, 11.0, 0.5, lego.red)
    brickBox(b, at, sx, islandY + 18, 29.2, 1.8, 2.2, 0.4, lego.yellow)
  }

  for (const [tx, tz, th, isYellow] of [
    [-38, 22, 37, true],
    [38, 22, 37, true],
    [-40, -22, 45, false],
    [40, -22, 45, false],
  ] as Array<[number, number, number, boolean]>) {
    castleWatchtower(b, bricks, at(tx, islandY, tz), 0, th, isYellow)
  }

  const keepY = islandY
  const keepH = 45
  bricks.boxTile(at, 0, keepY, -6, 33, keepH, 26, 12, 12)
  brickBox(b, at, 0, keepY + keepH, -6, 35.5, 2.6, 28.5, lego.yellow, 4.2)
  castleWatchtower(b, bricks, at(-16, keepY + 14, -15), 0, 39, true)
  castleWatchtower(b, bricks, at(16, keepY + 14, -15), 0, 39, true)

  // Hero Brick-Built Green & Red LEGO Dragon perched atop the Central Keep!
  const dy = keepY + keepH + 2.6
  const dz = -2.0
  brickBox(b, at, 0, dy, dz, 10.8, 8.4, 14.4, lego.green, 3.4)
  brickBox(b, at, 0, dy + 1.0, dz + 7.2, 7.8, 6.4, 1.0, lego.yellow)
  for (const sx of [-5.4, 5.4]) {
    brickBox(b, at, sx, dy - 1.2, dz + 5.8, 3.4, 5.4, 4.2, lego.darkGreen)
    brickBox(b, at, sx, dy - 1.4, dz + 8.4, 3.6, 1.6, 2.4, lego.yellow)
  }
  brickBox(b, at, 0, dy + 2.0, dz - 10.0, 5.4, 4.2, 7.0, lego.green)
  brickBox(b, at, 2.5, dy + 5.2, dz - 15.5, 3.6, 3.4, 6.2, lego.darkGreen)
  brickSlope(b, at, 4.2, dy + 8.2, dz - 19.5, 2.6, 3.2, 4.0, '-z', lego.red)
  brickBox(b, at, 0, dy + 7.2, dz + 6.0, 5.8, 8.5, 5.6, lego.green)
  brickBox(b, at, 0, dy + 8.0, dz + 9.0, 3.8, 6.8, 0.9, lego.yellow)
  brickBox(b, at, 0, dy + 14.4, dz + 8.8, 7.2, 5.6, 8.4, lego.green, 2.6)
  brickBox(b, at, 0, dy + 14.2, dz + 14.6, 5.2, 3.8, 5.0, lego.darkGreen)
  b.glow.box(at(-3.7, dy + 17.4, dz + 11.2), 0.5, 1.8, 1.8, lego.glowYellow)
  b.glow.box(at(3.7, dy + 17.4, dz + 11.2), 0.5, 1.8, 1.8, lego.glowYellow)
  brickBox(b, at, -2.6, dy + 20.0, dz + 6.4, 1.4, 4.2, 1.4, lego.yellow)
  brickBox(b, at, 2.6, dy + 20.0, dz + 6.4, 1.4, 4.2, 1.4, lego.yellow)
  b.glow.box(at(0, dy + 14.6, dz + 18.8), 2.8, 2.4, 3.8, lego.glowOrange)
  b.glow.box(at(0, dy + 15.4, dz + 23.0), 4.2, 3.4, 4.6, lego.glowYellow)
  b.glow.box(at(0, dy + 16.2, dz + 27.6), 2.6, 2.4, 3.6, lego.glowOrange)
  for (const sx of [-1, 1]) {
    brickBox(b, at, sx * 9.5, dy + 7.0, dz - 0.5, 9.5, 4.5, 2.0, lego.darkRed)
    brickBox(b, at, sx * 17.5, dy + 10.5, dz - 1.5, 10.5, 6.2, 1.8, lego.red)
    brickBox(b, at, sx * 25.5, dy + 14.2, dz - 2.2, 9.0, 5.2, 1.6, lego.darkRed)
    brickBox(b, at, sx * 16.0, dy + 16.4, dz - 1.5, 22.0, 1.6, 2.0, lego.black, 3.8)
  }

  // Open central sky valley behind the Dragon Castle so the fortress and dragon pop crisply through FINISH!
  for (const [ox, oz, mw, mh, st] of [
    [-148, -92, 74, 118, 0],
    [-92, -138, 82, 128, 1],
    [92, -138, 82, 128, 1],
    [148, -92, 74, 118, 0],
    [-178, -22, 66, 92, 2],
    [178, -22, 66, 92, 2],
  ] as Array<[number, number, number, number, number]>) {
    brickMountain(b, [cx + ox, 0, cz + oz], mw, mw * 0.78, mh, ox * 0.004, st)
  }
}

// -----------------------------------------------------------------------------
// 5. MAIN WALL-TO-WALL PACKED SCENERY BUILDER (TARGET 230k-300k TRIANGLES)
// Every single frame is packed 4-5 rows deep with grounded LEGO city blocks,
// cars, buses, parks, skyscrapers, theme park rides, Classic-Space base,
// Pirate Lagoon exhibit, and dense Medieval Kingdom hills!
// -----------------------------------------------------------------------------
function buildBrickBayScenery(b: Landscape) {
  const bricks = new BrickBuilder(mat => applyAbsPlasticFinish(mat))
  const spinMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  applyAbsPlasticFinish(spinMat)
  b.onDispose(() => {
    bricks.material.map?.dispose()
    bricks.material.dispose()
    spinMat.dispose()
  })

  const occupied: Array<{ x: number; z: number; r: number }> = []
  const reserve = (p: P, r: number) => {
    occupied.push({ x: p[0], z: p[2], r })
  }
  const overlaps = (p: P, r: number) =>
    occupied.some(o => Math.hypot(p[0] - o.x, p[2] - o.z) < o.r + r)

  const end = b.course.frame(b.course.length)
  reserve([end.x, 0, end.z - 158], 78)

  const roofCycle = [lego.red, lego.blue, lego.orange, lego.darkRed, lego.azur, lego.yellow]
  const wallCycle = [6, 7, 8, 5]
  const carColors = [lego.yellow, lego.red, lego.blue, lego.green, lego.orange, lego.azur]

  // Helper: place a grounded LEGO city streetlamp at y = 0.
  const streetLamp = (p: P) => {
    const at = basis(p, 0)
    brickBox(b, at, 0, 0, 0, 0.75, 5.8, 0.75, lego.black)
    b.glow.box(at(0, 5.8, 0), 1.35, 1.35, 1.35, lego.glowYellow)
  }

  // Helper: test whether (x, d) falls inside either of our 2 narrow exhibit water basins
  // so no land building or tree ever lands in the Harbor Canal or Pirate Lagoon!
  const inWaterBasin = (x: number, d: number) => {
    const cx = centerXAtD(b.course, d)
    const lat = x - cx
    if (d > 8 && d < 525 && lat > 19 && lat < 60) return true // Zone 1 Harbor Canal (right)
    if (d > 1312 && d < 1605 && lat < -20 && lat > -92) return true // Zone 3 Pirate Lagoon (left)
    if (d > b.end + 58 && d < b.end + 114 && Math.abs(lat) < 84) return true // Castle Moat
    return false
  }

  // ===========================================================================
  // GROUND-LEVEL LIVING LEGO ROAD TRAFFIC BENEATH & FLANKING THE RAMP (y = 0..5.8 m)
  // All vehicles sit flush on the dark-gray LEGO Road Plates far below minEdgeY (22.7 m)!
  // ===========================================================================
  for (let s = 35; s < 1780; s += 38) {
    const f = b.course.frame(s)
    const d = -f.z
    if (d > 1680) break
    const laneOffset = (s % 76 === 35 ? -5.6 : 5.6)
    const vp: P = [
      f.x + Math.cos(f.heading) * laneOffset,
      0,
      f.z + Math.sin(f.heading) * laneOffset,
    ]
    const yaw = f.heading + (laneOffset > 0 ? 0 : Math.PI)
    const kind = Math.floor(s / 38) % 4
    if (kind === 0) {
      brickBus(b, vp, yaw, s % 152 === 35 ? lego.red : lego.blue)
    } else if (kind === 1) {
      brickTruck(b, vp, yaw, lego.yellow, lego.white)
    } else {
      brickCar(b, basis(vp, yaw), 0, 0, 0, carColors[Math.floor(s / 19) % carColors.length], kind === 3 && d > 540 && d < 1140)
    }
    // Matching LEGO streetlamps lining the boulevard curbs!
    if (s % 76 === 35 && d < 1140) {
      const lx = f.x - Math.cos(f.heading) * (f.width + 4.2)
      const lz = f.z - Math.sin(f.heading) * (f.width + 4.2)
      if (!inWaterBasin(lx, -lz)) streetLamp([lx, 0, lz])
    }
  }

  // ===========================================================================
  // ZONE 1 (d = -40 .. 540 m): OPENING SUNLIT LEGO CITY MAIN STREET & HARBOR QUAY
  // ===========================================================================
  // Hero Left Foreground: Red-and-White Studded Brick Lighthouse + Rotating Yellow Beacon!
  const lhPos = b.shore(-1, 162, 18, 12)
  reserve(lhPos, 20)
  brickLighthouse(b, spinMat, lhPos, 0)

  // Hero Left Plaza: Corner Bakery & Cafe + Grand LEGO Cinema & Toy Shop + City Fountain Park!
  const bakeryZ1 = b.shore(-1, 68, 16, 4)
  reserve(bakeryZ1, 18)
  bricks.modularHouse(b, basis(bakeryZ1, 0.18), 16, 13, 18, 6, lego.red, lego.white, 9, 'flat')
  brickBox(b, basis(bakeryZ1, 0.18), 4.5, 0, 8.2, 0.6, 3.6, 0.6, lego.white)
  brickBox(b, basis(bakeryZ1, 0.18), 4.5, 3.6, 8.2, 3.8, 0.8, 3.8, lego.red, 1.8)

  const cinemaZ1 = b.shore(-1, 114, 16, 4)
  reserve(cinemaZ1, 18)
  bricks.modularHouse(b, basis(cinemaZ1, 0.12), 16, 14, 20, 7, lego.blue, lego.yellow, 11, 'stepped')

  const parkZ1 = b.shore(-1, 248, 16, 6)
  reserve(parkZ1, 18)
  brickFountainPlaza(b, parkZ1, 0.1)

  const clockZ1 = b.shore(-1, 355, 16, 8)
  reserve(clockZ1, 18)
  brickClockTower(b, bricks, clockZ1, 0.22, 36)

  // Hero Right Bank: Narrow brick-walled Harbor Canal (lat 25..53) + Yellow Harbor Crane on Outer Quay!
  const craneD = 138
  const cranePos: P = [centerXAtD(b.course, craneD) + 64, 0, -craneD]
  reserve(cranePos, 20)
  harborCrane(b, cranePos, 0)

  // Sailboats & Chunky LEGO Tugboat docked neatly inside the narrow brick-walled Harbor Canal!
  for (const [d, yaw, sc, hull, stripe] of [
    [68, 0.12, 1.15, lego.red, lego.blue],
    [125, -0.15, 1.05, lego.blue, lego.yellow],
    [255, 0.20, 1.2, lego.yellow, lego.red],
    [348, -0.12, 1.1, lego.white, lego.blue],
    [445, 0.18, 1.15, lego.red, lego.yellow],
  ] as Array<[number, number, number, number, number]>) {
    const cx = centerXAtD(b.course, d)
    brickSailboat(b, [cx + 38, 0, -d], yaw, sc, hull, stripe)
  }
  brickTugboat(b, [centerXAtD(b.course, 192) + 39, 0, -192], 0.08, 1.12)

  // Joyful red-and-yellow LEGO biplane soaring high over Main Street & Harbor!
  const planeFrame = b.course.frame(210)
  brickBiplane(b, [planeFrame.x - 24, planeFrame.y + 40, planeFrame.z - 16], 0.52, 1.35)

  // Wall-to-wall Zone 1 Modular City Rows (Left rows 1-3, Right quay rows 2-3 outside canal)!
  for (let d = -20, i = 0; d <= 525; d += 30, i++) {
    // Left Row 1: Bustling Main Street shops & townhouses hugging the boulevard!
    const lp1 = b.shore(-1, d, 13, 3)
    if (!overlaps(lp1, 12) && !inWaterBasin(lp1[0], d)) {
      reserve(lp1, 13)
      const wTile = wallCycle[i % 4]
      const shop = i % 3 === 0 ? 9 : i % 3 === 1 ? 11 : undefined
      bricks.modularHouse(b, basis(lp1, b.rand(-0.14, 0.14)), 14, 12, b.rand(13, 21), wTile, roofCycle[i % roofCycle.length], lego.white, shop, i % 3 === 0 ? 'gable' : i % 3 === 1 ? 'flat' : 'stepped')
    }
    // Left Row 2: Second dense street of taller modular city blocks!
    const lp2 = b.shore(-1, d + 12, 15, 29)
    if (!overlaps(lp2, 14) && !inWaterBasin(lp2[0], d + 12)) {
      reserve(lp2, 15)
      bricks.modularHouse(b, basis(lp2, b.rand(-0.15, 0.15)), 16, 13, b.rand(17, 27), wallCycle[(i + 1) % 4], roofCycle[(i + 2) % roofCycle.length], lego.yellow, i % 2 === 0 ? 11 : undefined, i % 2 === 0 ? 'stepped' : 'gable')
    }
    // Left Row 3: Third dense row with mid-rise LEGO towers & park trees!
    if (i % 2 === 0) {
      const lp3 = b.shore(-1, d + 6, 18, 60)
      if (!overlaps(lp3, 16) && !inWaterBasin(lp3[0], d + 6)) {
        reserve(lp3, 17)
        bricks.skyscraper(b, basis(lp3, b.rand(-0.12, 0.12)), 16, 14, b.rand(24, 36), i % 4 === 0 ? 5 : 6, roofCycle[(i + 3) % roofCycle.length], i % 4 === 0 ? 'spire' : 'watertower')
      }
    }
    // Right Row 2 (Outer Harbor Quay directly beside the canal): Maritime shops, warehouses & townhouses!
    const rQuayX = centerXAtD(b.course, d) + 66
    const rp2: P = [rQuayX, 0, -d]
    if (!overlaps(rp2, 13) && !inWaterBasin(rp2[0], d)) {
      reserve(rp2, 14)
      bricks.modularHouse(b, basis(rp2, -0.08), 15, 13, b.rand(14, 22), wallCycle[(i + 2) % 4], roofCycle[(i + 1) % roofCycle.length], lego.white, i % 2 === 0 ? 9 : 11, i % 3 === 0 ? 'gable' : 'flat')
    }
    // Right Row 3: Second dense maritime neighborhood behind the harbor quay!
    const rp3: P = [centerXAtD(b.course, d + 14) + 94, 0, -(d + 14)]
    if (!overlaps(rp3, 15)) {
      reserve(rp3, 16)
      if (i % 3 === 0) {
        bricks.skyscraper(b, basis(rp3, -0.1), 16, 14, b.rand(24, 36), 5, roofCycle[i % roofCycle.length], 'billboard')
      } else {
        bricks.modularHouse(b, basis(rp3, -0.1), 16, 13, b.rand(16, 25), wallCycle[(i + 3) % 4], roofCycle[(i + 4) % roofCycle.length], lego.white, undefined, 'stepped')
      }
    }
    // Dense blocky LEGO park trees & parked street-side LEGO cars tucking into street corners!
    const tpL = b.shore(-1, d + 15, 6, 17)
    if (!overlaps(tpL, 5) && !inWaterBasin(tpL[0], d + 15)) {
      brickTree(b, tpL, b.rand(1.05, 1.45), i % 3 === 0 ? 'broad' : i % 3 === 1 ? 'pine' : 'autumn')
    }
    const tpL2 = b.shore(-1, d + 8, 6, 46)
    if (!overlaps(tpL2, 5) && !inWaterBasin(tpL2[0], d + 8)) {
      brickTree(b, tpL2, b.rand(1.15, 1.55), i % 2 === 0 ? 'pine' : 'broad')
    }
    const tpR: P = [centerXAtD(b.course, d + 15) + 80, 0, -(d + 15)]
    if (!overlaps(tpR, 5)) {
      brickTree(b, tpR, b.rand(1.05, 1.45), i % 2 === 0 ? 'broad' : 'pine')
      brickCar(b, basis(add(tpR, -8, 0, 4), 0), 0, 0, 0, carColors[i % carColors.length])
    }
  }

  // Flush Zone 1 chunk cleanly.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 2 (d = 540 .. 1,140 m): DOWNTOWN LEGO METROPOLIS & ELEVATED TRAIN VIADUCT
  // ===========================================================================
  // Hero Elevated Brick Arch Train Viaduct + Red-Yellow-Blue Toy Train at s = 890 m!
  brickTrainViaduct(b, bricks, brickCrossings[0].s)
  const vFrame = b.course.frame(brickCrossings[0].s)
  reserve([vFrame.x - 32, 0, vFrame.z], 20)
  reserve([vFrame.x + 32, 0, vFrame.z], 20)
  reserve([vFrame.x - 56, 0, vFrame.z], 14)
  reserve([vFrame.x + 56, 0, vFrame.z], 14)
  reserve([vFrame.x - 80, 0, vFrame.z], 14)
  reserve([vFrame.x + 80, 0, vFrame.z], 14)

  // Hero Red-and-White LEGO Fire Station HQ (left) & Blue-and-White Police HQ (right)!
  const firePos = b.shore(-1, 595, 20, 6)
  reserve(firePos, 22)
  brickFireStation(b, bricks, firePos, 0.25)

  const policePos = b.shore(1, 618, 20, 6)
  reserve(policePos, 22)
  brickPoliceHQ(b, bricks, policePos, -0.25)

  // Hero Downtown City Hall Clock Tower & Central Fountain Plaza!
  const dtClockPos = b.shore(-1, 725, 16, 8)
  reserve(dtClockPos, 18)
  brickClockTower(b, bricks, dtClockPos, 0.18, 42)

  const dtParkPos = b.shore(1, 735, 16, 6)
  reserve(dtParkPos, 18)
  brickFountainPlaza(b, dtParkPos, -0.15)

  // Wall-to-wall 4-Row Downtown LEGO Metropolis Skyline on BOTH sides (d = 550 .. 1135 m)!
  const rooftops: Array<'helipad' | 'watertower' | 'spire' | 'billboard'> = ['spire', 'helipad', 'billboard', 'watertower']
  for (let d = 550, i = 0; d <= 1135; d += 30, i++) {
    for (const side of [-1, 1]) {
      // Row 1: Bustling street-level modular shops, cafes, cinemas & downtown mid-rises!
      const p1 = b.shore(side, d + (side > 0 ? 12 : 0), 14, 4)
      if (!overlaps(p1, 13)) {
        reserve(p1, 14)
        if (i % 3 === 0) {
          bricks.skyscraper(b, basis(p1, side * -0.12), 15, 13, b.rand(24, 34), 5, roofCycle[(i + (side > 0 ? 2 : 0)) % roofCycle.length], rooftops[(i + (side > 0 ? 1 : 0)) % 4])
        } else {
          bricks.modularHouse(b, basis(p1, side * -0.14), 15, 13, b.rand(15, 23), wallCycle[(i + (side > 0 ? 1 : 0)) % 4], roofCycle[i % roofCycle.length], lego.white, i % 2 === 0 ? 9 : 11, i % 2 === 0 ? 'flat' : 'gable')
        }
      }
      // Row 2: Tall Downtown LEGO Skyscrapers!
      const p2 = b.shore(side, d + (side < 0 ? 14 : 2), 16, 32)
      if (!overlaps(p2, 15)) {
        reserve(p2, 16)
        bricks.skyscraper(b, basis(p2, side * -0.08), 16, 14, b.rand(30, 48), i % 2 === 0 ? 5 : wallCycle[(i + 1) % 4], roofCycle[(i + 1 + (side > 0 ? 2 : 0)) % roofCycle.length], rooftops[(i + 2) % 4])
      }
      // Pocket green brick trees, park hedges & parked city cars between downtown avenues!
      const pt = b.shore(side, d + 10, 7, 20)
      if (!overlaps(pt, 5)) {
        brickTree(b, pt, b.rand(1.1, 1.45), i % 3 === 0 ? 'broad' : i % 3 === 1 ? 'pine' : 'autumn')
        brickCar(b, basis(add(pt, side * 4.5, 0, 5.0), 0), 0, 0, 0, carColors[(i + (side > 0 ? 3 : 0)) % carColors.length])
      }
      // Row 3: High-rise Skyline Towers (40-62 m) giving true Metropolis depth!
      if (i % 2 === 0) {
        const p3 = b.shore(side, d + 8, 19, 64)
        if (!overlaps(p3, 17)) {
          reserve(p3, 18)
          bricks.skyscraper(b, basis(p3, side * -0.06), 18, 16, b.rand(40, 62), 5, roofCycle[(i + 3) % roofCycle.length], rooftops[i % 4])
        }
      } else {
        const pt2 = b.shore(side, d + 8, 8, 52)
        if (!overlaps(pt2, 6)) {
          brickTree(b, pt2, 1.4, 'broad')
          brickTree(b, add(pt2, side * 7, 0, 5), 1.25, 'autumn')
          brickTree(b, add(pt2, -side * 5, 0, -6), 1.3, 'pine')
        }
      }
      // Row 4: Outer urban mid-rises transitioning into the highland ring!
      if (i % 2 === 1) {
        const p4 = b.shore(side, d + 10, 18, 96)
        if (!overlaps(p4, 17)) {
          reserve(p4, 18)
          bricks.skyscraper(b, basis(p4, 0), 18, 16, b.rand(32, 50), wallCycle[i % 4], roofCycle[(i + 4) % roofCycle.length], rooftops[(i + 3) % 4])
        }
      }
    }
  }

  // Flush Zone 2 chunk.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 3 (d = 1,140 .. 1,700 m): LEGOLAND THEME PARK!
  // Right Bank: Classic-Space Base (open at 1288 m) + Amusement Park & Ferris Wheel (open at 1752 m)!
  // Left Bank: Brick-Walled Pirate Lagoon Exhibit + Galleon + Skull-Rock (open at 1520 & 1636 m)!
  // ===========================================================================
  // RIGHT BANK (OPEN AT 1288 m, d = 1168): Elevated Classic-Space Rocket Launchpad & Gantry!
  const spacePos = b.shore(1, 1268, 36, 10)
  reserve(spacePos, 42)
  classicSpaceLaunchpad(b, spinMat, spacePos, -0.36)

  // RIGHT BANK: Classic-Space Crater Outposts, Domed Habitats & Elevated Space Monorail!
  for (const [d, yaw] of [[1188, -0.22], [1372, -0.30], [1442, -0.26]] as Array<[number, number]>) {
    const op = b.shore(1, d, 22, 8)
    if (!overlaps(op, 20)) {
      reserve(op, 22)
      const oat = basis(op, yaw)
      studdedPlate(b, oat, 0, 0, 0, 28, 3.0, 22, lego.lightGray, 5.2, true)
      brickBox(b, oat, -4.0, 3.0, 0, 11, 6.2, 9.5, lego.blue, 3.0)
      b.glow.box(oat(-4.0, 9.2, 0), 6.4, 2.8, 5.6, lego.glowYellow)
      // Parked Classic-Space Starfighter Cruiser!
      brickBox(b, oat, 7.2, 3.4, 0, 4.2, 1.6, 11.5, lego.blue)
      brickSlope(b, oat, 7.2, 3.4, -7.2, 4.2, 1.6, 3.0, '-z', lego.white)
      brickBox(b, oat, 7.2, 3.4, 1.5, 11.5, 0.8, 3.8, lego.lightGray, 2.6)
      b.glow.box(oat(7.2, 5.0, -1.2), 2.4, 1.4, 3.6, lego.glowYellow)
    }
  }
  // Elevated Classic-Space Monorail Piers & White/Blue Monorail Train running behind the Space Base!
  for (let md = 1175; md <= 1435; md += 42) {
    const mp = b.shore(1, md, 14, 62)
    if (!overlaps(mp, 12)) {
      reserve(mp, 12)
      const mat = basis(mp, 0)
      brickBox(b, mat, 0, 0, 0, 5.0, 14.0, 5.0, lego.darkGray)
      brickBox(b, mat, 0, 14.0, 0, 4.2, 2.2, 44.0, lego.lightGray)
      if (md === 1259 || md === 1343) {
        brickBox(b, mat, 0, 16.2, 0, 4.6, 3.4, 22.0, lego.white, 3.2)
        b.glow.box(mat(-2.4, 17.6, 0), 0.3, 1.5, 16.0, lego.glowYellow)
        brickBox(b, mat, 0, 16.2, -12.0, 4.6, 3.0, 4.0, lego.blue)
      }
    }
  }

  // Add extra Classic-Space lunar rovers, glowing alien crystal outcrops, blue starfighters
  // and yellow space fuel tankers across the gray studded Spaceport apron (visible in 1288 m)!
  for (const [d, extra, yaw] of [
    [1222, 42, -0.4], [1295, 52, -0.2], [1335, 22, -0.5], [1412, 46, -0.3],
  ] as Array<[number, number, number]>) {
    const sp = b.shore(1, d, 12, extra)
    if (!overlaps(sp, 10)) {
      reserve(sp, 11)
      const sat = basis(sp, yaw)
      // Classic-Space Lunar Rover & Fuel Tanker + glowing trans-yellow space crystals!
      brickBox(b, sat, 0, 0.8, 0, 4.4, 1.5, 8.2, lego.blue, 2.0)
      brickBox(b, sat, 0, 2.3, -1.6, 3.2, 1.8, 3.0, lego.white)
      b.glow.box(sat(0, 2.6, -3.2), 2.4, 1.2, 0.25, lego.glowYellow)
      brickBox(b, sat, 0, 2.3, 2.0, 3.0, 2.4, 3.6, lego.yellow, 1.8)
      for (const wx of [-2.4, 2.4]) {
        for (const wz of [-2.6, 0, 2.6]) {
          brickBox(b, sat, wx, 0, wz, 0.8, 1.6, 1.6, lego.black)
        }
      }
      // Classic-Space rock crater + glowing trans-cyan energy crystal!
      brickBox(b, sat, 5.2, 0, 2.2, 4.4, 2.2, 4.2, lego.darkGray, 2.0)
      b.glow.box(sat(5.2, 2.2, 2.2), 1.4, 3.2, 1.4, lego.glowCyan)
    }
  }

  // RIGHT BANK (OPEN AT 1752 m, d = 1578): Giant Spinning Colorful LEGO Ferris Wheel & Roller Coaster!
  const wheelPos = b.shore(1, 1665, 30, 10)
  reserve(wheelPos, 34)
  brickFerrisWheel(b, spinMat, wheelPos, -0.35)

  const coasterPos = b.shore(1, 1568, 24, 10)
  if (!overlaps(coasterPos, 22)) {
    reserve(coasterPos, 24)
    brickRollerCoaster(b, coasterPos, -0.25)
  }

  // Bustling LEGOLAND Amusement Park Carnival Stalls, Merry-Go-Round Carousel & Park Trees (visible in 1752 m)!
  const carouselPos = b.shore(1, 1625, 18, 42)
  if (!overlaps(carouselPos, 16)) {
    reserve(carouselPos, 18)
    const cat = basis(carouselPos, -0.2)
    studdedPlate(b, cat, 0, 0, 0, 22, 1.4, 22, lego.yellow, 4.4, true)
    brickBox(b, cat, 0, 1.4, 0, 3.6, 9.2, 3.6, lego.white)
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6
      const hx = Math.cos(a) * 7.2, hz = Math.sin(a) * 7.2
      brickBox(b, cat, hx, 1.4, hz, 0.5, 9.0, 0.5, lego.yellow)
      brickBox(b, cat, hx, 3.4, hz, 2.0, 2.2, 3.2, k % 2 === 0 ? lego.red : lego.blue)
    }
    brickBox(b, cat, 0, 10.6, 0, 20, 2.2, 20, lego.red, 3.8)
    brickBox(b, cat, 0, 12.8, 0, 14, 2.2, 14, lego.white, 3.2)
    brickBox(b, cat, 0, 15.0, 0, 8, 2.2, 8, lego.blue, 2.6)
    stud(b, cat(0, 17.2, 0), 1.4, 1.4, lego.yellow)
  }
  for (const [d, extra, colA, colB] of [
    [1618, 8, lego.red, lego.yellow],
    [1648, 46, lego.blue, lego.white],
    [1695, 42, lego.orange, lego.yellow],
    [1705, 12, lego.azur, lego.white],
  ] as Array<[number, number, number, number]>) {
    const bp = b.shore(1, d, 10, extra)
    if (!overlaps(bp, 9)) {
      reserve(bp, 10)
      const bat = basis(bp, -0.25)
      brickBox(b, bat, 0, 0, 0, 8.2, 4.4, 6.4, colB)
      brickBox(b, bat, 0, 4.4, 0, 9.4, 1.8, 7.4, colA, 2.4)
      b.glow.box(bat(0, 2.0, 3.3), 4.6, 2.0, 0.25, lego.glowYellow)
      brickTree(b, bat(7.2, 0, 2.0), 1.25, 'broad')
      brickTree(b, bat(-7.0, 0, -2.2), 1.15, 'pine')
    }
  }

  // LEFT BANK (OPEN AT 1520 m, d = 1372): Hero Brick Pirate Galleon inside the Brick-Walled Pirate Lagoon!
  const galleonD = 1448
  const galleonPos: P = [centerXAtD(b.course, galleonD) - 58, 0, -galleonD]
  reserve(galleonPos, 28)
  pirateGalleon(b, galleonPos, 0.34, 1.25)

  // LEFT BANK (OPEN AT 1636 m, d = 1468): Blocky LEGO Skull-Rock Treasure Cave on Solid Tan Shore!
  const skullPos = b.shore(-1, 1545, 22, 6)
  if (!inWaterBasin(skullPos[0], 1545)) {
    reserve(skullPos, 24)
    skullRockCave(b, skullPos, 0.42)
  } else {
    const skullAlt: P = [centerXAtD(b.course, 1618) - 46, 0, -1618]
    reserve(skullAlt, 24)
    skullRockCave(b, skullAlt, 0.40)
  }

  // LEFT BANK: Colonial White-and-Red Pirate Fort Bastions & Pirate Harbor Market Stalls!
  for (const [d, yaw] of [[1215, 0.22], [1302, 0.28], [1632, 0.32]] as Array<[number, number]>) {
    const fp = b.shore(-1, d, 20, 6)
    if (!overlaps(fp, 18) && !inWaterBasin(fp[0], d)) {
      reserve(fp, 20)
      const fat = basis(fp, yaw)
      studdedPlate(b, fat, 0, 0, 0, 26, 2.5, 22, lego.darkTan, 5.0, true)
      bricks.boxTile(fat, 0, 2.5, 0, 14, 14, 12, 3, 3)
      brickBox(b, fat, 0, 16.5, 0, 15.2, 1.6, 13.2, lego.red, 3.2)
      brickBox(b, fat, -4.5, 18.1, 0, 5.4, 9.5, 5.4, lego.yellow, 2.4)
      brickBox(b, fat, -4.5, 27.6, 0, 6.0, 1.2, 6.0, lego.red)
      brickPalm(b, add(fp, 11, 2.5, 5), 1.4, 0.4)
      brickPalm(b, add(fp, -11, 2.5, -4), 1.25, -0.5)
    }
  }

  // Dense LEGOLAND Theme Park Fill (Rows 2-3 on both sides: carnival pavilions, pirate taverns,
  // space domes, giant loose 2x4 primary-color LEGO bricks, giant brick arches & palm groves!).
  const looseColors = [lego.red, lego.yellow, lego.blue, lego.green, lego.orange]
  for (let d = 1165, i = 0; d <= 1685; d += 38, i++) {
    // Left flank behind the Pirate Lagoon (extra 78..120): Pirate taverns, brick hills, palms & giant bricks!
    const lpBack: P = [centerXAtD(b.course, d) - 108, 0, -d]
    if (!overlaps(lpBack, 18)) {
      reserve(lpBack, 18)
      if (i % 3 === 0) {
        giantBrickArch(b, lpBack, 0.25, 1.05)
      } else if (i % 3 === 1) {
        const hy = brickTerraceHill(b, bricks, lpBack, 34, 26, 10, 0.2, lego.green, lego.darkGreen)
        bricks.modularHouse(b, basis(add(lpBack, 0, hy, 0), 0.2), 15, 13, 16, 7, lego.red, lego.white, 9, 'gable')
      } else {
        giantLooseBrick(b, lpBack, 0.4, 5.6, looseColors[i % looseColors.length])
        giantLooseBrick(b, add(lpBack, -2, 6.7, -2), -0.3, 4.4, looseColors[(i + 2) % looseColors.length])
      }
    }
    // Palm trees & colorful market booths along the solid tan lagoon boardwalk!
    const walkP: P = [centerXAtD(b.course, d) - 19, 0, -d]
    if (d > 1325 && d < 1595 && !overlaps(walkP, 6)) {
      brickPalm(b, walkP, b.rand(1.1, 1.45), b.rand(-0.6, 0.6))
    }

    // Right flank behind Classic-Space & Amusement Park: colorful pavilions, domes & giant arches!
    const rpBack = b.shore(1, d + 14, 22, 66)
    if (!overlaps(rpBack, 20)) {
      reserve(rpBack, 21)
      if (d < 1470) {
        // Space base habitat modules & giant bricks.
        const sat = basis(rpBack, -0.2)
        brickBox(b, sat, 0, 0, 0, 18, 12, 16, lego.lightGray, 3.6)
        b.glow.box(sat(0, 12, 0), 10, 4.5, 9, lego.glowYellow)
        brickBox(b, sat, 12, 0, 0, 6, 22, 6, lego.blue, 2.4)
      } else {
        if (i % 2 === 0) {
          giantBrickArch(b, rpBack, -0.22, 1.08)
        } else {
          bricks.modularHouse(b, basis(rpBack, -0.2), 16, 14, 18, 11, lego.red, lego.yellow, 9, 'stepped')
          brickTree(b, add(rpBack, 12, 0, 5), 1.35, 'broad')
        }
      }
    }
  }

  // Flush Zone 3 chunk.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 4 (d = 1,700 .. 2,113+ m): GRAND MEDIEVAL LEGO KINGDOM & CASTLE FINALE!
  // 100% solid bright-green studded hills packed 4 rows deep with medieval
  // village cottages, watchtowers, jousting tents, crenellated walls & dense pine forests!
  // ===========================================================================
  // LEFT BANK (OPEN AT 1984 m, d = 1789): Grand Royal Jousting Bastion & Twin-Spire Gatehouse!
  const joustPos = b.shore(-1, 1865, 28, 8)
  if (!overlaps(joustPos, 26)) {
    reserve(joustPos, 30)
    const jy = brickTerraceHill(b, bricks, joustPos, 46, 36, 6.5, 0.24, lego.green, lego.darkGreen)
    const jat = basis(add(joustPos, 0, jy, 0), 0.24)
    bricks.boxTile(jat, 0, 0, -4, 28, 16, 8, 13, 13)
    castleWatchtower(b, bricks, jat(-14, 0, -4), 0.24, 28, true)
    castleWatchtower(b, bricks, jat(14, 0, -4), 0.24, 28, false)
    brickBox(b, jat, 0, 0, 8, 9.5, 5.4, 7.5, lego.red)
    brickBox(b, jat, 0, 5.4, 8, 7.6, 2.4, 6.0, lego.yellow)
    brickBox(b, jat, 0, 7.8, 8, 4.0, 2.2, 3.6, lego.blue)
    stud(b, jat(0, 10.0, 8), 0.9, 0.8, lego.yellow)
  }

  // Dense Medieval Kingdom Approach: Watchtowers, Village Cottages, Jousting Tents & Pine Forests!
  // Extends all the way up to the Castle Moat (d = 2160) so 2216 m, 2255 m & 2312 m are lush and packed!
  for (let d = 1715, i = 0; d <= 2165; d += 32, i++) {
    for (const side of [-1, 1]) {
      // Row 1: Medieval watchtowers, cottages, striped jousting pavilions, brick catapults & torches!
      const p1 = b.shore(side, d + (side > 0 ? 12 : 0), 14, 5)
      if (!overlaps(p1, 13) && !inWaterBasin(p1[0], d + (side > 0 ? 12 : 0))) {
        reserve(p1, 14)
        if (i % 3 === 0) {
          const hy = brickTerraceHill(b, bricks, p1, 24, 22, 5.0, side * 0.16, lego.green, lego.darkGreen)
          castleWatchtower(b, bricks, add(p1, 0, hy, 0), side * 0.18, 22 + (i % 3) * 4, (i + (side > 0 ? 1 : 0)) % 2 === 0)
        } else if (i % 3 === 1) {
          bricks.modularHouse(b, basis(p1, side * 0.2), 14, 12, 13, i % 2 === 0 ? 13 : 12, i % 2 === 0 ? lego.red : lego.blue, lego.yellow, undefined, 'gable')
          brickTree(b, add(p1, -side * 9, 0, 4), 1.35, 'pine')
          brickTree(b, add(p1, side * 8, 0, -5), 1.25, 'broad')
        } else {
          // Striped royal jousting tent, glowing castle torch & dense pine trio!
          const tat = basis(p1, side * 0.22)
          brickBox(b, tat, 0, 0, 0, 7.4, 4.6, 7.4, side < 0 ? lego.red : lego.blue)
          brickBox(b, tat, 0, 4.6, 0, 5.6, 2.4, 5.6, lego.yellow)
          brickBox(b, tat, 0, 7.0, 0, 2.8, 1.8, 2.8, side < 0 ? lego.red : lego.blue)
          stud(b, tat(0, 8.8, 0), 0.75, 0.75, lego.yellow)
          brickBox(b, tat, -5.2, 0, 4.0, 1.2, 4.2, 1.2, lego.darkGray)
          b.glow.box(tat(-5.2, 4.2, 4.0), 1.4, 1.6, 1.4, lego.glowOrange)
          brickTree(b, add(p1, side * 8, 0, -5), 1.45, 'pine')
          brickTree(b, add(p1, side * 5, 0, 7), 1.25, 'pine')
          brickTree(b, add(p1, -side * 8, 0, -6), 1.35, 'pine')
        }
      }
      // Row 2: Stepped emerald studded hills crowned with medieval castles, cottages & dense brick pine forests!
      const p2 = b.shore(side, d + 8, 20, 34)
      if (!overlaps(p2, 19) && !inWaterBasin(p2[0], d + 8)) {
        reserve(p2, 20)
        const hy = brickTerraceHill(b, bricks, p2, 36, 28, b.rand(8, 16), side * 0.2, lego.green, lego.darkGreen)
        if (i % 2 === 0) {
          castleWatchtower(b, bricks, add(p2, 0, hy, 0), side * 0.15, 24, i % 4 === 0)
        } else {
          bricks.modularHouse(b, basis(add(p2, 0, hy, 0), side * 0.2), 14, 12, 14, 12, lego.red, lego.yellow, undefined, 'gable')
        }
        for (let t = 0; t < 4; t++) {
          brickTree(b, radial(add(p2, 0, hy, 0), 11, 0, t * 1.55 + i), b.rand(1.2, 1.65), t % 2 === 0 ? 'pine' : 'broad')
        }
      }
      // Row 3: Lush green brick forest hills rising toward the outer mountain range!
      const p3 = b.shore(side, d + 16, 24, 76)
      if (!overlaps(p3, 22)) {
        reserve(p3, 23)
        const hy = brickTerraceHill(b, bricks, p3, 44, 34, b.rand(16, 28), side * 0.25, lego.lime, lego.green)
        if (i % 2 === 1) {
          bricks.modularHouse(b, basis(add(p3, 0, hy, 0), side * 0.2), 15, 13, 16, 13, lego.blue, lego.yellow, undefined, 'stepped')
        }
        for (let t = 0; t < 4; t++) {
          brickTree(b, radial(add(p3, 0, hy, 0), 13, 0, t * 1.6 + i), b.rand(1.3, 1.8), t % 2 === 0 ? 'pine' : 'broad')
        }
      }
    }
  }

  // Colossal Classic Yellow & Gray LEGO Fortress Castle + Green/Red Brick Dragon Finale!
  grandBrickCastleFinale(b, bricks)

  // Flush Zone 4 chunk.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // CONTINUOUS OUTER BAND 4 & 5: TERRACED LEGO HIGHLANDS & STEPPED BRICK MOUNTAINS
  // Surrounds the entire exhibition world (d = -80 to end + 260) 360 degrees!
  // ===========================================================================
  for (let row = 0, d = -80; d <= b.end + 250; d += 66, row++) {
    const nearFinish = d >= b.end + 35
    for (const side of [-1, 1]) {
      // Band 4 (Mid-Outer Highlands, extra 115 - 155 m): Stepped green brick hills, pine groves & giant 2x4 bricks!
      if (!nearFinish) {
        const mW = b.rand(42, 60)
        const mD = b.rand(32, 46)
        const mH = b.rand(14, 28)
        const mp = b.shore(side, d + b.rand(-16, 16), mW * 0.52, b.rand(112, 152))
        if (!overlaps(mp, mW * 0.45)) {
          reserve(mp, mW * 0.42)
          const my = brickTerraceHill(b, bricks, mp, mW, mD, mH, b.rand(-0.3, 0.3), row % 2 === 0 ? lego.green : lego.lime, lego.darkGreen)
          if (row % 3 === 0) {
            for (let t = 0; t < 3; t++) {
              brickTree(b, radial(add(mp, 0, my, 0), b.rand(7, 14), 0, t * 2.1 + row), b.rand(1.3, 1.75), t % 2 === 0 ? 'pine' : 'broad')
            }
          } else if (row % 3 === 1) {
            giantLooseBrick(b, add(mp, 0, my, 0), b.rand(-0.5, 0.5), b.rand(4.5, 6.2), looseColors[(row + (side > 0 ? 2 : 0)) % looseColors.length])
          } else {
            bricks.modularHouse(b, basis(add(mp, 0, my, 0), b.rand(-0.25, 0.25)), 15, 13, b.rand(15, 23), 6 + (row % 3), roofCycle[row % roofCycle.length], lego.white, undefined, row % 2 === 0 ? 'gable' : 'stepped')
          }
        }
      }

      // Band 5 (Far Horizon, extra 175 - 275 m): Tall stepped interlocking LEGO brick mountain ranges!
      const fW = b.rand(64, 94)
      const fD = b.rand(54, 78)
      const fH = b.rand(68, 134)
      const fp = b.shore(side, d + b.rand(-24, 24), fW * 0.58, b.rand(175, 275))
      if (!overlaps(fp, fW * 0.48)) {
        const mStyle = d > 1140 && d < 1700 ? (side > 0 ? 1 : 2) : (row + (side > 0 ? 1 : 0)) % 3
        brickMountain(b, fp, fW, fD, fH, b.rand(-0.35, 0.35), mStyle)
      }
    }

    if (row === 16) {
      b.section()
      bricks.flush(b)
    }
  }

  bricks.flush(b)
}

export const brickBayWorld: MapWorld = {
  palette: brickBayPalette,
  fogDensity: 0.0018,
  shadowOffset: [-185, 250, -120],
  sky: { peak: 0.16 },
  water: {
    reflections: false,
    custom: buildLegoWorldFloor,
  },
  track: {
    gateColor: lego.blue,
    customDeck: buildLegoTrackDeck,
  },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    landscape: {
      position: [19, 15, 24],
      pitch: -0.18,
      yaw: 0.22,
      narrowX: -10,
      narrowYaw: 0.30,
      mirrorByBank: false,
      absoluteY: false,
    },
    portrait: {
      position: [17, 18, 38],
      yaw: 0.20,
    },
  },
  graphics: {
    exposure: 1.02,
    bloomStrength: 0.12,
    bloomThreshold: 0.86,
    wrapDiffuse: 0.46,
    aoStrength: 0.22,
    sunScatter: 0.22,
    vignette: 0.08,
    warmShadow: 0.20,
  },
  surfaceFinish: applyAbsPlasticFinish,
  buildScenery: buildBrickBayScenery,
}
