import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, BackSide, Float32BufferAttribute,
  Mesh, MeshLambertMaterial, RepeatWrapping, ShaderMaterial, SRGBColorSpace,
  UniformsLib, UniformsUtils, Vector3, type Texture,
} from 'three'
import {
  createCanvasAtlas, roofTiles, shutterLouvers, stoneCourses, stuccoWash, woodPlanks,
  type AtlasRng,
} from '../../world/env/atlas'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type { GraphicsConfig, Palette } from '../../world/types'

export type At = (x: number, y: number, z: number) => P

export interface AnimeCelOptions {
  palette: Palette
  graphics?: GraphicsConfig
  grain?: Texture
  surfaceKey?: string
  surfaceFragment?: string
}

// Sharp, vibrant 3-band Genshin-inspired anime cel-shaded Lambert lighting:
// sunlit golden-cream highlight, luminous saturated midtone, and clean cool-periwinkle shadow.
const animeCelLambertPars = /* glsl */`
varying vec3 vViewPosition;
uniform float uWrapDiffuse;
uniform float uWarmShadow;
uniform vec3 uShadowBounce;
uniform vec3 uShadowTint;

struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};

void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float rawNL = dot( geometryNormal, directLight.direction );
	float wrap = uWrapDiffuse;
	float ndl = saturate( ( rawNL + wrap ) / ( 1.0 + wrap ) );
	// Crisp 3-band anime cel ramp with tight anti-aliased steps.
	float bandMid = smoothstep( 0.28, 0.34, ndl );
	float bandHi = smoothstep( 0.70, 0.76, ndl );
	float toon = 0.44 + 0.38 * bandMid + 0.30 * bandHi;
	float lit = mix( ndl, toon, 0.90 );
	vec3 shadowColor = mix( uShadowTint, vec3( 1.0 ), bandMid );
	vec3 irradiance = lit * shadowColor * directLight.color;
	float back = saturate( 1.0 - saturate( rawNL * 1.3 + 0.22 ) );
	vec3 bounce = uShadowBounce * back * uWarmShadow * directLight.color * 0.42;
	reflectedLight.directDiffuse += ( irradiance + bounce ) * BRDF_Lambert( material.diffuseColor );
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`

