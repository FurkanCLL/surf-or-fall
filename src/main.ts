import './ui/styles.css'
import { Ride, STEP } from './game/ride'
import { clock, Profile, recordPoint } from './game/profile'
import { courses } from './game/courses'
import { pilot } from './game/pilot'
import { feedback, revealPlayer, showResult, startHud, updateHud } from './ui/race'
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
const split = el('split')
const watching = el('view') as HTMLInputElement
let view: View
let state: 'menu' | 'riding' | 'paused' | 'finished' = 'menu'
let ride: Ride
let splits: number[] = []
let trail: number[] = []
let accumulator = 0
let lastTime = 0
let splitUntil = 0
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
  if (state!=='menu') sound.stop()
  state = 'menu'
  paused.close()
  results.close()
  if (course !== profile.course) load(course)
  el('home').hidden = false
  el('hud').hidden = true
  paintSelection(profile)
  if (!document.hidden) sound.menu(course.theme)
  view.draw(0)
}

function begin(course = profile.course) {
  cancelAnimationFrame(frame)
  state = 'riding'
  paused.close()
  results.close()
  sound.unlock()
  if (course !== profile.course) load(course)
  ride = new Ride(course, watching.checked ? 'view' : 'play')
  input.clear()
  view.jumpIn()
  sound.start(course.theme)
  sound.cue('jump')
  trail = []
  if (ride.mode==='play') recordPoint(trail,ride)
  splits = []
  accumulator = 0
  splitUntil = 0
  el('home').hidden = true
  split.textContent = ''
  startHud(ride)
  el('hud').focus()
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
  revealPlayer()
  paused.showModal()
}

function resume() {
  if (state !== 'paused') return
  state = 'riding'
  paused.close()
  // The dialog may restore focus to Pause. Space should jump on return.
  el('hud').focus()
  sound.unlock()
  sound.resume()
  revealPlayer()
  lastTime = performance.now()
  frame = requestAnimationFrame(loop)
}

function finish() {
  // Spectators never enter the results or persistence path. The playlist
  // wraps to the first course with the same automatic controls.
  if (ride.mode==='view') {
    begin(nextCourse(1))
    return
  }
  state = 'finished'
  input.clear()
  sound.cue('finish')
  sound.stop()
  const previous = profile.records.get(ride.course.id)
  if (profile.complete(ride,splits,trail)) view.setTrail(trail)
  el('hud').hidden = true
  showResult(ride,nextCourse(1),profile,previous?.time)
}

function checkpoint() {
  sound.cue('checkpoint')
  const time = ride.elapsed
  const previous = profile.records.get(profile.course.id)?.splits[ride.checkpoint-1]
  splitUntil = time+2
  split.textContent = previous ? (time>previous ? '+' : '')+(time-previous).toFixed(3)+'s' :
    'Checkpoint '+ride.checkpoint
  splits.push(time)
}

function tick() {
  const { grounded, boosts, jumps, doubleJumps, perfects, falling } = ride
  const auto = ride.mode==='view'
  ride.step(auto ? pilot(ride) : input.read())
  if (!falling && ride.falling) sound.cue('fall')
  if (falling && !ride.falling) {
    // Drop the abandoned part of the ghost line and any replayed splits.
    trail.length = Math.ceil(ride.s/4)*2
    splits.length = ride.checkpoint
    split.textContent = ''
    view.jumpIn()
    feedback(ride,'Try again',.65)
  } else if (jumps !== ride.jumps) {
    if (doubleJumps !== ride.doubleJumps) {
      feedback(ride,'Double jump')
      sound.cue('double')
    } else if (perfects !== ride.perfects) {
      feedback(ride,'Perfect jump')
      sound.cue('perfect')
    } else sound.cue('jump')
  } else if (!grounded && ride.grounded) sound.cue('land')
  if (ride.boosts>boosts) {
    sound.cue('boost')
    view.kick()
    feedback(ride,'Boost')
  }
  if (!auto) {
    if (ride.checkpoint > splits.length) checkpoint()
    if (!ride.falling) recordPoint(trail,ride)
  }
}

function loop(now: number) {
  if (state !== 'riding') return
  const dt = Math.max(0,Math.min((now-lastTime)/1000,.25))
  lastTime = now
  accumulator += dt
  while (accumulator >= STEP && !ride.finished) {
    tick()
    accumulator -= STEP
  }
  sound.tick(ride)
  if (splitUntil && ride.elapsed>splitUntil) {
    splitUntil = 0
    split.textContent = ''
  }
  updateHud(ride)
  view.draw(ride.elapsed,ride,dt)
  if (ride.finished) finish()
  else frame = requestAnimationFrame(loop)
}

function controls() {
  bindMenu(profile,sound,home,() => {
    view.refreshQuality()
    redraw()
  })
  // A mode change only sets up the next launch. Native radio buttons keep
  // the arrow-key behaviour predictable for keyboard users.
  const mode = el('mode')
  const syncMode = () => {
    el('launch').textContent = watching.checked ? 'Watch' : 'Surf'
    el('home').classList.toggle('view-selected',watching.checked)
  }
  mode.onchange = syncMode
  syncMode()
  el('hud').addEventListener('pointermove',revealPlayer)
  el('hud').addEventListener('pointerdown',revealPlayer)
  el('skip').onclick = () => begin(nextCourse(1))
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
      if (mode.contains(event.target as Node) && key.startsWith('Arrow')) return
      if (key==='Enter' && mode.contains(event.target as Node)) begin()
      if (key==='ArrowLeft' || key==='ArrowRight') home(nextCourse(key==='ArrowRight'?1:-1))
      if (key==='Space' && !(event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) {
        event.preventDefault()
        begin()
      }
    } else if (state==='riding') {
      if (key==='Escape' || key==='KeyP') {
        event.preventDefault()
        if (!event.repeat) pause()
      } else if (ride.mode==='view' && key==='ArrowRight' && !event.repeat) begin(nextCourse(1))
      else if (key==='KeyR' && !event.repeat) begin()
      else if (ride.mode==='play' && (key==='Space' || key.startsWith('Arrow') || ['KeyW','KeyS','KeyA','KeyD'].includes(key))) {
        if (key==='Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
        event.preventDefault()
        if (!event.repeat) input.press(key)
      }
    }
  })
  // A visible View window can keep playing beside another app. Suspend
  // background tabs without asking a spectator to resume on every return.
  window.addEventListener('blur',() => { if (ride?.mode==='play') pause() })
  document.addEventListener('visibilitychange',() => {
    if (state==='riding' && ride.mode==='view') {
      if (document.hidden) {
        cancelAnimationFrame(frame)
        sound.pause()
      } else {
        sound.resume()
        lastTime = performance.now()
        frame = requestAnimationFrame(loop)
      }
    } else if (document.hidden) pause()
    if (state==='menu') {
      if (document.hidden) sound.stop()
      else sound.menu(profile.course.theme)
    }
  })
  // Browsers may keep the audio context suspended until the first gesture.
  for (const kind of ['pointerdown','keydown'] as const) {
    document.addEventListener(kind,() => sound.unlock(),{capture:true})
  }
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
