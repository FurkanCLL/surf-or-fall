import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
  UniformsLib, UniformsUtils, type Group,
} from 'three'
import type { P } from '../kit'

// Keep the thousands of apartment windows off the CPU. Each trapezoid covers
// one wall, with a different layout on each block and shared floor heights.
function curtainWall() {
  return new ShaderMaterial({
    side: DoubleSide,
    fog: true,
    uniforms: UniformsUtils.clone(UniformsLib.fog),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 color;
      attribute vec4 pane;
      attribute vec3 tint;
      flat varying vec4 vPane;
      varying vec3 vTint, vGlass;
      varying vec3 vPosition;
      varying vec2 vUV;
      void main() {
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        vPosition=position;
        vGlass=color;
        vTint=tint;
        vPane=pane;
        vUV=uv;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      flat varying vec4 vPane;
      varying vec3 vTint, vGlass;
      varying vec3 vPosition;
      varying vec2 vUV;

      float randomCell(vec2 p) {
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }

      void main() {
        vec2 st=vUV*vPane.xy;
        vec2 cell=floor(st)+vPane.z;
        vec2 f=abs(fract(st)-.5);
        // Fade the tiny mullions into the far towers to stop them shimmering.
        vec2 aa=clamp(fwidth(st)*.62,vec2(.008),vec2(.48));
        float blur=smoothstep(.15,.55,max(aa.x,aa.y));
        float bank=randomCell(floor(cell*vec2(.34,1.)));
        float room=randomCell(cell);
        float floorLight=randomCell(vec2(vPane.z,cell.y));
        float lit=smoothstep(.52,.61,.58*bank+.26*room+.16*floorLight);

        vec2 border=mix(vec2(.36,.26),vec2(.46,.395),fract(vPane.w*.87));
        vec2 trim=1.-smoothstep(border-aa,border+aa,f);
        float windowMask=trim.x*trim.y;
        // A narrow recess around each office catches a strip of sky at the sill.
        float recess=1.-smoothstep(.006,.026+aa.y,abs(f.y-border.y));
        float rail=step(.5,fract(st.y))*recess*trim.x;
        float fin=1.-smoothstep(.0,.018+aa.x,abs(f.x-.46));
        float foot=smoothstep(.35-aa.y,.41+aa.y,f.y);
        float ref=.5+.5*sin(vPosition.x*.154+vPosition.z*.115+vPosition.y*.073);
        vec3 wall=vGlass*(.58+ref*.38+.41*vUV.y);
        vec3 paneTint=wall*(.35+.55*room)+vTint*(.018+.016*ref);
        // Lower blinds and the occasional warm interior among the cold offices.
        float blind=smoothstep(room*.61+.48,room*.61+.57,fract(st.y));
        vec3 lamp=mix(vTint,vec3(1.,.52,.25),.65*step(.91,room));
        float power=mix(.11,.84,floorLight)*(.66+.34*bank)*(1.-blind*.63);
        vec3 glass=paneTint+lamp*lit*power;
        // Adjacent panes reflect the same skyline at slightly different angles.
        float skyline=fract((vPosition.x+vPosition.z)*.037+.014*room);
        float roof=.23+.51*randomCell(vec2(floor(skyline*9.),vPane.z));
        float reflected=smoothstep(roof-.018,roof+.018,vUV.y);
        glass+=mix(vec3(.009,.011,.042),vTint*.15,reflected)*(1.-lit)*(.32+.68*ref);
        float transom=1.-smoothstep(.012,.025+aa.y,abs(fract(st.y)-.68));
        glass*=1.-transom*.37*(1.-blur);
        vec3 built=mix(wall,glass,windowMask)+lit*lamp*.024;
        built*=1.-foot*.41;
        built+=rail*vTint*.11*(1.-blur);
        built+=fin*(wall*.5+vec3(.006));
        built=mix(built,wall*.86+vTint*.079,blur);
        gl_FragColor=vec4(built,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

export class Windows {
  private positions: number[] = []
  private colors: number[] = []
  private tints: number[] = []
  private panes: number[] = []
  private uv: number[] = []
  private material = curtainWall()

  // Winding follows each tower's perimeter. Assign the same room count to
  // both edges so windows still line up along an angled or tapered facade.
  panel(a: P, b: P, c: P, d: P, wall: number, light: number, pitch: number, seed: number) {
    const tint = new Color(wall)
    const lamp = new Color(light)
    const cols = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / pitch))
    const rows = Math.max(1, Math.round((c[1] - b[1]) / 3.24))
    const corners = [a, b, c, d]
    const facing = Math.abs(a[0] - b[0]) > Math.abs(a[2] - b[2]) ? 1 : .72
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.positions.push(...corners[i])
      this.colors.push(tint.r * facing, tint.g * facing, tint.b * facing)
      this.tints.push(lamp.r * facing, lamp.g * facing, lamp.b * facing)
      this.panes.push(cols, rows, seed, pitch)
      this.uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0)
    }
  }

  flush(group: Group) {
    if (!this.positions.length) return
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('tint', new Float32BufferAttribute(this.tints, 3))
    geo.setAttribute('pane', new Float32BufferAttribute(this.panes, 4))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    group.add(new Mesh(geo, this.material))
    this.positions.length = this.colors.length = this.tints.length = this.panes.length = this.uv.length = 0
  }
}
