import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { paperCrossings } from './course'
import { foam } from '../../world/env/island'
import { add, mix, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { Origami, type At } from './origami'
import type { MapWorld } from '../../world/types'

const cream = 0xfaf2e1
const ivory = 0xfff8ea
const kraft = 0xc99662
const kraftDark = 0x9b6b3e
const vermilion = 0xde422f
const crimson = 0xb52b22
const indigo = 0x264c77
const slate = 0x1e334d
const saffron = 0xf3b33d
const gold = 0xffcb4d
const jade = 0x4b9474
const mint = 0x7bc298
const pine = 0x2f6b53
const blush = 0xf48c92
const petalPink = 0xf9b4be
const skyBlue = 0x4fa6c4
const warmGlow = 0xffe08a

const craneColors = [ivory, vermilion, saffron, skyBlue, blush, cream]
const boatColors = [ivory, vermilion, indigo, saffron, skyBlue, blush]

function basis(p: P, yaw: number): At {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return (x, y, z) => add(p, x * c - z * s, y, x * s + z * c)
}

function block(b: Landscape, at: At, x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
  const hw = w * 0.5, hd = d * 0.5
  const a = at(x - hw, y, z - hd), c = at(x + hw, y, z - hd)
  const e = at(x + hw, y, z + hd), f = at(x - hw, y, z + hd)
  const up = (v: P) => add(v, 0, h, 0)
  for (const [u, v] of [[a, c], [c, e], [e, f], [f, a]]) b.quad(u, v, up(v), up(u), tint, 0.78, 1.04)
  b.quad(up(a), up(c), up(e), up(f), tint, 1.06, 1.06)
}

// GPU-animated flock of folded origami cranes and origami swallows.
// uv.x carries signed wing-hinge distance (0 on body, +-span on wings)
// and uv.y carries each bird's phase seed.
class OrigamiFlock {
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []
  private palette = new Map<number, Color>()

  private push(p: P, u: number, v: number, hex: number, shade: number) {
    let col = this.palette.get(hex)
    if (!col) {
      col = new Color(hex)
      this.palette.set(hex, col)
    }
    this.xyz.push(p[0], p[1], p[2])
    this.uv.push(u, v)
    this.rgb.push(col.r * shade, col.g * shade, col.b * shade)
  }

  private tri(
    a: P, ua: number, b: P, ub: number, c: P, uc: number,
    seed: number, hex: number, shade = 1,
  ) {
    this.push(a, ua, seed, hex, shade)
    this.push(b, ub, seed, hex, shade)
    this.push(c, uc, seed, hex, shade)
  }

  // Sculpt a recognizable folded origami crane: diamond body, angled folded neck
  // and pointed beak, swept-up tail fin, and two faceted wings with mid-wing crease.
  addCrane(center: P, scale: number, yaw: number, bank: number, bodyHex: number, accentHex: number, seed: number) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const cb = Math.cos(bank), sb = Math.sin(bank)
    const at = (x: number, y: number, z: number): P => {
      const rx = (x * cb - y * sb) * scale
      const ry = (x * sb + y * cb) * scale
      const rz = z * scale
      return add(center, rx * cs - rz * sn, ry, rx * sn + rz * cs)
    }
    // Scale wing flap amplitude gently with bird size.
    const flapAmp = Math.min(2.6, Math.max(0.55, scale * 0.42))

    // Diamond-folded hollow body (forward is -Z, up is +Y).
    const nose = at(0, 0.12, -1.65)
    const stern = at(0, 0.22, 1.75)
    const spine = at(0, 0.88, -0.05)
    const keel = at(0, -0.68, 0.05)
    const leftHip = at(-0.92, 0.1, 0.0)
    const rightHip = at(0.92, 0.1, 0.0)

    this.tri(nose, 0, leftHip, 0, spine, 0, seed, bodyHex, 1.08)
    this.tri(nose, 0, spine, 0, rightHip, 0, seed, bodyHex, 0.96)
    this.tri(stern, 0, spine, 0, leftHip, 0, seed, bodyHex, 1.02)
    this.tri(stern, 0, rightHip, 0, spine, 0, seed, bodyHex, 0.9)
    this.tri(nose, 0, keel, 0, leftHip, 0, seed, bodyHex, 0.78)
    this.tri(nose, 0, rightHip, 0, keel, 0, seed, bodyHex, 0.84)
    this.tri(stern, 0, leftHip, 0, keel, 0, seed, bodyHex, 0.75)
    this.tri(stern, 0, keel, 0, rightHip, 0, seed, bodyHex, 0.82)

    // Slender angled folded neck, origami head and pointed beak.
    const neckTip = at(0, 1.78, -3.1)
    const neckL = at(-0.28, 0.35, -1.55)
    const neckR = at(0.28, 0.35, -1.55)
    const throat = at(0, -0.18, -1.35)
    const beak = at(0, 1.38, -3.95)
    const headBase = at(0, 1.48, -2.85)
    this.tri(neckL, 0, throat, 0, neckTip, 0, seed, bodyHex, 1.05)
    this.tri(throat, 0, neckR, 0, neckTip, 0, seed, bodyHex, 0.9)
    this.tri(neckL, 0, neckTip, 0, headBase, 0, seed, accentHex, 1.08)
    this.tri(neckR, 0, headBase, 0, neckTip, 0, seed, accentHex, 0.92)
    this.tri(neckTip, 0, headBase, 0, beak, 0, seed, accentHex, 1.12)

    // Swept-up pointed origami tail fin.
    const tailTip = at(0, 2.05, 3.35)
    const tailL = at(-0.34, 0.32, 1.55)
    const tailR = at(0.34, 0.32, 1.55)
    this.tri(tailL, 0, stern, 0, tailTip, 0, seed, accentHex, 1.04)
    this.tri(stern, 0, tailR, 0, tailTip, 0, seed, accentHex, 0.88)

    // Two wide faceted origami wings with a crisp mid-wing crease.
    for (const side of [-1, 1]) {
      const rootF = at(side * 0.68, 0.25, -1.05)
      const rootB = at(side * 0.68, 0.22, 1.08)
      const midF = at(side * 2.55, 0.56, -0.58)
      const midB = at(side * 2.35, 0.14, 1.02)
      const tip = at(side * 4.95, 0.34, 0.65)

      const uRoot = side * 0.12 * flapAmp
      const uMid = side * 0.52 * flapAmp
      const uTip = side * 1.0 * flapAmp

      // Inner wing panel.
      this.tri(rootF, uRoot, midF, uMid, rootB, uRoot, seed, bodyHex, side > 0 ? 1.08 : 0.98)
      this.tri(rootB, uRoot, midF, uMid, midB, uMid, seed, bodyHex, side > 0 ? 0.95 : 1.05)
      // Outer swept wing tip panel catching contrasting fold light.
      this.tri(midF, uMid, tip, uTip, midB, uMid, seed, accentHex, side > 0 ? 1.12 : 0.92)
    }
  }

  // Sculpt a sleek folded origami swallow with forked tail fins and sharp crescent wings.
  addSwallow(center: P, scale: number, yaw: number, bank: number, bodyHex: number, accentHex: number, seed: number) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const cb = Math.cos(bank), sb = Math.sin(bank)
    const at = (x: number, y: number, z: number): P => {
      const rx = (x * cb - y * sb) * scale
      const ry = (x * sb + y * cb) * scale
      const rz = z * scale
      return add(center, rx * cs - rz * sn, ry, rx * sn + rz * cs)
    }
    const flapAmp = Math.min(1.6, Math.max(0.45, scale * 0.44))

    const nose = at(0, 0.1, -2.05)
    const spine = at(0, 0.52, -0.2)
    const keel = at(0, -0.45, -0.15)
    const tailC = at(0, 0.18, 1.1)
    const tailL = at(-0.92, 0.34, 2.55)
    const tailR = at(0.92, 0.34, 2.55)

    // Dart-folded fuselage and forked swallow tail.
    this.tri(nose, 0, at(-0.55, 0.08, -0.2), 0, spine, 0, seed, bodyHex, 1.06)
    this.tri(nose, 0, spine, 0, at(0.55, 0.08, -0.2), 0, seed, bodyHex, 0.94)
    this.tri(nose, 0, keel, 0, at(-0.55, 0.08, -0.2), 0, seed, bodyHex, 0.8)
    this.tri(nose, 0, at(0.55, 0.08, -0.2), 0, keel, 0, seed, bodyHex, 0.84)
    this.tri(spine, 0, tailC, 0, tailL, 0, seed, accentHex, 1.05)
    this.tri(spine, 0, tailR, 0, tailC, 0, seed, accentHex, 0.9)

    for (const side of [-1, 1]) {
      const rootF = at(side * 0.44, 0.14, -1.1)
      const rootB = at(side * 0.44, 0.1, 0.72)
      const midF = at(side * 1.95, 0.38, -0.15)
      const midB = at(side * 1.65, 0.08, 0.95)
      const tip = at(side * 3.85, 0.2, 1.48)
      const uR = side * 0.12 * flapAmp
      const uM = side * 0.5 * flapAmp
      const uT = side * 1.0 * flapAmp
      this.tri(rootF, uR, midF, uM, rootB, uR, seed, bodyHex, side > 0 ? 1.08 : 0.96)
      this.tri(rootB, uR, midF, uM, midB, uM, seed, bodyHex, side > 0 ? 0.94 : 1.04)
      this.tri(midF, uM, tip, uT, midB, uM, seed, accentHex, side > 0 ? 1.12 : 0.9)
    }
  }

  // Emit a graceful V-formation of flapping cranes or swallows.
  vFormation(
    b: Landscape, lead: P, yaw: number, count: number,
    scale: number, swallow: boolean, colors: number[],
  ) {
    const at = basis(lead, yaw)
    for (let i = 0; i < count; i++) {
      const rank = Math.ceil(i / 2)
      const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1)
      const spread = (swallow ? 7.2 : 9.5) * scale * 0.45
      const p = at(
        side * rank * spread + b.rand(-1.8, 1.8),
        b.rand(-1.4, 2.2) + rank * 0.45,
        rank * spread * 0.92 + b.rand(-1.5, 1.5),
      )
      const bodyHex = colors[i % colors.length]
      const accentHex = bodyHex === ivory || bodyHex === cream ? vermilion : ivory
      const s = scale * b.rand(0.86, 1.16)
      const seed = b.rand(0, 1)
      if (swallow) this.addSwallow(p, s, yaw + b.rand(-0.1, 0.1), side * 0.14, bodyHex, accentHex, seed)
      else this.addCrane(p, s, yaw + b.rand(-0.08, 0.08), side * 0.11, bodyHex, accentHex, seed)
    }
  }

  flush(b: Landscape) {
    if (!this.xyz.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    const material = new ShaderMaterial({
      side: DoubleSide,
      fog: true,
      vertexColors: true,
      uniforms: {
        ...UniformsUtils.clone(UniformsLib.fog),
        clock: { value: 0 },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float clock;
        varying vec3 birdColor;
        varying vec3 worldPos;
        void main() {
          birdColor = color;
          vec3 p = position;
          float phase = clock * 3.1 + uv.y * 6.2831853;
          float flap = sin(phase);
          float span = abs(uv.x);
          // Graceful origami wing flap with subtle inward fold pull on upstroke.
          p.y += span * flap * 1.45;
          p.x -= sign(uv.x) * span * span * (0.24 * flap * flap);
          p.y += sin(clock * 1.2 + uv.y * 6.2831853) * 0.65;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          worldPos = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec3 birdColor;
        varying vec3 worldPos;
        float hash(vec2 p) {
          vec3 h = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
          h += dot(h, h.yzx + 33.33);
          return fract((h.x + h.y) * h.z);
        }
        void main() {
          // Flat origami facet normal from screen-space derivatives.
          vec3 n = normalize(cross(dFdx(worldPos), dFdy(worldPos)));
          if (!gl_FrontFacing) n = -n;
          vec3 sunDir = normalize(vec3(0.28, 0.78, -0.56));
          float ndl = max(dot(n, sunDir), 0.0);
          float hemi = 0.5 + 0.5 * n.y;
          vec3 light = mix(vec3(0.62, 0.67, 0.78), vec3(1.06, 1.02, 0.95), hemi)
            + vec3(0.42, 0.37, 0.28) * ndl;
          float grain = (hash(floor(worldPos.xz * 7.0 + worldPos.y * 4.5)) - 0.5) * 0.045;
          float sheen = pow(max(dot(n, normalize(sunDir + vec3(0.0, 0.3, 0.9))), 0.0), 12.0) * 0.14;
          gl_FragColor = vec4(birdColor * light + vec3(sheen) + grain, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
    const mesh = new Mesh(geo, material)
    mesh.name = 'Origami birds'
    mesh.userData.flow = (time: number) => {
      material.uniforms.clock.value = time
    }
    b.group.add(mesh)
  }
}

// Build a spinning 4-blade folded washi pinwheel on a tall kraft-paper mast.
// Rotor vertices live in world space at the hub so userData.spin sweeps cleanly
// around hub without displacing the rest pose.
function pinwheel(
  b: Landscape, rotorMat: MeshLambertMaterial, p: P,
  height: number, radius: number, frontHex: number, backHex: number,
  speed: number, phase: number,
) {
  // Folded plinth and tall kraft-paper mast into the static landscape batch.
  b.box(add(p, 0, -2, 0), 7.2, 4.2, 7.2, kraft)
  b.box(add(p, 0, 2.2, 0), 5.2, 1.2, 5.2, cream)
  b.cone(add(p, 0, 3.2, 0), 1.45, height - 3.2, 0.62, kraftDark, 6)
  b.cone(add(p, 0, height * 0.45, 0), 1.38, 1.1, 1.25, vermilion, 6)
  const hub = add(p, 0, height, 1.55)
  b.box(add(p, 0, height - 1.2, -0.4), 2.1, 2.4, 3.2, kraft)

  // Separate rotor mesh for smooth GPU/transform rotation.
  const xyz: number[] = []
  const rgb: number[] = []
  const cFront = new Color(frontHex)
  const cBack = new Color(backHex)
  const cBrad = new Color(gold)
  const tri = (u: P, v: P, w: P, col: Color, shade: number) => {
    xyz.push(u[0], u[1], u[2], v[0], v[1], v[2], w[0], w[1], w[2])
    for (let k = 0; k < 3; k++) rgb.push(col.r * shade, col.g * shade, col.b * shade)
  }

  for (let i = 0; i < 4; i++) {
    const a = phase + i * (TAU / 4)
    const ca = Math.cos(a), sa = Math.sin(a)
    const pt = (r: number, t: number, z: number): P =>
      add(hub, r * ca - t * sa, r * sa + t * ca, z)

    const root = pt(0.2, 0, 0)
    const outerTip = pt(radius, 0.08 * radius, -0.45)
    const sideCorner = pt(radius * 0.62, -radius * 0.56, -0.3)
    const creaseMid = pt(radius * 0.52, -radius * 0.14, 0.25)

    // Crisp flat back fin of the folded paper square.
    tri(root, outerTip, sideCorner, cBack, 0.92)
    tri(root, sideCorner, pt(radius * 0.24, -radius * 0.26, -0.15), cBack, 0.82)

    // Curled-over front origami pocket folding inward to the center brad.
    const curl1 = pt(radius * 0.72, radius * 0.36, 1.15)
    const curl2 = pt(radius * 0.44, radius * 0.46, 1.75)
    const curlTip = pt(radius * 0.08, radius * 0.06, 0.92)

    tri(root, outerTip, curl1, cFront, 1.12)
    tri(root, curl1, creaseMid, cFront, 1.04)
    tri(creaseMid, curl1, curl2, cFront, 0.96)
    tri(creaseMid, curl2, curlTip, cFront, 1.08)
    tri(root, curlTip, curl2, cBack, 0.86)
  }

  // Raised brass paper fastener brad at the center of the pinwheel.
  const bradR = Math.max(1.25, radius * 0.11)
  const bradPeak = add(hub, 0, 0, 1.95)
  for (let i = 0; i < 8; i++) {
    const a0 = i * TAU / 8, a1 = (i + 1) * TAU / 8
    tri(
      add(hub, Math.cos(a0) * bradR, Math.sin(a0) * bradR, 0.95),
      add(hub, Math.cos(a1) * bradR, Math.sin(a1) * bradR, 0.95),
      bradPeak,
      cBrad,
      i % 2 === 0 ? 1.18 : 0.94,
    )
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()

  const rotor = new Mesh(geo, rotorMat)
  rotor.name = 'Origami pinwheel'
  rotor.userData.spin = (time: number) => {
    const a = time * speed
    rotor.rotation.z = a
    rotor.position.set(
      hub[0] * (1 - Math.cos(a)) + hub[1] * Math.sin(a),
      hub[1] * (1 - Math.cos(a)) - hub[0] * Math.sin(a),
      0,
    )
  }
  b.group.add(rotor)
}

// Classic folded origami paper boat with pointed bow/stern and center sail peak.
function paperBoat(b: Landscape, p: P, yaw: number, k: number, hullHex: number, trimHex: number) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * k, y * k, z * k)
  const bow = at(0, 2.2, -5.8)
  const stern = at(0, 2.2, 5.8)
  const keelF = at(0, -0.35, -3.7)
  const keelB = at(0, -0.35, 3.7)
  const sailTop = at(0, 4.45, 0)

  for (const s of [-1, 1]) {
    const midGun = at(s * 2.45, 1.55, 0)
    const rimF = at(s * 1.45, 1.12, -2.55)
    const rimB = at(s * 1.45, 1.12, 2.55)
    // Folded outer hull skirt with crisp crease contrast.
    b.tri(bow, midGun, keelF, hullHex, s > 0 ? 1.08 : 0.88)
    b.tri(stern, keelB, midGun, hullHex, s > 0 ? 0.96 : 0.82)
    b.tri(keelF, midGun, keelB, hullHex, s > 0 ? 0.92 : 0.84)
    // Folded collar cuff rim along the gunwale.
    b.tri(bow, rimF, midGun, trimHex, s > 0 ? 1.06 : 0.92)
    b.tri(stern, midGun, rimB, trimHex, s > 0 ? 0.92 : 1.04)
    // Central triangular folded paper peak rising out of the boat hull.
    b.tri(rimF, sailTop, midGun, hullHex, s > 0 ? 1.14 : 0.9)
    b.tri(midGun, sailTop, rimB, hullHex, s > 0 ? 0.98 : 0.84)
  }
  // Soft water-paper wake triangle under the hull.
  b.tri(at(0, 0.14, -6.5), at(-2.9, 0.14, 5.4), at(2.9, 0.14, 5.4), ivory, 0.92)
}

// Layered origami pine tree built from stacked star-pleated diamond paper cones.
function paperPine(b: Landscape, p: P, h: number, tint: number, edgeHex = cream) {
  b.cone(add(p, 0, -0.8, 0), h * 0.075, h * 0.34, h * 0.045, kraftDark, 5)
  const tiers = 4
  const points = 6
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / tiers
    const yBase = h * (0.2 + t * 0.54)
    const yPeak = yBase + h * (0.36 - t * 0.045)
    const outerR = h * (0.34 - t * 0.068)
    const innerR = outerR * 0.58
    const peak = add(p, 0, yPeak, 0)
    const twist = tier * 0.42
    for (let i = 0; i < points; i++) {
      const a0 = twist + (i * TAU) / points
      const aMid = a0 + TAU / (points * 2)
      const a1 = a0 + TAU / points
      const pOut = radial(p, outerR, yBase, a0)
      const pIn = radial(p, innerR, yBase + h * 0.035, aMid)
      const pNext = radial(p, outerR, yBase, a1)
      b.tri(pOut, pIn, peak, tint, 1.08, 0.82, 1.14)
      b.tri(pIn, pNext, peak, tint, 0.78, 0.98, 1.02)
      if (tier === 0 && i % 2 === 0) {
        // Subtle cream edge crease accent on lower star points.
        b.tri(pOut, pIn, radial(p, outerR * 0.88, yBase + h * 0.04, a0 + 0.08), edgeHex, 1.05)
      }
    }
  }
}

// Dramatic multi-layered origami lotus blossom resting on clustered pleated emerald
// paper lily pads with 3 tiers of folded petals and a glowing golden origami stamen crown.
function paperLotus(b: Landscape, p: P, k: number, petalHex: number) {
  const padY = p[1] + 0.3
  const center: P = [p[0], padY + 0.22 * k, p[2]]
  const rot = (p[0] * 0.07 + p[2] * 0.05) % TAU

  // Helper for a crisp 8-pleat scalloped origami lily pad with V-notch.
  const lilyPad = (cp: P, r: number, spin: number, primaryHex: number, altHex: number) => {
    const hub: P = [cp[0], padY + 0.14 * k, cp[2]]
    for (let i = 0; i < 7; i++) {
      const a0 = spin + i * TAU / 8
      const a1 = spin + (i + 1) * TAU / 8
      const r0 = r * (i % 2 === 0 ? 1.04 : 0.9)
      const r1 = r * ((i + 1) % 2 === 0 ? 1.04 : 0.9)
      const v0 = radial([cp[0], padY, cp[2]], r0, i % 2 ? 0.28 * k : 0.02 * k, a0)
      const v1 = radial([cp[0], padY, cp[2]], r1, (i + 1) % 2 ? 0.28 * k : 0.02 * k, a1)
      b.tri(hub, v0, v1, i % 2 === 0 ? primaryHex : altHex, i % 2 === 0 ? 1.1 : 0.86)
    }
  }

  // Main lily pad plus two clustered satellite pleated paper lily pads.
  lilyPad(p, 5.1 * k, rot, jade, pine)
  lilyPad(radial(p, 4.9 * k, 0, rot + 1.9), 3.1 * k, rot + 0.7, mint, jade)
  lilyPad(radial(p, 4.4 * k, 0, rot - 1.75), 2.55 * k, rot - 1.1, jade, pine)

  // Three lush rings of diamond-folded origami petals (outer coral/blush, mid pink, inner ivory).
  const tiers: Array<[count: number, reach: number, lift: number, spread: number, twist: number, col: number]> = [
    [8, 4.15, 1.95, 0.34, rot, petalHex],
    [8, 3.05, 2.95, 0.32, rot + TAU / 16, petalHex === blush ? petalPink : blush],
    [6, 1.95, 3.35, 0.35, rot + TAU / 12, ivory],
  ]
  for (const [count, reach, lift, spread, twist, col] of tiers) {
    for (let i = 0; i < count; i++) {
      const a = twist + i * TAU / count
      const base = radial(center, 0.48 * k, 0.12 * k, a)
      const tip = radial(center, reach * k, lift * k, a)
      const left = radial(center, reach * 0.56 * k, lift * 0.46 * k, a - spread)
      const right = radial(center, reach * 0.56 * k, lift * 0.46 * k, a + spread)
      b.tri(base, left, tip, col, 1.1, 0.96, 1.18)
      b.tri(base, tip, right, col, 0.9, 1.1, 0.84)
    }
  }

  // Glowing golden origami lotus stamen crown with radiating folded pollen tips.
  b.glow.cone(add(center, 0, 0.35 * k, 0), 0.95 * k, 1.65 * k, 0.36 * k, warmGlow, 6)
  for (let i = 0; i < 6; i++) {
    const a = rot + i * TAU / 6
    const sTip = radial(center, 1.15 * k, 2.1 * k, a)
    b.pole(add(center, 0, 0.65 * k, 0), sTip, 0.08 * k, gold)
    b.glow.rock(sTip, 0.24 * k, 0.28 * k, 0.24 * k, gold)
  }
}

// Floating glowing folded-paper water-lantern drifting across the lotus basin.
function waterLantern(b: Landscape, p: P, k: number, yaw: number) {
  const at = basis([p[0], p[1] + 0.25, p[2]], yaw)
  // Pleated floating lotus-paper base tray.
  block(b, at, 0, 0, 0, 3.6 * k, 0.55 * k, 3.6 * k, kraft)
  block(b, at, 0, 0.55 * k, 0, 3.0 * k, 0.3 * k, 3.0 * k, jade)
  // Translucent warm-glowing vellum lantern core.
  const c = at(0, 0.85 * k, 0)
  b.glow.box(c, 2.2 * k, 2.8 * k, 2.2 * k, warmGlow)
  // Crisp vermilion origami corner posts and folded pagoda cap.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.pole(at(sx * 1.18 * k, 0.75 * k, sz * 1.18 * k), at(sx * 1.18 * k, 3.85 * k, sz * 1.18 * k), 0.14 * k, vermilion)
    }
  }
  b.cone(at(0, 3.7 * k, 0), 2.15 * k, 1.15 * k, 0.2 * k, vermilion, 4)
  b.cone(at(0, 4.8 * k, 0), 0.22 * k, 0.45 * k, 0, gold, 4)
}

// Crisp freestanding stepped pleated-paper origami island/plinth for pinwheels.
function paperIslandPlinth(b: Landscape, p: P, radius: number, height: number, accentHex: number) {
  // Lower octagonal folded kraft-paper skirt emerging cleanly from the folded sea.
  b.cone(add(p, 0, -2.2, 0), radius, height * 0.58 + 2.2, radius * 0.78, kraft, 8)
  // Crisp cream cardstock water-table cornice terrace.
  b.cone(add(p, 0, height * 0.56, 0), radius * 0.84, height * 0.14, radius * 0.76, cream, 8)
  // Upper folded accent collar and flat ivory crowning deck.
  b.cone(add(p, 0, height * 0.68, 0), radius * 0.72, height * 0.24, radius * 0.56, accentHex, 8)
  b.cone(add(p, 0, height * 0.9, 0), radius * 0.62, height * 0.12, radius * 0.58, ivory, 8)
  // Eight crisp radial origami pleat fins bracing the island plinth.
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16
    const tip = radial(p, radius * 1.16, -1.6, a)
    const left = radial(p, radius * 0.88, -1.6, a - 0.22)
    const right = radial(p, radius * 0.88, -1.6, a + 0.22)
    const top = radial(p, radius * 0.76, height * 0.64, a)
    b.tri(left, tip, top, i % 2 === 0 ? cream : kraftDark, 1.06, 0.98, 1.12)
    b.tri(tip, right, top, i % 2 === 0 ? kraft : kraftDark, 0.82, 0.78, 0.94)
  }
  // Four delicate origami corner lanterns framing the plinth deck.
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + TAU / 8
    const lp = radial(p, radius * 0.48, height, a)
    b.pole(lp, add(lp, 0, 2.8, 0), 0.16, slate)
    b.glow.rock(add(lp, 0, 3.2, 0), 0.55, 0.85, 0.55, warmGlow)
  }
}

