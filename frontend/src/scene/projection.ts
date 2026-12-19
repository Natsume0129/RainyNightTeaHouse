import type { Position } from '../types'

export const project = ({ x, y }: Position) => ({
  x: 1024 + 24 * (x - y),
  y: 288 + 12 * (x + y),
})

export function unproject(sx: number, sy: number): Position {
  const diff = (sx - 1024) / 48
  const sum = (sy - 288) / 24
  return { x: sum + diff, y: sum - diff }
}

export function indoors({ x, y }: Position) {
  return x >= 3.5 && y >= 3.5 && x <= 28.5 && y <= 28.5 && (x <= 15.5 || y >= 12.5)
}

export const tables = [[8, 18], [22, 18], [8, 24], [22, 24]]
export const board = project({ x: 12, y: 30 })
export const brazier = project({ x: 16, y: 20 })

// A visual hint only. Route finding and acceptance stay with the server.
export function floorHint(x: number, y: number) {
  const inside = indoors({x, y})
  const street = x >= 0 && x <= 39 && y >= 29 && y <= 39
  const yard = x >= 29 && x <= 38 && y >= 4 && y <= 24
  if (!(inside || street || yard)) return false
  if (y === 12 && (x === 34 || (x >= 10 && x <= 14))) return false
  if ((x === 12 && y === 30) || (x === 16 && y === 20)) return false
  return !tables.some(([tx,ty]) => Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1)
}
