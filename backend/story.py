"""The seven-night campaign. All irreversible decisions and rewards are resolved here."""
from uuid import uuid4

from .actors import BOSS, CORE, GUARD, SWORD, WAITER
from .story_content import ENDINGS, NIGHTS, ending
from .story_games import crossing, ferry, serve, teapot
from .story_witnesses import can_return, challenge, hook

PLACES = {"tea": "清风茶馆", "dock": "汴河码头", "market": "州桥夜市", "archive": "县衙案库"}
RESOURCES = {"energy": "行动", "coin": "碎银", "danger": "险情", "folk": "民心"}
FRIENDS = {
    BOSS: ("留了一截柜钥", "王掌柜｜柜脚第三块板是活的。若逢急用，底下的银子你只管取。", "借支三两"),
    WAITER: ("一声短哨", "阿福｜这一带哪家后门通哪条巷，小的闭着眼也摸得着。您一吹哨，我就来。", "多走一步，并打听关键线索的去处"),
    SWORD: ("鞘上的红穗", "沈孤鸿｜这穗子，你系在临河的窗上。见了它，我替你看住后路。", "护送脱身，险情减二"),
    GUARD: ("一张空白签票", "雷捕头｜往后若还有一处来不及亲自勘验，拿这签来，别处使不得。", "补勘一件遗漏的关键物证"),
}
AFTERWORDS = {
    BOSS: "清风茶馆将夹层里的钥匙挂回明处。下次有人在雨里敲门，掌柜不用再先问来路。",
    WAITER: "阿福换了双厚底鞋。后来你在州桥听见那声短哨，他正领一群新来的脚夫认路。",
    SWORD: "沈孤鸿走前拆下斗笠上的旧绳，替渡口的孩子系了一只风筝。风筝升起来时，他已不见了。",
    GUARD: "雷捕头将那夜没写完的口供抄了两份。县里存了一份，另一份他亲手交给了你。",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def night(s):
    return NIGHTS[s["night"] - 1]


def log(s, title, text, tag):
    s["history"].append(dict(night=s["night"], title=title, text=text, tag=tag))


def show(s, phase, heading, lines, who=None):
    s.update(phase=phase, heading=heading, lines=lines, who=who)


def start_night(s, number):
    s.update(night=number, place="tea", energy=4, visited=[], teaUsed=False, ferryUsed=False,
             active=None, changes=[], correct=None, tested=False, testReport="", tip="",
             question="", ending=None)
    chapter = night(s)
    intro = list(chapter["intro"])
    if number > 1:
        last = s["rulings"][-1]
        intro.insert(0, "昨夜 · " + last["label"] + "。" + last["result"])
        if not last["solved"]:
            # A missed deduction opens an alternative route to another lead.
            s["energy"] += 1
            s["changes"].append("未决旧案 · 行动 +1")
            intro.append("茶馆门缝里又塞进一页纸。有人替你查了一更，留了个路标。今夜推理时可查看。")
            s["tip"] = next_lead(s)
    show(s, "intro", chapter["title"], intro)


def new_game():
    s = dict(run=uuid4().hex, coin=6, folk=0, danger=0, solved=0, bonds=dict.fromkeys(CORE, 0),
             items=[], flags=[], clues=[], history=[], favors=[], friends=[], rulings=[],
             rescued=0, bestTea=0, locations=["tea"], corrected=0, triedWrong=False, answered=[])
    start_night(s, 1)
    return s


def remember(s, clue, node):
    if not clue:
        return
    key, name, text = clue
    if not any(c["id"] == key for c in s["clues"]):
        s["clues"].append(dict(id=key, night=s["night"], name=name, text=text,
                                  node=node["name"], place=node["place"]))
        s["changes"].append("线索 · " + name)


def missing_nodes(s):
    possessed = {c["id"] for c in s["clues"]}
    missing = set(night(s)["proof"]) - possessed
    return [node for node in night(s)["nodes"] if node.get("clue") and node["clue"][0] in missing]


def next_lead(s):
    missing = missing_nodes(s)
    if not missing:
        return "能互相印证的两件物证都在手里了。再比比它们记下的细节。"
    node = missing[0]
    return "不妨再去" + PLACES[node["place"]] + "看看「" + node["name"] + "」。"


def change(s, effects):
    """Apply bounded resources and one-time relationship milestones. Return new character beats."""
    beats = []
    for key, value in effects.items():
        if key in ("item", "flag"):
            bucket = s[key + "s"]
            if value not in bucket:
                bucket.append(value)
                if key == "item":
                    s["changes"].append("入囊 · " + value)
            continue
        if key in CORE:
            before = s["bonds"][key]
            after = s["bonds"][key] = max(-3, min(5, before + value))
            label = CORE[key][0] + "人情"
            if after >= 2 and key not in s["friends"]:
                s["friends"].append(key)
                title, text, benefit = FRIENDS[key]
                s["changes"].append("人情可用 · " + benefit)
                beats.append(text)
                log(s, title, text.replace("｜", " · "), "交心")
        else:
            before = s[key]
            after = s[key] = min(20 if key in ("danger", "folk") else 99, max(0, before + value))
            label = RESOURCES[key]
        if after != before:
            s["changes"].append(f"{label} {after-before:+d}")
    return beats


def locked(s, choice):
    needs = choice.get("need", {})
    cost = -min(0, choice.get("effects", {}).get("coin", 0))
    if max(cost, needs.get("coin", 0)) > s["coin"]:
        return f"需碎银 {max(cost, needs.get('coin', 0))} 两"
    for key, value in needs.items():
        if key in CORE and s["bonds"][key] < value:
            return f"需{CORE[key][0]}人情 {value}"
        if key == "flag" and value not in s["flags"]:
            return "此前未走通这条路"
        if key == "item" and value not in s["items"]:
            return "缺少" + value
        if key == "solved" and value and not s["correct"]:
            return "须查明今夜的疑案"
    return None


def current_node(s):
    return next(n for n in night(s)["nodes"] if n["id"] == s["active"])


def choices(s):
    if s["phase"] == "dialogue" and s["active"] not in s["visited"] and s["energy"] > 0:
        return current_node(s)["choices"]
    if s["phase"] == "verdict":
        return night(s)["verdicts"]
    return []


def choose(s, index):
    options = choices(s)
    require(type(index) is int and 0 <= index < len(options), "请选择当前可行的做法。")
    option = options[index]
    reason = locked(s, option)
    require(not reason, reason)
    s["changes"] = []
    text, label = option["result"], option["label"]
    if s["phase"] == "dialogue":
        node = current_node(s)
        require(s["energy"] > 0 and node["id"] not in s["visited"], "已办过这件事。")
        s["visited"].append(node["id"])
        s["energy"] -= 1
        remember(s, node.get("clue"), node)
        remember(s, option.get("clue"), node)
        beats = change(s, option.get("effects", {}))
        log(s, node["name"] + " · " + label, text, PLACES[node["place"]])
        show(s, "result", label, [text, *beats], node.get("who"))
        return

    beats = change(s, option.get("effects", {}))
    log(s, label, text, "夜断")
    s["rulings"].append(dict(label=label, result=text, solved=s["correct"]))
    if s["night"] < len(NIGHTS):
        show(s, "dawn", label, [text, *beats])
        return
    key = ending(s)
    s["ending"] = key
    finale = ENDINGS[key]
    friendships = [AFTERWORDS[k] for k in s["friends"] if s["bonds"][k] >= 2]
    if len(s["answered"]) >= 4:
        friendships.append("有人把你拿着物证挨家回访的经过编成了说书词。桃儿只肯听第一折，听到那只画歪的白鹭，便拍着桌子笑。")
    show(s, "ending", finale["title"], [text, *beats, *finale["lines"], *friendships])
    log(s, finale["title"], " ".join(finale["lines"]), "终卷")


def favor(s, who):
    require(s["phase"] == "deduce" and isinstance(who, str) and who in FRIENDS, "请在推理时请人相助。")
    require(s["bonds"][who] >= 2 and who not in s["favors"], "这份人情尚不可用。")
    s["changes"] = []
    if who == GUARD:
        missing = missing_nodes(s)
        require(missing, "关键物证已齐，无需劳烦捕头。")
        node = missing[0]
        remember(s, node["clue"], node)
        line = "雷捕头补勘了「" + node["name"] + "」，将原物送到你案前。"
    elif who == BOSS:
        change(s, {"coin": 3})
        line = "王掌柜借出三两碎银，没让你留下字据。"
    elif who == WAITER:
        change(s, {"energy": 1})
        s["tip"] = next_lead(s)
        line = "阿福替你省了一趟脚程。" + s["tip"]
    else:
        require(s["danger"] > 0, "眼下安稳，这份人情不妨留到日后。")
        change(s, {"danger": -2})
        line = "沈孤鸿沿着河堤走了一圈。方才跟来的几道影子都散了。"
    s["favors"].append(who)
    s["testReport"] = line
    log(s, CORE[who][0] + "相助", line, "人情")


def weigh(s, data, preview=False):
    chapter = night(s)
    proof, theory = data.get("proof"), data.get("theory")
    owned = {c["id"] for c in s["clues"] if c["night"] == s["night"]}
    abstain = not preview and data.get("abstain") is True
    if not abstain:
        require(type(theory) is int and 0 <= theory < len(chapter["theories"]), "请先选定一条推论。")
        require(isinstance(proof, list) and len(proof) == 2 and all(isinstance(k, str) and k in owned for k in proof)
                and proof[0] != proof[1], "请选取今夜两件不同的物证。")
    else:
        proof = []
    matches = len(set(proof) & set(chapter["proof"]))
    accurate = not abstain and theory == chapter["answer"]
    if preview:
        require(not s["tested"], "每夜只能请人覆核一次。")
        s["tested"] = True
        s["triedWrong"] = not (accurate and matches == 2)
        if matches == 2:
            text = "两证相合，推论也说得通。" if accurate else "这两件东西能对上，可你的解释和它们相悖。"
        elif matches == 1:
            text = "有一件是要紧的。另一件虽有关联，却不能互证。"
        else:
            text = "两件都没碰到这个疑点的要害。"
        chosen = [c["name"] for c in s["clues"] if c["id"] in proof]
        s["testReport"] = "覆核「" + "、".join(chosen) + "」与推论" + "甲乙丙丁"[theory] + "　" + text
        return

    s["changes"] = []
    s["correct"] = accurate and matches == 2
    if s["correct"]:
        s["solved"] += 1
        if s["triedWrong"]:
            s["corrected"] += 1
        change(s, {"coin": 1})
        heading = "两证相合"
        message = chapter["truth"]
    else:
        heading = "此案存疑" if abstain else "证词有隙"
        message = chapter["doubt"]
        if not abstain:
            change(s, {"danger": 1})
        if s["night"] < len(NIGHTS):
            s["changes"].append("下夜另有来信 · 行动 +1")
    names = [c["name"] for c in s["clues"] if c["id"] in proof]
    reasoning = "暂不论断。" if abstain else "、".join(names) + "　→　" + chapter["theories"][theory]
    log(s, heading, reasoning + "　" + message, "推理")
    show(s, "verdict", heading, [message])


def explore(s):
    s.update(active=None, changes=[])
    show(s, "explore", night(s)["title"], [])


def confront(s, clue_id):
    require(challenge(s), "这里没有待追问的事。")
    item = next((c for c in s["clues"] if c["id"] == clue_id and c["night"] == s["night"]), None)
    require(item, "只能出示今夜已经入簿的物证。")
    node, who, _, answers, extra, rewards = hook(s)
    require(clue_id in answers, "这件东西和他话里的疑处还对不上。没有消耗行动，可以另找一件。")
    s["answered"].append(node)
    s["changes"] = ["追问有果"]
    beats = change(s, {**rewards, who: 1})
    reply = answers[clue_id]
    log(s, "出示" + item["name"], reply + extra, "追问")
    if node in s["visited"] or not s["energy"]:
        show(s, "result", "出示" + item["name"], [reply, extra, *beats], who)
    else:
        s["lines"] = [*s["lines"], reply, extra, *beats]


def act(s, kind, data):
    phase = s["phase"]
    if kind == "advance":
        if phase == "dawn":
            s["triedWrong"] = False
            start_night(s, s["night"] + 1)
        else:
            require(phase in ("intro", "result"), "请先做出选择。")
            explore(s)
    elif kind == "leave" and phase in ("dialogue", "deduce"):
        explore(s)
    elif kind == "choose" and phase in ("dialogue", "verdict"):
        choose(s, data.get("index"))
    elif kind == "travel" and phase == "explore":
        place = data.get("place")
        require(isinstance(place, str) and place in PLACES, "没有这条路。")
        s["place"] = place
        if place not in s["locations"]:
            s["locations"].append(place)
    elif kind == "visit" and phase == "explore":
        node = next((n for n in night(s)["nodes"] if n["id"] == data.get("id")), None)
        require(node and node["place"] == s["place"], "请先走到对应地点。")
        returning = can_return(s, node["id"])
        require(node["id"] not in s["visited"] or returning, "这一处已经查过。")
        require(s["energy"] > 0 or returning, "今夜的行动已用尽，可回茶馆点茶，或开始推理。")
        s["active"] = node["id"]
        lines = list(node["lines"])
        if node["id"] in s["visited"]:
            lines = [hook(s)[2]]
        echo = node.get("echo")
        if echo and echo[0] in s["flags"]:
            lines.append(echo[1])
        show(s, "dialogue", node["name"], lines, node.get("who"))
    elif kind == "present":
        confront(s, data.get("id"))
    elif kind == "tea" and phase == "explore":
        require(s["place"] == "tea" and not s["teaUsed"], "每夜只可点一次茶。")
        title, text, effects = serve(s["night"], data.get("steps"))
        s["teaUsed"] = True
        s["changes"] = []
        beats = change(s, effects)
        if effects["energy"] == 2:
            s["bestTea"] += 1
        log(s, title, text, "点茶")
        show(s, "result", title, [text, *beats], teapot(s["night"])["guest"])
    elif kind == "ferry" and phase == "explore":
        require(s["place"] == "dock" and not s["ferryUsed"], "今夜的船已靠岸。")
        count, effects = ferry(s["night"], data.get("route"))
        s["ferryUsed"] = True
        s["rescued"] += count
        s["changes"] = []
        change(s, effects)
        text = f"你把 {count} 人送上了高岸。最后一个人将湿透的船钱塞给你，回头冲河心喊了一声平安。"
        log(s, "摆渡靠岸", text, "汴河")
        show(s, "result", "一篙过水", [text])
    elif kind == "deduce" and phase == "explore":
        require(s["visited"], "先在城中查访一处。")
        show(s, "deduce", "灯下推案", [])
    elif kind == "favor":
        favor(s, data.get("who"))
    elif kind in ("verify", "conclude") and phase == "deduce":
        weigh(s, data, preview=kind == "verify")
    else:
        raise ValueError("当前不能这样做，请按本页提示继续。")


def present(s):
    """No solution, unopened line, gated consequence or future clue crosses this boundary."""
    chapter = night(s)
    view = {key: s[key] for key in (
        "version", "night", "place", "phase", "energy", "coin", "folk", "danger", "bonds", "items", "clues",
        "history", "lines", "who", "heading", "changes", "active", "teaUsed", "ferryUsed", "tested",
        "testReport", "tip", "correct", "solved", "ending", "visited", "favors")}
    view.update(title=chapter["title"], goal=chapter["goal"], question=chapter["question"], challenge=challenge(s),
                tea=teapot(s["night"]), ferry=crossing(s["night"]), canDeduce=bool(s["visited"]),
                theories=chapter["theories"] if s["phase"] == "deduce" else [],
                nodes=[dict(id=n["id"], name=n["name"], place=n["place"], who=n.get("who"),
                            done=n["id"] in s["visited"], followup=can_return(s, n["id"])) for n in chapter["nodes"]],
                choices=[dict(label=c["label"], locked=locked(s, c),
                              cost=max(0, -c.get("effects", {}).get("coin", 0))) for c in choices(s)])
    return view
