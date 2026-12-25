import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, Vector3, type Texture,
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

// Soft 3-band anime cel-shaded Lambert lighting (sunlit crown, luminous midtone,
// cool periwinkle-lavender shadow) with warm horizon bounce so shadows stay clean.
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
	// Painterly 3-band anime cel ramp with soft anti-aliased transitions.
	float bandMid = smoothstep( 0.22, 0.34, ndl );
	float bandHi = smoothstep( 0.66, 0.78, ndl );
	float toon = 0.38 + 0.38 * bandMid + 0.30 * bandHi;
	// Blend slightly with continuous wrap so curved cliffs and domes keep smooth volume.
	float lit = mix( ndl, toon, 0.64 );
	vec3 shadowColor = mix( uShadowTint, vec3( 1.0 ), bandMid );
	vec3 irradiance = lit * shadowColor * directLight.color;
	float back = saturate( 1.0 - saturate( rawNL * 1.3 + 0.22 ) );
	vec3 bounce = uShadowBounce * back * uWarmShadow * directLight.color * 0.44;
	reflectedLight.directDiffuse += ( irradiance + bounce ) * BRDF_Lambert( material.diffuseColor );
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`

// Apply cohesive Genshin-inspired anime cel-shading, subtle sunlit rim highlights,
// grounded contact AO, and golden-azure aerial scatter to any MeshLambertMaterial.
// Node-safe (shader strings compile only when a WebGL context renders the material).
export function applyAnimeCelLighting(material: MeshLambertMaterial, opts: AnimeCelOptions) {
  const { palette, graphics, grain, surfaceKey, surfaceFragment } = opts
  const wrapDiffuse = graphics?.wrapDiffuse ?? 0.46
  const aoStrength = graphics?.aoStrength ?? 0.24
  const sunScatter = graphics?.sunScatter ?? 0.38
  const warmShadow = graphics?.warmShadow ?? 0.28
  const sun = new Vector3(palette.azimuth, palette.elevation, -1).normalize()

  const bounceColor = new Color(palette.horizon).lerp(new Color(palette.light), 0.42)
  const skyFillColor = new Color(palette.zenith).lerp(new Color(palette.horizon), 0.5)
  const scatterColor = new Color(palette.light).lerp(new Color(palette.horizon), 0.34)
  const shadowTint = new Color(0x889ed8)
  const rimColor = new Color(0xfff5d4)

  const hasSurface = Boolean(surfaceFragment && grain)
  const cacheKey = `windvale-cel-${hasSurface ? (surfaceKey ?? 'surf') : 'plain'}`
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
      (hasSurface ? 'uniform sampler2D surfaceNoise;\n' : '') +
      shader.fragmentShader

    frag = frag.replace('#include <lights_lambert_pars_fragment>', animeCelLambertPars)

    if (hasSurface && surfaceFragment) {
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 pos = vCelWorldPos;
          float nearView = 1.0 - smoothstep(42.0, 185.0, length(pos - cameraPosition));
          if (nearView > 0.0) {
            vec2 uvRock = pos.xz + pos.y * vec2(0.28, 0.82);
            float coarse = texture2D(surfaceNoise, uvRock * 0.0009).r;
            float fine = texture2D(surfaceNoise, uvRock * 0.0078).r;
            vec3 color = diffuseColor.rgb;
            ${surfaceFragment}
            color *= 1.0 + 0.085 * (fine - 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, color, nearView);
          }
        }`,
      )
    }

    // Grounded height/slope AO, cool sky fill, and crisp sunlit anime Fresnel rim glow.
    frag = frag.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        vec3 celN = length( vCelNormal ) > 1e-5 ? normalize( vCelNormal ) : vec3( 0.0, 1.0, 0.0 );
        if ( !gl_FrontFacing ) celN = -celN;
        float celHeightAO = exp( -max( 0.0, vCelWorldPos.y ) * 0.40 );
        float celSlopeAO = 1.0 - smoothstep( -0.22, 0.55, celN.y );
        float celAO = 1.0 - uAoStrength * ( celHeightAO * 0.62 + celSlopeAO * 0.38 );
        reflectedLight.indirectDiffuse *= clamp( celAO, 0.62, 1.0 );
        reflectedLight.directDiffuse *= mix( 1.0, clamp( celAO, 0.76, 1.0 ), 0.48 );
        float celSkyFill = smoothstep( -0.05, 0.88, celN.y ) * 0.16;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSkyFillColor * celSkyFill;
        vec3 celV = normalize( cameraPosition - vCelWorldPos );
        float fres = 1.0 - max( dot( celN, celV ), 0.0 );
        float fres2 = fres * fres;
        float sunSide = smoothstep( -0.15, 0.65, dot( celN, uSunDir ) * 0.6 + celN.y * 0.5 );
        float rim = smoothstep( 0.34, 0.82, fres2 * fres ) * sunSide * 0.22;
        reflectedLight.directDiffuse += diffuseColor.rgb * uRimColor * rim;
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

  // Soft cast shadow & carved cream stone surround.
  ctx.fillStyle = 'rgba(32,42,64,0.28)'
  trace(5.5)
  ctx.fill()
  ctx.fillStyle = '#fff8ea'
  trace(3.5)
  ctx.fill()

  ctx.save()
  trace(0)
  ctx.clip()
  const g = ctx.createLinearGradient(cx, y, cx, y + h)
  if (lit) {
    g.addColorStop(0, '#fff7cc')
    g.addColorStop(0.5, '#ffca66')
    g.addColorStop(1, '#d97834')
  } else {
    g.addColorStop(0, '#4bb3d8')
    g.addColorStop(0.5, '#2b6a94')
    g.addColorStop(1, '#1a3a5c')
  }
  ctx.fillStyle = g
  ctx.fillRect(cx - r - 2, y - 2, w + 4, h + 4)

  // Leaded diamond muntins and bright anime specular glint.
  ctx.strokeStyle = lit ? '#59361e' : '#e6f6ff'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(cx, y)
  ctx.lineTo(cx, y + h)
  ctx.moveTo(cx - r, y + h * 0.52)
  ctx.lineTo(cx + r, y + h * 0.52)
  ctx.stroke()
  ctx.fillStyle = lit ? 'rgba(255,255,240,0.34)' : 'rgba(220,250,255,0.26)'
  ctx.beginPath()
  ctx.moveTo(cx - r + 4, y + h * 0.16)
  ctx.lineTo(cx - r + 13, y + h * 0.16)
  ctx.lineTo(cx - r + 5, y + h * 0.65)
  ctx.lineTo(cx - r + 1, y + h * 0.65)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  if (shutterHex) {
    const sw = w * 0.34
    shutterLouvers(ctx, cx - r - sw - 4, y + r * 0.55, sw, h - r * 0.55, shutterHex, 7)
    shutterLouvers(ctx, cx + r + 4, y + r * 0.55, sw, h - r * 0.55, shutterHex, 7)
  }

  // Carved stone sill + vibrant geranium flowerbox.
  ctx.fillStyle = '#fff5e0'
  ctx.fillRect(cx - r - 6, y + h, w + 12, 6)
  ctx.fillStyle = 'rgba(28,38,58,0.26)'
  ctx.fillRect(cx - r - 6, y + h + 6, w + 12, 3.5)
  if (flowerbox) {
    ctx.fillStyle = '#754628'
    ctx.fillRect(cx - r - 3, y + h - 8, w + 6, 10)
    for (let i = 0; i < 12; i++) {
      const fx = cx - r + rand(0, w)
      const fy = y + h - 9 - rand(0, 9)
      ctx.fillStyle = i % 3 === 0 ? '#ff595e' : i % 3 === 1 ? '#ffd166' : '#3cb371'
      ctx.beginPath()
      ctx.arc(fx, fy, rand(3, 5.2), 0, TAU)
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
  stuccoWash(ctx, x, y, s, s, baseHex, rand, 36)
  // Dressed limestone foundation plinth at the base.
  stoneCourses(ctx, x, y + s * 0.80, s, s * 0.20, 3, 6, '#d9d0be', '#8d8678', rand)
  // Warm eaves drop shadow at top.
  const eave = ctx.createLinearGradient(x, y, x, y + s * 0.12)
  eave.addColorStop(0, 'rgba(24,38,62,0.34)')
  eave.addColorStop(1, 'rgba(24,38,62,0)')
  ctx.fillStyle = eave
  ctx.fillRect(x, y, s, s * 0.12)

  // Mondstadt dark walnut-oak half-timber beams & diagonal braces.
  const beam = '#593924'
  const beamHi = 'rgba(255,232,194,0.16)'
  ctx.fillStyle = beam
  for (const ry of [0.02, 0.44, 0.78]) {
    ctx.fillRect(x, y + s * ry, s, s * 0.036)
    ctx.fillStyle = beamHi
    ctx.fillRect(x, y + s * ry, s, s * 0.008)
    ctx.fillStyle = beam
  }
  for (const rx of [0.02, 0.34, 0.64, 0.95]) {
    ctx.fillRect(x + s * rx, y, s * 0.034, s * 0.80)
  }
  // Diagonal timber knee-braces in upper bays.
  ctx.strokeStyle = beam
  ctx.lineWidth = s * 0.024
  ctx.beginPath()
  for (const bx of [0.04, 0.66]) {
    ctx.moveTo(x + s * bx, y + s * 0.44)
    ctx.lineTo(x + s * (bx + 0.14), y + s * 0.28)
    ctx.moveTo(x + s * (bx + 0.29), y + s * 0.44)
    ctx.lineTo(x + s * (bx + 0.15), y + s * 0.28)
  }
  ctx.stroke()

  // Upper floor arched windows.
  for (const cx of [0.20, 0.50, 0.80]) {
    drawArchedWindow(ctx, x + s * cx, y + s * 0.11, s * 0.14, s * 0.25, rand() < litBias, shutterHex, true, rand)
  }

  // Ground floor windows or lakeside market awning + arched entry.
  if (awning) {
    const stripes = 12
    const sw = s / stripes
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d8fa3' : '#fff6e4'
      ctx.fillRect(x + i * sw, y + s * 0.47, sw, s * 0.11)
      ctx.fillStyle = i % 2 === 0 ? '#146b7d' : '#e6d8be'
      ctx.beginPath()
      ctx.arc(x + (i + 0.5) * sw, y + s * 0.58, sw * 0.5, 0, Math.PI)
      ctx.fill()
    }
    for (const cx of [0.22, 0.78]) {
      drawArchedWindow(ctx, x + s * cx, y + s * 0.62, s * 0.16, s * 0.19, true, null, false, rand)
    }
    // Arched oak tavern door at center.
    ctx.fillStyle = '#4e2e1b'
    ctx.beginPath()
    ctx.arc(x + s * 0.50, y + s * 0.71, s * 0.09, Math.PI, TAU)
    ctx.lineTo(x + s * 0.59, y + s * 0.99)
    ctx.lineTo(x + s * 0.41, y + s * 0.99)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#d9a44b'
    ctx.lineWidth = 3
    ctx.stroke()
  } else {
    for (const cx of [0.20, 0.50, 0.80]) {
      drawArchedWindow(ctx, x + s * cx, y + s * 0.51, s * 0.14, s * 0.22, rand() < litBias, shutterHex, rand() > 0.4, rand)
    }
  }
}

