import type { GameEvent, Position, SceneProps, World } from '../types'
import type { Camera } from './renderer'
import { brazier, floorHint, project, tables, unproject } from './projection'
import { wash } from './ground'

type Ink = CanvasRenderingContext2D
export interface Anchor extends Position {
  id: string
  name: string
  width: number
  height: number
  depth: number
  status: string
}
export type Label = { id: string, x: number, y: number, w: number, h: number }
const vapor = tables.map(([x,y]) => project({x, y}))
const tau = Math.PI * 2

function outside(x: number, y: number) {
  const p = unproject(x, y)
  return p.y > 28.6 || (p.x > 28.6 && p.y < 25)
}

// Fixed world-space seeds keep ripples on their stones while the camera travels.
const drops = Array.from({ length: 3100 }, (_, i) => {
  const random = (n: number) => Math.abs(Math.sin(i * n + 13.14) * 43758.5453) % 1
  return { x: random(2.79) * 2048, y: 552 + random(3.48) * 824,
    speed: 180 + random(4.91) * 155, phase: random(.828), length: 6 + random(1.4) * 13 }
})
const circles = drops.filter((d, i) => i % 3 === 0 && outside(d.x,d.y))

function rain(c: Ink, x0: number, y0: number, w: number, h: number, time: number) {
  c.lineWidth = .69
  c.strokeStyle = 'rgba(193,218,237,.32)'
  c.beginPath()
  for (const d of drops) {
    const x = (d.x + 2048 - time * 22 % 2048) % 2048
    if (x < x0 || x > x0+w) continue
    const y = 552 + (d.y + time * d.speed) % 824
    if (y < y0 - 20 || y > y0+h) continue
    const length = d.length
    if (!outside(x, y) || !outside(x - 1, y + length)) continue
    c.moveTo(x, y)
    c.lineTo(x - 1, y + length)
  }
  c.stroke()
  c.strokeStyle = '#a8c5de46'
  c.beginPath()
  for (const d of circles) {
    const {x, y} = d
    if (x < x0 || x > x0+w || y < y0 || y > y0+h) continue
    const phase = (time * (.59 + d.phase * .52) + d.phase) % 1
    if (phase > .65) continue
    const r = 1 + phase * d.length
    c.moveTo(x + r, y)
    c.ellipse(x, y, r, r * .36, 0, 0, tau * (1 - phase * .35))
    if (r > 5) {
      c.moveTo(x+r-3,y)
      c.ellipse(x, y, r-3, (r-3)*.36, 0, 0, tau)
    }
  }
  c.stroke()
}

function smoke(c: Ink, x: number, y: number, time: number) {
  for (let i = 0; i < 3; i++) {
    const p = (time * .46 + i / 3) % 1
    const dx = 5 * Math.cos(p * tau + x)
    c.lineWidth = .65 + 3 * p
    c.strokeStyle = 'rgba(248,231,206,' + .25 * (1 - p) + ')'
    c.beginPath()
    c.moveTo(x + dx, y - 29 * p)
    c.quadraticCurveTo(x + dx + 6, y - 6 - 29 * p, x + dx - 1, y - 11 - 29 * p)
    c.stroke()
  }
}

function embers(c: Ink, world: World, time: number) {
  const {x, y} = brazier
  if (world.objects.brazier === 'LIT') smoke(c, x, y - 35, time)
  else if (world.objects.brazier === 'OVERTURNED_FIRE') {
    for (let i = 0; i < 22; i++) {
      const fx = x + Math.sin(i * 12.5) * 36
      const h = 10 + Math.sin(i * 3 + time * 6) * 10 + 47 * Math.abs(Math.sin(i * 1.73))
      const fy = y + Math.cos(i * 3.2) * 10
      const flame = c.createLinearGradient(fx, fy, fx, fy - h)
      flame.addColorStop(0, '#ffeb84')
      flame.addColorStop(.4, '#fb7928ed')
      flame.addColorStop(1, '#b72a1900')
      c.fillStyle = flame
      c.beginPath()
      c.moveTo(fx - 9, fy)
      c.quadraticCurveTo(fx - 14, fy - 12, fx + Math.sin(time * 8 + i) * 13, fy - h)
      c.quadraticCurveTo(fx + 19, fy, fx - 9, fy)
      c.fill()
    }
    wash(c, x, y, 72, 20, '#ff9f3488')
    smoke(c, x, y - 60, time)
  } else {
    c.fillStyle = '#241d1a89'
    c.beginPath()
    c.ellipse(x + 15, y - 4, 29, 12, 0, 0, tau)
    c.fill()
  }
}

