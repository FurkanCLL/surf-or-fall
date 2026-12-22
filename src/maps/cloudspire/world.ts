import { Mesh } from 'three'
import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { flock, mound } from '../../world/env/island'
import { HighlandAtlas } from '../../world/env/highlandAtlas'
import { windHarp } from '../../world/env/relics'
import type { MapWorld } from '../../world/types'

// Keep the limestone warm, with lapis roofs and a little vermilion cloth.
const wall = 0xfff0cc, trim = 0xe9ceb0, stone = 0x9a8190, marble = 0xfffaf1
const gold = 0xffba39, bronze = 0x995521, cherry = 0xd8274b
const night = 0x173560, blue = 0x2758a5, teal = 0x047589, glass = 0x55ede6
const leaf = [0x45966a, 0x4ab275, 0x7ab845, 0xb5c94b]
const bloom = [0xffc7aa, 0xff8a94, 0xffb166, 0xca9ae1]
const up = (p: P, y: number) => add(p, 0, y, 0)

// A local coordinate system for the keel, wings, and other tilted shapes.
const basis = (p: P, angle: number, scale = 1) => {
  const u = Math.cos(angle) * scale, v = Math.sin(angle) * scale
  return (x: number, y: number, z: number) => add(p, u * x - v * z, y * scale, v * x + u * z)
}

function pennant(b: Landscape, p: P, size: number, color = cherry) {
  const pole = up(p, size)
  b.pole(p, pole, size * .046, gold)
  const at = basis(pole, .37, size)
  // The split ends pick up the prevailing wind, even on smaller towers.
  const end = at(1.63, -.26, .15), fold = at(.71, -.07, -.19)
  b.quad(pole, fold, up(fold, -.43 * size), up(pole, -.47 * size), color, .84, 1.3)
  b.tri(fold, end, up(fold, -.34 * size), color)
  b.tri(up(fold, -.25 * size), up(end, -.32 * size), up(fold, -.43 * size), color)
}

function cloudBank(b: Landscape, p: P, r: number) {
  // Tint each edge separately to retain the appearance of scattered light
  // below the shadow of a flying island.
  for (let i = 0; i < 10; i++) {
    const body = radial(p, b.rand(0, r * .75), b.rand(-.06, .08) * r, b.rand(0, TAU))
    const width = b.rand(.26, .65) * r
    const height = width * b.rand(.36, .79)
    const top = up(body, height), bottom = up(body, -height * .77)
    for (let j = 0; j < 8; j++) {
      const shoulder = (a: number) => radial(body, width * .76, height * .65, a)
      const belly = (a: number) => radial(body, width, 0, a)
      const a = j * TAU / 8, c = (j + 1) * TAU / 8
      b.glow.tri(shoulder(a), shoulder(c), top, 0xfffcfa, .96, .96, 1.12)
      b.glow.quad(belly(a), belly(c), shoulder(c), shoulder(a), 0xf7f6ff, .83, 1)
      b.glow.tri(bottom, belly(a), belly(c), 0xd7e3ff, .76, 1, 1)
    }
  }
}

function tree(b: Landscape, p: P, h: number, blossoms: boolean) {
  const x = h * .18
  b.cone(p, h * .06, h * .75, .04, 0x684338, 5, x, 0, false)
  const colour = b.pick(blossoms ? bloom : leaf)
  if (!blossoms && b.rand() < .68) {
    b.rock(up(p, h * .57), x * .7, h * .52, x * .72, colour)
    return
  }
  for (let i = 0; i < 4; i++) {
    const tip = radial(p, h * .27, h * b.rand(.57, .84), i * 1.67)
    b.pole(add(p, x * .43, h * .3, 0), tip, x * .14, 0x744338, .36)
    b.rock(tip, h * .28, h * .26, h * .31, colour)
  }
  b.rock(up(p, h * .91), h * .39, h * .28, h * .37, colour)
}