// Soaring giant dart-folded paper airplane with ventral keel and wingtip winglets.
function paperPlane(
  b: Landscape, p: P, yaw: number, pitch: number, bank: number,
  k: number, bodyHex: number, stripeHex: number,
) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const cb = Math.cos(bank), sb = Math.sin(bank)
  const at = (x: number, y: number, z: number): P => {
    // Roll -> pitch -> yaw.
    const x1 = x * cb - y * sb, y1 = x * sb + y * cb, z1 = z
    const x2 = x1, y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp
    return add(p, (x2 * cy - z2 * sy) * k, y2 * k, (x2 * sy + z2 * cy) * k)
  }

  const nose = at(0, 0.35, -10.5)
  const keelBack = at(0, -2.55, 6.4)
  const spineBack = at(0, 0.3, 6.2)

  for (const s of [-1, 1]) {
    const foldEdge = at(s * 1.15, 0.42, 6.1)
    const wingOuter = at(s * 6.8, 0.82, 6.4)
    const wingStripe = at(s * 5.2, 0.7, 6.35)
    const wingletTop = at(s * 7.25, 2.25, 6.55)
    const wingletFront = at(s * 5.25, 0.68, 1.2)

    // Deep triangular ventral finger-grip keel.
    b.tri(nose, spineBack, keelBack, bodyHex, s > 0 ? 0.72 : 0.86)
    // Inner body fold crease.
    b.tri(nose, foldEdge, spineBack, bodyHex, s > 0 ? 0.92 : 1.04)
    // Main swept delta wing deck.
    b.tri(nose, wingStripe, foldEdge, bodyHex, s > 0 ? 1.12 : 0.98)
    // Bold washi stripe band along outer wing edge.
    b.tri(nose, wingOuter, wingStripe, stripeHex, s > 0 ? 1.08 : 0.9)
    // Crisp upturned folded winglet stabilizing fin.
    b.tri(wingletFront, wingOuter, wingletTop, stripeHex, s > 0 ? 1.16 : 0.84)
  }
}

