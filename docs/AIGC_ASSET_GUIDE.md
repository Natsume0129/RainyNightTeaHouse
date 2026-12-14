# 《市井百态（Jianghu Sandbox）》AIGC 美术与视听资产制作指南（AIGC_ASSET_GUIDE）

| 文档属性 | 内容 |
| --- | --- |
| **文档版本** | v1.1 设计稿 |
| **适用阶段** | Phase 0 固定地图与规则，Phase 1–3 原型和交互联调，Phase 4 正式视听，Phase 5–6 压测与交付复验 |
| **输出目录** | 原始素材 `raw_assets/` → 预处理输出 `frontend/public/assets/` |
| **关联文档** | [项目说明](../README.md) · [产品需求](./PRD.md) · [玩法与地图](./GAMEPLAY_SPEC.md) · [系统架构](./ARCHITECTURE.md) · [开发与验收](./ROADMAP.md) |

---

## 一、全局视觉规范与工程约束

本指南规定雨夜清风茶馆的画面、声音、文件命名与验收方法。地图、行动成立条件、记忆内容和分支结果以 [GAMEPLAY_SPEC.md](./GAMEPLAY_SPEC.md) 为准。前端依据已经发生的事件呈现动作，不能从立绘表情反推角色决定。文中的脚本与文件路径为预定交付接口。

| 阶段 | 交付与验证 |
| --- | --- |
| Phase 0 | 用地图数据核对投影、障碍、交互点和各角色初始位置，保留一张可叠加的网格参考图。 |
| Phase 1–3 | 可用程序化占位图、角色名和文字动作提示跑原型、AI 对照与交互。先在柜台前验证“谁在问谁、谁愿意作证”，不要求提前出齐正式图。 |
| Phase 4 | 完成 35 张基础图和 5 张关键动作图的正式替换，按第七章检查透明度、遮挡、动作与声音。 |
| Phase 5–6 | 用正式资源重新压测并复演关键分支。交付包保留实测画面和资源清单，避免误装占位版本。 |

### 1.1 美学基调与时代约束

* **时代与画风**沿用北宋汴京写实国风厚涂（宋代工笔重彩 + 暗调电影质感，参考《清明上河图》建筑形制与《燕云十六声》市井氛围）。
* **服化道**以宋代市井为准。建筑以青灰砖瓦、深棕原木、油纸红灯笼为主。人物服饰采用宋代常见款式（交领直裰、襕衫、公服、幞头、竹编斗笠、褙子）。**严禁出现仙侠发光特效、现代二次元赛博或欧式奇幻元素**。
* **全局主光源**采用**斜上方偏左的冷靛蓝雨夜月光**，叠加**暖琥珀色油灯/炭火侧逆光**，确保不同批次素材拼合后无光影撕裂感。

### 1.2 适配自动抠图（`rembg`）与 2.5D 渲染的硬性规范

* **中性灰背景**便于抠图。需要去背的物件（`props`）与纸片人（`sprites`）使用 `solid flat neutral mid-gray background, #808080`。严禁使用纯绿幕（`#00FF00`），避免暗色调宋风服饰边缘产生绿色溢色（Color Spill）。
* **独立物件与人物不画地面投影**。提示词中排除 `cast shadow on floor`。脚底椭圆阴影由前端实时绘制，随落脚点移动。
* **锚点与尺寸归一化**。原图保留高分辨率，预处理时只对需要透明背景的图去背。常态人物与动作图共用脚底基线，动作按同一人物比例放回画布，避免人物蹲下时被拉高。

### 1.3 全局通用 Prompt Tokens

```text
[STYLE_PREFIX]
Northern Song Dynasty Chinese wuxia aesthetic, traditional ink-wash and rich gouache digital painting, realistic historical details inspired by Along the River During the Qingming Festival, atmospheric rainy night palette, dark indigo shadows with warm amber oil-lantern rim lighting, crisp silhouettes, painterly brushwork, high craft game asset

[NEGATIVE_PROMPT]
xianxia, glowing magic, neon, cyberpunk, anime cel shading, modern clothing, messy background, cast shadow on floor, ground shadow, text, watermark, signature, blurry, lowres, cropped feet, extra limbs, distorted hands, 3d render plastic look
```