// Water spills over the turf, accelerates in a shallow arc and dissolves
// into a small bank of spray rather than stopping at the rock's underside.
function falls(b: Landscape, p: P, r: number, angle: number) {
  const at = basis(p, angle)
  const drop = Math.max(21, p[1] - b.rand(4, 17))
  const width = r * .22
  const lip = (u: number, t: number) => at(
    r * (.92 + .19 * t + .04 * Math.sin(u * 2.7)), .52 - drop * t * t,
    u * width * (1 - .35 * t) + .47 * Math.sin(u * 4 + t))
  const n = 15
  for (let i = 0; i < n; i++) {
    const l = 2 * i / n - 1, h = 2 * (i + 1) / n - 1
    const tint = b.pick([0x45dfe2, 0x95f6eb, 0x64eaea, 0x2cc8db, 0xdeffff])
    const pool = (u: number) => at(.21 * r, .52, width * u * .19)
    b.glow.quad(pool(l), pool(h), lip(h, 0), lip(l, 0), tint, .65, 1.12)
    for (let k = 0; k < 7; k++) {
      const start = k / 7, end = (k + 1) / 7
      const colour = k === 0 ? 0xbdfbff : tint
      b.glow.quad(lip(l, start), lip(h, start), lip(h, end), lip(l, end), colour, 1.1, .96)
    }
    if (i % 2) {
      const glint = lip(l, b.rand(.12, .75))
      b.glow.pole(radial(glint, .6, 0, angle), radial(glint, 1.2, -b.rand(3, 14), angle), .16, marble, .14)
    }
    b.glow.rock(lip(l, b.rand(.03, .13)), .8, .54, .8, 0xe2ffff)
  }
  cloudBank(b, lip(0, 1), width * 2.9)
}

function island(b: Landscape, p: P, r: number, spill = false, orchard = false) {
  // The lower strata taper into clusters of long prismatic roots.
  mound(b, p, r, [
    [.065, -r * 1.24, stone, .42], [.5, -r * .76, 0x63627b, .71], [.78, -r * .42, 0x908297, .82],
    [1, -r * .14, 0xc79983, .97], [1, -r * .05, 0x428054, .75], [.88, 0, 0x83c552, 1.17],
  ], 15)
  const spillAngle = p[0] > 0 ? 2.26 : .89
  for (let i = 0; i < 14; i++) {
    const a = (i + b.rand(-.19, .19)) * TAU / 14
    const bottom = radial(p, r * .58, -r * .33, a)
    const h = b.rand(.23, .88) * r
    const size = b.rand(.085, .20) * r
    const mineral = b.pick([0xb89894, 0x8a7790, 0x9f8794, 0xc29372])
    b.cone(up(bottom, -h), size * .2, h, size, mineral, 5, 0, 0, false)
    b.cone(up(bottom, -h * 1.2), 0, h * .21, size * .23, i % 4 === 0 ? glass : stone, 5, 0, 0, false)
    if (spill && Math.abs(spillAngle - a) < .37) continue
    const shrub = radial(p, r * b.rand(.67, .89), -.025 * r, a)
    b.rock(shrub, r * .19, r * b.rand(.08, .2), r * .17, b.pick(leaf))
    if (i % 3 === 0) {
      const spot = radial(p, r * .64, -r * .025, a)
      tree(b, spot, r * b.rand(.32, .54), orchard || b.rand() < .29)
    }
    if (i % 2 === 0) {
      // Trailing leaves and hanging flowers break up the turf line.
      for (let k = 0; k < 3; k++) {
        const trail = radial(p, r * .92, -r * b.rand(.08, .22), a + .063 * k)
        b.rock(trail, r * .061, r * b.rand(.12, .26), r * .064, b.pick(leaf))
      }
    }
    if (orchard) {
      // Short clusters of wildflowers, tucked between tufts of long grass.
      for (let k = 0; k < 7; k++) {
        const bud = radial(p, r * (.47 + .09 * Math.sin(i + k)), .07, a + .043 * k)
        const height = r * (.024 + .018 * Math.sin(k) ** 2)
        const tip = add(bud, .18, height, .12)
        b.tri(add(bud, -.12, 0, 0), add(bud, .12, 0, 0), tip, 0x30794b)
        const tint = [0xffd24b, 0xfffcde, 0xff6592][(i + k) % 3]
        for (let petal = 0; petal < 4; petal++) {
          const angle = petal * TAU / 4
          b.glow.tri(tip, radial(tip, .34, .23, angle), radial(tip, .23, .15, angle + TAU / 4), tint)
        }
      }
    }
  }
  if (spill) falls(b, p, r, spillAngle)
}

