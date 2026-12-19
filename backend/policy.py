"""Stage trusted local policy code off the game loop, then publish at a tick boundary."""

from dataclasses import dataclass
from hashlib import sha256
import inspect
from pathlib import Path
from types import ModuleType


@dataclass(frozen=True)
class Candidate:
    rules: ModuleType
    digest: str


class _InvalidPolicy(ValueError):
    pass


def _validate(rules: ModuleType) -> None:
    threshold = getattr(rules, "GUARD_BRIBE_THRESHOLD", None)
    if type(threshold) is not int or not 0 <= threshold <= 1_000_000_000:
        raise _InvalidPolicy("GUARD_BRIBE_THRESHOLD 必须是 0 至 10 亿之间的整数")
    # Every argument is a scalar. No test or live call passes a mutable world object.
    probes = {
        "evaluate_bribe": (("amount",), [(0,), (50,), (threshold,), (threshold + 1,)]),
        "get_gossip_probability": (("npc_id",), [("npc_waiter",), ("crowd_01",)]),
        "on_receive_gossip": (("confidence",), [(0.4,), (0.6,), (0.8,), (1.0,)]),
        "arbitrate_fsm_override": (
            ("npc_id", "fear", "anger", "threat"),
            [("npc_boss", 81, 5, False), ("npc_swordsman", 0, 95, True),
             ("npc_guard", 0, 95, False), ("crowd_01", 81, 0, True)],
        ),
    }
    for name, (parameters, samples) in probes.items():
        fn = getattr(rules, name, None)
        if not inspect.isfunction(fn) or inspect.iscoroutinefunction(fn):
            raise _InvalidPolicy(f"{name} 必须是同步函数")
        args = inspect.signature(fn).parameters
        if tuple(args) != parameters or any(
            arg.kind != inspect.Parameter.POSITIONAL_OR_KEYWORD or arg.default != inspect.Parameter.empty
            for arg in args.values()
        ):
            raise _InvalidPolicy(f"{name} 参数应为 {', '.join(parameters)}")
        for sample in samples:
            result = fn(*sample)
            if name == "evaluate_bribe":
                valid = type(result) is bool and result == (sample[0] >= threshold)
            elif name == "get_gossip_probability":
                valid = type(result) in (int, float) and 0 <= result <= 1
            elif name == "on_receive_gossip":
                valid = type(result) is int and 0 <= result <= 100
            else:
                valid = result in (None, "COWER", "FLEE", "COMBAT", "INTERCEPT")
            if not valid:
                raise _InvalidPolicy(f"{name} 返回值校验失败")


class Policy:
    def __init__(self, path: Path = Path(__file__).parent / "policies" / "npc_rules.py"):
        self.path = path
        self._current = self.prepare()
        self.version = 1

    @property
    def rules(self) -> ModuleType:
        return self._current.rules

    @property
    def threshold(self) -> int:
        return self.rules.GUARD_BRIBE_THRESHOLD

    @property
    def digest(self) -> str:
        return self._current.digest

    def prepare(self) -> Candidate:
        """Only the configured file is executable. A new module isolates state, not untrusted code."""
        try:
            code = self.path.read_bytes()
            digest = sha256(code).hexdigest()
            current = getattr(self, "_current", None)
            if current and digest == current.digest:
                return current
            module = ModuleType("npc_rules")
            exec(compile(code, self.path.name, "exec", dont_inherit=True), module.__dict__)
        except SyntaxError as exc:
            raise ValueError(f"策略语法错误，第 {exc.lineno} 行") from None
        except (Exception, SystemExit) as exc:
            raise ValueError(f"策略加载失败（{type(exc).__name__}）") from None
        try:
            _validate(module)
        except _InvalidPolicy:
            raise
        except (Exception, SystemExit) as exc:
            # Never echo source, paths or exception text raised by candidate code.
            raise ValueError(f"策略自检失败（{type(exc).__name__}）") from None
        return Candidate(module, digest)

    def install(self, candidate: Candidate) -> bool:
        if candidate.digest == self.digest:
            return False
        self._current = candidate
        self.version += 1
        return True
