import type { NPC, World } from '../types'
import { indoors } from './projection'

export type Frame = [number, number, number, number]
export const props = {
  counter: [44, 6, 412, 336], table: [579, 14, 391, 312], well: [1140, 0, 323, 348],
  brazier: [149, 384, 234, 236], board: [579, 330, 345, 334],
  lantern: [1224, 350, 119, 314], jars: [59, 650, 392, 374],
  bamboo: [560, 668, 382, 350], plum: [1058, 674, 450, 350],
} satisfies Record<string, Frame>

// Calibrate the baseline of every pose independently, including the kneeling pose.
export const people = {
  player: [37, 0, 197, 368], drawn: [19, 375, 288, 364],
  npc_boss: [344, 9, 177, 360], cower: [326, 473, 221, 258],
  testify: [53, 752, 231, 370], npc_waiter: [597, 1, 175, 368],
  run: [563, 393, 269, 341], npc_swordsman: [875, 0, 209, 370],
  block: [857, 376, 253, 364], npc_guard: [1185, 0, 169, 370],
  inquire: [1134, 376, 237, 364], scholar: [340, 748, 170, 374],
  merchant: [607, 745, 171, 377], woman: [898, 749, 166, 373],
  umbrella: [1130, 742, 250, 380],
} satisfies Record<string, Frame>

export type Pose = keyof typeof people
const crowd = ['scholar', 'merchant', 'woman'] as const

export function costume(npc: NPC, world: World, variant: number): Pose {
  if (npc.tier === 'crowd') {
    if (!indoors(npc.position) && variant % 3 === 0) return 'umbrella'
    return crowd[variant % 3]
  }
  switch (npc.npc_id) {
    case 'npc_boss': return npc.pose === 'cower' ? 'cower' : npc.pose === 'testify' ? 'testify' : 'npc_boss'
    case 'npc_waiter': return npc.pose === 'run' || npc.moving ? 'run' : 'npc_waiter'
    case 'npc_swordsman': return npc.pose === 'block' ? 'block' : 'npc_swordsman'
    case 'npc_guard': return world.case?.stage === 'ANSWER' ? 'inquire' : 'npc_guard'
    default: return 'merchant'
  }
}

export async function loadImage(name: string) {
  const image = new Image()
  image.src = '/assets/scene/' + name + '.png'
  await image.decode()
  return image
}
