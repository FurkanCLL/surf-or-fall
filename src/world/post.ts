import {
  BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, Mesh, OrthographicCamera,
  RGBAFormat, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, Vector2,
  type PerspectiveCamera, type RenderTargetOptions, type WebGLRenderer, WebGLRenderTarget,
} from 'three'
import type { Preferences } from '../game/profile'
import { resolveGraphics } from './env/lighting'
import type { GraphicsConfig, Palette } from './types'

const fullscreenVert = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4( position.xy, 0.0, 1.0 );
  }
`

const brightFrag = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D( tDiffuse, vUv ).rgb;
    float lum = max( c.r, max( c.g, c.b ) );
    float knee = 0.25;
    float soft = clamp( lum - uThreshold + knee, 0.0, 2.0 * knee );
    soft = ( soft * soft ) / ( 4.0 * knee + 1e-5 );
    float contrib = max( soft, lum - uThreshold ) / max( lum, 1e-4 );
    // Clamp contribution so the bright sun disc cannot wash out the frame.
    gl_FragColor = vec4( min( max( c * contrib, vec3( 0.0 ) ), vec3( 6.0 ) ), 1.0 );
  }
`

// 5-tap Dual-Kawase downsample filter.
const kawaseDownFrag = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D( tDiffuse, vUv ).rgb * 4.0;
    sum += texture2D( tDiffuse, vUv - uHalfPixel ).rgb;
    sum += texture2D( tDiffuse, vUv + uHalfPixel ).rgb;
    sum += texture2D( tDiffuse, vUv + vec2( uHalfPixel.x, -uHalfPixel.y ) ).rgb;
    sum += texture2D( tDiffuse, vUv - vec2( uHalfPixel.x, -uHalfPixel.y ) ).rgb;
    gl_FragColor = vec4( sum / 8.0, 1.0 );
  }
`

// 8-tap Dual-Kawase tent upsample filter for a wide, velvety storybook halo.
const kawaseUpFrag = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;
  void main() {
    vec2 o = uHalfPixel;
    vec3 sum = vec3( 0.0 );
    sum += texture2D( tDiffuse, vUv + vec2( -o.x * 2.0, 0.0 ) ).rgb;
    sum += texture2D( tDiffuse, vUv + vec2( -o.x, o.y ) ).rgb * 2.0;
    sum += texture2D( tDiffuse, vUv + vec2( 0.0, o.y * 2.0 ) ).rgb;
    sum += texture2D( tDiffuse, vUv + vec2( o.x, o.y ) ).rgb * 2.0;
    sum += texture2D( tDiffuse, vUv + vec2( o.x * 2.0, 0.0 ) ).rgb;
    sum += texture2D( tDiffuse, vUv + vec2( o.x, -o.y ) ).rgb * 2.0;
    sum += texture2D( tDiffuse, vUv + vec2( 0.0, -o.y * 2.0 ) ).rgb;
    sum += texture2D( tDiffuse, vUv + vec2( -o.x, -o.y ) ).rgb * 2.0;
    gl_FragColor = vec4( sum / 12.0, 1.0 );
  }
`

const compositeFrag = /* glsl */`
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uExposure;
  uniform float uBloomStrength;
  uniform float uVignette;
  uniform float uDark;
  varying vec2 vUv;

  vec3 rrtAndOdtFit( vec3 v ) {
    vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
    vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
    return a / b;
  }

  // Soft ACES filmic rolloff keeping crisp white ramp sheen without hard clipping.
  vec3 softACES( vec3 color, float exposure ) {
    const mat3 inMat = mat3(
      vec3( 0.59719, 0.07600, 0.02840 ),
      vec3( 0.35458, 0.90834, 0.13383 ),
      vec3( 0.04823, 0.01566, 0.83777 )
    );
    const mat3 outMat = mat3(
      vec3(  1.60475, -0.10208, -0.00327 ),
      vec3( -0.53108,  1.10813, -0.07276 ),
      vec3( -0.07367, -0.00605,  1.07602 )
    );
    color *= exposure / 0.6;
    color = outMat * rrtAndOdtFit( inMat * color );
    return clamp( color, 0.0, 1.0 );
  }

  void main() {
    vec3 hdr = max( texture2D( tScene, vUv ).rgb, vec3( 0.0 ) );
    if ( uBloomStrength > 0.0 ) {
      hdr += max( texture2D( tBloom, vUv ).rgb, vec3( 0.0 ) ) * uBloomStrength;
    }

    // Subtle filmic tone mapping blended lightly with linear response so bright
    // storybook palettes stay airy rather than over-contrasted.
    vec3 mapped = mix( clamp( hdr * uExposure, 0.0, 1.0 ), softACES( hdr, uExposure ), 0.68 );

    // Gentle saturation + warm highlight / cool shadow storybook balance.
    float lum = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
    mapped = mix( vec3( lum ), mapped, 1.045 );
    vec3 shadowTint = mix( vec3( 0.985, 0.992, 1.015 ), vec3( 0.975, 0.985, 1.03 ), uDark );
    vec3 highlightTint = mix( vec3( 1.02, 1.005, 0.985 ), vec3( 1.01, 1.0, 1.01 ), uDark );
    mapped *= mix( shadowTint, highlightTint, smoothstep( 0.15, 0.85, lum ) );

    // Delicate corner vignette that leaves the course and horizon clear.
    vec2 q = ( vUv - 0.5 ) * vec2( 1.45, 1.15 );
    float vig = 1.0 - uVignette * smoothstep( 0.45, 1.25, dot( q, q ) );
    mapped *= vig;

    gl_FragColor = vec4( clamp( mapped, 0.0, 1.0 ), 1.0 );
    #include <colorspace_fragment>
  }
`

