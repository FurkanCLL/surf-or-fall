import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial,
  Color, Vector3, type Texture,
} from 'three'
import {
  createCanvasAtlas, roofTiles, stoneCourses, stuccoWash, woodPlanks, type AtlasRng,
} from '../../world/env/atlas'
import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import type { GraphicsConfig, Palette } from '../../world/types'

export type At = (x: number, y: number, z: number) => P

export interface ClockworkLightingOptions {
  palette: Palette
  graphics?: GraphicsConfig
  grain?: Texture
  surfaceKey?: string
  surfaceFragment?: string
}

// Velvety storybook wrap-diffuse paired with warm burnished brass sheen on
// golden/copper surfaces while masonry stays softly matte.
const clockworkLambertPars = /* glsl */`
varying vec3 vViewPosition;
uniform float uWrapDiffuse;
uniform float uWarmShadow;
uniform vec3 uShadowBounce;

struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};

void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float rawNL = dot( geometryNormal, directLight.direction );
	float wrap = uWrapDiffuse;
	float dotNL = saturate( ( rawNL + wrap ) / ( 1.0 + wrap ) );
	dotNL = mix( dotNL, dotNL * dotNL, 0.22 * ( 1.0 - wrap ) );
	vec3 irradiance = dotNL * directLight.color;
	float back = saturate( 1.0 - saturate( rawNL * 1.32 + 0.18 ) );
	vec3 bounce = uShadowBounce * back * uWarmShadow * directLight.color * 0.44;
	// Subtle warm metallic glint on burnished brass/copper hues.
	vec3 halfVec = normalize( directLight.direction + geometryViewDir );
	float nh = saturate( dot( geometryNormal, halfVec ) );
	float nh2 = nh * nh;
	float nh4 = nh2 * nh2;
	float brassMask = smoothstep( 0.08, 0.34, material.diffuseColor.r - material.diffuseColor.b );
	vec3 sheen = directLight.color * ( nh4 * nh4 * nh2 ) * brassMask * 0.32;
	reflectedLight.directDiffuse += ( irradiance + bounce ) * BRDF_Lambert( material.diffuseColor ) + sheen * material.diffuseColor;
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`

