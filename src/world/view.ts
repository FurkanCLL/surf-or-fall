import {
  BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, FogExp2, InstancedMesh, Light, Line,
  Material, MathUtils, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, Object3D, PCFShadowMap, PerspectiveCamera, Points,
  Scene, ShaderMaterial, Texture, Vector2, WebGLRenderer,
} from 'three'
import { point, elevation, incline, type Course, type Rider } from '../game/types'
import type { Preferences } from '../game/profile'
import { getMapWorld } from '../maps/worlds'
import { makeAtmosphere } from './atmosphere'
import { applyStorybookLighting } from './env/lighting'
import { PostPipeline } from './post'
import { makeTrack } from './track'
import { makeScenery } from './scenery'
import { makeMotion } from './motion'
import type { MapWorld, MotionHandle, SceneAnimation } from './types'

// Turn the previous fastest run into an optional translucent racing line.
function makeTrail(course: Course, samples: number[]) {
  const pos: number[] = [], indices: number[] = []
  for (let i = 0; i < samples.length; i += 2) {
    const f = course.frame(i * 2)
    const offset = samples[i] / 10
    for (const side of [-.14, .14]) {
      const p = point(f, offset + side)
      pos.push(p.x, Math.max(p.y, samples[i + 1] / 10 + incline(f, offset) * side) + .17, p.z)
    }
    if (i) indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setIndex(indices)
  return new Mesh(geo, new MeshBasicMaterial({
    color: 0xffe336, transparent: true, opacity: .86, depthWrite: false, side: DoubleSide,
  }))
}

// Three.js 0.187.0 copies material.map onto its shared shadow _depthMaterial and never
// clears the compiled uniform when switching to an untextured course, re-uploading
// disposed atlas textures. Pin map to null for opaque shadow casters.
function createOpaqueDepthMaterial() {
  const mat = new MeshDepthMaterial()
  Object.defineProperty(mat, 'map', { get: () => null, set: () => {}, configurable: true })
  return mat
}

// Course meshes share materials and textures within one scene. Release each only once.
function release(scene: Scene, disposers: Array<() => void>, skip?: Set<Texture>) {
  for (const fn of disposers) fn()
  const resources = new Set<{ dispose(): void }>()
  const collectTexture = (value: unknown) => {
    if (value instanceof Texture && !skip?.has(value)) resources.add(value)
  }
  scene.traverse(obj => {
    if (obj instanceof Light && 'shadow' in obj && obj.shadow) resources.add(obj.shadow as { dispose(): void })
    if (!(obj instanceof Mesh || obj instanceof Points || obj instanceof Line)) return
    if (obj instanceof InstancedMesh) resources.add(obj)
    resources.add(obj.geometry)
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      resources.add(mat)
      for (const value of Object.values(mat)) collectTexture(value)
      if (mat instanceof ShaderMaterial) {
        for (const uniform of Object.values(mat.uniforms)) collectTexture(uniform?.value)
      }
    }
  })
  resources.forEach(asset => asset.dispose())
  scene.clear()
}

export class View {
  private renderer: WebGLRenderer
  private post: PostPipeline
  private opaqueDepthMaterial = createOpaqueDepthMaterial()
  private bufferSize = new Vector2()
  private scene = new Scene()
  private camera = new PerspectiveCamera(60, 1, .13, 1800)
  private course!: Course
  private activeWorld?: MapWorld
  private air?: ReturnType<typeof makeAtmosphere>
  private weather?: MotionHandle
  private animations: SceneAnimation[] = []
  private sceneDisposers: Array<() => void> = []
  private line?: Mesh
  private scale = 1
  private boost = 0
  private field = 0
  private pitch = 0
  private yaw = 0
  private roll = 0
  private slow = 0
  private initial = true