// Giant open hardcover storybook island resting on the folded sea with fanned pages
// and pop-up paper castles/towers rising straight from the center crease.
function popupBook(
  b: Landscape, craft: Origami, p: P, yaw: number, k: number,
  coverHex: number, style: number,
) {
  const loc = basis(p, yaw)
  const at: At = (x, y, z) => loc(x * k, y * k, z * k)
  const spineY = 1.4

  // Hardcover boards opening smoothly left and right from the center spine.
  for (const s of [-1, 1]) {
    const spF = at(0, spineY - 0.9, 15.5), spB = at(0, spineY - 0.9, -15.5)
    const edF = at(s * 24, spineY + 1.8, 15.5), edB = at(s * 24, spineY + 1.8, -15.5)
    b.quad(spF, edF, edB, spB, coverHex, 0.82, 0.96)
    // Thick stacked cream paper page block arching from the center binding.
    const midF = at(s * 12, spineY + 4.4, 14.3), midB = at(s * 12, spineY + 4.4, -14.3)
    const pgF = at(s * 22.5, spineY + 3.2, 14.3), pgB = at(s * 22.5, spineY + 3.2, -14.3)
    const cF = at(0, spineY + 1.5, 14.3), cB = at(0, spineY + 1.5, -14.3)
    b.quad(cF, midF, midB, cB, ivory, 0.92, 1.08)
    b.quad(midF, pgF, pgB, midB, cream, 1.06, 0.96)
    // Layered front/back page deck edges.
    b.quad(at(0, spineY - 0.4, 14.3), at(s * 22.5, spineY + 1.9, 14.3), pgF, cF, 0xe8d9be, 0.84, 0.96)
    b.quad(at(s * 22.5, spineY + 1.9, -14.3), at(0, spineY - 0.4, -14.3), cB, pgB, 0xe8d9be, 0.78, 0.9)
    // Outer page edge thickness.
    b.quad(at(s * 22.5, spineY + 1.9, 14.3), at(s * 22.5, spineY + 1.9, -14.3), pgB, pgF, 0xdfd0b2, 0.88, 0.98)

    // Lifted mid-turn curling page sheet fanning up on the outer side.
    const liftF = at(s * 18.5, spineY + 6.8, 13.5), liftB = at(s * 18.5, spineY + 6.8, -13.5)
    b.quad(at(s * 4, spineY + 2.4, 13.5), liftF, liftB, at(s * 4, spineY + 2.4, -13.5), ivory, 0.95, 1.12)
  }

  // Crimson silk-paper ribbon bookmark trailing out of the front spine onto the water.
  b.quad(at(-1.2, spineY + 1.6, 14.1), at(1.2, spineY + 1.6, 14.1), at(2.1, 0.35, 22.5), at(-0.8, 0.35, 22.5), vermilion, 1.04, 0.92)
  b.tri(at(-0.8, 0.35, 22.5), at(2.1, 0.35, 22.5), at(0.65, 0.35, 20.4), vermilion, 0.9)

  // Pop-up storybook architecture rising directly out of the center fold crease.
  const deckY = (spineY + 3.4) * k
  const mainAt = basis(add(p, 0, deckY, 0), yaw)
  craft.building(mainAt, 13 * k, 11 * k, 22 * k, 4 + (style % 4), 8.5 * k, style % 3)
  craft.building(basis(loc(-11 * k, deckY, -2 * k), yaw + 0.14), 8.5 * k, 8 * k, 14 * k, 10 + (style % 2), 6.5 * k, (style + 1) % 3)
  craft.building(basis(loc(11 * k, deckY, 2.5 * k), yaw - 0.14), 8.5 * k, 8 * k, 16 * k, 8 + (style % 2), 7 * k, (style + 2) % 3)
  // Flanking miniature origami pine trees on the book pages.
  for (const [tx, tz] of [[-16, 7], [16, -6], [-14, -9], [14, 8]]) {
    paperPine(b, loc(tx * k, deckY, tz * k), 10.5 * k, tx > 0 ? jade : mint)
  }
}