function spire(b: Landscape, p: P, r: number, h: number, roof: number, ornate = false) {
  const sides = ornate ? 12 : 8
  const cap = up(p, h)
  const cone = (y: number, base: number, top: number, height: number, tint: number) =>
    b.cone(up(p, y), r * base, height, r * top, tint, sides, 0, 0, false)
  cone(0, 1.11, .94, h, wall)
  cone(0, 1.15, 1.15, h * .09, trim)
  cone(h * .44, 1.06, 1.04, r * .14, gold)
  cone(h - r * .47, 1.05, 1.22, r * .48, trim)
  cone(h, 1.28, 1.28, r * .23, wall)
  for (let i = 0; i < sides; i++) {
    const a = (i + .5) * TAU / sides
    // Cut pointed lancet windows into the upper storey.
    const win = (side: number, y: number, inset = 0) =>
      radial(p, r * (1.039 + inset) * Math.cos(Math.PI / sides), y, a + side * 1.43 / sides)
    const base = h * .61, top = h * .82
    b.quad(win(-1, base), win(1, base), win(1, top), win(-1, top), night)
    b.tri(win(-1, top), win(1, top), win(0, top + r * .28), night)
    b.glow.quad(win(-.38, base, .012), win(.38, base, .012), win(.38, top, .012), win(-.38, top, .012), glass)
    if (ornate) {
      // Gilt tracery surrounds each lancet on the larger palace towers.
      for (const dir of [-1, 1]) {
        b.pole(win(dir, top, .02), win(0, top + r * .28, .02), r * .025, gold)
        b.pole(win(dir, base, .02), win(dir, top, .02), r * .022, marble)
      }
      const q = radial(p, r * 1.07, 0, a - Math.PI / sides)
      b.cone(q, r * .103, h, r * .07, marble, 5, 0, 0, false)
      b.cone(up(q, h), r * .115, r * .61, 0, gold, 5)
    }
  }
  // Flared tile eaves, brass ribs and a gilt needle above the crown.
  cone(h + .22 * r, 1.38, 1.38, .13 * r, gold)
  cone(h + .35 * r, 1.38, .84, .59 * r, roof)
  cone(h + .94 * r, .84, .13, 2.4 * r, roof)
  cone(h + 2.03 * r, .56, .52, .11 * r, gold)
  const peak = up(cap, 3.34 * r)
  b.cone(peak, r * .165, r * .72, 0, gold, 6)
  b.rock(peak, r * .2, r * .18, r * .2, gold)
  if (ornate) {
    for (let j = 0; j < sides; j += 2) {
      const a = j * TAU / sides
      const eave = radial(cap, 1.4 * r, .35 * r, a), hip = radial(cap, .86 * r, .94 * r, a)
      b.pole(eave, hip, r * .041, gold)
      b.pole(hip, peak, r * .04, gold, .57)
    }
    pennant(b, up(peak, .36 * r), r * 1.06)
  }
}

function palace(b: Landscape, p: P, r: number) {
  // Build outwards from the keep. Lower concentric terraces leave a view
  // of the painted roofs from below as well as from the opening camera.
  b.cone(p, .64 * r, .22 * r, .59 * r, wall, 18)
  b.cone(up(p, .19 * r), .64 * r, .035 * r, .64 * r, gold, 18)
  b.cone(up(p, .22 * r), .5 * r, .31 * r, .45 * r, wall, 16)
  b.cone(up(p, .53 * r), .49 * r, .18 * r, .35 * r, blue, 16)
  spire(b, up(p, .55 * r), .176 * r, 1.01 * r, blue, true)
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7
    const tower = radial(p, r * .414, r * .22, a)
    spire(b, tower, r * .117, r * b.rand(.61, .97), i % 2 ? blue : teal, i % 3 === 0)
  }
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10
    const tower = radial(p, r * .61, 0, a)
    spire(b, tower, r * .073, r * b.rand(.28, .61), i % 2 ? teal : blue)
    if (i % 2) {
      const tip = radial(p, r * .64, r * .208, a + TAU / 20)
      const cloth = (theta: number) => radial(tip, .036 * r, 0, a + theta * Math.PI / 2)
      b.quad(cloth(-1), cloth(1), up(cloth(1), -.12 * r), up(cloth(-1), -.12 * r), cherry)
      b.tri(up(cloth(1), -.12 * r), up(cloth(-1), -.12 * r), up(tip, -.17 * r), cherry)
    }
  }
}

