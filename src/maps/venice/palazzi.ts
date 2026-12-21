import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, SRGBColorSpace,
} from 'three'
import { add, type Landscape, type P } from '../../world/env/kit'

type At = (x:number,y:number,z:number)=>P
const walls = ['#e69975','#ffc992','#f7dda9','#d86c54','#f4ac9a','#ffce71',
  '#f3e5c7','#cf7d5f','#ec9b64','#f8c898','#eb8271','#f5e1b5']
const greens = ['#206458','#346364','#304851','#773e35']
const size = 384

// Paint twelve stucco fronts and four fields of hand-laid pantiles. Mipmaps
// keep the detail legible in the distance without drawing every window as a mesh.
function paint() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size*4
  const c=canvas.getContext('2d')!
  let seed=9421
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rect(x:number,y:number,w:number,h:number,ink:string) {
    c.fillStyle=ink
    c.fillRect(x,y,w,h)
  }
  function arch(x:number,y:number,w:number,h:number,pointed:boolean) {
    const r=w*.5
    c.beginPath()
    c.moveTo(x-r,y+h)
    c.lineTo(x-r,y+r)
    if(pointed) {
      c.bezierCurveTo(x-r,y+r*.48,x-r*.12,y+r*.42,x,y)
      c.bezierCurveTo(x+r*.12,y+r*.42,x+r,y+r*.48,x+r,y+r)
    } else c.arc(x,y+r,r,Math.PI,2*Math.PI)
    c.lineTo(x+r,y+h)
    c.closePath()
  }
  function windowAt(x:number,y:number,w:number,h:number,style:number,door:boolean) {
    const pointed=style%3===0 && !door
    const frame='#ffefc9'
    const left=x-w/2
    const shutter=greens[style%4]
    // Deep jambs and shaded sills give each opening a distinct reveal.
    arch(x+3,y+3,w+9,h+6,pointed)
    c.fillStyle='#55283066'
    c.fill()
    arch(x,y,w+7,h+3,pointed)
    c.fillStyle=frame
    c.fill()
    arch(x,y+3,w,h-3,pointed)
    c.save()
    c.clip()
    const glass=c.createLinearGradient(x,y,x+w/4,y+h)
    const glow=random()<.14
    glass.addColorStop(0,'#1c2432')
    glass.addColorStop(.42,glow?'#e98b46':'#344555')
    glass.addColorStop(1,glow?'#ffdc8a':'#122538')
    c.fillStyle=glass
    c.fill()
    rect(left,y+4,4,h,'#120e2377')
    // A fanlight at the head of each arch and narrow reflected highlights.
    rect(x-1,y,2,h,'#d9b891')
    rect(left,y+w*.5,w,2,'#d9b891')
    rect(left,y+h*.67,w,1.3,'#d9b891')
    rect(left+6,y+6,3,h*.75,'#adfff933')
    c.strokeStyle='#e2c89f'
    c.lineWidth=1.2
    for(const dir of [-1,1]) {
      c.beginPath()
      c.moveTo(x,y+w*.5)
      c.lineTo(x+dir*w*.4,y+2)
      c.stroke()
    }
    c.restore()
    if(!door && !pointed) for(const side of [-1,1]) {
      const px=side===1?x+w*.5+4:left-16
      const top=y+w*.46
      rect(px+2,top+3,12,h-w*.46,'#52353977')
      rect(px,top,12,h-w*.46,shutter)
      for(let j=top+3;j<y+h-2;j+=4) rect(px+2,j,8,1.6,'#051c2f66')
      rect(px,top,1,h-w*.46,'#eee9c066')
    }
    rect(left-7,y+h+4,w+16,4,'#421d364d')
    rect(left-7,y+h,w+14,4,frame)
    if(!door && random()<.2) {
      rect(left,y+h-5,w,7,'#994736')
      for(let i=0;i<18;i++)rect(left+random()*w,y+h-5-random()*7,4,4,i%3?'#3c734e':'#f23d53')
    }
  }
  for(let n=0;n<16;n++) {
    c.save()
    c.translate(n%4*size,Math.floor(n/4)*size)
    c.beginPath()
    c.rect(0,0,size,size)
    c.clip()
    if(n>=12) {
      rect(0,0,size,size,'#833c2c')
      const tile=['#d97143','#c45032','#e58053','#bc5336'][n-12]
      for(let y=-6;y<size;y+=14) for(let x=0;x<size;x+=12) {
        rect(x,y,11,13,tile)
        rect(x+1,y,3,13,'#ffb67588')
        rect(x+8,y,3,13,'#792e3099')
        rect(x,y,11,13,'rgba(63,18,16,'+random()*.23+')')
      }
    } else {
      rect(0,0,size,size,walls[n])
      // Limewash, repairs, stone corner blocks and the damp tide line.
      for(let j=0;j<1750;j++) rect(random()*size,random()*size,random()*22,random()*7,j%2?'#fff9cc11':'#9e563011')
      for(let j=0;j<32;j++) for(const x of [0,size-11-j%2*6]) {
        rect(x,j*12,11+j%2*6,11,'#ffebc4b8')
      }
      for(const y of [8,76,151,226,299,363]) {
        rect(0,y,size,8,'#54273544')
        rect(0,y,size,3,'#ffedcb')
      }
      const count=4+n%3
      for(let row=0;row<4;row++) for(let col=0;col<count;col++) {
        const x=18+(col+.5)*348/count
        const pair=n%3===0 && row===2
        if(pair) for(const sign of [-1,1])windowAt(x+sign*16,157,24,61,n,false)
        else windowAt(x,16+row*74,n%3===0?36:28,51,n,false)
      }
      for(let j=0;j<5;j++)windowAt(52+j*70,305,47,60,n,true)
      rect(0,366,size,18,'#695544')
      const shade=c.createLinearGradient(0,0,0,size)
      shade.addColorStop(0,'#471c29aa')
      shade.addColorStop(.075,'#64243200')
      shade.addColorStop(.67,'#86363900')
      shade.addColorStop(1,'#2e2e4a77')
      c.fillStyle=shade
      c.fillRect(0,0,size,size)
    }
    c.restore()
  }
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  return texture
}