function thread(c: Ink, from: Position, to: Position, opacity: number, kind: string) {
  const question = kind === 'QUESTION', important = kind !== 'GOSSIP'
  c.save()
  c.globalAlpha = opacity
  c.lineWidth = important ? 1.8 : 1.1
  c.strokeStyle = important ? '#ffdd93' : '#dcc592'
  c.beginPath()
  c.moveTo(from.x, from.y - 37)
  if (question) {
    c.lineTo(to.x, to.y - 37)
  } else {
    c.setLineDash([6, 4])
    c.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 73, to.x, to.y - 37)
  }
  c.stroke()
  if (question) {
    c.fillStyle = '#ffdf98'
    c.font = 'bold 23px serif'
    c.fillText('?', (from.x + to.x)/2, (from.y + to.y)/2 - 43)
  }
  c.restore()
}

function tag(c: Ink, x: number, y: number, lines: string[], font: number, gold: boolean, maxWidth: number) {
  c.save()
  c.font = '600 ' + font + 'px "STKaiti","KaiTi","Noto Serif SC",serif'
  const w = Math.ceil(Math.max(...lines.map(line => c.measureText(line).width))) + 24
  const h = (font + 5) * lines.length + 6
  const left = Math.max(6, Math.min(x - w / 2, maxWidth - w - 6))
  const top = Math.max(6, y - h)
  c.fillStyle = gold ? '#121e20ed' : '#2c1d1bef'
  c.strokeStyle = gold ? '#d9b16d' : '#c59771'
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(left, top, w, h, 5)
  c.fill()
  c.stroke()
  c.fillStyle = gold ? '#f1d7a0' : '#f5e1c8'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  lines.forEach((line, i) => c.fillText(line, left + w / 2, top + 4 + (i + .5) * (font + 5)))
  c.translate(Math.max(left + 7, Math.min(left + w - 7, x)), top + h + 1)
  c.rotate(Math.PI / 4)
  c.fillStyle = '#ddba7b'
  c.fillRect(-2.5, -2.5, 5, 5)
  c.restore()
  return {x: left, y: top, w, h}
}

const dialogue = new Set(['CONTROL', 'WAIT', 'REPORT', 'QUESTION', 'CHAT', 'INQUIRE', 'TESTIFY', 'WITHHOLD',
  'RELEASED', 'HOLD', 'DISMISSED', 'SEARCH', 'SILVER', 'WATER', 'EXTINGUISHED'])
const clear = new Set(['DRAW', 'SHEATHE', 'FIRE', 'BEAM_UP', 'BEAM_DOWN'])

function recent(events: GameEvent[], tick: number) {
  const visible: GameEvent[] = []
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    if (e.tick + 14 < tick || clear.has(e.kind)) break
    if (tick >= e.tick) visible.push(e)
  }
  return visible
}

function actionCue(c: Ink, props: SceneProps, actors: Anchor[], subTick: number) {
  const {world, events} = props
  const hero = actors[0]
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    const elapsed = (world.tick - e.tick) * .2 + subTick
    if (elapsed > .65) break
    if (elapsed < 0) continue
    if (e.kind === 'SILVER') {
      const recipient = actors.find(a => a.id === e.npc_id)
      if (!recipient) continue
      const f = Math.min(1, elapsed / .38)
      const x = hero.x + (recipient.x - hero.x) * f
      const y = hero.y + (recipient.y - hero.y) * f - 39 - 37 * Math.sin(Math.PI*f)
      c.save()
      c.translate(x,y)
      c.globalAlpha = Math.min(1, (.65-elapsed) * 5)
      if (f < 1) {
        c.rotate(f * Math.PI * 2)
        c.fillStyle = '#a5a198'
        c.strokeStyle = '#fff4da'
        c.lineWidth = 1.2
        c.beginPath()
        c.moveTo(-7,-3)
        c.quadraticCurveTo(0,1,7,-3)
        c.quadraticCurveTo(5,9,-5,4)
        c.closePath()
        c.fill()
        c.stroke()
      } else {
        c.strokeStyle = '#ffe5b3'
        c.lineWidth = 1.35
        for (let j = 0; j < 7; j++) {
          const d = (elapsed - .38) * 58
          c.rotate(tau/7)
          c.beginPath()
          c.moveTo(0, 4+d)
          c.lineTo(0, 9+d)
          c.stroke()
        }
      }
      c.restore()
      break
    }
    if (e.kind === 'DRAW' || e.kind === 'SHEATHE') {
      if (elapsed > .3) break
      const s = e.kind === 'DRAW' ? 1 : -1
      const angle = (elapsed/.3 - .5)*.87*s
      c.save()
      c.translate(hero.x+19, hero.y-40)
      c.rotate(angle)
      c.globalAlpha = Math.sin(Math.PI*elapsed/.3)*.76
      c.fillStyle = '#eee9d7'
      c.beginPath()
      c.moveTo(3,0)
      c.quadraticCurveTo(20,8,31,24)
      c.quadraticCurveTo(15,11,3,0)
      c.fill()
      c.restore()
      break
    }
    if (clear.has(e.kind)) break
  }
}

