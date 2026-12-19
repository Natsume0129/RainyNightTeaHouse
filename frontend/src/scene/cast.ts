import type { NPC, Position, SceneProps } from '../types'
import type { Art, Placement } from './renderer'
import type { Anchor } from './effects'
import { costume, type Pose } from './atlas'
import { indoors, project } from './projection'

const crowdTints = [0xd6d4df, 0xd8c4b0, 0xd1cdba, 0xb6c5cc, 0xffe7d3, 0xc8bfc2, 0xeddbbf]

type Walk = { start: Position; end: Position; at: number; flip: boolean; phase: number; pose?: Pose; changedAt: number }
function sample(walk: Walk, now: number) {
  const f = Math.min(1, Math.max(0, (now - walk.at) / 200))
  const x = walk.start.x + f * (walk.end.x - walk.start.x)
  const y = walk.start.y + f * (walk.end.y - walk.start.y)
  return {x,y}
}

function status(n: NPC) {
  if (n.npc_id === 'npc_waiter' && n.fsm_state === 'REPORT') return '阿福去报官'
  if (n.npc_id === 'npc_waiter' && n.fsm_state === 'EXTINGUISH') return '阿福去救火'
  if (n.npc_id === 'npc_guard' && n.fsm_state === 'SEARCH') return '雷捕头搜寻中'
  if (n.pose === 'withhold') return '未确认'
  if (n.pose === 'testify') return '出面作证'
  return ''
}

export class Cast {
  private walks = new Map<string, Walk>()

  reset() {
    this.walks.clear()
  }

  draw(art: Art, props: SceneProps, list: Placement[], now: number) {
    const { world, selected, hideHud } = props
    const anchors: Anchor[] = []
    const retained = new Set<string>()
    const put = (n: NPC | null, id: string, position: Position, facing: Position, moving: boolean) => {
      const hero = !n, elevated = hero && world.player.hidden
      const crowd = n?.tier === 'crowd'
      const end = project(position)
      if (elevated) end.y -= 116
      let walk = this.walks.get(id)
      if (!walk || Math.hypot(end.x - walk.end.x, end.y - walk.end.y) > 40) {
        let phase = 0
        for (const char of id) phase = (phase * 31 + char.charCodeAt(0)) % 997
        walk = { start: end, end, at: now, flip: false, phase, changedAt: -1000 }
        this.walks.set(id, walk)
      } else if (end.x !== walk.end.x || end.y !== walk.end.y) {
        walk.start = sample(walk, now)
        walk.end = end
        walk.at = now
      }
      retained.add(id)
      const p = sample(walk, now)
      const pose: Pose = n ? costume(n, world, walk.phase) : world.player.blade ? 'drawn' : 'player'
      if (pose !== walk.pose) {
        if (walk.pose) walk.changedAt = now
        walk.pose = pose
      }
      const dx = project(facing).x - p.x
      if (Math.abs(dx) > 1) walk.flip = pose === 'testify' || hero ? dx < 0 : dx > 0
      const flip = n?.pose === 'withhold' ? !walk.flip : walk.flip
      const h = pose === 'cower' ? 62 : pose === 'run' ? 70 : pose === 'umbrella' ? 76 :
        crowd ? 59 + (walk.phase % 7) : pose === 'npc_waiter' ? 71 : n?.npc_id === 'npc_boss' ? 77 : 83
      const texture = art.frames[pose]
      const width = h * texture.width / texture.height
      const phase = now * (pose === 'run' ? .013 : .009) + walk.phase
      const breath = Math.sin(now * (.0023 + (walk.phase % 7) * .00012) + walk.phase)
      const stride = moving && !props.reducedMotion ? Math.sin(phase) : 0
      const lift = Math.abs(stride) * (pose === 'run' ? 3.1 : 1.45)
      const gesture = props.reducedMotion ? 0 : Math.max(0, 1 - (now - walk.changedAt) / 380)
      const recoil = pose === 'cower' ? 1 : pose === 'drawn' ? .6 : pose === 'block' ? -.5 : 0
      const depth = elevated ? 1600 : p.y
      const inside = indoors(position)
      if (elevated) {
        list.push({texture: art.beam, x: p.x, y: p.y + 14, width: 190, height: 23, depth: depth - 2})
      }
      if (!elevated && !crowd) {
        if (inside) list.push({texture, x: p.x, y: p.y, width: width * 1.1,
          height: h * .43, depth:-.6, tint:0x170d0b, opacity:.21, flip,
          tilt: p.x > 920 ? -2.15 : 2.15})
        list.push({texture: art.shadow, x: p.x + (p.x > 920 ? -9 : 9), y:p.y + 17,
          width: 61, height: 26, depth: -.55, opacity: .51, tilt: p.x > 920 ? -.29 : .29})
      }
      list.push({texture: art.shadow, x: p.x, y: p.y + 7, width: crowd ? 38 : 49, height: 15,
        depth: elevated ? depth - 1 : -.5, opacity: .96})
      if (!hideHud && (hero || id === selected)) {
        list.push({texture: hero ? art.dashed : art.selected, x: p.x, y: p.y + 10,
          width: 53, height: 21, depth: depth - .25})
      }
      list.push({ texture, width, height: h + breath * .6 + gesture * recoil * 9,
        x: p.x, y: p.y + 1 - lift, depth, flip,
        tint: crowd ? crowdTints[walk.phase % crowdTints.length] : inside ? 0xfff5e9 : 0xd1e2f1,
        tilt: stride * .022 + gesture * recoil * (flip ? -.13 : .13),
        opacity: elevated ? .83 : crowd ? .94 : 1 })
      anchors.push({id, name: n?.name ?? '青衣客', ...p, width, height: h, depth,
        status: n ? status(n) : elevated ? '梁上旁观' : ''})
    }
    const player = world.player
    put(null, 'player', player.position, player.facing, player.moving)
    for (const n of world.npcs) put(n, n.npc_id, n.position, n.facing, n.moving)
    if (this.walks.size !== retained.size) for (const id of this.walks.keys()) if (!retained.has(id)) this.walks.delete(id)
    return anchors
  }
}
