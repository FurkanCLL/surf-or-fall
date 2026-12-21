import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, SRGBColorSpace,
} from 'three'
import { add, type Landscape, type P } from '../../world/env/kit'

type Ink=string|CanvasGradient
const walls=['#ae7768','#ecd1b4','#744552','#cf8967','#ceb3aa','#97685e']
const dye=['#9b2539','#254965','#107372','#954f28','#763460','#e1653b']
const size=384

// Paint the light behind the shoji first. Wood, paper blinds, hand-dyed
// curtains and overhanging tiles sit in front of it. One atlas per visit.
function screens() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size*4
  const c=canvas.getContext('2d')!
  let seed=18742
  const dice=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rect(x:number,y:number,w:number,h:number,ink:Ink){
    c.fillStyle=ink
    c.fillRect(x,y,w,h)
  }
  function disk(x:number,y:number,r:number,ink:Ink){
    c.fillStyle=ink
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function fade(y:number,h:number,a:string,b:string) {
    const grad=c.createLinearGradient(0,y,0,y+h)
    grad.addColorStop(0,a)
    grad.addColorStop(1,b)
    return grad
  }
  const beam='#351e29'
  for(let n=0;n<16;n++) {
    c.save()
    c.translate(n%4*size,Math.floor(n/4)*size)
    c.beginPath()
    c.rect(0,0,size,size)
    c.clip()
    if(n>=12) {
      // Alternating semicylindrical roof tiles and raised seams.
      const tone=['#485279','#59506e','#3d4863','#7c4856'][n-12]
      rect(0,0,size,size,'#19152c')
      for(let x=0;x<size;x+=16) for(let y=0;y<size;y+=24) {
        rect(x,y,16,23,tone)
        rect(x+1,y,4,23,'#0e102377')
        rect(x+6,y,3,23,'#a8b7ef44')
        rect(x,y,16,22,fade(y,21,'#03081f88','#868bc211'))
        rect(x,y+21,16,1.3,'#e1ccff55')
      }
    } else {
      const levels=2+n%3, step=360/levels
      rect(0,0,size,size,walls[n%6])
      for(let i=0;i<1300;i++)rect(dice()*size,dice()*size,1+dice()*14,dice()*5,'#4d24431a')
      for(let level=0;level<levels;level++) {
        const y=level*step, ground=level===levels-1
        const bays=ground?5:n%2?4:3
        const width=354/bays
        const top=y+step*.23,h=step*.64
        rect(0,y,size,step*.42,fade(y,step*.42,'#210f25db','#32143000'))
        rect(0,y+3,size,8,beam)
        for(let i=0;i<bays;i++) {
          const x=15+i*width
          const lit=dice()<(ground ? .92:.68)
          const light=lit?fade(top,h,'#bd4933',dice()<.6?'#ffcd79':'#ffeba0'):fade(top,h,'#14223a','#574353')
          rect(x,y+9,6,step-7,beam)
          rect(x+7,top-5,width-7,h+12,'#201726')
          rect(x+9,top,width-12,h,light)
          for(let j=0;j<3;j++)rect(x+9+dice()*(width-19),top,4,h,'#ffd48432')
          // Partially lowered reed blinds cast stripes across the top panes.
          const drop=dice()*.51*h
          for(let j=0;j<drop;j+=4)rect(x+9,top+j,width-12,3,'#47243492')
          for(let j=1;j<5;j++)rect(x+7,top+h*j/5,width-9,1.9,'#301524ce')
          for(let j=1;j<6;j++)rect(x+8+(width-10)*j/6,top,j===3?4:1.55,h,'#301623e6')
          if(ground && i===2 || !ground && i===1 && n%4===0) {
            // Noren split over the doorway with a small floral crest.
            const mid=x+width/2+3
            rect(x+2,top-5,width+3,h*.48,dye[n%6])
            for(let j=0;j<5;j++)disk(mid+8*Math.cos(j*1.257),top+h*.2+8*Math.sin(j*1.257),4.4,'#ffecbb')
            disk(mid,top+h*.2,3,'#ffc251')
            rect(mid-1,top+h*.25,2,h*.2,beam)
          }
        }
        rect(0,top+h+4,size,6,beam)
        if(!ground && (n+level)%3!==0) {
          rect(10,top+h*.7,364,6,'#501f21')
          rect(10,top+h*.7,364,1.6,'#fb8254')
          for(let j=12;j<376;j+=8)rect(j,top+h*.7,3,h*.32,'#421e25')
        }
        for(const x of [3,370])rect(x,y,11,step+1,beam)
        rect(0,y+step-8,size,11,beam)
      }
      rect(0,360,384,24,'#48405a')
      for(let j=0;j<10;j++)rect(j*39,362,37,20,'#695566')
      rect(0,0,size,size,fade(0,size,'#270f3544','#350d260d'))
    }
    c.restore()
  }
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}

