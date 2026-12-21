import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { Mesh, type Group } from 'three'
import { courses } from '../src/game/courses'
import type { Course, Frame } from '../src/game/types'
import { getMapWorld } from '../src/maps/worlds'
import { makeScenery } from '../src/world/scenery'

type Point = [forward: number, across: number, above: number]
type Slice = {
  s: number
  frame: Frame
  sin: number
  cos: number
  extentX: number
  minY: number
  maxY: number
}

const bucket = (z: number) => Math.floor(z / 8)

// Sample overlapping boxes along the whole ride, keeping headroom over jumps
// and 1 m of space beside either rail. Bucket by Z to skip distant triangles.
function corridor(course: Course) {
  const bins = new Map<number, Slice[]>()
  for (let s = 0; s <= course.length + 2; s += 3) {
    const frame = course.frame(Math.min(s, course.length))
    const { heading, width, bank, y, z } = frame
    const sin = Math.sin(heading), cos = Math.cos(heading)
    const extentX = Math.abs(cos) * (width + 1) + Math.abs(sin) * 2.4
    const extentZ = Math.abs(sin) * (width + 1) + Math.abs(cos) * 2.4
    const rise = Math.abs(bank) * (width + 1) + (frame.bowl ?? 0)*1.32
    const slice = { s, frame, sin, cos, extentX, minY: y - 2 - rise, maxY: y + 14 + rise }
    for (let i = bucket(z - extentZ); i <= bucket(z + extentZ); i++) {
      if (!bins.has(i)) bins.set(i, [])
      bins.get(i)!.push(slice)
    }
  }
  return bins
}

// Clip against a single plane. Testing vertices alone misses long cables,
// bridge decks and other triangles crossing the track between their endpoints.
function clip(points: Point[], axis: number, limit: number, sign: number) {
  const result: Point[] = []
  let previous = points.at(-1)!
  let distance = previous[axis] * sign - limit
  for (const p of points) {
    const next = p[axis] * sign - limit
    if ((next < 0) !== (distance < 0)) {
      const t = next / (next - distance)
      result.push(p.map((value, i) => value + t * (previous[i] - value)) as Point)
    }
    if (next <= 0) result.push(p)
    previous = p
    distance = next
  }
  return result
}

function checkSection(positions: ArrayLike<number>, bins: Map<number, Slice[]>, name: string) {
  for (let i = 0; i < positions.length; i += 9) {
    const minX = Math.min(positions[i], positions[i + 3], positions[i + 6])
    const maxX = Math.max(positions[i], positions[i + 3], positions[i + 6])
    const minY = Math.min(positions[i + 1], positions[i + 4], positions[i + 7])
    const maxY = Math.max(positions[i + 1], positions[i + 4], positions[i + 7])
    const minZ = Math.min(positions[i + 2], positions[i + 5], positions[i + 8])
    const maxZ = Math.max(positions[i + 2], positions[i + 5], positions[i + 8])
    if (!Number.isFinite(minX + maxX + minY + maxY + minZ + maxZ)) assert.fail(name + ' has invalid vertices')

    for (let n = bucket(minZ); n <= bucket(maxZ); n++) {
      const slices = bins.get(n)
      if (!slices) continue
      for (const { frame: f, cos, sin, extentX, minY: low, maxY: high, s } of slices) {
        if (minX > f.x + extentX || maxX < f.x - extentX || minY > high || maxY < low) continue
        let polygon: Point[] = [i, i + 3, i + 6].map(j => {
          const x = positions[j] - f.x, z = positions[j + 2] - f.z
          const xLocal = x * cos + z * sin
          return [x * sin - z * cos, xLocal, positions[j + 1] - f.y - xLocal * f.bank]
        })
        for (const [axis, limit, sign] of [
          [0, 2.4, 1], [0, 2.4, -1], [1, f.width + 1, 1], [1, f.width + 1, -1], [2, 14+(f.bowl ?? 0)*1.32, 1], [2, 2, -1],
        ]) {
          polygon = clip(polygon, axis, limit, sign)
          if (!polygon.length) break
        }
        if (polygon.length) assert.fail(name + ' has scenery inside the ride corridor at ' + s + ' m')
      }
    }
  }
}