---

## 二、场景与角色的风格统一

按底图、基准立绘、地图小人的顺序制作，后续动作和表情沿用相同参考图。

1. **确定全局色板**
   * 先用第三章的投影参考图约束地面分区，再生成场景底图 `teahouse_night_ground.png`。
   * 将定稿底图作为风格参考图输入后续所有批次（例如 ComfyUI 中使用 `IP-Adapter Style Only` 权重 `0.45–0.55`，或在多模态图像编辑模型中指定为风格参考），确保笔触、暗部靛蓝色温与暖光质感完全一致。
2. **先制作 `neutral` 基准立绘，再衍生其余 4 种情绪**
   * 为 4 名 Tier-1 核心角色各选定 1 张构图端正、五官清晰的 `*_neutral.png` 作为 **Character Master Reference**。
   * 生成 `smile / fear / anger / alert` 时，**禁止重新纯文生图**。必须基于 `*_neutral.png` 使用图像编辑模型（如 Flux Kontext / Nano Banana）或 ComfyUI（`IP-Adapter FaceID` + 局部重绘 Inpaint），强制锁定面部身份、发型、服饰与机位，仅改变微表情与肩手姿态。
3. **参考基准立绘制作地图小人**
   * 将锁定后的 `*_neutral.png` 作为角色参考图，搭配统一的微侧正面站姿参考生成地图小人。确认服饰、头身比与脚底基线后，再从对应常态小人编辑第四章的动作图。玩家直接以 `player_hero.png` 为基准。

---

## 三、场景分层底图与交互物件 Prompt 模板

### 3.1 场景投影与底图（`Layer 0`，存入 `raw_assets/backgrounds/`）

底图固定为 **2048 × 1536**。每格菱形宽 48、高 24 像素，网格原点为 (1024, 288)。镜头缩放前，物件的落脚点按下式落在底图像素坐标中。

```text
sx = 1024 + (gx - gy) × 24
sy =  288 + (gx + gy) × 12
```

从 [玩法与地图](./GAMEPLAY_SPEC.md) 输出地面分区与障碍轮廓作为构图参考。绘制地面材质、湿痕与远景，只保留不参与碰撞、遮挡或交互的固定细节。定稿前叠回参考图检查，导出时隐藏辅助线、文字和定位标记。不得将柜台、桌椅、人物、水井、炭火盆、传闻板、横梁标记或独立灯笼画死在地面上。

下表用于美术对位，坐标变更时从地图重新投影，不另存一份前端碰撞数据。

| 检查点 | 逻辑格 | 底图像素 | 画面检查 |
| --- | --- | --- | --- |
| 柜台中点 | (12,12) | (1024,576) | 柜台沿 x=10–14、y=12 排布，前沿与脚底排序线相符。 |
| 王掌柜与青衣客 | (12,11)、(12,14) | (1048,564)、(976,600) | 隔柜对话时双方可辨，掌柜蹲下仍能看见头肩。 |
| 沈孤鸿与阿福 | (15,15)、(14,16) | (1024,648)、(976,648) | 站位同深度，护店与跑去报官的剪影不互相遮满。 |
| 雷捕头与水井 | (14,32)、(34,12) | (592,840)、(1552,840) | 街口到柜台的来路与后院取水点可辨。 |

#### `teahouse_night_ground.png`（开封·雨夜清风茶馆空地底图）

```text
[STYLE_PREFIX], orthographic isometric game ground plate, follow the supplied 2:1 diamond grid layout and exact floor masks, cutaway Northern Song wooden teahouse on a rainy night, dark timber counter zone, worn wooden hall floor, small stone courtyard and wet blue-gray street with muted amber reflections. Empty walkable surfaces. No people, furniture, counter, stools, well, brazier, lanterns, signboards or beams. No painted grid, markers, labels or movable objects. Preserve the reference framing and paths.
```

#### `teahouse_eaves_overlay.png`（可选前景屋檐暗角遮罩，存入 `raw_assets/props/`）

