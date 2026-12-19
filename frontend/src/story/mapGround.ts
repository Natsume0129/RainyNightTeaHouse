import type {Place, StoryNode} from './types'

export type Point = [number, number]
export type Person = 'npc_guard'|'npc_swordsman'|'npc_waiter'|'npc_boss'|'peach'|'keeper'|'captain'|'porter'|'trader'|'cook'|'clerk'|'umbrella'
export type Stop = {
  at: Point
  approach: Point
  person?: Person
}
export type Site = Stop & {node: StoryNode}
export const plate = { width: 1672, height: 941 }
export const clamp = (n:number, min:number, max:number) => Math.max(min, Math.min(n,max))
export const distance = (a:Point, b:Point) => Math.hypot(a[0]-b[0], (a[1]-b[1])*1.65)

// In each painting a pair of polylines traces the walkable band. The back edge
// follows counters and cargo; the near edge keeps feet clear of railings.
const floors: Record<Place, {back:Point[]; front:Point[]; spawn:Point}> = {
  tea: {
    back: [[105,635],[143,569],[477,571],[633,530],[753,506],[1021,506],[1181,552],[1444,564],[1512,585]],
    front: [[105,725],[252,745],[362,835],[1245,835],[1512,751]], spawn:[817,706],
  },
  dock: {
    back: [[160,810],[312,767],[413,605],[804,594],[1371,590],[1532,621]],
    front: [[160,838],[1165,838],[1532,765]], spawn:[730,731],
  },
  archive: {
    back:[[100,699],[270,563],[485,509],[1096,521],[1447,503],[1543,560]],
    front:[[100,789],[404,837],[1320,837],[1543,790]], spawn:[677,716],
  },
  market: {
    back:[[113,646],[213,600],[444,546],[549,458],[718,458],[1002,500],[1419,547],[1527,584]],
    front:[[113,704],[360,815],[1301,815],[1527,701]], spawn:[773,708],
  },
}

export function spawn(place:Place):Point { return [...floors[place].spawn] }

function edge(line:Point[], x:number) {
  for (let i = 1; i < line.length; i++) {
    const [u,v] = line[i-1], [r,s] = line[i]
    if (x <= r) return v + (s-v)*(x-u)/(r-u)
  }
  return line[line.length-1][1]
}

export function floorPoint(place:Place, [x,y]:Point):Point {
  const {back, front} = floors[place]
  x = clamp(x,back[0][0],back[back.length-1][0])
  return [x, clamp(y,edge(back,x)+1,edge(front,x)-1)]
}

const marks = {
  boss: {person:'npc_boss', at:[396,465], approach:[446,625]},
  waiter: {person:'npc_waiter', at:[1032,562], approach:[871,612]},
  peach: {person:'peach', at:[1241,621], approach:[1080,686]},
  ledger: {at:[274,385], approach:[328,614]},
  door: {at:[859,405], approach:[831,560]},
  kettle: {at:[1366,369], approach:[1302,624]},
  gate: {at:[1451,383], approach:[1366,638]},
  cargo: {at:[267,593], approach:[441,695]},
  boat: {at:[841,453], approach:[815,624]},
  keeper: {person:'keeper', at:[1329,624], approach:[1153,669]},
  captain: {person:'captain', at:[932,633], approach:[785,681]},
  swordsman: {person:'npc_swordsman', at:[538,634], approach:[688,683]},
  gauge: {person:'npc_swordsman', at:[1264,635], approach:[1099,695]},
  dockPorter: {person:'porter', at:[443,665], approach:[601,701]},
  rice: {at:[1282,410], approach:[1244,588]},
  stall: {at:[322,410], approach:[429,590]},
  bridge: {at:[641,320], approach:[639,503]},
  porter: {person:'porter', at:[975,566], approach:[818,643]},
  trader: {person:'trader', at:[1290,595], approach:[1130,634]},
  cook: {person:'cook', at:[454,600], approach:[609,636]},
  shopper: {person:'peach', at:[857,564], approach:[714,618]},
  guard: {person:'npc_guard', at:[1136,582], approach:[978,640]},
  clerk: {person:'clerk', at:[516,569], approach:[668,634]},
  chest: {at:[1301,363], approach:[1327,557]},
  desk: {at:[835,337], approach:[845,571]},
  files: {at:[327,301], approach:[396,566]},
} satisfies Record<string,Stop>

type Key = keyof typeof marks
const anchors: Record<Place, Key[]> = {
  tea: ['ledger','kettle','door','peach'],
  dock: ['boat','gate','cargo','captain'],
  archive: ['desk','files','chest','clerk'],
  market: ['rice','stall','bridge','shopper'],
}