function inspect(group: Group, course?: Course) {
  const hash = createHash('sha256')
  const bins = course && corridor(course)
  let triangles = 0
  for (const mesh of group.children) {
    assert.ok(mesh instanceof Mesh)
    const { position, color } = mesh.geometry.attributes
    assert.equal(position.count, color.count)
    triangles += position.count / 3
    hash.update(position.array)
    hash.update(color.array)
    if (course && bins) {
      checkSection(position.array, bins, course.name)
      // Check clearance at different phases of the stroke.
      if (mesh.userData.swim) for (let t=0;t<4;t+=.25) {
        mesh.userData.swim(t)
        checkSection(position.array,bins,course.name)
      }
      // Offshore rotors turn around the hub using an object transform.
      // Check the swept area in world space, including intermediate angles.
      if (mesh.userData.spin) for (let t=0;t<14;t+=.25) {
        mesh.userData.spin(t)
        mesh.updateMatrix()
        const swept=mesh.geometry.clone().applyMatrix4(mesh.matrix)
        checkSection(swept.attributes.position.array,bins,course.name)
        swept.dispose()
      }
    }
  }
  // Keep the original cap on smaller scenes. Longer maps have additional
  // frustum-culled sections and the skylines have detailed facades.
  const long = course && (course.length >= 3500 || course.theme==='venice' || course.theme==='meadow' || course.theme==='paper')
  const city = course?.theme === 'city'
  const maxTriangles = course?.budget?.triangles ?? (!course || long ? 320_000 : city ? 245_000 : 170_000)
  const maxBatches = course?.budget?.batches ?? (!course || long ? 55 : city ? 44 : 32)
  assert.ok(triangles > 0 && triangles <= maxTriangles,
    (course?.name ?? group.name)+' has '+triangles+' scenery triangles')
  assert.ok(group.children.length <= maxBatches,
    (course?.name ?? group.name)+' has '+group.children.length+' scenery batches')
  return hash.digest('hex')
}

test('landmarks clear every ride corridor and stay within the scenery budget', () => {
  for (const course of courses) {
    const world = getMapWorld(course.id)
    if (course.glow !== undefined) {
      assert.equal(course.glow, world.palette.light, course.name + ' glow matches palette light')
    }
    inspect(makeScenery(course), course)
  }
})

test('the runout has a skyline in the forward sightline of every finish', () => {
  for (const course of courses) {
    const end=course.frame(course.length)
    const silhouette=new Set<number>()
    for (const mesh of makeScenery(course).children) {
      assert.ok(mesh instanceof Mesh)
      const positions=mesh.geometry.attributes.position
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i)-end.x, d=end.z-positions.getZ(i)
        const altitude=positions.getY(i)-end.y
        // Ignore trackside walls, the sky and anything hidden below deck.
        if(d>60 && d<280 && altitude>6 && Math.abs(x)<.46*d)
          silhouette.add(Math.floor(Math.atan2(x,d)*12))
      }
    }
    assert.ok(silhouette.size>=4,course.name+' has little scenery ahead of the finish')
  }
})

test('the water stays continuous from the lip to the lake as its texture accelerates',()=>{
  const scene=makeScenery(courses.find(c=>c.id==='snowline')!)
  const sheets=scene.children.filter(m=>m.userData.flow)
  assert.equal(sheets.length,3)
  for(const sheet of sheets){
    assert.ok(sheet instanceof Mesh)
    const {position,uv}=sheet.geometry.attributes
    // Both sides of every strip must share their boundary vertices.
    const vertices=new Map<string,number[]>()
    for(let i=0;i<position.count;i++){
      const key=uv.getX(i)+','+uv.getY(i)
      const point=[position.getX(i),position.getY(i),position.getZ(i)]
      if(vertices.has(key))assert.deepEqual(vertices.get(key),point)
      vertices.set(key,point)
    }
    const height=(t:number)=>vertices.get('0.5,'+t)![1]
    assert.ok(height(1)<0 && height(0)>0)
    assert.ok(height(.5)-height(1)>height(0)-height(.5))
    sheet.userData.flow(0)
    const phase=sheet.material.uniforms.clock
    assert.equal(phase.value,0)
    sheet.userData.flow(1)
    assert.ok(phase.value>0 && phase.value<1)
  }
})

test('revisiting a map reproduces its landscape exactly', () => {
  const reference = courses.map(c => inspect(makeScenery(c)))
  assert.equal(new Set(reference).size, courses.length)
  for (let i = courses.length - 1; i >= 0; i--) {
    assert.equal(inspect(makeScenery(courses[i])), reference[i], courses[i].name)
  }
})