// Apply unmistakable Genshin-style 3-band anime cel-shading, crisp golden sunlit
// Fresnel rim highlights, grazing dark-ink contour darkening, and sky scatter.
export function applyAnimeCelLighting(material: MeshLambertMaterial, opts: AnimeCelOptions) {
  const { palette, graphics, grain, surfaceKey, surfaceFragment } = opts
  const wrapDiffuse = graphics?.wrapDiffuse ?? 0.44
  const aoStrength = graphics?.aoStrength ?? 0.20
  const sunScatter = graphics?.sunScatter ?? 0.36
  const warmShadow = graphics?.warmShadow ?? 0.28
  const sun = new Vector3(palette.azimuth, palette.elevation, -1).normalize()

  const bounceColor = new Color(palette.horizon).lerp(new Color(palette.light), 0.44)
  const skyFillColor = new Color(palette.zenith).lerp(new Color(palette.horizon), 0.52)
  const scatterColor = new Color(palette.light).lerp(new Color(palette.horizon), 0.36)
  const shadowTint = new Color(0x7c97dc)
  const rimColor = new Color(0xfff7d6)
  const inkColor = new Color(0x182238)

  const hasSurface = Boolean(surfaceFragment && grain)
  const cacheKey = `windvale-anime-cel2-${hasSurface ? (surfaceKey ?? 'surf') : 'plain'}`
  material.userData.storybook = true
  material.customProgramCacheKey = () => cacheKey
  material.onBeforeCompile = shader => {
    shader.uniforms.uWrapDiffuse = { value: wrapDiffuse }
    shader.uniforms.uAoStrength = { value: aoStrength }
    shader.uniforms.uSunScatter = { value: sunScatter }
    shader.uniforms.uWarmShadow = { value: warmShadow }
    shader.uniforms.uSunDir = { value: sun }
    shader.uniforms.uShadowBounce = { value: bounceColor }
    shader.uniforms.uShadowTint = { value: shadowTint }
    shader.uniforms.uSkyFillColor = { value: skyFillColor }
    shader.uniforms.uSunScatterColor = { value: scatterColor }
    shader.uniforms.uRimColor = { value: rimColor }
    shader.uniforms.uInkColor = { value: inkColor }
    if (hasSurface && grain) shader.uniforms.surfaceNoise = { value: grain }

    let vert = 'varying vec3 vCelWorldPos;\nvarying vec3 vCelNormal;\n' + shader.vertexShader
    vert = vert.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      vec3 celLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        celLocalNormal = mat3( instanceMatrix ) * celLocalNormal;
      #endif
      vCelNormal = normalize( mat3( modelMatrix ) * celLocalNormal );`,
    )
    vert = vert.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 celWorldPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        celWorldPos = instanceMatrix * celWorldPos;
      #endif
      vCelWorldPos = ( modelMatrix * celWorldPos ).xyz;`,
    )
    shader.vertexShader = vert

    let frag =
      'varying vec3 vCelWorldPos;\n' +
      'varying vec3 vCelNormal;\n' +
      'uniform float uAoStrength;\n' +
      'uniform float uSunScatter;\n' +
      'uniform vec3 uSunDir;\n' +
      'uniform vec3 uSkyFillColor;\n' +
      'uniform vec3 uSunScatterColor;\n' +
      'uniform vec3 uRimColor;\n' +
      'uniform vec3 uInkColor;\n' +
      (hasSurface ? 'uniform sampler2D surfaceNoise;\n' : '') +
      shader.fragmentShader

    frag = frag.replace('#include <lights_lambert_pars_fragment>', animeCelLambertPars)

    if (hasSurface && surfaceFragment) {
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 pos = vCelWorldPos;
          float nearView = 1.0 - smoothstep(46.0, 195.0, length(pos - cameraPosition));
          if (nearView > 0.0) {
            vec2 uvRock = pos.xz + pos.y * vec2(0.28, 0.82);
            float coarse = texture2D(surfaceNoise, uvRock * 0.0009).r;
            float fine = texture2D(surfaceNoise, uvRock * 0.0078).r;
            vec3 color = diffuseColor.rgb;
            ${surfaceFragment}
            color *= 1.0 + 0.075 * (fine - 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, color, nearView);
          }
        }`,
      )
    }

    // Grounded height AO, crisp sunlit anime Fresnel rim, and dark-ink silhouette edge accent.
    frag = frag.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        vec3 celN = length( vCelNormal ) > 1e-5 ? normalize( vCelNormal ) : vec3( 0.0, 1.0, 0.0 );
        if ( !gl_FrontFacing ) celN = -celN;
        float celHeightAO = exp( -max( 0.0, vCelWorldPos.y ) * 0.42 );
        float celSlopeAO = 1.0 - smoothstep( -0.22, 0.55, celN.y );
        float celAO = 1.0 - uAoStrength * ( celHeightAO * 0.60 + celSlopeAO * 0.40 );
        reflectedLight.indirectDiffuse *= clamp( celAO, 0.66, 1.0 );
        reflectedLight.directDiffuse *= mix( 1.0, clamp( celAO, 0.78, 1.0 ), 0.42 );
        float celSkyFill = smoothstep( -0.05, 0.88, celN.y ) * 0.18;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSkyFillColor * celSkyFill;
        vec3 celV = normalize( cameraPosition - vCelWorldPos );
        float ndv = max( dot( celN, celV ), 0.0 );
        float fres = 1.0 - ndv;
        float fres2 = fres * fres;
        float sunSide = smoothstep( -0.10, 0.58, dot( celN, uSunDir ) * 0.6 + celN.y * 0.5 );
        float rim = smoothstep( 0.46, 0.72, fres2 * fres ) * sunSide * 0.34;
        reflectedLight.directDiffuse += diffuseColor.rgb * uRimColor * rim;
        // Crisp anime ink contour darkening along grazing non-sun edges.
        float distCam = length( vCelWorldPos - cameraPosition );
        float inkEdge = ( 1.0 - smoothstep( 0.08, 0.22, ndv ) ) * ( 1.0 - smoothstep( 130.0, 260.0, distCam ) ) * ( 1.0 - sunSide * 0.55 );
        reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, uInkColor * 0.35, inkEdge * 0.55 );
        reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, uInkColor * 0.25, inkEdge * 0.55 );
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
          vec3 celViewDir = normalize( vCelWorldPos - cameraPosition );
          float celDot = max( dot( celViewDir, uSunDir ), 0.0 );
          float celDot2 = celDot * celDot;
          float celSunGlow = celDot2 * celDot2;
          vec3 celScatter = linearToOutputTexel( vec4( uSunScatterColor, 1.0 ) ).rgb;
          vec3 celFogCol = mix( fogColor, celScatter, celSunGlow * uSunScatter );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, celFogCol, fogFactor );
        }
      #endif`,
    )

    shader.fragmentShader = frag
  }
}

// Create a shared BackSide inverted-hull anime/sticker ink-outline ShaderMaterial.
// Distance-scaled extrusion keeps lines crisp (~2 px) up close and mid-range, then
// tapers smoothly to 0 beyond 280 m so distant silhouettes never bloat.
export function createInkOutlineMaterial(thickness = 1.0, inkHex = 0x161f34): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uInkColor: { value: new Color(inkHex) },
      uThickness: { value: thickness },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float uThickness;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float dist = length(wp.xyz - cameraPosition);
        float fade = 1.0 - smoothstep(190.0, 320.0, dist);
        float width = clamp(dist * 0.0052, 0.085, 0.54) * uThickness * fade;
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        wp.xyz += wn * width;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
}