function landmark(node:StoryNode):Key {
  const featured: Record<string,Key> = {
    paper_boat:'peach', night_gate:'keeper', porter_line:'porter',
    cart_hire:'porter', six_tickets:'cook', rice_child:'shopper',
    rear_store:'rice', needle:'stall', seal_shop:'stall', camp_map:'cook',
    gate_seal:'gate', east_rope:'captain', gauge:'gauge', xu_desk:'desk',
  }
  if (featured[node.id]) return featured[node.id]
  const n = node.name
  switch (node.place) {
    case 'tea':
      if (node.who === 'npc_boss') return 'boss'
      if (node.who === 'npc_waiter') return 'waiter'
      if (/桃儿|食客|姑娘/.test(n)) return 'peach'
      if (/掌柜|账|櫃|柜|盒|银/.test(n)) return 'ledger'
      return /柴|后门|筐|门外|后院|雨|桥/.test(n) ? 'door' : 'kettle'
    case 'dock':
      if (node.who === 'npc_swordsman') return 'swordsman'
      if (/何九|闸夫|守闸人/.test(n)) return 'keeper'
      if (/船主|严四娘|船娘/.test(n)) return 'captain'
      if (/脚夫|挑夫|搬运/.test(n)) return 'dockPorter'
      if (/闸|门|水尺|堤|锁|链|汛|引水/.test(n)) return 'gate'
      return /盐|磅|秤|仓|粮|筐|袋|货|麻|库/.test(n) ? 'cargo' : 'boat'
    case 'market':
      if (/挑夫|脚夫|背夫|扁担/.test(n)) return 'porter'
      if (/桃儿|姑娘/.test(n)) return 'shopper'
      if (/掌柜|商人|经纪|东家/.test(n)) return 'trader'
      if (/粥|摊|棚|饭|灶/.test(n)) return 'cook'
      if (/桥|河|街/.test(n)) return 'bridge'
      return /麻袋|小铺|食盒/.test(n) ? 'stall' : 'rice'
    case 'archive':
      if (node.who === 'npc_guard') return 'guard'
      if (/书吏|师爷|主簿/.test(n)) return 'clerk'
      if (/箱|柜|锁|旧堤|封存/.test(n)) return 'chest'
      return /木架|卷|簿|底本|架|副本/.test(n) ? 'files' : 'desk'
  }
}

export function sitesFor(nodes:StoryNode[], place:Place):Site[] {
  const sites:Site[] = []
  for (const node of nodes.filter(n => n.place === place).sort((a,b) => Number(!!b.who)-Number(!!a.who))) {
    const key = landmark(node)
    const desired:Stop = marks[key]
    // Keep the named people. Move a second clue to another nearby prop when two coincide.
    const open = [key, ...anchors[place]].find(id =>
      sites.every(other => Math.abs(other.at[0] - marks[id].at[0]) > 210))
    const stop = desired.person ? desired : marks[open ?? key]
    sites.push({ ...stop, node })
  }
  return sites
}

// A short visibility graph gives the walker a route past furniture and people.
// Edge cost accounts for the raised camera, so sideways and depth speeds agree.
export function route(place:Place, from:Point, target:Point, occupied:Point[]):Point[] {
  const {back,front} = floors[place]
  const clear = (p:Point) => p[1] >= edge(back,p[0]) && p[1] <= edge(front,p[0])
    && occupied.every(other => distance(p,other) > 64)
  const to = floorPoint(place,target)
  for (const p of occupied) {
    if (distance(to,p) <= 68) to[1] = p[1]+49
  }
  const visible = (a:Point,b:Point) => {
    const steps = Math.ceil(distance(a,b)/15)
    for (let k = 1; k <= steps; k++) {
      if (!clear([a[0]+(b[0]-a[0])*k/steps, a[1]+(b[1]-a[1])*k/steps])) return false
    }
    return true
  }
  if (visible(from,to)) return [to]
  const candidates:Point[] = [...back,...front].map(p => floorPoint(place,p))
  for (const [x,y] of occupied) {
    for (const offset of [-86,0,86]) {
      candidates.push(floorPoint(place,[x+offset,y+54]), floorPoint(place,[x+offset,y-54]))
    }
  }
  const points = [from,to,...candidates.filter(clear)]
  const best = points.map(() => Infinity), prev = points.map(() => -1)
  const closed = new Set<number>()
  best[0] = 0
  while (!closed.has(1)) {
    let current = -1
    for (let i=0;i<points.length;i++) {
      if (!closed.has(i) && best[i] < (current < 0 ? Infinity : best[current])) current = i
    }
    if (current < 0) return []
    closed.add(current)
    for (let i=1;i<points.length;i++) {
      const cost = best[current]+distance(points[current],points[i])
      if (!closed.has(i) && cost < best[i] && visible(points[current],points[i])) {
        best[i] = cost
        prev[i] = current
      }
    }
  }
  const path:Point[] = []
  for (let i=1;i>0;i=prev[i]) path.unshift(points[i])
  return path
}
