import type { Course } from '../game/types'
import type { Ride } from '../game/ride'
import { clock, type Profile } from '../game/profile'
import { medal } from '../game/medals'
import { icon } from './icons'
import { coverFor, dialog, el } from './menu'

const hud = el('hud')
const cue = el('gap-cue')
const text = el('cue-text')
const touch = matchMedia('(pointer:coarse)')
const hint = el('hint')
let until = 0
let notice = ''
let seen = false
let watchUntil = 0

export function revealPlayer() {
  // Reveal controls on a touch or mouse movement, then leave the view clear.
  watchUntil = performance.now()+3000
  hud.classList.remove('cinema')
}

export function startHud(ride: Ride) {
  hud.hidden = false
  hud.classList.toggle('watching',ride.mode==='view')
  el('skip').hidden = ride.mode!=='view'
  revealPlayer()
  cue.hidden = true
  notice = ''
  until = 0
  el('run-name').textContent = ride.course.name
  el('progress').querySelectorAll('i').forEach(tick => tick.remove())
  for (const s of ride.course.checkpoints) {
    const tick = document.createElement('i')
    tick.style.left = (s / ride.course.length * 100)+'%'
    el('progress').append(tick)
  }
  updateHud(ride)
}

export function feedback(ride: Ride, message: string, duration = .78) {
  notice = message
  until = ride.elapsed+duration
}

function guideJump(ride: Ride) {
  const approach = ride.toLip
  // Always warn before the takeoff window. After an early jump the second
  // prompt only appears if the current arc is likely to miss the next ramp.
  const rescue = ride.needsRescue
  cue.hidden = !!ride.falling || (!rescue && (!ride.canLaunch || approach > 1.15))
  if (cue.hidden) return
  const now = ride.jumpWindow || rescue
  const key = touch.matches ? '' : 'Space  ·  '
  text.textContent = !now ? 'Gap ahead' : key + (rescue ? 'Double jump' : 'Jump')
  cue.classList.toggle('now',now)
  cue.style.setProperty('--remaining',String(Math.max(.02,Math.min(1,approach/1.15))))
}

export function updateHud(ride: Ride) {
  if (ride.mode==='view') {
    hud.classList.toggle('cinema',performance.now()>watchUntil)
    return
  }
  el('timer').textContent = clock(ride.elapsed)
  el('speed').textContent = String(Math.round(ride.speed*3.6))
  el('fill').style.transform = 'scaleX('+ride.s/ride.course.length+')'
  const gate = 'Checkpoint '+ride.checkpoint+' / '+ride.course.checkpoints.length
  if (el('run-check').textContent!==gate) el('run-check').textContent = gate
  guideJump(ride)
  let message = ''
  if (ride.falling) message = 'Missed gap'
  else if (ride.elapsed < until) message = notice
  else if (!seen && ride.elapsed<2.1) message = touch.matches ? 'Drag the pad to steer' : 'A / D to steer'
  else if (!seen && ride.elapsed<3.6) message = 'Jump at the striped edge'
  else seen = true
  if (hint.textContent !== message) {
    hint.textContent = message
    hint.classList.toggle('boost',message==='Boost')
  }
}

export function showResult(ride: Ride, next: Course, profile: Profile, previous?: number) {
  const {course, elapsed} = ride
  const score = medal(course.id,elapsed)
  const best = profile.records.get(course.id)!
  const improved = previous !== undefined && elapsed < previous
  const art = el('result-art') as HTMLImageElement
  art.src = coverFor(course)
  el('result-name').textContent = course.name
  el('award').dataset.rank = score.rank
  el('medal').innerHTML = icon('trophy')+'<b>'+score.rank+'</b>'
  el('target').textContent = score.target ? score.next+' at '+clock(score.target) : ''
  el('total').textContent = clock(elapsed)
  el('record').textContent = !profile.persistent ? 'Saved for this session only' :
    improved ? 'New best · '+(previous-elapsed).toFixed(3)+'s faster' :
    previous === undefined ? 'First personal best' : 'Personal best  '+clock(best.time)
  el('peak').textContent = Math.round(ride.peak*3.6)+' km/h'
  el('boosts').textContent = ride.boosts+' / '+course.boosts.length
  el('falls').textContent = String(ride.falls)
  el('next-name').innerHTML = next.name+icon('next')
  dialog('results').showModal()
}
