import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, MathUtils,
  DoubleSide, Float32BufferAttribute, FogExp2, Group, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three'
import { point, type Course, type Frame } from '../game/types'
import type { MapWorld, Palette, TrackStyleConfig } from './types'

// Lines are drawn in course space. The filtering width follows screen pixels,
// so a seam remains thin instead of shimmering as it recedes into the distance.
const deckFragment = `
  uniform vec3 accent, boost, fogColor, sunlight;
  uniform float fogDensity, finish;
  varying vec2 lane;
  varying vec4 lip;
  varying vec4 pad;
  varying vec3 world, up;
  float band(float distanceFromCenter, float radius) {
    float w = max(fwidth(distanceFromCenter)*.65,.0001);
    return 1.-smoothstep(radius-w,radius+w,abs(distanceFromCenter));
  }
  float tiles(float value,float interval) {
    return abs(mod(value+.5*interval, interval)-.5*interval);
  }
  float grain(vec2 p) {
    vec3 hash = fract(vec3(p.xyx)*.1031);
    hash += dot(hash,hash.yzx+33.33);
    return fract((hash.x+hash.y)*hash.z);
  }
  void main() {
    float s=lane.y;
    float u=lane.x;
    float edge=1.-abs(u);
    vec3 ray=world-cameraPosition;
    float depth=length(ray);
    vec3 normal=normalize(up);
    vec3 light=normalize(vec3(-.6,.79,-.56));
    float brightness=max(0.,dot(normal,light));
    float shine=pow(max(0.,dot(reflect(normalize(ray),normal),light)),28.);
    #if defined(CANAL)
      // Canal decks pick up warm stone and reflected lagoon light.
      vec3 shade=mix(vec3(.64,.83,.83),vec3(1.,.884,.68),.38+.54*brightness);
      shade+=vec3(.025,.081,.072)*cos(u*5.+s*.047);
    #elif defined(MEADOW)
      vec3 shade=mix(vec3(.74,.69,.56),vec3(.96,.90,.75),.34+.58*brightness);
      shade+=vec3(.04,.032,.01)*cos(u*4.+s*.04);
    #elif defined(PAPER)
      // Satin warm parchment tone keeps curvature readable in sunlit channels.
      vec3 shade=mix(vec3(.71,.71,.69),vec3(.91,.89,.84),.34+.56*brightness);
    #else
      vec3 shade=mix(vec3(.42,.56,.71),vec3(.97,.95,.90),brightness)*.93;
      #ifdef NIGHT
        shade=shade*vec3(.17,.22,.46)+accent*.034;
      #endif
    #endif
    float tileS=tiles(s,7.);
    float tileU=tiles(u,.333333)*12.;
    float fleck=grain(floor(vec2(u*800.,s*64.)));
    float icy=grain(vec2(floor(u*3.),floor(s/7.)));
    vec3 ink=vec3(.018,.035,.067);
    float gap=min(lip.x,lip.y);
    vec3 paint=shade*(.973+.05*icy+.045*(fleck-.5)) + .21*shine*sunlight;
    // Inset panels, corner fasteners and fine machine lines.
    float seam=max(band(tileS,.018),band(tileU,.012));
    paint=mix(paint,ink,.42*seam);
    if(depth<31.0){
      float stud=length(vec2(tileS-.14,tileU-.14));
      paint=mix(paint,ink,.50*band(stud,.035)*(1.-smoothstep(8.,30.,depth)));
    }
    float bevel=band(edge-.166,.003)+band(edge-.172,.001);
    paint=mix(paint,ink,.41*bevel);
    float marker=1.-smoothstep(.145,.147,edge);
    paint=mix(paint,accent*(.77+.22*brightness+.06*icy),marker);
    paint=mix(paint,ink,.95*band(edge-.027,.020));
    paint=mix(paint,vec3(1.),.86*band(edge-.061,.004));
    paint=mix(paint,accent,band(edge-.193,.006));
    paint=mix(paint,vec3(1.),band(edge-.007,.005));
    float dash=mod(s+abs(edge-.106)*19.+5.,20.)-5.;
    float arrows=max(band(dash-1.,.32),max(band(dash-2.45,.32),band(dash-3.9,.32)));
    paint=mix(paint,vec3(1.),arrows*band(edge-.106,.03)*.96);
    #ifdef CANAL
      // A brass fillet and small inset lozenges frame the glazed green rail.
      vec3 brass=vec3(1.,.57,.14);
      float diamond=abs(edge-.168)*19.+tiles(s,3.8)*.72;
      paint=mix(paint,brass,max(band(edge-.026,.017),band(diamond-.26,.065)));
      paint+=vec3(.09,.19,.15)*shine;
    #endif
    #ifdef MEADOW
      vec3 goldTrim=vec3(.95,.66,.16);
      paint=mix(paint,goldTrim,band(edge-.027,.015));
      paint+=vec3(.08,.06,.02)*shine;
    #endif
    #ifdef PAPER
      // Crisp gold-foil crease lines and subtle ruled paper drafting marks.
      vec3 foil=vec3(.94,.68,.18);
      if(depth<46.0){
        float rule=band(tiles(u*6.,1.),.012)*(1.-smoothstep(10.,45.,depth));
        paint=mix(paint,vec3(.45,.58,.74),.24*rule*(1.-marker));
      }
      paint=mix(paint,foil,max(band(edge-.025,.014),band(edge-.169,.006)));
      paint+=vec3(.03,.025,.02)*shine;
    #endif
    #ifdef NIGHT
      paint+=.20*accent*exp(-abs(edge-.13)*18.);
    #endif
    // Launch lips are marked with crosswise hazard stripes.
    // Two broad golden stripes identify transfers that need a second jump.
    if(gap<22.0){
      float extended = lip.z*step(lip.y,lip.x);
      vec3 launch = mix(accent,vec3(1.,.61,.045),extended);
      float lipBand=max(band(gap-.7,.7),extended*band(gap-4.1,.85));
      paint=mix(paint,ink,lipBand);
      paint=mix(paint,launch,lipBand*band(tiles(u*12.+s*.6,2.),.53));
      paint=mix(paint,launch,max(band(gap-1.6,.11),extended*band(gap-5.3,.14)));
      paint=mix(paint,launch,extended*band(edge-.108,.052)*band(gap-9.,9.));
    }
    // Match the footprint and the number of arrows to the actual pad length.
    if(pad.z>0.999){
      float x=abs(pad.x);
      float y=pad.y;
      // Three smaller arrows lead into each speed pad. They follow the surface
      // through bends, giving the player time to cross to the other side.
      float halfLength=pad.w;
      float approach=y+.52*x+halfLength-4.;
      float cue=band(approach+12.,.40)+band(approach+21.,.36)+band(approach+30.,.32);
      float fade=smoothstep(-36.,-8.,y);
      paint=mix(paint,boost,cue*band(x,1.42)*(.45+.44*fade));
      float cut=max(x-2.21,abs(y)+.55*x-halfLength-.45);
      float outline=1.-smoothstep(-.05,.05,cut);
      paint=mix(paint,ink,outline);
      paint=mix(paint,boost,outline*(.82+.18*cos(x*.6)));
      paint=mix(paint,ink,band(cut+.19,.072)*outline);
      float chevron=y+.63*x+halfLength-2.4;
      float spacing=(halfLength*2.-3.84)/max(2.,floor((halfLength*2.-3.84)/2.25));
      float mark=band(tiles(chevron,spacing),.49)*step(-.8,chevron)*step(chevron,halfLength*2.-3.);
      paint=mix(paint,vec3(1.),mark*band(x,1.66)*outline);
    }
    // Chequered finish across the whole surface.
    if(abs(s-finish)<6.0){
      float flag=mod(floor(u*12.)+floor(s-finish),2.);
      paint=mix(paint,mix(ink,vec3(1.),flag),band(s-finish,2.));
    }
    paint *= mix(vec3(1.),vec3(.39,.52,.67),lip.w);
    float fog=1.-exp(-pow(depth*fogDensity,2.));
    paint=clamp(paint,0.,1.);
    gl_FragColor=vec4(mix(paint,fogColor,fog),1.);
    #include <colorspace_fragment>
  }
`

