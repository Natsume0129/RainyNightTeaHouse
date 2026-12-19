"""Single writer for inputs, cases, checkpoints and presentation state."""
from collections import deque
from copy import deepcopy
from math import dist

from .actors import BOSS, CORE, GUARD, SWORD, WAITER, Case, State, uid
from .decisions import Decisions
from .inquiries import Inquiries
from .policy import Policy
from .society import Society
from .terrain import BEAM, BRAZIER, FLOOR, inside, near, path, xy, zone


def require(condition, message):
    if not condition:
        raise ValueError(message)


class World(Inquiries, Society):
    def __init__(self, decisions=None, policy=None):
        self.decisions = decisions or Decisions()
        self.policy = policy or Policy()
        self.pending = {}
        self.logs = deque(maxlen=50)
        self.traces = deque(maxlen=5)
        self.metrics = {"tick_ms": 0, "interval_ms": 0}
        self.events, self.changes = [], []
        self.reset()

    @property
    def mode(self):
        return "MOCK_LLM" if self.branch != "auto" else self.decisions.mode

    def reset(self, scenario="counter", branch="auto"):
        self.cancel("重置")
        self.branch = branch
        self.s = State(scenario)
        self.index()
        self.checkpoint = None
        self.paused = self.choosing = False
        self.events.clear()
        self.changes.clear()
        self.logs.clear()
        self.traces.clear()

    def save_checkpoint(self):
        self.checkpoint = deepcopy(self.s)

    def retry(self, branch=None):
        require(self.checkpoint, "尚未保存现场，请等捕头到场后收刀")
        self.cancel("恢复现场")
        self.s = deepcopy(self.checkpoint)
        self.s.epoch, self.s.run = uid(), uid()
        self.paused, self.choosing = False, True
        self.branch = branch or self.branch
        self.events.clear()
        self.changes.clear()
        self.logs.clear()

    def emit(self, kind, text, who=None, target=None, source="RULE", decision_id=None):
        s = self.s
        start = s.actors.get(who, s.player).pos
        event = dict(event_id=uid(), tick=s.tick, kind=kind, text=text, npc_id=who,
                     target_npc_id=target, position=xy(start), source=source)
        if decision_id:
            event["decision_id"] = decision_id
        if target:
            event.update(from_position=xy(start), to_position=xy(s.actors.get(target, s.player).pos))
        self.events.append(event)
        return event

    def target(self, data, radius, chat=False):
        s = self.s

        def problem(who):
            if who not in CORE:
                return "请选择一位在场的核心人物"
            a = s.actors[who]
            if dist(a.pos, s.player.pos) > radius:
                return f"请靠近{a.name}至 {radius} 格内"
            if not near(s.player.pos, a.pos, radius):
                return "隔墙不能交谈或递银"
            if a.rescue or a.state in ("REPORT", "FLEE", "EXTINGUISH", "COWER"):
                return f"{a.name}正在忙，请稍候"
            if who in self.pending or (s.active and s.case.stage in ("INQUIRE", "ANSWER", "DECIDING", "EVIDENCE")
                                       and who in (GUARD, s.case.target)):
                return f"{a.name}正在处理上一件事"
            if chat and who == GUARD and s.blade and s.active:
                return "请先收刀，再向捕头陈述"

        who = data.get("target_npc_id")
        if who is None:
            candidates = [(dist(s.player.pos, s.actors[k].pos), k) for k in CORE if not problem(k)]
            require(candidates, f"{radius} 格内没有可以回应的人")
            who = min(candidates)[1]
        require(isinstance(who, str), "交互对象无效")
        error = problem(who)
        require(not error, error)
        return s.actors[who]

    def silver(self, data):
        s = self.s
        require(type(data.get("amount")) is int and data["amount"] == 50, "本次只能掷 50 两")
        a = self.target(data, 5)
        s.player.facing = a.pos
        a.facing = s.player.pos
        release = False
        if a.id == BOSS:
            a.change(s.tick, favor=35, fear=-30)
            text = "王掌柜收下茶钱，五十两银子收讫。"
        elif a.id == SWORD:
            a.change(s.tick, favor=10)
            text = "这杯酒，我领情了。"
        elif a.id == WAITER:
            text = "客官，银子交给掌柜的便是。"
        else:
            release = (s.scenario == "intercept" and s.case.stage == "BRIBE" and
                       self.policy.rules.evaluate_bribe(50))
            if release:
                a.change(s.tick, alert=-60, favor=30)
                text = "这回便让你过去。"
            else:
                a.change(s.tick, anger=40)
                text = "银子拿回去，休想买通我！"
        event = self.emit("SILVER", text, a.id, "player")
        for actor in (a, s.player):
            actor.remember(event, "RECEIPT" if a.id == BOSS else "SILVER", text, importance=5)
        for other in s.actors.values():
            if other != a and near(other.pos, a.pos, 4):
                other.remember(event, "TRANSFER", "看见青衣客向"+a.name+"递银。")
        if release:
            self.finish("RELEASED", "策略放行")

    def blade(self, mode):
        s = self.s
        require(s.scenario == "counter", "拦下盘问预设只演示投银策略")
        require(mode in ("draw", "sheathe"), "请明确拔刀或收刀")
        require((mode == "draw") != s.blade, "刀已出鞘" if s.blade else "刀已入鞘")
        if mode == "draw":
            old = s.case if s.active else None
            self.interrupt_round("再次拔刀")
            c = Case()
            if old:
                c.id, c.revision, c.round = old.id, old.revision+1, old.round
                c.credited = old.credited
                c.alerted, c.last_seen = old.alerted, old.last_seen
                if old.alerted:
                    c.stage = "INTERCEPT"
            s.case, s.blade = c, True
            c.receipt = next((k for k, m in reversed(s.actors[BOSS].memories.items())
                              if m["kind"] == "RECEIPT"), None)
            c.threat = self.emit("DRAW", "青衣客拔刀", "player")
            c.continuous = not s.fire_until and near(s.actors[SWORD].pos, s.player.pos)
            self.observe()
            if c.threat["event_id"] in s.actors[BOSS].memories:
                self.emit("CHAT", "客官有话好说，千万莫动刀！", BOSS, "player")
            if c.threat["event_id"] in s.actors[WAITER].memories:
                self.emit("REPORT_START", "阿福去报官", WAITER)
        else:
            s.blade = False
            c = s.case
            ev = self.emit("SHEATHE", "青衣客收刀", "player")
            for who in CORE:
                a = s.actors[who]
                if near(a.pos, s.player.pos) and not a.rescue:
                    if who == SWORD and c.continuous:
                        c.watched = ev["event_id"]
                        a.remember(ev, "CONTINUOUS", "从拔刀至收刀一直看得清，没见他伤人。",
                                   case_id=c.id, importance=5)
                    else:
                        a.remember(ev, "SHEATHE", "亲眼看见青衣客收刀。", case_id=c.id, importance=4)
            if c.stage == "CONTROL" and near(s.actors[GUARD].pos, s.player.pos, 2) and not s.fire_until:
                self.wait_statement()

    def beam(self, mode):
        s, c = self.s, self.s.case
        require(s.scenario == "counter", "该预设请向捕头投银")
        require(mode in ("up", "down") and (mode == "down") == s.hidden, "房梁位置已变，请重新操作")
        if mode == "up":
            require(zone(s.player.pos) == "hall", "请先走到大堂再上梁")
            self.interrupt_round("跃上房梁")
            if s.active:
                c.continuous = False
                if c.alerted:
                    c.transition("SEARCH", s.tick)
            s.player.pos = BEAM
            s.hidden = True
            s.beam_tick = s.tick + 30
            self.emit("BEAM_UP", "梁上旁观 · 下梁后方可行动", "player")
        else:
            taken = {a.pos for a in s.actors.values()}
            s.player.pos = min(FLOOR-taken, key=lambda p: (dist(BEAM, p), p))
            s.hidden = False
            self.cancel("下梁")
            self.emit("BEAM_DOWN", "梁下有人，已在近旁落地。" if s.player.pos != BEAM else "轻身落地", "player")
        s.player.go("IDLE")

    def ignite(self):
        s, c = self.s, self.s.case
        require(s.scenario == "counter", "该预设请向捕头投银")
        require(s.brazier == "LIT", "火盆已翻倒或熄灭")
        require(zone(s.player.pos) == "hall" and near(s.player.pos, BRAZIER, 4), "请靠近火盆至 4 格内")
        self.interrupt_round("火灾接管")
        if s.active:
            c.continuous, c.watched = False, None
            c.transition("INTERCEPT" if c.alerted else "REPORT", s.tick)
        s.fire_until, s.brazier = s.tick+100, "OVERTURNED_FIRE"
        self.emit("FIRE", "火盆翻倒！快去井边取水！", "player")
        self.evacuate()

    def chat(self, data):
        s, c = self.s, self.s.case
        text = data.get("text")
        require(isinstance(text, str) and 1 <= len(text.strip()) <= 120, "请说 1 至 120 字")
        require(s.tick-s.last_chat >= 8, "话说得太快，请稍候")
        target = self.target(data, 6, chat=True)
        statement = s.active and target.id == GUARD and c.stage == "WAIT"
        require(not self.choosing or statement, "请向雷捕头陈述，或选择保持沉默")
        s.last_chat = s.tick
        s.player.facing = target.pos
        # Preserve negation and attribution. This private excerpt never enters events or replays.
        event = dict(event_id=uid(), tick=s.tick, position=xy(s.player.pos))
        excerpt = text.strip()
        summary = "「" + excerpt[:40] + ("…" if len(excerpt) > 40 else "") + "」"
        if statement:
            target.remember(event, "PLAYER_CLAIM", summary, source="PLAYER", provider="player",
                            origin="player", case_id=c.id, importance=4)
            self.choosing = False
            self.decide(text.strip())
        else:
            self.submit(target.id, "chat", text.strip())
            target.remember(event, "CONVERSATION", summary, source="PLAYER", provider="player",
                            origin="player", case_id=c.id if c else None, importance=1)

    def input(self, kind, data):
        s, c = self.s, self.s.case
        require(not self.paused, "演示已暂停，请先恢复时钟")
        require(not self.choosing or kind in ("PLAYER_CHAT", "SCENARIO_SILENCE"), "恢复现场后请先陈述或保持沉默")
        action = data.get("action")
        if s.hidden:
            require(kind == "PLAYER_ACTION" and action == "ACTION_LEAP_BEAM" and data.get("mode") == "down",
                    "梁上只能旁观，请先下梁")
        before = len(self.events)
        if kind == "PLAYER_MOVE":
            p = data.get("target_x"), data.get("target_y")
            require(all(type(coord) is int for coord in p) and p in FLOOR, "这里有障碍，无法落脚")
            require(path(s.player.pos, p) is not None, "没有可走的路线")
            s.player.go("PATROL", p)
        elif kind == "PLAYER_ACTION":
            if action == "ACTION_DRAW_BLADE":
                self.blade(data.get("mode"))
            elif action == "ACTION_TOSS_SILVER":
                self.silver(data)
            elif action == "ACTION_LEAP_BEAM":
                self.beam(data.get("mode"))
            elif action == "ACTION_KICK_BRAZIER":
                self.ignite()
            else:
                raise ValueError("未知动作")
        elif kind == "PLAYER_CHAT":
            self.chat(data)
        elif kind == "STATEMENT_STARTED":
            require(c and c.stage == "WAIT" and data.get("case_id") == c.id and data.get("round") == c.round,
                    "陈述轮次已结束")
            if not c.extended and s.tick <= c.deadline:
                c.extended, c.deadline = True, c.start+100
        elif kind == "SCENARIO_SILENCE":
            require(self.choosing, "当前不在现场选择中")
            self.choosing = False
            c.start, c.deadline = s.tick, s.tick+30
        else:
            raise ValueError("未知指令")
        s.last_input = s.tick
        return self.events[before]["event_id"] if len(self.events) > before else None

    def step(self, commands=()):
        self.events.clear()
        self.changes.clear()
        s = self.s
        s.grid.comparisons = 0
        if not self.paused and not self.choosing:
            s.tick += 1
        results = []
        for kind, payload in commands:
            try:
                event_id = self.input(kind, payload)
                results.append(dict(accepted=True, reason="", event_id=event_id))
            except ValueError as exc:
                results.append(dict(accepted=False, reason=str(exc)))
        if self.paused or self.choosing:
            return results

        self.evacuate()
        self.observe()
        self.report()
        self.spread()
        self.board()
        if s.active and s.case.stage in ("WAIT", "DECIDING", "INQUIRE", "ANSWER", "EVIDENCE", "HOLD") and (
                s.hidden or not near(s.actors[GUARD].pos, s.player.pos)):
            self.interrupt_round("失去目标")
            s.case.transition("SEARCH", s.tick)
        self.consume()
        if not s.fire_until:
            self.investigate()
        elif s.active and s.case.alerted and not s.actors[GUARD].rescue:
            s.actors[GUARD].go("INTERCEPT", s.case.last_seen)
        self.ambient()
        s.player.move()
        for a in s.actors.values():
            a.move()
        self.index()
        if s.fire_until:
            self.evacuate()
        if s.active and s.blade and not near(s.actors[SWORD].pos, s.player.pos):
            s.case.continuous = False
        if s.fire_until or s.blade or s.active or (s.case and s.case.stage == "BRIBE") or any(
                a.emotions["alert"] >= 75 for a in s.actors.values()):
            s.tense_until = s.tick+40
        return results

    def inspector(self, who):
        actor = self.s.actors[who]
        return dict(npc=actor.public(self.s.tick), goal=actor.goal, trust=actor.trust.copy(),
                    memories=self.retrieve(actor, "inspect"),
                    decisions=[d for d in reversed(self.logs) if d["npc_id"] == who])

    def snapshot(self):
        s, p = self.s, self.s.player
        return dict(tick=s.tick, world_epoch=s.epoch, run_id=s.run, map_version="1.2", seed=42,
                    player=dict(position=xy(p.pos), facing=xy(p.facing), blade=s.blade, hidden=s.hidden,
                                moving=p.moving or bool(p.route), destination=xy(p.route[-1]) if p.route else None),
                    npcs=[a.public(s.tick) for a in s.actors.values()], case=s.case.public(s.tick) if s.case else None,
                    objects={"brazier": s.brazier}, music="tense" if s.tense_until > s.tick else "calm",
                    rumors=s.rumors, mode=self.mode, scenario=s.scenario, branch=self.branch,
                    provider=self.decisions.provider, model=self.decisions.model,
                    paused=self.paused, choosing=self.choosing, can_retry=self.checkpoint is not None,
                    stress=s.stress, policy_version=self.policy.version, threshold=self.policy.threshold,
                    metrics={**self.metrics, **self.decisions.stats, "comparisons": s.grid.comparisons},
                    replays=[t["meta"].copy() for t in reversed(self.traces)])

    def record(self, snapshot):
        s, c = self.s, self.s.case
        if not c or self.paused or s.stress != "off":
            return
        if not self.traces or (self.traces[-1]["meta"]["run_id"], self.traces[-1]["meta"]["case_id"]) != (s.run, c.id):
            self.traces.append(dict(meta=dict(run_id=s.run, case_id=c.id, label="进行中"),
                                    frames=[], decisions=[], closed=False))
        trace = self.traces[-1]
        if trace["closed"] or self.choosing and trace["frames"]:
            return
        frame = dict(world=dict(snapshot, replays=[], control=False, admin=False), events=self.events.copy())
        # A long standoff needs keyframes, not an unbounded buffer of identical poses.
        frames = trace["frames"]
        if len(frames) < 600 or self.events or c.result:
            frames.append(frame)
        if len(frames) > 900:
            del frames[1:301]
        trace["meta"]["label"] = c.result or snapshot["case"]["label"]
        trace["decisions"] = [d.copy() for d in self.logs if d["case_id"] == c.id]
        trace["closed"] = bool(c.result)
