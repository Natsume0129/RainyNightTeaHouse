"""Static 40 × 40 grid. Only walls occlude sight, furniture only blocks steps."""
from collections import defaultdict
from functools import lru_cache
from heapq import heappop, heappush
from math import ceil, dist

Point = tuple[int, int]
BEAM, BRAZIER, BOARD, WELL = (16, 15), (16, 20), (12, 30), (34, 12)
EXITS = (14, 31), (30, 16)


def xy(pos: Point):
    return {"x": pos[0], "y": pos[1]}


def zone(p: Point):
    x, y = p
    if 4 <= x <= 15 and 4 <= y <= 12:
        return "counter"
    if 4 <= x <= 28 and 13 <= y <= 28:
        return "hall"
    if 29 <= x <= 38 and 4 <= y <= 24:
        return "yard"
    if 0 <= x <= 39 and 29 <= y <= 39:
        return "street"


def inside(p):
    return zone(p) in ("counter", "hall")


def open_edge(a: Point, b: Point):
    za, zb = zone(a), zone(b)
    if not za or not zb:
        return False
    if za == zb or (inside(a) and inside(b)):
        return True
    if "hall" not in (za, zb):
        return False
    if "street" in (za, zb):
        return 13 <= a[0] <= 15
    return 15 <= a[1] <= 17


BLOCKED = {BRAZIER, BOARD, WELL} | {(x, 12) for x in range(10, 15)}
for cx, cy in ((8, 18), (22, 18), (8, 24), (22, 24)):
    BLOCKED.update((cx + i, cy + j) for i in (-1, 0, 1) for j in (-1, 0, 1))

FLOOR = {(x, y) for x in range(40) for y in range(40) if zone((x, y))} - BLOCKED
NEIGHBORS = {
    (x, y): tuple(p for p in ((x-1, y), (x, y-1), (x, y+1), (x+1, y))
                  if p in FLOOR and open_edge((x, y), p))
    for x, y in FLOOR
}


@lru_cache(maxsize=16384)
def sight(a: Point, b: Point) -> bool:
    """Traverse grid boundaries in order. At a corner, allow either open route."""
    x, y = a
    dx, dy = abs(b[0]-x), abs(b[1]-y)
    sx, sy = (1 if b[0] > x else -1), (1 if b[1] > y else -1)
    ix = iy = 0
    while (x, y) != b:
        tx, ty = (2*ix + 1)*dy, (2*iy + 1)*dx
        q = (x + (sx if tx <= ty else 0), y + (sy if tx >= ty else 0))
        if tx == ty:
            if not any(open_edge((x, y), p) and open_edge(p, q)
                       for p in ((x+sx, y), (x, y+sy))):
                return False
        elif not open_edge((x, y), q):
            return False
        ix += tx <= ty
        iy += tx >= ty
        x, y = q
    return True


def near(a, b, radius=10):
    return dist(a, b) <= radius and sight(a, b)


@lru_cache(maxsize=4096)
def path(start: Point, end: Point) -> tuple[Point, ...] | None:
    if end not in FLOOR:
        return None
    queue = [(0, 0, start)]
    cost = {start: 0}
    parents = {}
    while queue:
        _, steps, p = heappop(queue)
        if steps != cost[p]:
            continue
        if p == end:
            result = []
            while p != start:
                result.append(p)
                p = parents[p]
            return tuple(reversed(result))
        for q in NEIGHBORS[p]:
            if steps + 1 < cost.get(q, 10_000):
                parents[q] = p
                cost[q] = steps + 1
                estimate = abs(q[0]-end[0]) + abs(q[1]-end[1])
                heappush(queue, (steps+1+estimate, steps+1, q))
    return None


def approach(start, target, radius=2, preferred=None, occupied=()):
    if preferred in FLOOR and near(preferred, target, radius) and preferred not in occupied:
        return preferred
    x, y = target
    candidates = [(i, j) for i in range(x-radius, x+radius+1)
                  for j in range(y-radius, y+radius+1)
                  if (i, j) in FLOOR and (i, j) != target and near((i, j), target, radius)]
    return min(candidates, key=lambda p: (p in occupied, len(path(start, p)), p), default=None)


class Grid:
    def __init__(self):
        self.buckets = defaultdict(set)
        self.points = {}
        self.comparisons = 0

    @staticmethod
    def bucket(pos):
        return pos[0] // 4, pos[1] // 4

    def put(self, key, pos):
        old = self.points.get(key)
        if old == pos:
            return
        if old is not None and self.bucket(old) != self.bucket(pos):
            self.buckets[self.bucket(old)].discard(key)
        self.points[key] = pos
        self.buckets[self.bucket(pos)].add(key)

    def nearby(self, pos, radius):
        x, y = self.bucket(pos)
        d = ceil(radius / 4)
        result = []
        for i in range(x-d, x+d+1):
            for j in range(y-d, y+d+1):
                for key in self.buckets.get((i, j), ()):
                    self.comparisons += 1
                    if dist(pos, self.points[key]) <= radius:
                        result.append(key)
        return sorted(result)