// Iconic papercraft arch bridges aligned with paperCrossings in paperWorld.ts.
// Open crossings: accordion-folded zigzag paper-truss bridges with articulated stepped piers.
// Covered crossings:
// - s = 1094: Washi Pavilion Bridge (vermilion eaves, shoji cutouts, hanging lanterns).
// - s = 2212: Die-Cut Cathedral Bridge (indigo gothic lancets, pleated buttress fins, rose medallions).
function paperBridge(b: Landscape, craft: Origami, s: number, covered: boolean) {
  const f = b.course.frame(s)
  const at = basis([f.x, 0, f.z], f.heading)
  const top = f.y + 28 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const spanHalf = covered ? 26 : 28
  const archY = (x: number) => top - 5.2 * (x / (spanHalf + 1)) ** 2
  const halfDepth = covered ? 6.8 : 3.6
  const isWashiPavilion = s < 1500
  const roofTile = isWashiPavilion ? 12 : 13
  const accentHex = isWashiPavilion ? vermilion : indigo

  for (let x = -spanHalf; x < spanHalf; x += 4) {
    const y0 = archY(x), y1 = archY(x + 4)
    const xm = x + 2, ym = archY(xm)

    // Folded paper arch underside and deck floor.
    b.quad(at(x, y0, -halfDepth), at(x, y0, halfDepth), at(x + 4, y1, halfDepth), at(x + 4, y1, -halfDepth), kraft, 0.76, 0.88)
    b.quad(at(x, y0 + 2.4, -halfDepth), at(x, y0 + 2.4, halfDepth), at(x + 4, y1 + 2.4, halfDepth), at(x + 4, y1 + 2.4, -halfDepth), cream, 1.0, 1.06)

    for (const dir of [-1, 1]) {
      const z = dir * halfDepth
      if (!covered) {
        // Crisp triangular accordion-folded zigzag paper truss on both parapets.
        const railH = 5.4
        const zigZ = z + dir * 0.55
        b.tri(at(x, y0, z), at(xm, ym + railH, zigZ), at(x + 4, y1, z), cream, 1.1, 1.02, 0.94)
        b.tri(at(x, y0 + railH, z), at(x + 4, y1 + railH, z), at(xm, ym, zigZ), vermilion, 1.04, 0.92, 0.84)
        // Stepped cream handrail ribbon and diagonal crease ribs.
        b.pole(at(x, y0 + railH, z), at(x + 4, y1 + railH, z), 0.34, ivory)
        b.pole(at(x, y0, z), at(x + 4, y1, z), 0.32, vermilion)
        // Hanging miniature paper crane and glowing lantern beneath outer parapet.
        if (Math.abs(x) <= 18 && x % 8 === 0) {
          const drop = at(xm, ym - 2.6, z + dir * 0.4)
          b.pole(at(xm, ym, z + dir * 0.4), drop, 0.08, vermilion)
          b.glow.rock(drop, 0.62, 0.95, 0.62, warmGlow)
          b.tri(drop, add(drop, -1.25, 0.35, 0), add(drop, 0, 0.65, 0), ivory, 1.1)
          b.tri(drop, add(drop, 1.25, 0.35, 0), add(drop, 0, 0.65, 0), ivory, 0.96)
        }
      } else {
        // Covered pop-up storybook gallery with die-cut pointed lancet arches.
        const wallTop = top + 12.5
        craft.quadTile(isWashiPavilion ? 15 : 13, at(x, y0, z), at(x + 4, y1, z), at(x + 4, y1 + 3.2, z), at(x, y0 + 3.2, z), 0.95, 1.08)
        b.pole(at(x, y0 + 2.8, z), at(x, wallTop, z), 0.56, ivory)
        const archPeak = at(xm, wallTop - 0.8, z)
        b.tri(at(x, wallTop - 3.6, z), archPeak, at(x, wallTop, z), cream, 1.08)
        b.tri(at(x + 4, wallTop - 3.6, z), at(x + 4, wallTop, z), archPeak, cream, 0.94)
        b.quad(at(x, wallTop - 1.1, z), at(x + 4, wallTop - 1.1, z), at(x + 4, wallTop + 0.6, z), at(x, wallTop + 0.6, z), accentHex)
        if (x % 8 === 0) {
          const lPos = at(xm, wallTop - 4.8, z)
          b.pole(archPeak, lPos, 0.09, slate)
          b.glow.cone(add(lPos, 0, -1.1, 0), 0.72, 2.2, 0.72, warmGlow, 6)
        }
      }
    }
  }

  // Widened, richly articulated papercraft bridge piers firmly anchored outside the corridor.
  const pierX = covered ? 31.2 : 31.8
  for (const dir of [-1, 1]) {
    const px = dir * pierX
    const pierH = covered ? top + 13 : top + 2.5
    const pw = covered ? 8.2 : 7.2
    const pd = halfDepth * 2 + 2.8
    const hpw = pw * 0.5
    const hpd = pd * 0.5

    // Stepped folded-kraft plinth base emerging from the folded sea.
    block(b, at, px, -2.2, 0, pw + 3.2, 5.4, pd + 3.8, kraftDark)
    block(b, at, px, 3.2, 0, pw + 2.0, 2.8, pd + 2.4, kraft)
    block(b, at, px, 6.0, 0, pw + 1.2, 1.2, pd + 1.6, ivory)

    // Folded origami cutwater prows pointing upstream and downstream on covered bridges.
    if (covered) {
      for (const zs of [-1, 1]) {
        const prowTip = at(px, -2, zs * (hpd + 4.8))
        const prowTop = at(px, 11.5, zs * (hpd + 1.4))
        const prowL = at(px - hpw - 0.8, -2, zs * (hpd + 1.2))
        const prowR = at(px + hpw + 0.8, -2, zs * (hpd + 1.2))
        b.tri(prowL, prowTip, prowTop, kraft, 1.06, 0.96, 1.12)
        b.tri(prowTip, prowR, prowTop, kraftDark, 0.82, 0.76, 0.94)
      }
    }

    // Core cardstock pier shaft.
    block(b, at, px, 7.2, 0, pw, pierH - 7.2, pd, cream)

    // Vertical folded origami corner pilasters and horizontal cornice moldings.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        block(b, at, px + sx * (hpw + 0.12), 7.0, sz * (hpd + 0.12), 1.35, pierH - 6.8, 1.35, accentHex)
      }
    }
    for (const frac of [0.34, 0.64, 0.94]) {
      const by = pierH * frac
      block(b, at, px, by, 0, pw + 1.1, 1.15, pd + 1.1, accentHex)
      block(b, at, px, by + 1.15, 0, pw + 1.5, 0.55, pd + 1.5, ivory)
    }

    // Projecting pleated triangular paper buttress fins bracing the outer and flanking walls.
    const finCount = covered ? 3 : 2
    for (let k = 0; k < finCount; k++) {
      const fy0 = 6.8 + k * ((pierH - 12) / finCount)
      const fy1 = fy0 + (pierH - 12) / finCount - 1.4
      const reach = (covered ? 4.4 : 3.2) - k * 0.75
      // Outer flank buttress fin (away from the track).
      const ox = px + dir * hpw
      const oTip = at(ox + dir * reach, fy0, 0)
      const oTop = at(ox, fy1, 0)
      const oF = at(ox, fy0, hpd * 0.48)
      const oB = at(ox, fy0, -hpd * 0.48)
      b.tri(oF, oTip, oTop, ivory, 1.08, 0.96, 1.12)
      b.tri(oTip, oB, oTop, kraft, 0.84, 0.78, 0.94)
      b.pole(oTip, oTop, 0.24, accentHex)
    }

    if (!covered) {
      // Open bridge piers: recessed die-cut diamond lancets with shadowed backing and warm glow.
      for (const zs of [-1, 1]) {
        const fz = zs * (hpd + 0.12)
        for (const cy of [pierH * 0.48, pierH * 0.78]) {
          b.quad(at(px - 2.1, cy - 3.6, fz), at(px + 2.1, cy - 3.6, fz), at(px + 2.1, cy + 3.6, fz), at(px - 2.1, cy + 3.6, fz), slate, 0.7, 0.82)
          const gz = zs * (hpd + 0.24)
          b.glow.tri(at(px, cy - 2.5, gz), at(px + 1.3, cy, gz), at(px, cy + 2.5, gz), warmGlow, 1.04)
          b.glow.tri(at(px, cy - 2.5, gz), at(px, cy + 2.5, gz), at(px - 1.3, cy, gz), warmGlow, 0.96)
        }
      }
      // Track-facing inner die-cut shadow alcove so piers read crisp from the ramp.
      const ix = px - dir * (hpw + 0.12)
      const iy0 = pierH * 0.36
      const iy1 = pierH * 0.86
      b.quad(at(ix, iy0, -2.4), at(ix, iy0, 2.4), at(ix, iy1, 2.4), at(ix, iy1, -2.4), slate, 0.7, 0.84)
      b.glow.quad(at(ix - dir * 0.12, iy0 + 1.4, -1.2), at(ix - dir * 0.12, iy0 + 1.4, 1.2), at(ix - dir * 0.12, iy1 - 1.4, 1.2), at(ix - dir * 0.12, iy1 - 1.4, -1.2), warmGlow, 0.94, 1.06)

      // Origami diamond spire finial capping each pier.
      b.cone(at(px, pierH, 0), 5.6, 9.5, 0, accentHex, 4)
      b.cone(at(px, pierH + 9.4, 0), 0.65, 2.8, 0, gold, 4)
      b.pole(at(dir * 18, archY(18) + 5.2, 0), at(dir * 18, archY(18) + 12.2, 0), 0.2, slate)
      b.glow.rock(at(dir * 18, archY(18) + 12.4, 0), 0.85, 1.35, 0.85, warmGlow)
    } else if (isWashiPavilion) {
      // s = 1094 Washi Pavilion Bridge piers:
      // Recessed shoji window cutouts with shadowed inner walls, projecting crimson eaves & hanging lanterns.
      const stories = [pierH * 0.22, pierH * 0.5, pierH * 0.78]
      for (const cy of stories) {
        // Front/back recessed shoji windows with dark inner recess and glowing vellum screen.
        for (const zs of [-1, 1]) {
          const zWall = zs * (hpd + 0.14)
          const zGlow = zs * (hpd + 0.26)
          b.quad(at(px - 2.6, cy - 4.4, zWall), at(px + 2.6, cy - 4.4, zWall), at(px + 2.6, cy + 4.4, zWall), at(px - 2.6, cy + 4.4, zWall), slate, 0.68, 0.8)
          b.glow.quad(at(px - 1.9, cy - 3.6, zGlow), at(px + 1.9, cy - 3.6, zGlow), at(px + 1.9, cy + 3.4, zGlow), at(px - 1.9, cy + 3.4, zGlow), warmGlow, 0.94, 1.08)
          // Crisp crimson shoji muntins across the recessed aperture.
          b.pole(at(px, cy - 4.4, zGlow + zs * 0.12), at(px, cy + 4.4, zGlow + zs * 0.12), 0.18, vermilion)
          b.pole(at(px - 2.4, cy, zGlow + zs * 0.12), at(px + 2.4, cy, zGlow + zs * 0.12), 0.18, vermilion)
        }
        // Track-facing inner wall recessed twin shoji bays (highly visible in the low channel!).
        const ix = px - dir * (hpw + 0.14)
        const gx = px - dir * (hpw + 0.28)
        for (const oz of [-3.4, 3.4]) {
          b.quad(at(ix, cy - 4.2, oz - 2.1), at(ix, cy - 4.2, oz + 2.1), at(ix, cy + 4.2, oz + 2.1), at(ix, cy + 4.2, oz - 2.1), slate, 0.66, 0.8)
          b.glow.quad(at(gx, cy - 3.4, oz - 1.5), at(gx, cy - 3.4, oz + 1.5), at(gx, cy + 3.2, oz + 1.5), at(gx, cy + 3.2, oz - 1.5), warmGlow, 0.92, 1.06)
          b.pole(at(gx - dir * 0.1, cy - 4.2, oz), at(gx - dir * 0.1, cy + 4.2, oz), 0.16, vermilion)
          b.pole(at(gx - dir * 0.1, cy, oz - 2.0), at(gx - dir * 0.1, cy, oz + 2.0), 0.16, vermilion)
        }
      }

      // Two tiers of projecting pleated crimson washi eaves wrapping each pier + hanging paper lanterns.
      for (const eaveY of [pierH * 0.4, pierH * 0.72]) {
        const ex = hpw + 2.8
        const ez = hpd + 3.0
        const rx = hpw + 0.4
        const rz = hpd + 0.4
        craft.quadTile(12, at(px - ex, eaveY, ez), at(px + ex, eaveY, ez), at(px + rx, eaveY + 2.8, rz), at(px - rx, eaveY + 2.8, rz), 0.96, 1.12)
        craft.quadTile(12, at(px + ex, eaveY, -ez), at(px - ex, eaveY, -ez), at(px - rx, eaveY + 2.8, -rz), at(px + rx, eaveY + 2.8, -rz), 0.78, 0.94)
        craft.quadTile(12, at(px + ex, eaveY, -ez), at(px + ex, eaveY, ez), at(px + rx, eaveY + 2.8, rz), at(px + rx, eaveY + 2.8, -rz), 0.84, 1.02)
        craft.quadTile(12, at(px - ex, eaveY, ez), at(px - ex, eaveY, -ez), at(px - rx, eaveY + 2.8, -rz), at(px - rx, eaveY + 2.8, rz), 0.9, 1.06)
        // Hanging glowing paper lanterns suspended under all four corners of the pavilion eaves.
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const topPt = at(px + sx * (ex - 0.5), eaveY, sz * (ez - 0.5))
            const botPt = add(topPt, 0, -2.8, 0)
            b.pole(topPt, botPt, 0.09, slate)
            b.glow.cone(add(botPt, 0, -1.2, 0), 0.75, 2.2, 0.75, warmGlow, 6)
            b.cone(add(botPt, 0, 1.0, 0), 1.05, 0.7, 0, vermilion, 4)
          }
        }
      }

      // Layered vermilion washi pavilion roof cap and golden finial.
      b.cone(at(px, pierH, 0), 6.8, 6.2, 3.2, vermilion, 4)
      b.box(at(px, pierH + 6.0, 0), 4.6, 3.6, 4.6, ivory)
      b.glow.box(at(px, pierH + 6.8, 0), 4.8, 1.8, 4.8, warmGlow)
      b.cone(at(px, pierH + 9.6, 0), 4.8, 6.8, 0, vermilion, 4)
      b.cone(at(px, pierH + 16.3, 0), 0.65, 3.4, 0, gold, 4)
    } else {
      // s = 2212 Die-Cut Cathedral Bridge piers:
      // Recessed gothic pointed lancet cutouts with shadowed cavities, rose medallions, indigo eaves & spire cluster.
      for (const tierY of [pierH * 0.24, pierH * 0.62]) {
        const lh = pierH * 0.26
        // Front/back tall pointed die-cut gothic lancets.
        for (const zs of [-1, 1]) {
          const zWall = zs * (hpd + 0.14)
          const zGlow = zs * (hpd + 0.26)
          // Dark shadowed pointed lancet recess.
          b.quad(at(px - 2.4, tierY - lh * 0.45, zWall), at(px + 2.4, tierY - lh * 0.45, zWall), at(px + 2.4, tierY + lh * 0.3, zWall), at(px - 2.4, tierY + lh * 0.3, zWall), slate, 0.65, 0.78)
          b.tri(at(px - 2.4, tierY + lh * 0.3, zWall), at(px + 2.4, tierY + lh * 0.3, zWall), at(px, tierY + lh * 0.62, zWall), slate, 0.72)
          // Glowing golden pointed vellum pane inset + crisp ivory gothic tracery ribs.
          b.glow.quad(at(px - 1.5, tierY - lh * 0.38, zGlow), at(px + 1.5, tierY - lh * 0.38, zGlow), at(px + 1.5, tierY + lh * 0.24, zGlow), at(px - 1.5, tierY + lh * 0.24, zGlow), warmGlow, 0.92, 1.06)
          b.glow.tri(at(px - 1.5, tierY + lh * 0.24, zGlow), at(px + 1.5, tierY + lh * 0.24, zGlow), at(px, tierY + lh * 0.5, zGlow), warmGlow, 1.08)
          b.pole(at(px, tierY - lh * 0.45, zGlow + zs * 0.14), at(px, tierY + lh * 0.56, zGlow + zs * 0.14), 0.18, ivory)
          b.pole(at(px - 2.4, tierY + lh * 0.3, zGlow + zs * 0.14), at(px, tierY + lh * 0.62, zGlow + zs * 0.14), 0.24, ivory)
          b.pole(at(px + 2.4, tierY + lh * 0.3, zGlow + zs * 0.14), at(px, tierY + lh * 0.62, zGlow + zs * 0.14), 0.24, ivory)
        }
        // Track-facing inner wall tall twin gothic lancet arches + glowing upper rose medallion.
        const ix = px - dir * (hpw + 0.14)
        const gx = px - dir * (hpw + 0.28)
        for (const oz of [-3.3, 3.3]) {
          b.quad(at(ix, tierY - lh * 0.44, oz - 1.8), at(ix, tierY - lh * 0.44, oz + 1.8), at(ix, tierY + lh * 0.28, oz + 1.8), at(ix, tierY + lh * 0.28, oz - 1.8), slate, 0.64, 0.78)
          b.tri(at(ix, tierY + lh * 0.28, oz - 1.8), at(ix, tierY + lh * 0.28, oz + 1.8), at(ix, tierY + lh * 0.56, oz), slate, 0.72)
          b.glow.quad(at(gx, tierY - lh * 0.36, oz - 1.15), at(gx, tierY - lh * 0.36, oz + 1.15), at(gx, tierY + lh * 0.22, oz + 1.15), at(gx, tierY + lh * 0.22, oz - 1.15), warmGlow, 0.92, 1.06)
          b.glow.tri(at(gx, tierY + lh * 0.22, oz - 1.15), at(gx, tierY + lh * 0.22, oz + 1.15), at(gx, tierY + lh * 0.46, oz), warmGlow, 1.08)
          b.pole(at(gx - dir * 0.12, tierY - lh * 0.42, oz), at(gx - dir * 0.12, tierY + lh * 0.5, oz), 0.15, ivory)
        }
      }

      // Projecting indigo fan-tile folded eaves + hanging gothic paper lanterns.
      const eaveY = pierH * 0.82
      const ex = hpw + 2.6
      const ez = hpd + 2.8
      const rx = hpw + 0.35
      const rz = hpd + 0.35
      craft.quadTile(13, at(px - ex, eaveY, ez), at(px + ex, eaveY, ez), at(px + rx, eaveY + 3.0, rz), at(px - rx, eaveY + 3.0, rz), 0.94, 1.1)
      craft.quadTile(13, at(px + ex, eaveY, -ez), at(px - ex, eaveY, -ez), at(px - rx, eaveY + 3.0, -rz), at(px + rx, eaveY + 3.0, -rz), 0.76, 0.92)
      craft.quadTile(13, at(px + ex, eaveY, -ez), at(px + ex, eaveY, ez), at(px + rx, eaveY + 3.0, rz), at(px + rx, eaveY + 3.0, -rz), 0.84, 1.0)
      craft.quadTile(13, at(px - ex, eaveY, ez), at(px - ex, eaveY, -ez), at(px - rx, eaveY + 3.0, -rz), at(px - rx, eaveY + 3.0, rz), 0.88, 1.04)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const lp = at(px + sx * (ex - 0.5), eaveY, sz * (ez - 0.5))
          const bot = add(lp, 0, -3.0, 0)
          b.pole(lp, bot, 0.09, slate)
          b.glow.cone(add(bot, 0, -1.2, 0), 0.72, 2.3, 0.72, warmGlow, 6)
          b.cone(add(bot, 0, 1.1, 0), 1.0, 0.8, 0, indigo, 4)
        }
      }

      // Tall gothic cathedral spire crown with 4 miniature origami corner pinnacles.
      b.cone(at(px, pierH, 0), 6.2, 13.5, 0, indigo, 4)
      b.cone(at(px, pierH + 13.4, 0), 0.65, 3.6, 0, gold, 4)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cp = at(px + sx * (hpw - 0.2), pierH, sz * (hpd - 0.4))
          b.cone(cp, 1.45, 5.8, 0, indigo, 4)
          b.cone(add(cp, 0, 5.7, 0), 0.28, 1.3, 0, gold, 4)
        }
      }
    }
  }

  if (covered) {
    // Pleated overarching storybook paper roof using the Origami atlas.
    const eaveY = top + 12.2
    const ridgeY = top + 21.5
    const spanX = 35.5
    const eaveZ = halfDepth + 2.6
    craft.quadTile(roofTile, at(-spanX, eaveY, eaveZ), at(spanX, eaveY, eaveZ), at(spanX - 2, ridgeY, 0), at(-spanX + 2, ridgeY, 0), 0.98, 1.14)
    craft.quadTile(roofTile, at(spanX, eaveY, -eaveZ), at(-spanX, eaveY, -eaveZ), at(-spanX + 2, ridgeY, 0), at(spanX - 2, ridgeY, 0), 0.78, 0.94)
    b.pole(at(-spanX + 2, ridgeY + 0.2, 0), at(spanX - 2, ridgeY + 0.2, 0), 0.42, gold)
    // Central cut-paper cathedral spire rising from the bridge ridge.
    b.box(at(0, ridgeY - 1.5, 0), 5.6, 6.2, 5.6, ivory)
    b.glow.box(at(0, ridgeY + 0.5, 0), 5.8, 2.4, 5.8, warmGlow)
    b.cone(at(0, ridgeY + 4.7, 0), 4.6, 10.5, 0, accentHex, 4)
    b.cone(at(0, ridgeY + 15.1, 0), 0.5, 2.5, 0, gold, 4)
  }
}