```text
[STYLE_PREFIX], 45-degree isometric top-down foreground architectural border frame, dark wet Song Dynasty tiled roof eaves on the top and bottom edges with sparse weeping willow branches at corners, large completely empty solid neutral gray center area (#808080) for game transparency overlay, rainy night rim light.
```

### 3.2 场景遮挡与可交互物件（`Layer 1`，存入 `raw_assets/props/`）

> **物件原图**使用 `1:1` 方图（`1024 × 1024`），纯平中性灰背景 `#808080`，按 45° 斜向、2:1 菱形投影构图，无地面阴影。若需微调特定物件的 Y-Sorting 遮挡线，可在同目录放置同名 `.meta.json` 覆写锚点（如 `prop_counter.meta.json`）。

| 文件名 | 对应物件 ID / 用途 | Prompt 主体（前接 `[STYLE_PREFIX], `） |
| --- | --- | --- |
| `prop_counter.png` | 柜台区直柜，覆盖连续 5 格 | `isolated straight wooden cashier counter aligned with the projected grid x-axis, 2:1 isometric game view, traditional Northern Song Dynasty dark wood, low front panel, abacus, account ledger book, stacked porcelain teacups and small brass oil lamp, solid flat neutral mid-gray background #808080, no floor shadow, crisp edges` |
| `prop_table.png` | 大堂方茶桌（场景复用 4 张） | `isolated game prop, 45-degree isometric view, traditional Song Dynasty weathered square dark wooden tea table surrounded by four low wooden stools, celadon ceramic teapot and two tiny teacups on table surface, solid flat neutral mid-gray background #808080, no floor shadow` |
| `prop_brazier_lit.png` | `OBJ_BRAZIER`（燃烧态 `LIT`） | `isolated game prop, 45-degree isometric view, heavy Song Dynasty cast-iron tripod charcoal brazier bowl filled with glowing red-orange embers and faint warm ash, upright stable position, solid flat neutral mid-gray background #808080, no floor shadow` |
| `prop_brazier_fire.png` | `OBJ_BRAZIER`（起火态 `OVERTURNED_FIRE`） | `isolated game prop, 45-degree isometric view, overturned heavy cast-iron tripod charcoal brazier lying on its side with spilled glowing red coals and roaring stylized orange-red flames spreading around it, dramatic warm firelight, solid flat neutral mid-gray background #808080, no floor shadow` |
| `prop_brazier_extinguished.png` | `OBJ_BRAZIER`（扑灭态 `EXTINGUISHED`） | `isolated game prop, 45-degree isometric view, overturned cast-iron charcoal brazier lying on its side with wet blackened dead ashes, charred wood bits, and thin wisps of pale gray smoke, no fire, solid flat neutral mid-gray background #808080, no floor shadow` |
| `prop_rumor_board.png` | `OBJ_RUMOR_BOARD`（街口江湖传闻板） | `isolated game prop, 45-degree isometric view, traditional Song Dynasty freestanding wooden notice board with small tiled mini-roof overhang, weathered paper notices pasted on wooden slats with calligraphy ink strokes, damp night texture, solid flat neutral mid-gray background #808080, no floor shadow` |

水井按地图位置程序化绘制为独立遮挡物，房梁隐匿点、灯光和交互标记也由前端绘制，均不计入 35 张基础图。若将水井替换为 `prop_well.png`，按附加物件登记，关掉程序化井口，防止重影。可选屋檐挂在前景屏幕层，不参与脚底排序。

---

## 四、地图小人（Sprites）与关键动作

存入 `raw_assets/sprites/`。常态原图使用 **3:4 竖图（768 × 1024）**。导出人物画布高 `128px`，锚点为 `anchor_x = 0.5, anchor_y = 0.94`。保持双脚中心落在同一基线上，武器、衣袖等横向轮廓可对称扩展画布宽度。切换姿态时保持脚底位置和头部比例。

### 通用纸片人后缀（`[SPRITE_SUFFIX]`）

