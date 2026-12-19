"""One campaign using ordinary commands in an isolated save directory, with no network calls."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.story_store import StoryStore
from backend.story_content import NIGHTS


def run(folder):
    db = StoryStore(folder / "nightbook.sqlite3")
    s = None

    def play(action, **data):
        nonlocal s
        response = db.request(action, data, s and s["version"])
        s = response["state"]
        return response

    def choose():
        return play("choose", index=next(i for i, c in enumerate(s["choices"]) if not c["locked"]))

    play("new")
    for i, chapter in enumerate(NIGHTS, 1):
        assert s["night"] == i and s["phase"] == "intro"
        play("advance")
        if i == 1:
            play("tea", steps=[0, 1, 2])
            assert s["energy"] == 6
            play("advance")
            play("travel", place="dock")
            play("ferry", route=[1, 2, 8, 14, 15, 21, 22, 23, 29])
            assert s["folk"] == 1 and s["ferryUsed"]
            play("advance")
            play("save", slot=1)
            play("travel", place="market")
            db = StoryStore(db.path)
            play("load", slot=1)
            assert s["place"] == "dock" and s["teaUsed"]
        for node in chapter["nodes"]:
            if node.get("clue") and node["clue"][0] in chapter["proof"]:
                play("travel", place=node["place"])
                play("visit", id=node["id"])
                choose()
                play("advance")
        play("deduce")
        if i == 1:
            play("verify", theory=0, proof=chapter["proof"])
            assert s["tested"] and s["testReport"]
        play("conclude", theory=chapter["answer"], proof=chapter["proof"])
        assert s["correct"] and s["phase"] == "verdict"
        response = choose()
        print(i, chapter["title"], s["heading"])
        if i < len(NIGHTS):
            play("advance")
    assert s["solved"] == 7 and s["phase"] == "ending" and response["profile"]["endings"]
    assert db.request()["state"]["ending"] == s["ending"]


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        run(Path(directory))