// Overhead festive garland with folded paper pennants, mini cranes and glowing lanterns.
// Widened to +-31 m so slender masts stay well outside the flight sightline.
function craneGarland(b: Landscape, s: number) {
  const f = b.course.frame(s)
  const top = f.y + 30 + (f.bowl ?? 0) + Math.abs(f.bank) * f.width
  const at = basis([f.x, top, f.z], f.heading)
  const rope = (x: number) => at(x, 0.009 * x * x, 0)
  for (let x = -30; x < 30; x += 2.5) {
    const a = rope(x), c = rope(x + 2.5)
    b.pole(a, c, 0.08, vermilion)
    const tip = add(mix(a, c, 0.5), 0, -2.7, 0)
    const flagCol = b.pick([vermilion, saffron, skyBlue, ivory, blush])
    b.tri(a, c, tip, flagCol, 1.08)
    if (Math.abs(x) < 22 && Math.round(x / 2.5) % 3 === 0) {
      const charm = add(tip, 0, -1.35, 0)
      b.pole(tip, charm, 0.05, cream)
      b.glow.rock(charm, 0.48, 0.72, 0.48, warmGlow)
    }
  }
  // Slender bamboo-paper garland masts outside the corridor on both sides.
  for (const dir of [-1, 1]) {
    const base = at(dir * 31, -top - 2, 0)
    const head = rope(dir * 30)
    b.cone(base, 0.78, head[1] - base[1], 0.36, kraftDark, 5)
    b.cone(head, 1.15, 2.5, 0, vermilion, 4)
  }
}

// Ornate multi-tier pop-up washi pagoda tower for hero landmarks.
function washiPagoda(b: Landscape, craft: Origami, p: P, k: number, tiers: number, vermilionRoof: boolean) {
  const at = basis(p, 0)
  const rTile = vermilionRoof ? 12 : 13
  b.box(add(p, 0, -2, 0), 18 * k, 4 * k, 18 * k, kraft)
  b.box(add(p, 0, 2 * k, 0), 15.5 * k, 1.2 * k, 15.5 * k, cream)

  let y = 3.2 * k
  for (let i = 0; i < tiers; i++) {
    const w = (12.2 - i * 1.45) * k
    const h = (7.2 - i * 0.45) * k
    const rise = (3.4 - i * 0.25) * k
    craft.building(basis(add(p, 0, y, 0), 0), w, w, h, 8 + (i % 2), rise, rTile - 12)
    // Crisp white folded balcony deck trim between tiers.
    b.box(add(p, 0, y - 0.2 * k, 0), w + 1.8 * k, 0.65 * k, w + 1.8 * k, ivory)
    y += h + rise * 0.58
  }
  // Golden origami finial spire.
  b.cone(add(p, 0, y + 1.1 * k, 0), 0.75 * k, 9.5 * k, 0.08 * k, gold, 6)
  for (let r = 0; r < 3; r++) {
    b.cone(add(p, 0, y + (2.4 + r * 1.6) * k, 0), (1.45 - r * 0.25) * k, 0.45 * k, (0.9 - r * 0.15) * k, gold, 6)
  }
  // Subtle warm lantern accents at base corners.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lp = at(sx * 7.2 * k, 3.2 * k, sz * 7.2 * k)
      b.pole(lp, add(lp, 0, 3.2 * k, 0), 0.18 * k, slate)
      b.glow.rock(add(lp, 0, 3.6 * k, 0), 0.65 * k, 0.95 * k, 0.65 * k, warmGlow)
    }
  }
}

// Kraft-paper coastal harbor pier with origami mooring posts and glowing paper lanterns.
function paperDock(b: Landscape, p: P, yaw: number, length: number) {
  const at = basis(p, yaw)
  block(b, at, 0, 0.8, 0, length, 1.3, 6.2, kraft)
  block(b, at, 0, 2.1, 0, length + 0.4, 0.35, 6.5, cream)
  for (let x = -length * 0.45; x <= length * 0.45; x += 6) {
    for (const z of [-2.8, 2.8]) {
      b.cone(at(x, -2, z), 0.52, 5.2, 0.42, kraftDark, 5)
      if (Math.abs(x) > length * 0.32 && z > 0) {
        b.pole(at(x, 2.4, z), at(x, 6.6, z), 0.16, slate)
        b.glow.cone(at(x, 6.4, z), 0.68, 1.75, 0.68, warmGlow, 6)
        b.cone(at(x, 8.15, z), 1.05, 0.95, 0, vermilion, 4)
      }
    }
  }
}

// Colossal coiling folded-paper origami dragon soaring high across Act 2's canyon.
// Uses a tangent-perpendicular orthonormal frame at every station so the diamond-folded
// torso keeps full crisp 3D volume around every coil without collapsing into a flat ribbon.
function origamiDragon(b: Landscape, sCenter: number) {
  const f = b.course.frame(sCenter)
  const baseY = Math.max(f.y, 40) + 23
  const spine = (t: number): P => [
    f.x + Math.sin(t * 6.8 + 0.35) * 46,
    baseY + Math.cos(t * 9.2) * 8 + t * 9,
    f.z + 44 - t * 196,
  ]
  const frameAt = (t: number) => {
    const p = spine(t)
    const a = spine(Math.max(0, t - 0.006))
    const c = spine(Math.min(1, t + 0.006))
    let tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    // Horizontal right vector perpendicular to spine tangent.
    let rx = -tz, ry = 0, rz = tx
    const rl = Math.hypot(rx, rz) || 1
    rx /= rl; rz /= rl
    // True local up vector = cross(R, T) oriented with +Y upward.
    let ux = ry * tz - rz * ty
    let uy = rz * tx - rx * tz
    let uz = rx * ty - ry * tx
    if (uy < 0) { ux = -ux; uy = -uy; uz = -uz }
    const ul = Math.hypot(ux, uy, uz) || 1
    ux /= ul; uy /= ul; uz /= ul
    const pt = (rOff: number, uOff: number, tOff = 0): P => [
      p[0] + rx * rOff + ux * uOff + tx * tOff,
      p[1] + ry * rOff + uy * uOff + ty * tOff,
      p[2] + rz * rOff + uz * uOff + tz * tOff,
    ]
    return { p, pt }
  }

  const segs = 40
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs
    const f0 = frameAt(t0), f1 = frameAt(t1)
    const r0 = 5.4 * (1 - 0.82 * t0 * t0)
    const r1 = 5.4 * (1 - 0.82 * t1 * t1)
    const body = i % 3 === 0 ? vermilion : i % 3 === 1 ? ivory : gold
    const belly = i % 2 ? cream : saffron
    const top0 = f0.pt(0, r0), top1 = f1.pt(0, r1)
    const bot0 = f0.pt(0, -r0 * 0.85), bot1 = f1.pt(0, -r1 * 0.85)
    const l0 = f0.pt(-r0 * 1.15, 0), l1 = f1.pt(-r1 * 1.15, 0)
    const rgt0 = f0.pt(r0 * 1.15, 0), rgt1 = f1.pt(r1 * 1.15, 0)
    // Crisp 4-sided diamond origami torso folds perpendicular to the spine.
    b.quad(top0, top1, rgt1, rgt0, body, 1.08, 0.96)
    b.quad(top0, l0, l1, top1, body, 0.90, 1.04)
    b.quad(bot0, rgt0, rgt1, bot1, belly, 0.82, 0.92)
    b.quad(bot0, bot1, l1, l0, belly, 0.78, 0.88)
    // Pleated golden dorsal crest fin leaning back along the tangent.
    if (i % 2 === 0) {
      b.glow.tri(top0, top1, f0.pt(0, r0 * 2.45, 2.8), i % 4 === 0 ? gold : vermilion, 1.1)
    }
  }
  // Sculpted angular origami dragon head aligned with the front spine frame (facing toward the rider).
  const head = frameAt(0)
  const snout = head.pt(0, -1.4, -14.5)
  const brow = head.pt(0, 6.0, -4.5)
  const jaw = head.pt(0, -5.2, -9.2)
  for (const dir of [-1, 1]) {
    const cheek = head.pt(dir * 7.6, 0.9, -4.0)
    b.tri(brow, cheek, snout, vermilion, 1.12)
    b.tri(cheek, jaw, snout, gold, 0.94)
    b.tri(brow, head.pt(dir * 5.6, 5.4, 3.2), cheek, ivory, 1.06)
    // Glowing golden paper eye diamond.
    b.glow.rock(head.pt(dir * 4.8, 2.5, -6.8), 1.5, 1.25, 1.1, warmGlow)
    // Swept folded gold antlers & flowing paper whiskers.
    b.pole(head.pt(dir * 3.6, 5.2, 0.5), head.pt(dir * 12, 16.5, 10.5), 0.76, gold, 0.16)
    b.pole(head.pt(dir * 7.6, 10.5, 5.2), head.pt(dir * 15, 13.5, 4.2), 0.48, gold, 0.14)
    let wp = head.pt(dir * 4.4, -1.5, -11.2)
    for (let k = 1; k <= 8; k++) {
      const wn = head.pt(dir * (4.4 + k * 2.2), -1.5 + Math.sin(k * 0.7) * 2.4, -11.2 + k * 1.8)
      b.glow.pole(wp, wn, 0.24, gold)
      wp = wn
    }
  }
}