// Build a seamless smooth-normal inverted-hull ink-outline twin for any non-indexed triangle mesh.
// Averaging normals across quantized shared positions prevents gaps at sharp roof & wall corners!
export function makeInkOutlineMesh(sourceGeo: BufferGeometry, outlineMat: ShaderMaterial, name: string): Mesh {
  const posAttr = sourceGeo.getAttribute('position')
  const count = posAttr.count
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)

  // Accumulate area-weighted face normals at welded vertex positions for continuous corners.
  const acc = new Map<string, [number, number, number]>()
  const keys = new Array<string>(count)
  for (let i = 0; i < count; i += 3) {
    const ax = posAttr.getX(i), ay = posAttr.getY(i), az = posAttr.getZ(i)
    const bx = posAttr.getX(i + 1), by = posAttr.getY(i + 1), bz = posAttr.getZ(i + 1)
    const cx = posAttr.getX(i + 2), cy = posAttr.getY(i + 2), cz = posAttr.getZ(i + 2)
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az
    const nx = e1y * e2z - e1z * e2y
    const ny = e1z * e2x - e1x * e2z
    const nz = e1x * e2y - e1y * e2x
    const verts: [number, number, number][] = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]]
    for (let k = 0; k < 3; k++) {
      const idx = i + k
      const [vx, vy, vz] = verts[k]
      positions[idx * 3] = vx
      positions[idx * 3 + 1] = vy
      positions[idx * 3 + 2] = vz
      colors[idx * 3] = 0.09
      colors[idx * 3 + 1] = 0.12
      colors[idx * 3 + 2] = 0.21
      const key = `${Math.round(vx * 16)},${Math.round(vy * 16)},${Math.round(vz * 16)}`
      keys[idx] = key
      let sum = acc.get(key)
      if (!sum) {
        sum = [0, 0, 0]
        acc.set(key, sum)
      }
      sum[0] += nx
      sum[1] += ny
      sum[2] += nz
    }
  }
  for (let i = 0; i < count; i++) {
    const sum = acc.get(keys[i])!
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1
    normals[i * 3] = sum[0] / len
    normals[i * 3 + 1] = sum[1] / len
    normals[i * 3 + 2] = sum[2] / len
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('normal', new BufferAttribute(normals, 3))
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  const mesh = new Mesh(geo, outlineMat)
  mesh.name = name
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.userData.noShadow = true
  return mesh
}

function drawArchedWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  shutterHex: string | null,
  flowerbox: boolean,
  rand: AtlasRng,
) {
  const r = w * 0.5
  const trace = (pad: number) => {
    ctx.beginPath()
    ctx.moveTo(cx - r - pad, y + h + pad)
    ctx.lineTo(cx - r - pad, y + r)
    ctx.arc(cx, y + r, r + pad, Math.PI, Math.PI * 2)
    ctx.lineTo(cx + r + pad, y + h + pad)
    ctx.closePath()
  }

  // Crisp anime dark-ink surround + cream stone frame.
  ctx.fillStyle = '#1b2438'
  trace(5.5)
  ctx.fill()
  ctx.fillStyle = '#fff9ec'
  trace(3.2)
  ctx.fill()

  ctx.save()
  trace(0)
  ctx.clip()
  const g = ctx.createLinearGradient(cx, y, cx, y + h)
  if (lit) {
    g.addColorStop(0, '#fff9d2')
    g.addColorStop(0.5, '#ffcb62')
    g.addColorStop(1, '#e07b32')
  } else {
    g.addColorStop(0, '#58c4eb')
    g.addColorStop(0.5, '#2d76ab')
    g.addColorStop(1, '#1a3c63')
  }
  ctx.fillStyle = g
  ctx.fillRect(cx - r - 2, y - 2, w + 4, h + 4)

  ctx.strokeStyle = '#1e273a'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(cx, y)
  ctx.lineTo(cx, y + h)
  ctx.moveTo(cx - r, y + h * 0.52)
  ctx.lineTo(cx + r, y + h * 0.52)
  ctx.stroke()
  ctx.fillStyle = lit ? 'rgba(255,255,244,0.42)' : 'rgba(226,252,255,0.34)'
  ctx.beginPath()
  ctx.moveTo(cx - r + 4, y + h * 0.14)
  ctx.lineTo(cx - r + 14, y + h * 0.14)
  ctx.lineTo(cx - r + 5, y + h * 0.66)
  ctx.lineTo(cx - r + 1, y + h * 0.66)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  if (shutterHex) {
    const sw = w * 0.36
    ctx.fillStyle = '#1b2438'
    ctx.fillRect(cx - r - sw - 6, y + r * 0.55 - 2, sw + 4, h - r * 0.55 + 4)
    ctx.fillRect(cx + r + 2, y + r * 0.55 - 2, sw + 4, h - r * 0.55 + 4)
    shutterLouvers(ctx, cx - r - sw - 4, y + r * 0.55, sw, h - r * 0.55, shutterHex, 7)
    shutterLouvers(ctx, cx + r + 4, y + r * 0.55, sw, h - r * 0.55, shutterHex, 7)
  }

  ctx.fillStyle = '#1b2438'
  ctx.fillRect(cx - r - 7, y + h - 1, w + 14, 9)
  ctx.fillStyle = '#fff5e0'
  ctx.fillRect(cx - r - 5, y + h + 1, w + 10, 5)
  if (flowerbox) {
    ctx.fillStyle = '#6e4024'
    ctx.fillRect(cx - r - 3, y + h - 8, w + 6, 10)
    for (let i = 0; i < 12; i++) {
      const fx = cx - r + rand(0, w)
      const fy = y + h - 9 - rand(0, 9)
      ctx.fillStyle = i % 3 === 0 ? '#ff5258' : i % 3 === 1 ? '#ffd65c' : '#3ac46a'
      ctx.beginPath()
      ctx.arc(fx, fy, rand(3, 5.4), 0, TAU)
      ctx.fill()
    }
  }
}

