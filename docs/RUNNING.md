# 雨夜清风 · 汴河夜簿运行与验证

当前版本包含七夜剧情和独立的茶馆闲游。仓库起点为 `7a6c80e`，原始[玩法规格](GAMEPLAY_SPEC.md)、[架构](ARCHITECTURE.md)和[路线图](ROADMAP.md)描述的是闲游中的模拟场景。

## 汴河夜簿

- 选择新游戏开始调查。1 至 4 切换地点或选择当前答复。点击地面行走、点击名签走近调查。J 打开手账，Esc 离开对话或打开设置。每夜可回访标有「追」的证人，出示物证不消耗行动。答错可以换证物。
- 清风茶馆的点茶和汴河码头的摆渡各限每夜一次。提交前可以撤回。只要拿到一份调查结果就能进入灯下推案。先选两件证物与一条推论，覆核一次后仍可改选或继续查访。证据不足也可以存疑收卷。交情达到 2 后，在推理界面能请求那个人帮忙，每位故人每卷一次。
- 「再问一句」提供离线对话和可选的模型回应。线上只传当前问题、角色身份、交情和已说出的本人台词，不提供后续答案。对话不改写证据。主线的判断、回访、奖惩和结局都由本地规则决定。
- 本机为单人进度，使用同一服务的窗口共用一套存档。SQLite 默认路径为 `.local/nightbook.sqlite3`，可用 `STORY_DB` 覆盖。每次确认行动会保存进度，尚未提交的茶局、船路、物证选择、角色在画面中的坐标与私问内容不存档。跨窗口提交过期操作会刷新进度。新游戏覆盖自动档，保留手动档与收藏。Compose 将存档放入 `nightbook` 命名卷，删除卷会删除存档。
- 七夜正文与结局见 [story_content.py](../backend/story_content.py)，规则见 [story.py](../backend/story.py)，追问见 [story_witnesses.py](../backend/story_witnesses.py)，点茶与摆渡见 [story_games.py](../backend/story_games.py)。新素材及内置 ImageGen 提示词分为[场景与人物](../frontend/src/story/MAP_ART.md)、[题字与晨景](../frontend/public/assets/story/ui/README.md)、[物证与茶桌](../frontend/public/assets/story/play/README.md)。

### 实机检查

本机 Windows、Python 3.13、Node.js 24 和 Chrome。前端生产构建通过。`python scripts/check_story.py` 在临时数据库内按常规操作走完一条七夜路线，检查了存读档、改判与结局。已构建前端并安装 Playwright 后，`python scripts/capture_story.py` 会启动隔离的离线实例，用浏览器走完第一夜并在 [docs/evidence/story](evidence/story/) 更新截图。另在浏览器验证过[回访掌柜](evidence/story/11-cross.jpg)、出示物证及借银。没有逐条走完所有分支或做外部玩家测试，本轮未调用在线模型。

## 启动

