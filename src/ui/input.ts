import type { Controls } from '../game/types'
import { el } from './menu'

const clamp = (n: number) => Math.min(1,Math.max(-1,n))

export class Input {
  private keys = new Set<string>()
  private jump = false
  private turn = 0
  private pointer: number | null = null

  constructor() {
    const hud = el('hud')
    let x = 0, y = 0, start = 0, dragging = false
    // One pointer owns the whole play surface. Horizontal drag steers invisibly,
    // holding near center keeps a straight line, and a short tap jumps.
    hud.onpointerdown = event => {
      if (hud.classList.contains('watching') || event.button !== 0 || this.pointer !== null) return
      if ((event.target as Element).closest('button')) return
      x = event.clientX
      y = event.clientY
      start = event.timeStamp
      dragging = false
      this.pointer = event.pointerId
      hud.setPointerCapture(event.pointerId)
    }

    hud.onpointermove = event => {
      if (this.pointer !== event.pointerId) return
      const dx = event.clientX-x, dy = event.clientY-y
      const touch = event.pointerType !== 'mouse'
      if (!dragging && Math.hypot(dx,dy) < (touch ? 9 : 5)) return
      dragging = true
      const range = touch ? 40 : 100
      this.turn = clamp(dx/range)
    }

    hud.onpointerup = event => {
      if (event.pointerId !== this.pointer) return
      // Only a short stationary press jumps. Dragging back to the origin
      // or cancelling a gesture should never consume a jump.
      if (!dragging && event.timeStamp-start < 320 && Math.hypot(event.clientX-x,event.clientY-y)<10) {
        this.jump = true
      }
      this.resetPointer()
    }
    hud.onpointercancel = hud.onlostpointercapture = event => {
      if (this.pointer === event.pointerId) this.resetPointer()
    }
    window.addEventListener('keyup',event => this.keys.delete(event.code))
  }

  private resetPointer() {
    this.pointer = null
    this.turn = 0
  }

  clear() {
    this.keys.clear()
    this.jump = false
    this.resetPointer()
  }

  press(code: string) {
    this.keys.add(code)
    if (code === 'Space') this.jump = true
  }

  read(): Controls {
    const pressed = (key: string,arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow))
    const turn = pressed('KeyD','ArrowRight') - pressed('KeyA','ArrowLeft')
    const jump = this.jump
    this.jump = false
    return {turn:turn || this.turn, jump}
  }
}
