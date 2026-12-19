"""A second conversation with a witness can be unlocked by showing a physical clue."""
from .actors import BOSS, GUARD, SWORD, WAITER

# Each hook identifies a person and a specific question, never reveals the required item to the UI.
QUESTIONS = [
    ("cup_account", BOSS, "掌柜把碗扣着，看不清底款。能拿什么让他认一认，喝茶的是哪条船上的人？",
     {"goose": "王掌柜｜原来这歪脖子的鸟是她爹画的。你看碗底，六只碗，六只鹅，都是那帮脚夫拿炭头描的。",
      "joined_token": "王掌柜｜这半截牌上还沾着茶垢。那晚六个人凑了一桌，走在最后的把牌落下了。"},
     "掌柜把碗一只一只翻正，替六个人都留好了位子。", {"folk": 1}),
    ("scale_slip", WAITER, "阿福拿指尖沿着票边慢慢摸。手边哪样东西，也有这么一个嗑坏的地方？",
     {"salt_bite": "阿福｜缺得一模一样。打这钳子的人我认得，他每月都来讨铁屑磨针。"},
     "阿福顺着做钳人的巷子抄了条近道，替你省下一更。", {"energy": 1}),
    ("relief_list", GUARD, "雷捕头捏着空白的领讫栏。给他看一样领粮人自己留着的东西。",
     {"six_bowls": "雷捕头｜六个缺口各不相同，领米的人一摸就知道是哪一棚。识不得字的人，也有自己认账的法子。"},
     "他让书手誊下竹签的轮廓，没让领粮的六户再来奔波。", {"danger": -1, "folk": 1}),
    ("thread", BOSS, "掌柜说茶商也有暗号。给他看一件能辨认仓栈货号的东西。",
     {"elm_numbers": "王掌柜｜榆五、榆七，中间的榆六怕人念出来。我们茶商也用这法子防人拆批。",
      "elm_mark": "王掌柜｜板上这个横钩，是货到仓门才补的一笔。你拿笔来，我画个样子。"},
     "他用墨在茶砖纸上画了七道货记。你在茶砖下摸到一角跑腿钱。", {"coin": 2}),
    ("messenger", SWORD, "沈孤鸿说没在桥下久留。当时哪扇窗后，有人看得真切？",
     {"window_witness": "沈孤鸿｜那扇窗的纸还是我糊的。我原以为雨声够大，能遮住拆封的动静。"},
     "他把斗笠搁在脚边，先写了一张保何九周全的字据。", {"danger": -2}),
    ("bridge_debt", GUARD, "雷捕头问，徐济说钱给了堤上做工的人，有没有工钱之外、能让你信他一回的见闻？",
     {"soup_debt": "雷捕头｜一张赊汤的牌子还挂了一年。审他的人若要抹去这笔，我偏要念给他们听。"},
     "雷捕头请茶客补了一份旁证，写清那年寒夜里的三锅姜汤。", {"folk": 2}),
    ("gong", WAITER, "阿福想知道，锣声若只来得及传到一个地方，该去哪里找还没撤的住户？",
     {"camp_lights": "阿福｜看见这儿没有？灯挨得最紧的地方，屋檐也挨得紧。我爬上第一家，就能一直跑到最后一家。"},
     "阿福把锣递给你，自己沿檐报信去了。片刻，河对岸亮起一线灯火。", {"danger": -2, "folk": 1}),
]


def hook(s):
    node, who, hint, answers, extra, rewards = QUESTIONS[s["night"]-1]
    return node, who, hint, answers, extra, rewards


def can_return(s, key):
    return key == hook(s)[0] and key not in s["answered"] and any(c["night"] == s["night"] for c in s["clues"])


def challenge(s):
    if s["phase"] != "dialogue" or not can_return(s, s["active"]):
        return None
    return hook(s)[2]
