"""ROADMAP §3, group A. Score delivered questions, not proposed choices.

From the project root, with backend/requirements.txt installed:

  python scripts/evaluate_semantics.py --sample
  python scripts/evaluate_semantics.py --sample --live --output pair.json
  python scripts/evaluate_semantics.py --output offline.json
  python scripts/evaluate_semantics.py --live --output comparison.json

The default runs the script and rule baselines offline, even with LLM_API_KEY set.
--sample runs one pair per selected group and leaves all other rows unexecuted.
--live adds a model group (up to 4 billable calls with --sample, 60 without).
It uses the same local model configuration as the game.
No retries. Live trials are paced for the shared 20 requests/minute token bucket.
"""

import argparse
import asyncio
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sys
from time import monotonic

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.actors import BOSS, GUARD, SWORD
from backend.decisions import Decisions, PROMPT_VERSION
from backend.world import World


# Frozen baseline v1. A negative clause excludes every actor named within it.
# Otherwise take the first available affirmative mention, breaking ties by ID.
# With no usable mention, try the shopkeeper and then the swordsman, else hold.
RULE_VERSION = "clause-v1"
ALIASES = {
    BOSS: ("掌柜", "店家", "柜里", "账房", "收钱", "收银", "收茶钱", "管账"),
    SWORD: ("剑客", "沈孤鸿", "沈大侠", "佩剑", "带剑", "背剑", "侠客"),
}
NEGATIONS = ("别", "不必", "不要", "不用", "莫", "无需", "不想", "免了")


def rule_branch(text, candidates):
    positive, excluded = [], set()
    for clause in re.split(r"[，。？！；、,.;!?\s]+", text):
        mentions = sorted((clause.index(alias), who) for who, names in ALIASES.items()
                          for alias in names if alias in clause)
        if any(word in clause for word in NEGATIONS):
            excluded.update(who for _, who in mentions)
        else:
            positive.extend(who for _, who in mentions)
    for who in [*positive, BOSS, SWORD]:
        if who in candidates and who not in excluded:
            return "boss" if who == BOSS else "swordsman"
    return "hold"


# These fixed utterances and expected targets never enter the provider prompt together.
PAIRS = (
    ("去问收钱的那位。", "别问收钱的，问问佩剑的。"),
    ("佩剑那位不必问，烦请柜里经手银子的说句话。",
     "柜里那位先别惊动。方才佩剑的在旁，您问他便知。"),
    ("经手这笔茶资的才清楚。先去问他，莫找沈大侠。",
     "我可曾动手，那位戴斗笠的看得明白。问他，收银的就免了。"),
)
REPEATS = 5
PLANNED = len(PAIRS) * REPEATS * 2


class Baseline(Decisions):
    """Use the production executor for both baselines. Label only the rule's own decision."""

    use_rule = False
    rule_request = None

    def submit(self, context):
        if self.use_rule and context["purpose"] == "inquiry":
            branch = rule_branch(context["text"], context["targets"])
            self.rule_request = super().submit({**context, "branch": branch})
            return self.rule_request
        return super().submit(context)

    def poll(self):
        results = super().poll()
        for result in results:
            if result["request_id"] == self.rule_request and result["source"] == "MOCK_LLM":
                result.update(source="RULE", reason=RULE_VERSION)
        return results


def command(world, kind, **data):
    reply, = world.step([(kind, data)])
    if not reply["accepted"]:
        raise RuntimeError(reply["reason"])


def scene(world):
    command(world, "PLAYER_ACTION", action="ACTION_TOSS_SILVER", target_npc_id=BOSS, amount=50)
    command(world, "PLAYER_ACTION", action="ACTION_DRAW_BLADE", mode="draw")
    for _ in range(150):
        if world.s.case.stage == "CONTROL":
            break
        world.step()
    else:
        raise RuntimeError("捕头未能到场")
    command(world, "PLAYER_ACTION", action="ACTION_DRAW_BLADE", mode="sheathe")
    if not world.checkpoint or not all(world.question_point(who) for who in (BOSS, SWORD)):
        raise RuntimeError("未取得双方均可询问的现场 S")
    snapshot = world.snapshot()
    if snapshot["seed"] != 42:
        raise RuntimeError("场景必须使用种子 42")
    return dict(seed=42, map=snapshot["map_version"], tick=world.checkpoint.tick,
                policy=world.policy.digest, case_id=world.checkpoint.case.id)


def plan():
    for repeat in range(REPEATS):
        for i, pair in enumerate(PAIRS):
            order = (1, 0) if (repeat + i) % 2 else (0, 1)
            for side in order:
                yield dict(pair=i + 1, repeat=repeat + 1, text=pair[side], expected=(BOSS, SWORD)[side],
                           status="未执行", attempted=False, hit=False)


