// The same station and lateral offset describe a point in physics and in the world.
export type Theme = 'coast' | 'alpine' | 'desert' | 'city' | 'sakura' | 'aurora' | 'cloud' | 'grove'
export type Grade = 'Easy' | 'Medium' | 'Hard'
export interface Frame {
  x: number
  y: number
  z: number
  // Heading in radians. A positive angle turns toward +X from -Z.
  heading: number
  width: number // horizontal half-width
  bank: number // rise in metres per metre right, signed
}
export interface Gap { start: number; end: number; double: boolean }
// Station is the pad centre, length runs along the route, side is a fraction of half-width.
export interface Boost { s: number; side: number; length: number }
export interface Course {
  id: string
  name: string
  theme: Theme
  grade: Grade
  seed: number
  length: number
  frame(s: number): Frame
  gaps: Gap[]
  boosts: Boost[]
  checkpoints: number[]
}
export interface Rider {
  s: number
  offset: number
  height: number // absolute world Y of feet
  speed: number // metres per second
  lateral: number // metres per second
  elapsed: number
  peak: number
  grounded: boolean
  finished: boolean
  boosts: number // number of successful boosts
  checkpoint: number // count passed
}
export interface Controls {
  turn: number // -1 left, +1 right
  pump: number // +1 dive, -1 lift
  jump: boolean // single pulse
}

// Positive offsets stay to the rider's right around bends.
export function point(f: Frame, offset = 0, up = 0) {
  return {
    x: f.x + Math.cos(f.heading) * offset,
    y: f.y + f.bank * offset + up,
    z: f.z + Math.sin(f.heading) * offset,
  }
}
