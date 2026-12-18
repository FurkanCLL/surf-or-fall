import './ui/styles.css'
import { Ride, STEP } from './game/ride'
import { clock, Profile, recordPoint } from './game/profile'
import { courses } from './game/courses'
import { medal } from './game/medals'
import { icon } from './ui/icons'
import type { Course } from './game/types'
import { Sound } from './sound'
import { Input } from './ui/input'
import { bindMenu, dialog, el, notify, paintSelection } from './ui/menu'
import { View } from './world/view'

function storage() {
  try { return window.localStorage } catch { return null }
}

const canvas = el('world') as HTMLCanvasElement
const profile = new Profile(storage(),courses,matchMedia('(prefers-reduced-motion: reduce)').matches)
const sound = new Sound()
const input = new Input()
const paused = dialog('paused')
const results = dialog('results')
const speed = el('speed')
const timer = el('timer')
const progress = el('fill')
const hint = el('hint')
const split = el('split')
const touch = matchMedia('(pointer:coarse)')
let view: View
let state: 'menu' | 'riding' | 'paused' | 'finished' = 'menu'
let ride: Ride
let splits: number[] = []
let trail: number[] = []
let accumulator = 0
let lastTime = 0
let splitUntil = 0
let boostUntil = 0
let coached = false
let frame = 0

function nextCourse(dir: number) {
  return courses[(courses.indexOf(profile.course)+dir+courses.length)%courses.length]
}

function load(course: Course) {
  profile.select(course)
  view.load(course,profile.records.get(course.id)?.trail)
}

function home(course = profile.course) {
  cancelAnimationFrame(frame)
  state = 'menu'
  paused.close()
  results.close()
  sound.stop()
  if (course !== profile.course) load(course)
  el('home').hidden = false
  el('hud').hidden = true
  paintSelection(profile)
  view.draw(0)
}

function begin(course = profile.course) {
  cancelAnimationFrame(frame)
  state = 'riding'
  paused.close()
  results.close()
  sound.unlock()
  if (course !== profile.course) load(course)
  ride = new Ride(course)
  input.clear()
  view.jumpIn()
  sound.start(course.theme)
  sound.cue('jump')
  trail = []
  recordPoint(trail,ride)
  splits = []
  accumulator = 0
  splitUntil = boostUntil = 0
  el('home').hidden = true
  el('hud').hidden = false
  el('run-name').textContent = course.name
  el('progress').querySelectorAll('i').forEach(tick => tick.remove())
  for (const s of course.checkpoints) {
    const tick = document.createElement('i')
    tick.style.left = (s / course.length * 100)+'%'
    el('progress').append(tick)
  }
  split.textContent = ''
  updateCheckpoints()
  updateHud()
  view.draw(0,ride)
  lastTime = performance.now()
  frame = requestAnimationFrame(loop)
}

function pause() {
  if (state !== 'riding') return
  state = 'paused'
  cancelAnimationFrame(frame)
  input.clear()
  sound.pause()
  paused.showModal()
}

function resume() {
  if (state !== 'paused') return
  state = 'riding'
  paused.close()
  sound.unlock()
  sound.resume()
  lastTime = performance.now()
  frame = requestAnimationFrame(loop)
}

function finish() {
  state = 'finished'
  input.clear()
  coached = true
  sound.cue('finish')
  sound.stop()
  const course = profile.course
  const previous = profile.records.get(course.id)
  const best = profile.complete(ride,splits,trail)
  if (best) view.setTrail(trail)
  el('hud').hidden = true
  const score = medal(course.id,ride.elapsed)
  el('result-name').textContent = course.name
  el('medal').dataset.rank = score.rank
  el('medal').innerHTML = icon('trophy') + score.rank
  el('target').textContent = score.target ? score.next+' at '+clock(score.target) : 'Top medal'
  el('result-heading').textContent = best && previous ? 'New record' : 'Finish'
  el('total').textContent = clock(ride.elapsed)
  const difference = previous ? previous.time-ride.elapsed : 0
  el('record').textContent = !profile.persistent ? 'Records are available for this session only.' :
    previous && best ? difference.toFixed(3)+'s faster than your best' :
    best ? 'First personal best' : 'Personal best  ' + clock(previous!.time)
  el('peak').textContent = Math.round(ride.peak*3.6)+' km/h'
  el('boosts').textContent = ride.boosts+' / '+course.boosts.length
  results.showModal()
}

function updateCheckpoints() {
  el('run-check').textContent = `Checkpoint ${ride.checkpoint} / ${profile.course.checkpoints.length}`
}