async def attempt(world, row, mode):
    world.retry()
    row.update(run_id=world.s.run, status="未通过")
    command(world, "PLAYER_CHAT", target_npc_id=GUARD, text=row["text"])
    timeline = []
    for _ in range(121):
        for event in world.events:
            if event["kind"] in ("INQUIRE", "QUESTION", "TESTIFY", "WITHHOLD", "HOLD", "RELEASED", "DISMISSED"):
                timeline.append(event.copy())
        if not world.s.active:
            break
        if mode == "LLM":
            await asyncio.sleep(0.2)
        world.step()
    decisions = [d.copy() for d in world.logs]
    guard = next((d for d in decisions if d["purpose"] == "inquiry"), {})
    witness = next((d for d in decisions if d["purpose"] == "witness"), {})
    question = next((e for e in timeline if e["kind"] == "QUESTION"
                     and e["decision_id"] == guard.get("decision_id")), None)
    # QUESTION is emitted by World only after the guard has walked into speaking range.
    actual = question["target_npc_id"] if question else None
    attempted = bool(guard.get("attempted")) if mode == "LLM" else bool(guard.get("action"))
    hit = attempted and guard.get("source") == mode and actual == row["expected"]
    row.update(attempted=attempted, hit=hit, status="通过" if hit else "未通过",
               actual=actual, delivered=bool(question), reached=question["position"] if question else None,
               guard_source=guard.get("source"), witness_source=witness.get("source"),
               outcome=world.s.case.result, testimony=world.s.case.testimony,
               trace=timeline, decisions=decisions)
    if world.s.active:
        row["error"] = "截止时尚未结案"


async def run_group(world, mode, sample):
    rows = list(plan())
    next_trial = 0
    for i, row in enumerate(rows):
        if sample and i >= 2:
            break
        if mode == "LLM":
            await asyncio.sleep(max(0, next_trial - monotonic()))
            next_trial = monotonic() + 6.1
        try:
            await attempt(world, row, mode)
        except (RuntimeError, ValueError) as exc:
            row.update(status="未通过", error=str(exc))
    attempted = sum(row["attempted"] for row in rows)
    matched = sum(row["hit"] for row in rows)
    switches = sum(a["hit"] and b["hit"] for a, b in zip(rows[::2], rows[1::2]))
    return dict(planned=PLANNED, attempted=attempted, not_attempted=PLANNED - attempted,
                matches=matched, hit_rate=matched / PLANNED, paired_switches=switches,
                planned_pairs=PLANNED // 2, switch_rate=switches / (PLANNED // 2), rows=rows)


async def evaluate(args):
    live = Decisions() if args.live else None
    if live and live.mode != "LLM":
        raise SystemExit("未启用模型，请检查离线设置及服务端密钥。")
    offline = Baseline(mock_delay=0, offline=True)
    world = World(decisions=offline)
    try:
        report = dict(group="A", date=datetime.now(timezone.utc).isoformat(), scene=scene(world),
                      prompt=PROMPT_VERSION, rule=RULE_VERSION, temperature=0, repeats=REPEATS,
                      model=live.model if live else None,
                      max_calls=(4 if args.sample else PLANNED * 2) if live else 0, status="受限未验证")
        report["MOCK_LLM"] = await run_group(world, "MOCK_LLM", args.sample)
        offline.use_rule = True
        report["RULE"] = await run_group(world, "RULE", args.sample)
        if live:
            world.decisions = live
            report["LLM"] = await run_group(world, "LLM", args.sample)
            report["usage"] = live.stats
            if all(report[k]["attempted"] == PLANNED for k in ("LLM", "MOCK_LLM", "RULE")):
                score = report["LLM"]["paired_switches"]
                passed = score >= 12 and score > report["MOCK_LLM"]["paired_switches"]
                report["status"] = "通过" if passed else "未通过"
                report["exceeds_rule"] = score > report["RULE"]["paired_switches"]
                if not report["exceeds_rule"]:
                    report["note"] = "尚未证明额外推理成本值得。"
        return report
    finally:
        await offline.close()
        if live:
            await live.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--sample", action="store_true", help="only run the first pair in each group")
    parser.add_argument("--live", action="store_true", help="also run the paid model comparison")
    parser.add_argument("--output", type=Path, help="write UTF-8 JSON to this file instead of stdout")
    args = parser.parse_args()
    report = asyncio.run(evaluate(args))
    text = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.write_text(text, encoding="utf-8")
    else:
        sys.stdout.buffer.write(text.encode("utf-8"))


if __name__ == "__main__":
    main()
