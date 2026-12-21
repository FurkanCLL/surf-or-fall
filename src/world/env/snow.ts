import { Landscape, mix, radial, TAU, type P } from './kit'
import { mound } from './island'

// The snow line dips into gullies and climbs exposed ridges. Keep a jagged
// profile even on the more distant summits visible from the valley floor.
function summit(b: Landscape, p: P, r: number, h: number, ice: boolean) {
  const phase = p[0] + p[2]
  const peak = radial(p, r * 0.26, h, phase)
  const n = 20
  const points = Array.from({ length: n }, (_, j) => {
    const theta = phase + j * TAU / n
    const ridge = j % 2 === 0
    const saw = Math.sin(theta * 3 + 0.72) * 0.07 + Math.cos(theta * 7) * 0.095
    const base = radial(p, r * (0.96 + saw), -3, theta)
    const cliff = radial(mix(base, peak, 0.36 + saw), r * (ridge ? 0.08 : -0.035), 0, theta)
    const boundary = mix(base, peak, (ridge ? 0.77 : 0.54) + saw)
    const snow = radial(boundary, r * (ridge ? 0.03 : -0.086), 0, theta)
    const ridgeLine = radial(mix(snow, peak, 0.63), r * (ridge ? 0.045 : -0.025), 0, theta + 0.13)
    return { base, cliff, snow, ridgeLine }
  })
  for (let j = 0; j < n; j++) {
    const a = points[j], c = points[(j + 1) % n]
    const shade = 0.94 + Math.sin(j * 6.1 + phase) * 0.18
    const dark = ice ? 0x3e84c2 : 0x525c72
    const rock = ice ? 0x69d5ec : 0x8997af
    const white = ice ? 0xb9fdff : 0xf3faff
    // Carry the rock facets down to the valley floor in staggered spurs.
    const rib=radial(mix(a.cliff,c.base,.42),r*.062,0,phase+(j+.5)*TAU/n)
    b.tri(a.base,c.base,rib,dark,.55,.72,shade)
    b.tri(a.base,a.cliff,rib,dark,.64,shade,.79)
    b.tri(c.base,c.cliff,rib,rock,.49,.78,.62)
    b.tri(a.cliff,c.cliff,rib,dark,shade,1,.69)
    b.tri(a.cliff, c.cliff, c.snow, rock, shade * 0.92, shade, 0.96)
    const tongue=mix(a.cliff,c.snow,.5+.28*Math.sin(j+phase))
    b.tri(a.cliff,tongue,a.snow,rock,shade,.74,1)
    b.tri(tongue,c.snow,a.snow,j%3===0?white:rock,.78,1,1.08)
    b.quad(a.snow, c.snow, c.ridgeLine, a.ridgeLine, white, shade * 0.92, 1)
    b.tri(a.ridgeLine, c.ridgeLine, peak, j % 5 === 0 ? rock : white, 1, 1, 1.16)
  }
  return peak
}

// Snow settles on the upper ledges, leaving darker vertical faces exposed.
export function islandSnow(
  b: Landscape,
  p: P,
  r: number,
  h: number,
  ice: boolean,
  peak = false,
  meadow = b.variant === 2 && !ice,
) {
  if (peak) return summit(b, p, r, h, ice)
  const rock = ice ? 0x377fbb : 0x536375
  const cliff = ice ? 0x79dce8 : 0x7b8490
  const cap = ice ? 0xc8ffff : meadow ? 0x97bc49 : 0xf9fcff
  const top = mound(b, p, r, [
    [1, -4, 0, 0.54],
    [0.83, h * 0.32, rock, 0.81],
    [0.72, h * 0.67, cliff, 0.97],
    [0.6, h * 0.89, meadow ? 0x42673a : rock, 0.77],
    [0.55, h, cap, 1.04],
  ])
  for (let j = 0; j < 13; j++) {
    const center = radial(p, r * 0.74, h * 0.23, j * 2.4)
    b.rock(center, r * 0.18, h * b.rand(0.31, 0.55), r * 0.21, b.pick([cliff, rock]))
  }
  return top
}