// Giant 3D beveled origami diamond sky-ring gate suspended cleanly around the high ridge.
// Built with true mitered outward offsets and front/back prism thickness so corners stay crisp.
function origamiRingGate(b: Landscape, s: number, accentHex: number) {
  const f = b.course.frame(s)
  const at = basis([f.x, f.y, f.z], f.heading)
  const clearTop = 28 + Math.abs(f.bank) * f.width + (f.bowl ?? 0)
  const clearSide = f.width + 13.8
  const clearBot = -12.0 - Math.abs(f.bank) * f.width
  const cy = (clearTop + clearBot) * 0.5
  const raw: Array<[number, number]> = [
    [0, clearTop],
    [clearSide, clearTop * 0.36],
    [clearSide * 0.96, clearBot],
    [-clearSide * 0.96, clearBot],
    [-clearSide, clearTop * 0.36],
  ]
  const thick = 3.2
  const depth = 1.65
  const innerF = raw.map(([x, y]) => at(x, y, depth))
  const innerB = raw.map(([x, y]) => at(x, y, -depth))
  const outerMid = raw.map(([x, y]) => {
    const dx = x, dy = y - cy
    const len = Math.hypot(dx, dy) || 1
    return at(x + (dx / len) * thick, y + (dy / len) * thick, 0)
  })
  for (let i = 0; i < raw.length; i++) {
    const k = (i + 1) % raw.length
    const colA = i % 2 === 0 ? ivory : accentHex
    const colB = i % 2 === 0 ? cream : kraft
    // Crisp front & back folded paper bevel faces meeting at the outer ridge crease.
    b.quad(innerF[i], innerF[k], outerMid[k], outerMid[i], colA, 1.06, 0.94)
    b.quad(innerB[k], innerB[i], outerMid[i], outerMid[k], colB, 0.84, 0.96)
    // Inner luminous gold-foil chamfer strip lining the ring aperture.
    b.quad(innerB[i], innerB[k], innerF[k], innerF[i], gold, 1.02, 1.12)
    b.pole(outerMid[i], outerMid[k], 0.24, gold)
  }
  // Crown diamond jewel and swept origami side-wing pennants.
  b.glow.rock(at(0, clearTop + thick + 2.4, 0), 1.8, 2.9, 1.4, gold)
  for (const dir of [-1, 1]) {
    const wingBase = at(dir * (clearSide + thick), clearTop * 0.36, 0)
    const tasselX = dir * (clearSide + thick + 4.2)
    b.tri(wingBase, at(dir * (clearSide + thick + 7.5), clearTop * 0.36 + 3.8, 0), at(dir * (clearSide + thick + 2.2), clearTop * 0.36 - 4.2, 0), accentHex, 1.06)
    b.pole(at(tasselX, clearTop * 0.36 + 1.4, 0), at(tasselX, clearTop * 0.36 - 6.8, 0), 0.14, gold)
    b.glow.cone(at(tasselX, clearTop * 0.36 - 9.5, 0), 0.95, 2.8, 0.15, accentHex, 4)
  }
}

// Tall pop-up storybook paper clock tower for Act 4's Citadel skyline.
function paperClockTower(b: Landscape, craft: Origami, p: P, yaw: number, height: number) {
  const at = basis(p, yaw)
  craft.building(at, 14, 14, height, 10, 11, 1)
  // Illuminated circular paper clock dial with golden bezel & crisp hands facing the rider.
  const dialY = height - 6.5
  const center = at(0, dialY, 7.35)
  for (let i = 0; i < 16; i++) {
    const a0 = i * TAU / 16, a1 = (i + 1) * TAU / 16
    const p0 = at(Math.cos(a0) * 4.2, dialY + Math.sin(a0) * 4.2, 7.35)
    const p1 = at(Math.cos(a1) * 4.2, dialY + Math.sin(a1) * 4.2, 7.35)
    b.glow.tri(center, p0, p1, ivory)
    b.pole(p0, p1, 0.2, gold)
  }
  b.pole(at(0, dialY, 7.55), at(-2.4, dialY + 1.8, 7.55), 0.22, slate)
  b.pole(at(0, dialY, 7.55), at(0.9, dialY + 3.2, 7.55), 0.18, vermilion)
  b.cone(at(0, height + 10.5, 0), 1.2, 8.5, 0.12, gold, 4)
  foam(b, p, 12, 3, 0xe8f6fa)
}

// Grand Pop-Up Origami Palace and Sun-Crane Sanctuary rising beyond the finish arch.
function grandPalaceFinale(
  b: Landscape, craft: Origami, flock: OrigamiFlock, rotorMat: MeshLambertMaterial,
) {
  const f = b.course.frame(b.course.length + 148)
  const center: P = [f.x, 0, f.z]
  const at = basis(center, f.heading)

  // Colossal open storybook foundation resting on the folded origami sea.
  for (const s of [-1, 1]) {
    // Deep crimson-and-gold hardcover spreads.
    b.quad(at(0, 0.5, 42), at(s * 82, 5.2, 42), at(s * 82, 5.2, -46), at(0, 0.5, -46), crimson, 0.82, 0.96)
    // Gold-foil outer cover trim band.
    b.quad(at(s * 78, 5.1, 42), at(s * 83.5, 5.5, 42), at(s * 83.5, 5.5, -46), at(s * 78, 5.1, -46), gold, 1.0, 1.12)
    // Sweeping fanned cream storybook page terraces.
    b.quad(at(0, 3.2, 38), at(s * 38, 11.2, 38), at(s * 38, 11.2, -40), at(0, 3.2, -40), ivory, 0.94, 1.1)
    b.quad(at(s * 38, 11.2, 38), at(s * 76, 8.2, 38), at(s * 76, 8.2, -40), at(s * 38, 11.2, -40), cream, 1.08, 0.94)
    // Front page-block edge thickness visible to the finishing rider.
    b.quad(at(0, 0.6, 38), at(s * 76, 5.4, 38), at(s * 76, 8.2, 38), at(0, 3.2, 38), 0xe6d6b8, 0.84, 0.96)
    // Dramatic upturned fanned page sheets framing the palace wings.
    b.quad(at(s * 54, 9.6, 32), at(s * 88, 22, 26), at(s * 88, 22, -32), at(s * 54, 9.6, -34), ivory, 0.96, 1.14)
  }

  // Grand tiered ceremonial paper staircase leading toward the central sanctuary hall.
  for (let step = 0; step < 6; step++) {
    const sy = 5 + step * 2.1
    const sw = 44 - step * 3.2
    block(b, at, 0, sy - 2, 24 - step * 2.8, sw, 2.2, 4.4, step % 2 === 0 ? ivory : cream)
  }

  const deckY = 13.5
  // Symmetrical 3-tier Grand Cut-Paper Palace in ivory, vermilion and gold-foil washi.
  // Central sanctuary hall with recessed pointed origami arch & delicate muntin tracery.
  craft.building(basis(at(0, deckY, 0), f.heading), 42, 32, 26, 8, 10, 0)
  // Recessed pointed sanctuary portal with vermilion pediment and crisp lattice muntins.
  b.quad(at(-6.8, deckY + 0.5, 16.22), at(6.8, deckY + 0.5, 16.22), at(6.8, deckY + 15.8, 16.22), at(-6.8, deckY + 15.8, 16.22), slate, 0.72, 0.84)
  b.tri(at(-6.8, deckY + 15.8, 16.22), at(6.8, deckY + 15.8, 16.22), at(0, deckY + 21.8, 16.22), slate, 0.78)
  b.glow.quad(at(-5.6, deckY + 1.2, 16.38), at(5.6, deckY + 1.2, 16.38), at(5.6, deckY + 15.0, 16.38), at(-5.6, deckY + 15.0, 16.38), warmGlow, 0.94, 1.06)
  b.glow.tri(at(-5.6, deckY + 15.0, 16.38), at(5.6, deckY + 15.0, 16.38), at(0, deckY + 20.2, 16.38), warmGlow, 1.08)
  // Ornate vermilion & gold sanctuary tracery bars and gable pediment.
  b.pole(at(0, deckY + 0.8, 16.58), at(0, deckY + 20.8, 16.58), 0.34, vermilion)
  for (const my of [deckY + 6.4, deckY + 12.2]) {
    b.pole(at(-6.0, my, 16.58), at(6.0, my, 16.58), 0.28, vermilion)
  }
  b.pole(at(-8.0, deckY + 15.8, 16.75), at(0, deckY + 23.2, 16.75), 0.62, vermilion)
  b.pole(at(8.0, deckY + 15.8, 16.75), at(0, deckY + 23.2, 16.75), 0.62, vermilion)
  b.glow.rock(at(0, deckY + 24.4, 16.75), 1.1, 1.6, 0.8, gold)
  for (const sx of [-1, 1]) {
    b.pole(at(sx * 7.6, deckY, 16.75), at(sx * 7.6, deckY + 21, 16.75), 0.95, vermilion)
    b.pole(at(sx * 14.5, deckY, 16.75), at(sx * 14.5, deckY + 21, 16.75), 0.85, ivory)
    b.quad(at(sx * 11 - 2.3, deckY + 3.2, 16.22), at(sx * 11 + 2.3, deckY + 3.2, 16.22), at(sx * 11 + 2.3, deckY + 14.5, 16.22), at(sx * 11 - 2.3, deckY + 14.5, 16.22), slate, 0.72, 0.82)
    b.glow.quad(at(sx * 11 - 1.7, deckY + 4.0, 16.38), at(sx * 11 + 1.7, deckY + 4.0, 16.38), at(sx * 11 + 1.7, deckY + 13.7, 16.38), at(sx * 11 - 1.7, deckY + 13.7, 16.38), warmGlow, 0.92, 1.06)
    b.pole(at(sx * 11, deckY + 3.8, 16.54), at(sx * 11, deckY + 14.0, 16.54), 0.2, vermilion)
  }

  // Second and third upper royal tiers culminating in a golden origami crown spire.
  craft.building(basis(at(0, deckY + 31, -1), f.heading), 27, 23, 18, 9, 9, 2)
  craft.building(basis(at(0, deckY + 53, -1), f.heading), 15, 15, 12, 10, 10, 0)
  // Golden origami sunburst halo set cleanly behind the upper crown spire (zero wall clipping).
  b.cone(at(0, deckY + 74, -1), 1.3, 12.5, 0.14, gold, 6)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    const hub = at(0, deckY + 78, -5.2)
    const tip = at(Math.cos(a) * 12.5, deckY + 78 + Math.sin(a) * 12.5, -5.2)
    const sideA = at(Math.cos(a - 0.16) * 4.2, deckY + 78 + Math.sin(a - 0.16) * 4.2, -5.2)
    const sideB = at(Math.cos(a + 0.16) * 4.2, deckY + 78 + Math.sin(a + 0.16) * 4.2, -5.2)
    b.glow.tri(sideA, sideB, tip, gold, 1.08)
    b.tri(hub, sideA, sideB, vermilion, 0.95)
  }

  // Symmetrical twin wing pavilions, elevated folded paper galleries, and twin golden pinwheels.
  for (const s of [-1, 1]) {
    // Elevated pleated gallery bridge connecting central hall to each wing tower.
    block(b, at, s * 31, deckY + 9, 2, 22, 8.5, 11, ivory)
    craft.quadTile(12, at(s * 20, deckY + 17.5, 8.8), at(s * 42, deckY + 17.5, 8.8), at(s * 42, deckY + 23, 2), at(s * 20, deckY + 23, 2), 0.96, 1.12)
    craft.quadTile(12, at(s * 42, deckY + 17.5, -4.8), at(s * 20, deckY + 17.5, -4.8), at(s * 20, deckY + 23, 2), at(s * 42, deckY + 23, 2), 0.78, 0.94)
    b.glow.box(at(s * 31, deckY + 11.2, 7.7), 13, 4.2, 0.6, warmGlow)

    // Twin symmetrical 3-tier washi pagoda wing towers.
    washiPagoda(b, craft, at(s * 48, deckY - 3, 4), 1.48, 3, s < 0)

    // Twin wide-set pleated origami island plinths crowned with spinning golden pinwheels
    // well clear of the finish gate pylons.
    const plinthPos = at(s * 82, 0, 46)
    paperIslandPlinth(b, plinthPos, 17, 13, s < 0 ? vermilion : indigo)
    pinwheel(
      b, rotorMat, add(plinthPos, 0, 13, 0),
      38, 13.5, gold, s < 0 ? vermilion : indigo,
      s * 0.62, s > 0 ? 0.5 : 0.1,
    )
  }

  // Sweeping crescent amphitheatre of monumental origami mountains behind the palace.
  for (let i = -5; i <= 5; i++) {
    const angle = (i / 5) * 1.12
    const dist = 132 + Math.abs(i) * 16
    const mp = at(Math.sin(angle) * dist * 1.54, 0, -Math.cos(angle) * dist - 30)
    const mh = i === 0 ? 150 : 110 + (5 - Math.abs(i)) * 12 + (Math.abs(i) % 2 ? 16 : -6)
    const mr = 52 + (5 - Math.abs(i)) * 5
    const tile = Math.abs(i) % 3 === 0 ? 0 : Math.abs(i) % 3 === 1 ? 2 : 1
    craft.mountain(mp, mr, mh, 14.2 + i * 1.7, tile, 6)
  }

  // Colossal animated flapping Golden Sun-Crane framed cleanly inside the finish sightline
  // with clear sky above its wings and clear air above the palace crown spire.
  flock.addCrane(
    at(0, deckY + 95, 2),
    4.0,
    f.heading + Math.PI,
    0.04,
    gold,
    ivory,
    0.18,
  )
  // Honor guard flock of sunlit cream and vermilion cranes circling above the palace wings.
  flock.vFormation(b, at(-40, deckY + 72, 34), f.heading + 0.55, 5, 1.5, false, [ivory, vermilion, gold])
  flock.vFormation(b, at(42, deckY + 76, 30), f.heading - 0.55, 5, 1.5, false, [gold, ivory, skyBlue])
}

