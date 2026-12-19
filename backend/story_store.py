"""Atomic local campaign saves. Slot 0 is the active game, 1–3 are player bookmarks."""
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
from uuid import uuid4

from .story import ENDINGS, NIGHTS, act, new_game, night, present, require

ACHIEVEMENTS = (
    ("first", "纸船入水", "找到第一件能入簿的线索。", lambda s: bool(s["clues"])),
    ("road", "踏遍州桥", "这一卷走过全部四处地方。", lambda s: len(s["locations"]) == 4),
    ("cup", "咬盏", "点一盏汤温、茶味和汤花都合客人心意的茶。", lambda s: s["bestTea"] >= 1),
    ("boats", "灯下渡人", "同一卷中助十人平安过河。", lambda s: s["rescued"] >= 10),
    ("rethink", "回笔", "听过覆核的异议后，改断成案。", lambda s: s["corrected"] >= 1),
    ("echo", "话外有音", "拿物证问出一段原本听不到的话。", lambda s: len(s["answered"]) >= 1),
    ("teller", "一折说书词", "一卷里用物证追问成功四次。", lambda s: len(s["answered"]) >= 4),
    ("friends", "有朋自雨中来", "四位旧识都曾向你交心。", lambda s: len(s["friends"]) == 4),
    ("hand", "众人拾柴", "一卷里用过三位故人的帮助。", lambda s: len(s["favors"]) >= 3),
    ("sharp", "一更不误", "同一夜找遍六处并查清疑点。", lambda s: s["correct"] and len(s["visited"]) >= 6),
    ("heart", "六棚灯暖", "一卷之内积下八点民心。", lambda s: s["folk"] >= 8),
    ("end", "水落", "走完汴河七夜。", lambda s: s["phase"] == "ending"),
    ("truth", "七夜无疑", "逐夜将正确的两证与推论一一对上。", lambda s: s["solved"] == len(NIGHTS)),
    ("tea", "七盏七味", "七夜里夜夜点出好茶。", lambda s: s["bestTea"] == len(NIGHTS)),
)
ALL_CLUES = {entry["clue"][0] for chapter in NIGHTS for n in chapter["nodes"]
             for entry in (n, *n["choices"]) if entry.get("clue")}


class StaleSave(ValueError):
    pass


class StoryStore:
    def __init__(self, path=None):
        default = Path(__file__).resolve().parents[1] / ".local" / "nightbook.sqlite3"
        self.path = Path(path or os.getenv("STORY_DB", default))
        self.path.parent.mkdir(exist_ok=True, parents=True)
        with closing(self.connect()) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS slots (slot INTEGER PRIMARY KEY, stamp TEXT, data TEXT)")
            db.execute("CREATE TABLE IF NOT EXISTS collection (kind TEXT, id TEXT, PRIMARY KEY (kind,id))")

    def connect(self):
        return sqlite3.connect(self.path, timeout=3)

    @staticmethod
    def read(db, slot):
        row = db.execute("SELECT data FROM slots WHERE slot=?", (slot,)).fetchone()
        if row:
            return json.loads(row[0])

    @staticmethod
    def write(db, slot, s):
        db.execute("INSERT OR REPLACE INTO slots VALUES(?,?,?)",
                   (slot, datetime.now(timezone.utc).isoformat(), json.dumps(s, ensure_ascii=False)))

    @staticmethod
    def collect(db, s):
        records = [("clue", c["id"]) for c in s["clues"]]
        records.extend(("achievement", key) for key, _, _, check in ACHIEVEMENTS if check(s))
        if s["ending"]:
            records.extend([("ending", s["ending"]), ("run", s["run"])])
        db.executemany("INSERT OR IGNORE INTO collection VALUES(?,?)", records)

    @staticmethod
    def snapshot(db, s):
        slots = []
        for slot, stamp, raw in db.execute("SELECT slot,stamp,data FROM slots ORDER BY slot"):
            game = json.loads(raw)
            slots.append(dict(slot=slot, updated=stamp, title=night(game)["title"], night=game["night"],
                              place=game["place"], phase=game["phase"], solved=game["solved"]))
        seen = {k: set() for k in ("clue", "run", "ending", "achievement")}
        for kind, key in db.execute("SELECT kind,id FROM collection"):
            seen[kind].add(key)
        profile = dict(endings=[dict(id=k, **v) for k, v in ENDINGS.items() if k in seen["ending"]],
                       endingCount=len(ENDINGS), clues=len(seen["clue"] & ALL_CLUES), clueCount=len(ALL_CLUES),
                       runs=len(seen["run"]), achievements=[
                           dict(id=k, name=n, text=t, unlocked=k in seen["achievement"])
                           for k, n, t, _ in ACHIEVEMENTS])
        return dict(state=present(s) if s else None, slots=slots, profile=profile)

    def request(self, kind=None, data=None, version=None):
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE" if kind else "BEGIN")
            s = self.read(db, 0)
            if kind is None:
                return self.snapshot(db, s)
            if (s["version"] if s else None) != version:
                raise StaleSave("另一窗口已更新进度，已为你重新取回。")
            if kind in ("save", "load"):
                slot = data.get("slot")
                require(type(slot) is int and 0 <= slot <= 3, "存档位置不存在。")
                if kind == "save":
                    require(s and slot != 0, "请使用手动档一至三。")
                    self.write(db, slot, s)
                    return self.snapshot(db, s)
                s = self.read(db, slot)
                require(s, "该卷尚无存档。")
                if slot == 0:
                    return self.snapshot(db, s)
            elif kind == "new":
                s = new_game()
            else:
                require(s, "请先新开一卷。")
                act(s, kind, data)
            s["version"] = uuid4().hex
            self.write(db, 0, s)
            self.collect(db, s)
            return self.snapshot(db, s)