function makeTriangleGeometry() {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array([
    -1, -1, 0,
    3, -1, 0,
    -1, 3, 0,
  ]), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array([
    0, 0,
    2, 0,
    0, 2,
  ]), 2))
  return geo
}

// Lean WebGL 2 post-processing pipeline: multisampled HDR scene target,
// quarter/eighth-res Dual-Kawase bloom, soft ACES tone mapping, and vignette.
// Bypasses all render targets cleanly when inactive (Low quality or scaled Auto).
export class PostPipeline {
  private supported = false
  private usePackedHdr = false
  private pixelWidth = 1
  private pixelHeight = 1
  private samples = 2
  private bloomStrength = 0.16
  private bloomRadius = 1.0
  private validated = false
  private readonly quadGeo: BufferGeometry
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly quadScene = new Scene()
  private readonly quad: Mesh

  private readonly brightMat: ShaderMaterial
  private readonly downMat: ShaderMaterial
  private readonly upMat: ShaderMaterial
  private readonly compositeMat: ShaderMaterial

  private sceneTarget?: WebGLRenderTarget
  private brightTarget?: WebGLRenderTarget
  private blurA?: WebGLRenderTarget
  private blurB?: WebGLRenderTarget

  constructor(private renderer: WebGLRenderer, quality: Preferences['quality']) {
    this.samples = quality === 'High' ? 4 : 2
    const gl = renderer.getContext()
    this.usePackedHdr = Boolean(renderer.capabilities.isWebGL2 && gl.getExtension('EXT_color_buffer_float'))
    this.supported = Boolean(
      renderer.capabilities.isWebGL2 &&
      (this.usePackedHdr || gl.getExtension('EXT_color_buffer_half_float')),
    )

    this.quadGeo = makeTriangleGeometry()
    this.brightMat = new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.82 } },
      vertexShader: fullscreenVert,
      fragmentShader: brightFrag,
      depthTest: false,
      depthWrite: false,
    })
    this.downMat = new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uHalfPixel: { value: new Vector2() } },
      vertexShader: fullscreenVert,
      fragmentShader: kawaseDownFrag,
      depthTest: false,
      depthWrite: false,
    })
    this.upMat = new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uHalfPixel: { value: new Vector2() } },
      vertexShader: fullscreenVert,
      fragmentShader: kawaseUpFrag,
      depthTest: false,
      depthWrite: false,
    })
    this.compositeMat = new ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uExposure: { value: 1.0 },
        uBloomStrength: { value: 0.16 },
        uVignette: { value: 0.12 },
        uDark: { value: 0 },
      },
      vertexShader: fullscreenVert,
      fragmentShader: compositeFrag,
      depthTest: false,
      depthWrite: false,
    })
    this.quad = new Mesh(this.quadGeo, this.compositeMat)
    this.quad.frustumCulled = false
    this.quadScene.add(this.quad)
  }

  private targetOptions(depthBuffer: boolean, samples: number): RenderTargetOptions {
    // Prefer 32-bit R11F_G11F_B10F HDR buffers to halve MSAA and bloom bandwidth.
    if (this.usePackedHdr) {
      return {
        format: RGBFormat,
        type: UnsignedInt101111Type,
        internalFormat: 'R11F_G11F_B10F',
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer,
        stencilBuffer: false,
        samples,
      }
    }
    return {
      format: RGBAFormat,
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer,
      stencilBuffer: false,
      samples,
    }
  }

  private ensureTargets() {
    if (!this.supported) return false
    const w = Math.max(1, this.pixelWidth)
    const h = Math.max(1, this.pixelHeight)
    const qw = Math.max(1, w >> 2)
    const qh = Math.max(1, h >> 2)
    const ew = Math.max(1, w >> 3)
    const eh = Math.max(1, h >> 3)

    if (!this.sceneTarget) {
      this.sceneTarget = new WebGLRenderTarget(w, h, this.targetOptions(true, this.samples))
      const bloomOpts = this.targetOptions(false, 0)
      this.brightTarget = new WebGLRenderTarget(qw, qh, bloomOpts)
      this.blurA = new WebGLRenderTarget(ew, eh, bloomOpts)
      this.blurB = new WebGLRenderTarget(qw, qh, bloomOpts)
    } else if (this.sceneTarget.width !== w || this.sceneTarget.height !== h) {
      this.sceneTarget.setSize(w, h)
      this.brightTarget!.setSize(qw, qh)
      this.blurA!.setSize(ew, eh)
      this.blurB!.setSize(qw, qh)
    }

    this.downMat.uniforms.uHalfPixel.value.set(1 / qw, 1 / qh)
    this.upMat.uniforms.uHalfPixel.value.set(this.bloomRadius / ew, this.bloomRadius / eh)
    return true
  }

  private checkTargetsComplete(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.renderer.setRenderTarget(this.sceneTarget!)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false
    this.renderer.setRenderTarget(this.brightTarget!)
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  }

  setSamples(samples: number) {
    if (this.samples === samples) return
    this.samples = samples
    this.validated = false
    this.releaseTargets()
  }

  configure(cfg: GraphicsConfig, palette: Palette) {
    const resolved = resolveGraphics(cfg)
    this.bloomStrength = resolved.bloomStrength
    this.bloomRadius = resolved.bloomRadius
    this.brightMat.uniforms.uThreshold.value = resolved.bloomThreshold
    this.compositeMat.uniforms.uExposure.value = resolved.exposure
    this.compositeMat.uniforms.uBloomStrength.value = resolved.bloomStrength
    this.compositeMat.uniforms.uVignette.value = resolved.vignette
    this.compositeMat.uniforms.uDark.value = palette.dark ? 1 : 0
    if (this.blurA) {
      this.upMat.uniforms.uHalfPixel.value.set(
        this.bloomRadius / this.blurA.width,
        this.bloomRadius / this.blurA.height,
      )
    }
  }

  resize(pixelWidth: number, pixelHeight: number) {
    this.pixelWidth = Math.max(1, Math.round(pixelWidth))
    this.pixelHeight = Math.max(1, Math.round(pixelHeight))
    if (this.sceneTarget) this.ensureTargets()
  }

  private renderPass(target: WebGLRenderTarget | null, mat: ShaderMaterial) {
    this.quad.material = mat
    // Fullscreen triangle overwrites every pixel, so skip redundant gl.clear().
    const prevAutoClear = this.renderer.autoClear
    this.renderer.autoClear = false
    try {
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.quadScene, this.quadCamera)
    } finally {
      this.renderer.autoClear = prevAutoClear
    }
  }

  render(scene: Scene, camera: PerspectiveCamera, active: boolean) {
    if (!active) {
      if (this.sceneTarget) {
        this.releaseTargets()
        this.validated = false
      }
      this.renderer.setRenderTarget(null)
      this.renderer.render(scene, camera)
      return
    }
    if (!this.supported || !this.ensureTargets()) {
      this.renderer.setRenderTarget(null)
      this.renderer.render(scene, camera)
      return
    }

    const prevTarget = this.renderer.getRenderTarget()
    if (!this.validated) {
      // Check framebuffer completeness once per target creation so steady frames avoid GPU stalls.
      const gl = this.renderer.getContext()
      let ok = this.checkTargetsComplete(gl)
      if (!ok && this.usePackedHdr) {
        this.usePackedHdr = false
        this.releaseTargets()
        ok = this.ensureTargets() && this.checkTargetsComplete(gl)
      }
      if (!ok && this.samples > 0) {
        this.samples = 0
        this.releaseTargets()
        ok = this.ensureTargets() && this.checkTargetsComplete(gl)
      }
      if (!ok) {
        this.supported = false
        this.releaseTargets()
        this.renderer.setRenderTarget(prevTarget)
        this.renderer.render(scene, camera)
        return
      }
      this.validated = true
    }

    this.renderer.setRenderTarget(this.sceneTarget!)
    this.renderer.render(scene, camera)

    if (this.bloomStrength > 0) {
      this.brightMat.uniforms.tDiffuse.value = this.sceneTarget!.texture
      this.renderPass(this.brightTarget!, this.brightMat)

      this.downMat.uniforms.tDiffuse.value = this.brightTarget!.texture
      this.renderPass(this.blurA!, this.downMat)

      this.upMat.uniforms.tDiffuse.value = this.blurA!.texture
      this.renderPass(this.blurB!, this.upMat)
    }

    this.compositeMat.uniforms.tScene.value = this.sceneTarget!.texture
    this.compositeMat.uniforms.tBloom.value = this.bloomStrength > 0
      ? this.blurB!.texture
      : this.sceneTarget!.texture
    this.renderPass(prevTarget, this.compositeMat)
  }

  private releaseTargets() {
    this.sceneTarget?.dispose()
    this.brightTarget?.dispose()
    this.blurA?.dispose()
    this.blurB?.dispose()
    this.sceneTarget = this.brightTarget = this.blurA = this.blurB = undefined
  }

  dispose() {
    this.releaseTargets()
    this.quadGeo.dispose()
    this.brightMat.dispose()
    this.downMat.dispose()
    this.upMat.dispose()
    this.compositeMat.dispose()
  }
}