export function paper(b: Landscape) {
  const craft = new Origami()
  const flock = new OrigamiFlock()
  const rotorMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })

  // Track placed building, dock, book and plinth exclusion circles so no folded mountain
  // or buttress ever clips through pop-up architecture.
  const occupied: Array<{ x: number; z: number; r: number }> = []
  const reserve = (p: P, r: number) => occupied.push({ x: p[0], z: p[2], r })
  const overlaps = (p: P, r: number) =>
    occupied.some(o => Math.hypot(p[0] - o.x, p[2] - o.z) < o.r + r)
  const placeMountainClear = (
    base: P, side: number, radius: number, height: number, seed: number, tile: number, sides: number,
  ) => {
    let p: P = [base[0], base[1], base[2]]
    const foot = radius * 1.34
    for (let step = 0; step < 5 && overlaps(p, foot); step++) {
      p = [p[0] + side * 28, p[1], p[2]]
    }
    if (!overlaps(p, foot)) craft.mountain(p, radius, height, seed, tile, sides)
  }

  // Reserve the Grand Finish Palace footprint upfront so distant rows never intrude on it.
  const finFrame = b.course.frame(b.course.length + 148)
  reserve([finFrame.x, 0, finFrame.z], 112)

  // ---------------------------------------------------------------------------
  // 1. OPENING VISTA (0 - 360 m)
  // Framed for both desktop landscape and portrait preview cameras looking
  // from (17, 72, 22) toward the left-center valley and forward sky.
  // ---------------------------------------------------------------------------
  // Left foreground pop-up book island and tall vermilion washi pagoda tower.
  const openBookPos = b.shore(-1, 138, 42, 8)
  reserve(openBookPos, 44)
  popupBook(b, craft, openBookPos, 0.36, 1.25, indigo, 0)
  const openPagodaPos = b.shore(-1, 206, 26, 6)
  reserve(openPagodaPos, 36)
  craft.hill(openPagodaPos, 30, 14, 24, 0.25, 3)
  washiPagoda(b, craft, add(openPagodaPos, 0, 10, 0), 1.38, 4, true)

  // Left near folded hills and origami pine grove framing the ramp start.
  const openLeftHill = b.shore(-1, 56, 30, 6)
  reserve(openLeftHill, 34)
  craft.hill(openLeftHill, 28, 22, 22, -0.22, 3)
  for (let i = 0; i < 6; i++) {
    paperPine(b, radial(openLeftHill, 10 + (i % 3) * 4, 8, i * 1.15), 14 + (i % 3) * 3, i % 2 ? jade : pine)
  }

  // Right foreground giant spinning vermilion/cream pinwheel placed clear of the curving track ribbon.
  const openPinHill = b.shore(1, 136, 40, 34)
  reserve(openPinHill, 34)
  craft.hill(openPinHill, 28, 17, 22, 0.28, 1)
  pinwheel(b, rotorMat, add(openPinHill, 0, 13, 0), 38, 13.5, vermilion, ivory, -0.68, 0.25)

  // Towering iconic cream and indigo seigaiha origami mountains placed cleanly behind both opening banks.
  placeMountainClear(b.shore(-1, 192, 72, 106), -1, 56, 118, 1.3, 0, 6)
  placeMountainClear(b.shore(-1, 292, 84, 118), -1, 64, 142, 2.7, 2, 6)
  placeMountainClear(b.shore(1, 206, 72, 102), 1, 52, 108, 3.4, 2, 6)
  placeMountainClear(b.shore(1, 294, 80, 112), 1, 62, 134, 4.9, 0, 6)

  // Fleet of crisp origami paper boats sailing across the folded sea below the opening drop.
  for (const [d, side, scale, yaw, col, trim] of [
    [76, -1, 1.45, 0.42, ivory, vermilion],
    [104, 1, 1.25, -0.58, skyBlue, ivory],
    [164, -1, 1.55, 0.28, vermilion, cream],
    [186, 1, 1.35, -0.34, saffron, indigo],
    [248, -1, 1.4, 0.5, ivory, indigo],
    [292, 1, 1.5, -0.45, indigo, saffron],
  ] as Array<[number, number, number, number, number, number]>) {
    paperBoat(b, b.shore(side, d, 11 * scale, 4), yaw, scale, col, trim)
  }

  // Hero soaring origami cranes crossing the sunlit opening sky toward the golden paper sun.
  const startF = b.course.frame(145)
  flock.vFormation(b, [startF.x - 14, startF.y + 42, startF.z - 22], -0.28, 7, 1.45, false, [ivory, vermilion, saffron, skyBlue])
  flock.addCrane([startF.x + 18, startF.y + 48, startF.z - 68], 2.9, 0.35, -0.14, gold, ivory, 0.42)
  flock.vFormation(b, [startF.x - 42, startF.y + 52, startF.z - 125], 0.32, 5, 1.2, true, [skyBlue, ivory, blush])

  b.section()
  craft.flush(b)

  // ---------------------------------------------------------------------------
  // 2. HERO CROSSINGS, OVERHEAD GARLANDS & SIGNATURE DISTRICT LANDMARKS
  // ---------------------------------------------------------------------------
  for (const crossing of paperCrossings) {
    paperBridge(b, craft, crossing.s, crossing.covered)
  }
  // Dramatic Act 2 coiling folded Origami Dragon soaring cleanly across the canyon & DJ #1.
  origamiDragon(b, 955)
  // Soaring Floating Origami Diamond Sky-Ring Gates spaced cleanly clear of checkpoint arches.
  origamiRingGate(b, 1435, vermilion)
  origamiRingGate(b, 1650, indigo)
  origamiRingGate(b, 1865, saffron)
  for (const s of [2895, 2955]) {
    craneGarland(b, s)
  }

  // Paper Harbor (360 - 780 m): kraft piers, coastal pop-up cottages, harbor pinwheel & boat regatta.
  for (const [d, side, len] of [[430, 1, 34], [520, -1, 38], [610, 1, 32], [705, -1, 36]] as Array<[number, number, number]>) {
    const dp = b.shore(side, d, 20, 6)
    reserve(dp, 30)
    paperDock(b, dp, side * 0.28, len)
    const cot = add(dp, side * 12, 1.5, -4)
    reserve(cot, 22)
    craft.building(basis(cot, side * 0.25), 14, 12, 16 + (d % 7), 4 + (d % 4), 6.5, d % 3)
    paperBoat(b, b.shore(side, d - 16, 12, 2), side * 0.4, 1.35, b.pick(boatColors), ivory)
    paperBoat(b, b.shore(-side, d + 12, 11, 4), -side * 0.5, 1.2, b.pick(boatColors), vermilion)
  }
  const harborPinHill = b.shore(-1, 642, 34, 8)
  reserve(harborPinHill, 34)
  craft.hill(harborPinHill, 28, 17, 22, -0.18, 1)
  pinwheel(b, rotorMat, add(harborPinHill, 0, 13, 0), 40, 13.5, indigo, saffron, 0.72, 0.9)

  // Origami Canyon & Paper Airplanes (780 - 1,340 m): giant banking paper airplanes flanking DJ #1 and DJ #2.
  for (const [s, side, lift, yawOff, pitch, bank, body, stripe] of [
    [792, -1, 44, -0.25, -0.08, 0.32, ivory, vermilion],
    [848, 1, 52, 0.3, 0.06, -0.28, cream, indigo],
    [1224, 1, 46, 0.22, -0.06, -0.34, ivory, saffron],
    [1282, -1, 54, -0.28, 0.05, 0.3, cream, vermilion],
    [2035, -1, 48, -0.2, -0.04, 0.28, ivory, skyBlue],
    [2085, 1, 56, 0.26, 0.08, -0.32, cream, vermilion],
    [2525, 1, 50, 0.24, -0.05, -0.3, ivory, gold],
    [2575, -1, 58, -0.24, 0.06, 0.26, cream, indigo],
  ] as Array<[number, number, number, number, number, number, number, number]>) {
    const f = b.course.frame(s)
    const p = b.shore(side, -f.z, 24, 10)
    paperPlane(b, add(p, 0, f.y + lift, 0), f.heading + yawOff, pitch, bank, 1.65, body, stripe)
  }

  // Pinwheel Terrace & Lotus Pavilion Garden (1,340 - 1,920 m).
  for (const [d, side, rad, h, front, back, spd] of [
    [1425, 1, 16, 48, jade, blush, -0.64],
    [1590, -1, 17.5, 52, saffron, vermilion, 0.58],
    [1795, 1, 15, 45, skyBlue, ivory, -0.7],
  ] as Array<[number, number, number, number, number, number, number]>) {
    const base = b.shore(side, d, rad + 18, 10)
    reserve(base, 30)
    paperIslandPlinth(b, base, 19, 14, front)
    pinwheel(b, rotorMat, add(base, 0, 14, 0), h, rad, front, back, spd, d * 0.01)
  }

  // Tranquil folded origami lotus basin with glowing paper water-lanterns and washi pavilions.
  for (let d = 1380, idx = 0; d <= 1900; d += 34, idx++) {
    for (const side of [-1, 1]) {
      const lp = b.shore(side, d + b.rand(-10, 10), 8, b.rand(3, 18))
      paperLotus(b, lp, b.rand(1.15, 1.95), idx % 2 === 0 ? blush : petalPink)
      if ((idx + (side > 0 ? 1 : 0)) % 3 === 0) {
        waterLantern(b, b.shore(side, d + 15, 6, b.rand(2, 11)), b.rand(0.95, 1.3), b.rand(-0.6, 0.6))
      }
    }
    if (idx % 3 === 1) {
      const side = idx % 2 === 0 ? -1 : 1
      const pavPos = b.shore(side, d, 26, 12)
      reserve(pavPos, 28)
      craft.hill(pavPos, 24, 10, 20, side * 0.2, 3)
      washiPagoda(b, craft, add(pavPos, 0, 8, 0), 1.2, 3, idx % 2 === 0)
    }
  }
  // Giant Hero Golden Crane hovering gracefully beside Double Jump #3 (1682 - 1756 m).
  const dj3 = b.course.frame(1718)
  flock.addCrane([dj3.x - 16, dj3.y + 46, dj3.z - 12], 3.4, dj3.heading + 0.42, 0.14, gold, ivory, 0.71)

  // Pop-Up Book Citadel (1,920 - 2,560 m): giant open storybooks and paper clock spires on both banks.
  for (const [d, side, k, yaw, cover, st] of [
    [1985, -1, 1.32, 0.32, indigo, 0],
    [2090, 1, 1.28, -0.36, crimson, 1],
    [2345, -1, 1.35, 0.28, pine, 2],
    [2460, 1, 1.3, -0.3, indigo, 3],
  ] as Array<[number, number, number, number, number, number]>) {
    const bp = b.shore(side, d, 34 * k, 12)
    reserve(bp, 40 * k)
    popupBook(b, craft, bp, yaw, k, cover, st)
    foam(b, bp, 30 * k, 4, 0xeaf7fb)
  }
  for (const [d, side, h] of [[2035, 1, 42], [2295, -1, 48], [2425, 1, 44]] as Array<[number, number, number]>) {
    const cp = b.shore(side, d, 22, 16)
    reserve(cp, 24)
    b.box(add(cp, 0, -2, 0), 22, 4, 22, kraft)
    paperClockTower(b, craft, add(cp, 0, 2, 0), side < 0 ? 0.55 : -0.55, h)
  }

  // Twin pleated origami summit peaks framing the final descent (2,640 - 2,940 m).
  for (const [d, side, h, tile] of [
    [2675, -1, 126, 0],
    [2700, 1, 134, 2],
    [2890, -1, 118, 1],
    [2915, 1, 122, 0],
  ] as Array<[number, number, number, number]>) {
    placeMountainClear(b.shore(side, d, 72, 24), side, 56, h, d * 0.017, tile, 6)
  }

  b.section()
  craft.flush(b)

  // ---------------------------------------------------------------------------
  // 3. CONTINUOUS 5-ROW ORIGAMI MOUNTAINSCAPE, VILLAGES & PINE GROVES
  // Runs along the full 3,080 m route from d = -90 to b.end + 340 on both banks
  // so there are zero empty horizon gaps at any speed or jump height.
  // ---------------------------------------------------------------------------
  for (let row = 0, d = -90; d <= b.end + 330; d += 68, row++) {
    const inOpening = d >= 30 && d <= 240
    const inCanyon = d >= 820 && d <= 1320
    const inLotus = d >= 1360 && d <= 1900
    const inCitadel = d >= 1940 && d <= 2540
    const nearFinish = d >= b.end + 40

    for (const side of [-1, 1]) {
      // Row 1: Near-shore pleated hills, pop-up villages, pine groves and boats.
      if (!nearFinish) {
        const nearKind = (row + (side > 0 ? 1 : 0)) % 4
        if (inCanyon) {
          // Steep sheer faceted canyon peaks hugging both sides of the gorge, clear of buildings.
          const cr = b.rand(32, 46)
          const ch = b.rand(64, 108)
          const cp = b.shore(side, d + b.rand(-12, 12), cr * 1.28, b.rand(12, 26))
          placeMountainClear(cp, side, cr, ch, row * 1.3 + side, (row + (side > 0 ? 2 : 0)) % 3, 5 + (row % 2))
        } else if (!inOpening) {
          if (nearKind === 0 || nearKind === 2) {
            const rx = b.rand(24, 34), rz = b.rand(18, 25), hh = b.rand(14, 29)
            const hp = b.shore(side, d + b.rand(-10, 10), Math.hypot(rx, rz * 1.2) + 4, b.rand(4, 18))
            if (!overlaps(hp, rx + 6)) {
              reserve(hp, rx + 4)
              const tile = inLotus ? 3 : b.pick([3, 1, 0])
              craft.hill(hp, rx, hh, rz, b.rand(-0.35, 0.35), tile)
              // Pop-up village cluster or origami pine grove perched along the folded hill.
              if (inCitadel || nearKind === 0) {
                const bw = b.rand(12, 18), bd = b.rand(11, 16), bh = b.rand(16, 30)
                const style = inCitadel ? 10 + (row % 2) : (inLotus ? 8 + (row % 2) : 4 + (row % 4))
                craft.building(basis(add(hp, 0, hh * 0.56, 0), b.rand(-0.25, 0.25)), bw, bd, bh, style, b.rand(6, 10), (row + (side > 0 ? 1 : 0)) % 3)
              } else {
                for (let t = 0; t < 3; t++) {
                  paperPine(b, radial(hp, b.rand(5, 13), hh * 0.45, t * 2.1 + row), b.rand(12, 20), t % 2 ? jade : pine)
                }
              }
            }
          } else if (nearKind === 1) {
            // Standalone waterfront pop-up townhouse duo on a folded kraft plinth.
            const bp = b.shore(side, d + b.rand(-8, 8), 24, b.rand(4, 16))
            if (!overlaps(bp, 22)) {
              reserve(bp, 24)
              b.box(add(bp, 0, -2, 0), 26, 3.8, 22, kraft)
              const style = inLotus ? 8 + (row % 2) : 4 + ((row + (side > 0 ? 2 : 0)) % 6)
              craft.building(basis(add(bp, -5, 1.8, 0), b.rand(-0.18, 0.18)), 13, 12, b.rand(18, 30), style, b.rand(6.5, 10), row % 3)
              craft.building(basis(add(bp, 6.5, 1.8, -2), b.rand(-0.18, 0.18)), 10, 10, b.rand(13, 22), (style + 1) % 8 + 4, b.rand(5, 8), (row + 1) % 3)
            }
          } else {
            // Open-water origami pine islet and folded paper boat.
            const ip = b.shore(side, d + b.rand(-10, 10), 19, b.rand(5, 16))
            if (!overlaps(ip, 18)) {
              reserve(ip, 20)
              craft.hill(ip, 17, 11, 14, b.rand(-0.3, 0.3), 3)
              for (let t = 0; t < 3; t++) {
                paperPine(b, radial(ip, 5.5, 5, t * 2.1), b.rand(11, 18), t % 2 ? mint : jade)
              }
              if (!inLotus) {
                paperBoat(b, b.shore(side, d + 24, 11, b.rand(2, 10)), b.rand(-0.7, 0.7), b.rand(1.05, 1.45), b.pick(boatColors), ivory)
              }
            }
          }
        }
      }

      // Row 2: Mid-ground stepped origami plateaus, fan hills and medium peaks (extra 68 - 110 m).
      if (!(nearFinish && d < b.end + 210)) {
        const m2r = b.rand(36, 52)
        const m2h = b.rand(48, 88)
        const p2 = b.shore(side, d + b.rand(-20, 20), m2r * 1.25, b.rand(68, 108))
        if (row % 3 === 0) {
          placeMountainClear(p2, side, m2r, m2h, row * 2.1 + side * 0.7, (row + (side > 0 ? 1 : 0)) % 4, 5 + (row % 2))
        } else if (row % 3 === 1 && !overlaps(p2, m2r * 1.05)) {
          // Broad stepped origami mesa plateau hosting a miniature pop-up village or pine grove.
          reserve(p2, m2r)
          craft.plateau(p2, m2r * 0.95, m2h * 0.52, (row + 1) % 4, 0)
          craft.building(basis(add(p2, 0, m2h * 0.52, 0), b.rand(-0.2, 0.2)), 16, 14, b.rand(20, 34), 4 + (row % 8), 8.5, row % 3)
        } else if (!overlaps(p2, m2r * 1.1)) {
          craft.fanRidge(p2, m2r * 2.1, m2h * 0.58, m2r * 1.05, b.rand(-0.3, 0.3), b.pick([0, 1, 3]))
        }
      }

      // Row 3: Inner towering origami mountain range mixed with mesas & fan ridges (extra 128 - 185 m).
      const m3r = b.rand(50, 72)
      const m3h = b.rand(86, 146)
      const p3 = b.shore(side, d + b.rand(-26, 26), m3r * 1.25, b.rand(128, 182))
      if (row % 5 === 2 && !overlaps(p3, m3r * 1.15)) {
        craft.fanRidge(p3, m3r * 2.3, m3h * 0.62, m3r * 1.1, b.rand(-0.3, 0.3), (row + 1) % 3)
      } else if (row % 5 === 4 && !overlaps(p3, m3r * 1.05)) {
        craft.plateau(p3, m3r * 0.98, m3h * 0.58, (row + 2) % 3, 0)
      } else {
        placeMountainClear(p3, side, m3r, m3h, row * 3.17 + side * 1.9, (row + (side < 0 ? 2 : 0)) % 3, 6)
      }

      // Row 4: Deep horizon monumental origami peaks & wide fan ridges (extra 215 - 300 m).
      if (row % 2 === 0 || inCanyon) {
        const m4r = b.rand(72, 98)
        const m4h = b.rand(135, 208)
        const p4 = b.shore(side, d + b.rand(-34, 34), m4r * 1.25, b.rand(215, 296))
        if (row % 6 === 4) {
          craft.fanRidge(p4, m4r * 2.2, m4h * 0.65, m4r * 1.05, b.rand(-0.25, 0.25), (row + 1) % 3)
        } else {
          placeMountainClear(p4, side, m4r, m4h, row * 4.71 + side * 2.3, (row + 1) % 3, 6)
        }
      }

      // Row 5: Far pastel skyline ridges (extra 315 - 400 m) to fill high-jump vistas.
      if (row % 3 === 0) {
        const m5r = b.rand(92, 122)
        const m5h = b.rand(165, 245)
        const p5 = b.shore(side, d + b.rand(-40, 40), m5r * 1.2, b.rand(315, 395))
        craft.mountain(p5, m5r, m5h, row * 5.9 + side * 3.1, (row + 2) % 3, 5)
      }
    }

    // Periodic sky flocks of animated flapping origami cranes and swallows along the whole route.
    if (d > 260 && d < b.end - 120 && row % 4 === 2) {
      const f = b.course.frame(Math.min(b.course.length, d))
      const side = row % 8 === 2 ? -1 : 1
      const skyPos: P = [f.x + side * b.rand(16, 46), f.y + b.rand(34, 58), f.z - b.rand(10, 40)]
      const swallow = row % 8 === 6
      flock.vFormation(
        b, skyPos,
        f.heading + side * b.rand(0.18, 0.52),
        swallow ? 7 : 5,
        swallow ? 1.25 : 1.4,
        swallow,
        craneColors,
      )
      // Occasional Giant Hero Origami Crane soaring over dramatic crests and jumps.
      if (row % 12 === 6) {
        flock.addCrane(
          [f.x - side * 22, f.y + 52, f.z - 28],
          3.1,
          f.heading - side * 0.35,
          -side * 0.12,
          b.pick([gold, vermilion, ivory]),
          ivory,
          b.rand(0, 1),
        )
      }
    }

    // Partition static and origami meshes in 4 clean chunks for frustum culling.
    if (row === 13 || row === 27 || row === 41) {
      b.section()
      craft.flush(b)
    }
  }

  // ---------------------------------------------------------------------------
  // 4. GRAND POP-UP ORIGAMI PALACE & SUN-CRANE SANCTUARY FINALE
  // ---------------------------------------------------------------------------
  grandPalaceFinale(b, craft, flock, rotorMat)

  // Flush remaining origami craft geometry and the animated origami bird flock.
  craft.flush(b)
  flock.flush(b)
}

