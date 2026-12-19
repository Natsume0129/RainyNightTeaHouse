"""Small deterministic smoke run, using player commands and no external requests."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.actors import BOSS, GUARD, SWORD, WAITER
from backend.decisions import Decisions
from backend.world import World


def run(paid):
    w = World(Decisions(mock_delay=0, offline=True))
    s = w.s
    log = []

    def drive(kind=None, **data):
        results = w.step([(kind, data)] if kind else [])
        if results:
            assert results[0]["accepted"], results
            log.append([s.tick, "INPUT", data.get("mode") or data.get("action") or kind])
        for e in w.events:
            if e["kind"] not in ("GOSSIP", "RUMOR_BOARD"):
                log.append([s.tick, e["kind"], e["npc_id"], e["text"], e["source"]])

    def until(stage):
        for _ in range(120):
            if s.case.stage == stage:
                return
            drive()
        raise AssertionError((stage, s.case.stage, s.actors[GUARD].pos, log))

    if paid:
        drive("PLAYER_ACTION", action="ACTION_TOSS_SILVER", amount=50, target_npc_id=BOSS)
        assert not s.actors[GUARD].memories
    drive("PLAYER_ACTION", action="ACTION_DRAW_BLADE", mode="draw")
    assert [s.actors[k].state for k in (BOSS, SWORD, WAITER)] == ["COWER", "COMBAT", "REPORT"]
    assert s.actors[BOSS].emotions["fear"] == (45 if paid else 60)
    assert s.actors[SWORD].emotions["anger"] == 60
    until("CONTROL")
    assert s.case.reported and s.actors[GUARD].pos == (14, 14)
    drive("PLAYER_ACTION", action="ACTION_DRAW_BLADE", mode="sheathe")
    assert s.case.stage == "WAIT"
    if paid:
        drive("PLAYER_CHAT", text="钱早交给柜里了，劳烦问问收钱的人。", target_npc_id=GUARD)
    until("ANSWER")
    assert s.actors[GUARD].pos == (12, 13)
    assert not any(m["kind"] == "RECEIPT" for m in s.actors[GUARD].memories.values())
    until("RELEASED" if paid else "DISMISSED")
    assert s.case.testimony is paid
    assert len([d for d in w.logs if d["purpose"] == "inquiry"]) == 1
    return dict(paid=paid, final=s.case.stage, last_input_tick=s.last_input, events=log)


if __name__ == "__main__":
    print(json.dumps(dict(seed=42, protocol="1.2", mode="MOCK_LLM", mock_delay_ms=0,
                          runs=[run(True), run(False)]), ensure_ascii=False, indent=2))
