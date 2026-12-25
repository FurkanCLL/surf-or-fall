import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FogExp2, Group,
  MathUtils, Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial, Vector3,
  type Texture,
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
  // Subtle molded ABS plastic subsurface warmth on sunlit midtones.
  float sss = saturate( rawNL * 0.5 + 0.5 ) * ( 1.0 - saturate( rawNL ) ) * 0.10;
  reflectedLight.directDiffuse += ( irradiance + bounce + directLight.color * sss ) * BRDF_Lambert( material.diffuseColor );

  // Glossy ABS plastic clearcoat specular highlight + crisp grazing Fresnel sheen.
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
    shader.uniforms.uSunScatter = { value: 0.24 }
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

    // Near-view crisp LEGO brick-unit micro-seams and molded top-bevel polish.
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

    // Glossy pearl-white / soft light-gray LEGO smooth 2x2 tile surface.
    vec3 baseTile = mix(vec3(0.76, 0.82, 0.88), vec3(0.97, 0.97, 0.95), 0.35 + 0.65 * brightness);
    float tileS = tiles(s, 4.0);
    float tileU = tiles(u, 0.25) * 11.0;
    vec3 ink = vec3(0.06, 0.09, 0.13);

    // Subtle 2x2 smooth tile alternating pearl sheen and crisp tile seam lines.
    float checker = mod(floor(s / 4.0) + floor((u + 1.0) * 4.0), 2.0);
    vec3 paint = baseTile * (0.985 + 0.022 * checker);
    float seam = max(band(tileS, 0.024), band(tileU, 0.020));
    paint = mix(paint, vec3(0.56, 0.62, 0.70), 0.42 * seam);

    // Center royal-blue LEGO racing stripe + crisp white inner highlight lines.
    paint = mix(paint, vec3(0.00, 0.42, 0.72) * (0.85 + 0.20 * brightness), band(u, 0.026) * 0.42);

    // Colorful alternating primary-color studded LEGO brick curbs on both edges!
    float curbMask = 1.0 - smoothstep(0.152, 0.156, edge);
    float curbBlock = mod(floor(s / 4.5) + step(0.0, u) * 2.0, 4.0);
    vec3 curbCol = curbBlock < 0.5 ? vec3(0.85, 0.14, 0.14)
      : curbBlock < 1.5 ? vec3(1.00, 0.82, 0.00)
      : curbBlock < 2.5 ? vec3(0.00, 0.42, 0.72)
      : vec3(0.96, 0.96, 0.94);
    curbCol *= (0.80 + 0.24 * brightness);

    // Molded circular LEGO stud relief along the colored brick curbs (fades cleanly with depth).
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
    // Crisp dark brick-joint line between curb blocks and smooth white deck.
    paint = mix(paint, ink, 0.72 * band(edge - 0.156, 0.007));
    paint = mix(paint, ink, 0.55 * band(tiles(s, 4.5), 0.032) * curbMask);

    // Iconic Yellow-and-Black LEGO Hazard Chevron Launch Lips before every gap!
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

    // Glossy LEGO Cyan Boost Arrow Tiles matching exact gameplay pad footprints!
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

    // Crisp Chequered 1x1 LEGO Tile Finish Line across course.length.
    if (abs(s - finish) < 6.0) {
      float flag = mod(floor(u * 12.0) + floor(s - finish), 2.0);
      paint = mix(paint, mix(ink, vec3(1.0), flag), band(s - finish, 2.2));
    }

    // Baked viaduct shade from course.crossings.
    paint *= mix(vec3(1.0), vec3(0.42, 0.54, 0.68), lip.w);
    // Glossy molded ABS plastic clearcoat sheen across tiles.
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

      // Layered multicolored LEGO brick hull and dark-gray structural technic keel.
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
// 3. CUSTOM TOY BRICK OCEAN (water.custom, renderOrder = 10, reflections: false)
// Translucent-blue LEGO brick-plate ocean with shimmering animated 1x1 round
// plastic studs, bright turquoise shoal bands, and sunlit ABS specular glints.
// -----------------------------------------------------------------------------
function buildToyBrickSea({ course, style, sun }: WaterBuildContext) {
  const group = new Group()
  group.name = 'LEGO toy brick sea'

  const material = new ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      sun: { value: sun },
      deep: { value: new Color(style.deep) },
      shoal: { value: new Color(style.shoal) },
      glow: { value: new Color(style.light) },
      haze: { value: new Color(style.haze) },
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
      uniform float t;
      uniform vec3 sun, deep, shoal, glow, haze;
      varying vec3 worldPos;

      float hash21(vec2 p) {
        vec3 h = fract(vec3(p.xyx) * 0.1031);
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }

      void main() {
        vec3 ray = worldPos - cameraPosition;
        float dist = length(ray);
        if (dist > 680.0) {
          gl_FragColor = vec4(haze, 1.0);
          #include <colorspace_fragment>
          return;
        }
        vec3 viewDir = ray / dist;
        float fresnel = pow(1.0 - max(0.0, -viewDir.y), 3.4);

        // Playful layered wave bands across the LEGO blue baseplate sea.
        float waveA = sin(worldPos.x * 0.042 + worldPos.z * 0.036 + t * 1.65);
        float waveB = cos(worldPos.x * 0.025 - worldPos.z * 0.055 - t * 1.15);
        float swell = 0.5 + 0.5 * (waveA * 0.62 + waveB * 0.38);

        // Brighter trans-light-blue shoal pockets weaving through the bay.
        float shoalMix = smoothstep(0.32, 0.88, 0.5 + 0.5 * sin(worldPos.x * 0.011 + cos(worldPos.z * 0.009) * 1.8));
        vec3 water = mix(deep, shoal, shoalMix * 0.52 + swell * 0.24);

        // World-space 1.6 m translucent LEGO 1x1 stud-plate grid (smoothly filtered by distance).
        float gridFade = 1.0 - smoothstep(130.0, 420.0, dist);
        vec3 studNormal = vec3(0.0, 1.0, 0.0);
        if (gridFade > 0.005) {
          vec2 p = worldPos.xz * 0.58;
          vec2 cell = floor(p);
          vec2 f = fract(p) - 0.5;
          float r = length(f);

          // Each tile catches a playful per-stud plastic wave pulse.
          float hCell = hash21(cell);
          float pulse = sin(cell.x * 0.45 + cell.y * 0.38 + t * 2.2 + hCell * 6.2831);
          float studTop = 1.0 - smoothstep(0.28, 0.34, r);
          float studRim = smoothstep(0.24, 0.31, r) * (1.0 - smoothstep(0.32, 0.39, r));
          float plateSeam = 1.0 - smoothstep(0.45, 0.495, max(abs(f.x), abs(f.y)));

          // Subtle glossy bevel normal tilt on the circular stud rim.
          vec2 rimDir = r > 0.001 ? f / r : vec2(0.0);
          studNormal = normalize(vec3(
            rimDir.x * studRim * 0.55 + pulse * 0.06,
            1.0,
            rimDir.y * studRim * 0.55 + waveB * 0.06
          ));

          // Brighter trans-blue crown on raised studs + crisp dark tile seams.
          water *= mix(0.86, 1.0, plateSeam * gridFade + (1.0 - gridFade));
          water += vec3(0.06, 0.16, 0.20) * studTop * (0.55 + 0.45 * pulse) * gridFade;
          water *= 1.0 - studRim * 0.16 * gridFade;

          // Occasional crisp white 1x1 stud wave-crest sparkles.
          float foamStud = smoothstep(0.80, 0.96, swell + (hCell - 0.5) * 0.28) * studTop * gridFade;
          water = mix(water, vec3(0.96, 0.99, 1.0), foamStud * 0.65);
        } else {
          studNormal = normalize(vec3(waveA * 0.08, 1.0, waveB * 0.08));
        }

        // Crisp glossy ABS plastic sun glints across the toy sea.
        vec3 refl = reflect(viewDir, studNormal);
        float sunSpec = pow(max(0.0, dot(refl, sun)), 64.0) * 0.85
          + pow(max(0.0, dot(refl, sun)), 14.0) * 0.16;
        water = mix(water, mix(shoal, haze, 0.42), fresnel * 0.46);
        water += glow * sunSpec;

        float fog = 1.0 - exp(-pow(dist * 0.0020, 2.0));
        float farFade = smoothstep(420.0, 660.0, dist);
        water = mix(water, haze, max(fog, farFade));
        gl_FragColor = vec4(water, 1.0);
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
    },
  }
}

// -----------------------------------------------------------------------------
// 4. LEGO SET ARCHITECTURE & LANDMARK HELPERS
// Zero smooth organic cones: every island, tree, boat, building, train,
// pirate galleon, space rocket, castle, and dragon is unmistakably brick-built!
// -----------------------------------------------------------------------------

