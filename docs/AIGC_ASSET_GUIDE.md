# 《市井百态》美术与视听资产制作指南

**v1.2 · 设计稿**　[项目首页](../README.md) · [美术基准图册](./concepts/README.md) · [产品需求](./PRD.md) · [玩法规格](./GAMEPLAY_SPEC.md) · [系统架构](./ARCHITECTURE.md) · [开发与验收](./ROADMAP.md)

## 一、全局视觉规范与工程约束

**以下四张哑光版概念图是唯一正式美术基准。** 用它们核对材质、光线、人物造型、镜头与界面层次。四图均为 1672 × 941 的静态设计示意，图中人数、站位、按钮状态、台词和数值只代表某一刻。实际地图与行动遵循[玩法规格](./GAMEPLAY_SPEC.md)，界面功能遵循[产品需求](./PRD.md)。

| 基准图 | 对照画面 | 检查要点 |
| --- | --- | --- |
| [01 雨夜茶馆全景](./concepts/01-teahouse-matte.png) | 隐藏界面观察全景 | 柜台、茶桌、后院和街口层次清楚。堂内旧木干燥，堂外细雨可见，最亮处集中在灯罩内。 |
| [02 柜台前的日常交互](./concepts/02-exploration-matte.png) | 选中王掌柜 | 青衣客脚下是细虚环，王掌柜头顶是目标名签，四枚圆形按钮和输入框清晰。掷银可用，远处火盆置灰并能查看原因。 |
| [03 柜台争执](./concepts/03-conflict-matte.png) | 柜前拔刀 | 掌柜惊退、剑客伸手阻拦、阿福跑向出口。右下立绘和底部对白不挡住三人，冲突红色限于边角与状态字。 |
| [04 雷捕头的天机面板](./concepts/04-inspector-matte.png) | 展开天机观察问证 | 左侧仍能看到询问双方。右侧区分报信、目击与自述，已执行和待回应有不同标记。 |

四张整图只放在文档目录。不得把整图或裁切片段作为底图、立绘、按钮或回放帧放入 `raw_assets/`、`frontend/public/assets/` 或 `manifest.json`，也不计入第七章的 40 张必需图。制作提示用于生成各层独立素材，验收以基准图和实际运行画面为准。

### 1.1 色板与光线