  constructor(canvas: HTMLCanvasElement, private settings: Preferences) {
    // PostPipeline provides hardware MSAA on Auto/High, so skip redundant swapchain MSAA.
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.post = new PostPipeline(this.renderer, settings.quality)
    this.resize()
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    // Limit fill rate on high-DPI screens without reducing HUD resolution.
    const cap = this.settings.quality === 'High' ? 3600000 : this.settings.quality === 'Low' ? 830000 : 2200000
    const ratio = Math.min(devicePixelRatio, Math.sqrt(cap / (innerWidth * innerHeight)))
    this.renderer.setPixelRatio(ratio * this.scale)
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.renderer.getDrawingBufferSize(this.bufferSize)
    this.post.resize(this.bufferSize.x, this.bufferSize.y)
  }

  refreshQuality() {
    this.slow = 0
    this.scale = 1
    this.post.setSamples(this.settings.quality === 'High' ? 4 : 2)
    this.resize()
  }

  load(course: Course, trail?: number[]) {
    const owned = this.air?.grain ? new Set<Texture>([this.air.grain]) : undefined
    this.air?.dispose()
    this.weather?.dispose()
    release(this.scene, this.sceneDisposers, owned)
    this.scene.environment = null
    this.camera.near = .13
    this.camera.far = 1800
    this.course = course
    const world = getMapWorld(course.id)
    this.activeWorld = world
    const style = world.palette
    this.scene.background = new Color(style.haze)
    const density = world.fogDensity ?? (style.dark ? .0038 : .0034)
    this.scene.fog = new FogExp2(style.haze, density)
    // Clip beyond 99.97% fog density while letting extendScene override if needed.
    this.camera.far = Math.min(1800, Math.ceil(2.85 / density))
    this.camera.updateProjectionMatrix()
    this.air = makeAtmosphere(course, world)
    this.post.configure(world.graphics ?? {}, style)
    this.weather = makeMotion(course, world.particles)
    const track = makeTrack(course, world, this.scene.fog)
    const scenery = makeScenery(course, this.air.grain, world)
    this.animations = [
      ...((track.userData.animations as SceneAnimation[] | undefined) ?? []),
      ...((scenery.userData.animations as SceneAnimation[] | undefined) ?? []),
    ]
    this.sceneDisposers = [
      ...((track.userData.disposers as Array<() => void> | undefined) ?? []),
      ...((scenery.userData.disposers as Array<() => void> | undefined) ?? []),
    ]
    const registered = new Set(this.animations.map(a => a.update))
    scenery.traverse(obj => {
      if (obj.userData.flow && !registered.has(obj.userData.flow)) {
        this.animations.push({ update: obj.userData.flow })
        registered.add(obj.userData.flow)
      }
      if (obj.userData.spin && !registered.has(obj.userData.spin)) {
        this.animations.push({ update: obj.userData.spin })
        registered.add(obj.userData.spin)
      }
      if (obj.userData.swim && !registered.has(obj.userData.swim)) {
        this.animations.push({ update: obj.userData.swim, requiresMotion: true, requiresRider: true })
        registered.add(obj.userData.swim)
      }
      if (obj instanceof Mesh && !(obj.material instanceof MeshBasicMaterial)) {
        obj.castShadow = obj.userData.castShadow ?? (!obj.userData.noShadow && !obj.userData.spin && !obj.userData.flow)
        obj.receiveShadow = true
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        if (
          obj.castShadow &&
          !obj.customDepthMaterial &&
          mats.some(m => 'map' in m && m.map && m.alphaTest === 0 && !m.alphaToCoverage)
        ) {
          obj.customDepthMaterial = this.opaqueDepthMaterial
        }
        for (const mat of mats) {
          if (
            mat instanceof MeshLambertMaterial &&
            mat.userData.storybook === undefined &&
            mat.onBeforeCompile === Material.prototype.onBeforeCompile
          ) {
            applyStorybookLighting(mat, { palette: style, graphics: world.graphics })
          }
        }
      }
    })
    this.scene.add(this.air.group, track, scenery, this.weather.group)
    // Precompute frustum culling spheres and freeze static transforms before extendScene runs.
    const freezeStatic = (root: Object3D, shouldFreeze: (obj: Object3D) => boolean) => {
      root.updateMatrixWorld(true)
      root.traverse(obj => {
        if (obj instanceof Mesh && obj.geometry && !obj.geometry.boundingSphere) {
          obj.geometry.computeBoundingSphere()
        }
        if (shouldFreeze(obj)) {
          obj.matrixAutoUpdate = false
        }
      })
    }
    const animatedTargets = new Set<Object3D>()
    for (const anim of this.animations) {
      if (anim.target) animatedTargets.add(anim.target)
    }
    const hasTrackAnims = Boolean((track.userData.animations as SceneAnimation[] | undefined)?.length)
    freezeStatic(track, obj => !hasTrackAnims && !animatedTargets.has(obj))
    freezeStatic(scenery, obj =>
      obj instanceof Mesh && !obj.userData.spin && !obj.userData.swim && !animatedTargets.has(obj))
    const dynamicAir = new Set<Object3D>()
    this.air.group.traverse(obj => {
      if (obj instanceof DirectionalLight) {
        dynamicAir.add(obj)
        dynamicAir.add(obj.target)
      }
    })
    const allowFreezeAir = !world.sky?.custom && !world.water?.custom
    freezeStatic(this.air.group, obj => allowFreezeAir && obj instanceof Mesh && !dynamicAir.has(obj))
    const cleanup = world.extendScene?.({
      scene: this.scene,
      camera: this.camera,
      course,
      style,
      grain: this.air.grain,
      animate: anim => this.animations.push(anim),
      onDispose: fn => this.sceneDisposers.push(fn),
    })
    if (cleanup) this.sceneDisposers.push(cleanup)
    this.line = undefined
    if (trail) this.setTrail(trail)
  }

