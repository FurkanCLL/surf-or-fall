import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FogExp2, InstancedMesh,
  MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Texture, WebGLRenderer,
} from 'three'
import { point, elevation, incline, type Course, type Rider } from '../game/types'
import type { Preferences } from '../game/profile'
import { makeAtmosphere } from './atmosphere'
import { paletteFor } from './palette'
import { makeTrack } from './track'
import { makeScenery } from './scenery'
import { makeMotion } from './motion'

// Turn the previous fastest run into an optional translucent racing line.
function makeTrail(course: Course, samples: number[]) {
  const pos: number[] = [], indices: number[] = []
  for (let i=0; i<samples.length; i+=2) {
    const f = course.frame(i*2)
    const offset = samples[i]/10
    for (const side of [-.14,.14]) {
      const p = point(f,offset+side)
      pos.push(p.x,Math.max(p.y,samples[i+1]/10+incline(f,offset)*side)+.17,p.z)
    }
    if (i) indices.push(i-2,i-1,i, i-1,i+1,i)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setIndex(indices)
  return new Mesh(geo,new MeshBasicMaterial({
    color:0xffe336, transparent:true, opacity:.86, depthWrite:false, side:DoubleSide,
  }))
}

// Course meshes share materials and textures within one scene. Release each only once.
function release(scene: Scene) {
  const resources = new Set<{dispose():void}>()
  scene.traverse(obj => {
    if (!(obj instanceof Mesh)) return
    if (obj instanceof InstancedMesh) resources.add(obj)
    resources.add(obj.geometry)
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      resources.add(mat)
      for (const value of Object.values(mat)) if (value instanceof Texture) resources.add(value)
    }
  })
  resources.forEach(asset => asset.dispose())
  scene.clear()
}

// Portrait crops need their own sightlines. Keep the main landmark in
// the gap between the centered crest and the controls below the ramp.
// Each entry gives camera X, height over the start, distance back and yaw.
const portraitViews: Record<string,[number,number,number,number]> = {
  'sunset-bay':[-16,22,32,-.53],
  breakwater:[15,19,29,.26],
  typhoon:[-12,18,42,-.57],
  snowline:[21,20,37,.38],
  avalanche:[-20,20,37,-.29],
  'red-mesa':[-14,20,40,-.122],
  'dry-river':[26,19,38,.22],
  bloom:[-16,16,35,-.17],
  'torii-pass':[24,15,37,.64],
  'polar-night':[17,15,42,.265],
  eventide:[11,15,39,.047],
  'night-shift':[-15,18,28,-.48],
  'golden-fields':[-14,19,35,-.14],
  'paper-world':[15,17,36,.22],
}

