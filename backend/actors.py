"""Actor data and the per-run state that can be restored at the statement checkpoint."""
from dataclasses import dataclass, field
from random import Random
from uuid import uuid4

from .neighborhood import ROUTINES, TABLES
from .terrain import Grid, Point, path, xy

BOSS, WAITER, SWORD, GUARD = "npc_boss", "npc_waiter", "npc_swordsman", "npc_guard"
CORE = {
    BOSS: ("王掌柜", (12, 11), (15, 5, 55, 20), "保住店面和生意，怕报复也看重回头客。"),
    WAITER: ("阿福", (14, 16), (10, 5, 60, 15), "护店，找人平事，失火先救店。"),
    SWORD: ("沈孤鸿", (15, 15), (0, 10, 45, 35), "护住旁人，只为亲眼所见作证。"),
    GUARD: ("雷捕头", (14, 32), (0, 10, 40, 50), "控制现场，依据报案、陈述与所见核实事实。"),
}
TRUST = {BOSS: {WAITER: 75}, WAITER: {BOSS: 85}, GUARD: {WAITER: 60}}
EMOTIONS = ("fear", "anger", "favor", "alert")
IDLE_NEWS = ["汴河水涨，明早渡船迟半个时辰。", "州桥新到一批春茶，茶客都说清香。", "马行街的灯市，今夜因雨早收。"]
LABELS = {
    "REPORT": "街上尚未接报", "INTERCEPT": "捕头赶来", "CONTROL": "拦下盘问",
    "WAIT": "等待查问", "DECIDING": "权衡证言", "INQUIRE": "走近证人", "ANSWER": "等待证人回应",
    "HOLD": "尚无佐证，留步盘问", "RELEASED": "已听取证词，让路", "DISMISSED": "存疑散去",
    "SEARCH": "搜寻青衣客", "BRIBE": "拦下盘问", "EVIDENCE": "听取证人回应",
}


def uid():
    return uuid4().hex[:12]


@dataclass
class Actor:
    id: str
    name: str
    home: Point
    base: tuple = (10, 0, 50, 10)
    goal: str = ""
    state: str = "IDLE"
    facing: Point = (12, 14)
    route: tuple[Point, ...] = ()
    credit: int = 0
    memories: dict = field(default_factory=dict)
    stimulated: int = 0
    rescue: str = ""
    pose: str = "normal"
    pose_until: int = 0
    moving: bool = False
    rest_until: int = 0
    next_stop: int = 1

    def __post_init__(self):
        self.pos = self.home
        self.emotions = dict(zip(EMOTIONS, self.base))
        self.trust = {k: TRUST.get(self.id, {}).get(k, 50) for k in CORE if k != self.id} if self.id in CORE else {}

    def change(self, tick, **deltas):
        for k, v in deltas.items():
            self.emotions[k] = max(0, min(100, self.emotions[k]+v))
        if any(deltas.values()):
            self.stimulated = tick

    def decay(self, tick):
        if (tick-self.stimulated) % 25 == 0 and tick > self.stimulated:
            for k, base in zip(EMOTIONS, self.base):
                if k != "favor":
                    self.emotions[k] = min(max(base, self.emotions[k]-2), self.emotions[k]+2)

    def go(self, state, dest=None):
        self.state = state
        if dest is None or dest == self.pos:
            self.route = ()
        elif not self.route or self.route[-1] != dest:
            self.route = path(self.pos, dest) or ()

    def move(self):
        self.moving = False
        if not self.route:
            self.credit = 0
            return
        self.credit += 4 if self.id in (WAITER, GUARD) else 3 if self.id in CORE or self.id == "player" else 2
        if self.credit >= 5:
            self.credit -= 5
            prev, self.pos = self.pos, self.route[0]
            self.route = self.route[1:]
            self.moving = True
            self.facing = self.route[0] if self.route else (2*self.pos[0]-prev[0], 2*self.pos[1]-prev[1])

    def public(self, tick):
        pose = {"COWER": "cower", "COMBAT": "block", "REPORT": "run", "FLEE": "run"}.get(
            self.state, self.pose if tick < self.pose_until else "normal")
        return dict(npc_id=self.id, name=self.name, tier="core" if self.id in CORE else "crowd",
                    position=xy(self.pos), fsm_state=self.state, emotions=self.emotions.copy(),
                    facing=xy(self.facing), pose=pose, moving=self.moving or bool(self.route))

    def remember(self, event, kind, text, *, source="DIRECT", provider=None, confidence=1.0,
                 hops=0, origin=None, importance=2, case_id=None):
        eid = event["event_id"]
        prev = self.memories.get(eid)
        if prev and prev["confidence"] >= confidence:
            return False
        self.memories[eid] = dict(memory_id=f"{self.id}.{eid}", event_id=eid, kind=kind,
                                  text=text, tick=event["tick"], position=event["position"],
                                  source=source, provider=provider, confidence=confidence,
                                  hops=hops, origin=origin or self.id, importance=importance, case_id=case_id)
        if len(self.memories) > 32:
            protected = {next((k for k, v in reversed(self.memories.items()) if v["kind"] == kind), None)
                         for kind in ("RECEIPT", "OUTCOME", "CONTINUOUS", "VIOLENCE_THREAT")}
            victim = min((k for k in self.memories if k not in protected),
                         key=lambda k: (self.memories[k]["importance"], self.memories[k]["tick"]))
            del self.memories[victim]
        return True