function drawGothicLancetTile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rose: boolean, rand: AtlasRng) {
  stoneCourses(ctx, x, y, s, s, 12, 6, '#f2ead9', '#b8ae9c', rand)
  // Golden cathedral stringcourses.
  ctx.fillStyle = '#dfb04c'
  ctx.fillRect(x, y + s * 0.04, s, s * 0.024)
  ctx.fillRect(x, y + s * 0.90, s, s * 0.028)

  if (rose) {
    // Grand circular Gothic stained-glass rose window with glowing turquoise/gold petals.
    const cx = x + s * 0.5, cy = y + s * 0.46, R = s * 0.34
    ctx.fillStyle = 'rgba(26,38,62,0.32)'
    ctx.beginPath(); ctx.arc(cx, cy + 4, R + 12, 0, TAU); ctx.fill()
    ctx.fillStyle = '#faf3e4'
    ctx.beginPath(); ctx.arc(cx, cy, R + 10, 0, TAU); ctx.fill()
    const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R)
    bg.addColorStop(0, '#fff7c2')
    bg.addColorStop(0.45, '#5ce6e2')
    bg.addColorStop(0.82, '#2379b8')
    bg.addColorStop(1, '#193b6b')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill()

    // 12 stained-glass petals and golden-stone tracery spokes.
    const petals = 12
    for (let i = 0; i < petals; i++) {
      const a = i * TAU / petals
      const px = cx + Math.cos(a) * R * 0.62
      const py = cy + Math.sin(a) * R * 0.62
      ctx.fillStyle = i % 3 === 0 ? '#78fff2' : i % 3 === 1 ? '#ffe078' : '#58b4ff'
      ctx.beginPath()
      ctx.ellipse(px, py, R * 0.24, R * 0.11, a, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#24344d'
      ctx.lineWidth = 3.2
      ctx.stroke()
    }
    ctx.strokeStyle = '#efe5cf'
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.34, 0, TAU); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke()
  } else {
    // Twin tall pointed Gothic lancet windows with luminous aqua-gold stained glass.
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
      ctx.fillStyle = '#fff8ea'
      trace(6)
      ctx.fill()
      ctx.save()
      trace(0)
      ctx.clip()
      const lg = ctx.createLinearGradient(cx, top, cx, top + h)
      lg.addColorStop(0, '#c2fff8')
      lg.addColorStop(0.45, '#4ed4d8')
      lg.addColorStop(0.78, '#286fa8')
      lg.addColorStop(1, '#ffd97a')
      ctx.fillStyle = lg
      ctx.fillRect(cx - w * 0.6, top - 4, w * 1.2, h + 8)
      ctx.strokeStyle = '#23364f'
      ctx.lineWidth = 3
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
  stoneCourses(ctx, x, y, s, s, fluted ? 6 : 8, fluted ? 8 : 5, '#e8e2d2', '#9c988c', rand)
  // Soft emerald moss washes creeping up from the base.
  const moss = ctx.createLinearGradient(x, y + s * 0.62, x, y + s)
  moss.addColorStop(0, 'rgba(64,142,88,0)')
  moss.addColorStop(1, 'rgba(54,132,78,0.48)')
  ctx.fillStyle = moss
  ctx.fillRect(x, y + s * 0.62, s, s * 0.38)

  // Luminous carved cyan Anemo wind-swirl runes along the central stone frieze.
  const cy = y + s * 0.48
  ctx.strokeStyle = 'rgba(72,245,230,0.45)'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.moveTo(x + s * 0.06, cy)
  ctx.lineTo(x + s * 0.94, cy)
  ctx.stroke()

  for (const fx of [0.22, 0.50, 0.78]) {
    const rx = x + s * fx
    ctx.strokeStyle = 'rgba(64,242,226,0.55)'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(rx, cy, s * 0.09, 0, Math.PI * 1.5)
    ctx.stroke()
    ctx.strokeStyle = '#d4fffb'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.arc(rx, cy, s * 0.09, 0, Math.PI * 1.5)
    ctx.stroke()
    ctx.fillStyle = '#d4fffb'
    ctx.beginPath()
    ctx.arc(rx, cy, s * 0.025, 0, TAU)
    ctx.fill()
  }
}