参照图册中的[实测取色](./concepts/README.md#取色参考)确定木地板、街面、灯体、面板与印章的中间调。检查明暗关系时以整个场景为准。

| 区域 | 画法 | 退回修改的情况 |
| --- | --- | --- |
| 大堂与柜台 | 北宋开封市井，国风厚涂配合克制的墨线。用宽笔触画出深栗褐、灰棕的旧木接缝与磨损，弱化背景坛罐的细节。 | 地板出现水渍、雨圈、漆亮高光、灯笼倒影、长光带或人物镜像。 |
| 街口与后院 | 石板偏青灰，瓦色偏炭灰，柳叶为低饱和橄榄绿。雨丝、零星水纹和局部湿痕表现夜雨。 | 路面像镜子，整片泛蓝，大片橙色倒影抢过人物，雨丝穿过室内。 |
| 灯笼与炭火 | 纸罩柔和米黄、赭红，炭火透出暗橙。暖光只轻扫邻近木柱、衣褶与脸颊，保留暗部细节。 | 大面积泛金、强轮廓光、过曝光晕，或开启动态光后木地板变亮发油。 |
| 人物与界面 | 青衣、赭褐、靛蓝、炭黑与暗绛红区分主角，群众降低饱和度。墨青底、米白字、细金线，朱砂用于印章和警示。 | 角色靠发光描边辨认，文字压在繁密纹理上，按钮只靠颜色表示状态。 |

### 1.2 分层与动态表现

- 雨丝、水纹只在室外遮罩内播放。门窗交界按地图检查，室内可有茶汽和炭烟。灯火轻微起伏，火灾可局部增强火光。将特效关闭再打开，两种状态下大堂都应干燥无反光。
- 小人和物件独立去背。需要抠图时使用纯平中性灰 `#808080`，不用绿幕。原图不画地面投影，前端在落脚处绘制柔和接触阴影。鞋底、衣摆和帽檐不得出现灰边。
- 游戏文字、状态、图标选中态、轨迹、雷达图和角标由前端绘制。UI 随视口布局，独立于世界镜头的平移和缩放。资源名与处理尺寸见第七章。

### 1.3 通用制作提示

以下片段配合对应基准图和各节主体使用。界面文字不参与生成。

```text
[STYLE_PREFIX]
Northern Song teahouse in Kaifeng on a rainy night, hand-painted Chinese narrative game art, opaque gouache brush planes, restrained ink contours, layered muted pigments, matte surfaces, soft diffuse local lantern light, natural fabric folds, readable silhouettes. Match the supplied matte concept for materials, proportions and color.

[NEGATIVE_PROMPT]
glossy or wet indoor boards, mirrored reflections, long specular streaks, excessive bloom, hard rim light, saturated blue shadows, neon orange rain, indoor rain, magical glow, plastic 3D surfaces, modern clothing, oversized cartoon heads, lettering, UI, logos, watermark
```

## 二、场景与角色的风格统一

1. **Phase 0 核对地图。** 先按第三章绘制可开关的投影网格和障碍轮廓，再对照图 01 确定大堂、街口和后院材质。网格只用于定位。
2. **Phase 1–3 验证交互。** 原型可用透明占位图和动作文字。并行试装一组真实素材，优先检查柜台、掌柜站姿与蹲姿。对照图 02–04 验证玩家是否看得清报信、发问与作证。
3. **Phase 4 完成正式素材。** 为四位核心人物各确定一张 `*_neutral.png`。沿用同一张脸、发型、衣料和机位编辑另四种表情，再按全景视角制作地图小人。玩家以 `player_hero.png` 为准。动作图从常态小人编辑，保持同一脚底基线。
4. **Phase 5–6 复验。** 用正式资源、动态天气和实际界面完成压测与交付验收。保留实机截图和片段，标明场景与推理来源。

## 三、场景分层底图与交互物件

### 3.1 场景投影与底图

底图为 `raw_assets/backgrounds/teahouse_night_ground.png`，固定 **2048 × 1536**。每格菱形宽 48、高 24 像素，网格原点为 (1024,288)。镜头缩放前按下式定位。

```text
sx = 1024 + (gx - gy) × 24
sy =  288 + (gx + gy) × 12
```

以[地图分区与障碍](./GAMEPLAY_SPEC.md#21-空间约定)约束地面轮廓。图 01 的宽屏构图由取景实现，不拉伸底图去匹配概念图。底图只画地面和不参与遮挡、碰撞或交互的固定远景。柜台、桌椅、水井、火盆、传闻板、人物、独立灯笼和定位标记都留给其他层。

**两处通道必须能走通。** 图 01 右侧的廊柱、栏杆和绿植没有明确画出后院门洞。实际绘制时在大堂东侧 y 15–17 留出到井边的开口，南侧 x 13–15 保留街口台阶通道。用实际寻路和点击检查，装饰不能挡住入口。

下表用于美术对位，坐标变更时从地图重新投影，不另存一份前端碰撞数据。

| 检查点 | 逻辑格 | 底图像素 | 画面检查 |
| --- | --- | --- | --- |
| 柜台中点 | (12,12) | (1024,576) | 柜台沿 x=10–14、y=12 排布，前沿与脚底排序线相符。 |
| 王掌柜与青衣客 | (12,11)、(12,14) | (1048,564)、(976,600) | 隔柜对话时双方可辨，掌柜蹲下仍能看见头肩。 |
| 沈孤鸿与阿福 | (15,15)、(14,16) | (1024,648)、(976,648) | 站位同深度，护店与跑去报官的剪影不互相遮满。 |
| 雷捕头与水井 | (14,32)、(34,12) | (592,840)、(1552,840) | 街口到柜台的来路与后院取水点可辨。 |

```text
[STYLE_PREFIX] Empty ground plate, orthographic 2:1 diamond grid projection. Follow the supplied playable floor masks. Inside, dry dark chestnut planks, visible seams, scuffed matte grain, no sheen or reflected light. Outside, subdued blue-gray paving with a few darker damp patches. No people, furniture, props, rain particles, cast shadows, text or grid lines.
```

### 3.2 场景遮挡与可交互物件

原图存入 `raw_assets/props/`，1024 × 1024。使用 `[STYLE_PREFIX]`、下表主体与统一后缀 `isolated prop, 2:1 isometric projection, flat #808080 background, no ground or cast shadow`。

| 文件名 | 场景用途 | 主体提示 |
| --- | --- | --- |
| `prop_counter.png` | 五格直柜，能看到掌柜头肩 | `Low straight dark walnut counter along the projected x-axis, worn matte panels, abacus, ledger, ceramic cups.` |
| `prop_table.png` | 四处复用，每组占 3 × 3 格 | `Square dull brown timber tea table, four low stools, celadon pot and small pale cups, restrained edge wear.` |
| `prop_brazier_lit.png` | `OBJ_BRAZIER` 的 `LIT` | `Compact upright black iron brazier, small amber embers behind patterned vents, soft smoke.` |
| `prop_brazier_fire.png` | `OVERTURNED_FIRE` | `Same brazier overturned, scattered coals, compact orange flames close to the coals, no bloom or painted light pool.` |
| `prop_brazier_extinguished.png` | `EXTINGUISHED` | `Same overturned brazier, charcoal gray ash, a wisp of steam, no flame or glow.` |
| `prop_rumor_board.png` | `OBJ_RUMOR_BOARD` | `Weathered wooden noticeboard under gray tiles, pale paper slips with faint ink marks, no readable text.` |

**长柜按遮挡边分段。** 从同一张柜台图按五格前沿切出连续区域，逐段以对应格的屏幕纵坐标参与排序。相邻段不得留缝，也不增加必需图数。桌柜锚点可用同名 `.meta.json` 标定。三态火盆共用同一地面参照点，火焰高度变化不影响位置。

水井按地图位置独立绘制青灰井圈与木架，房梁点、灯光和交互标记由程序绘制。若增加 `prop_well.png`，关闭程序化井口。可选屋檐 `teahouse_eaves_overlay.png` 按全画布保留透明中心，提示为 `Matte charcoal roof tiles, sparse muted willow tips confined to corners, empty flat gray center, no highlights.` 两项附加图都不计入正式必需图。

## 四、地图小人与关键动作

原图存入 `raw_assets/sprites/`，常态图 768 × 1024。导出画布高 **128 px**，锚点 `(0.5, 0.94)`。按脚底中心对齐，袖口或手持物较宽时对称扩展画布。蹲姿上方保留透明空间，不能重新拉伸到站姿高度。

### 4.1 玩家与核心人物（5 张）

用 `[STYLE_PREFIX]`、人物主体及下列常态后缀。按图 01–02 的人物比例与衣色制作，角色朝向服从实际交互对象。

```text
[SPRITE_SUFFIX]
Full-length adult seen from a slightly elevated three-quarter angle, natural anatomy, clean readable silhouette, both feet visible on the same baseline, flat #808080 background, no floor, cast shadow or effects.
```

| 文件名 | 角色 | 主体提示 |
| --- | --- | --- |
| `player_hero.png` | 青衣客 | `Young traveler seen from behind, long muted teal robe over cream layers, tied black hair and teal ribbons, round straw hat on back, sheathed blade.` |
| `npc_boss.png` | 王掌柜 | `Stout middle-aged shopkeeper, black cloth cap, mustache and short goatee, ochre-brown robe with subtle trim, hands near waist, mild attentive face.` |
| `npc_waiter.png` | 阿福 | `Lean young waiter, indigo-blue short tunic, light cuffs, dark trousers, small topknot, off-white shoulder towel, agile posture.` |
| `npc_swordsman.png` | 沈孤鸿 | `Tall traveler in a broad straw hat, charcoal cloak with deep muted red lining, straight sword sheathed at his side, arms folded.` |
| `npc_guard.png` | 雷捕头 | `Stern bearded constable with a black fitted cloth cap, navy robe, rust-red sleeves, round badge and broad belt, upright posture.` |

### 4.2 群众与压测路人（3 张）

复用常态后缀和同一图集，按角色 ID 固定水平翻转与轻微调色。低饱和衣色与核心人物区分。室外伞面、端茶托盘等装饰可单独绘制，进入室内或改做其他动作时收起。

| 文件名 | 角色 | 主体提示 |
| --- | --- | --- |
| `npc_civilian_scholar.png` | 书生 | `Scholar in a soft gray-blue robe, simple dark headcloth, folded fan, relaxed shoulders.` |
| `npc_civilian_merchant.png` | 行商 | `Peddler in a muted clay-brown linen coat and small waist pouch, unhurried posture.` |
| `npc_civilian_woman.png` | 市井妇人 | `Townswoman in a dusty mauve outer layer and pale inner robe, dark hair bun with a small pin.` |

### 4.3 正式演示关键姿态（另 5 张）

以原角色小人为编辑输入，保持衣色、镜头、比例与脚底位置，只替换姿态。图 03 定义争执发生的瞬间，后续压低身形、起身和收势由动作切换完成。

| 文件名 | 清单 ID | 触发与退出 | 编辑提示 |
| --- | --- | --- | --- |
| `player_hero_draw.png` | `sprite_player_hero_draw` | 拔刀后切换，收刀恢复常态 | `Same teal traveler, blade visible low at his side, feet apart, no strike or light trails.` |
| `npc_boss_cower.png` | `sprite_npc_boss_cower` | 掌柜受惊抬手后缩，继而压低身体，避险结束后起身 | `Same shopkeeper, recoiling with open palms raised beside his face, shoulders pulled back and knees bent, face visible.` |
| `npc_boss_testify.png` | `sprite_npc_boss_testify` | 起身出面时切换，回避时不用 | `Same shopkeeper standing upright, one open hand lifted to address the listener, other hand close to his chest.` |
| `npc_swordsman_guard.png` | `sprite_npc_swordsman_guard` | 剑客伸掌护店，威胁解除后收势 | `Same swordsman steps between bystanders and the dispute, one open palm extended, cloak revealing muted red lining, sword stays sheathed.` |
| `npc_guard_inquire.png` | `sprite_npc_guard_inquire` | 到达证人面前才举手发问，回答或中止后放下 | `Same constable turning toward a witness, empty hand open at chest height, attentive expression.` |

### 4.4 让玩家看懂行动与证据

| 时刻 | 画面响应 |
| --- | --- |
| 收款与报案 | 收款成功才提示「王掌柜收下茶钱」。拔刀后受影响者切换姿态，阿福跑向街口时显示「阿福去报官」，送达后才标为已报案。传话用消散墨线。 |
| 收刀与查问 | 收刀后镜头回到能看清双方的位置。捕头选人后先走近，开口时才出现指向证人的短实线与问号，气泡出现后标记淡出。若决定继续拦截，保留原位并说明原因。 |
| 作证与回避 | 证人转身面向捕头。掌柜抬手，剑客收势陈述。保留意见时移开视线并标「未确认」。掌柜仅凭亲收记录确认收款，剑客仅凭连续目击说明自己没看见伤人。 |
| 处置与中止 | 放行时捕头让路，暂留时仍拦在现场。存疑散去、危机打断或重置时同步撤掉失效标记，停止旧台词。已发生的行动可按本局有效记录回查。 |

### 4.5 界面与镜头

面板用暗青底叠极淡的宣纸纤维，细金线分区，纸纹不能干扰小字号。四枚动作图标沿用佩刀、银锭、跃梁人影与炭火盆的手绘剪影。用清晰的外轮廓和留白区分形状，选中时保留细金边，去掉耀斑。脚下光圈随地面透视压扁，半透明细线围住双脚，不遮住接触阴影。立绘与头像保留有方向的笔触，帽檐、眉眼和衣领用明暗块面塑形。

- **常态参照图 02。** 左上为场景进度和传闻卷轴，右上为静音、推理来源和天机。底部四个圆形按钮与输入框显示目标和可用性。「拍案拔刀」随状态切换为「收刀」，「跃上房梁」切换为「下梁」。金边表示当前动作，禁用项降低亮度并给出原因。输入框保留草稿，旁观对白不抢焦点。
- **冲突参照图 03。** 推近与轻震遵循[产品视听规则](./PRD.md#5-视听和调试)，提供减震。墨色对话框暂时替换底栏，显示称谓、听者、台词和来源，右下立绘朝向对话区。长句换行或分页，避开报信路径。对白可随时收起，收刀快捷操作仍然有效，进入盘问前恢复底栏。
- **天机参照图 04。** 右侧抽屉约占宽屏视口 30%，左侧保留询问双方，动作栏在剩余区域居中。所选人物脚下显示细实环。首屏依次显示头像、四维情绪、所知线索和本次行动。逐条标明来源，「玩家自述已付茶钱」不能改成「已核实」。根据实际进度区分已完成、进行中或中止。底部固定「现场重试」「历史回放」，窄窗可滚动并折叠其他控制项。
- **来源始终可读。** 依实际事件显示「实时模型」「离线脚本」「本地降级」或「规则」。历史回放保留原来源并加回放标志。「现场重试」重新发起决策。用正常运行和回放各检查一次，避免把基准图里的离线标记、固定证人或示例对白写死。

## 五、四名核心人物的情绪立绘

原图存入 `raw_assets/portraits/`，1024 × 1024，导出 512 × 512 WebP。对照图 03 的右下大立绘与图 04 的圆形头像。脸、帽檐和表情在两种裁切下都要可辨。留出双手表演空间，背景简洁，露出场景的边缘由显示蒙版控制。姓名、金边和面板纹理单独绘制。

### 5.1 基准立绘（4 张）

```text
[PORTRAIT_BASE]
Square painted bust portrait, gentle three-quarter turn, eyes toward the listener, clear face and shoulders, room for expressive hands, muted charcoal backdrop. Natural skin tones, fine cloth texture, soft warm side light without bright outlines. Keep identity readable inside a circular face crop.
```

以 `[STYLE_PREFIX]` 与 `[PORTRAIT_BASE]` 为基础，沿用第四章服饰，追加对应人物特征。需要调转头像时检查衣襟、徽记和光线方向。

| 文件名 | 造型对照 | 主体提示 |
| --- | --- | --- |
| `npc_boss_neutral.png` | 图 03 的王掌柜恢复平静 | `Round-cheeked middle-aged merchant, narrow alert eyes, short black mustache and goatee, soft black cap, ochre patterned lapels, polite composure.` |
| `npc_waiter_neutral.png` | 图 01 与 03 的阿福 | `Young server with bright eyes, slim face, tied hair, indigo collar and pale shoulder towel, attentive to nearby guests.` |
| `npc_swordsman_neutral.png` | 图 01 与 03 的沈孤鸿 | `Reserved traveler with angular brows and light stubble, straw hat brim high enough to see the eyes, charcoal cloak and wine-red lining.` |
| `npc_guard_neutral.png` | 图 04 圆形头像 | `Broad-jawed constable with strong brows, neatly trimmed black beard and mustache, fitted black cap, navy and rust collar, steady watchful gaze.` |

### 5.2 四种表情变体（16 张）

编辑各自的 `*_neutral.png`，保持五官比例、发型、服饰和光线，改变眉眼、口型和手势。表情按[玩法优先级](./GAMEPLAY_SPEC.md#31-每拍的行为优先级)选择，表情与动作分别更新。人物可以一边警惕地看着捕头，一边出面作证。

| 后缀 | 编辑提示 | 角色差异 |
| --- | --- | --- |
| `_smile` | `Relax the brow, soften the eyes, lift the corners of the mouth.` | 掌柜陪笑，阿福笑得爽朗，剑客微微扬眉，捕头轻轻点头。 |
| `_fear` | `Lift the brows, widen the eyes, draw the shoulders back, keep both hands anatomically clear.` | 掌柜如图 03 张口、双手护在脸侧。阿福回望，剑客绷紧，捕头骤然警觉。 |
| `_anger` | `Draw the brows together, set the jaw, tighten the gaze, keep the original exposure.` | 掌柜气急，阿福焦灼，剑客目光冷峻，捕头厉声制止。 |
| `_alert` | `Turn the gaze toward the speaker, narrow the eyes slightly, press the lips together.` | 掌柜审视，阿福侧耳，剑客警戒，捕头如图 04 专注听证。 |

## 六、音频资产规格与生成参考

首次操作解锁音频。配乐切换、重置和静音按[产品需求](./PRD.md)执行。收刀可加轻短归鞘声。询问与作证时适当压低配乐，静音时靠动作与字幕也能看懂结果。

允许 Web Audio 合成。外部音频可选，存入 `frontend/public/assets/audio/`，不计入美术张数。建议 MP3 或 OGG、44.1 kHz，循环配乐按 -14 LUFS 配平，短音效单独试听。

| 文件名 | 时长建议 | 声音提示 |
| --- | --- | --- |
| `bgm_calm_rain.mp3` | 60–90 秒 | 稀疏古琴，檐外细雨，室内温和安静，无人声，无缝循环。 |
| `bgm_tense_combat.mp3` | 45–60 秒 | 短促鼓点和低回箫声，突出对峙的停顿，给问话留出空间，无缝循环。 |
| `sfx_draw_blade.mp3` | 0.8–1.2 秒 | 一声短而清楚的金属出鞘声。 |
| `sfx_toss_silver.mp3` | 0.6–1.0 秒 | 银两触木，余音轻短。 |
| `sfx_leap_beam.mp3` | 0.6–0.9 秒 | 衣袖掠过，木梁轻响。 |
| `sfx_kick_brazier.mp3` | 1.2–1.8 秒 | 铁盆落地，接炭火噼啪声。 |
| `sfx_gossip_chime.mp3` | 0.5–0.8 秒 | 关键传话用轻铃与纸笔声，普通人群扩散不叠播。 |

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

灰底物件和小人去背后再检查 Alpha 包围盒。已有透明通道的成品保留有效 Alpha。底图保留背景，立绘保持完整构图。按第三、四章标定物件与姿态锚点，清单中显式区分正式资源和占位资源。

### 7.3 正式演示验收

| 检查 | 操作与通过条件 |
| --- | --- |
| 文件和规格 | 按 7.1 核对 40 个必需 ID 和实际文件，逐张解码。底图 2048 × 1536，人物画布高 128 像素，立绘 512 × 512。打开缩略图总览，排除占位灰块、缺图和重复冒用。检查打包目录与加载记录，四张文档基准图均不在其中。 |
| 真实去背 | 至少让柜台、王掌柜常态与蹲姿的真实灰底原图走完去背流程。逐张检查需透明的物件和人物，画布应同时存在完全透明的背景像素和可见主体像素。分别叠在浅色石板和深色木地板上查看帽檐、袖口、桌腿，不能残留矩形灰底、灰边或主体破洞。 |
| 地面与遮挡 | 叠加地图轮廓核对桌柜和水井。在调试预览中依次检查柜后 (11,11)、柜台中点 (12,12) 与柜前 (13,13)。三点屏幕横坐标均为 1024，脚底纵坐标依次为 552、576、600。柜后人物下半身被遮，柜前人物挡住柜台。移动时按实际投影后的脚底纵坐标排序。 |
| 画面与界面 | 核对图 01 的室内外材质和两个通道、图 02 的选中与禁用状态、图 03 的人物反应和对白空间、图 04 的证据来源与动作进度。开启动态灯雨、切换证人、窗口变窄和出现最长对白时重复检查。 |
| 动作轮廓 | 固定镜头来回切换五组常态与动作图，脚底参照点不跳动，蹲下时头肩确实降低。隐藏文字后，仍能从常态中辨出拔刀、受惊抬手后缩、举手作证、伸掌护店、发问五个姿态。 |
| 事件与记忆 | 关闭调试面板，分别回放已付与未付茶钱的演示。再回放询问掌柜、询问剑客与维持拦截三条分支，覆盖证人保留意见、放行和暂留。观察者能指出谁问了谁、证人知道什么、捕头最后做了什么。将画面提示与实际事件和记忆对照，不能凭是否付钱预设结局。 |
| 音频与复验 | 首次交互后试听两条配乐与动作音效，检查冲突进入、解除、重置及静音。没有外部音频文件时仍需可用。Phase 5–6 在正式素材上复验人群遮挡、标记可见性与性能。 |

**对照留档。** 依第一章顺序保存四张同状态实机截图，标明视口、场景、来源和差异。另存一段从选人到问证的连续录屏，检查脚底、手势、消息切换、天机开合和声音。保留资源清单、去背前后对比与遮挡截图。首轮试玩按[开发与验收](./ROADMAP.md)中 Phase 4 的标准判定。