// Stepped studded LEGO baseplate island (tan beach plate + emerald grass plates + stud grid).
function brickIsland(
  b: Landscape,
  bricks: BrickBuilder,
  p: P,
  w: number,
  d: number,
  h: number,
  yaw: number,
  topCol: number = lego.green,
  beachCol: number = lego.tan,
) {
  const at = basis(p, yaw)
  // Wide sand/tan lower baseplate stepping out of the toy sea.
  studdedPlate(b, at, 0, -1.6, 0, w * 1.16, 3.0, d * 1.16, beachCol, 6.2, true)
  // Main green stepped LEGO terrain tier.
  const midH = Math.max(2.6, h * 0.55)
  brickBox(b, at, 0, 1.4, 0, w, midH, d, topCol)
  // Upper crown plate with printed stud-grid baseplate texture (tile 14) on top + real 3D rim studs!
  const topW = w * 0.78
  const topD = d * 0.78
  const topH = Math.max(2.0, h - midH)
  const yTop = 1.4 + midH
  if (topCol === lego.green || topCol === lego.lime) {
    brickBox(b, at, 0, yTop, 0, topW, topH, topD, topCol)
    bricks.quadTile(
      14,
      at(-topW * 0.49, yTop + topH + 0.04, topD * 0.49),
      at(topW * 0.49, yTop + topH + 0.04, topD * 0.49),
      at(topW * 0.49, yTop + topH + 0.04, -topD * 0.49),
      at(-topW * 0.49, yTop + topH + 0.04, -topD * 0.49),
      1.02,
      1.06,
      topCol === lego.lime ? 0xd8ff96 : 0xffffff,
    )
    // Perimeter 3D studs around the crown ledge for unmistakable LEGO silhouette.
    const cols = Math.max(3, Math.min(8, Math.round(topW / 5.5)))
    const rows = Math.max(3, Math.min(8, Math.round(topD / 5.5)))
    const px = topW / cols, pz = topD / rows
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r > 0 && r < rows - 1 && c > 0 && c < cols - 1) continue
        stud(b, at(-topW * 0.5 + (c + 0.5) * px, yTop + topH, -topD * 0.5 + (r + 0.5) * pz), 1.1, 0.72, topCol)
      }
    }
  } else {
    studdedPlate(b, at, 0, yTop, 0, topW, topH, topD, topCol, 5.8, true)
  }
  return 1.4 + midH + topH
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

  // Main stepped brick peak with exposed 3D corner studs on every terrace ledge.
  let y = -2.0
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const shrink = 1 - t * 0.72
    const tw = w * shrink
    const td = d * shrink
    const th = (h + 2.0) / tiers
    const ox = (i % 2 === 0 ? 1 : -1) * w * 0.05 * t
    const oz = (i % 2 === 1 ? 1 : -1) * d * 0.05 * t
    const col = cols[i]
    brickBox(b, at, ox, y, oz, tw, th, td, col)
    // Add crisp 3D corner LEGO studs on every exposed stepped terrace rim!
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
      // Tiny bright LEGO summit flag crowning the mountain peak!
      const flagCol = style % 3 === 0 ? lego.red : style % 3 === 1 ? lego.blue : lego.yellow
      brickBox(b, at, ox, y + th, oz, 1.2, 8.5, 1.2, lego.white)
      brickBox(b, at, ox + 3.6, y + th + 4.8, oz, 6.4, 3.0, 0.8, flagCol)
    }
    y += th
  }

  // Asymmetric interlocking side-shoulder brick peak for authentic LEGO diorama silhouette.
  const sideDir = style % 2 === 0 ? 1 : -1
  const subX = sideDir * w * 0.34
  const subZ = -sideDir * d * 0.14
  const subH = h * 0.56
  let sy = -2.0
  for (let i = 0; i < 3; i++) {
    const sw = w * (0.48 - i * 0.12)
    const sd = d * (0.44 - i * 0.10)
    const sh = (subH + 2.0) / 3
    const col = i === 0 ? c0 : i === 1 ? c1 : cTop
    brickBox(b, at, subX, sy, subZ, sw, sh, sd, col)
    sy += sh
  }
  // Miniature red-and-white LEGO mountain chalet perched cleanly on the stepped shoulder!
  if (h >= 72) {
    brickBox(b, at, subX, sy, subZ, 9.0, 5.2, 7.6, lego.white)
    brickBox(b, at, subX, sy + 5.2, subZ, 10.4, 2.2, 8.8, style % 2 === 0 ? lego.red : lego.blue, 3.2)
    b.glow.box(at(subX, sy + 1.8, subZ + 3.9), 2.4, 2.2, 0.35, lego.glowYellow)
  } else {
    studGrid(b, at, subX, sy, subZ, 2, 2, w * 0.10, 1.4, 1.1, cTop)
  }
}

// Giant playful loose 2x4 LEGO brick sculpture (iconic toy-box horizon accent!).
function giantLooseBrick(b: Landscape, p: P, yaw: number, unit: number, color: number) {
  const at = basis(p, yaw)
  const w = unit * 4
  const d = unit * 2
  const h = unit * 1.2
  brickBox(b, at, 0, -0.8, 0, w, h + 0.8, d, color)
  studGrid(b, at, 0, h, 0, 4, 2, unit, unit * 0.30, unit * 0.24, color)
}

// Zone 1 Hero: Red-and-White Brick-Built Lighthouse with Rotating Yellow Beacon!
function brickLighthouse(
  b: Landscape,
  spinMat: MeshLambertMaterial,
  p: P,
  baseY: number,
) {
  const at = basis([p[0], baseY, p[2]], 0.2)
  // Gray octagonal-stepped brick plinth.
  studdedPlate(b, at, 0, 0, 0, 14, 3.0, 14, lego.lightGray, 3.5, true)
  // Alternating crisp red and white LEGO brick tower courses.
  const bands: Array<[w: number, h: number, col: number]> = [
    [10.2, 5.2, lego.white],
    [9.4, 5.2, lego.red],
    [8.6, 5.2, lego.white],
    [7.8, 5.2, lego.red],
    [7.0, 5.2, lego.white],
    [6.2, 4.8, lego.red],
  ]
  let y = 3.0
  for (const [bw, bh, col] of bands) {
    brickBox(b, at, 0, y, 0, bw, bh, bw, col)
    y += bh
  }
  // Black molded brick doorway & little yellow lightkeeper windows.
  brickBox(b, at, 0, 3.0, 5.2, 2.8, 4.4, 0.8, lego.black)
  b.glow.box(at(0, 13.8, 4.4), 1.6, 2.2, 0.4, lego.glowYellow)
  b.glow.box(at(0, 24.2, 3.6), 1.5, 2.0, 0.4, lego.glowYellow)

  // Cantilevered red-and-black LEGO gallery deck with corner stud bollards.
  brickBox(b, at, 0, y, 0, 9.6, 1.4, 9.6, lego.black)
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.2, 4.2]) {
      brickBox(b, at, sx, y + 1.4, sz, 0.9, 2.0, 0.9, lego.white, 0.9)
    }
  }
  const lanternY = y + 1.4
  // Glowing yellow LEGO lantern core + black corner mullions.
  b.glow.box(at(0, lanternY, 0), 4.6, 5.4, 4.6, lego.glowYellow)
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      brickBox(b, at, sx, lanternY, sz, 0.65, 5.6, 0.65, lego.black)
    }
  }
  // Stepped red brick dome cap + yellow top spire stud!
  brickBox(b, at, 0, lanternY + 5.6, 0, 6.8, 1.8, 6.8, lego.red)
  brickBox(b, at, 0, lanternY + 7.4, 0, 4.4, 1.6, 4.4, lego.red)
  brickBox(b, at, 0, lanternY + 9.0, 0, 2.2, 1.4, 2.2, lego.yellow)
  stud(b, at(0, lanternY + 10.4, 0), 0.72, 0.65, lego.yellow)

  // Rotating twin yellow brick light-beacon arms centered at the lantern hub!
  const hub = at(0, lanternY + 2.7, 0)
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

// Zone 1 Hero: Yellow Brick Harbor Crane lifting a Royal-Blue LEGO Cargo Container.
function harborCrane(b: Landscape, p: P, yaw: number) {
  const at = basis(p, yaw)
  // Gray studded harbor dock pier.
  studdedPlate(b, at, 0, -1.6, 0, 24, 3.6, 16, lego.lightGray, 4.0, true)
  // Stacked red/orange brick cargo containers on the pier.
  brickBox(b, at, -6.5, 2.0, 3.2, 6.2, 3.6, 3.4, lego.red, 1.7)
  brickBox(b, at, -6.5, 5.6, 3.2, 6.2, 3.6, 3.4, lego.orange, 1.7)
  // Yellow LEGO gantry crane legs straddling the dock.
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-3.6, 3.6]) {
      brickBox(b, at, sx, 2.0, sz, 1.6, 13.5, 1.6, lego.yellow)
    }
  }
  // Yellow operator cab with sky-blue glass window.
  brickBox(b, at, 0, 15.0, 0, 10.6, 2.0, 9.2, lego.yellow, 2.4)
  brickBox(b, at, 1.5, 17.0, 0, 4.8, 4.4, 4.6, lego.yellow)
  b.glow.box(at(1.5, 18.2, 2.4), 3.4, 2.2, 0.3, lego.glowCyan)
  brickBox(b, at, 1.5, 21.4, 0, 5.2, 1.0, 5.0, lego.black, 1.8)
  // Long horizontal yellow-and-black LEGO crane boom reaching over the harbor.
  brickBox(b, at, 4.5, 20.0, 0, 22, 2.2, 2.2, lego.yellow, 2.4)
  brickBox(b, at, -5.8, 20.0, 0, 4.2, 3.0, 3.4, lego.darkGray)
  // Hanging cable + blue brick shipping container suspended cleanly over the dock edge.
  b.pole(at(12.2, 20.0, 0), at(12.2, 11.2, 0), 0.16, lego.black)
  brickBox(b, at, 12.2, 7.2, 0, 5.8, 3.8, 3.2, lego.blue, 1.6)
}

// Colorful LEGO brick-built sailboat with stepped hull and striped brick sail.
function brickSailboat(b: Landscape, p: P, yaw: number, scale: number, hullCol: number, stripeCol: number) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  // Stepped brick boat hull + pointed bow slope.
  brickBox(b, at, 0, -0.4, 0, 3.4, 1.6, 7.6, hullCol)
  brickSlope(b, at, 0, -0.4, -5.0, 3.4, 1.6, 2.4, '-z', hullCol)
  brickBox(b, at, 0, 1.2, 1.2, 2.8, 1.1, 3.2, lego.white, 1.4)
  // Tall brick mast + striped blocky LEGO mainsail + jib.
  brickBox(b, at, 0, 1.2, -0.5, 0.55, 9.6, 0.55, lego.brown)
  brickBox(b, at, 0, 3.0, 1.4, 0.45, 2.0, 3.6, lego.white)
  brickBox(b, at, 0, 5.0, 1.0, 0.45, 2.0, 2.8, stripeCol)
  brickBox(b, at, 0, 7.0, 0.6, 0.45, 2.0, 2.0, lego.white)
  brickBox(b, at, 0, 9.0, 0.2, 0.45, 1.4, 1.2, stripeCol)
  stud(b, at(0, 10.8, -0.5), 0.42 * scale, 0.35 * scale, lego.yellow)
}