export function effects(c: Ink, props: SceneProps, w: number, h: number, ratio: number,
  camera: Camera, actors: Anchor[], hover: string | null, time: number, pointer: Position | undefined, subTick: number): Label[] {
  const { world, events, hideHud, selected } = props
  const scale = camera.scale
  const labels: Label[] = []
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate(camera.x, camera.y)
  c.scale(scale, scale)
  rain(c, -camera.x/scale, -camera.y/scale, w/scale, h/scale, time)
  for (const p of vapor) smoke(c, p.x, p.y - 39, time + p.x)
  embers(c, world, time)
  if (!props.reducedMotion) actionCue(c, props, actors, subTick)
  const active = recent(events, world.tick)
  if (!hideHud) {
    if (pointer && world.control && !world.player.hidden && !world.paused && !world.choosing) {
      const cell = unproject(pointer.x, pointer.y)
      const x = Math.round(cell.x), y = Math.round(cell.y)
      const p = project({x,y})
      const valid = floorHint(x,y)
      c.save()
      c.translate(p.x,p.y)
      c.strokeStyle = valid ? '#f9d592bb' : '#e88266b3'
      c.fillStyle = valid ? '#e8ba6015' : '#af3e2916'
      c.lineWidth = 1.25 / scale
      c.beginPath()
      c.moveTo(0,-10)
      c.lineTo(20,0)
      c.lineTo(0,10)
      c.lineTo(-20,0)
      c.closePath()
      c.fill()
      c.stroke()
      c.beginPath()
      if (!valid) {
        c.moveTo(-4,-3); c.lineTo(4,3)
        c.moveTo(-4,3); c.lineTo(4,-3)
      } else {
        c.ellipse(0, 0, 2.3, 1.2, 0, 0, tau)
      }
      c.stroke()
      c.restore()
    }
    const transmissions = active.filter(e => ['GOSSIP','REPORT','QUESTION'].includes(e.kind))
    transmissions.sort((a,b) => Number(a.kind === 'GOSSIP') - Number(b.kind === 'GOSSIP'))
    for (const e of transmissions.slice(0, 12)) {
      if (e.kind === 'QUESTION' && world.case?.stage !== 'ANSWER') continue
      const from = e.from_position ? project(e.from_position) : actors.find(a => a.id === e.npc_id)
      const to = e.to_position ? project(e.to_position) : actors.find(a => a.id === e.target_npc_id)
      const opacity = Math.max(0, 1 - (world.tick - e.tick + subTick * 5) / 12.5)
      if (from && to) thread(c, from, to, opacity, e.kind)
    }
    if (world.player.destination) {
      const p = project(world.player.destination)
      c.lineWidth = 1.4 / scale
      c.strokeStyle = '#dfcb96a8'
      c.beginPath()
      c.ellipse(p.x, p.y, 13 + 2 * Math.sin(time * 8), 6, 0, 0, tau)
      c.stroke()
    }
  }
  c.restore()
  const danger = world.player.blade || world.objects.brazier === 'OVERTURNED_FIRE'
  const shade = c.createRadialGradient(w/2, h*.47, Math.min(w, h)*.24, w/2, h*.47, Math.hypot(w, h)*.55)
  shade.addColorStop(0, 'transparent')
  shade.addColorStop(.75, danger ? '#41120f55' : '#09131c44')
  shade.addColorStop(1, world.player.hidden ? '#070b0df0' : danger ? '#701e16b9' : '#09131cb8')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  if (hideHud) return labels
  const say = active.find(e => e.npc_id && e.npc_id !== 'player' && e.text && dialogue.has(e.kind))
  const font = w < 640 ? 13 : Math.min(18, Math.max(14, w / 100))
  const focus = hover || selected
  const sorted = actors.filter(a => a.status || a.id === focus || a.id === say?.npc_id)
  sorted.sort((a,b) => Number(b.id === say?.npc_id) - Number(a.id === say?.npc_id) ||
    Number(b.id === focus) - Number(a.id === focus))
  for (const a of sorted) {
    const x = camera.x + a.x * scale
    let y = camera.y + (a.y - a.height) * scale - 10
    if (x < -5 || x > w + 5 || y < -10 || y > h - 35) continue
    const speaking = say?.npc_id === a.id
    if (speaking && say.target_npc_id) {
      const listener = actors.find(actor => actor.id === say.target_npc_id)
      if (listener && Math.abs(listener.x - a.x) * scale < 170) {
        y = Math.min(y, camera.y + (listener.y - listener.height) * scale - 10)
      }
    }
    const text = speaking ? say.text : a.status || a.name
    const lines = text.match(/.{1,16}[，。！？、」”]*/gu) ?? [text]
    for (const label of labels) {
      if (x + 62 > label.x && x - 62 < label.x + label.w && y - 32 < label.y + label.h && y > label.y)
        y = label.y - 9
    }
    labels.push({ id: a.id, ...tag(c, x, y, lines, font, !speaking, w) })
  }
  return labels
}