function drawHalfTimberFacade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  baseHex: string,
  shutterHex: string | null,
  litBias: number,
  awning: boolean,
  rand: AtlasRng,
) {
  stuccoWash(ctx, x, y, s, s, baseHex, rand, 32)
  stoneCourses(ctx, x, y + s * 0.80, s, s * 0.20, 3, 6, '#dfd6c4', '#384052', rand)

  // Crisp anime cel eave drop-shadow band.
  ctx.fillStyle = 'rgba(30,44,78,0.24)'
  ctx.fillRect(x, y, s, s * 0.085)

  // Hand-inked Mondstadt walnut-oak half-timber beams & diagonal braces.
  const ink = '#1c2438'
  const beam = '#6b4328'
  for (const ry of [0.02, 0.44, 0.78]) {
    ctx.fillStyle = ink
    ctx.fillRect(x, y + s * ry - 2, s, s * 0.036 + 4)
    ctx.fillStyle = beam
    ctx.fillRect(x, y + s * ry, s, s * 0.036)
  }
  for (const rx of [0.02, 0.34, 0.64, 0.945]) {
    ctx.fillStyle = ink
    ctx.fillRect(x + s * rx - 2, y, s * 0.036 + 4, s * 0.80)
    ctx.fillStyle = beam
    ctx.fillRect(x + s * rx, y, s * 0.036, s * 0.80)
  }
  ctx.strokeStyle = ink
  ctx.lineWidth = s * 0.032
  ctx.beginPath()
  for (const bx of [0.04, 0.66]) {
    ctx.moveTo(x + s * bx, y + s * 0.44)
    ctx.lineTo(x + s * (bx + 0.14), y + s * 0.28)
    ctx.moveTo(x + s * (bx + 0.29), y + s * 0.44)
    ctx.lineTo(x + s * (bx + 0.15), y + s * 0.28)
  }
  ctx.stroke()
  ctx.strokeStyle = beam
  ctx.lineWidth = s * 0.020
  ctx.stroke()

  for (const cx of [0.20, 0.50, 0.80]) {
    drawArchedWindow(ctx, x + s * cx, y + s * 0.11, s * 0.14, s * 0.25, rand() < litBias, shutterHex, true, rand)
  }

  if (awning) {
    const stripes = 12
    const sw = s / stripes
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1e95ab' : '#fff7e6'
      ctx.fillRect(x + i * sw, y + s * 0.47, sw, s * 0.11)
      ctx.strokeStyle = ink
      ctx.lineWidth = 2
      ctx.strokeRect(x + i * sw, y + s * 0.47, sw, s * 0.11)
      ctx.fillStyle = i % 2 === 0 ? '#146d80' : '#e6d8be'
      ctx.beginPath()
      ctx.arc(x + (i + 0.5) * sw, y + s * 0.58, sw * 0.5, 0, Math.PI)
      ctx.fill()
    }
    for (const cx of [0.22, 0.78]) {
      drawArchedWindow(ctx, x + s * cx, y + s * 0.62, s * 0.16, s * 0.19, true, null, false, rand)
    }
    ctx.fillStyle = '#4e2e1b'
    ctx.beginPath()
    ctx.arc(x + s * 0.50, y + s * 0.71, s * 0.09, Math.PI, TAU)
    ctx.lineTo(x + s * 0.59, y + s * 0.99)
    ctx.lineTo(x + s * 0.41, y + s * 0.99)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#1b2438'
    ctx.lineWidth = 3.5
    ctx.stroke()
  } else {
    for (const cx of [0.20, 0.50, 0.80]) {
      drawArchedWindow(ctx, x + s * cx, y + s * 0.51, s * 0.14, s * 0.22, rand() < litBias, shutterHex, rand() > 0.35, rand)
    }
  }
}