function airship(b: Landscape, p: P, scale: number, yaw: number, colour: number) {
  const at = basis(p, yaw, scale)
  // Tension bands run around the silk envelope. Two rows of cables
  // cradle the gondola, with an open deck behind the little cabin.
  const knots = [-1, -.95, -.81, -.55, -.24, .15, .46, .74, .91, .98, 1]
  const panel = (i: number, j: number, band = 0) => {
    const x = knots[i], a = j * TAU / 16, r = (Math.sqrt(1 - x * x) + band) * (1 + .12 * x)
    return at(20 * x, 8.35 * r * Math.sin(a), 7.8 * r * Math.cos(a))
  }
  for (let i = 1; i < knots.length; i++) {
    for (let j = 0; j < 16; j++) {
      const tint = i === 1 || i === 10 ? gold : j % 4 === 0 ? colour : j % 4 === 1 ? trim : marble
      b.quad(panel(i - 1, j), panel(i, j), panel(i, j + 1), panel(i - 1, j + 1), tint)
      if (i === 3 || i === 6 || i === 8) b.pole(panel(i, j, .007), panel(i, j + 1, .007), .19 * scale, gold)
    }
  }
  for (const sign of [-1, 1]) {
    b.quad(at(-13, 0, sign * 4), at(-19, 0, sign * 9), at(-22, 0, sign * 8), at(-19, 0, sign * 2), colour)
    b.tri(at(-14, sign * 3.4, 0), at(-21, sign * 9, 0), at(-20, 0, 0), colour)
    b.pole(at(-21, sign * 9, 0), at(-20, 0, 0), scale * .3, gold)
    for (const i of [3, 4, 5, 6]) {
      b.pole(panel(i, sign < 0 ? 9 : 15), at(knots[i] * 11 + 1, -11, 2 * sign), .09 * scale, bronze)
    }
    const stem = (x: number) => at(x, -11 + .019 * x * x, sign * (2.45 - .022 * x * x))
    for (let x = -10; x < 10; x += 2) {
      const a = stem(x), c = stem(x + 2)
      const hull = (n: number) => at(n, -15 + .059 * n * n, 0)
      b.quad(a, c, hull(x + 2), hull(x), night)
      b.pole(a, c, .32 * scale, gold)
      if (x >= -4 && x <= 4) b.glow.rock(up(a, -scale), .4 * scale, .35 * scale, .48 * scale, 0xffcb58)
    }
    b.pole(at(-4, -11.8, sign * 2), at(-4, -9, sign * 2), .2 * scale, gold)
    b.pole(at(4, -11.8, sign * 2), at(4, -9, sign * 2), .2 * scale, gold)
    b.quad(at(-5, -9, sign * 2.7), at(5, -9, sign * 2.7), at(4, -8.2, 0), at(-4, -8.2, 0), colour)
  }
  pennant(b, at(-10, -9, 0), scale * 2.35)
}

// Two solid piers measure the actual extent of the route, so the rider
// passes through the centre arch even where the approach runs at an angle.
function aqueduct(b: Landscape, s: number, water: boolean) {
  const f = b.course.frame(s)
  const left = b.shore(-1, -f.z, 22)[0], right = b.shore(1, -f.z, 22)[0]
  const crown = f.y + 43
  const arch = (i: number) => {
    const t = i / 24
    return [left + (right - left) * t, crown - 4 - 26 * Math.pow(2 * t - 1, 2), f.z] as P
  }
  const span = right - left
  const deck: P = [(right + left) / 2, crown, f.z]
  b.box(deck, span, 2, 7, wall)
  if (water) b.glow.box(up(deck, 2), span, .25, 5.6, glass)
  for (const side of [-1, 1]) {
    const rim = add(deck, 0, 2, side * 3.1)
    b.box(rim, span, .43, .84, gold)
    for (let i = 0; i < 24; i++) {
      const a = add(arch(i), 0, 0, side * 2.5), c = add(arch(i + 1), 0, 0, side * 2.5)
      const top = (q: P) => [q[0], crown, q[2]] as P
      b.quad(a, c, top(c), top(a), i % 2 === 0 ? trim : wall)
      b.pole(a, c, .75, gold)
      b.pole(up(a, 1.3), up(c, 1.3), .47, marble)
      if (side === 1) {
        b.quad(a, c, add(c, 0, 0, -5), add(a, 0, 0, -5), trim)
        if (i % 2 === 1) pennant(b, add(top(a), 0, 2, .52), 3.7)
      }
    }
    const base: P = [side === 1 ? right : left, crown - 38, f.z]
    island(b, base, 19, water)
    spire(b, base, 7, 46, teal, true)
  }
}