@dataclass
class Case:
    id: str = field(default_factory=uid)
    stage: str = "REPORT"
    revision: int = 0
    round: int = 0
    deadline: int | None = None
    start: int = 0
    extended: bool = False
    target: str | None = None
    topic: str | None = None
    asked: bool = False
    testimony: bool = False
    credited: set = field(default_factory=set)
    reported: bool = False
    alerted: bool = False
    continuous: bool = False
    receipt: str | None = None
    watched: str | None = None
    threat: dict = field(default_factory=dict)
    last_seen: Point | None = None
    approach: Point | None = None
    decision: str | None = None
    statement: str = ""
    question: str = ""
    result: str | None = None
    recipients: dict = field(default_factory=dict)

    def transition(self, stage, tick, duration=None):
        self.stage = stage
        self.revision += 1
        self.start = tick
        self.deadline = tick+duration if duration else None

    def public(self, tick):
        return dict(case_id=self.id, stage=self.stage, case_revision=self.revision, round=self.round,
                    target_npc_id=self.target, topic=self.topic, asked=self.asked, testimony=self.testimony,
                    remaining=max(0, (self.deadline-tick)/5) if self.deadline is not None else None,
                    extended=self.extended, label=self.result or LABELS[self.stage], result=self.result,
                    reported=self.reported)


class State:
    def __init__(self, scenario="counter"):
        self.tick = 0
        self.epoch, self.run = uid(), uid()
        self.rng = Random(42)
        self.street_rng = Random(42)
        self.next_talk = 34
        self.table_turn = 0
        self.scenario = scenario
        self.player = Actor("player", "青衣客", (12, 14), facing=(12, 11))
        self.blade = self.hidden = False
        self.last_input = self.last_chat = -100
        self.case = None
        self.actors = {i: Actor(i, *spec) for i, spec in CORE.items()}
        self.grid = Grid()
        for i, stops in enumerate(ROUTINES):
            self.add_crowd(i, stops[0])
        if scenario == "intercept":
            self.actors[GUARD].pos = (14, 14)
            self.actors[GUARD].state = "INTERCEPT"
            self.case = Case(stage="BRIBE")
        self.fire_until = None
        self.brazier = "LIT"
        self.stress = "off"
        self.rumors = IDLE_NEWS.copy()
        self.tense_until = 0
        self.beam_tick = 0
        self.last_action = None
        self.history = []
        self.news = {}

    def add_crowd(self, i, p):
        key = f"crowd_{i:03d}"
        guest = Actor(key, ("书生", "行商", "茶客")[i % 3], p)
        if i < 8:
            guest.facing = TABLES[i // 2]
            guest.rest_until = 38 + (i * 31) % 71
        else:
            guest.rest_until = self.tick + self.street_rng.randint(2, 19)
        self.actors[key] = guest

    @property
    def active(self):
        return self.case is not None and not self.case.result and self.case.stage != "BRIBE"