// Four fully dressed elevations keep the shops readable in either bend.
// A pitched, hipped or cross-gabled roof changes the silhouette above them.
export class Machiya {
  private material=new MeshBasicMaterial({map:typeof document==='undefined'?null:screens(),side:DoubleSide,vertexColors:true})
  private xyz:number[]=[]
  private uv:number[]=[]
  private rgb:number[]=[]

  private face(tile:number,a:P,b:P,c:P,d:P,light:number,hip=false) {
    const v=(p:P,x:number,y:number)=>{
      this.xyz.push(...p)
      this.uv.push((tile%4+.007+x*.986)/4,1-(Math.floor(tile/4)+.007+y*.986)/4)
      this.rgb.push(light,light,light)
    }
    v(a,0,1);v(b,1,1);v(c,hip ? .5:1,0)
    if(!hip){v(c,1,0);v(d,0,0);v(a,0,1)}
  }

  build(b:Landscape,p:P,w:number,d:number,h:number,n:number,side:number,near:boolean) {
    const x=w/2, z=d/2, rise=3+(n%4)*1.3
    const at=(u:number,y:number,v:number)=>add(p,side*v,y,u)
    const hip=n%3!==0
    const grey=[0x3e395a,0x552f42,0x272943,0x492635][n%4]
    const gable=(s:number)=>at(s*(hip?x*.47:x+1),h+rise,0)
    const edge=(u:number,v:number)=>at(u*(x+1),h,v*(z+1))
    const intensity=near?1.12:.59
    for(const dir of [-1,1]) {
      this.face(n,at(-x,0,dir*z),at(x,0,dir*z),at(x,h,dir*z),at(-x,h,dir*z),intensity)
      this.face((n+3)%12,at(x*dir,0,-z),at(x*dir,0,z),at(x*dir,h,z),at(x*dir,h,-z),intensity*.78)
      this.face(12+n%4,edge(-1,dir),edge(1,dir),gable(1),gable(-1),dir===1 ? .7:1)
      this.face(12+n%4,edge(dir,1),edge(dir,-1),gable(dir),gable(dir),hip ? .61:.4,true)
    }
    if(!near)return
    b.pole(gable(-1),gable(1),.31,grey)
    for(let i=1;i<2+n%3;i++){
      const y=h*i/(2+n%3)
      const lip=(k:number)=>at(k*x,y+.68*k**4,-z-2.2)
      for(let j=-3;j<3;j++) {
        b.quad(lip(j/3),lip((j+1)/3),at((j+1)*x/3,y+1.4,-z),at(j*x/3,y+1.4,-z),grey)
        b.pole(lip(j/3),lip((j+1)/3),.115,0xc45a38)
      }
    }
    if(n%4===2) {
      b.box(at(0,h-1,0),d*.58,6,w*.4,0x913837)
      b.box(at(0,h+5,0),d*.65,.72,w*.48,grey)
      b.glow.box(at(0,h+1.7,0),d*.59,1.88,w*.41,0xffad48)
    }
  }

  flush(b:Landscape){
    if(!this.xyz.length)return
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    const mesh=new Mesh(geo,this.material)
    mesh.name='Kyoto shopfronts'
    b.group.add(mesh)
    this.xyz=[];this.uv=[];this.rgb=[]
  }
}