```text
[SPRITE_SUFFIX]
full body standing idle character sprite for 2.5D HD-2D isometric RPG game, slightly stylized 1:5.5 head-to-body proportion (clear readable silhouette at small scale, not chibi baby), 3/4 isometric front-facing view looking slightly down-right, both feet firmly planted close together on the same horizontal ground line, clear silhouette, subtle dark ink outline, solid flat neutral mid-gray background #808080, NO floor shadow, NO pedestal, NO weapon effects
```

### 4.1 玩家与 Tier-1 核心角色（5 张）

| 文件名 | 角色 | Prompt 主体（`[STYLE_PREFIX], <主体>, [SPRITE_SUFFIX]`） |
| --- | --- | --- |
| `player_hero.png` | **青衣客**（玩家） | `a poised young Song Dynasty martial artist wanderer, wearing a dark cyan-teal cross-collar long robe (zhiduo) with narrow sleeves, dark leather belt, wearing a weathered bamboo rain hat (douli) slung on back, holding a sheathed Song dao saber at left hip, calm upright stance` |
| `npc_boss.png` | **王掌柜**（`npc_boss`） | `a plump shrewd middle-aged Song Dynasty teahouse owner, wearing a warm brown-ochre silk merchant robe with dark vest, black scholar cloth cap (jinzi), thin mustache, hands tucked deferentially inside sleeves, slightly hunched cautious posture` |
| `npc_waiter.png` | **阿福**（`npc_waiter`） | `a nimble energetic young Song Dynasty teahouse waiter, wearing a short indigo-gray cotton tunic tied with a cloth apron, hemp trousers, cloth wrap on head, a clean off-white cotton dish towel draped over his right shoulder, agile ready-to-run stance` |
| `npc_swordsman.png` | **沈孤鸿**（`npc_swordsman`） | `a tall austere Song Dynasty wandering swordsman, wearing a travel-worn charcoal black and deep crimson-trimmed cloak over dark martial tunic, wearing a wide woven bamboo hat (douli) casting shadow over eyes, resting one hand on the hilt of a long straight jian sword at his waist` |
| `npc_guard.png` | **雷捕头**（`npc_guard`） | `a stern muscular Northern Song Dynasty yamen constable (butou), wearing a structured dark navy and rust-red official round-collar uniform robe (gongfu) with wide leather belt, black official winged cloth cap (futou), waist saber and coiled iron capture chain hanging at hip, authoritative upright stance` |

### 4.2 Tier-2 背景群众与压测路人（3 张）

群众穿低饱和度中性宋服，避免与核心人物混淆。常态食客和压测路人复用同一图集，按角色 ID 固定翻转与 `tint`，确保回放时外观一致。

| 文件名 | 角色原型 | Prompt 主体（`[STYLE_PREFIX], <主体>, [SPRITE_SUFFIX]`） |
| --- | --- | --- |
| `npc_civilian_scholar.png` | 落魄书生 | `an ordinary Song Dynasty poor scholar civilian, muted pale gray-blue long robe (lanshan), simple black cloth cap, holding a folded paper fan, calm standing pose` |
| `npc_civilian_merchant.png` | 街市行商 | `an ordinary Song Dynasty small street peddler, muted earthy tan rough linen robe with waist pouch, straw-woven cap, ordinary humble standing pose` |
| `npc_civilian_woman.png` | 市井妇人 | `an ordinary Song Dynasty townswoman, muted sage-green and cream traditional Song beizi jacket over pleated long skirt, simple hair bun with wooden hairpin, modest standing pose` |

### 4.3 正式演示必需的关键动作（另 5 张）

用角色常态小人作图像编辑参考，保留人物身份、衣服、光源与镜头。编辑时只用下表的动作提示替换常态站姿，不再追加 `[SPRITE_SUFFIX]` 中的站姿描述。沿用灰底、无地面投影的要求。动作图沿用常态图的像素比例，蹲姿上方保留透明空间，避免裁切后重新放大。