function drawGothicLancetTile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rose: boolean, rand: AtlasRng) {
  stoneCourses(ctx, x, y, s, s, 12, 6, '#f6efe0', '#5b6274', rand)
  ctx.fillStyle = '#e6b84c'
  ctx.fillRect(x, y + s * 0.04, s, s * 0.028)
  ctx.fillRect(x, y + s * 0.90, s, s * 0.030)
  ctx.fillStyle = '#1c2538'
  ctx.fillRect(x, y + s * 0.068, s, 2.5)
  ctx.fillRect(x, y + s * 0.895, s, 2.5)

  if (rose) {
    const cx = x + s * 0.5, cy = y + s * 0.46, R = s * 0.34
    ctx.fillStyle = '#1a2338'
    ctx.beginPath(); ctx.arc(cx, cy, R + 14, 0, TAU); ctx.fill()
    ctx.fillStyle = '#faf3e4'
    ctx.beginPath(); ctx.arc(cx, cy, R + 9, 0, TAU); ctx.fill()
    const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R)
    bg.addColorStop(0, '#fff9c4')
    bg.addColorStop(0.45, '#5cf0e8')
    bg.addColorStop(0.82, '#227ac0')
    bg.addColorStop(1, '#193b6b')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill()
    const petals = 12
    for (let i = 0; i < petals; i++) {
      const a = i * TAU / petals
      const px = cx + Math.cos(a) * R * 0.62
      const py = cy + Math.sin(a) * R * 0.62
      ctx.fillStyle = i % 3 === 0 ? '#78fff2' : i % 3 === 1 ? '#ffe278' : '#58b8ff'
      ctx.beginPath()
      ctx.ellipse(px, py, R * 0.24, R * 0.11, a, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#1b253a'
      ctx.lineWidth = 3.6
      ctx.stroke()
    }
    ctx.strokeStyle = '#1b253a'
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.34, 0, TAU); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke()
  } else {
    for (const cx of [x + s * 0.28, x + s * 0.72]) {
      const w = s * 0.26, h = s * 0.72, top = y + s * 0.13
      const trace = (pad: number) => {
        ctx.beginPath()
        ctx.moveTo(cx - w * 0.5 - pad, top + h + pad)
        ctx.lineTo(cx - w * 0.5 - pad, top + w * 0.72)
        ctx.quadraticCurveTo(cx - w * 0.38, top + w * 0.12, cx, top - pad)
        ctx.quadraticCurveTo(cx + w * 0.38, top + w * 0.12, cx + w * 0.5 + pad, top + w * 0.72)
        ctx.lineTo(cx + w * 0.5 + pad, top + h + pad)
        ctx.closePath()
      }
      ctx.fillStyle = '#1c2438'
      trace(9)
      ctx.fill()
      ctx.fillStyle = '#fff9ec'
      trace(5)
      ctx.fill()
      ctx.save()
      trace(0)
      ctx.clip()
      const lg = ctx.createLinearGradient(cx, top, cx, top + h)
      lg.addColorStop(0, '#c6fff9')
      lg.addColorStop(0.45, '#4ed8dc')
      lg.addColorStop(0.78, '#2872b0')
      lg.addColorStop(1, '#ffdd7a')
      ctx.fillStyle = lg
      ctx.fillRect(cx - w * 0.6, top - 4, w * 1.2, h + 8)
      ctx.strokeStyle = '#1c263b'
      ctx.lineWidth = 3.4
      ctx.beginPath()
      ctx.moveTo(cx, top); ctx.lineTo(cx, top + h)
      for (let k = 1; k <= 4; k++) {
        ctx.moveTo(cx - w * 0.5, top + h * (k / 5))
        ctx.lineTo(cx + w * 0.5, top + h * (k / 5))
      }
      ctx.stroke()
      ctx.restore()
    }
  }
}

function drawRuneRuinTile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fluted: boolean, rand: AtlasRng) {
  stoneCourses(ctx, x, y, s, s, fluted ? 6 : 8, fluted ? 8 : 5, '#ede6d6', '#5c6472', rand)
  const moss = ctx.createLinearGradient(x, y + s * 0.65, x, y + s)
  moss.addColorStop(0, 'rgba(68,162,92,0)')
  moss.addColorStop(1, 'rgba(54,152,82,0.52)')
  ctx.fillStyle = moss
  ctx.fillRect(x, y + s * 0.65, s, s * 0.35)

  const cy = y + s * 0.48
  ctx.strokeStyle = 'rgba(72,248,234,0.58)'
  ctx.lineWidth = 11
  ctx.beginPath()
  ctx.moveTo(x + s * 0.06, cy)
  ctx.lineTo(x + s * 0.94, cy)
  ctx.stroke()
  for (const fx of [0.22, 0.50, 0.78]) {
    const rx = x + s * fx
    ctx.strokeStyle = 'rgba(64,244,228,0.65)'
    ctx.lineWidth = 8.5
    ctx.beginPath()
    ctx.arc(rx, cy, s * 0.09, 0, Math.PI * 1.5)
    ctx.stroke()
    ctx.strokeStyle = '#dcfffc'
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.arc(rx, cy, s * 0.09, 0, Math.PI * 1.5)
    ctx.stroke()
  }
}