// Chunky red-and-yellow LEGO tugboat with white brick smokestack puff!
function brickTugboat(b: Landscape, p: P, yaw: number, scale = 1.2) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, 0, -0.5, 0, 5.0, 2.0, 9.4, lego.red)
  brickSlope(b, at, 0, -0.5, -5.8, 5.0, 2.0, 2.2, '-z', lego.red)
  brickBox(b, at, 0, 1.5, 0, 5.4, 0.65, 9.8, lego.yellow, 2.2)
  brickBox(b, at, 0, 2.15, 0.8, 3.6, 3.4, 4.2, lego.white)
  b.glow.box(at(0, 3.4, -1.4), 2.6, 1.4, 0.3, lego.glowCyan)
  brickBox(b, at, 0, 5.55, 0.8, 4.0, 0.8, 4.6, lego.blue, 1.8)
  // Chunky yellow-and-black funnel + blocky white brick steam cloud!
  brickBox(b, at, 0, 6.35, 1.5, 1.5, 3.2, 1.5, lego.yellow)
  brickBox(b, at, 0, 9.55, 1.5, 1.6, 0.8, 1.6, lego.black)
  brickBox(b, at, 0, 10.9, 2.4, 1.6, 1.2, 1.6, lego.white, 0.8)
  brickBox(b, at, 0, 12.2, 3.6, 2.2, 1.2, 2.2, lego.white, 1.1)
}

// Joyful red-and-yellow LEGO brick biplane soaring high over Brick Harbor!
function brickBiplane(b: Landscape, p: P, yaw: number, scale = 1.4) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  // Red fuselage with yellow nose spinner & twin stacked biplane wings!
  brickBox(b, at, 0, 0, 0, 2.4, 2.4, 10.2, lego.red, 2.0)
  brickBox(b, at, 0, 0.4, -5.8, 2.0, 1.8, 1.4, lego.yellow)
  brickBox(b, at, 0, 1.0, -6.7, 5.6, 0.6, 0.4, lego.black) // Propeller!
  b.glow.box(at(0, 2.4, 0.6), 1.8, 1.2, 2.4, lego.glowCyan) // Cockpit canopy!
  // Lower & upper bright yellow studded LEGO wings + struts.
  brickBox(b, at, 0, 0.2, -1.2, 13.6, 0.7, 2.8, lego.yellow, 2.4)
  brickBox(b, at, 0, 3.6, -1.2, 14.2, 0.7, 2.8, lego.yellow, 2.4)
  for (const sx of [-4.6, 4.6]) {
    brickBox(b, at, sx, 0.9, -1.2, 0.55, 2.7, 0.55, lego.white)
  }
  // Tailplane & vertical fin.
  brickBox(b, at, 0, 1.8, 4.4, 5.2, 0.6, 1.8, lego.white, 1.8)
  brickBox(b, at, 0, 2.4, 4.4, 0.6, 2.6, 2.0, lego.red)
}

// Chunky miniature LEGO town car (yellow taxi, blue coupe, green van) parked on city plazas!
function brickCar(b: Landscape, at: At, x: number, y: number, z: number, col: number) {
  brickBox(b, at, x, y + 0.5, z, 5.4, 1.3, 2.8, col)
  brickBox(b, at, x + 0.2, y + 1.8, z, 2.8, 1.3, 2.4, lego.white, 1.4)
  b.glow.box(at(x - 1.3, y + 2.0, z), 0.25, 0.9, 2.0, lego.glowCyan)
  for (const wx of [-1.6, 1.6]) {
    for (const wz of [-1.45, 1.45]) {
      brickBox(b, at, x + wx, y, z + wz, 1.1, 1.1, 0.45, lego.black)
    }
  }
}

// Giant playful stacked LEGO primary-color brick arch framing Zone 3 horizon islands!
function giantBrickArch(b: Landscape, p: P, yaw: number, scale = 1.0) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)
  brickBox(b, at, -10, -1.0, 0, 7.5, 19.0, 7.5, lego.red)
  brickBox(b, at, 10, -1.0, 0, 7.5, 19.0, 7.5, lego.blue)
  brickBox(b, at, 0, 18.0, 0, 29.0, 7.2, 8.2, lego.yellow, 4.2)
  brickBox(b, at, 0, 25.2, 0, 16.0, 5.2, 7.6, lego.green, 4.0)
}

// Zone 2 Hero: Classic Red-and-White LEGO Fire Station + Hose Tower + Mini Fire Truck!
function brickFireStation(b: Landscape, bricks: BrickBuilder, p: P, yaw: number) {
  const at = basis(p, yaw)
  // Gray studded town baseplate plaza.
  studdedPlate(b, at, 0, -1.0, 0, 32, 2.0, 24, lego.lightGray, 4.5, true)
  // Main 2-bay firehouse using Fire Station Garage atlas tile #10.
  bricks.boxTile(at, -3.5, 1.0, -1.5, 17, 13.5, 13, 10, 0)
  brickBox(b, at, -3.5, 14.5, -1.5, 18, 1.4, 14, lego.white, 3.0)
  brickBox(b, at, -3.5, 15.9, -1.5, 17.4, 1.8, 13.4, lego.red, 3.2)
  // Tall red-and-white LEGO fire hose tower on the side!
  bricks.boxTile(at, 8.2, 1.0, -1.5, 6.8, 22.5, 6.8, 0, 0)
  brickBox(b, at, 8.2, 12.0, -1.5, 7.4, 1.5, 7.4, lego.white)
  brickBox(b, at, 8.2, 23.5, -1.5, 7.8, 1.4, 7.8, lego.white)
  brickBox(b, at, 8.2, 24.9, -1.5, 6.4, 2.2, 6.4, lego.yellow, 2.0)
  b.glow.box(at(8.2, 18.0, 2.1), 2.4, 3.2, 0.4, lego.glowYellow)
  // Flashing blue & red brick siren studs atop the tower!
  stud(b, at(6.8, 27.1, -1.5), 0.85, 0.85, lego.blue)
  stud(b, at(9.6, 27.1, -1.5), 0.85, 0.85, lego.red)
  // Parked miniature LEGO Red Fire Truck on the front apron!
  brickBox(b, at, -4.0, 1.0, 8.2, 8.6, 2.4, 3.6, lego.red)
  brickBox(b, at, -6.5, 3.4, 8.2, 3.2, 2.2, 3.4, lego.red)
  b.glow.box(at(-8.2, 3.9, 8.2), 0.3, 1.3, 2.6, lego.glowCyan)
  brickBox(b, at, -2.0, 3.4, 8.2, 5.0, 1.1, 2.0, lego.white, 1.5)
  for (const wx of [-6.4, -1.4]) {
    for (const wz of [6.2, 10.2]) {
      brickBox(b, at, wx, 1.0, wz, 1.5, 1.5, 0.6, lego.black)
    }
  }
}

// Zone 2 Hero: Classic Brick Clock Tower with Royal-Blue Stepped Pyramid Spire!
function brickClockTower(b: Landscape, bricks: BrickBuilder, p: P, yaw: number, height = 34) {
  const at = basis(p, yaw)
  studdedPlate(b, at, 0, -1.0, 0, 15, 2.2, 15, lego.lightGray, 3.8, true)
  const shaftH = height - 10
  bricks.boxTile(at, 0, 1.2, 0, 10.5, shaftH, 10.5, 6, 3)
  brickBox(b, at, 0, 1.2 + shaftH * 0.5, 0, 11.4, 1.2, 11.4, lego.yellow)
  // Glowing clock faces on all 4 sides near the top of the shaft.
  const cy = 1.2 + shaftH - 4.4
  brickBox(b, at, 0, cy - 3.0, 0, 11.2, 6.2, 11.2, lego.white)
  for (const [fx, fz, fw, fd] of [
    [0, 5.7, 4.2, 0.3], [0, -5.7, 4.2, 0.3], [5.7, 0, 0.3, 4.2], [-5.7, 0, 0.3, 4.2],
  ] as Array<[number, number, number, number]>) {
    b.glow.box(at(fx, cy - 2.0, fz), fw, 4.2, fd, lego.glowYellow)
  }
  // Stepped royal-blue LEGO pyramid spire crowned with a gold stud finial!
  let sy = 1.2 + shaftH + 0.4
  for (let i = 0; i < 4; i++) {
    const sw = 12.2 - i * 2.6
    brickBox(b, at, 0, sy, 0, sw, 2.4, sw, lego.blue, i === 3 ? 2.0 : 0)
    sy += 2.4
  }
  stud(b, at(0, sy, 0), 1.1, 1.4, lego.yellow)
}