Windows 本地使用 Python 3.13 和 Node.js 24 开发。后端至少需要 Python 3.11。PowerShell 在项目根目录执行 `./start.ps1` 会创建虚拟环境、安装依赖、构建界面，在 [127.0.0.1:5173](http://127.0.0.1:5173) 提供页面、WebSocket 和 API。脚本使用 Windows 的 `py` 启动器和 `npm.cmd`。如果已经启动了本机演示，直接打开页面即可。不要同时占用同一端口。

分开开发时，先在根目录建立环境并启动后端。

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers
```

另开一个终端，在根目录启动 Vite。Vite 会把 API 和 WebSocket 请求转到本机 8000 端口。

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev -- --host 127.0.0.1
```

macOS 或 Linux 下用 `python3 -m venv .venv`、`.venv/bin/python` 和 `npm` 替换对应命令。单进程部署先执行 `npm --prefix frontend run build`，再把 Uvicorn 端口改为 5173。单个进程持有闲游世界，不能启用多 Worker。关闭进程会清除闲游案情和回放，七夜存档保留。

另提供 `docker compose up --build`，由 nginx 统一代理，后端策略目录只读挂载。基础配置不挂载根目录密钥文件。使用本机 `apikey.txt` 时运行 `docker compose -f compose.yaml -f compose.deepseek.yaml up --build`，只将该文件只读挂载到后端。可访问 [健康检查](http://127.0.0.1:5173/health)。用 `docker compose down` 停止容器。容器构建和启动时间尚未实测。

## 茶馆闲游操作

从主菜单选择「茶馆闲游」，或打开 [闲游入口](http://127.0.0.1:5173/#teahouse)。以下按键和演示步骤在闲游中使用。

| 操作 | 作用 |
| --- | --- |
| 点击地面 / 人物 | 寻路 / 选择交互对象。再次点人可回看近期台词 |
| 拖动 / 滚轮 / Home | 平移镜头 / 缩放 / 回到玩家 |
| 1 / 2 / 3 / 4 | 拔刀或收刀 / 向选中者掷 50 两 / 上梁或下梁 / 踢火盆 |
| Enter / Esc | 交谈或提交 / 关闭对白、抽屉、弹层或退出回放 |
| I / H / M | 天机 / 显隐界面 / 静音。第一次操作解锁音频 |
| ? | 查看操作指引。陈述时点击范句只填入草稿，确认后再发给捕头 |

只允许一位操作者，第二个页面可以旁观。因网络中断重连时，客户端接受当前快照，未确认的动作不会自动重发。默认权限用于本机演示，勿直接暴露到公网。若配置 `ADMIN_TOKEN`，控制页可使用 `/?token=演示令牌`，未带令牌的页面只读。令牌会出现在本机浏览历史中，勿分享带令牌的地址。该令牌和模型密钥须分开管理。

### 主展示

- 出生时默认选中王掌柜。按 2 等他收钱，按 1 拔刀。观察王掌柜、沈孤鸿、阿福，以及街口的雷捕头。
- 等待「拦下盘问」，按 1 收刀。向捕头陈述，或等 6 秒。首次动笔会把本轮期限延至总计 20 秒。证人回答后才会形成处置。未付钱则无法取得掌柜的收讫证言。
- 天机可查看本人所知、关系和决定。选择「现场重试」恢复收刀后的同一现场，陈述或选择保持沉默后继续。「历史回放」只读，现场时钟仍在运行。当前保留最近 5 案，长时间僵持的回放有帧数上限。压测期间不录制回放。
- 无模型密钥时，默认脚本先问可达的掌柜，其次问剑客。要预览另一走向，在「天机 → 推理方式」或重试界面选择指定分支。改写台词不会让默认脚本切换证人。重置茶馆保留当前分支，切换到「DeepSeek · 自动」才会重新启用在线推理。

### 独立场景

1. **房梁与火警**。大堂拔刀后按 3 上梁旁观，再按 3 下梁。走近火盆，例如 (16,17)，按 4 踢翻。阿福在室内时会出后院取水，其余人疏散。火势也可在 20 秒后自行消退。
2. **策略重载**。进入天机的「拦下盘问」预设，向雷捕头投银。暂停后将 [npc_rules.py](../backend/policies/npc_rules.py) 的 `GUARD_BRIBE_THRESHOLD` 从 999999 改为 50，按「重载策略」，恢复再投。演示后改回并重载。配置 `WATCH_POLICY=1` 可开启文件监听。策略是受信任的本地 Python 文件，仅可由维护者编辑。
3. **人群**。选择分散或热点，常驻 20 人之外增加 200 人，关闭后移除。天机展示客户端帧率，服务端最近 120 拍计算时间、开帧间隔、请求与降级计数。该曲线无法替代正式性能报告。

## 可选模型与数据范围

纯离线启动可在 PowerShell 中先执行 `$env:TEAHOUSE_OFFLINE='1'`。恢复自动检测使用 `$env:TEAHOUSE_OFFLINE='0'` 并重新启动。无密钥时也会使用离线脚本。

1. 常规 DeepSeek 接入可在项目根目录用 UTF-8 单行保存 `apikey.txt` 或 `apikey`，也可设置优先级更高的 `DEEPSEEK_API_KEY`。这三种来源只使用官方端点 `https://api.deepseek.com`，默认模型 `deepseek-flash`，可用 `DEEPSEEK_MODEL` 指定。使用[官方 JSON 模式](https://api-docs.deepseek.com/zh-cn/guides/json_mode/)，关闭思考模式以缩短交互等待。角色用短序号选择行动与引用，服务端还原为本轮有效的角色、话题与记忆编号。
2. 已有其他服务时，显式配置的 `LLM_API_KEY` 优先于上述来源，配合 `LLM_BASE_URL` 和 `LLM_MODEL` 使用。通用接口默认地址为 `https://api.openai.com/v1`，默认模型为 `gpt-4o-mini`，需支持 Chat Completions 的严格 JSON Schema。不能将任何密钥放入前端、截图或提交记录。
3. 自动模式会把本轮发言和该角色最多五条相关记忆交给配置的服务。闲谈允许简短口语，涉及查问和证词的台词由可核验的记录约束。角色的近期私聊只保存在本局内存，管理者可查看，原始玩家输入不会写进回放。请勿在游戏内输入敏感信息。
4. 报案、走位、群众日程与传闻都在本地运行。查问和证言分别调用一次模型。单次超时 3 秒，失败或非法提议标为本地降级，不自动重试。切到任一离线分支后，闲谈、查问、证言与梁上决定都停止调用模型。天机可以核对请求、耗时和降级原因。

## 当前证据及范围

Windows 本机，Python 3.13、Node.js 24.18.0、桌面 Chrome。最初的离线事件记录来自原型 0.1，DeepSeek 实测和新版界面来自 0.2。

| 事项 | 结果与复现方式 |
| --- | --- |
| 离线案件 | 通过。用虚拟环境中的 `python scripts/check_case.py` 以真实玩家指令驱动模拟，省去模型等待。付款并陈述后放行，跳过付款且沉默则暂留后散去。[事件记录](evidence/offline-cases.json) |
| 前端 | `npm --prefix frontend run build` 通过类型检查与生产构建。浏览器完成一次付款、拔刀、报案、收刀、陈述、放行、现场重试和沉默后再次放行 |
| 实机画面 | [全景](evidence/01-teahouse.jpg) · [日常](evidence/02-exploration.jpg) · [争执](evidence/03-conflict.jpg) · [天机](evidence/04-inspector.jpg)。离线脚本，1672 × 941，按逻辑地图取景。原型使用独立人物和物件图集、程序绘制地板及 Web Audio。截图修正了柜台遮挡和气泡位置。未做正式双分辨率验收、录屏、外部试玩或音频听审 |
| 模型对照 | [A 组首对样例](evidence/deepseek-pair.json)中，默认脚本两次都问掌柜，DeepSeek 和规则基线都分别问掌柜和剑客，实际问话送达。DeepSeek 的两次查问与两次作证共 3,262 token，均未降级。另有[浏览器闲谈](evidence/deepseek-chat.jpg)一次，634 token。样本量不足以证明模型超过规则基线，A 组另 28 次及 B 至 E 的受控批量评测未执行 |
| 可靠性 | 已实现异步推理、超时、取消、策略候选校验、重连和分散/热点人群入口。未做全套故障注入、持续交互压测和容器复验。副场景尚未逐项完成浏览器验收 |

在已启动、刚重置且没有其他操作者的离线实例上，安装可选依赖 `pip install playwright==1.66.0` 后可用 `python scripts/capture_demo.py` 通过本机 Chrome 操作界面并更新四张截图。该命令会实际推进当前茶馆。

语义对照运行 `python scripts/evaluate_semantics.py --sample` 可检查第一对离线台词。加上 `--live --output pair.json` 可调用已配置的模型复现首对，含证言最多 4 次计费请求。去掉 `--sample` 会跑每组 30 次，含证言最多 60 次计费请求。未加 `--live` 时强制离线，密钥文件的存在不会改变这一点。

正式素材工具需要 `Pillow==12.2.0`。按[资产指南](AIGC_ASSET_GUIDE.md)准备原图后，用 `python scripts/process_assets.py` 生成 WebP 与清单，`python scripts/process_assets.py --check` 校验。当前实机加载[场景图集](../frontend/src/scene/ART.md)和[立绘图集](../frontend/public/assets/ui/README.md)。正式的 40 张独立素材及其运行时切换仍待完成。