// Apply warm burnished clockwork lighting, grounded AO, twilight sky fill, and
// guarded golden-rose sun-inscattering fog to any MeshLambertMaterial. Node-safe.
export function applyClockworkLighting(material: MeshLambertMaterial, opts: ClockworkLightingOptions) {
  const { palette, graphics, grain, surfaceKey, surfaceFragment } = opts
  const wrapDiffuse = graphics?.wrapDiffuse ?? 0.44
  const aoStrength = graphics?.aoStrength ?? 0.26
  const sunScatter = graphics?.sunScatter ?? 0.40
  const warmShadow = graphics?.warmShadow ?? 0.28
  const sun = new Vector3(palette.azimuth, palette.elevation, -1).normalize()

  const bounceColor = new Color(palette.horizon).lerp(new Color(palette.light), 0.38)
  const skyFillColor = new Color(palette.zenith).lerp(new Color(palette.horizon), 0.45)
  const scatterColor = new Color(palette.light).lerp(new Color(palette.horizon), 0.36)

  const hasSurface = Boolean(surfaceFragment && grain)
  const cacheKey = `clockwork-${hasSurface ? (surfaceKey ?? 'surf') : 'plain'}`
  material.userData.storybook = true
  material.customProgramCacheKey = () => cacheKey
  material.onBeforeCompile = shader => {
    shader.uniforms.uWrapDiffuse = { value: wrapDiffuse }
    shader.uniforms.uAoStrength = { value: aoStrength }
    shader.uniforms.uSunScatter = { value: sunScatter }
    shader.uniforms.uWarmShadow = { value: warmShadow }
    shader.uniforms.uSunDir = { value: sun }
    shader.uniforms.uShadowBounce = { value: bounceColor }
    shader.uniforms.uSkyFillColor = { value: skyFillColor }
    shader.uniforms.uSunScatterColor = { value: scatterColor }
    if (hasSurface && grain) shader.uniforms.surfaceNoise = { value: grain }

    let vert = 'varying vec3 vCwWorldPos;\nvarying vec3 vCwNormal;\n' + shader.vertexShader
    vert = vert.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      vec3 cwLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        cwLocalNormal = mat3( instanceMatrix ) * cwLocalNormal;
      #endif
      vCwNormal = normalize( mat3( modelMatrix ) * cwLocalNormal );`,
    )
    vert = vert.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 cwWorldPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        cwWorldPos = instanceMatrix * cwWorldPos;
      #endif
      vCwWorldPos = ( modelMatrix * cwWorldPos ).xyz;`,
    )
    shader.vertexShader = vert

    let frag =
      'varying vec3 vCwWorldPos;\n' +
      'varying vec3 vCwNormal;\n' +
      'uniform float uAoStrength;\n' +
      'uniform float uSunScatter;\n' +
      'uniform vec3 uSunDir;\n' +
      'uniform vec3 uSkyFillColor;\n' +
      'uniform vec3 uSunScatterColor;\n' +
      (hasSurface ? 'uniform sampler2D surfaceNoise;\n' : '') +
      shader.fragmentShader

    frag = frag.replace('#include <lights_lambert_pars_fragment>', clockworkLambertPars)

    if (hasSurface && surfaceFragment) {
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 pos = vCwWorldPos;
          float nearView = 1.0 - smoothstep(42.0, 185.0, length(pos - cameraPosition));
          if (nearView > 0.0) {
            vec2 uvRock = pos.xz + pos.y * vec2(0.32, 0.78);
            float coarse = texture2D(surfaceNoise, uvRock * 0.00095).r;
            float fine = texture2D(surfaceNoise, uvRock * 0.0082).r;
            vec3 color = diffuseColor.rgb;
            ${surfaceFragment}
            color *= 1.0 + 0.095 * (fine - 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, color, nearView);
          }
        }`,
      )
    }

    frag = frag.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        vec3 cwN = length( vCwNormal ) > 1e-5 ? normalize( vCwNormal ) : vec3( 0.0, 1.0, 0.0 );
        if ( !gl_FrontFacing ) cwN = -cwN;
        float cwHeightAO = exp( -max( 0.0, vCwWorldPos.y - 8.0 ) * 0.16 );
        float cwSlopeAO = 1.0 - smoothstep( -0.25, 0.55, cwN.y );
        float cwAO = 1.0 - uAoStrength * ( cwHeightAO * 0.52 + cwSlopeAO * 0.48 );
        reflectedLight.indirectDiffuse *= clamp( cwAO, 0.60, 1.0 );
        reflectedLight.directDiffuse *= mix( 1.0, clamp( cwAO, 0.74, 1.0 ), 0.50 );
        float cwSkyFill = smoothstep( -0.1, 0.85, cwN.y ) * 0.16;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSkyFillColor * cwSkyFill;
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
          vec3 cwViewDir = normalize( vCwWorldPos - cameraPosition );
          float cwDot = max( dot( cwViewDir, uSunDir ), 0.0 );
          float cwDot2 = cwDot * cwDot;
          float cwSunGlow = cwDot2 * cwDot2;
          vec3 cwScatter = linearToOutputTexel( vec4( uSunScatterColor, 1.0 ) ).rgb;
          vec3 cwFogCol = mix( fogColor, cwScatter, cwSunGlow * uSunScatter );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, cwFogCol, fogFactor );
        }
      #endif`,
    )

    shader.fragmentShader = frag
  }
}

