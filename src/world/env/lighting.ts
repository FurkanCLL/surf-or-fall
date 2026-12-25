import { Color, Vector3, type MeshLambertMaterial, type Texture } from 'three'
import type { GraphicsConfig, MapWorld, Palette } from '../types'

export interface StorybookLightingOptions {
  palette: Palette
  graphics?: GraphicsConfig
  sunDir?: [number, number, number]
  surfaceKey?: string
  surfaceFragment?: string
  surfaceEmissive?: string
  grain?: Texture
}

export const defaultGraphics: Required<GraphicsConfig> = {
  exposure: 1.0,
  bloomStrength: 0.16,
  bloomThreshold: 0.82,
  bloomRadius: 1.0,
  sunScatter: 0.32,
  wrapDiffuse: 0.42,
  aoStrength: 0.28,
  vignette: 0.12,
  warmShadow: 0.22,
}

export function resolveGraphics(cfg?: GraphicsConfig): Required<GraphicsConfig> {
  return {
    exposure: cfg?.exposure ?? defaultGraphics.exposure,
    bloomStrength: cfg?.bloomStrength ?? defaultGraphics.bloomStrength,
    bloomThreshold: cfg?.bloomThreshold ?? defaultGraphics.bloomThreshold,
    bloomRadius: cfg?.bloomRadius ?? defaultGraphics.bloomRadius,
    sunScatter: cfg?.sunScatter ?? defaultGraphics.sunScatter,
    wrapDiffuse: cfg?.wrapDiffuse ?? defaultGraphics.wrapDiffuse,
    aoStrength: cfg?.aoStrength ?? defaultGraphics.aoStrength,
    vignette: cfg?.vignette ?? defaultGraphics.vignette,
    warmShadow: cfg?.warmShadow ?? defaultGraphics.warmShadow,
  }
}

// Match Three.js 0.187.0 lights_lambert_pars_fragment with soft wrap-diffuse
// and subtle warm/cool horizon bounce on shaded faces.
const storybookLambertPars = /* glsl */`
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
	// Keep midtones velvety without muting bright sunlit crowns.
	dotNL = mix( dotNL, dotNL * dotNL, 0.24 * ( 1.0 - wrap ) );
	vec3 irradiance = dotNL * directLight.color;
	float back = saturate( 1.0 - saturate( rawNL * 1.35 + 0.18 ) );
	vec3 bounce = uShadowBounce * back * uWarmShadow * directLight.color * 0.42;
	reflectedLight.directDiffuse += ( irradiance + bounce ) * BRDF_Lambert( material.diffuseColor );
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`

