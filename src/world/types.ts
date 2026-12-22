import type {
  FogExp2, Group, MeshLambertMaterial, Object3D, PerspectiveCamera, Scene, Texture, Vector3,
} from 'three'
import type { Course } from '../game/types'
import type { Landscape } from './env/kit'

export type Palette = {
  zenith: number
  horizon: number
  haze: number
  light: number
  deep: number
  shoal: number
  accent: number
  pad: number
  dark: boolean
  elevation: number
  azimuth: number
}

export interface SkyBuildContext {
  course: Course
  style: Palette
  grain: Texture
  sun: Vector3
}

export interface SkyConfig {
  peak?: number
  polar?: boolean
  forest?: boolean
  metro?: boolean
  planet?: boolean
  storm?: boolean
  neonMoon?: boolean
  paper?: boolean
  custom?(ctx: SkyBuildContext): {
    group: Group
    update?(time: number): void
    dispose?(): void
  }
}

export interface WaterBuildContext {
  course: Course
  style: Palette
  grain: Texture
  sun: Vector3
}

export interface WaterConfig {
  reflections?: boolean
  dry?: boolean
  lava?: boolean
  snow?: boolean
  rough?: boolean
  clouds?: boolean
  paper?: boolean
  custom?(ctx: WaterBuildContext): {
    group: Group
    update?(time: number, mirrors: boolean): void
    dispose?(): void
  }
}

export interface TrackDeckContext {
  course: Course
  style: Palette
  fog: FogExp2
}

export interface TrackStyleConfig {
  deckStyle?: 'standard' | 'canal' | 'meadow' | 'paper'
  divisions?: number
  railColor?: number
  ribColor?: number
  gateColor?: number
  customDeck?(ctx: TrackDeckContext): Group | { group: Group; update?(time: number): void; dispose?(): void }
}

export type ParticleKind = 'wind' | 'snow' | 'petals' | 'fireflies' | 'embers' | 'seeds' | 'scraps'

export interface MotionHandle {
  group: Group
  update(time: number, height: number, speed: number, kick: number): void
  dispose(): void
}

export interface ParticleConfig {
  kind?: ParticleKind
  tint?: number
  count?: number
  custom?(course: Course): MotionHandle
}

export interface PreviewCameraShot {
  position: [x: number, y: number, z: number]
  yaw: number
  pitch?: number
  fov?: number
}

export interface PreviewCameraConfig {
  landscape?: {
    position: [x: number, y: number, z: number]
    pitch: number
    yaw: number
    narrowX?: number
    narrowYaw?: number
    mirrorByBank?: boolean
    absoluteY?: boolean
  }
  portrait?: PreviewCameraShot
  portraitPitchOffset?: number
}

export type SurfaceFinishSpec =
  | string
  | { key: string; fragment: string; emissive?: string }
  | ((material: MeshLambertMaterial, course: Course, grain: Texture, onDispose?: (fn: () => void) => void) => void)

export interface SceneAnimation {
  update(time: number): void
  target?: Object3D
  stationRange?: [number, number]
  // Skip entirely when reduced motion is active, instead of passing time 0.
  requiresMotion?: boolean
  // Skip when no active rider is present (e.g. menu preview).
  requiresRider?: boolean
}

export interface GraphicsConfig {
  exposure?: number        // default 1.0 (soft filmic/ACES highlight rolloff)
  bloomStrength?: number   // default 0.16 (0 disables bloom cleanly)
  bloomThreshold?: number  // default 0.82
  bloomRadius?: number     // default 1.0
  sunScatter?: number      // default 0.32 (atmospheric sun-glow fog blend)
  wrapDiffuse?: number     // default 0.42 (0 = harsh Lambert, 0.4-0.55 = soft storybook wrap)
  aoStrength?: number      // default 0.28 (grounded height/slope ambient occlusion)
  vignette?: number        // default 0.12 (subtle edge vignette framing)
  warmShadow?: number      // default 0.22 (cool/warm bounce tint on shaded faces)
}

export interface MapWorld {
  palette: Palette
  fogDensity?: number
  shadowOffset?: [number, number, number]
  sky?: SkyConfig
  water?: WaterConfig
  track?: TrackStyleConfig
  particles?: ParticleConfig
  camera?: PreviewCameraConfig
  graphics?: GraphicsConfig
  surfaceFinish?: SurfaceFinishSpec | null
  buildScenery(landscape: Landscape): void
  extendScene?(ctx: {
    scene: Scene
    camera: PerspectiveCamera
    course: Course
    style: Palette
    grain: Texture
    animate: (anim: SceneAnimation) => void
    onDispose: (fn: () => void) => void
  }): void | (() => void)
}
