"""Social choices are proposals. Only this simulation thread may apply them."""
from math import dist

from .actors import BOSS, CORE, GUARD, SWORD, WAITER, LABELS, uid
from .terrain import approach, inside, near

WITNESSES = {BOSS: ("payment", (12, 13), "掌柜的，你可曾亲手收过他的茶钱？"),
             SWORD: ("safety", (15, 14), "这位壮士，方才你可曾见他伤人？")}


class Inquiries:
    def evidence(self, actor):
        c = self.s.case
        if not c or not self.s.active:
            return None
        eid = c.receipt if actor.id == BOSS else c.watched if actor.id == SWORD else None
        record = actor.memories.get(eid)
        if record and record["source"] == "DIRECT" and record["kind"] == (
                "RECEIPT" if actor.id == BOSS else "CONTINUOUS"):
            return record

    def retrieve(self, actor, purpose):
        c = self.s.case
        proof = self.evidence(actor)
        records = [m for m in actor.memories.values() if purpose != "witness" or
                   m["kind"] not in ("RECEIPT", "CONTINUOUS") or m is proof]

        def priority(m):
            return (m is proof, bool(c and c.id == m["case_id"]),
                    m["kind"] in ("OUTCOME", "TESTIFY", "WITHHOLD", "PLAYER_CLAIM"),
                    m["importance"], m["source"] == "DIRECT", m["tick"])
        ranked = sorted(reversed(records), key=priority, reverse=True)
        if purpose == "chat":
            recent = [m for m in reversed(records) if m["kind"] == "CONVERSATION"][:2]
            ranked = [m for m in ranked if m["kind"] != "CONVERSATION"][:5-len(recent)] + recent
        return ranked[:5]

    def log(self, entry):
        self.logs.append(entry.copy())
        self.changes.append(entry.copy())

    def progress(self, decision_id, status):
        for item in reversed(self.logs):
            if item["decision_id"] == decision_id:
                updated = dict(item, status=status, finished_tick=self.s.tick)
                self.changes.append(updated)
                item.update(updated)
                break

    def cancel(self, reason, actor_id=None):
        for who, job in list(self.pending.items()):
            if actor_id and actor_id != who:
                continue
            self.decisions.cancel(job["request_id"])
            self.progress(job["decision_id"], "已取消 · " + reason)
            del self.pending[who]

    def submit(self, who, purpose, text="", targets=None):
        s, c = self.s, self.s.case
        if who in self.pending:
            self.cancel("新任务接管", who)
        a = s.actors[who]
        records = self.retrieve(a, purpose)
        if purpose == "inquiry":
            targets = [key for key in WITNESSES if self.question_point(key) is not None]
        elif purpose == "witness":
            targets = [GUARD]
        ctx = dict(npc_id=who, goal=a.goal, purpose=purpose, text=text,
                   topic=c.topic if purpose == "witness" else None, targets=targets or [],
                   memories=[m.copy() for m in records], emotions=a.emotions.copy(),
                   trust=a.trust.copy(), branch=self.branch)
        rid = self.decisions.submit(ctx)
        summary = {"inquiry": "收到陈述" if text else "等候届满，自主查问", "witness": "当面受询",
                   "chat": "回应来客", "beam": "隐匿后搜寻或私语"}[purpose]
        entry = dict(request_id=rid, npc_id=who, purpose=purpose, decision_id=uid(),
                     case_id=c.id if c else None, run_id=s.run, tick=s.tick, summary=summary,
                     source=self.mode, action="", target_npc_id=None, reason="", elapsed_ms=0,
                     status="权衡中", visible_ids=[m["memory_id"] for m in records], memory_ids=[])
        self.pending[who] = dict(entry, revision=c.revision if c else None, policy=self.policy.version,
                                 targets=ctx["targets"])
        self.log(entry)

    def interrupt_round(self, reason):
        s, c = self.s, self.s.case
        self.cancel(reason)
        if not s.active:
            return
        if c.decision and c.stage in ("INQUIRE", "ANSWER"):
            self.progress(c.decision, "已中断 · " + reason)
        c.target = c.topic = c.approach = c.decision = None
        c.asked = c.extended = c.testimony = False
        c.statement = ""
        s.actors[GUARD].go("INTERCEPT" if c.alerted else "IDLE")
        for who in WITNESSES:
            a = s.actors[who]
            a.pose_until = 0
            if a.state == "CHAT":
                a.go("IDLE")

    def question_point(self, who):
        s = self.s
        if who not in WITNESSES or who not in s.actors:
            return None
        witness = s.actors[who]
        if witness.rescue or not inside(witness.pos):
            return None
        guard = s.actors[GUARD]
        return approach(guard.pos, witness.pos, preferred=WITNESSES[who][1],
                        occupied={s.player.pos} | {a.pos for a in s.actors.values() if a != guard})

    def consume(self):
        s, c = self.s, self.s.case
        for result in self.decisions.poll():
            job = next((j for j in self.pending.values() if j["request_id"] == result["request_id"]), None)
            if not job:
                continue
            who, purpose = job["npc_id"], job["purpose"]
            a = s.actors[who]
            del self.pending[who]
            did, source = job["decision_id"], result["source"]
            valid = (job["run_id"] == s.run and job["policy"] == self.policy.version and not a.rescue)
            if purpose in ("inquiry", "witness"):
                valid &= bool(s.active and not s.fire_until and not s.hidden and not s.blade
                              and c.revision == job["revision"] and c.id == job["case_id"])
            elif purpose == "beam":
                valid &= bool(s.hidden and s.active and not s.fire_until)
            else:
                valid &= not s.hidden and near(s.player.pos, a.pos, 6)
            if not valid:
                self.progress(did, "已取消 · 现场变化")
                continue
            for item in reversed(self.logs):
                if item["decision_id"] == did:
                    for k in ("source", "reason", "elapsed_ms", "memory_ids", "target_npc_id", "action",
                              "proposal", "attempted", "queue_ms", "inference_ms", "model", "prompt_version"):
                        if k in result:
                            item[k] = result[k]
                    break
            action, target = result["action"], result["target_npc_id"]
            a.change(s.tick, **result.get("emotion_delta", {}))
            if purpose == "inquiry":
                c.statement = ""
                point = self.question_point(target)
                if action == "QUESTION_WITNESS" and target in job["targets"] and point is not None:
                    c.target, c.topic, c.approach, c.decision = target, WITNESSES[target][0], point, did
                    c.question = result["dialogue"]
                    c.transition("INQUIRE", s.tick, 40)
                    a.go("INQUIRE", point)
                    self.progress(did, "已准许 · 前往" + s.actors[target].name)
                    self.emit("INQUIRE", "我去问问" + s.actors[target].name + "。", GUARD, target, source, did)
                else:
                    self.progress(did, "维持拦截")
                    self.hold(source, did, result["dialogue"] if action == "KEEP_INTERCEPT" else None)
            elif purpose == "witness":
                proof = self.evidence(a)
                if not c.asked or who != c.target or not near(a.pos, s.actors[GUARD].pos, 2):
                    self.progress(did, "未送达")
                    self.hold()
                    continue
                accepted = (action == "TESTIFY" and proof and proof["memory_id"] in result["memory_ids"]
                            and proof["memory_id"] in job["visible_ids"] and c.topic == WITNESSES[who][0]
                            and a.emotions["fear"] <= 80)
                spoken = result["dialogue"] if accepted or action == "WITHHOLD" else None
                self.respond(who, bool(accepted), source, did, spoken)
            elif purpose == "chat":
                a.facing = s.player.pos
                event = self.emit("CHAT", result["dialogue"], who, "player", source, did)
                a.remember(event, "CONVERSATION", "我答道：「" + result["dialogue"] + "」",
                           case_id=c.id if c else None, importance=1)
                self.progress(did, "已回应")
            else:
                if action == "DISCUSS" and target in job["targets"] and target in s.actors:
                    other = s.actors[target]
                    a.go("CHAT", approach(a.pos, other.pos))
                    a.facing = other.pos
                    self.emit("CHAT", result["dialogue"], who, target, source, did)
                else:
                    where = a.memories[c.threat["event_id"]]["position"]
                    a.go("SEARCH", (where["x"], where["y"]))
                    self.emit("CHAT", result["dialogue"], who, None, source, did)
                self.progress(did, "已动身")

    def respond(self, who, accepted, source, did=None, spoken=None):
        s, c = self.s, self.s.case
        witness, guard = s.actors[who], s.actors[GUARD]
        if spoken:
            text = spoken
        elif accepted:
            text = "茶钱是我亲手收的，这笔账我认得。" if who == BOSS else "从拔刀到收刀，我没见他伤人。"
        else:
            text = "这笔账我眼下对不上，不敢作保。" if who == BOSS else "我不便作保，这件事还请另查。"
        kind = "TESTIFY" if accepted else "WITHHOLD"
        witness.pose, witness.pose_until = kind.lower(), s.tick + 14
        witness.facing = guard.pos if accepted else (witness.pos[0]+1, witness.pos[1]-1)
        ev = self.emit(kind, text, who, GUARD, source, did)
        witness.remember(ev, kind, text, case_id=c.id, importance=5)
        guard.remember(ev, kind, witness.name + "说：" + text, source="TESTIMONY",
                       provider=who, origin=who, confidence=0.8, hops=1, case_id=c.id, importance=5)
        if did:
            self.progress(did, "证词送达" if accepted else "保留意见")
        c.testimony = accepted
        if accepted and who not in c.credited:
            c.credited.add(who)
            guard.trust[who] = min(100, guard.trust[who]+5)
        c.transition("EVIDENCE", s.tick, 12)

    def hold(self, source="RULE", did=None, spoken=None):
        s, c = self.s, self.s.case
        c.transition("HOLD", s.tick, 40)
        guard = s.actors[GUARD]
        guard.go("INTERCEPT")
        guard.facing = s.player.pos
        self.emit("HOLD", spoken or "尚无佐证，留步盘问。", GUARD, "player", source, did)

    def finish(self, stage, result=None):
        s, c = self.s, self.s.case
        c.transition(stage, s.tick)
        c.result = result or LABELS[stage]
        text = {"RELEASED": "已听取证词，让路。往后切勿再动刀！",
                "DISMISSED": "今日存疑，各自散去吧。"}[stage]
        ev = self.emit(stage, result or text, GUARD, "player")
        s.actors[GUARD].remember(ev, "OUTCOME", result or text, importance=5, case_id=c.id)
        for actor in s.actors.values():
            if actor.id in CORE:
                actor.go("IDLE")
            if c.threat.get("event_id") in actor.memories:
                actor.emotions["alert"] = actor.base[3]
        self.cancel("本案结束")

    def wait_statement(self):
        s, c = self.s, self.s.case
        c.round += 1
        c.extended = False
        c.transition("WAIT", s.tick, 30)
        guard = s.actors[GUARD]
        guard.go("INTERCEPT")
        guard.facing = s.player.pos
        ev = self.emit("WAIT", "刀已入鞘。方才的事，你有何话说？", GUARD, "player")
        if not any(m["kind"] == "SHEATHE" and m["case_id"] == c.id and m["tick"] >= c.threat["tick"]
                   for m in guard.memories.values()):
            guard.remember(ev, "ARRIVAL", "到场时刀已入鞘。", case_id=c.id, importance=4)
        if s.scenario == "counter":
            self.save_checkpoint()

    def decide(self, statement=""):
        s, c = self.s, self.s.case
        c.statement = statement
        c.transition("DECIDING", s.tick)
        self.submit(GUARD, "inquiry", statement)

    def investigate(self):
        s, c = self.s, self.s.case
        g = s.actors[GUARD]
        if not s.active or not c.alerted or g.rescue:
            return
        visible = not s.hidden and near(g.pos, s.player.pos)
        if visible:
            c.last_seen = s.player.pos
        elif c.stage not in ("INTERCEPT", "SEARCH"):
            self.interrupt_round("失去目标")
            c.transition("SEARCH", s.tick)
        if c.stage in ("INTERCEPT", "SEARCH", "CONTROL"):
            if not visible:
                g.go("SEARCH" if c.stage == "SEARCH" else "INTERCEPT", c.last_seen)
                if g.pos == c.last_seen:
                    g.go("SEARCH")
                    if c.deadline is None:
                        c.transition("SEARCH", s.tick, 60)
                        self.emit("SEARCH", "人呢？在这附近找找。", GUARD)
                    elif s.tick >= c.deadline:
                        self.finish("DISMISSED")
                return
            if c.stage == "SEARCH":
                c.transition("INTERCEPT", s.tick)
            preferred = s.player.pos == (12, 14) and g.pos != (14, 14) and c.stage == "INTERCEPT"
            if preferred or dist(g.pos, s.player.pos) > 2:
                dest = approach(g.pos, s.player.pos, preferred=(14, 14), occupied={s.player.pos})
                g.go("INTERCEPT", dest)
                return
            g.go("INTERCEPT")
            g.facing = s.player.pos
            if not s.blade:
                self.wait_statement()
            elif c.stage != "CONTROL":
                c.transition("CONTROL", s.tick)
                self.emit("CONTROL", "站住！先把刀收了，有话好说。", GUARD, "player")
        elif c.stage == "WAIT":
            if s.tick >= c.deadline:
                self.decide()
        elif c.stage == "DECIDING" and GUARD not in self.pending:
            self.submit(GUARD, "inquiry", c.statement)
        elif c.stage == "INQUIRE":
            who = c.target
            if s.tick >= c.deadline or who not in s.actors or not inside(s.actors[who].pos):
                self.progress(c.decision, "未送达")
                self.hold()
                return
            w = s.actors[who]
            if not near(c.approach, w.pos, 2):
                c.approach = self.question_point(who)
            if c.approach is None:
                self.progress(c.decision, "无法接近")
                self.hold()
            elif g.pos != c.approach:
                g.go("INQUIRE", c.approach)
            else:
                c.transition("ANSWER", s.tick)
                c.asked = True
                g.go("INQUIRE")
                g.facing, w.facing = w.pos, g.pos
                self.progress(c.decision, "当面发问 · 已送达")
                origin = next((d["source"] for d in reversed(self.logs) if d["decision_id"] == c.decision), "RULE")
                self.emit("QUESTION", c.question, GUARD, who, origin, c.decision)
        elif c.stage == "ANSWER" and c.target not in self.pending:
            if c.target not in s.actors or not near(g.pos, s.actors[c.target].pos, 2):
                self.hold()
            elif s.actors[c.target].emotions["fear"] > 80:
                self.respond(c.target, False, "RULE")
            elif s.tick >= c.start + 4:
                self.submit(c.target, "witness", c.question)
        elif c.stage == "EVIDENCE" and s.tick >= c.deadline:
            if c.testimony and not s.blade and not s.fire_until:
                self.finish("RELEASED")
            else:
                self.hold()
        elif c.stage == "HOLD":
            if s.tick >= c.deadline:
                self.finish("DISMISSED")
            elif dist(g.pos, s.player.pos) > 2:
                g.go("INTERCEPT", approach(g.pos, s.player.pos))
            else:
                g.go("INTERCEPT")
