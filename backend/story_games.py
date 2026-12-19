"""Turn-based tea service and ferries. Outcomes are recomputed from the player's moves."""
from .actors import BOSS, GUARD, SWORD, WAITER

# Heat, tea strength, foam. Each technique has a cost as well as a benefit.
TECHNIQUES = (
    ("注汤", (3, -1, -1)),
    ("添末", (-1, 3, 0)),
    ("击拂", (-1, 0, 2)),
    ("候汤", (-1, 1, -1)),
)
TEAS = (
    ("檐下春", WAITER, "小的还要跑腿。汤要烫些，盏口打一层薄花。", (0, 1, 2)),
    ("远山青", SWORD, "浓些。茶面白得像山巅的雪，才好。", (1, 2, 1, 2)),
    ("更漏长", GUARD, "今夜巡河，给我一盏热的，茶味别太淡。", (1, 0, 2, 0, 3)),
    ("碎玉浮", BOSS, "细沫咬住盏壁，转一圈也不散。这盏就看你的了。", (2, 2, 0, 1, 2)),
    ("隔岸灯", WAITER, "巷子里的孩子怕烫。晾一晾，留点香，留点白沫。", (0, 3, 1, 2, 2, 3)),
    ("三更霜", SWORD, "把苦味留在舌根，入口要凉。", (1, 0, 1, 2, 3, 2)),
    ("汴水明", GUARD, "一碗分两人。请替我再点一回，汤热、茶重、沫厚。", (0, 1, 2, 0, 1, 2, 2)),
)
START = (4, 2, 1)


def brew(steps):
    stats = START
    for step in steps:
        stats = tuple(min(9, max(0, n + d)) for n, d in zip(stats, TECHNIQUES[step][1]))
    return stats


def teapot(night):
    name, guest, hint, recipe = TEAS[night - 1]
    return dict(name=name, guest=guest, hint=hint, target=brew(recipe), start=START, limit=len(recipe),
                moves=[dict(name=n, delta=d) for n, d in TECHNIQUES])


def serve(night, steps):
    pot = teapot(night)
    if (not isinstance(steps, list) or not 1 <= len(steps) <= pot["limit"]
            or not all(type(x) is int and 0 <= x < len(TECHNIQUES) for x in steps)):
        raise ValueError("请按这盏茶的手数点茶。")
    gap = sum(abs(a - b) for a, b in zip(brew(steps), pot["target"]))
    if gap == 0:
        return ("雪沫咬盏", "汤花细密，在盏壁上稳稳地挂住了。客人把另一盏留给你，替你接了两趟跑腿的活。",
                {"energy": 2, pot["guest"]: 1})
    if gap <= 3:
        return "一盏回甘", "盏底还藏着些苦味。客人喝得慢，走时在桌上留下一枚银角。", {"energy": 1, "coin": 1}
    return "粗茶暖手", "水痕露得早了些。你趁热喝了一盏，湿透的鞋也在炉旁烘干了。", {"energy": 1}


# The boat starts at S and docks at G. Passengers board once. Rapids require two moves of effort.
RIVERS = (
    ("S..#..", ".#人..~", "....#.", ".#..人.", "....#G"),
    ("S~.人..", ".#.#~.", "人..#..", ".##..人", "...~.G"),
    ("S.#..人", "~.人#..", "人#~..#", "..#人..", "....~G"),
    ("S.人..#", ".#~#人.", "人..#..", ".#人.#~", "..~..G"),
    ("S#..人.", "..~#.~", "人#..人.", ".~.##.", ".人...G"),
    ("S.~~人.", "~#人#..", "..~.#人", "人##..~", "..人~.G"),
    ("S..#人.", "人#~.~~", ".~人.#人", "人#..#.", "..人~.G"),
)
BUDGET = (11, 13, 14, 13, 13, 14, 14)


def crossing(night):
    return dict(rows=RIVERS[night - 1], budget=BUDGET[night - 1])


def ferry(night, route):
    river = crossing(night)
    rows, budget = river["rows"], river["budget"]
    if not isinstance(route, list) or not 1 <= len(route) <= budget:
        raise ValueError("请先为渡船安排一路。")
    passengers = set()
    x = y = 0
    for i, cell in enumerate(route):
        if type(cell) is not int or not 0 <= cell < 30:
            raise ValueError("船路越出水面。")
        nx, ny = cell % 6, cell // 6
        tile = rows[ny][nx]
        if tile == "#" or abs(nx - x) + abs(ny - y) != 1 or (tile == "G" and i != len(route)-1):
            raise ValueError("不能越过木桩或穿过终点。")
        budget -= 2 if tile == "~" else 1
        if tile == "人":
            passengers.add(cell)
        x, y = nx, ny
    if rows[y][x] != "G" or budget < 0 or not passengers:
        raise ValueError("需要在桨力耗尽前，至少接一人靠岸。")
    count = len(passengers)
    effects = {"coin": 1}
    if count >= 2:
        effects["folk"] = 1
    if count >= 3:
        effects["danger"] = -1
    return count, effects