| 文件名 | 清单 ID | 出现时机与退场 | 编辑提示词 |
| --- | --- | --- | --- |
| `player_hero_draw.png` | `sprite_player_hero_draw` | 柜台前拔刀时切换，收刀解释时恢复常态。 | `Same teal traveler, unsheathed blade visible in silhouette, empty scabbard at the hip, tense stationary pose, no strike, no motion trails.` |
| `npc_boss_cower.png` | `sprite_npc_boss_cower` | 掌柜抱头时降低头肩，结束避险后恢复站姿。 | `Same merchant crouching with hunched shoulders and both hands shielding his head, face still readable, preserve original body scale and foot baseline.` |
| `npc_boss_testify.png` | `sprite_npc_boss_testify` | 掌柜出面作证时抬手示意，保留意见时不使用此姿态。 | `Same merchant standing up, one open palm raised at shoulder height, other hand near chest, attentive and composed, readable silhouette above a counter.` |
| `npc_swordsman_guard.png` | `sprite_npc_swordsman_guard` | 剑客护店时与常态形成明确轮廓差异，退让后收势。 | `Same wandering swordsman in a protective stance, cloak drawn back, straight sword visible at his side, grounded feet, no attack, no magical effects.` |
| `npc_guard_inquire.png` | `sprite_npc_guard_inquire` | 雷捕头发问时面向被问者，得到答复或中止询问后恢复常态。 | `Same uniformed constable turning toward a witness, one empty hand open in a questioning gesture, upright attentive posture, clear arm silhouette.` |

### 4.4 让旁观者看懂询问、作证与追查

镜头以柜台为起点。发言时优先保住角色、对话对象和两者之间的空间。对话框避开人物脸部，选中光圈与询问标记使用不同形状。在普通画面即可看清以下过程，无需打开【天机】。

| 已发生的事件 | 地图演出 | 可见文字与记忆依据 |
| --- | --- | --- |
| 玩家选择付茶钱，或直接拔刀 | 收款成功才显示银光。拔刀时切换玩家和受影响角色姿态，阿福跑向街口。 | 提示“王掌柜收下茶钱”或“阿福去报官”。未付茶钱的分支不显示收款提示。 |
| 雷捕头到场，玩家收刀解释 | 玩家切回常态，捕头可转向掌柜或剑客。发问时由捕头指向被问者，目标头顶短暂出现问号。 | 显示“雷捕头询问王掌柜”或“雷捕头询问沈孤鸿”。若决定继续拦截，保留拦截姿态和文字，跳过询问连线。 |
| 证人表态 | 掌柜作证时抬手，保留意见时维持常态。剑客护店或退让时用姿态及实际移动区别。 | 掌柜只说明是否收过茶钱，剑客只说明是否亲眼看见伤人。明确标注“作证”或“保留意见”，不得把“未看见”写成“没有发生”。 |
| 继续追查或撤回 | 追查时保留目标标记，按实际路径跟随。撤回时淡出标记，捕头按收到的行动恢复移动。 | 给出简短结果提示。选中角色可查相关事件的来源和先后，例如“阿福转述”“王掌柜亲历”。只展示实际存在的记忆。 |

以上文字为界面示例，事实与行动由服务端确认。询问使用短实线和问号，谣言使用淡出的弧线，撤回同时清除旧标记。颜色仅用于辅助辨识。若消息被打断或重置，以最新有效状态还原人物，不继续播放过期台词。核心角色的行动不因画面中的路人数量增加而被遮掉。

---

## 五、四大核心角色 5 情绪高清立绘（Portraits）Prompt 矩阵

存入 `raw_assets/portraits/`。统一 **`1:1` 方图（`1024 × 1024`）**，脚本归一化为 `512 × 512`（WebP 压缩）。

### 通用立绘基底（`[PORTRAIT_BASE]`）

```text
[PORTRAIT_BASE]
bust-up character portrait for narrative wuxia RPG dialogue UI, 3/4 view facing right, upper chest and shoulders visible, expressive face with cinematic Song Dynasty rainy night lighting, warm amber lantern light on one side of face and cool dark indigo moonlight rim on the other, subtle dark misty ink-wash background (no distracting details), high detail skin texture and historical fabric folds
```

### 5.1 基准立绘 Prompt（`*_neutral.png`，先定稿再衍生表情）

#### 1. `npc_boss_neutral.png`（王掌柜）