function paintAnemoAtlas() {
  return createCanvasAtlas(70123, (ctx, x, y, s, idx, rand) => {
    if (idx === 0) {
      drawHalfTimberFacade(ctx, x, y, s, '#faf3e2', '#1d7a8a', 0.35, false, rand)
    } else if (idx === 1) {
      drawHalfTimberFacade(ctx, x, y, s, '#f4e7d0', '#2a608a', 0.85, false, rand)
    } else if (idx === 2) {
      drawHalfTimberFacade(ctx, x, y, s, '#f7efe1', '#8e3b36', 0.45, false, rand)
    } else if (idx === 3) {
      drawHalfTimberFacade(ctx, x, y, s, '#f3e5cd', null, 0.78, true, rand)
    } else if (idx === 4) {
      // Vibrant turquoise-teal Mondstadt anime slate shingles.
      roofTiles(ctx, x, y, s, s, 12, 10, '#1f8ea6', '#104e63', rand)
      ctx.fillStyle = 'rgba(130,248,242,0.14)'
      for (let r = 0; r < 12; r++) ctx.fillRect(x, y + r * (s / 12) + 1.5, s, 2.5)
    } else if (idx === 5) {
      // Deep royal cobalt-sapphire cathedral spire roof tiles.
      roofTiles(ctx, x, y, s, s, 12, 10, '#255fa0', '#13325c', rand)
      ctx.fillStyle = 'rgba(244,200,92,0.28)'
      ctx.fillRect(x, y + s * 0.86, s, s * 0.04)
    } else if (idx === 6) {
      drawGothicLancetTile(ctx, x, y, s, false, rand)
    } else if (idx === 7) {
      drawGothicLancetTile(ctx, x, y, s, true, rand)
    } else if (idx === 8) {
      // Carved ivory cathedral buttress masonry with blind pointed arcade.
      stoneCourses(ctx, x, y, s, s, 10, 5, '#f4ede0', '#bab09e', rand)
      ctx.strokeStyle = '#c9beaa'
      ctx.lineWidth = 4
      for (const cx of [0.25, 0.75]) {
        ctx.beginPath()
        ctx.moveTo(x + s * (cx - 0.16), y + s * 0.88)
        ctx.lineTo(x + s * (cx - 0.16), y + s * 0.28)
        ctx.quadraticCurveTo(x + s * cx, y + s * 0.08, x + s * (cx + 0.16), y + s * 0.28)
        ctx.lineTo(x + s * (cx + 0.16), y + s * 0.88)
        ctx.stroke()
      }
      ctx.fillStyle = '#e0b34f'
      ctx.fillRect(x, y + s * 0.05, s, s * 0.025)
    } else if (idx === 9) {
      drawRuneRuinTile(ctx, x, y, s, false, rand)
    } else if (idx === 10) {
      drawRuneRuinTile(ctx, x, y, s, true, rand)
    } else if (idx === 11) {
      // Arched stone bridge & highland retaining wall masonry with moss veins.
      stoneCourses(ctx, x, y, s, s, 9, 6, '#e2dac9', '#8a8478', rand)
      const moss = ctx.createLinearGradient(x, y, x, y + s * 0.25)
      moss.addColorStop(0, 'rgba(62,150,86,0.45)')
      moss.addColorStop(1, 'rgba(62,150,86,0)')
      ctx.fillStyle = moss
      ctx.fillRect(x, y, s, s * 0.25)
    } else if (idx === 12) {
      // Timber windmill wall with warm honey-oak planks and X-lattice framing.
      woodPlanks(ctx, x, y, s, s, 10, '#8f623c', '#452b18', rand)
      ctx.strokeStyle = '#4e2f1b'
      ctx.lineWidth = 10
      ctx.strokeRect(x + 8, y + 8, s - 16, s - 16)
      ctx.beginPath()
      ctx.moveTo(x + 10, y + 10); ctx.lineTo(x + s - 10, y + s - 10)
      ctx.moveTo(x + s - 10, y + 10); ctx.lineTo(x + 10, y + s - 10)
      ctx.stroke()
      drawArchedWindow(ctx, x + s * 0.5, y + s * 0.32, s * 0.20, s * 0.30, true, null, false, rand)
    } else if (idx === 13) {
      // Pale granite lakeside seawall & bridge pier masonry.
      stoneCourses(ctx, x, y, s, s, 8, 5, '#d8d5cc', '#7b8288', rand)
      const water = ctx.createLinearGradient(x, y + s * 0.72, x, y + s)
      water.addColorStop(0, 'rgba(32,126,128,0)')
      water.addColorStop(1, 'rgba(22,94,104,0.42)')
      ctx.fillStyle = water
      ctx.fillRect(x, y + s * 0.72, s, s * 0.28)
    } else if (idx === 14) {
      // Painterly anime emerald meadow grass strokes with dandelion specks.
      ctx.fillStyle = '#5bb85a'
      ctx.fillRect(x, y, s, s)
      for (let i = 0; i < 420; i++) {
        const gx = x + rand(0, s), gy = y + rand(0, s)
        ctx.strokeStyle = i % 3 === 0 ? '#7ce06c' : i % 3 === 1 ? '#3e9654' : '#a8ee78'
        ctx.lineWidth = rand(2, 4.5)
        ctx.beginPath()
        ctx.moveTo(gx, gy)
        ctx.quadraticCurveTo(gx + rand(-6, 6), gy - rand(8, 18), gx + rand(-10, 10), gy - rand(14, 26))
        ctx.stroke()
      }
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#fffbe6' : i % 3 === 1 ? '#ffec84' : '#7ae8ff'
        ctx.beginPath()
        ctx.arc(x + rand(4, s - 4), y + rand(4, s - 4), rand(2, 3.8), 0, TAU)
        ctx.fill()
      }
    } else {
      // Sun-drenched ivory-and-cream plaza flagstones with emerald moss joints.
      stoneCourses(ctx, x, y, s, s, 8, 8, '#efe7d6', '#729c68', rand)
    }
  })
}

