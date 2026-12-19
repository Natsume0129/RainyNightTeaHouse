"""清风茶馆的本地策略。仅使用参数与常量，变更后在天机中重载。"""

GUARD_BRIBE_THRESHOLD = 999999


def evaluate_bribe(amount: int) -> bool:
    return amount >= GUARD_BRIBE_THRESHOLD


def get_gossip_probability(npc_id: str) -> float:
    return 1.0 if npc_id == "npc_waiter" else 0.35


def on_receive_gossip(confidence: float) -> int:
    """捕头第一次听到可信报案时增加的警觉。案件去重由世界处理。"""
    return 50 if confidence >= 0.6 else 0


def arbitrate_fsm_override(npc_id: str, fear: int, anger: int, threat: bool) -> str | None:
    """仅处理情绪阈值。火警、直接目击及案件的优先级由世界裁决。"""
    if fear > 80:
        return "COWER" if npc_id == "npc_boss" else "FLEE"
    if threat and anger > 85 and npc_id in ("npc_swordsman", "npc_guard"):
        return "COMBAT" if npc_id == "npc_swordsman" else "INTERCEPT"
    return None