```text
[STYLE_PREFIX], [PORTRAIT_BASE], a 45-year-old plump shrewd Chinese teahouse owner of Northern Song Dynasty, round face with clever narrow eyes, neat thin mustache, black cloth merchant cap, warm brown-ochre silk robe with dark trim, calm calculating neutral expression, slight polite composure
```

#### 2. `npc_waiter_neutral.png`（阿福）

```text
[STYLE_PREFIX], [PORTRAIT_BASE], a 20-year-old lean clever Chinese teahouse waiter of Northern Song Dynasty, bright observant eyes, youthful lively face, indigo-gray cotton tunic, dark headwrap, off-white towel draped over one shoulder, attentive neutral expression ready to serve
```

#### 3. `npc_swordsman_neutral.png`（沈孤鸿）

```text
[STYLE_PREFIX], [PORTRAIT_BASE], a 32-year-old stoic handsome-rugged Chinese wandering swordsman of Northern Song Dynasty, sharp sword-like eyebrows, faint old scar near cheekbone, light stubble, wearing dark charcoal cloak over martial tunic, rim of woven bamboo hat tilted back behind shoulders, cold composed neutral expression
```

#### 4. `npc_guard_neutral.png`（雷捕头）

```text
[STYLE_PREFIX], [PORTRAIT_BASE], a 38-year-old stern square-jawed Chinese yamen constable chief of Northern Song Dynasty, thick determined eyebrows, weathered tan skin, short neat beard, wearing black Song official winged cap (futou) and dark navy-red official collar uniform, incorruptible solemn neutral expression
```

### 5.2 衍生 4 情绪锁定编辑指令（16 张）

以各角色定稿的 `*_neutral.png` 作为输入参考图，使用以下编辑指令生成对应情绪变体。立绘展示由玩法规则选定的情绪槽位，动作姿态与表情可独立切换。例如掌柜可神情警惕地为收款作证。

| 情绪槽位 | 文件后缀 | 通用编辑指令 |
| --- | --- | --- |
| **平静** | `_neutral` | *(基准图，无需二次编辑)* |
| **陪笑/友善** | `_smile` | `keep exact same person, face identity, costume, lighting and framing. Change expression to a warm genuine or flattering smile, eyes slightly curved with crow's feet, relaxed eyebrows, mouth smiling` |
| **惊恐/畏缩** | `_fear` | `keep exact same person, face identity, costume, lighting and framing. Change expression to intense terror and panic, wide-open eyes with shrunk pupils, eyebrows drawn sharply up and together, pale complexion with beads of cold sweat on forehead, mouth open gasping in dread` |
| **暴怒/拔剑** | `_anger` | `keep exact same person, face identity, costume, lighting and framing. Change expression to fierce righteous fury, heavily furrowed brows, glaring piercing eyes, jaw clenched tight or shouting angrily, tense neck muscles, dramatic intensified amber-red rim lighting` |
| **警惕/审视** | `_alert` | `keep exact same person, face identity, costume, lighting and framing. Change expression to sharp suspicion and vigilance, narrowed scrutinizing eyes glancing sideways, one eyebrow slightly lowered, lips pressed into a tight tense line` |

可在通用指令后加上人物特征，以便小尺寸对话框也能看清神情差别。

| 情绪 | 王掌柜 | 阿福 | 沈孤鸿 | 雷捕头 |
| --- | --- | --- | --- | --- |
| **陪笑/友善** | `fawning greedy grin, rubbing hands slightly near chest` | `cheerful eager welcoming smile` | `rare subtle approving smirk, eyes softened` | `subtle knowing nod and faint satisfied half-smile` |
| **惊恐/畏缩** | `cowering back, shoulders hunched high, hands raised defensively in front of chest pleading for mercy` | `startled panicked glance to the side, gripping shoulder towel tightly` | `rare shocked tense wide-eyed reaction, bracing defensively` | `alarmed urgent expression, eyes widened at sudden crisis` |
| **暴怒/拔剑** | `flustered indignant scowl, red-faced shouting` | `anxious angry yell, brows tightly knitted` | `icy murderous glare, chin lowered, hand gripping sword hilt rising into bottom frame` | `booming outraged scowl, veins slightly visible on temple, commanding furious stare` |
| **警惕/审视** | `nervous sidelong glance, calculating risk` | `sharp eavesdropping glance, leaning slightly forward` | `cold guarded stare, subtle tension in jaw` | `sharp investigative frown, hand resting near waist weapon` |