// Tileable painterly anime emerald grass texture for the continuous sculpted valley mesh.
export function paintAnimeMeadowGround(): Texture | null {
  if (typeof document === 'undefined') return null
  const tex = createCanvasAtlas(70199, (ctx, x, y, s, _idx, rand) => {
    ctx.fillStyle = '#6ec464'
    ctx.fillRect(x, y, s, s)
    // Broad sunlit painterly brush sweeps in cel-like emerald, mint, and warm chartreuse.
    for (let i = 0; i < 160; i++) {
      const px = x + rand(0, s), py = y + rand(0, s)
      const r = rand(s * 0.04, s * 0.14)
      ctx.fillStyle = i % 3 === 0 ? 'rgba(156,232,108,0.22)' : i % 3 === 1 ? 'rgba(46,144,82,0.18)' : 'rgba(218,244,126,0.16)'
      ctx.beginPath()
      ctx.ellipse(px, py, r, r * 0.52, rand(0, Math.PI), 0, TAU)
      ctx.fill()
    }
    for (let i = 0; i < 520; i++) {
      const gx = x + rand(0, s), gy = y + rand(0, s)
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(182,246,128,0.28)' : 'rgba(38,118,74,0.24)'
      ctx.lineWidth = rand(1.6, 3.4)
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

// Batched anime fantasy architecture builder sharing a single 1536x1536 painted atlas.
// All geometry and UVs are deterministic in Node; CanvasTexture is skipped when document is absent.
export class AnemoAtlas {
  private material: MeshLambertMaterial
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  constructor(palette: Palette, graphics?: GraphicsConfig) {
    this.material = new MeshLambertMaterial({
      map: typeof document === 'undefined' ? null : paintAnemoAtlas(),
      vertexColors: true,
      side: DoubleSide,
    })
    applyAnimeCelLighting(this.material, { palette, graphics })
  }

  quadTile(tile: number, a: P, b: P, c: P, d: P, bottom = 0.9, top = 1.06) {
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

  triTile(tile: number, a: P, b: P, c: P, bottom = 0.92, top = 1.08) {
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

  block(at: At, x: number, y: number, z: number, w: number, h: number, d: number, wallTile: number, topTile = 15) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(x - hw, y, z + hd), f1 = at(x + hw, y, z + hd)
    const b1 = at(x + hw, y, z - hd), b0 = at(x - hw, y, z - hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(wallTile, f0, f1, up(f1), up(f0), 0.88, 1.06)
    this.quadTile(wallTile, b1, b0, up(b0), up(b1), 0.84, 1.02)
    this.quadTile(wallTile, f1, b1, up(b1), up(f1), 0.86, 1.04)
    this.quadTile(wallTile, b0, f0, up(f0), up(b0), 0.82, 1.0)
    this.quadTile(topTile, up(f0), up(f1), up(b1), up(b0), 1.04, 1.08)
  }

  // Mondstadt half-timbered cottage/manor with overhanging turquoise or cobalt slate roof.
  house(at: At, w: number, d: number, h: number, wallTile: number, roofRise: number, roofTile = 4, hip = false) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(-hw, 0, hd), f1 = at(hw, 0, hd)
    const b1 = at(hw, 0, -hd), b0 = at(-hw, 0, -hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(wallTile, f0, f1, up(f1), up(f0), 0.88, 1.06)
    this.quadTile(wallTile, b1, b0, up(b0), up(b1), 0.84, 1.02)
    this.quadTile(wallTile, f1, b1, up(b1), up(f1), 0.86, 1.04)
    this.quadTile(wallTile, b0, f0, up(f0), up(b0), 0.82, 1.0)

    const ehx = hw + 1.15, ehz = hd + 1.15
    const rInset = hip ? Math.max(1.2, hw * 0.35) : ehx
    const rL = at(-rInset, h + roofRise, 0)
    const rR = at(rInset, h + roofRise, 0)
    const eF0 = at(-ehx, h - 0.35, ehz), eF1 = at(ehx, h - 0.35, ehz)
    const eB1 = at(ehx, h - 0.35, -ehz), eB0 = at(-ehx, h - 0.35, -ehz)

    this.quadTile(roofTile, eF0, eF1, rR, rL, 0.96, 1.14)
    this.quadTile(roofTile, eB1, eB0, rL, rR, 0.88, 1.06)
    if (hip) {
      this.triTile(roofTile, eF1, eB1, rR, 0.92, 1.1)
      this.triTile(roofTile, eB0, eF0, rL, 0.86, 1.04)
    } else {
      this.triTile(wallTile, up(f1), up(b1), rR, 0.92, 1.06)
      this.triTile(wallTile, up(b0), up(f0), rL, 0.88, 1.02)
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
      this.quadTile(wallTile, b0, b1, t1, t0, 0.86, 1.06)
      const e0 = radial(p, radius * 1.16, h - 0.4, a0)
      const e1 = radial(p, radius * 1.16, h - 0.4, a1)
      this.triTile(roofTile, e0, e1, apex, 0.94, 1.16)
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

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Windvale architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
