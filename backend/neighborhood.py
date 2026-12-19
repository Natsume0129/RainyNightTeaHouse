"""Local traffic and routines. None of these activities submits a decision or creates evidence."""
from collections import deque
from math import dist

from .terrain import BOARD, EXITS, FLOOR, NEIGHBORS, inside, near, path, zone


TABLES = ((8, 18), (8, 24), (22, 18), (22, 24))
# Opposite corners of a table, with each guest facing across the tea set.
# The second stop is a nearby window, railing or wall, outside the main aisle.
ROUTINES = [
    ((x + 2 * side, y - side), (x + 3 * side, y + 2 * side))
    for x, y in TABLES for side in (-1, 1)
] + [
    ((5, 32), (10, 31), (4, 30)),
    ((9, 35), (6, 37), (2, 35)),
    ((17, 35), (21, 35), (18, 37)),
    ((19, 31), (23, 30), (17, 31)),
    ((22, 37), (26, 35), (28, 38)),
    ((25, 32), (30, 31), (27, 33)),
    ((30, 35), (35, 37), (33, 34)),
    ((34, 31), (38, 30), (36, 33)),
]
TABLE_TALK = (
    ("茶要趁热吃。", "雨小些再走吧。"),
    ("明早的船还赶得上么？", "这雨，怕要下到五更。"),
    ("再添点热水吧。", "这盏茶倒耐泡。"),
    ("桥头的花灯收了么？", "檐下还挂着两盏呢。"),
)


def in_aisle(p):
    x, y = p
    return (zone(p) == "counter" or (10 <= x <= 17 and 13 <= y <= 16)
            or (13 <= x <= 15 and 17 <= y <= 32)
            or (27 <= x <= 30 and 15 <= y <= 17)
            or p in ((16, 17), (17, 20), (33, 12)))


AISLES = {p for p in FLOOR if in_aisle(p)}
SAFE = {
    exit_: sorted((p for p in FLOOR - AISLES if zone(p) == zone(exit_)),
                  key=lambda p: (dist(p, exit_), p))
    for exit_ in EXITS
}


def refuge(start, taken, street_only=False):
    exits = EXITS[:1] if street_only else sorted(EXITS, key=lambda p: len(path(start, p)))
    for exit_ in exits:
        for p in SAFE[exit_]:
            if p not in taken:
                taken.add(p)
                return p
    return exits[0]


def short_walk(start, goal, blocked, *, crossing=False):
    """Bounded four-neighbor search for a single nearby stop, including a small detour."""
    if goal in blocked:
        return ()
    queue = deque([(start, ())])
    visited = {start}
    while queue:
        pos, route = queue.popleft()
        if len(route) >= 10:
            continue
        for p in NEIGHBORS[pos]:
            if p in visited or p in blocked or (not crossing and p in AISLES):
                continue
            if p == goal:
                return (*route, p)
            visited.add(p)
            queue.append((p, (*route, p)))
    return ()


def stroll(s, guest, number, blocked):
    if number >= len(ROUTINES):
        # Extra load-test actors only choose a neighbor, never a whole-map path.
        steps = [p for p in NEIGHBORS[guest.pos] if p not in blocked and p not in AISLES
                 and zone(p) == zone(guest.home) and dist(p, guest.home) <= 4]
        return (s.street_rng.choice(steps),) if steps else ()
    stops = ROUTINES[number]
    goal = stops[guest.next_stop]
    if goal == guest.pos:
        guest.next_stop = (guest.next_stop + 1) % len(stops)
        goal = stops[guest.next_stop]
    return short_walk(guest.pos, goal, blocked)


def street_life(world, guests, principals):
    s = world.s
    occupied = {a.pos for a in s.actors.values()}
    # A guest yields to people with a destination. The player and emergency responders never wait.
    priority = {a.pos for a in principals}
    for actor in principals:
        priority.update(actor.route[:3])
    blocked = occupied | priority
    booked = {a.route[-1] for a in guests if a.route}
    for guest in guests:
        n = int(guest.id.split("_")[1])
        pending = guest.route
        threat = (s.active and s.blade and not s.hidden and near(guest.pos, s.player.pos)
                  and s.case.threat["event_id"] in guest.memories)
        if guest.pos in priority or (threat and dist(guest.pos, s.player.pos) < 4):
            options = [p for p in NEIGHBORS[guest.pos] if p not in blocked and p not in AISLES]
            if options:
                step = max(options, key=lambda p: (dist(p, s.player.pos) if threat else 0,
                                                   p not in booked, -dist(p, guest.home)))
                guest.route = (step,)
                guest.rest_until = s.tick + 8
            else:
                guest.route = ()
        elif threat:
            guest.route = ()
            guest.facing = s.player.pos
            guest.rest_until = s.tick + 8 + n % 11
        elif pending and pending[0] in blocked:
            # Rejoin a resident's route just past a blockage. Large crowds simply wait.
            guest.route = ()
            if n < len(ROUTINES) and len(pending) > 1:
                join = min(3, len(pending)-1)
                bypass = short_walk(guest.pos, pending[join], blocked, crossing=guest.pos in AISLES)
                if bypass:
                    guest.route = bypass + pending[join+1:]
            guest.rest_until = s.tick + 3 + n % 5
        elif not pending:
            if guest.moving:
                if n < len(ROUTINES):
                    stops = ROUTINES[n]
                    if guest.pos == stops[guest.next_stop]:
                        guest.next_stop = (guest.next_stop + 1) % len(stops)
                wait = (55, 105) if n < 8 and guest.pos == guest.home else (9, 27)
                guest.rest_until = s.tick + s.street_rng.randint(*wait)
            if n < 8 and guest.pos == guest.home:
                guest.facing = TABLES[n // 2]
            elif n < 16 and near(guest.pos, BOARD, 3):
                guest.facing = BOARD
            if s.tick >= guest.rest_until:
                if guest.pos in AISLES or zone(guest.pos) != zone(guest.home) or dist(guest.pos, guest.home) > 9:
                    # Returning from a different zone after evacuation.
                    guest.route = path(guest.pos, guest.home) or ()
                else:
                    guest.route = stroll(s, guest, n, blocked | booked)
                if guest.route and guest.route[0] in blocked:
                    guest.route = ()
                if not guest.route:
                    guest.rest_until = s.tick + s.street_rng.randint(5, 12)
        guest.state = "PATROL" if guest.route else "IDLE"
        if guest.route:
            blocked.add(guest.route[0])
            booked.add(guest.route[-1])

    if (s.active or s.fire_until or s.scenario != "counter" or s.stress != "off"
            or world.pending or world.events or s.tick < max(s.next_talk, s.tense_until, s.last_input + 22)):
        return
    for offset in range(len(TABLES)):
        table = (s.table_turn + offset) % len(TABLES)
        a = s.actors.get(f"crowd_{table * 2:03d}")
        b = s.actors.get(f"crowd_{table * 2 + 1:03d}")
        if not a or not b or not all(p.pos == p.home and p.state == "IDLE" for p in (a, b)):
            continue
        side = s.street_rng.randrange(2)
        if side:
            a, b = b, a
        a.facing, b.facing = b.pos, a.pos
        a.rest_until = max(a.rest_until, s.tick + 16)
        b.rest_until = max(b.rest_until, s.tick + 16)
        world.emit("CHAT", TABLE_TALK[table][side], a.id, b.id)
        s.table_turn = (table + 1) % len(TABLES)
        s.next_talk = s.tick + s.street_rng.randint(82, 125)
        break