---

## 六、音频资产规格与生成参考

正式演示须有常态和冲突两种配乐、动作反馈与静音控制。可以直接使用 Web Audio 合成，外部文件可选，音频不计入美术张数。收刀时可使用轻短的归鞘声，询问与作证时压低背景乐，确保提示音与文字同步。静音后玩家仍应看得懂行动与结论。

采用外部音频时，将文件放入 `frontend/public/assets/audio/`。建议使用 `.mp3` 或 `.ogg`，采样率 44.1 kHz，循环配乐按 -14 LUFS 统一响度，短音效单独试听配平。

| 文件名 | 类型 | 时长建议 | 触发时机 | AI 音乐 / 音效生成 Prompt 参考 |
| --- | --- | --- | --- | --- |
| `bgm_calm_rain.mp3` | A 轨循环 BGM | 60–90s（无缝循环） | 常态雨夜运转 | `Traditional Northern Song Dynasty Chinese guqin solo with gentle night rain ambience in background, melancholic, peaceful, sparse notes, atmospheric historical wuxia teahouse, seamless loop, no drums, no vocals` |
| `bgm_tense_combat.mp3` | B 轨循环 BGM | 45–60s（无缝循环） | 冲突 / 戒严 / 战鼓切换 | `Intense traditional Chinese wuxia combat music, fast urgent taiko and tanggu war drums, sharp bamboo xiao flute and erhu tension staccato, dark dramatic Song Dynasty standoff, seamless loop, no vocals` |
| `sfx_draw_blade.mp3` | Foley 音效 | 0.8–1.2s | 【拍案拔刀】 | `Crisp metallic sound of a Chinese steel saber unsheathing rapidly from a wooden scabbard, sharp resonant ring, dry studio sound` |
| `sfx_toss_silver.mp3` | Foley 音效 | 0.6–1.0s | 【掷碎银】 | `Heavy silver ingot and coins clinking crisply onto a solid wooden table, short realistic metallic bounce` |
| `sfx_leap_beam.mp3` | Foley 音效 | 0.6–0.9s | 【跃上房梁】 | `Quick wuxia martial arts cloth whoosh and soft muffled wooden beam landing footstep` |
| `sfx_kick_brazier.mp3` | Foley 音效 | 1.2–1.8s | 【踢翻炭火盆】 | `Heavy cast-iron metal bowl crashing and clattering onto wooden floorboards followed by sudden burst of crackling fire` |
| `sfx_gossip_chime.mp3` | UI/特效音效 | 0.5–0.8s | 关键谣言传播播报 | `Subtle ancient Chinese wind chime and soft brush ink-stroke swoosh, atmospheric notification sound` |

---

## 七、完整资产清单与预处理管线验收

### 7.1 基础图与正式演示清单

**基础必需 35 张**，包括 1 张底图、6 张物件、8 张常态小人、20 张立绘。**正式演示必需 40 张**，在基础图上增加 4.3 节的 5 张动作图。屋檐、水井替代图、音频和图集均不计入这两项总数。检查时按必需 ID 逐项匹配，不能以可选文件补足缺项。

