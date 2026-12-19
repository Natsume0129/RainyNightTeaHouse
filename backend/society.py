"""Perception, rumor propagation, emergencies and ambient activity."""
from math import dist

from .actors import BOSS, CORE, GUARD, SWORD, WAITER, IDLE_NEWS
from .neighborhood import AISLES, ROUTINES, refuge, street_life
from .terrain import FLOOR, Grid, approach, inside, near


class Society:
    def alert_guard(self, record):
        s, c = self.s, self.s.case
        if c.alerted:
            return
        delta = self.policy.rules.on_receive_gossip(record["confidence"])
        if not delta:
            return
        c.alerted = True
        c.last_seen = tuple(record["position"][axis] for axis in ("x", "y"))
        c.transition("INTERCEPT", s.tick)
        guard = s.actors[GUARD]
        guard.change(s.tick, alert=delta)
        guard.go("INTERCEPT", c.last_seen)
        self.cancel("接报出警", GUARD)

    def observe(self):
        s, c = self.s, self.s.case
        if not s.active or not s.blade:
            return
        if s.hidden or not near(s.actors[SWORD].pos, s.player.pos) or s.fire_until:
            c.continuous = False
        if s.hidden:
            return
        for who in s.grid.nearby(s.player.pos, 10):
            a = s.actors[who]
            if a.rescue or not near(a.pos, s.player.pos):
                continue
            # Arriving after a report does not turn hearsay into a witnessed draw.
            if who == GUARD and c.alerted and s.tick > c.threat["tick"]:
                continue
            if a.remember(c.threat, "VIOLENCE_THREAT", "青衣客当众拔刀。", importance=4, case_id=c.id):
                if who == BOSS or who not in CORE:
                    a.change(s.tick, fear=45, alert=40)
                elif who == SWORD:
                    a.change(s.tick, anger=50, alert=40)
                elif who == GUARD:
                    self.alert_guard(a.memories[c.threat["event_id"]])
                if who in CORE:
                    self.cancel("目击拔刀", who)
            if who == BOSS:
                a.go("COWER")
                a.facing = s.player.pos
            elif who == SWORD:
                dest = None if s.player.pos == (12, 14) or dist(a.pos, s.player.pos) <= 2 else approach(a.pos, s.player.pos)
                a.go("COMBAT", dest)
                a.facing = s.player.pos

    def report(self):
        s, c = self.s, self.s.case
        if not s.active or c.reported:
            return
        waiter, guard = s.actors[WAITER], s.actors[GUARD]
        eid = c.threat["event_id"]
        record = waiter.memories.get(eid)
        if not record or record["source"] != "DIRECT" or waiter.rescue:
            return
        if not near(waiter.pos, guard.pos, 3):
            waiter.go("REPORT", guard.pos)
            return
        c.reported = True
        waiter.go("PATROL", waiter.home)
        report = self.emit("REPORT", "雷捕头，茶馆里有人拔刀！", WAITER, GUARD)
        waiter.remember(report, "REPORTED", "我已当面向雷捕头报信。", case_id=c.id)
        guard.remember(c.threat, "VIOLENCE_THREAT", "阿福报信，青衣客拔刀。", source="REPORT",
                       provider=WAITER, origin=WAITER, hops=1, confidence=0.8, importance=4, case_id=c.id)
        self.alert_guard(guard.memories[eid])
        c.recipients[GUARD] = s.tick
        s.news[eid] = c.recipients

    def spread(self):
        s, c = self.s, self.s.case
        if not s.active or s.tick-c.threat["tick"] >= 300 or s.tick % 5:
            return
        eid = c.threat["event_id"]
        proposals = {}
        for who, sender in sorted(s.actors.items()):
            m = sender.memories.get(eid)
            if not m or m["confidence"] < .5 or m["hops"] >= 3:
                continue
            if s.rng.random() >= self.policy.rules.get_gossip_probability(who):
                continue
            confidence = round(m["confidence"]-.2, 2)
            for key in s.grid.nearby(sender.pos, 3):
                dest = s.actors[key]
                if (key in (who, m["provider"], m["origin"]) or (who == WAITER and key == GUARD)
                        or dest.memories.get(eid, {}).get("confidence", 0) >= confidence
                        or not near(sender.pos, dest.pos, 3)):
                    continue
                if key not in proposals or proposals[key][0] < confidence:
                    proposals[key] = (confidence, who, m)
                break
        for index, (key, (confidence, who, m)) in enumerate(sorted(proposals.items())):
            actor = s.actors[key]
            actor.remember(c.threat, "VIOLENCE_THREAT", s.actors[who].name+"转述，青衣客拔刀。",
                           source="RUMOR", provider=who, origin=m["origin"], confidence=confidence,
                           hops=m["hops"]+1, case_id=c.id, importance=3)
            c.recipients[key] = s.tick
            s.news[eid] = c.recipients
            if key == GUARD:
                self.alert_guard(actor.memories[eid])
            if index < 12 - sum(e["kind"] == "REPORT" for e in self.events):
                self.emit("GOSSIP", "", who, key)

    def board(self):
        s = self.s
        if s.tick % 150:
            return
        start = s.tick - 150
        hot = any(sum(t > start for t in records.values()) >= 3 for records in s.news.values())
        i = s.tick // 150 % 3
        s.rumors = (["有客当众拔刀，街坊议论纷纷。"] if hot else []) + IDLE_NEWS[i:] + IDLE_NEWS[:i]
        s.rumors = s.rumors[:3]
        s.news.clear()
        self.emit("RUMOR_BOARD", s.rumors[0])

    def set_stress(self, mode):
        s = self.s
        if s.stress == mode:
            return
        if self.paused and mode != "off":
            raise ValueError("请先恢复时钟")
        s.actors = {k: a for k, a in s.actors.items() if k in CORE or int(k.split("_")[1]) < len(ROUTINES)}
        s.stress = mode
        if mode != "off":
            available = FLOOR - AISLES - {a.pos for a in s.actors.values()} - {s.player.pos}
            if mode == "spread":
                pool = sorted(available)
            else:
                pool = sorted(available, key=lambda p: (dist(p, (14, 29)), p))[:200]
            s.street_rng.shuffle(pool)
            for i, position in enumerate(pool[:200], len(ROUTINES)):
                s.add_crowd(i, position)
        s.grid = Grid()
        self.index()

    def index(self):
        for k, a in self.s.actors.items():
            self.s.grid.put(k, a.pos)

    def evacuate(self):
        s = self.s
        if not s.fire_until:
            return
        if s.tick >= s.fire_until:
            self.extinguish(False)
            return
        taken = {a.route[-1] if a.route else a.pos for a in s.actors.values()} | {s.player.pos}
        for who, a in s.actors.items():
            if a.rescue or not inside(a.pos):
                continue
            self.cancel("火警", who)
            if who == WAITER:
                a.rescue = "well"
                a.go("EXTINGUISH", (33, 12))
            else:
                a.rescue = "evacuate"
                a.go("FLEE", refuge(a.pos, taken, street_only=who in (SWORD, GUARD)))
        w = s.actors[WAITER]
        if w.rescue == "well" and w.pos == (33, 12):
            w.rescue = "water"
            w.go("EXTINGUISH", (17, 20))
            self.emit("WATER", "取到水了！", WAITER)
        elif w.rescue == "water" and w.pos == (17, 20):
            self.extinguish(True)

    def extinguish(self, water):
        s, c = self.s, self.s.case
        s.fire_until, s.brazier = None, "EXTINGUISHED"
        for a in s.actors.values():
            if a.rescue:
                a.rescue = ""
                a.go("PATROL", a.home)
        self.emit("EXTINGUISHED", "阿福泼水灭了火。" if water else "炭火渐渐熄灭。", WAITER if water else None)
        if s.active and c.alerted:
            c.transition("INTERCEPT", s.tick)
            s.actors[GUARD].go("INTERCEPT", c.last_seen)

    def ambient(self):
        s, c = self.s, self.s.case
        guests = []
        principals = [] if s.hidden else [s.player]
        taken = {a.route[-1] if a.route else a.pos for a in s.actors.values()} | {s.player.pos}
        for who, a in s.actors.items():
            a.decay(s.tick)
            other = self.policy.rules.arbitrate_fsm_override(who, a.emotions["fear"], a.emotions["anger"], False)
            if who not in CORE and not a.rescue and not other:
                guests.append(a)
                continue
            principals.append(a)
            if a.rescue:
                continue
            if who == GUARD and (s.active and c.alerted or c and c.stage == "BRIBE"):
                continue
            if who == WAITER and s.active and not c.reported and a.state == "REPORT":
                continue
            if s.blade and not s.hidden and near(a.pos, s.player.pos) and who in (BOSS, SWORD):
                continue
            if other:
                if other != "FLEE":
                    a.go(other)
                elif a.state != "FLEE":
                    a.go("FLEE", refuge(a.pos, taken))
                continue
            if who in CORE:
                if s.hidden and s.active and a.state in ("SEARCH", "CHAT"):
                    continue
                if s.active and c.target == who and c.stage in ("INQUIRE", "ANSWER"):
                    a.go("IDLE")
                    continue
                if a.pos != a.home:
                    a.go("PATROL", a.home)
                else:
                    a.go("IDLE")
                    if (not s.active and not s.fire_until and not self.pending
                            and s.tick > s.last_input + 20 and s.tick >= a.rest_until):
                        focus = {BOSS: ((12, 12), (14, 16)), WAITER: ((8, 18), (22, 18)),
                                 SWORD: ((16, 20), (14, 28)), GUARD: ((12, 30), (21, 32))}
                        a.facing = s.street_rng.choice(focus[who])
                        a.rest_until = s.tick + s.street_rng.randint(24, 60)

        street_life(self, guests, principals)

        if s.hidden and s.active and not s.fire_until and s.tick >= s.beam_tick:
            s.beam_tick = s.tick + 30
            known = [k for k in (BOSS, SWORD, WAITER) if c.threat["event_id"] in s.actors[k].memories
                     and k not in self.pending and s.actors[k].state == "IDLE"]
            if known:
                actor = s.actors[known[0]]
                targets = [k for k in known[1:] if near(actor.pos, s.actors[k].pos)]
                self.submit(actor.id, "beam", targets=targets)