  setTrail(trail: number[]) {
    if (this.line) {
      this.scene.remove(this.line)
      this.line.geometry.dispose()
      const material = this.line.material as MeshBasicMaterial
      material.dispose()
    }
    this.line = makeTrail(this.course, trail)
    if (this.line) this.scene.add(this.line)
  }

  jumpIn() {
    this.initial = true
    this.boost = this.pitch = this.roll = 0
  }

  kick() { this.boost = 1 }

  private preview(time: number) {
    const f = this.course.frame(0)
    const camera = this.camera
    const narrow = Math.max(0, 1 - camera.aspect / 1.5)
    const dir = Math.sign(f.bank)
    const cameraCfg = this.activeWorld?.camera
    camera.fov = 63 + 19 * narrow
    const land = cameraCfg?.landscape
    if (land) {
      const sign = land.mirrorByBank ? dir : 1
      const baseX = land.position[0] + (land.narrowX ?? 0) * narrow
      const baseY = land.absoluteY ? land.position[1] : f.y + land.position[1]
      const baseYaw = land.yaw + (land.narrowYaw ?? 0) * narrow
      camera.position.set(baseX * sign, baseY, land.position[2])
      camera.rotation.set(land.pitch, baseYaw * sign, 0, 'YXZ')
    } else {
      camera.position.set((-20 + 10 * narrow) * dir, f.y + 17, 19)
      camera.rotation.set(-.24, (-.218 - .39 * narrow) * dir, 0, 'YXZ')
    }
    const shot = cameraCfg?.portrait
    if (shot && camera.aspect < 1) {
      const t = MathUtils.smoothstep(1 - camera.aspect, 0, .46)
      const [x, y, z] = shot.position
      const p = camera.position
      p.set(MathUtils.lerp(p.x, x, t), MathUtils.lerp(p.y, f.y + y, t), MathUtils.lerp(p.z, z, t))
      camera.rotation.y = MathUtils.lerp(camera.rotation.y, shot.yaw, t)
      if (shot.pitch !== undefined) camera.rotation.x = MathUtils.lerp(camera.rotation.x, shot.pitch, t)
      if (cameraCfg?.portraitPitchOffset) camera.rotation.x += t * cameraCfg.portraitPitchOffset
      camera.fov += t * (shot.fov ?? 5)
    }
    // A very slow arc gives near scenery parallax without moving the controls.
    if (time && this.settings.motion) {
      const sway = Math.sin(time * .23)
      camera.position.x += sway * 1.6
      camera.position.y += .68 * Math.sin(time * .37)
      camera.rotation.y += sway * .012
    }
  }