```text
raw_assets/
├── backgrounds/                     # 1 张，保留完整底图
│   └── teahouse_night_ground.png
├── props/                           # 6 张必需物件，另有可选屋檐
│   ├── prop_counter.png
│   ├── prop_table.png
│   ├── prop_brazier_lit.png
│   ├── prop_brazier_fire.png
│   ├── prop_brazier_extinguished.png
│   ├── prop_rumor_board.png
│   └── teahouse_eaves_overlay.png   # 可选，保留全画布
├── sprites/                         # 8 张常态图 + 5 张动作图
│   ├── player_hero.png
│   ├── npc_boss.png
│   ├── npc_waiter.png
│   ├── npc_swordsman.png
│   ├── npc_guard.png
│   ├── npc_civilian_scholar.png
│   ├── npc_civilian_merchant.png
│   ├── npc_civilian_woman.png
│   ├── player_hero_draw.png
│   ├── npc_boss_cower.png
│   ├── npc_boss_testify.png
│   ├── npc_swordsman_guard.png
│   └── npc_guard_inquire.png
└── portraits/                       # 20 张 (裁切居中 + 统一 512x512 WebP)
    ├── npc_boss_{neutral,smile,fear,anger,alert}.png
    ├── npc_waiter_{neutral,smile,fear,anger,alert}.png
    ├── npc_swordsman_{neutral,smile,fear,anger,alert}.png
    └── npc_guard_{neutral,smile,fear,anger,alert}.png
```

### 7.2 预处理与清单

占位输入与正式素材分开存放。原型可直接用带透明通道的几何图形，跳过去背只验证载入与摆放。正式素材放入 `raw_assets/`，预处理脚本交付后，从项目根目录执行以下命令。

```bash
python scripts/process_assets.py \
  --input ./raw_assets \
  --output ./frontend/public/assets
```

输出目录保留输入的分类与原文件名，扩展名统一为 `.webp`。`manifest.json` 中底图使用 `bg_teahouse`，对应 `/assets/backgrounds/teahouse_night_ground.webp`。清单 ID 去掉扩展名，必需物件沿用 `prop_*`，人物和立绘分别在文件名前加 `sprite_`、`portrait_`。例如王掌柜作证使用 `sprite_npc_boss_testify`，惊恐表情使用 `portrait_npc_boss_fear`。

灰底物件和小人去背后再检查 Alpha 包围盒。已有透明通道的成品保留有效 Alpha，底图与立绘保留背景。柜台、桌子按地图占地缩放，并用同名 `.meta.json` 标出排序锚点。三态火盆共用相同的地面参照点，火焰高度变化不能造成火盆位置跳动。

### 7.3 正式演示验收

| 检查 | 操作与通过条件 |
| --- | --- |
| 文件和规格 | 按 7.1 核对 40 个必需 ID 和实际文件，逐张解码。底图 2048 × 1536，人物画布高 128 像素，立绘 512 × 512。打开缩略图总览，排除占位灰块、缺图和重复冒用。 |
| 真实去背 | 至少让柜台、王掌柜常态与蹲姿的真实灰底原图走完去背流程。逐张检查需透明的物件和人物，画布应同时存在完全透明的背景像素和可见主体像素。分别叠在浅色石板和深色木地板上查看帽檐、袖口、桌腿，不能残留矩形灰底、灰边或主体破洞。 |
| 地面与遮挡 | 叠加地图轮廓核对桌柜和水井。在调试预览中依次检查柜后 (11,11)、柜台中点 (12,12) 与柜前 (13,13)。三点屏幕横坐标均为 1024，脚底纵坐标依次为 552、576、600。柜后人物下半身被遮，柜前人物挡住柜台。移动时按实际投影后的脚底纵坐标排序。 |
| 动作轮廓 | 固定镜头来回切换五组常态与动作图，脚底参照点不跳动，蹲下时头肩确实降低。隐藏文字后，仍能从常态中辨出拔刀、抱头、举手作证、护店、发问五个姿态。 |
| 事件与记忆 | 关闭调试面板，分别回放已付与未付茶钱的演示。另用覆盖各决策的回放检查询问掌柜、询问剑客、维持拦截、证人保留意见及后续追查或撤回。观察者能指出谁问了谁、证人知道什么、捕头最后做了什么。将画面提示与实际事件和记忆对照，不能凭是否付钱预设结局。 |
| 音频与复验 | 首次交互后试听两条配乐与动作音效，检查冲突进入、解除、重置及静音。没有外部音频文件时仍需可用。Phase 5–6 在正式素材上复验人群遮挡、标记可见性与性能。 |

验收时保留资源清单、去背前后对比、柜台前后遮挡截图及关键分支短录屏。色调偏差可先在全景检查，再微调素材或环境色，避免暗色滤镜掩盖角色轮廓。
