import type { Position, World } from '../types'
import { board, brazier, project, tables } from './projection'
import type { Art, Placement } from './renderer'

const lamps = [[3.7, 10], [3.7, 22.3], [9.9, 3.8], [21.9, 12.8], [28.4, 18], [12.4, 28.4], [15.6, 28.4]]
export const lanterns = lamps.map(([x, y]) => project({x, y}))

export function furnishings(art: Art) {
  const list: Placement[] = [{ texture: art.floor, x: 1024, y: 1536, width: 2048, height: 1536, depth: -2 }]
  const put = (texture: Placement['texture'], p: Position, width: number, height: number, offset: number, depth = p.y) =>
    list.push({ texture, x: p.x, y: p.y + offset, width, height, depth })
  const shadow = (p: Position, w: number) => put(art.shadow, p, w, w * .48, w * .24, -1)
  for (const [x, y] of tables) {
    const p = project({ x, y })
    shadow({x: p.x + (x === 8 ? 11 : -10), y: p.y + 6}, 153)
    shadow(p, 110)
    for (const dx of [-42, 42]) shadow({x: p.x + dx, y: p.y + 18}, 37)
    const width = x === 8 ? 124 : 119
    list.push({texture: art.items.table, ...p, y:p.y+28, width, height:width*.79,
      depth:p.y, flip:(x === 8) === (y === 18)})
    if ((x === 8 && y === 24) || (x === 22 && y === 18)) {
      const sign = x === 8 ? -1 : 1
      put(x === 8 ? art.vase : art.candle, {x:p.x+sign*22, y:p.y}, 25, 30, -28, p.y + .2)
      if (x === 22) put(art.glow, {x:p.x+sign*22, y:p.y}, 48, 48, -22, p.y + .3)
    }
  }
  for (let i = 0; i < 5; i++) {
    const p = project({x:10 + i, y:12})
    shadow(p, 83)
    const edge = art.counter[i].frame.x - art.counter[0].frame.x
    const width = art.counter[i].width * 150 / art.items.counter.width
    const x = 1024 - 75 + edge * 150 / art.items.counter.width + width / 2
    put(art.counter[i], { x, y: 606 }, width + .22, 105, 0, p.y)
  }
  const well = project({ x: 34, y: 12 })
  shadow(well, 104)
  put(art.items.well, well, 97, 103, 12)
  shadow(board, 104)
  put(art.items.board, board, 96, 92, 12)
  shadow(brazier, 62)
  const rail = (x: number, y: number, dir: number, cells: number) => {
    const count = Math.ceil(cells / 3), span = cells * 24 / count
    const start = project({x, y})
    for (let i = 0; i < count; i++) {
      const p = {x: start.x + (i + .5) * span * dir, y: start.y + (i + .5) * span * .5}
      put(dir > 0 ? art.railR : art.railL, p, span * 83/72, span * 89/72, 27 * span / 72)
    }
  }
  rail(3.5, 28.5, 1, 9)
  rail(15.5, 28.5, 1, 13)
  rail(28.5, 12.5, -1, 2)
  rail(28.5, 17.5, -1, 11)
  for (const [i, p] of lanterns.entries()) {
    const height = i < 4 ? 72 : 53
    if (i >= 4) put(art.post, { x: p.x + (i === 6 ? 8 : -8), y: p.y }, 29, 92, 1, p.y - 1)
    put(art.items.lantern, p, height * .395, height, i < 4 ? -51 : -22)
  }
  return list
}

export function fireAndLight(art: Art, world: World, list: Placement[], t: number) {
  const {x, y} = brazier
  const status = world.objects.brazier
  list.push({texture: art.items.brazier, x, y: y + 5, width: 39, height: 41,
    depth: y, tilt: status === 'LIT' ? 0 : 1.15, opacity: status === 'EXTINGUISHED' ? .59 : 1})
  if (status !== 'EXTINGUISHED') {
    const size = (status === 'LIT' ? 66 : 162) + Math.sin(t * 9) * 5
    list.push({texture: art.glow, x, y: y + size / 2 - 12, width: size, height: size, depth: y + 1, opacity: .5})
    list.push({texture: art.glow, x, y:y+size*.42, width:size*1.9, height:size*.88, depth:-.8, opacity:.3})
  }
  for (const [i, p] of lanterns.entries()) {
    const size = (i < 4 ? 137 : 102) + 5 * Math.sin(t * 2 + i)
    list.push({texture: art.glow, x: p.x, y: p.y + size / 2 - (i < 4 ? 85 : 46), width: size,
      height: size, depth: p.y + 1, opacity: .55 + Math.sin(t * 3 + i) * .12})
    list.push({texture: art.glow, x: p.x, y: p.y + 38, width: 169, height: 85,
      depth: -.82, opacity: .27 + Math.sin(t * 2.1 + i) * .04})
  }
}