function checkpoint() {
  sound.cue('checkpoint')
  updateCheckpoints()
  const time = ride.elapsed
  const previous = profile.records.get(profile.course.id)?.splits[ride.checkpoint-1]
  splitUntil = time+2
  split.textContent = previous ? (time>previous ? '+' : '')+(time-previous).toFixed(3)+'s' :
    'Checkpoint '+ride.checkpoint
  splits.push(time)
}

function updateHud() {
  timer.textContent = clock(ride.elapsed)
  speed.textContent = String(Math.round(ride.speed*3.6))
  progress.style.transform = `scaleX(${ride.s/profile.course.length})`
  if (splitUntil && ride.elapsed>splitUntil) {
    splitUntil = 0
    split.textContent = ''
  }
  const boost = ride.elapsed < boostUntil
  let message = ''
  if (boost) message = 'Boost'
  else if (!coached && !profile.records.size) {
    if (ride.elapsed<3.6) message = touch.matches ? 'Drag the pad to steer' : 'A / D to steer'
    else if (ride.elapsed<6.8) message = touch.matches ? 'Slide up to dive' : 'W to dive · S to lift'
    else if (ride.elapsed<10) message = 'Hit the triple arrows for speed'
    else coached = true
  }
  if (hint.textContent !== message) {
    hint.textContent = message
    hint.classList.toggle('boost',boost)
  }
}

// Only the riding state schedules another frame. Menus are static, and
// returning from a background tab never fast-forwards the simulation.
function loop(now: number) {
  if (state !== 'riding') return
  const dt = Math.max(0,Math.min((now-lastTime)/1000,.25))
  lastTime = now
  accumulator += dt
  while (accumulator >= STEP && !ride.finished) {
    const grounded = ride.grounded
    const boost = ride.boosts
    ride.step(input.read())
    if (grounded !== ride.grounded) sound.cue(ride.grounded ? 'land' : 'jump')
    if (ride.boosts>boost) {
      sound.cue('boost')
      view.kick()
      boostUntil = ride.elapsed+.87
    }
    if (ride.checkpoint > splits.length) checkpoint()
    recordPoint(trail,ride)
    accumulator -= STEP
  }
  sound.tick(ride)
  updateHud()
  view.draw(ride.elapsed,ride,dt)
  if (ride.finished) finish()
  else frame = requestAnimationFrame(loop)
}

function controls() {
  bindMenu(profile,sound,home,() => {
    view.refreshQuality()
    redraw()
  })
  el('surf').onclick = () => begin()
  el('prev').onclick = () => home(nextCourse(-1))
  el('next').onclick = () => home(nextCourse(1))
  el('pause').onclick = pause
  el('resume').onclick = resume
  el('restart').onclick = el('again').onclick = () => begin()
  el('quit').onclick = el('leave').onclick = () => { home(); el('surf').focus() }
  el('advance').onclick = () => begin(nextCourse(1))
  paused.onclose = () => { if (state==='paused' && !paused.open) resume() }
  results.onclose = () => { if (state==='finished' && !results.open) home() }

  window.addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return
    const key = event.code
    if (state==='menu') {
      if (event.repeat) return
      if (key==='ArrowLeft' || key==='ArrowRight') home(nextCourse(key==='ArrowRight'?1:-1))
      if (key==='Space' && !(event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) {
        event.preventDefault()
        begin()
      }
    } else if (state==='riding') {
      if (key==='Escape' || key==='KeyP') {
        event.preventDefault()
        if (!event.repeat) pause()
      } else if (key==='KeyR' && !event.repeat) begin()
      else if (key==='Space' || key.startsWith('Arrow') || ['KeyW','KeyS','KeyA','KeyD'].includes(key)) {
        if (key==='Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
        event.preventDefault()
        if (!event.repeat) input.press(key)
      }
    }
  })
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',() => { if (document.hidden) pause() })
  window.addEventListener('resize',() => { view.resize(); redraw() })
}

function redraw() {
  if (state==='menu') view.draw(0)
  else view.draw(ride.elapsed,ride)
}

el('reload').onclick = () => window.location.reload()
canvas.addEventListener('webglcontextlost',event => {
  event.preventDefault()
  pause()
  notify('Graphics interrupted. Waiting for the browser to reconnect.')
})
canvas.addEventListener('webglcontextrestored',() => requestAnimationFrame(redraw))

if (canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})) {
  view = new View(canvas,profile.settings)
  controls()
  load(profile.course)
  home()
} else el('failure').hidden = false