function paintAnemoAtlas() {
  return createCanvasAtlas(70188, (ctx, x, y, s, idx, rand) => {
    if (idx === 0) {
      drawHalfTimberFacade(ctx, x, y, s, '#fcf5e5', '#1d8294', 0.40, false, rand)
    } else if (idx === 1) {
      drawHalfTimberFacade(ctx, x, y, s, '#f8ebd4', '#286494', 0.88, false, rand)
    } else if (idx === 2) {
      drawHalfTimberFacade(ctx, x, y, s, '#faf2e3', '#b8423a', 0.50, false, rand)
    } else if (idx === 3) {
      drawHalfTimberFacade(ctx, x, y, s, '#f6e7cf', null, 0.82, true, rand)
    } else if (idx === 4) {
      // Vibrant Mondstadt turquoise-teal anime slate roof tiles with crisp ink lines.
      roofTiles(ctx, x, y, s, s, 12, 10, '#229bb5', '#14384f', rand)
      ctx.fillStyle = 'rgba(138,252,246,0.18)'
      for (let r = 0; r < 12; r++) ctx.fillRect(x, y + r * (s / 12) + 1.5, s, 2.5)
    } else if (idx === 5) {
      // Royal cobalt-sapphire cathedral slate roof tiles with gilded cornice trim.
      roofTiles(ctx, x, y, s, s, 12, 10, '#2968b2', '#12294d', rand)
      ctx.fillStyle = '#f2c554'
      ctx.fillRect(x, y + s * 0.86, s, s * 0.045)
    } else if (idx === 6) {
      drawGothicLancetTile(ctx, x, y, s, false, rand)
    } else if (idx === 7) {
      drawGothicLancetTile(ctx, x, y, s, true, rand)
    } else if (idx === 8) {
      // Carved ivory cathedral & citadel stone wall with pointed ink-lined blind arcade.
      stoneCourses(ctx, x, y, s, s, 10, 5, '#f6efe2', '#646c7e', rand)
      ctx.strokeStyle = '#253147'
      ctx.lineWidth = 4
      for (const cx of [0.25, 0.75]) {
        ctx.beginPath()
        ctx.moveTo(x + s * (cx - 0.16), y + s * 0.88)
        ctx.lineTo(x + s * (cx - 0.16), y + s * 0.28)
        ctx.quadraticCurveTo(x + s * cx, y + s * 0.08, x + s * (cx + 0.16), y + s * 0.28)
        ctx.lineTo(x + s * (cx + 0.16), y + s * 0.88)
        ctx.stroke()
      }
      ctx.fillStyle = '#eab94f'
      ctx.fillRect(x, y + s * 0.05, s, s * 0.028)
    } else if (idx === 9) {
      drawRuneRuinTile(ctx, x, y, s, false, rand)
    } else if (idx === 10) {
      drawRuneRuinTile(ctx, x, y, s, true, rand)
    } else if (idx === 11) {
      // Liyue vermilion lacquer & gilded carved lattice pavilion wall.
      stuccoWash(ctx, x, y, s, s, '#f7ecd8', rand, 24)
      ctx.fillStyle = '#b9362c'
      for (const rx of [0.02, 0.33, 0.64, 0.93]) ctx.fillRect(x + s * rx, y, s * 0.05, s)
      ctx.fillRect(x, y + s * 0.02, s, s * 0.06)
      ctx.fillRect(x, y + s * 0.72, s, s * 0.28)
      ctx.strokeStyle = '#1e2436'
      ctx.lineWidth = 3.5
      ctx.strokeRect(x + 4, y + 4, s - 8, s - 8)
      for (const cx of [0.20, 0.50, 0.80]) {
        drawArchedWindow(ctx, x + s * cx, y + s * 0.16, s * 0.17, s * 0.44, true, null, false, rand)
      }
      ctx.fillStyle = '#f2c24e'
      ctx.fillRect(x, y + s * 0.08, s, s * 0.024)
      ctx.fillRect(x, y + s * 0.70, s, s * 0.024)
    } else if (idx === 12) {
      // Timber windmill wall with warm honey-oak planks and bold ink-lined X-lattice.
      woodPlanks(ctx, x, y, s, s, 10, '#996a40', '#2a1d18', rand)
      ctx.strokeStyle = '#1c2438'
      ctx.lineWidth = 14
      ctx.strokeRect(x + 8, y + 8, s - 16, s - 16)
      ctx.beginPath()
      ctx.moveTo(x + 10, y + 10); ctx.lineTo(x + s - 10, y + s - 10)
      ctx.moveTo(x + s - 10, y + 10); ctx.lineTo(x + 10, y + s - 10)
      ctx.stroke()
      ctx.strokeStyle = '#5c3a22'
      ctx.lineWidth = 8
      ctx.stroke()
      drawArchedWindow(ctx, x + s * 0.5, y + s * 0.32, s * 0.20, s * 0.30, true, null, false, rand)
    } else if (idx === 13) {
      // Dressed Mondstadt city rampart & lakeside quay limestone blocks with moss base.
      stoneCourses(ctx, x, y, s, s, 8, 5, '#e6dfd0', '#4d576a', rand)
      const water = ctx.createLinearGradient(x, y + s * 0.72, x, y + s)
      water.addColorStop(0, 'rgba(32,142,138,0)')
      water.addColorStop(1, 'rgba(22,110,118,0.44)')
      ctx.fillStyle = water
      ctx.fillRect(x, y + s * 0.72, s, s * 0.28)
    } else if (idx === 14) {
      // Liyue jade-emerald glazed ceramic pavilion roof tiles with golden ridge trim.
      roofTiles(ctx, x, y, s, s, 12, 10, '#1e9a7e', '#0f423d', rand)
      ctx.fillStyle = '#f5ca54'
      ctx.fillRect(x, y + s * 0.88, s, s * 0.05)
    } else {
      // Iconic Mondstadt warm terracotta-coral scalloped roof tiles!
      roofTiles(ctx, x, y, s, s, 12, 10, '#d8663e', '#59241b', rand)
      ctx.fillStyle = 'rgba(255,222,168,0.18)'
      for (let r = 0; r < 12; r++) ctx.fillRect(x, y + r * (s / 12) + 1.5, s, 2.5)
    }
  })
}

// Tileable vibrant painterly anime grass texture for the continuous sculpted valley mesh.
export function paintAnimeMeadowGround(): Texture | null {
  if (typeof document === 'undefined') return null
  const tex = createCanvasAtlas(70199, (ctx, x, y, s, _idx, rand) => {
    ctx.fillStyle = '#68c85e'
    ctx.fillRect(x, y, s, s)
    for (let i = 0; i < 180; i++) {
      const px = x + rand(0, s), py = y + rand(0, s)
      const r = rand(s * 0.04, s * 0.14)
      ctx.fillStyle = i % 3 === 0 ? 'rgba(164,238,108,0.26)' : i % 3 === 1 ? 'rgba(42,148,84,0.20)' : 'rgba(226,248,128,0.18)'
      ctx.beginPath()
      ctx.ellipse(px, py, r, r * 0.50, rand(0, Math.PI), 0, TAU)
      ctx.fill()
    }
    for (let i = 0; i < 620; i++) {
      const gx = x + rand(0, s), gy = y + rand(0, s)
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(190,250,132,0.34)' : 'rgba(34,116,74,0.28)'
      ctx.lineWidth = rand(1.6, 3.6)
      ctx.beginPath()
      ctx.moveTo(gx, gy)
      ctx.lineTo(gx + rand(-8, 8), gy - rand(10, 22))
      ctx.stroke()
    }
  }, { grid: 1, size: 512, anisotropy: 4 })
  if (!tex) return null
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.colorSpace = SRGBColorSpace
  return tex
}