function drawClockDial(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, cyan: boolean) {
  // Engraved bronze housing surround.
  ctx.fillStyle = cyan ? '#23344d' : '#3b2b20'
  ctx.fillRect(x, y, s, s)
  const cx = x + s * 0.5, cy = y + s * 0.5, R = s * 0.44

  // Outer burnished brass bezel with rivet studs.
  ctx.fillStyle = '#d49d3b'
  ctx.beginPath(); ctx.arc(cx, cy, R + 12, 0, TAU); ctx.fill()
  ctx.strokeStyle = '#6e4914'
  ctx.lineWidth = 4
  ctx.stroke()

  // Glowing enameled stained-glass dial face.
  const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R)
  if (cyan) {
    g.addColorStop(0, '#e8ffff')
    g.addColorStop(0.55, '#64e8ea')
    g.addColorStop(0.88, '#2382a8')
    g.addColorStop(1, '#184266')
  } else {
    g.addColorStop(0, '#fffce0')
    g.addColorStop(0.58, '#ffdc82')
    g.addColorStop(0.88, '#e3963c')
    g.addColorStop(1, '#8c4e1c')
  }
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill()

  // Concentric astrolabe rings and 12 radial hour markers.
  ctx.strokeStyle = cyan ? '#132d48' : '#3a2210'
  ctx.lineWidth = 3.5
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, 0, TAU); ctx.stroke()
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.64, 0, TAU); ctx.stroke()

  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  ctx.fillStyle = cyan ? '#0d2238' : '#2d180a'
  ctx.font = `bold ${Math.round(s * 0.068)}px Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12 - Math.PI * 0.5
    const tx = cx + Math.cos(a) * R * 0.75
    const ty = cy + Math.sin(a) * R * 0.75
    ctx.fillText(numerals[i], tx, ty)
    ctx.lineWidth = i % 3 === 0 ? 4 : 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * R * 0.87, cy + Math.sin(a) * R * 0.87)
    ctx.lineTo(cx + Math.cos(a) * R * 0.98, cy + Math.sin(a) * R * 0.98)
    ctx.stroke()
  }

  // Ornate pierced brass clock hands pointing cleanly at 10:10.
  const drawHand = (ang: number, len: number, width: number) => {
    ctx.strokeStyle = cyan ? '#f5c852' : '#261408'
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - Math.cos(ang) * R * 0.14, cy - Math.sin(ang) * R * 0.14)
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len)
    ctx.stroke()
  }
  drawHand(-Math.PI * 0.82, R * 0.48, 8)
  drawHand(-Math.PI * 0.18, R * 0.68, 5.5)
  ctx.fillStyle = '#f5c852'
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.09, 0, TAU); ctx.fill()
}

function drawObservatoryWindow(
  ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, h: number, cyan: boolean,
) {
  const r = w * 0.5
  const trace = (pad: number) => {
    ctx.beginPath()
    ctx.moveTo(cx - r - pad, y + h + pad)
    ctx.lineTo(cx - r - pad, y + r)
    ctx.arc(cx, y + r, r + pad, Math.PI, TAU)
    ctx.lineTo(cx + r + pad, y + h + pad)
    ctx.closePath()
  }
  ctx.fillStyle = '#c89236'
  trace(5)
  ctx.fill()
  ctx.save()
  trace(0)
  ctx.clip()
  const g = ctx.createLinearGradient(cx, y, cx, y + h)
  if (cyan) {
    g.addColorStop(0, '#c6ffff')
    g.addColorStop(0.55, '#46cfd6')
    g.addColorStop(1, '#1c6382')
  } else {
    g.addColorStop(0, '#fff5c2')
    g.addColorStop(0.55, '#ffbe58')
    g.addColorStop(1, '#c96b24')
  }
  ctx.fillStyle = g
  ctx.fillRect(cx - r - 2, y - 2, w + 4, h + 4)
  ctx.strokeStyle = '#3a2414'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(cx, y); ctx.lineTo(cx, y + h)
  ctx.moveTo(cx - r, y + h * 0.38); ctx.lineTo(cx + r, y + h * 0.38)
  ctx.moveTo(cx - r, y + h * 0.70); ctx.lineTo(cx + r, y + h * 0.70)
  ctx.stroke()
  ctx.restore()
}

function drawRivetedPlate(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, copper: boolean, rand: AtlasRng) {
  const g = ctx.createLinearGradient(x, y, x + s, y + s)
  if (copper) {
    g.addColorStop(0, '#c8734b')
    g.addColorStop(0.5, '#a85a38')
    g.addColorStop(1, '#783c26')
  } else {
    g.addColorStop(0, '#e8bc5c')
    g.addColorStop(0.5, '#c99334')
    g.addColorStop(1, '#8c611c')
  }
  ctx.fillStyle = g
  ctx.fillRect(x, y, s, s)

  // Engraved paneling seams & corner rivets.
  ctx.strokeStyle = 'rgba(42,24,10,0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(x + 12, y + 12, s - 24, s - 24)
  ctx.beginPath()
  ctx.moveTo(x + s * 0.5, y + 12); ctx.lineTo(x + s * 0.5, y + s - 12)
  ctx.moveTo(x + 12, y + s * 0.5); ctx.lineTo(x + s - 12, y + s * 0.5)
  ctx.stroke()

  // Engraved compass filigree circle at center.
  ctx.strokeStyle = 'rgba(255,244,200,0.34)'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.24, 0, TAU); ctx.stroke()
  ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.16, 0, TAU); ctx.stroke()

  for (let i = 0; i < 8; i++) {
    const t = 22 + i * ((s - 44) / 7)
    for (const [rx, ry] of [[x + t, y + 22], [x + t, y + s - 22], [x + 22, y + t], [x + s - 22, y + t]]) {
      ctx.fillStyle = 'rgba(255,238,185,0.55)'
      ctx.beginPath(); ctx.arc(rx, ry, 4, 0, TAU); ctx.fill()
      ctx.fillStyle = 'rgba(38,20,8,0.45)'
      ctx.beginPath(); ctx.arc(rx + 1.2, ry + 1.2, 2.2, 0, TAU); ctx.fill()
    }
  }
  // Subtle patina speckles.
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = copper ? 'rgba(56,148,132,0.12)' : 'rgba(255,248,210,0.08)'
    ctx.beginPath(); ctx.arc(x + rand(0, s), y + rand(0, s), rand(4, 16), 0, TAU); ctx.fill()
  }
}

function paintBrassAtlas() {
  return createCanvasAtlas(70341, (ctx, x, y, s, idx, rand: AtlasRng) => {
    if (idx === 0) {
      // Victorian honey-sandstone astronomical observatory masonry with candlelit arches.
      stoneCourses(ctx, x, y, s, s, 10, 6, '#e0cfa8', '#988260', rand)
      ctx.fillStyle = '#c8963e'
      ctx.fillRect(x, y + s * 0.04, s, s * 0.025)
      ctx.fillRect(x, y + s * 0.48, s, s * 0.022)
      ctx.fillRect(x, y + s * 0.90, s, s * 0.028)
      for (const cx of [0.22, 0.50, 0.78]) {
        drawObservatoryWindow(ctx, x + s * cx, y + s * 0.12, s * 0.17, s * 0.29, false)
        drawObservatoryWindow(ctx, x + s * cx, y + s * 0.55, s * 0.17, s * 0.28, false)
      }
    } else if (idx === 1) {
      // Dark mahogany & riveted brass watchmaker guild workshop facade.
      woodPlanks(ctx, x, y, s, s, 10, '#5a3622', '#2d180e', rand)
      ctx.fillStyle = '#cf993a'
      for (const ry of [0.02, 0.46, 0.88]) ctx.fillRect(x, y + s * ry, s, s * 0.032)
      for (const rx of [0.02, 0.34, 0.64, 0.95]) ctx.fillRect(x + s * rx, y, s * 0.030, s)
      for (const cx of [0.20, 0.50, 0.80]) {
        drawObservatoryWindow(ctx, x + s * cx, y + s * 0.11, s * 0.18, s * 0.28, false)
        drawObservatoryWindow(ctx, x + s * cx, y + s * 0.54, s * 0.18, s * 0.27, rand() > 0.65)
      }
    } else if (idx === 2) {
      // Ivory & twilight-slate Chronometer Hall facade with glowing cyan & amber clerestory.
      stuccoWash(ctx, x, y, s, s, '#ece3d0', rand, 32)
      stoneCourses(ctx, x, y + s * 0.78, s, s * 0.22, 3, 6, '#7a7e8c', '#454a58', rand)
      ctx.fillStyle = '#b97e38'
      for (const rx of [0.04, 0.48, 0.92]) ctx.fillRect(x + s * rx, y, s * 0.04, s * 0.78)
      for (const cx of [0.26, 0.74]) {
        drawObservatoryWindow(ctx, x + s * cx, y + s * 0.14, s * 0.22, s * 0.54, cx > 0.5)
      }
    } else if (idx === 3) {
      // Riveted copper sky-dock tower wall with glowing brass portholes.
      drawRivetedPlate(ctx, x, y, s, true, rand)
      for (const [px, py] of [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]]) {
        const cx = x + s * px, cy = y + s * py, r = s * 0.12
        ctx.fillStyle = '#e6b652'
        ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, TAU); ctx.fill()
        ctx.fillStyle = '#ffe28c'
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill()
        ctx.strokeStyle = '#4c2c16'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()
      }
    } else if (idx === 4) {
      drawClockDial(ctx, x, y, s, false)
    } else if (idx === 5) {
      drawClockDial(ctx, x, y, s, true)
    } else if (idx === 6) {
      drawRivetedPlate(ctx, x, y, s, false, rand)
    } else if (idx === 7) {
      drawRivetedPlate(ctx, x, y, s, true, rand)
    } else if (idx === 8) {
      // Verdigris patinated turquoise-copper roof shingles.
      roofTiles(ctx, x, y, s, s, 12, 10, '#2e8c7e', '#174f48', rand)
      ctx.fillStyle = 'rgba(235,196,96,0.28)'
      ctx.fillRect(x, y + s * 0.88, s, s * 0.04)
    } else if (idx === 9) {
      // Royal twilight-slate cathedral shingles with gilded chevron trim.
      roofTiles(ctx, x, y, s, s, 12, 10, '#2c3d5c', '#162036', rand)
      ctx.strokeStyle = '#e5b852'
      ctx.lineWidth = 5
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        ctx.moveTo(x + i * (s / 6), y + s * 0.56)
        ctx.lineTo(x + (i + 0.5) * (s / 6), y + s * 0.44)
        ctx.lineTo(x + (i + 1) * (s / 6), y + s * 0.56)
      }
      ctx.stroke()
    } else if (idx === 10) {
      // Gear-etched viaduct stone pier blocks.
      stoneCourses(ctx, x, y, s, s, 8, 5, '#c4b8a0', '#6d675d', rand)
      ctx.strokeStyle = '#d9a441'
      ctx.lineWidth = 6
      ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.28, 0, TAU); ctx.stroke()
      ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.12, 0, TAU); ctx.stroke()
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8
        ctx.beginPath()
        ctx.moveTo(x + s * 0.5 + Math.cos(a) * s * 0.12, y + s * 0.5 + Math.sin(a) * s * 0.12)
        ctx.lineTo(x + s * 0.5 + Math.cos(a) * s * 0.34, y + s * 0.5 + Math.sin(a) * s * 0.34)
        ctx.stroke()
      }
    } else if (idx === 11) {
      // Deep twilight-sapphire & gold-leaf celestial astrolabe fresco.
      const g = ctx.createLinearGradient(x, y, x, y + s)
      g.addColorStop(0, '#182b4d')
      g.addColorStop(1, '#2a4673')
      ctx.fillStyle = g
      ctx.fillRect(x, y, s, s)
      ctx.strokeStyle = '#f0c458'
      ctx.lineWidth = 3.5
      for (const r of [0.16, 0.28, 0.40]) {
        ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.5, s * r, 0, TAU); ctx.stroke()
      }
      ctx.beginPath()
      ctx.moveTo(x, y + s * 0.5); ctx.lineTo(x + s, y + s * 0.5)
      ctx.moveTo(x + s * 0.5, y); ctx.lineTo(x + s * 0.5, y + s)
      ctx.stroke()
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#8cf8ff' : '#fff2ba'
        ctx.beginPath(); ctx.arc(x + rand(12, s - 12), y + rand(12, s - 12), rand(2, 4.5), 0, TAU); ctx.fill()
      }
    } else if (idx === 12) {
      // Polished mahogany airship hull planking with gleaming brass bands.
      woodPlanks(ctx, x, y, s, s, 8, '#6e3c24', '#381b0e', rand)
      ctx.fillStyle = '#dfb04c'
      ctx.fillRect(x, y + s * 0.12, s, s * 0.05)
      ctx.fillRect(x, y + s * 0.83, s, s * 0.05)
    } else if (idx === 13) {
      // Ornate Victorian brass & iron viaduct lattice over twilight amber glow.
      ctx.fillStyle = '#3a2c24'
      ctx.fillRect(x, y, s, s)
      ctx.fillStyle = '#f2be68'
      ctx.fillRect(x + 18, y + 18, s - 36, s - 36)
      ctx.strokeStyle = '#30221a'
      ctx.lineWidth = 10
      ctx.beginPath()
      for (let i = 0; i < 4; i++) {
        const d = i * (s / 4)
        ctx.moveTo(x + d, y); ctx.lineTo(x + s, y + s - d)
        ctx.moveTo(x, y + d); ctx.lineTo(x + s - d, y + s)
        ctx.moveTo(x + s - d, y); ctx.lineTo(x, y + s - d)
        ctx.moveTo(x + s, y + d); ctx.lineTo(x + d, y + s)
      }
      ctx.stroke()
      ctx.strokeStyle = '#d9a441'
      ctx.lineWidth = 14
      ctx.strokeRect(x + 7, y + 7, s - 14, s - 14)
    } else if (idx === 14) {
      // Observatory stone plaza flagstones with gilded brass compass joints.
      stoneCourses(ctx, x, y, s, s, 8, 8, '#dfd4be', '#b88b3a', rand)
    } else {
      // Stitched cream-gold & burnished-copper dirigible airship canvas.
      const stripes = 8
      const sh = s / stripes
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f4e6c6' : '#c86e42'
        ctx.fillRect(x, y + i * sh, s, sh)
        ctx.fillStyle = 'rgba(42,24,14,0.22)'
        ctx.fillRect(x, y + (i + 1) * sh - 2.5, s, 2.5)
      }
      ctx.fillStyle = '#e5b852'
      ctx.fillRect(x, y + s * 0.46, s, s * 0.08)
    }
  })
}

// Batched steampunk/celestial architecture builder sharing one 1536x1536 atlas.
export class BrassAtlas {
  private material: MeshLambertMaterial
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []

  constructor(palette: Palette, graphics?: GraphicsConfig) {
    this.material = new MeshLambertMaterial({
      map: typeof document === 'undefined' ? null : paintBrassAtlas(),
      vertexColors: true,
      side: DoubleSide,
    })
    applyClockworkLighting(this.material, { palette, graphics })
  }

  quadTile(tile: number, a: P, b: P, c: P, d: P, bottom = 0.88, top = 1.06) {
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

  triTile(tile: number, a: P, b: P, c: P, bottom = 0.9, top = 1.08) {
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

  block(at: At, x: number, y: number, z: number, w: number, h: number, d: number, wallTile: number, topTile = 14) {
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

  // Stacked vertical stories preserve crisp masonry and window proportions on
  // towering 40-120 m canyon piers, clock towers, and viaduct bastions.
  tallBlock(
    at: At,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallTile: number,
    storyH = 22,
    topTile = 14,
    baseTile?: number,
  ) {
    const hw = w * 0.5, hd = d * 0.5
    const tiers = Math.max(1, Math.round(h / storyH))
    const step = h / tiers
    for (let i = 0; i < tiers; i++) {
      const y0 = y + i * step
      const y1 = y0 + step
      const tile = i === 0 && baseTile !== undefined ? baseTile : wallTile
      const shade0 = 0.72 + 0.18 * (i / tiers)
      const shade1 = 0.86 + 0.18 * ((i + 1) / tiers)
      const f0 = at(x - hw, y0, z + hd), f1 = at(x + hw, y0, z + hd)
      const b1 = at(x + hw, y0, z - hd), b0 = at(x - hw, y0, z - hd)
      const tf0 = at(x - hw, y1, z + hd), tf1 = at(x + hw, y1, z + hd)
      const tb1 = at(x + hw, y1, z - hd), tb0 = at(x - hw, y1, z - hd)
      this.quadTile(tile, f0, f1, tf1, tf0, shade0, shade1)
      this.quadTile(tile, b1, b0, tb0, tb1, shade0 * 0.94, shade1 * 0.94)
      this.quadTile(tile, f1, b1, tb1, tf1, shade0 * 0.97, shade1 * 0.97)
      this.quadTile(tile, b0, f0, tf0, tb0, shade0 * 0.91, shade1 * 0.91)
    }
    const yt = y + h
    this.quadTile(
      topTile,
      at(x - hw, yt, z + hd),
      at(x + hw, yt, z + hd),
      at(x + hw, yt, z - hd),
      at(x - hw, yt, z - hd),
      1.02,
      1.08,
    )
  }

  // Watchmaker guildhouse or observatory hall with steep verdigris/slate gable roof.
  workshop(at: At, w: number, d: number, h: number, wallTile: number, roofRise: number, roofTile = 8, clockFront = false) {
    const hw = w * 0.5, hd = d * 0.5
    const f0 = at(-hw, 0, hd), f1 = at(hw, 0, hd)
    const b1 = at(hw, 0, -hd), b0 = at(-hw, 0, -hd)
    const up = (p: P) => add(p, 0, h, 0)
    this.quadTile(wallTile, f0, f1, up(f1), up(f0), 0.90, 1.08)
    this.quadTile(wallTile, b1, b0, up(b0), up(b1), 0.84, 1.02)
    this.quadTile(wallTile, f1, b1, up(b1), up(f1), 0.86, 1.04)
    this.quadTile(wallTile, b0, f0, up(f0), up(b0), 0.82, 1.00)

    const ehx = hw + 1.1, ehz = hd + 1.1
    const rL = at(-ehx, h + roofRise, 0), rR = at(ehx, h + roofRise, 0)
    const eF0 = at(-ehx, h - 0.3, ehz), eF1 = at(ehx, h - 0.3, ehz)
    const eB1 = at(ehx, h - 0.3, -ehz), eB0 = at(-ehx, h - 0.3, -ehz)
    this.quadTile(roofTile, eF0, eF1, rR, rL, 0.96, 1.14)
    this.quadTile(roofTile, eB1, eB0, rL, rR, 0.86, 1.04)
    this.triTile(wallTile, up(f1), up(b1), rR, 0.90, 1.06)
    this.triTile(wallTile, up(b0), up(f0), rL, 0.86, 1.02)

    if (clockFront) {
      const sz = Math.min(w * 0.44, h * 0.52)
      const cy = h * 0.62
      this.clockFace(at, 0, cy, hd + 0.18, sz, false)
    }
  }

  // Luminous framed Roman-numeral clock dial mounted cleanly on any facade.
  clockFace(at: At, x: number, y: number, z: number, size: number, cyan: boolean) {
    const hs = size * 0.5
    this.quadTile(
      cyan ? 5 : 4,
      at(x - hs, y - hs, z),
      at(x + hs, y - hs, z),
      at(x + hs, y + hs, z),
      at(x - hs, y + hs, z),
      1.12,
      1.20,
    )
  }

  // Octagonal brass-and-stone chronometer tower crowned with a copper dome or spire.
  tower(p: P, radius: number, h: number, wallTile: number, roofTile: number, spireH: number) {
    const segs = 8
    const apex = add(p, 0, h + spireH, 0)
    for (let i = 0; i < segs; i++) {
      const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs
      const b0 = radial(p, radius, 0, a0), b1 = radial(p, radius, 0, a1)
      const t0 = radial(p, radius * 0.95, h, a0), t1 = radial(p, radius * 0.95, h, a1)
      this.quadTile(wallTile, b0, b1, t1, t0, 0.86, 1.06)
      const e0 = radial(p, radius * 1.15, h - 0.35, a0)
      const e1 = radial(p, radius * 1.15, h - 0.35, a1)
      this.triTile(roofTile, e0, e1, apex, 0.96, 1.18)
    }
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.name = 'Clockwork architecture'
    b.group.add(mesh)
    this.xyz = []
    this.uv = []
    this.rgb = []
  }
}