// A pod of star-speckled sky whales follows the airships. Taper the
// spine upward into two separate flukes with a notch between them.
function whale(b: Landscape, p: P, scale: number, yaw: number) {
  // Keep the glowing markings and skin in their own pair of batches.
  b.section()
  const first = b.group.children.length
  const at = basis(p, yaw, scale)
  const spine = [
    [-39, 9, .9], [-33, 6, 1.9], [-27, 3, 2.4], [-20, 1, 3.8], [-12, 0, 6.1], [-3, 0, 8],
    [6, 0, 9.5], [14, .1, 10], [22, .45, 9], [27, .7, 7.3], [30, .9, 5], [31.5, 1.4, 2.1], [31.6, 1.6, .01],
  ]
  const skin = (i: number, j: number, margin = 0) => {
    const [x, y, r] = spine[i]
    return at(x, y + Math.sin(j * TAU / 20) * (r + margin), Math.cos(j * TAU / 20) * (r + margin) * .86)
  }
  for (let i = 0; i < spine.length - 1; i++) {
    for (let j = 0; j < 20; j++) {
      const belly = j >= 11 && j < 19
      const pigment = belly ? (j % 2 ? 0x9ecfd6 : 0xe7fbff) :
        (i > 1 && (j === 10 || j === 19) ? 0x043f6b : 0x137ba1)
      b.quad(skin(i, j), skin(i + 1, j), skin(i + 1, j + 1), skin(i, j + 1), pigment)
      if (!belly && i > 2 && i < 10 && b.rand() < .68) {
        const q = skin(i, j + .24, .02)
        const size = b.rand(.05, .46) * scale
        b.glow.rock(q, size, size, size, b.pick([0xffdb77, 0x68ffff, 0xf2faff]))
      }
    }
  }
  for (const sign of [-1, 1]) {
    const tip = (x: number, y: number, z: number) => at(x, y, z * sign)
    const eye = tip(21, .21, 7.86)
    b.rock(eye, 1.14 * scale, 1.04 * scale, .78 * scale, night)
    b.glow.rock(tip(21.33, .5, 8.52), .29 * scale, .31 * scale, .26 * scale, glass)
    // Two ridges on each wing and tail pick up the sky light.
    const flipper = [tip(11, -1, 6), tip(-6, -5, 18), tip(-17, -8, 24), tip(-8, -9, 16), tip(-1, -5, 6)]
    const fluke = [tip(-35, 7, .1), tip(-38, 10, 9), tip(-44, 13, 13), tip(-43, 11, 6), tip(-41, 9, .1)]
    for (const [fin, middle] of [[flipper, tip(-3, -5, 14)], [fluke, tip(-40, 10, 4)]] as [P[], P][]) {
      for (let i = 0; i < fin.length; i++) {
        const a = fin[i], c = fin[(i + 1) % fin.length]
        b.tri(a, c, middle, 0x218fa9)
        b.tri(a, c, up(middle, -1.47 * scale), 0xafd9d8)
        if (i === 1 || i === 2) b.pole(a, c, .28 * scale, gold)
      }
    }
  }
  b.tri(at(-14, 4, 0), at(-12, 10, 0), at(0, 7.8, 0), 0x137ba1)
  b.section()
  for (const mesh of b.group.children.slice(first)) {
    if (!(mesh instanceof Mesh)) continue
    const geo = mesh.geometry
    const position = geo.getAttribute('position')
    const origin = position.array.slice()
    // Sample the spine once. Two coefficients per vertex let the flukes
    // follow the body a little later in the stroke.
    const weights = new Float32Array(position.count * 2)
    for (let i = 0; i < position.count; i++) {
      const x = ((position.getX(i) - p[0]) * Math.cos(yaw) + (position.getZ(i) - p[2]) * Math.sin(yaw)) / scale
      const tail = Math.max(0, -x / 44)
      const amplitude = scale * (1.15 + 5 * tail * tail)
      weights[i * 2] = amplitude * Math.cos(x * .055)
      weights[i * 2 + 1] = amplitude * Math.sin(x * .055)
    }
    geo.computeBoundingSphere()
    geo.boundingSphere.radius += 9
    const swim = (time: number) => {
      const beat = time * 1.76 + p[2]
      const sin = Math.sin(beat), cos = Math.cos(beat)
      for (let i = 0; i < position.count; i++) {
        position.setY(i, origin[i * 3 + 1] + weights[2 * i] * sin + weights[2 * i + 1] * cos)
      }
      position.needsUpdate = true
      if (geo.hasAttribute('normal')) geo.computeVertexNormals()
    }
    mesh.userData.swim = swim
    b.animate({
      update: swim,
      target: mesh,
      stationRange: [1580, 2320],
      requiresMotion: true,
      requiresRider: true,
    })
  }
}

function wheel(b: Landscape, p: P, radius: number, angle: number, tilt: number, tint: number) {
  // The brass hoops share a hub. Different inclinations give the planets
  // a readable orbit even when looking straight down the track.
  const at = basis(p, angle, radius)
  const rim = (a: number) => at(Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt))
  for (let j = 0; j < 60; j++) {
    const current = rim(j * TAU / 60), next = rim((j + 1) * TAU / 60)
    b.pole(current, next, radius * .037, tint)
    if (j % 5 === 0) {
      b.rock(current, radius * .069, radius * .069, radius * .069, gold)
      b.pole(current, mix(current, p, .13), radius * .022, gold, .42)
    }
  }
}

function orrery(b: Landscape, p: P, size: number) {
  b.cone(p, size * .67, size * .26, size * .38, trim, 12)
  b.cone(up(p, .26 * size), size * .44, size * .12, size * .44, gold, 12)
  b.cone(up(p, .38 * size), size * .31, size * .39, size * .14, teal, 12)
  const hub = up(p, size * 1.7)
  wheel(b, hub, size, 0, .2, gold)
  wheel(b, hub, size * .92, 1.82, -.37, teal)
  wheel(b, hub, size * 1.28, -.35, 1.17, bronze)
  b.glow.rock(hub, size * .34, size * .34, size * .34, 0xffdb64)
  for (let j = 0; j < 7; j++) {
    const pos = radial(hub, .79 * size, .38 * size * Math.sin(j), j * TAU / 7)
    const r = size * b.rand(.06, .17)
    b.pole(hub, pos, size * .017, bronze)
    b.rock(pos, r, r, r, b.pick([blue, teal, cherry, marble]))
  }
}