// Only the browser needs pixels. Geometry and clearance tests run in Node.
export class Palazzi {
  private material=new MeshLambertMaterial({
    map:typeof document==='undefined'?null:paint(), vertexColors:true, side:DoubleSide,
  })
  private xyz:number[]=[]
  private uv:number[]=[]
  private rgb:number[]=[]

  // Two triangles per elevation. The roof hips share the eaves and ridge.
  private face(tile:number,a:P,b:P,c:P,d:P,hip=false) {
    const vertex=(p:P,x:number,y:number)=>{
      this.xyz.push(...p)
      this.uv.push((tile%4+.009+.982*x)/4,1-(Math.floor(tile/4)+.009+.982*y)/4)
      const light=tile>=12 ? 1.15 : y ? .88 : 1.15
      this.rgb.push(light,light,light)
    }
    vertex(a,0,1); vertex(b,1,1); vertex(c,hip ? .5 : 1,0)
    if(hip) return
    vertex(c,1,0); vertex(d,0,0); vertex(a,0,1)
  }

  building(at:At,w:number,d:number,h:number,style:number,rise:number) {
    const x=w*.5
    const rim=(i:number,j:number)=>at(i*(x+.48),h,j*(d*.5+.52)-d*.5)
    const peak=(i:number)=>at(i*w*.29,h+rise,-d*.5)
    for(const i of [-1,1]) {
      const z=i===1 ? 0 : -d
      this.face(style,at(-x*i,0,z),at(x*i,0,z),at(x*i,h,z),at(-x*i,h,z))
      this.face((style+5)%12,at(x*i,0,z),at(x*i,0,-d-z),at(x*i,h,-d-z),at(x*i,h,z))
      this.face(12+style%4,rim(-i,i),rim(i,i),peak(i),peak(-i))
      this.face(12+style%4,rim(i,i),rim(i,-i),peak(i),peak(i),true)
    }
  }

  flush(b:Landscape) {
    if(!this.xyz.length)return
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geo.computeVertexNormals()
    const mesh=new Mesh(geo,this.material)
    mesh.name='Venetian facades'
    b.group.add(mesh)
    this.xyz=[]; this.rgb=[]; this.uv=[]
  }
}