export const paperWorldWorld: MapWorld = {
  palette: {
    zenith: 0x3580c2, horizon: 0xfaebd0, haze: 0xf0e4d0, light: 0xfff3d6,
    deep: 0x245a8c, shoal: 0xbce0eb, accent: 0xde422f, pad: 0x00b4aa,
    dark: false, elevation: .33, azimuth: .34,
  },
  fogDensity: .0024,
  shadowOffset: [-197, 248, -126],
  sky: { paper: true, peak: .236 },
  water: { paper: true, reflections: false },
  track: { deckStyle: 'paper', divisions: 20, railColor: 0x264b75, ribColor: 0xd9c7a6, gateColor: 0x29466e },
  particles: { kind: 'scraps', tint: 0xffffff, count: 165 },
  camera: {
    landscape: { position: [17, 14, 22], pitch: -.19, yaw: .24, narrowX: -9, narrowYaw: .34, mirrorByBank: false, absoluteY: false },
    portrait: { position: [15, 17, 36], yaw: .22 },
  },
  graphics: { bloomStrength: 0.08, bloomThreshold: 0.88, wrapDiffuse: 0.45, aoStrength: 0.24, sunScatter: 0.24, vignette: 0.10 },
  surfaceFinish: 'paper',
  buildScenery: paper,
}