function mill(b: Landscape, p: P, h: number) {
  const at = basis(p, .25, h)
  b.cone(p, .31 * h, h, .19 * h, wall, 10)
  b.cone(at(0, .61, 0), .32 * h, .04 * h, .32 * h, bronze, 10)
  b.cone(at(0, .96, 0), .31 * h, h * .49, 0, cherry, 10)
  b.pole(at(0, .88, 0), at(0, .88, .52), h * .042, gold)
  b.rock(at(0, .88, .54), .08 * h, .08 * h, .08 * h, gold)
  const phase = b.rand(0, TAU)
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + phase
    const sail = (r: number, t: number) =>
      at(r * Math.cos(a) - t * Math.sin(a), .88 + r * Math.sin(a) + t * Math.cos(a), .49 - t * .34)
    b.pole(sail(0, 0), sail(.94, 0), h * .026, bronze)
    b.quad(sail(.27, 0), sail(.92, 0), sail(.91, .18), sail(.29, .11), marble)
    b.quad(sail(.86, -.01), sail(.92, -.01), sail(.92, .186), sail(.86, .186), cherry)
    for (let j = 0; j < 5; j++) {
      const d = .28 + .144 * j
      b.pole(sail(d, 0), sail(d, .09 + d * .10), h * .01, bronze)
    }
  }
}

// A pair of jewel-set hoops frames the final run. Keep both rings roughly
// perpendicular to the local course so the outline reads as a single halo.
function sunGate(b: Landscape, s: number, radius: number) {
  const f = b.course.frame(s)
  const p: P = [f.x, f.y + 6, f.z]
  wheel(b, p, radius, f.heading, 0, gold)
  wheel(b, p, radius * 1.14, f.heading, .22, teal)
  const at = basis(p, f.heading, radius)
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24
    const jewel = (r: number, t: number, z = .08) => at(r * Math.cos(a + t), r * Math.sin(a + t), z)
    const peak = jewel(i % 2 ? 1.33 : 1.66, 0)
    const left = jewel(1.11, -.064), right = jewel(1.11, .064)
    b.tri(left, right, peak, gold)
    // Keep the inset visibly proud of the brass to avoid depth flicker.
    b.glow.tri(jewel(1.15, -.034, .087), jewel(1.15, .034, .087), jewel(i % 2 ? 1.27 : 1.48, 0, .087), 0xfffac3)
    b.pole(jewel(1.14, 0), jewel(.98, 0), .026 * radius, bronze)
  }
}

// On the outer rim, smaller islands can be much lighter than the ones
// along the path. Long shadows and spires give a sense of the city beyond.
function outskirts(b: Landscape, start: number, end: number) {
  for (let s = start; s < end; s += 82) {
    const f = b.course.frame(s)
    const high = b.rand(-44, 44)
    const r = b.rand(15, 35)
    const sign = Math.floor(s / 82) % 2 ? 1 : -1
    const base = up(b.shore(sign, -f.z, r, b.rand(96, 201)), f.y + high)
    mound(b, base, r, [[0, -r * 1.28, stone, .4], [.74, -r * .51, 0x927c97, .88],
      [1, -r * .09, trim, .88], [.86, 0, 0x89ca68, 1]], 9)
    for (let j = 0; j < 4; j++) {
      const shrub = radial(base, r * .54, 0, j * 1.57)
      b.canopy(shrub, r * .28, r * b.rand(.18, .32), b.pick(leaf), 2, 7)
    }
    if (high > 0) spire(b, base, r * .21, r * 1.09, b.pick([teal, blue]))
    else if (r > 22) b.dome(base, r * 0.26, r * 0.24, wall, 3, 8)
    cloudBank(b, [f.x + sign * b.rand(-110, 110), b.rand(-4, 8), f.z], b.rand(29, 53))
    cloudBank(b, [f.x - sign * b.rand(115, 210), f.y + b.rand(-47, 8), f.z], b.rand(22, 53))
  }
}