// Batched anime fantasy architecture builder sharing a single 1536x1536 atlas
// and automatically emitting crisp smooth-normal BackSide sticker ink outlines!
export class AnemoAtlas {
  private material: MeshLambertMaterial
  private outlineMat: ShaderMaterial
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  constructor(palette: Palette, graphics?: GraphicsConfig, outlineMat?: ShaderMaterial) {
    this.material = new MeshLambertMaterial({
      map: typeof document === 'undefined' ? null : paintAnemoAtlas(),
      vertexColors: true,
      side: DoubleSide,
    })
    applyAnimeCelLighting(this.material, { palette, graphics })
    this.outlineMat = outlineMat ?? createInkOutlineMaterial(1.0)
  }

  quadTile(tile: number, a: P, b: P, c: P, d: P, bottom = 0.92, top = 1.06) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const u0 = (col + 0.014) / 4
    const u1 = (col + 0.986) / 4
    const v1 = 1 - (row + 0.014) / 4
    const v0 = 1 - (row + 0.986) / 4
    const push = (p: P, u: number, v: number, shade: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push(u, v)
      this.rgb.push(shade, shade, shade)
    }
    push(a, u0, v0, bottom)
    push(b, u1, v0, bottom)
    push(c, u1, v1, top)
    push(a, u0, v0, bottom)
    push(c, u1, v1, top)
    push(d, u0, v1, top)
  }

  triTile(tile: number, a: P, b: P, c: P, bottom = 0.94, top = 1.08) {
    const col = tile % 4
    const row = Math.floor(tile / 4)
    const u0 = (col + 0.014) / 4
    const u1 = (col + 0.986) / 4
    const uM = (u0 + u1) * 0.5
    const v1 = 1 - (row + 0.014) / 4
    const v0 = 1 - (row + 0.986) / 4
    const push = (p: P, u: number, v: number, shade: number) => {
      this.xyz.push(p[0], p[1], p[2])
      this.uv.push(u, v)
      this.rgb.push(shade, shade, shade)
    }
    push(a, u0, v0, bottom)
    push(b, u1, v0, bottom)
    push(c, uM, v1, top)
  }

  block(at: At, x: number, y: number, z: number, w: number, h: number, d: number, wallTile: number, topTile = 13) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(x - hw, y, z + hd), f1 = at(x + hw, y, z + hd)
    const b1 = at(x + hw, y, z - hd), b0 = at(x - hw, y, z - hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(wallTile, f0, f1, up(f1), up(f0), 0.90, 1.06)
    this.quadTile(wallTile, b1, b0, up(b0), up(b1), 0.86, 1.02)
    this.quadTile(wallTile, f1, b1, up(b1), up(f1), 0.88, 1.04)
    this.quadTile(wallTile, b0, f0, up(f0), up(b0), 0.84, 1.00)
    this.quadTile(topTile, up(f0), up(f1), up(b1), up(b0), 1.04, 1.08)
  }

  // Mondstadt half-timbered cottage/townhouse with overhanging pitched roof & optional dormer gable.
  house(at: At, w: number, d: number, h: number, wallTile: number, roofRise: number, roofTile = 4, hip = false) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(-hw, 0, hd), f1 = at(hw, 0, hd)
    const b1 = at(hw, 0, -hd), b0 = at(-hw, 0, -hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(wallTile, f0, f1, up(f1), up(f0), 0.90, 1.06)
    this.quadTile(wallTile, b1, b0, up(b0), up(b1), 0.86, 1.02)
    this.quadTile(wallTile, f1, b1, up(b1), up(f1), 0.88, 1.04)
    this.quadTile(wallTile, b0, f0, up(f0), up(b0), 0.84, 1.00)

    const ehx = hw + 1.25, ehz = hd + 1.25
    const rInset = hip ? Math.max(1.2, hw * 0.34) : ehx
    const rL = at(-rInset, h + roofRise, 0)
    const rR = at(rInset, h + roofRise, 0)
    const eF0 = at(-ehx, h - 0.4, ehz), eF1 = at(ehx, h - 0.4, ehz)
    const eB1 = at(ehx, h - 0.4, -ehz), eB0 = at(-ehx, h - 0.4, -ehz)

    this.quadTile(roofTile, eF0, eF1, rR, rL, 0.98, 1.14)
    this.quadTile(roofTile, eB1, eB0, rL, rR, 0.88, 1.06)
    if (hip) {
      this.triTile(roofTile, eF1, eB1, rR, 0.92, 1.10)
      this.triTile(roofTile, eB0, eF0, rL, 0.86, 1.04)
    } else {
      this.triTile(wallTile, up(f1), up(b1), rR, 0.92, 1.06)
      this.triTile(wallTile, up(b0), up(f0), rL, 0.88, 1.02)
    }
  }

  // Liyue curved-eave jade-and-vermilion hillside pavilion with double-tiered sweeping roofs!
  jadePavilion(p: P, radius: number, h: number) {
    const segs = 6
    const eaveY1 = h * 0.52
    const eaveY2 = h
    const apex = add(p, 0, h + radius * 0.72, 0)
    for (let i = 0; i < segs; i++) {
      const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
      const w0 = radial(p, radius * 0.74, 0, a0), w1 = radial(p, radius * 0.74, 0, a1)
      const t0 = radial(p, radius * 0.74, eaveY2, a0), t1 = radial(p, radius * 0.74, eaveY2, a1)
      this.quadTile(11, w0, w1, t1, t0, 0.92, 1.08)

      // Lower sweeping jade-glazed upturned eave skirt.
      const lIn0 = radial(p, radius * 0.76, eaveY1 + 2.2, a0), lIn1 = radial(p, radius * 0.76, eaveY1 + 2.2, a1)
      const lOut0 = radial(p, radius * 1.28, eaveY1 - 0.2, a0), lOut1 = radial(p, radius * 1.28, eaveY1 - 0.2, a1)
      const lTip0 = radial(p, radius * 1.44, eaveY1 + 0.8, a0), lTip1 = radial(p, radius * 1.44, eaveY1 + 0.8, a1)
      this.quadTile(14, lOut0, lOut1, lIn1, lIn0, 0.96, 1.12)
      this.quadTile(14, lTip0, lTip1, lOut1, lOut0, 1.02, 1.16)

      // Upper sweeping curved jade pagoda roof rising to golden apex.
      const uOut0 = radial(p, radius * 1.18, eaveY2 - 0.2, a0), uOut1 = radial(p, radius * 1.18, eaveY2 - 0.2, a1)
      const uTip0 = radial(p, radius * 1.34, eaveY2 + 0.85, a0), uTip1 = radial(p, radius * 1.34, eaveY2 + 0.85, a1)
      const uMid0 = radial(p, radius * 0.56, eaveY2 + radius * 0.34, a0), uMid1 = radial(p, radius * 0.56, eaveY2 + radius * 0.34, a1)
      this.quadTile(14, uTip0, uTip1, uOut1, uOut0, 1.02, 1.16)
      this.quadTile(14, uOut0, uOut1, uMid1, uMid0, 0.96, 1.12)
      this.triTile(14, uMid0, uMid1, apex, 1.02, 1.18)
    }
  }

  // Octagonal fantasy turret or cathedral bell-tower topped with a steep scalloped spire.
  tower(p: P, radius: number, h: number, wallTile: number, roofTile: number, spireH: number) {
    const segs = 8
    const apex = add(p, 0, h + spireH, 0)
    for (let i = 0; i < segs; i++) {
      const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
      const b0 = radial(p, radius, 0, a0), b1 = radial(p, radius, 0, a1)
      const t0 = radial(p, radius * 0.94, h, a0), t1 = radial(p, radius * 0.94, h, a1)
      this.quadTile(wallTile, b0, b1, t1, t0, 0.88, 1.06)
      const e0 = radial(p, radius * 1.18, h - 0.4, a0)
      const e1 = radial(p, radius * 1.18, h - 0.4, a1)
      this.triTile(roofTile, e0, e1, apex, 0.96, 1.16)
    }
  }

  // Tall Gothic cathedral nave or transept section with lancet walls and rose gable.
  cathedralWall(at: At, w: number, h: number, d: number, roseFront: boolean, roofTile = 5) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(-hw, 0, hd), f1 = at(hw, 0, hd)
    const b1 = at(hw, 0, -hd), b0 = at(-hw, 0, -hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(roseFront ? 7 : 6, f0, f1, up(f1), up(f0), 0.94, 1.12)
    this.quadTile(6, b1, b0, up(b0), up(b1), 0.88, 1.04)
    this.quadTile(6, f1, b1, up(b1), up(f1), 0.90, 1.08)
    this.quadTile(6, b0, f0, up(f0), up(b0), 0.88, 1.04)

    const rise = w * 0.48
    const rF = at(0, h + rise, hd + 1.2), rB = at(0, h + rise, -hd - 1.2)
    const eL0 = at(-hw - 1.4, h - 0.4, hd + 1.2), eL1 = at(-hw - 1.4, h - 0.4, -hd - 1.2)
    const eR0 = at(hw + 1.4, h - 0.4, hd + 1.2), eR1 = at(hw + 1.4, h - 0.4, -hd - 1.2)
    this.quadTile(roofTile, eR0, eR1, rB, rF, 0.96, 1.16)
    this.quadTile(roofTile, eL1, eL0, rF, rB, 0.90, 1.10)
    this.triTile(8, up(f0), up(f1), rF, 0.98, 1.14)
    this.triTile(8, up(b1), up(b0), rB, 0.90, 1.06)
  }

  flush(b: Landscape, withOutline = true) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Windvale architecture'
    b.group.add(mesh)
    if (withOutline) {
      b.group.add(makeInkOutlineMesh(geo, this.outlineMat, 'Windvale architecture ink'))
    }
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