  private follow(rider: Rider, dt: number) {
    const { s, speed, lateral, offset, height } = rider
    const f = this.course.frame(s)
    const ahead = this.course.frame(s + speed * .52)
    const p = point(f, offset)
    const moving = this.settings.motion
    const camera = this.camera
    // Keep pitch stable on takeoff. Aim down the face, not at a moving landing point.
    const slope = (elevation(ahead, offset) - p.y) / (speed * .52)
    const heightOverDeck = Math.max(0, height - p.y)
    const pitch = MathUtils.clamp(Math.atan(slope) * .63 - .162 - heightOverDeck * .018, -.43, .15)
    const curve = ahead.heading - f.heading
    const lean = moving ? MathUtils.clamp(-curve * .26 - lateral * .004 + incline(f, offset) * .08, -.16, .16) : 0
    this.pitch = this.initial ? pitch : MathUtils.damp(this.pitch, pitch, 8, dt)
    this.roll = this.initial ? lean : MathUtils.damp(this.roll, lean, 6, dt)
    this.boost = Math.max(0, this.boost - dt * 1.65)
    const yaw = f.heading + curve * .63 + Math.atan2(lateral, speed) * .24 - offset * .009
    this.yaw = this.initial ? yaw : MathUtils.damp(this.yaw, yaw, 15, dt)
    camera.position.set(p.x, height + 2.42, p.z)
    camera.rotation.set(this.pitch, -this.yaw, this.roll, 'YXZ')
    // Let the optics ease back after a pad instead of popping on every impulse.
    const wide = moving ? MathUtils.clamp((speed - 30) * .42, -3, 10) + this.boost * 5 : 0
    this.field = this.initial ? wide : MathUtils.damp(this.field, wide, 10, dt)
    camera.fov = this.settings.fov + this.field
    this.initial = false
  }

  draw(time: number, rider?: Rider, dt = 0) {
    if (rider) {
      this.follow(rider, dt)
      // Only drop resolution after sustained load. Ignore a single slow map change.
      if (this.settings.quality === 'Auto' && this.scale > .63) {
        this.slow = Math.max(0, this.slow + (dt > .028 ? dt : -dt * 2))
        if (this.slow > 1.3) {
          this.scale *= .78
          this.slow = 0
          this.resize()
        }
      }
    } else this.preview(time)
    if (this.line) this.line.visible = Boolean(rider && 'mode' in rider && rider.mode === 'play' && this.settings.ghost)
    this.camera.updateProjectionMatrix()
    const useReflection = this.settings.quality !== 'Low' && this.scale > .8
    this.air?.update(time, useReflection, rider?.s ?? 0)
    const s = rider?.s ?? 0
    const hasRider = Boolean(rider)
    const motion = this.settings.motion
    for (const anim of this.animations) {
      if (anim.requiresRider && !hasRider) continue
      if (anim.requiresMotion && !motion) continue
      if (anim.stationRange && (s <= anim.stationRange[0] || s >= anim.stationRange[1])) continue
      anim.update(motion ? time : 0)
    }
    this.weather?.update(motion && hasRider ? time : 0, this.renderer.domElement.height, rider?.speed ?? 0, this.boost)
    this.air?.renderReflection(this.renderer, this.scene, this.camera, useReflection, this.weather?.group)
    const usePost = this.settings.quality !== 'Low' && this.scale >= 0.85
    this.post.render(this.scene, this.camera, usePost)
  }

  dispose() {
    this.air?.dispose()
    this.weather?.dispose()
    release(this.scene, this.sceneDisposers)
    this.opaqueDepthMaterial.dispose()
    this.post.dispose()
  }
}