export class View {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(60,1,.13,1800)
  private course!: Course
  private air?: ReturnType<typeof makeAtmosphere>
  private weather?: ReturnType<typeof makeMotion>
  private flows: Array<(time:number)=>void> = []
  private rotors: Array<(time:number)=>void> = []
  private swimmers: Array<(time:number)=>void> = []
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
    this.renderer = new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.renderer.shadowMap.enabled = true
    this.resize()
  }

  resize() {
    this.camera.aspect = innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
    // Limit fill rate on high-DPI screens without reducing HUD resolution.
    const cap = this.settings.quality === 'High' ? 3600000 : this.settings.quality === 'Low' ? 830000 : 2200000
    const ratio = Math.min(devicePixelRatio,Math.sqrt(cap/(innerWidth*innerHeight)))
    this.renderer.setPixelRatio(ratio * this.scale)
    this.renderer.setSize(innerWidth,innerHeight,false)
  }

  refreshQuality() {
    this.slow = 0
    this.scale = 1
    this.resize()
  }

  load(course: Course, trail?: number[]) {
    this.air?.dispose()
    this.weather?.dispose()
    release(this.scene)
    this.course = course
    const style = paletteFor(course)
    this.scene.background = new Color(style.haze)
    const density = course.theme==='venice' ? .00455 : course.theme==='meadow' ? .0027 : course.theme==='paper' ? .0024 : course.theme==='city' ? .0028 : course.theme==='cloud' ? .0026 : style.dark ? .0038 : .0034
    this.scene.fog = new FogExp2(style.haze,density)
    this.air = makeAtmosphere(course,style)
    this.weather = makeMotion(course)
    const scenery = makeScenery(course,this.air.grain)
    this.flows = []
    this.rotors = []
    this.swimmers = []
    scenery.traverse(obj => {
      if(obj.userData.flow)this.flows.push(obj.userData.flow)
      if(obj.userData.spin)this.rotors.push(obj.userData.spin)
      if (obj.userData.swim) this.swimmers.push(obj.userData.swim)
      if (obj instanceof Mesh && !(obj.material instanceof MeshBasicMaterial)) {
        obj.castShadow = !obj.userData.spin && !obj.userData.flow
        obj.receiveShadow = true
      }
    })
    this.scene.add(this.air.group,makeTrack(course,style,this.scene.fog),scenery,this.weather.group)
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
    this.line = makeTrail(this.course,trail)
    if (this.line) this.scene.add(this.line)
  }

  jumpIn() {
    this.initial = true
    this.boost = this.pitch = this.roll = 0
  }

  kick() { this.boost = 1 }

  private preview(time:number) {
    const f = this.course.frame(0)
    const camera = this.camera
    const narrow = Math.max(0,1-camera.aspect/1.5)
    const dir = Math.sign(f.bank)
    camera.fov = 63+19*narrow
    camera.position.set((-20+10*narrow)*dir,f.y+17,19)
    camera.rotation.set(-.24,(-.218-.39*narrow)*dir,0,'YXZ')
    if (this.course.theme==='venice') {
      camera.position.set(-10+8*narrow,41,20)
      camera.rotation.set(-.19,-.214,0,'YXZ')
    } else if (this.course.theme==='meadow') {
      camera.position.set(-16+9*narrow,f.y+15,21)
      camera.rotation.set(-.20,-.24-.34*narrow,0,'YXZ')
    } else if (this.course.theme==='paper') {
      camera.position.set(17-9*narrow,f.y+14,22)
      camera.rotation.set(-.19,.24+.34*narrow,0,'YXZ')
    }
    const shot=portraitViews[this.course.id]
    if(shot && camera.aspect<1) {
      const t=MathUtils.smoothstep(1-camera.aspect,0,.46)
      const [x,y,z,yaw]=shot
      const p=camera.position
      p.set(MathUtils.lerp(p.x,x,t),MathUtils.lerp(p.y,f.y+y,t),MathUtils.lerp(p.z,z,t))
      camera.rotation.y=MathUtils.lerp(camera.rotation.y,yaw,t)
      // Leave space for the crest above the active horizon on tall screens.
      if(this.course.id==='eventide')camera.rotation.x+=t*.124
      camera.fov+=t*5
    }
    // A very slow arc gives near scenery parallax without moving the controls.
    if (time && this.settings.motion) {
      const sway = Math.sin(time*.23)
      camera.position.x += sway*1.6
      camera.position.y += .68*Math.sin(time*.37)
      camera.rotation.y += sway*.012
    }
  }

  private follow(rider: Rider, dt: number) {
    const {s,speed,lateral,offset,height} = rider
    const f = this.course.frame(s)
    const ahead = this.course.frame(s+speed*.52)
    const p = point(f,offset)
    const moving = this.settings.motion
    const camera = this.camera
    // Keep pitch stable on takeoff. Aim down the face, not at a moving landing point.
    const slope = (elevation(ahead,offset)-p.y)/(speed*.52)
    const heightOverDeck = Math.max(0,height-p.y)
    const pitch = MathUtils.clamp(Math.atan(slope)*.63-.162-heightOverDeck*.018,-.43,.15)
    const curve = ahead.heading-f.heading
    const lean = moving ? MathUtils.clamp(-curve*.26-lateral*.004+incline(f,offset)*.08,-.16,.16) : 0
    this.pitch = this.initial ? pitch : MathUtils.damp(this.pitch,pitch,8,dt)
    this.roll = this.initial ? lean : MathUtils.damp(this.roll,lean,6,dt)
    this.boost = Math.max(0,this.boost-dt*1.65)
    const yaw = f.heading + curve*.63 + Math.atan2(lateral,speed)*.24 - offset*.009
    this.yaw = this.initial ? yaw : MathUtils.damp(this.yaw,yaw,15,dt)
    camera.position.set(p.x,height+2.42,p.z)
    camera.rotation.set(this.pitch,-this.yaw,this.roll,'YXZ')
    // Let the optics ease back after a pad instead of popping on every impulse.
    const wide = moving ? MathUtils.clamp((speed-30)*.42,-3,10)+this.boost*5 : 0
    this.field = this.initial ? wide : MathUtils.damp(this.field,wide,10,dt)
    camera.fov = this.settings.fov+this.field
    this.initial = false
  }

  draw(time: number, rider?: Rider, dt = 0) {
    if (rider) {
      this.follow(rider,dt)
      // Only drop resolution after sustained load. Ignore a single slow map change.
      if (this.settings.quality === 'Auto' && this.scale>.63) {
        this.slow = Math.max(0,this.slow+(dt>.028 ? dt : -dt*2))
        if (this.slow>1.3) {
          this.scale *= .78
          this.slow = 0
          this.resize()
        }
      }
    } else this.preview(time)
    if (this.line) this.line.visible = Boolean(rider && 'mode' in rider && rider.mode==='play' && this.settings.ghost)
    this.camera.updateProjectionMatrix()
    this.air?.update(time,this.settings.quality !== 'Low' && this.scale > .8,rider?.s ?? 0)
    if (rider && rider.s>1580 && rider.s<2320 && this.settings.motion) {
      for (const swim of this.swimmers) swim(time)
    }
    // A cached shadow would leave a stationary blade behind each moving rotor.
    for(const flow of this.flows)flow(this.settings.motion ? time : 0)
    for(const spin of this.rotors)spin(this.settings.motion ? time : 0)
    this.weather?.update(this.settings.motion && rider ? time : 0,this.renderer.domElement.height,rider?.speed ?? 0,this.boost)
    this.renderer.render(this.scene,this.camera)
  }
}