// Zone 2 Hero Crossing: Elevated Brick Arch Train Viaduct + Red-Yellow-Blue LEGO Toy Train!
// Spans cleanly at s = 890 m with underside >= 24 m above deck and piers well outside corridor!
function brickTrainViaduct(b: Landscape, bricks: BrickBuilder, s: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  // Place bridge arch soffit high above the ride corridor (clear of 14 m test ceiling by > 10 m!).
  const soffitY = f.y + 24.5 + Math.abs(f.bank) * f.width
  const spanHalf = 30
  const pierX = f.width + 20.5 // ~32 m from center (safe margin outside width + 1).
  const deckW = 9.2

  // Solid brick viaduct piers planted outside the corridor on both banks.
  for (const side of [-1, 1]) {
    const px = side * pierX
    studdedPlate(b, at, px, -2.0, 0, 11.5, 4.5, 13.5, lego.darkGray, 3.8, true)
    bricks.boxTile(at, px, 2.5, 0, 9.2, soffitY + 3.5, 11.0, 12, 12)
    brickBox(b, at, px, soffitY + 6.0, 0, 10.6, 1.6, 12.2, lego.lightGray, 3.2)
    // Secondary approach viaduct arches extending outward into the Modular Brick City.
    for (const step of [1, 2]) {
      const ax = side * (pierX + step * 24)
      bricks.boxTile(at, ax, -2.0, 0, 8.2, soffitY + 8.0, 10.2, 12, 12)
      brickBox(b, at, ax - side * 12, soffitY + 2.4, 0, 24.5, 3.8, deckW, lego.lightGray)
      brickBox(b, at, ax - side * 12, soffitY + 6.2, -deckW * 0.46, 24.5, 1.8, 1.1, lego.darkGray, 3.2)
      brickBox(b, at, ax - side * 12, soffitY + 6.2, deckW * 0.46, 24.5, 1.8, 1.1, lego.darkGray, 3.2)
    }
  }

  // Main central brick arch spanning cleanly above the LEGO tile surf ramp!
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
  // Crenellated gray brick viaduct parapets with 3D LEGO studs along the top rail!
  for (const sz of [-deckW * 0.46, deckW * 0.46]) {
    brickBox(b, at, 0, soffitY + 6.2, sz, spanHalf * 2 + 4, 1.8, 1.1, lego.darkGray, 3.0)
  }
  // Dark brown brick railroad ties & silver rails across the bridge deck.
  const trackY = soffitY + 6.2
  brickBox(b, at, 0, trackY, -1.8, 118, 0.45, 0.45, lego.darkGray)
  brickBox(b, at, 0, trackY, 1.8, 118, 0.45, 0.45, lego.darkGray)

  // Hero LEGO Steam & Passenger Toy Train perched proudly across the center of the viaduct!
  const trainY = trackY + 0.45
  // 1) Classic Black, Red & Yellow LEGO Steam Locomotive (centered near x = -14).
  brickBox(b, at, -14, trainY, 0, 14.5, 1.4, 5.2, lego.red)
  brickSlope(b, at, -22.2, trainY, 0, 2.0, 1.8, 5.0, '-x', lego.yellow) // Cowcatcher!
  brickBox(b, at, -16.5, trainY + 1.4, 0, 8.4, 4.0, 4.2, lego.black)
  brickBox(b, at, -10.0, trainY + 1.4, 0, 5.4, 6.2, 4.8, lego.red)
  b.glow.box(at(-10.0, trainY + 4.4, 2.5), 2.8, 2.2, 0.25, lego.glowYellow)
  b.glow.box(at(-10.0, trainY + 4.4, -2.5), 2.8, 2.2, 0.25, lego.glowYellow)
  brickBox(b, at, -10.0, trainY + 7.6, 0, 6.0, 0.9, 5.4, lego.yellow, 2.0)
  // Chunky smokestack + blocky white LEGO steam puffs trailing behind!
  brickBox(b, at, -18.5, trainY + 5.4, 0, 2.0, 3.2, 2.0, lego.black)
  brickBox(b, at, -18.5, trainY + 8.6, 0, 2.6, 0.8, 2.6, lego.yellow)
  brickBox(b, at, -16.2, trainY + 10.0, 0, 2.4, 1.6, 2.4, lego.white, 1.2)
  brickBox(b, at, -12.6, trainY + 11.4, 0, 3.2, 1.8, 3.0, lego.white, 1.5)
  brickBox(b, at, -8.2, trainY + 12.2, 0, 2.8, 1.4, 2.6, lego.white, 1.4)
  b.glow.box(at(-21.3, trainY + 2.8, 0), 0.35, 1.4, 1.4, lego.glowYellow) // Headlamp!

  // 2) Bright Blue & Yellow LEGO Passenger Coach #1 (centered at x = 3).
  brickBox(b, at, 3.0, trainY, 0, 15.6, 1.4, 5.2, lego.darkGray)
  brickBox(b, at, 3.0, trainY + 1.4, 0, 15.0, 5.2, 4.8, lego.blue)
  brickBox(b, at, 3.0, trainY + 1.8, 0, 15.2, 1.1, 4.9, lego.yellow)
  for (const wx of [-2.2, 3.0, 8.2]) {
    b.glow.box(at(wx, trainY + 3.4, 2.5), 3.0, 2.2, 0.25, lego.glowYellow)
    b.glow.box(at(wx, trainY + 3.4, -2.5), 3.0, 2.2, 0.25, lego.glowYellow)
  }
  brickBox(b, at, 3.0, trainY + 6.6, 0, 15.6, 1.0, 5.2, lego.white, 2.6)

  // 3) Bright Yellow & Red LEGO Passenger Coach #2 (centered at x = 21).
  brickBox(b, at, 21.0, trainY, 0, 15.6, 1.4, 5.2, lego.darkGray)
  brickBox(b, at, 21.0, trainY + 1.4, 0, 15.0, 5.2, 4.8, lego.yellow)
  brickBox(b, at, 21.0, trainY + 1.8, 0, 15.2, 1.1, 4.9, lego.red)
  for (const wx of [15.8, 21.0, 26.2]) {
    b.glow.box(at(wx, trainY + 3.4, 2.5), 3.0, 2.2, 0.25, lego.glowYellow)
    b.glow.box(at(wx, trainY + 3.4, -2.5), 3.0, 2.2, 0.25, lego.glowYellow)
  }
  brickBox(b, at, 21.0, trainY + 6.6, 0, 15.6, 1.0, 5.2, lego.red, 2.6)
}

// Zone 3 Left Hero: Classic LEGO Brick-Built Pirate Galleon (Black Seas Barracuda homage!).
function pirateGalleon(b: Landscape, p: P, yaw: number, scale = 1.25) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * scale, y * scale, z * scale)

  // Classic brown hull with bright yellow gunport stripe & white trim!
  brickBox(b, at, 0, -1.0, 0, 9.6, 4.2, 24, lego.darkBrown)
  brickBox(b, at, 0, 3.2, 0, 10.6, 2.2, 25, lego.yellow)
  brickBox(b, at, 0, 5.4, 0, 10.8, 1.4, 25.4, lego.brown, 3.4)
  // Tapered stepped bowsprit prow.
  brickSlope(b, at, 0, -0.8, -14.2, 8.6, 4.6, 4.6, '-z', lego.darkBrown)
  brickSlope(b, at, 0, 3.6, -15.4, 6.2, 2.4, 4.2, '-z', lego.yellow)
  b.pole(at(0, 5.8, -14.0), at(0, 9.6, -24.0), 0.42 * scale, lego.brown)

  // Black brick cannons poking out along both gunport rows!
  for (const cz of [-6.0, -1.5, 3.0]) {
    for (const sx of [-1, 1]) {
      brickBox(b, at, sx * 5.6, 3.8, cz, 1.6, 1.1, 1.1, lego.black)
    }
  }

  // Towering stern captain's castle with glowing leaded yellow windows & red roof!
  brickBox(b, at, 0, 6.8, 9.2, 10.0, 6.8, 7.6, lego.brown)
  brickBox(b, at, 0, 13.6, 9.2, 10.8, 1.2, 8.4, lego.red, 2.6)
  for (const wx of [-2.8, 0, 2.8]) {
    b.glow.box(at(wx, 8.8, 13.1), 1.8, 3.0, 0.35, lego.glowYellow)
  }
  b.glow.box(at(0, 15.2, 12.5), 1.4, 1.8, 1.4, lego.glowYellow) // Stern lantern!

  // Two tall brick masts with iconic Red-and-White Striped LEGO Pirate Sails!
  for (const [mz, mh, sw] of [[-5.0, 23.0, 13.5], [3.5, 20.5, 11.5]] as Array<[number, number, number]>) {
    brickBox(b, at, 0, 6.8, mz, 1.1, mh, 1.1, lego.darkBrown)
    // Crow's nest brick basket near top of mast.
    brickBox(b, at, 0, 6.8 + mh - 5.2, mz, 3.4, 1.6, 3.4, lego.brown, 1.6)
    // Cross yardarms.
    brickBox(b, at, 0, 6.8 + mh - 7.0, mz - 0.8, sw + 1.4, 0.7, 0.7, lego.brown)
    brickBox(b, at, 0, 6.8 + mh - 14.5, mz - 0.8, sw + 1.8, 0.7, 0.7, lego.brown)
    // Vertical red-and-white striped billowing LEGO brick sail panels!
    const stripes = 5
    const pw = sw / stripes
    for (let i = 0; i < stripes; i++) {
      const sx = -sw * 0.5 + (i + 0.5) * pw
      const bulge = Math.cos((sx / (sw * 0.5)) * 1.1) * 1.4
      brickBox(b, at, sx, 6.8 + mh - 14.2, mz - 1.1 - bulge, pw + 0.05, 7.2, 0.55, i % 2 === 0 ? lego.red : lego.white)
    }
    // Black pirate flag flying atop the mast!
    brickBox(b, at, 2.2, 6.8 + mh - 1.6, mz, 4.4, 2.2, 0.35, lego.black)
    brickBox(b, at, 2.2, 6.8 + mh - 1.1, mz, 1.2, 1.0, 0.48, lego.white)
  }
}

// Zone 3 Left Accent: Blocky LEGO Skull-Rock Treasure Cave & Golden Chest!
function skullRockIsland(b: Landscape, bricks: BrickBuilder, p: P, yaw: number) {
  const at = basis(p, yaw)
  const topY = brickIsland(b, bricks, p, 34, 26, 7.5, yaw, lego.tan, lego.darkTan)
  // Chunky light-gray & white brick skull cliff formation!
  brickBox(b, at, 0, topY, -2, 17, 13, 14, lego.lightGray)
  brickBox(b, at, 0, topY + 13, -2, 14, 5.5, 11.5, lego.white, 3.4)
  // Deep dark skull eye sockets with glowing treasure gold inside!
  for (const sx of [-3.8, 3.8]) {
    brickBox(b, at, sx, topY + 6.5, 5.1, 3.6, 3.6, 1.2, lego.black)
    b.glow.box(at(sx, topY + 7.5, 5.6), 1.6, 1.6, 0.4, lego.glowYellow)
  }
  // Skull teeth cave mouth + glowing gold treasure pile!
  brickBox(b, at, 0, topY, 5.1, 7.8, 4.4, 1.2, lego.black)
  for (const tx of [-2.4, 0, 2.4]) {
    brickBox(b, at, tx, topY + 3.2, 5.6, 1.3, 1.3, 0.6, lego.white)
  }
  b.glow.box(at(0, topY + 0.4, 5.5), 3.6, 1.6, 1.4, lego.gold)
  // Crooked LEGO Pirates palm trees framing the skull island!
  brickPalm(b, at(-12.5, topY, 4.5), 1.35, -0.5)
  brickPalm(b, at(12.0, topY, 3.0), 1.45, 0.6)
  brickPalm(b, at(7.5, topY + 13, -3.0), 1.1, 0.2)
}