// Apply soft painterly wrap-diffuse lighting, grounded height/slope AO,
// upward sky fill, and directional sun-inscattering haze to a MeshLambertMaterial.
// Safe to call in Node (no DOM/WebGL access until the GPU compiles the shader).
export function applyStorybookLighting(material: MeshLambertMaterial, opts: StorybookLightingOptions) {
  const { palette, graphics, surfaceKey, surfaceFragment, surfaceEmissive, grain } = opts
  const cfg = resolveGraphics(graphics)
  const sun = opts.sunDir
    ? new Vector3(opts.sunDir[0], opts.sunDir[1], opts.sunDir[2]).normalize()
    : new Vector3(palette.azimuth, palette.elevation, -1).normalize()

  const bounceHex = palette.dark ? 0x8ea6e8 : palette.horizon
  const bounceColor = new Color(bounceHex).lerp(new Color(palette.light), palette.dark ? 0.18 : 0.35)
  const skyFillColor = new Color(palette.zenith).lerp(new Color(palette.horizon), palette.dark ? 0.35 : 0.55)
  const scatterColor = new Color(palette.light).lerp(new Color(palette.horizon), 0.25)

  const hasSurface = Boolean(surfaceFragment && grain)
  const cacheKey = `${hasSurface ? `${surfaceKey ?? 'surf'}${surfaceEmissive ? '+em' : ''}` : 'plain'}+sb`
  material.userData.storybook = true
  material.customProgramCacheKey = () => cacheKey
  material.onBeforeCompile = shader => {
    shader.uniforms.uWrapDiffuse = { value: cfg.wrapDiffuse }
    shader.uniforms.uAoStrength = { value: cfg.aoStrength }
    shader.uniforms.uSunScatter = { value: cfg.sunScatter }
    shader.uniforms.uWarmShadow = { value: cfg.warmShadow }
    shader.uniforms.uSunDir = { value: sun }
    shader.uniforms.uShadowBounce = { value: bounceColor }
    shader.uniforms.uSkyFillColor = { value: skyFillColor }
    shader.uniforms.uSunScatterColor = { value: scatterColor }
    if (hasSurface && grain) shader.uniforms.surfaceNoise = { value: grain }

    const vertHeader = 'varying vec3 vStorybookWorldPos;\nvarying vec3 vStorybookNormal;\n'
    let vert = vertHeader + shader.vertexShader
    vert = vert.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      vec3 sbLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        sbLocalNormal = mat3( instanceMatrix ) * sbLocalNormal;
      #endif
      vStorybookNormal = normalize( mat3( modelMatrix ) * sbLocalNormal );`,
    )
    vert = vert.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 sbWorldPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        sbWorldPos = instanceMatrix * sbWorldPos;
      #endif
      vStorybookWorldPos = ( modelMatrix * sbWorldPos ).xyz;`,
    )
    shader.vertexShader = vert

    const fragHeader =
      'varying vec3 vStorybookWorldPos;\n' +
      'varying vec3 vStorybookNormal;\n' +
      'uniform float uAoStrength;\n' +
      'uniform float uSunScatter;\n' +
      'uniform vec3 uSunDir;\n' +
      'uniform vec3 uSkyFillColor;\n' +
      'uniform vec3 uSunScatterColor;\n' +
      (hasSurface ? 'uniform sampler2D surfaceNoise;\n' : '')

    let frag = fragHeader + shader.fragmentShader
    frag = frag.replace('#include <lights_lambert_pars_fragment>', storybookLambertPars)

    if (hasSurface && surfaceFragment) {
      // Hoist screen-space derivatives out of the non-uniform nearView branch for
      // strict GLSL ES 3.00 compliance on mobile GPUs while skipping distant ALU/fetches.
      const usesDerivatives = surfaceFragment.includes('dFdx(pos)') || surfaceFragment.includes('dFdy(pos)')
      const derivDecls = usesDerivatives ? 'vec3 sbDpdx = dFdx(pos); vec3 sbDpdy = dFdy(pos);\n' : ''
      const bodyFragment = usesDerivatives
        ? surfaceFragment.replaceAll('dFdx(pos)', 'sbDpdx').replaceAll('dFdy(pos)', 'sbDpdy')
        : surfaceFragment
      const surfaceBlock = surfaceEmissive
        ? `#include <color_fragment>
        {
          vec3 pos = vStorybookWorldPos;
          ${derivDecls}float nearView = 1. - smoothstep(38., 176., length(pos - cameraPosition));
          vec2 uvRock = pos.xz + pos.y * vec2(.31, .85);
          float coarse = texture2D(surfaceNoise, uvRock * .00087).r;
          if (nearView > 0.0) {
            float fine = texture2D(surfaceNoise, uvRock * .008).r;
            vec3 color = diffuseColor.rgb;
            ${bodyFragment}
            color *= 1. + .105 * (fine - .5);
            diffuseColor.rgb = mix(diffuseColor.rgb, color, nearView);
          }
          ${surfaceEmissive}
        }`
        : `#include <color_fragment>
        {
          vec3 pos = vStorybookWorldPos;
          ${derivDecls}float nearView = 1. - smoothstep(38., 176., length(pos - cameraPosition));
          if (nearView > 0.0) {
            vec2 uvRock = pos.xz + pos.y * vec2(.31, .85);
            float coarse = texture2D(surfaceNoise, uvRock * .00087).r;
            float fine = texture2D(surfaceNoise, uvRock * .008).r;
            vec3 color = diffuseColor.rgb;
            ${bodyFragment}
            color *= 1. + .105 * (fine - .5);
            diffuseColor.rgb = mix(diffuseColor.rgb, color, nearView);
          }
        }`
      frag = frag.replace('#include <color_fragment>', surfaceBlock)
    }

    // Grounded contact darkening near water/base level plus soft upward sky-fill.
    frag = frag.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        vec3 sbN = length( vStorybookNormal ) > 1e-5 ? normalize( vStorybookNormal ) : vec3( 0.0, 1.0, 0.0 );
        if ( !gl_FrontFacing ) sbN = -sbN;
        float sbHeightAO = exp( -max( 0.0, vStorybookWorldPos.y ) * 0.42 );
        float sbSlopeAO = 1.0 - smoothstep( -0.25, 0.55, sbN.y );
        float sbAO = 1.0 - uAoStrength * ( sbHeightAO * 0.65 + sbSlopeAO * 0.35 );
        reflectedLight.indirectDiffuse *= clamp( sbAO, 0.58, 1.0 );
        reflectedLight.directDiffuse *= mix( 1.0, clamp( sbAO, 0.72, 1.0 ), 0.55 );
        float sbSkyFill = smoothstep( -0.1, 0.85, sbN.y ) * 0.14 * ( 0.5 + 0.5 * uWrapDiffuse );
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSkyFillColor * sbSkyFill;
      }`,
    )

    // Blend distant fog toward the sunlit horizon glow in the sun viewing direction.
    // Pass uSunScatterColor through linearToOutputTexel so it matches fogColor in
    // both direct sRGB screen renders and linear HDR post-processing buffers.
    frag = frag.replace(
      '#include <fog_fragment>',
      `#ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        if ( fogFactor > 0.001 ) {
          vec3 sbViewDir = normalize( vStorybookWorldPos - cameraPosition );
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
}

// One-line helper for custom painted atlas materials (palazzi, machiya, pastoral, origami, etc.).
export function softenMaterial(material: MeshLambertMaterial, world: MapWorld) {
  applyStorybookLighting(material, {
    palette: world.palette,
    graphics: world.graphics,
  })
  return material
}
