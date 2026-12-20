import type { Course } from '../game/types'
import type { Ride } from '../game/ride'
import { clock, type Profile } from '../game/profile'
import { medal } from '../game/medals'
import { icon } from './icons'
import { coverFor, dialog, el } from './menu'

const hud = el('hud')
const timer = el('timer')
const progress = el('progress')
const speed = el('speed')
let watchUntil = 0

export function revealPlayer() {
  // Reveal controls on a touch or mouse movement, then leave the view clear.
  watchUntil = performance.now()+3000
  hud.classList.remove('cinema')
}

export function startHud(ride: Ride) {
  hud.hidden = false
  hud.classList.remove('falling')
  el('wipe').hidden = true
  hud.classList.toggle('watching',ride.mode==='view')
  el('skip').hidden = ride.mode!=='view'
  revealPlayer()
  el('run-name').textContent = ride.course.name
  updateHud(ride)
}

export function updateHud(ride: Ride) {
  if (ride.mode === 'view') {
    hud.classList.toggle('cinema',performance.now()>watchUntil)
    return
  }
  timer.textContent = clock(ride.elapsed)
  speed.textContent = String(Math.round(ride.speed*3.6))
  const fraction = ride.s / ride.course.length
  progress.style.setProperty('--fraction',String(fraction))
  const percent = String(Math.floor(fraction*100))
  if (progress.getAttribute('aria-valuenow') !== percent) progress.setAttribute('aria-valuenow',percent)
  // Freeze the attempt time on impact. View never enters this state.
  if (!!ride.falling !== hud.classList.contains('falling')) {
    hud.classList.toggle('falling', !!ride.falling)
    el('wipe').hidden = !ride.falling
    if (ride.falling) el('attempt').textContent = clock(ride.elapsed-ride.falling)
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