// Zone 3 Right Hero: Retro Classic-Space Launchpad, Red-White Gantry & Rocket
// perched high on a terraced moon-gray LEGO baseplate cliff so it towers over the bay!
function classicSpaceLaunchpad(
  b: Landscape,
  spinMat: MeshLambertMaterial,
  p: P,
  yaw: number,
) {
  const at = basis(p, yaw)
  // Tall 3-tier terraced Light-Bluish-Gray Moon Crater Baseplate cliff!
  studdedPlate(b, at, 0, -2.0, 0, 56, 6.0, 48, lego.darkGray, 6.0, true)
  studdedPlate(b, at, 0, 4.0, 0, 48, 6.0, 42, lego.lightGray, 5.4, true)
  studdedPlate(b, at, 0, 10.0, 0, 42, 4.0, 36, lego.lightGray, 5.0, true)
  const deckY = 14.0
  brickBox(b, at, 0, deckY, 0, 24, 1.4, 24, lego.darkGray)
  for (const sz of [-11.2, 11.2]) {
    for (let i = -3; i <= 3; i++) {
      brickBox(b, at, i * 3.0, deckY + 1.4, sz, 2.8, 0.5, 1.6, i % 2 === 0 ? lego.yellow : lego.black)
    }
  }

  // Towering Classic-Space White, Royal-Blue & Trans-Yellow Brick Rocket poised for liftoff!
  const rx = -2.4, rz = 0
  const rY = deckY + 2.0
  // Four royal-blue LEGO delta rocket fins!
  for (const dir of ['+x', '-x', '+z', '-z'] as const) {
    const ox = dir === '+x' ? 5.2 : dir === '-x' ? -5.2 : 0
    const oz = dir === '+z' ? 5.2 : dir === '-z' ? -5.2 : 0
    const w = dir === '+x' || dir === '-x' ? 5.4 : 1.7
    const d = dir === '+z' || dir === '-z' ? 5.4 : 1.7
    brickSlope(b, at, rx + ox, rY, rz + oz, w, 12.0, d, dir, lego.blue)
  }
  // Glowing orange/yellow rocket engine nozzles!
  b.glow.box(at(rx, rY - 0.5, rz), 5.6, 2.2, 5.6, lego.glowOrange)
  // Stacked white & royal-blue classic-space rocket fuselage soaring to y ~ 62 m!
  brickBox(b, at, rx, rY + 1.5, rz, 8.2, 13.5, 8.2, lego.white)
  brickBox(b, at, rx, rY + 15.0, rz, 8.4, 4.4, 8.4, lego.blue)
  brickBox(b, at, rx, rY + 19.4, rz, 7.6, 12.0, 7.6, lego.white)
  // Iconic Classic-Space Trans-Yellow Cockpit Windows on front and side!
  b.glow.box(at(rx, rY + 23.0, rz + 3.9), 4.4, 4.0, 0.45, lego.glowYellow)
  b.glow.box(at(rx - 3.9, rY + 23.0, rz), 0.45, 4.0, 4.4, lego.glowYellow)
  // Stepped rocket nosecone + golden antenna spire!
  brickBox(b, at, rx, rY + 31.4, rz, 6.2, 5.0, 6.2, lego.blue)
  brickBox(b, at, rx, rY + 36.4, rz, 4.4, 4.2, 4.4, lego.white)
  brickBox(b, at, rx, rY + 40.6, rz, 2.6, 3.6, 2.6, lego.red)
  stud(b, at(rx, rY + 44.2, rz), 0.9, 2.2, lego.yellow)

  // Towering Red-and-White Lattice Brick Launch Gantry beside the rocket!
  const gx = 10.6
  for (let tier = 0; tier < 7; tier++) {
    const ty = deckY + 1.4 + tier * 6.2
    const col = tier % 2 === 0 ? lego.red : lego.white
    for (const sx of [-2.8, 2.8]) {
      for (const sz of [-2.8, 2.8]) {
        brickBox(b, at, gx + sx, ty, sz, 1.2, 6.2, 1.2, col)
      }
    }
    brickBox(b, at, gx, ty + 5.2, 0, 7.0, 1.0, 7.0, col, tier === 6 ? 2.2 : 0)
  }
  // Retractable yellow umbilical launch arms reaching toward the rocket.
  brickBox(b, at, 4.2, deckY + 18.0, 0, 8.6, 1.4, 2.0, lego.yellow)
  brickBox(b, at, 4.2, deckY + 30.0, 0, 8.6, 1.4, 2.0, lego.yellow)

  // Classic-Space Blue-and-Gray Command Bunker with Trans-Yellow Dome + Spinning Radar Dish!
  const bx = -14.0, bz = 10.0
  brickBox(b, at, bx, deckY, bz, 11.5, 5.6, 9.6, lego.blue)
  b.glow.box(at(bx, deckY + 5.6, bz), 6.6, 2.8, 5.6, lego.glowYellow)
  brickBox(b, at, bx + 3.4, deckY + 5.6, bz - 2.6, 2.2, 5.0, 2.2, lego.lightGray)

  // Classic-Space Lunar Buggy parked on the moon baseplate!
  brickBox(b, at, -14.0, deckY + 0.6, -9.2, 6.4, 1.5, 3.8, lego.blue)
  brickBox(b, at, -15.2, deckY + 2.1, -9.2, 2.6, 1.7, 2.6, lego.white)
  b.glow.box(at(-16.6, deckY + 2.4, -9.2), 0.3, 1.1, 1.9, lego.glowYellow)
  for (const wx of [-16.0, -12.0]) {
    for (const wz of [-11.2, -7.2]) {
      brickBox(b, at, wx, deckY, wz, 1.6, 1.6, 0.7, lego.black)
    }
  }

  // Spinning Retro Classic-Space Radar Dish (userData.spin, castShadow = false, noShadow = true)!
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

// Zone 3/4 Transition Hero: Giant Spinning Colorful LEGO Toy Ferris Wheel on a Harbor Boardwalk!
function brickFerrisWheel(
  b: Landscape,
  spinMat: MeshLambertMaterial,
  p: P,
  yaw: number,
) {
  const at = basis(p, yaw)
  // Bright green & gray studded amusement pier platform!
  studdedPlate(b, at, 0, -1.6, 0, 38, 4.0, 28, lego.lightGray, 4.8, true)
  studdedPlate(b, at, 0, 2.4, 0, 32, 2.0, 22, lego.green, 4.4, true)
  // Striped ticket booth beside the wheel.
  brickBox(b, at, -11.5, 4.4, 6.5, 6.2, 5.2, 5.4, lego.red)
  brickBox(b, at, -11.5, 9.6, 6.5, 7.0, 1.4, 6.2, lego.yellow, 2.2)
  b.glow.box(at(-11.5, 6.4, 9.3), 3.4, 2.2, 0.3, lego.glowYellow)

  // Tall white A-frame LEGO brick support legs holding the wheel axle high at y = 32 m!
  const hubY = 32.0
  for (const sz of [-4.6, 4.6]) {
    b.pole(at(-11.5, 4.2, sz), at(0, hubY, sz), 1.05, lego.white)
    b.pole(at(11.5, 4.2, sz), at(0, hubY, sz), 1.05, lego.white)
    brickBox(b, at, 0, hubY - 1.4, sz, 4.2, 2.8, 2.2, lego.blue, 1.8)
  }
  b.pole(at(0, hubY, -5.2), at(0, hubY, 5.2), 1.2, lego.yellow)

  // Rotating Ferris Wheel rim + 12 vibrant primary-color brick passenger gondolas!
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
    // Crisp open twin LEGO spokes + circular outer rim beams on both sides of the wheel!
    for (const sz of [-2.4, 2.4]) {
      pushBeam([0, 0, sz], [gx, gy, sz], 0.42, lego.white)
      pushBeam([gx, gy, sz], [nx, ny, sz], 0.62, i % 2 === 0 ? lego.yellow : lego.blue)
      pushBeam([gx * 0.62, gy * 0.62, sz], [nx * 0.62, ny * 0.62, sz], 0.36, lego.white)
    }
    // Bright primary-color LEGO gondola cabin suspended between the twin rims!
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

// Zone 4 Approach: Medieval Yellow/Gray LEGO Castle Watchtower with Royal-Blue Spire!
function castleWatchtower(
  b: Landscape,
  bricks: BrickBuilder,
  p: P,
  yaw: number,
  height: number,
  yellow: boolean,
) {
  const at = basis(p, yaw)
  const w = 11.5
  const tile = yellow ? 13 : 12
  const wallCol = yellow ? lego.yellow : lego.lightGray
  bricks.boxTile(at, 0, -1.0, 0, w, height, w, tile, tile)
  // Crenellated battlement crown with 3D LEGO studs on every tooth!
  brickBox(b, at, 0, height - 1.0, 0, w + 1.6, 1.8, w + 1.6, wallCol)
  for (const sx of [-w * 0.48, 0, w * 0.48]) {
    for (const sz of [-w * 0.48, w * 0.48]) {
      brickBox(b, at, sx, height + 0.8, sz, 2.4, 2.0, 1.6, wallCol, 1.2)
    }
  }
  // Soaring stepped royal-blue LEGO conical spire tower + red pennant!
  let sy = height + 0.8
  for (let i = 0; i < 4; i++) {
    const sw = (w - 1.2) * (1 - i * 0.22)
    brickBox(b, at, 0, sy, 0, sw, 3.0, sw, lego.blue)
    sy += 3.0
  }
  brickBox(b, at, 0, sy, 0, 0.9, 4.4, 0.9, lego.yellow)
  brickBox(b, at, 2.4, sy + 2.0, 0, 4.4, 1.8, 0.4, yellow ? lego.red : lego.yellow)
}

// Zone 4 Hero Destination: Monumental Classic Yellow & Gray LEGO Fortress Castle + Brick Dragon!
function grandBrickCastleFinale(b: Landscape, bricks: BrickBuilder) {
  const end = b.course.frame(b.course.length)
  // Centered proudly in the straight forward sightline beyond the FINISH gate (d ~ 158 m)!
  const cx = end.x
  const cz = end.z - 158
  const at = basis([cx, 0, cz], 0)

  // Wide stepped royal green-and-tan studded island baseplate!
  const islandY = brickIsland(b, bricks, [cx, 0, cz], 104, 72, 11.0, 0, lego.green, lego.tan)

  // Outer Gray & Yellow Crenellated Curtain Walls with 3D battlement studs!
  const wallH = 22
  bricks.boxTile(at, 0, islandY, 20, 74, wallH, 10, 13, 13)
  bricks.boxTile(at, -34, islandY, -2, 10, wallH, 46, 12, 12)
  bricks.boxTile(at, 34, islandY, -2, 10, wallH, 46, 12, 12)
  bricks.boxTile(at, 0, islandY, -24, 74, wallH + 4, 10, 12, 12)

  // Crenellations with real 3D studs across the entire front curtain wall!
  for (let x = -32; x <= 32; x += 6.4) {
    brickBox(b, at, x, islandY + wallH, 24.4, 3.4, 2.8, 1.8, lego.yellow, 1.6)
  }

  // Grand Drawbridge Gatehouse Arch with warm glowing courtyard interior & red banners!
  bricks.boxTile(at, 0, islandY, 22, 22, 31, 13, 13, 13)
  brickBox(b, at, 0, islandY + 31, 22, 24, 2.2, 14.5, lego.yellow, 3.5)
  // Dark arched portcullis opening + warm glowing castle hall!
  brickBox(b, at, 0, islandY, 28.6, 10.6, 14.0, 1.2, lego.black)
  b.glow.box(at(0, islandY + 1.0, 29.0), 8.0, 11.2, 0.4, lego.glowYellow)
  // Lowered wooden brick drawbridge sloping toward the rider!
  brickSlope(b, at, 0, islandY - 1.5, 34.0, 10.4, 2.2, 10.5, '+z', lego.brown)
  // Twin red-and-gold royal brick banners flanking the gatehouse!
  for (const sx of [-8.0, 8.0]) {
    brickBox(b, at, sx, islandY + 14, 29.0, 2.8, 11.0, 0.5, lego.red)
    brickBox(b, at, sx, islandY + 18, 29.2, 1.8, 2.2, 0.4, lego.yellow)
  }

  // Four Soaring Royal-Blue Conical Spire Towers framing the fortress silhouette!
  for (const [tx, tz, th, isYellow] of [
    [-36, 22, 36, true],
    [36, 22, 36, true],
    [-38, -22, 44, false],
    [38, -22, 44, false],
  ] as Array<[number, number, number, boolean]>) {
    castleWatchtower(b, bricks, at(tx, islandY, tz), 0, th, isYellow)
  }

  // Towering Central Keep (rising to y ~ 72 m for an unforgettable skyline silhouette!).
  const keepY = islandY
  const keepH = 44
  bricks.boxTile(at, 0, keepY, -6, 32, keepH, 26, 12, 12)
  brickBox(b, at, 0, keepY + keepH, -6, 34.5, 2.6, 28.5, lego.yellow, 4.0)
  // Flanking central twin spires behind the dragon!
  castleWatchtower(b, bricks, at(-15, keepY + 14, -15), 0, 38, true)
  castleWatchtower(b, bricks, at(15, keepY + 14, -15), 0, 38, true)

  // HERO BRICK-BUILT GREEN & RED LEGO DRAGON perched triumphantly atop the Central Keep!
  const dy = keepY + keepH + 2.6
  const dz = -2.0
  // Emerald green blocky brick body + bright yellow belly plates!
  brickBox(b, at, 0, dy, dz, 10.5, 8.2, 14.0, lego.green, 3.2)
  brickBox(b, at, 0, dy + 1.0, dz + 7.1, 7.6, 6.2, 1.0, lego.yellow)
  // Chunky clawed green brick legs gripping the yellow keep battlements!
  for (const sx of [-5.2, 5.2]) {
    brickBox(b, at, sx, dy - 1.2, dz + 5.8, 3.4, 5.4, 4.2, lego.darkGreen)
    brickBox(b, at, sx, dy - 1.4, dz + 8.4, 3.6, 1.6, 2.4, lego.yellow)
  }
  // Sweeping stepped brick tail curving up behind the keep!
  brickBox(b, at, 0, dy + 2.0, dz - 10.0, 5.4, 4.2, 7.0, lego.green)
  brickBox(b, at, 2.5, dy + 5.2, dz - 15.5, 3.6, 3.4, 6.2, lego.darkGreen)
  brickSlope(b, at, 4.2, dy + 8.2, dz - 19.5, 2.6, 3.2, 4.0, '-z', lego.red)
  // Proud brick-built dragon neck & horned blocky head facing the approaching rider!
  brickBox(b, at, 0, dy + 7.2, dz + 6.0, 5.8, 8.5, 5.6, lego.green)
  brickBox(b, at, 0, dy + 8.0, dz + 9.0, 3.8, 6.8, 0.9, lego.yellow)
  // Blocky LEGO dragon head, snout, glowing eyes, and yellow horns!
  brickBox(b, at, 0, dy + 14.4, dz + 8.8, 7.2, 5.6, 8.4, lego.green, 2.4)
  brickBox(b, at, 0, dy + 14.2, dz + 14.6, 5.2, 3.8, 5.0, lego.darkGreen)
  b.glow.box(at(-3.7, dy + 17.4, dz + 11.2), 0.5, 1.8, 1.8, lego.glowYellow)
  b.glow.box(at(3.7, dy + 17.4, dz + 11.2), 0.5, 1.8, 1.8, lego.glowYellow)
  // Horns!
  brickBox(b, at, -2.6, dy + 20.0, dz + 6.4, 1.4, 4.2, 1.4, lego.yellow)
  brickBox(b, at, 2.6, dy + 20.0, dz + 6.4, 1.4, 4.2, 1.4, lego.yellow)
  // Playful brick-built orange & yellow LEGO flame plume shooting from the snout!
  b.glow.box(at(0, dy + 14.6, dz + 18.8), 2.8, 2.4, 3.8, lego.glowOrange)
  b.glow.box(at(0, dy + 15.4, dz + 23.0), 4.2, 3.4, 4.6, lego.glowYellow)
  b.glow.box(at(0, dy + 16.2, dz + 27.6), 2.6, 2.4, 3.6, lego.glowOrange)
  // Wide sweeping Red & Black stepped LEGO brick Dragon Wings spread across the sky!
  for (const sx of [-1, 1]) {
    brickBox(b, at, sx * 9.5, dy + 7.0, dz - 0.5, 9.5, 4.5, 2.0, lego.darkRed)
    brickBox(b, at, sx * 17.5, dy + 10.5, dz - 1.5, 10.5, 6.2, 1.8, lego.red)
    brickBox(b, at, sx * 25.5, dy + 14.2, dz - 2.2, 9.0, 5.2, 1.6, lego.darkRed)
    // Wing spine bones in crisp black bricks!
    brickBox(b, at, sx * 16.0, dy + 16.4, dz - 1.5, 22.0, 1.6, 2.0, lego.black, 3.5)
  }

  // Semicircular backdrop of stepped LEGO brick mountains behind the castle closing the horizon!
  for (const [ox, oz, mw, mh, st] of [
    [-115, -90, 72, 118, 0],
    [-42, -135, 84, 142, 1],
    [48, -135, 86, 138, 1],
    [120, -88, 74, 115, 0],
    [-165, -20, 62, 86, 2],
    [165, -20, 62, 86, 2],
  ] as Array<[number, number, number, number, number]>) {
    brickMountain(b, [cx + ox, 0, cz + oz], mw, mw * 0.78, mh, ox * 0.004, st)
  }
}

// -----------------------------------------------------------------------------
// 5. MAIN SCENERY BUILDER ACROSS ALL 4 DISTINCT LEGO SET ZONES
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

  // Track footprints so hero sets, islands, and mid-band hills never clip into each other.
  const occupied: Array<{ x: number; z: number; r: number }> = []
  const reserve = (p: P, r: number) => {
    occupied.push({ x: p[0], z: p[2], r })
  }
  const overlaps = (p: P, r: number) =>
    occupied.some(o => Math.hypot(p[0] - o.x, p[2] - o.z) < o.r + r)

  // Reserve the Grand Brick Castle Finale island upfront.
  const end = b.course.frame(b.course.length)
  reserve([end.x, 0, end.z - 158], 76)

  // ===========================================================================
  // ZONE 1 (0 - 580 m): OPENING BRICK HARBOR & STUDDED LIGHTHOUSE CAPE
  // ===========================================================================
  // Hero Left Foreground: Stepped Studded Lighthouse Cape + Rotating Yellow Beacon!
  const capePos = b.shore(-1, 148, 36, 10)
  reserve(capePos, 40)
  const capeY = brickIsland(b, bricks, capePos, 46, 36, 9.5, 0.24, lego.green, lego.tan)
  brickLighthouse(b, spinMat, capePos, capeY)
  brickTree(b, add(capePos, -14, capeY, 8), 1.35, 'pine')
  brickTree(b, add(capePos, -11, capeY, -10), 1.2, 'broad')
  brickTree(b, add(capePos, 13, capeY, -9), 1.3, 'pine')

  // Hero Right Foreground: Brick Harbor Pier, Yellow LEGO Crane & Seaside Cottages!
  const harborPos = b.shore(1, 142, 34, 14)
  reserve(harborPos, 38)
  harborCrane(b, harborPos, -0.35)
  const cottagePos = b.shore(1, 224, 30, 12)
  reserve(cottagePos, 34)
  const cotY = brickIsland(b, bricks, cottagePos, 38, 30, 6.2, -0.22, lego.green, lego.tan)
  bricks.modularHouse(b, basis(add(cottagePos, -5, cotY, 2), -0.35), 13, 11, 12, 6, lego.red, lego.white, undefined, 'gable')
  bricks.modularHouse(b, basis(add(cottagePos, 9, cotY, -4), -0.25), 11, 10, 10, 7, lego.blue, lego.white, undefined, 'stepped')
  brickTree(b, add(cottagePos, -14, cotY, -6), 1.25, 'pine')

  // Left near harbor village & boat docks (290 - 540 m).
  for (const [d, side, wallTile, roofCol] of [
    [296, -1, 7, lego.red],
    [388, 1, 8, lego.blue],
    [465, -1, 6, lego.orange],
    [535, 1, 7, lego.red],
  ] as Array<[number, number, number, number]>) {
    const ip = b.shore(side, d, 30, 10)
    if (!overlaps(ip, 30)) {
      reserve(ip, 32)
      const iy = brickIsland(b, bricks, ip, 34, 26, 6.5, side * 0.22, lego.green, lego.tan)
      bricks.modularHouse(b, basis(add(ip, 0, iy, 0), side * 0.28), 14, 12, 13, wallTile, roofCol, lego.white, 11, 'gable')
      brickTree(b, add(ip, -11, iy, 5), 1.25, 'pine')
      brickTree(b, add(ip, 11, iy, -4), 1.15, 'broad')
    }
  }

  // Joyful fleet of Brick-Built Sailboats & LEGO Tugboats floating across Brick Bay!
  for (const [d, side, sc, yaw, hull, stripe] of [
    [76, -1, 1.35, 0.35, lego.red, lego.blue],
    [94, 1, 1.25, -0.48, lego.blue, lego.yellow],
    [184, -1, 1.4, 0.22, lego.yellow, lego.red],
    [262, 1, 1.3, -0.32, lego.white, lego.blue],
    [342, -1, 1.25, 0.52, lego.red, lego.yellow],
    [428, 1, 1.35, -0.4, lego.blue, lego.red],
  ] as Array<[number, number, number, number, number, number]>) {
    const sp = b.shore(side, d, 10 * sc, 5)
    if (!overlaps(sp, 10)) brickSailboat(b, sp, yaw, sc, hull, stripe)
  }
  const tugPos = b.shore(-1, 220, 14, 6)
  if (!overlaps(tugPos, 14)) brickTugboat(b, tugPos, 0.45, 1.25)

  // Joyful red-and-yellow LEGO biplane banking high over Brick Harbor!
  const planeFrame = b.course.frame(210)
  brickBiplane(b, [planeFrame.x - 28, planeFrame.y + 42, planeFrame.z - 16], 0.55, 1.35)

  // Flush Zone 1 chunk cleanly for frustum culling.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 2 (580 - 1,180 m): MODULAR BRICK CITY & ELEVATED TOY TRAIN VIADUCT
  // ===========================================================================
  // Hero Elevated Brick Arch Train Viaduct + Red-Yellow-Blue Toy Train at s = 890 m!
  brickTrainViaduct(b, bricks, brickCrossings[0].s)
  const vFrame = b.course.frame(brickCrossings[0].s)
  reserve([vFrame.x - 32, 0, vFrame.z], 24)
  reserve([vFrame.x + 32, 0, vFrame.z], 24)

  // Hero Red-and-White LEGO Fire Station on left waterfront (d = 665).
  const firePos = b.shore(-1, 665, 26, 8)
  reserve(firePos, 30)
  brickFireStation(b, bricks, firePos, 0.35)

  // Hero Pastel Corner Bakery & Cafe on right waterfront (d = 720).
  const bakeryPos = b.shore(1, 720, 26, 8)
  reserve(bakeryPos, 28)
  const bakAt = basis(bakeryPos, -0.35)
  studdedPlate(b, bakAt, 0, -1.0, 0, 28, 2.0, 22, lego.lightGray, 4.4, true)
  bricks.modularHouse(b, basis(add(bakeryPos, 0, 1.0, 0), -0.35), 16, 13, 18, 6, lego.azur, lego.white, 9, 'flat')
  // Playful LEGO cafe umbrellas & tables out front!
  for (const ux of [-5.5, 5.5]) {
    brickBox(b, bakAt, ux, 1.0, 8.2, 0.6, 3.6, 0.6, lego.white)
    brickBox(b, bakAt, ux, 4.6, 8.2, 3.6, 0.8, 3.6, ux < 0 ? lego.red : lego.yellow, 1.8)
  }

  // Hero Grand Brick Clock Tower on left town plaza (d = 810).
  const clockPos = b.shore(-1, 810, 22, 10)
  reserve(clockPos, 24)
  brickClockTower(b, bricks, clockPos, 0.28, 36)

  // Lively Modular Brick City Townhouses lining both promenades (600 - 1,150 m).
  const citySpecs: Array<[d: number, side: number, tile: number, shop: number | undefined, roof: number, style: 'gable' | 'stepped' | 'flat']> = [
    [605, 1, 7, 11, lego.red, 'gable'],
    [775, 1, 8, 9, lego.blue, 'stepped'],
    [885, -1, 7, 9, lego.red, 'gable'],
    [895, 1, 6, 11, lego.blue, 'stepped'],
    [970, -1, 6, 9, lego.red, 'gable'],
    [985, 1, 7, 11, lego.blue, 'flat'],
    [1055, -1, 8, undefined, lego.orange, 'stepped'],
    [1075, 1, 6, 9, lego.red, 'gable'],
    [1140, -1, 7, 11, lego.blue, 'flat'],
    [1145, 1, 8, undefined, lego.red, 'gable'],
  ]
  for (const [d, side, tile, shop, roof, rStyle] of citySpecs) {
    const tp = b.shore(side, d, 24, 10)
    if (overlaps(tp, 22)) continue
    reserve(tp, 24)
    const tat = basis(tp, side * -0.25)
    studdedPlate(b, tat, 0, -1.0, 0, 26, 2.0, 20, lego.lightGray, 4.5, true)
    bricks.modularHouse(b, basis(add(tp, -4.5, 1.0, 0), side * -0.25), 12.5, 11.5, 15 + (d % 6), tile, roof, lego.white, shop, rStyle)
    bricks.modularHouse(b, basis(add(tp, 7.5, 1.0, -1.5), side * -0.25), 10.0, 10.5, 12 + (d % 5), tile === 6 ? 7 : 6, roof === lego.red ? lego.blue : lego.red, lego.yellow, undefined, 'flat')
    // Blocky LEGO streetlamp with glowing yellow round lamp globe + parked brick car!
    brickBox(b, tat, -10.5, 1.0, 7.2, 0.7, 5.4, 0.7, lego.black)
    b.glow.box(tat(-10.5, 6.4, 7.2), 1.3, 1.3, 1.3, lego.glowYellow)
    brickCar(b, tat, -1.5, 1.0, 8.2, d % 3 === 0 ? lego.yellow : d % 3 === 1 ? lego.blue : lego.green)
    brickTree(b, tat(10.5, 1.0, 6.2), 1.05, 'broad')
  }

  // Flush Zone 2 chunk.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 3 (1,180 - 1,780 m): CLASSIC-SPACE LAUNCHPAD (RIGHT, OPEN AT 1288 m),
  // PIRATE COVE & GALLEON (LEFT, OPEN AT 1520/1636 m) & LEGO FERRIS WHEEL (RIGHT, 1752 m)!
  // ===========================================================================
  // RIGHT BANK (OPEN AT 1288 m, d = 1168): Elevated Classic-Space Launchpad, Gantry & Rocket!
  const spacePos = b.shore(1, 1268, 38, 12)
  reserve(spacePos, 46)
  classicSpaceLaunchpad(b, spinMat, spacePos, -0.36)

  // RIGHT BANK: Flanking Classic-Space Crater Outposts & Starfighter Cruiser!
  for (const [d, yaw] of [[1196, -0.24], [1368, -0.34]] as Array<[number, number]>) {
    const op = b.shore(1, d, 26, 10)
    if (!overlaps(op, 24)) {
      reserve(op, 26)
      const oat = basis(op, yaw)
      studdedPlate(b, oat, 0, -1.4, 0, 30, 5.4, 24, lego.lightGray, 4.8, true)
      brickBox(b, oat, -3.5, 4.0, 0, 11, 6.2, 9.5, lego.blue, 2.8)
      b.glow.box(oat(-3.5, 10.2, 0), 6.4, 2.8, 5.6, lego.glowYellow)
      // Sleek Classic-Space Starfighter Cruiser parked on the outpost!
      brickBox(b, oat, 7.5, 4.4, 0, 4.2, 1.6, 11.5, lego.blue)
      brickSlope(b, oat, 7.5, 4.4, -7.2, 4.2, 1.6, 3.0, '-z', lego.white)
      brickBox(b, oat, 7.5, 4.4, 1.5, 11.5, 0.8, 3.8, lego.lightGray, 2.4)
      b.glow.box(oat(7.5, 6.0, -1.2), 2.4, 1.4, 3.6, lego.glowYellow)
    }
  }

  // LEFT BANK (OPEN AT 1520 m, d = 1372): Hero Brick-Built Pirate Galleon (scaled 1.65x)!
  const galleonPos = b.shore(-1, 1445, 28, 6)
  reserve(galleonPos, 34)
  pirateGalleon(b, galleonPos, 0.36, 1.65)

  // LEFT BANK (OPEN AT 1636 m, d = 1468): Blocky LEGO Skull-Rock Treasure Island & Palms!
  const skullPos = b.shore(-1, 1542, 32, 8)
  reserve(skullPos, 36)
  skullRockIsland(b, bricks, skullPos, 0.42)

  // LEFT BANK: Classic LEGO Pirates White-and-Red Colonial Fort Bastions!
  for (const [d, yaw] of [[1372, 0.28], [1645, 0.34]] as Array<[number, number]>) {
    const fp = b.shore(-1, d, 26, 8)
    if (!overlaps(fp, 24)) {
      reserve(fp, 28)
      const fy = brickIsland(b, bricks, fp, 32, 24, 6.8, yaw, lego.tan, lego.darkTan)
      const fat = basis(add(fp, 0, fy, 0), yaw)
      bricks.boxTile(fat, 0, 0, 0, 14, 14, 12, 3, 3)
      brickBox(b, fat, 0, 14, 0, 15.2, 1.6, 13.2, lego.red, 3.0)
      brickBox(b, fat, -4.5, 15.6, 0, 5.4, 9.5, 5.4, lego.yellow, 2.2)
      brickBox(b, fat, -4.5, 25.1, 0, 6.0, 1.2, 6.0, lego.red)
      brickPalm(b, add(fp, 11, fy, 5), 1.4, 0.4)
      brickPalm(b, add(fp, -11, fy, -4), 1.25, -0.5)
    }
  }

  // RIGHT BANK (OPEN AT 1752 m, d = 1578): Giant Spinning Colorful LEGO Toy Ferris Wheel!
  const wheelPos = b.shore(1, 1675, 34, 12)
  reserve(wheelPos, 38)
  brickFerrisWheel(b, spinMat, wheelPos, -0.35)

  // Giant playful stacked loose 2x4 primary-color LEGO bricks & giant brick arches!
  for (const [d, side, col, unit] of [
    [1315, -1, lego.red, 5.8],
    [1465, 1, lego.yellow, 6.2],
    [1595, -1, lego.blue, 5.8],
    [1750, 1, lego.green, 5.8],
  ] as Array<[number, number, number, number]>) {
    const bp = b.shore(side, d, 28, 62)
    if (!overlaps(bp, 24)) {
      reserve(bp, 26)
      const by = brickIsland(b, bricks, bp, 34, 24, 5.5, side * 0.3, lego.tan, lego.darkTan)
      giantLooseBrick(b, add(bp, 0, by, 0), side * 0.45, unit, col)
      giantLooseBrick(b, add(bp, side * 3, by + unit * 1.2, -2), side * -0.25, unit * 0.82, col === lego.red ? lego.yellow : lego.red)
    }
  }
  for (const [d, side] of [[1495, 1], [1615, 1]] as Array<[number, number]>) {
    const ap = b.shore(side, d, 28, 16)
    if (!overlaps(ap, 24)) {
      reserve(ap, 28)
      const ay = brickIsland(b, bricks, ap, 34, 24, 5.5, side * 0.25, lego.green, lego.tan)
      giantBrickArch(b, add(ap, 0, ay, 0), side * 0.28, 1.05)
    }
  }

  // Flush Zone 3 chunk.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // ZONE 4 (1,780 - 2,320+ m): GRAND CLASSIC BRICK CASTLE & DRAGON FINALE
  // ===========================================================================
  // LEFT BANK (OPEN AT 1984 m, d = 1789): Royal Jousting Bastion & Twin-Spire Gatehouse!
  const joustPos = b.shore(-1, 1868, 32, 10)
  if (!overlaps(joustPos, 30)) {
    reserve(joustPos, 34)
    const jy = brickIsland(b, bricks, joustPos, 44, 34, 7.5, 0.26, lego.green, lego.tan)
    const jat = basis(add(joustPos, 0, jy, 0), 0.26)
    bricks.boxTile(jat, 0, 0, -4, 28, 16, 8, 13, 13)
    castleWatchtower(b, bricks, jat(-14, 0, -4), 0.26, 28, true)
    castleWatchtower(b, bricks, jat(14, 0, -4), 0.26, 28, false)
    // Bright red-and-yellow striped royal LEGO jousting tent + banner!
    brickBox(b, jat, 0, 0, 8, 9.5, 5.4, 7.5, lego.red)
    brickBox(b, jat, 0, 5.4, 8, 7.6, 2.4, 6.0, lego.yellow)
    brickBox(b, jat, 0, 7.8, 8, 4.0, 2.2, 3.6, lego.blue)
    stud(b, jat(0, 10.0, 8), 0.9, 0.8, lego.yellow)
  }

  // Medieval yellow & gray LEGO watchtowers and striped jousting pavilions lining the approach!
  for (const [d, side, isYellow, h] of [
    [1765, -1, true, 24],
    [1835, 1, false, 26],
    [1948, -1, false, 28],
    [1940, 1, true, 28],
    [2018, -1, true, 30],
    [2012, 1, false, 30],
  ] as Array<[number, number, boolean, number]>) {
    const wp = b.shore(side, d, 26, 12)
    if (overlaps(wp, 24)) continue
    reserve(wp, 28)
    const wy = brickIsland(b, bricks, wp, 32, 26, 6.5, side * 0.18, lego.green, lego.tan)
    castleWatchtower(b, bricks, add(wp, 0, wy, 0), side * 0.2, h, isYellow)
    // Striped LEGO jousting tent, glowing castle torch & emerald brick pines beside each watchtower!
    const tentAt = basis(add(wp, side * 10, wy, 6), side * 0.3)
    brickBox(b, tentAt, 0, 0, 0, 6.4, 4.4, 6.4, isYellow ? lego.red : lego.blue)
    brickBox(b, tentAt, 0, 4.4, 0, 5.0, 2.2, 5.0, lego.yellow)
    brickBox(b, tentAt, 0, 6.6, 0, 2.6, 1.8, 2.6, isYellow ? lego.red : lego.blue)
    stud(b, tentAt(0, 8.4, 0), 0.7, 0.7, lego.yellow)
    brickBox(b, tentAt, -5.2, 0, 4.2, 1.2, 4.2, 1.2, lego.darkGray)
    b.glow.box(tentAt(-5.2, 4.2, 4.2), 1.4, 1.6, 1.4, lego.glowOrange)
    brickTree(b, add(wp, -side * 11, wy, -5), 1.35, 'pine')
  }

  // Grand Classic Yellow & Gray LEGO Fortress Castle + Brick Dragon beyond the Finish!
  grandBrickCastleFinale(b, bricks)

  // Flush Zone 4 hero landmarks before continuous 3-band horizon ring.
  b.section()
  bricks.flush(b)

  // ===========================================================================
  // CONTINUOUS 3-BAND LEGO HORIZON DEPTH (d = -80 to end + 260)
  // Guarantees ZERO empty-ocean voids from high jumps, low sections, or portrait!
  // ===========================================================================
  const looseColors = [lego.red, lego.yellow, lego.blue, lego.green, lego.orange]
  for (let row = 0, d = -80; d <= b.end + 250; d += 76, row++) {
    const nearFinish = d >= b.end + 35
    for (const side of [-1, 1]) {
      // Band 2 (Mid-ground, extra 58 - 108 m): Stepped studded LEGO baseplate islands,
      // blocky brick pine groves, scattered brick houses, and giant playful 2x4 bricks!
      if (!nearFinish) {
        const mW = b.rand(36, 54)
        const mD = b.rand(28, 42)
        const mH = b.rand(9, 20)
        const mp = b.shore(side, d + b.rand(-18, 18), Math.max(mW, mD) * 0.65, b.rand(58, 108))
        if (!overlaps(mp, Math.max(mW, mD) * 0.6)) {
          reserve(mp, Math.max(mW, mD) * 0.55)
          const topCol = d > 1180 && d < 1780 ? (side > 0 ? lego.lightGray : lego.tan) : lego.green
          const my = brickIsland(b, bricks, mp, mW, mD, mH, b.rand(-0.35, 0.35), topCol, topCol === lego.lightGray ? lego.darkGray : lego.tan)
          if (row % 3 === 0) {
            for (let t = 0; t < 3; t++) {
              brickTree(b, radial(add(mp, 0, my, 0), b.rand(6, 13), 0, t * 2.1 + row), b.rand(1.2, 1.7), t % 2 === 0 ? 'pine' : 'broad')
            }
          } else if (row % 3 === 1) {
            giantLooseBrick(b, add(mp, 0, my, 0), b.rand(-0.5, 0.5), b.rand(4.2, 5.8), looseColors[(row + (side > 0 ? 2 : 0)) % looseColors.length])
          } else {
            const tile = d > 1780 ? (row % 2 === 0 ? 12 : 13) : (6 + (row % 3))
            bricks.modularHouse(b, basis(add(mp, 0, my, 0), b.rand(-0.3, 0.3)), 14, 12, b.rand(14, 22), tile, looseColors[row % 3], lego.white, undefined, row % 2 === 0 ? 'gable' : 'stepped')
          }
        }
      }

      // Band 3 (Far Horizon, extra 155 - 265 m): Tall stepped LEGO brick mountain ranges!
      const fW = b.rand(62, 92)
      const fD = b.rand(52, 76)
      const fH = b.rand(62, 128)
      const fp = b.shore(side, d + b.rand(-28, 28), fW * 0.62, b.rand(155, 265))
      if (!overlaps(fp, fW * 0.52)) {
        const mStyle = d > 1180 && d < 1780 ? (side > 0 ? 1 : 2) : (row + (side > 0 ? 1 : 0)) % 3
        brickMountain(b, fp, fW, fD, fH, b.rand(-0.4, 0.4), mStyle)
      }
    }

    if (row === 14) {
      b.section()
      bricks.flush(b)
    }
  }

  // Final flush for all remaining brick atlas facades.
  bricks.flush(b)
}

export const brickBayWorld: MapWorld = {
  palette: brickBayPalette,
  fogDensity: 0.0020,
  shadowOffset: [-185, 250, -120],
  sky: { peak: 0.16 },
  water: {
    reflections: false,
    custom: buildToyBrickSea,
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
    sunScatter: 0.24,
    vignette: 0.08,
    warmShadow: 0.20,
  },
  surfaceFinish: applyAbsPlasticFinish,
  buildScenery: buildBrickBayScenery,
}