// Draw opaque track geometry ahead of scenery/water/sky for Early-Z rejection.
const TRACK_RENDER_ORDER = -10

function deckMaterial(palette: Palette, fog: FogExp2, course: Course, trackCfg?: TrackStyleConfig) {
  const deckStyle = trackCfg?.deckStyle ?? 'standard'
  const defines: Record<string, number> = {}
  if (palette.dark) defines.NIGHT = 1
  if (deckStyle === 'canal') defines.CANAL = 1
  if (deckStyle === 'meadow') defines.MEADOW = 1
  if (deckStyle === 'paper') defines.PAPER = 1
  return new ShaderMaterial({
    defines,
    uniforms: {
      accent: { value: new Color(palette.accent) }, boost: { value: new Color(palette.pad) },
      fogColor: { value: fog.color }, fogDensity: { value: fog.density },
      sunlight: { value: new Color(palette.light) },
      finish: { value: course.length },
    },
    vertexShader: `
      attribute vec4 ends;
      attribute vec4 boostLine;
      varying vec2 lane;
      varying vec4 lip;
      varying vec4 pad;
      varying vec3 world, up;
      void main() {
        lane=uv; pad=boostLine; lip=ends;
        world=position; up=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: deckFragment,
  })
}

function ramp(
  course: Course,
  start: number,
  end: number,
  deck: ShaderMaterial,
  trim: MeshLambertMaterial,
  style: Palette,
  trackCfg?: TrackStyleConfig,
) {
  const pos: number[] = [], uv: number[] = [], pads: number[] = [], ends: number[] = [], faces: number[] = []
  const hull: number[] = [], colors: number[] = [], triangles: number[] = []
  const stripe = new Color(style.accent)
  const rail = new Color(trackCfg?.railColor ?? 0x263954)
  const rib = new Color(trackCfg?.ribColor ?? 0x546176)
  const white = new Color(0xfffaf1)
  const steps = Math.ceil((end - start) / 1.4)
  const divisions = trackCfg?.divisions ?? 10
  const double = course.gaps.some(gap => gap.start === end && gap.double)
  const crossings = course.crossings
  // Sample extra rows across the face. This keeps changes of bank from
  // cutting diagonally through the rider's feet on a twisted panel.
  for (let i = 0; i <= steps; i++) {
    const s = start + (end - start) * i / steps
    const f = course.frame(s)
    const bridge = crossings?.find(c => Math.abs(s - c.s) < (c.range ?? 24))
    // Leave an empty sample between pads even on short back-to-back approaches.
    const boost = course.boosts.find((b, index) => {
      const prev = course.boosts[index - 1]
      return s < b.s + b.length / 2 + 2 && s > b.s - b.length / 2 - 31 && (!prev || s > prev.s + prev.length / 2 + 4)
    })
    for (let j = 0; j <= divisions; j++) {
      const u = j * 2 / divisions - 1
      const p = point(f, u * f.width)
      const k = pos.length / 3
      pos.push(p.x, p.y, p.z)
      uv.push(u, s)
      // Suppress interpolated ghost markings where a new pad comes into range.
      pads.push((u - (boost?.side ?? 0)) * f.width, boost ? s - boost.s : 12, boost ? 1 : 0, boost ? boost.length / 2 : 4)
      // Cast a soft band across the curved deck without another shadow pass.
      // The far side of the arch catches the sun a little later.
      const span = bridge ? bridge.span : 0
      const shade = bridge ? MathUtils.smoothstep(
        span - Math.abs(s - bridge.s - 2 - u * 2.7), -2, 3) : 0
      ends.push(s - start, end - s, +double, shade)
      if (i && j) {
        const a = k - divisions - 2
        faces.push(a, a + 1, k, a, k, k - 1)
      }
    }
    // A folded keel and inset coloured rails give every ramp a solid silhouette.
    const profile: [number, number, Color][] = [
      [-1, 0, white], [-1, -.18, stripe], [-1, -.73, stripe], [-.99, -.8, rail],
      [-.986, -1.16, rail], [-.94, -1.25, rib], [0, -3.15, rail],
      [.94, -1.25, rib], [.986, -1.16, rail], [.99, -.8, rail], [1, -.73, stripe], [1, -.18, stripe], [1, 0, white],
    ]
    for (let j = 0; j < profile.length; j++) {
      const [u, h, c] = profile[j]
      const p = point(f, u * f.width, h)
      const k = hull.length / 3
      hull.push(p.x, p.y, p.z)
      colors.push(c.r, c.g, c.b)
      if (i && j) {
        const a = k - profile.length - 1
        triangles.push(a, k, a + 1, a, k - 1, k)
      }
      if ((i === 0 || i === steps) && j > 0 && j < profile.length - 1) {
        triangles.push(k - j, k, k + 1)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('boostLine', new Float32BufferAttribute(pads, 4))
  geo.setAttribute('ends', new Float32BufferAttribute(ends, 4))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const base = new BufferGeometry()
  base.setAttribute('position', new Float32BufferAttribute(hull, 3))
  base.setAttribute('color', new Float32BufferAttribute(colors, 3))
  base.setIndex(triangles)
  base.computeVertexNormals()
  const mesh = new Mesh(geo, deck)
  mesh.renderOrder = TRACK_RENDER_ORDER
  const hullMesh = new Mesh(base, trim)
  hullMesh.renderOrder = TRACK_RENDER_ORDER
  mesh.add(hullMesh)
  return mesh
}

// Twin fins identify a long gap from below, even when a crest hides the
// stripes. Every sign faces up the approach, just outside the riding line.
function takeoffSigns(course: Course) {
  const vertices: number[] = [], colors: number[] = []
  for (const gap of course.gaps) {
    if (!gap.double) continue
    const f = course.frame(gap.start)
    for (const side of [-1, 1]) {
      const base = point(f, side * f.width)
      const face = (color: number, depth: number, ...pairs: number[][]) => {
        const tint = new Color(color)
        const add = ([x, y]: number[]) => {
          const offset = side * (x + 1.25)
          vertices.push(base.x + Math.cos(f.heading) * offset - depth * Math.sin(f.heading),
            base.y + y, base.z + Math.sin(f.heading) * offset + depth * Math.cos(f.heading))
          colors.push(tint.r, tint.g, tint.b)
        }
        for (let i = 2; i < pairs.length; i++) {
          add(pairs[0]); add(pairs[i - 1]); add(pairs[i])
        }
      }
      face(0x10233c, 0, [-1.28, -.35], [.48, -.35], [1.23, 4.14], [0, 4.96], [-1.23, 4.14])
      face(0xffcc3b, .035, [-1.28, .05], [.6, .05], [.68, .56], [-1.28, .56])
      for (const h of [2.4, 3.8]) {
        for (const dir of [-1, 1]) {
          face(0xffcc3b, .05, [0, h], [dir * .82, h - .55], [dir * .82, h + .14], [0, h + .7])
        }
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const mesh = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }))
  mesh.renderOrder = TRACK_RENDER_ORDER
  return mesh
}

// A broad arch clears the highest jump even on the uphill side.
function gate(f: Frame, label: string, style: Palette, last: boolean, gateColor: number) {
  const group = new Group()
  group.position.set(f.x, f.y, f.z)
  group.rotation.y = -f.heading
  const spread = f.width + .4
  const top = 19 + Math.abs(f.bank) * f.width + (f.bowl ?? 0)
  const arch = new CatmullRomCurve3([
    new Vector3(-spread, -f.width * f.bank - 1, 0),
    new Vector3(-spread, top - 6, 0), new Vector3(-spread + 4, top - 1, 0),
    new Vector3(0, top, 0),
    new Vector3(spread - 4, top - 1, 0), new Vector3(spread, top - 6, 0),
    new Vector3(spread, f.width * f.bank - 1, 0),
  ])
  const dark = new MeshLambertMaterial({ color: gateColor })
  const colour = new MeshBasicMaterial({ color: last ? 0xfafff7 : style.accent })
  const pipe = new Mesh(new TubeGeometry(arch, 48, .65, 8), dark)
  const rim = new Mesh(new TubeGeometry(arch, 48, .26, 6), colour)
  pipe.renderOrder = TRACK_RENDER_ORDER
  rim.renderOrder = TRACK_RENDER_ORDER
  rim.position.z = .55
  group.add(pipe, rim)
  for (const dir of [-1, 1]) {
    const pylon = new Mesh(new BoxGeometry(1.7, 5, 2.7), dark)
    pylon.position.set(spread * dir, dir * f.width * f.bank + 1.7, 0)
    pylon.renderOrder = TRACK_RENDER_ORDER
    const cap = new Mesh(new BoxGeometry(1.8, .4, 2.8), colour)
    cap.position.copy(pylon.position)
    cap.position.y += 1.86
    cap.renderOrder = TRACK_RENDER_ORDER
    group.add(pylon, cap)
  }
  if (!last) return group
  const board = document.createElement('canvas')
  board.width = 512
  board.height = 128
  const ctx = board.getContext('2d')!
  ctx.fillStyle = '#132334'
  ctx.fillRect(0, 0, 512, 128)
  ctx.font = 'italic 900 85px Arial, sans-serif'
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.fillText(label, 256, 96)
  const map = new CanvasTexture(board)
  map.colorSpace = SRGBColorSpace
  const sign = new Mesh(new PlaneGeometry(11, 2.75), new MeshBasicMaterial({ map }))
  sign.position.set(0, top, .9)
  sign.renderOrder = TRACK_RENDER_ORDER
  group.add(sign)
  return group
}

export function makeTrack(course: Course, world: MapWorld, fog: FogExp2) {
  const style = world.palette
  const trackCfg = world.track
  const track = new Group()
  if (trackCfg?.customDeck) {
    const built = trackCfg.customDeck({ course, style, fog })
    if (built instanceof Group) {
      track.add(built)
    } else {
      track.add(built.group)
      if (built.update) track.userData.animations = [{ update: built.update }]
      if (built.dispose) track.userData.disposers = [built.dispose]
    }
  } else {
    const deck = deckMaterial(style, fog, course, trackCfg)
    const trim = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
    let start = -44
    for (const gap of course.gaps) {
      track.add(ramp(course, start, gap.start, deck, trim, style, trackCfg))
      start = gap.end
    }
    track.add(ramp(course, start, course.length + 55, deck, trim, style, trackCfg))
  }
  if (course.gaps.some(gap => gap.double)) track.add(takeoffSigns(course))
  const gateColor = trackCfg?.gateColor ?? 0x233349
  course.checkpoints.forEach(s => track.add(gate(course.frame(s), '', style, false, gateColor)))
  track.add(gate(course.frame(course.length), 'FINISH', style, true, gateColor))
  return track
}