function buildCloudspire(b: Landscape) {
  const atlas = new HighlandAtlas()
  // Distance is measured on the centre line. Each island is moved away
  // from nearby bends, including those outside the camera's current view.
  const beside = (s: number, side: number, r: number, height: number) => {
    const f = b.course.frame(s)
    return up(b.shore(side, -f.z, r), f.y + height)
  }
  const garden = (s: number, side: number, r: number, height: number, water = false, orchard = false) => {
    const p = beside(s, side, r + 1, height)
    island(b, p, r, water, orchard)
    return p
  }
  const mist = (s: number, side: number, r: number, height: number) =>
    cloudBank(b, beside(s, side, r * 1.42, height), r)

  const capital: P = [104, 58, -154]
  island(b, capital, 43, true)
  palace(b, capital, 38)
  atlas.skyCottage(b, [-50, 57, -104], 10, 7, 5.2, 0.35, 0, 12, 3.6)
  atlas.skyCottage(b, [-58, 57, -90], 8.5, 6.2, 4.4, -0.25, 2, 13, 3.0)
  airship(b, [-43, 114, -74], .83, -.27, cherry)
  island(b, [-50, 57, -98], 29, true, true)
  island(b, [-119, 70, -183], 21, false)
  spire(b, [-119, 70, -183], 5, 18, teal, true)
  island(b, [149, 81, -109], 21, true)
  spire(b, [149, 81, -109], 4, 17, blue, true)
  airship(b, [103, 130, -275], .86, .23, teal)
  cloudBank(b, [2, 23, -90], 44)
  cloudBank(b, [114, 19, -68], 62)
  flock(b, [32, 104, -127], 8)
  aqueduct(b, 272, true)
  outskirts(b, 38, 331)
  b.section()

  // Windmill valley. Broad sweeps alternate between orchard terraces.
  const dock = garden(395, 1, 39, 2, true)
  mill(b, dock, 21)
  atlas.skyCottage(b, add(dock, -12, -0.4, 10), 9.5, 6.8, 4.8, 0.4, 1, 12, 3.2)
  garden(374, -1, 22, -9, false, true)
  spire(b, garden(453, -1, 21, 15), 6.5, 26, blue, true)
  const pond = garden(529, 1, 24, -19, true)
  atlas.skyCottage(b, add(pond, 6, -0.4, -4), 8.2, 6.0, 4.2, -0.35, 3, 13, 2.8)
  flock(b, beside(541, -1, 23, 19), 8)
  mist(580, 1, 38, 0)
  outskirts(b, 355, 572)
  atlas.flush(b)
  b.section()
  mill(b, garden(631, -1, 32, 1, true, true), 26)
  mill(b, garden(728, 1, 23, -3), 18)
  const grove = garden(760, -1, 30, -15, true, true)
  atlas.skyCottage(b, add(grove, -10, -0.4, 6), 9.0, 6.5, 4.6, 0.25, 0, 12, 3.0)
  flock(b, up(grove, 29), 9)
  garden(820, 1, 17, 11)
  outskirts(b, 601, 844)
  b.section()
  aqueduct(b, 908, true)
  const millIsle = garden(1014, 1, 26, 3, true)
  mill(b, millIsle, 19)
  atlas.skyCottage(b, add(millIsle, 9, -0.4, -5), 8.4, 5.8, 4.2, -0.3, 2, 13, 3.0)
  mist(995, -1, 27, -4)
  spire(b, garden(1085, -1, 26, -18), 7, 36, blue)
  airship(b, beside(1113, 1, 32, 18), 1.25, -.32, blue)
  outskirts(b, 852, 1100)
  b.section()

  // The astronomers' quarter. Two observatories stand above a pair of
  // circular instruments large enough to skim through the middle.
  orrery(b, garden(1178, -1, 40, -9), 23)
  spire(b, garden(1240, 1, 23, 12), 5, 27, blue, true)
  sunGate(b, 1300, 29)
  garden(1390, -1, 29, -17, true)
  mist(1400, 1, 32, -23)
  outskirts(b, 1130, 1401)
  b.section()
  spire(b, garden(1462, 1, 24, 8), 6.5, 31, blue, true)
  windHarp(b, garden(1556, -1, 32, -11, true), 1.24)
  flock(b, beside(1617, 1, 24, 12), 6)
  garden(1661, 1, 18, -19, false, true)
  garden(1712, -1, 24, 6, true)
  outskirts(b, 1419, 1725)
  b.section()
  sunGate(b, 1759, 34)
  palace(b, garden(1864, 1, 42, -21, true), 36)
  const perch = garden(1887, -1, 21, -4)
  flock(b, up(perch, 15), 8)
  mist(1937, -1, 28, 21)
  outskirts(b, 1745, 1945)
  b.section()

  // The air opens up here so the silhouette of the whole pod can be seen
  // from the higher bank, before the course drops between the flukes.
  whale(b, beside(2059, -1, 48, 18), 1.12, -.2)
  whale(b, beside(2103, -1, 25, 5), .64, -.81)
  mist(1986, 1, 53, -23)
  mist(2073, -1, 46, -12)
  whale(b, beside(2166, 1, 41, 20), 1.26, .62)
  whale(b, beside(2228, 1, 28, 12), .72, -.44)
  mist(2184, 1, 33, -26)
  garden(2227, -1, 27, -23, true)
  outskirts(b, 1963, 2232)
  b.section()
  airship(b, beside(2318, -1, 37, 8), 1.2, -.32, cherry)
  mist(2338, 1, 53, -24)
  const port = b.course.frame(2410)
  airship(b, [port.x, port.y + 68, port.z], 2.08, .12, teal)
  spire(b, garden(2390, 1, 27, -15), 7, 25, blue, true)
  garden(2451, -1, 27, -7, true)
  airship(b, beside(2520, 1, 24, 14), .86, -.25, cherry)
  airship(b, beside(2510, -1, 25, 7), .76, .46, blue)
  outskirts(b, 2251, 2532)
  b.section()

  // The blossom terraces, then the three final gates of the royal city.
  garden(2570, 1, 24, 8, true, true)
  garden(2635, -1, 23, -17, true, true)
  aqueduct(b, 2720, false)
  outskirts(b, 2551, 2761)
  b.section()
  const upper = garden(2840, 1, 36, 16, true, true)
  tree(b, upper, 29, true)
  const lower = garden(2861, -1, 27, -9, true, true)
  tree(b, lower, 18, true)
  flock(b, up(lower, 29), 10)
  garden(2968, 1, 21, 0, false, true)
  garden(3021, -1, 25, 18, true, true)
  mist(3021, 1, 36, -16)
  outskirts(b, 2802, 3056)
  b.section()
  windHarp(b, garden(3133, -1, 31, -16, true, true), .78)
  garden(3142, 1, 25, 6, true, true)
  garden(3240, -1, 30, -24, false, true)
  const islandTree = garden(3302, 1, 30, -18, true, true)
  tree(b, islandTree, 32, true)
  mist(3351, -1, 31, 8)
  outskirts(b, 3074, 3363)
  b.section()
  spire(b, garden(3435, 1, 23, -2), 5.4, 28, teal, true)
  sunGate(b, 3472, 31)
  garden(3536, -1, 25, -20, true)
  flock(b, beside(3564, 1, 29, 18), 7)
  spire(b, garden(3663, -1, 40, -27, true), 12, 45, cherry, true)
  outskirts(b, 3383, 3669)
  b.section()
  spire(b, garden(3707, 1, 26, 7), 6.8, 31, teal, true)
  aqueduct(b, 3818, false)
  garden(3924, 1, 29, -10, true)
  garden(3921, -1, 28, 15, true)
  outskirts(b, 3690, 3928)
  b.section()
  spire(b, garden(4024, 1, 27, -13, false, true), 7.4, 45, blue, true)
  garden(4021, -1, 33, -12, true)
  sunGate(b, 4090, 34)
  airship(b, beside(4176, -1, 28, 10), 1, -.38, blue)
  tree(b, garden(4218, 1, 42, -13, true), 34, true)
  outskirts(b, 3953, 4237)
  b.section()
  for (const sign of [-1, 1]) {
    const bastion = garden(4300, sign, 24, -2, true)
    spire(b, bastion, 7, 37, teal, true)
    flock(b, up(bastion, 43), 6)
  }
  const throne = b.course.frame(4439)
  const finale: P = [throne.x, throne.y - 13, throne.z]
  island(b, finale, 69, true, true)
  palace(b, finale, 51)
  for (const dir of [-1, 1]) {
    const p = up(add(finale, dir * 84, 0, -94), 23)
    island(b, p, 37, true)
    spire(b, p, 8, 56, cherry, true)
    atlas.skyCottage(b, add(p, -dir * 12, -0.4, 8), 10, 7.2, 5.2, dir * 0.35, dir === 1 ? 0 : 2, 12, 3.6)
    cloudBank(b, up(p, -39), 68)
  }
  atlas.flush(b)
  outskirts(b, 4253, 4480)
  b.section()
}

export const cloudspireWorld: MapWorld = {
  palette: {
    zenith: 0x317bdb, horizon: 0xffdfb0, haze: 0xdeedff, light: 0xffebc5,
    deep: 0x929bd5, shoal: 0xfffdec, accent: 0x0da7b7, pad: 0xff8c25,
    dark: false, elevation: .18, azimuth: -.16,
  },
  fogDensity: .0026,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { clouds: true, reflections: false },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {},
  graphics: { bloomStrength: 0.22, bloomThreshold: 0.80, sunScatter: 0.36, wrapDiffuse: 0.46, warmShadow: 0.24, vignette: 0.10 },
  surfaceFinish: null,
  buildScenery: buildCloudspire,
}
