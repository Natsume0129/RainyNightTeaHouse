"""FastAPI transport. Commands are committed by the 5 Hz simulation loop."""
import asyncio
from contextlib import asynccontextmanager, suppress
import hmac
from ipaddress import ip_address
import logging
import os
from pathlib import Path
from time import monotonic, time
from typing import Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .world import World
from .story_store import StaleSave, StoryStore
from .story_chat import ask_actor

logger = logging.getLogger("uvicorn.error")
TOKEN = os.getenv("ADMIN_TOKEN", "")
LOCAL_PROXY = os.getenv("TRUST_LOCAL_PROXY", "") == "1"
Branch = Literal["auto", "offline", "boss", "swordsman", "hold", "withhold"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Envelope(Model):
    type: str
    seq: int = Field(ge=0)
    ts: int
    world_epoch: str
    payload: dict


class Scenario(Model):
    scenario: Literal["counter", "intercept", "retry"]
    branch: Branch | None = None


class BranchInput(Model):
    branch: Branch


class Pause(Model):
    paused: bool


class Stress(Model):
    mode: Literal["spread", "hotspot", "off"]


def local(host):
    if host == "localhost":
        return True
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


def same_origin(conn):
    origin = conn.headers.get("origin")
    return not origin or urlsplit(origin).netloc.lower() == conn.headers.get("host", "").lower()


def authorized(conn):
    if not same_origin(conn):
        return False
    if TOKEN:
        auth = conn.headers.get("authorization", "")
        key = auth[7:] if auth.startswith("Bearer ") else ""
        if isinstance(conn, WebSocket):
            key = conn.query_params.get("token", key)
        return hmac.compare_digest(key.encode(), TOKEN.encode())
    return local(conn.url.hostname) and (LOCAL_PROXY or local(conn.client.host))


def check_admin(request: Request):
    if not authorized(request):
        raise HTTPException(403, "此操作仅限演示者")


def delta(previous, snapshot):
    """Send only changed fields. A change of population carries a fresh roster."""
    changes = {k: v for k, v in snapshot.items() if k != "npcs" and previous.get(k) != v}
    changes.update(tick=snapshot["tick"], base_tick=previous["tick"])
    old, new = previous["npcs"], snapshot["npcs"]
    if len(old) != len(new):
        changes["npcs"] = new
        return changes
    patches = {}
    for before, after in zip(old, new):
        if before["npc_id"] != after["npc_id"]:
            changes["npcs"] = new
            return changes
        if before != after:
            patches[after["npc_id"]] = {k: v for k, v in after.items() if v != before.get(k)}
    if patches:
        changes["npc_changes"] = patches
    return changes


class Peer:
    def __init__(self, ws, admin):
        self.ws, self.admin = ws, admin
        self.seq = 0
        self.received = -1
        self.base = None
        self.sync = True
        self.queue = asyncio.Queue(maxsize=16)

    def put(self, messages, snapshot, control):
        # A slow socket never blocks the simulation. Drop its backlog and mark the gap.
        gap = self.queue.full()
        if gap:
            while not self.queue.empty():
                self.queue.get_nowait()
        if gap or self.sync or self.base is None:
            messages = [("SNAPSHOT", dict(snapshot, control=control, admin=self.admin, event_gap=gap))]
        self.sync = False
        self.base = snapshot["tick"]
        self.queue.put_nowait((snapshot["world_epoch"], messages))

    async def writer(self):
        while True:
            epoch, messages = await self.queue.get()
            for name, payload in messages:
                self.seq += 1
                await self.ws.send_json(dict(type=name, seq=self.seq, ts=int(time()*1000),
                                             world_epoch=epoch, payload=payload))


class Server:
    def __init__(self):
        self.world = World()
        self.peers = set()
        self.controller = None
        self.commands = []
        self.admin = asyncio.Queue(maxsize=32)
        self.snapshot = self.world.snapshot()

    async def manage(self, action, data=None):
        answer = asyncio.get_running_loop().create_future()
        try:
            self.admin.put_nowait((action, data, answer))
        except asyncio.QueueFull:
            raise HTTPException(429, "管理请求过多") from None
        return await answer

    def apply_admin(self, action, data):
        w = self.world
        if action == "reset":
            w.reset(branch=w.branch)
        elif action == "scenario":
            if data.scenario == "retry":
                w.retry(data.branch)
            else:
                w.reset(data.scenario, data.branch or w.branch)
        elif action == "pause":
            if data.paused and w.s.stress != "off":
                raise ValueError("压测期间无法暂停")
            if data.paused:
                w.cancel("暂停时钟")
            w.paused = data.paused
        elif action == "stress":
            w.set_stress(data.mode)
        elif action == "branch":
            if w.pending or w.s.active and w.s.case.stage in ("DECIDING", "INQUIRE", "ANSWER", "EVIDENCE"):
                raise ValueError("请等当前问答结束再切换分支")
            w.branch = data.branch
        elif action == "reload":
            changed = w.policy.install(data)
            if changed:
                w.cancel("策略更新")
            return dict(changed=changed, version=w.policy.version, threshold=w.policy.threshold,
                        digest=w.policy.digest)
        return dict(ok=True, world_epoch=w.s.epoch, run_id=w.s.run, count=len(w.s.actors),
                    paused=w.paused, mode=w.s.stress, branch=w.branch)

    def frame(self):
        w = self.world
        while not self.admin.empty():
            action, data, answer = self.admin.get_nowait()
            if answer.cancelled():
                continue
            try:
                answer.set_result(self.apply_admin(action, data))
            except ValueError as exc:
                answer.set_exception(HTTPException(400, str(exc)))
        old = self.snapshot
        switched = old["world_epoch"] != w.s.epoch
        commands, self.commands = self.commands, []
        valid = []
        replies = {}
        for peer, msg in commands:
            reason = None
            if peer is not self.controller:
                reason = "旁观模式，当前茶馆已有操作者"
            elif msg.world_epoch != w.s.epoch:
                reason = "现场已经改变，旧操作已取消"
            if reason:
                replies.setdefault(peer, []).append(("INPUT_RESULT", dict(seq=msg.seq, accepted=False, reason=reason)))
            else:
                valid.append((peer, msg))
        results = w.step((msg.type, msg.payload) for _, msg in valid)
        for (peer, msg), result in zip(valid, results):
            replies.setdefault(peer, []).append(("INPUT_RESULT", dict(seq=msg.seq, **result)))
        snapshot = w.snapshot()
        w.record(snapshot)
        self.snapshot = snapshot
        if not self.peers:
            return
        diff = delta(old, snapshot)
        events = []
        for e in w.events:
            if e["kind"] == "RUMOR_BOARD":
                events.append(("RUMOR_BOARD_UPDATE", dict(rumors=w.s.rumors)))
            elif e["kind"] in ("CHAT", "QUESTION", "TESTIFY", "WITHHOLD"):
                events.append(("DIALOGUE_EVENT", e))
            else:
                events.append(("WORLD_EVENT", e))
        for peer in self.peers:
            if switched or peer.base != old["tick"]:
                peer.sync = True
            messages = [("DELTA_TICK", diff), *replies.get(peer, []), *events]
            if peer.admin:
                messages.extend(("DECISION_LOG", d) for d in w.changes)
            peer.put(messages, snapshot, peer is self.controller)

    async def loop(self):
        last = monotonic()
        deadline = last
        while True:
            start = monotonic()
            self.frame()
            spent = monotonic() - start
            self.world.metrics = dict(tick_ms=round(spent*1000, 3), interval_ms=round((start-last)*1000, 2))
            last = start
            deadline += .2
            if deadline < monotonic():
                deadline = monotonic() + .2
            await asyncio.sleep(max(0, deadline-monotonic()))

    async def watch(self):
        observed = self.world.policy.digest
        while True:
            await asyncio.sleep(1)
            try:
                candidate = await asyncio.to_thread(self.world.policy.prepare)
                if candidate.digest != observed:
                    await self.manage("reload", candidate)
                    observed = candidate.digest
            except (ValueError, OSError, HTTPException) as exc:
                logger.warning("策略未切换：%s", exc)


@asynccontextmanager
async def lifespan(app):
    app.state.server = server = Server()
    app.state.books = StoryStore()
    jobs = [asyncio.create_task(server.loop())]
    if os.getenv("WATCH_POLICY") == "1":
        jobs.append(asyncio.create_task(server.watch()))
    try:
        yield
    finally:
        for job in jobs:
            job.cancel()
        await asyncio.gather(*jobs, return_exceptions=True)
        await server.world.decisions.close()


app = FastAPI(title="清风茶馆", lifespan=lifespan)
admin = APIRouter(prefix="/admin", dependencies=[Depends(check_admin)])


@app.get("/health")
async def health():
    server = app.state.server
    w = server.world
    return dict(ready=True, mode=w.mode, protocol="1.2", provider=w.decisions.provider, model=w.decisions.model)


@app.websocket("/ws/world")
async def connect(ws: WebSocket):
    if not same_origin(ws):
        return await ws.close(code=1008)
    await ws.accept()
    server = app.state.server
    peer = Peer(ws, authorized(ws))
    server.peers.add(peer)
    if peer.admin and server.controller is None:
        server.controller = peer
    peer.put([], server.snapshot, peer is server.controller)
    writer = asyncio.create_task(peer.writer())
    try:
        while True:
            raw = await ws.receive_text()
            if len(raw) > 4096:
                await ws.close(code=1009)
                break
            try:
                msg = Envelope.model_validate_json(raw)
            except ValidationError:
                await ws.close(code=1008, reason="消息格式错误")
                break
            if msg.seq <= peer.received:
                continue
            peer.received = msg.seq
            if msg.type == "REQUEST_SNAPSHOT":
                peer.sync = True
            elif len(server.commands) < 128:
                server.commands.append((peer, msg))
            else:
                await ws.close(code=1013, reason="指令过多，请重连")
                break
    except WebSocketDisconnect:
        pass
    finally:
        server.peers.discard(peer)
        if server.controller is peer:
            server.controller = next((p for p in server.peers if p.admin), None)
            if server.controller:
                server.controller.sync = True
        writer.cancel()
        with suppress(asyncio.CancelledError, WebSocketDisconnect, RuntimeError, OSError):
            await writer


class StoryCommand(Model):
    type: str = Field(min_length=1, max_length=20)
    payload: dict = Field(default_factory=dict)
    version: str | None = None


class Question(Model):
    version: str
    text: str = Field(min_length=1, max_length=120)
    online: bool = False


async def story_response(command=None):
    world = app.state.server.world
    try:
        args = (command.type, command.payload, command.version) if command else ()
        result = await asyncio.to_thread(app.state.books.request, *args)
    except StaleSave as exc:
        raise HTTPException(409, str(exc)) from None
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from None
    enabled = world.mode == "LLM"
    result["profile"].update(provider=world.decisions.provider if enabled else None,
                             model=world.decisions.model if enabled else None)
    return result


@admin.get("/story")
async def story_read():
    return await story_response()


@admin.post("/story")
async def story_command(command: StoryCommand):
    return await story_response(command)


@admin.post("/story/ask")
async def story_question(q: Question):
    result = await story_response()
    s = result["state"]
    if not s or s["version"] != q.version or s["phase"] != "dialogue" or not s["who"]:
        raise HTTPException(409, "此刻无人可问，请回到对话。")
    if not q.text.strip():
        raise HTTPException(400, "写下你想问的话。")
    w = app.state.server.world
    return await ask_actor(w.decisions, s, q.text.strip(), q.online and w.mode == "LLM")


@admin.post("/reset")
async def reset():
    return await app.state.server.manage("reset")


@admin.post("/scenario")
async def scenario(data: Scenario):
    return await app.state.server.manage("scenario", data)


@admin.post("/pause")
async def pause(data: Pause):
    return await app.state.server.manage("pause", data)


@admin.post("/stress")
async def stress(data: Stress):
    return await app.state.server.manage("stress", data)


@admin.post("/branch")
async def branch(data: BranchInput):
    return await app.state.server.manage("branch", data)


@admin.post("/reload")
async def reload_policy():
    server = app.state.server
    try:
        candidate = await asyncio.to_thread(server.world.policy.prepare)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from None
    return await server.manage("reload", candidate)


@admin.get("/inspector/{npc_id}")
async def inspector(npc_id: str):
    w = app.state.server.world
    if npc_id not in w.s.actors:
        raise HTTPException(404, "茶馆里没有这位客人")
    return w.inspector(npc_id)


@admin.get("/replay/{run_id}/{case_id}")
async def replay(run_id: str, case_id: str):
    for trace in app.state.server.world.traces:
        meta = trace["meta"]
        if meta["run_id"] == run_id and meta["case_id"] == case_id:
            return dict(frames=trace["frames"], decisions=trace["decisions"])
    raise HTTPException(404, "该案已不在最近五次演示中")


app.include_router(admin)

# A local production build needs just one process. Compose serves the same files via nginx.
dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
