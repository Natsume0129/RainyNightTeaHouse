import {useEffect, useState} from 'react'
import {Corners, Icon, Portrait} from './art'
import {admin} from './connection'
import type {Decision, Emotions, Inspector as Detail, Memory, NPC, Source, World} from './types'

export const sourceLabel: Record<Source, string> = {
  LLM:'实时模型', MOCK_LLM:'离线脚本', RULE:'规则', FALLBACK_LOCAL:'本地降级'
}
export function describeSource(w: World, source: Source) {
  if (source === 'LLM' && w.provider) return w.provider + ' · 实时'
  return sourceLabel[source]
}
const states: Record<string,string> = {
  COWER:'避让', COMBAT:'拦阻', REPORT:'报官', INTERCEPT:'拦截', FLEE:'疏散', EXTINGUISH:'救火',
  INQUIRE:'查问中', SEARCH:'搜寻', PATROL:'巡游', IDLE:'候着', CHAT:'交谈', DISCUSS:'商议',
  TESTIFY:'作证', WITHHOLD:'回避', RETURN:'返回', WAIT:'等候'
}
const people: Record<string, string> = {
  npc_boss: '王掌柜', npc_guard: '雷捕头', npc_waiter: '阿福', npc_swordsman: '沈孤鸿', player:'青衣客'
}
function provenance(m: Memory) {
  const from = people[m.provider || ''] || '旁人'
  switch (m.source) {
    case 'DIRECT': return '亲身经历'
    case 'PLAYER': return '玩家自述'
    case 'REPORT': return from + '报信'
    case 'TESTIMONY': return from + '作证'
    case 'RUMOR': return from + '转述'
    default: return m.source
  }
}
function Radar({values: {fear, anger, favor, alert}}: {values: Emotions}) {
  const pts = [[80,60-alert*.38],[80+anger*.38,60],[80,60+fear*.38],[80-favor*.38,60]]
  const label = '警觉 ' + alert + '，愤怒 ' + anger + '，恐惧 ' + fear + '，好感 ' + favor
  return <svg className="radar" viewBox="0 0 160 120" aria-label={label} role="img">
    <title>{label}</title>
    <g stroke="#eacd8b" fill="none" strokeWidth=".8">
      <path d="M80 22 118 60 80 98 42 60Z"/><path opacity=".55" d="M42 60H118M80 22V98M80 41 99 60 80 79 61 60Z"/>
      <polygon points={pts.map(p=>p.join(',')).join(' ')} fill="#519487ad" stroke="#87c5a4"/>
      {pts.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="1.7" fill="#ffeaac"/>)}
    </g>
    <g fill="currentColor" fontSize="13" textAnchor="middle">
      <text x="80" y="15">警觉</text><text x="80" y="113">恐惧</text>
      <text x="139" y="64">愤怒</text><text x="21" y="64">好感</text>
    </g>
  </svg>
}

type Control = (path: string, payload?: Record<string, unknown>) => void
export function BranchSelector({world:w,onManage}: {world:World;onManage:Control}) {
  return <select aria-label="推理分支" value={w.branch} onChange={e => onManage('branch',{branch:e.target.value})}>
    <option value="auto">{w.provider ? w.provider + ' · 自动' : '自动 · 未配置模型'}</option>
    <option value="offline">离线 · 自动脚本</option>
    <option value="boss">离线 · 问掌柜</option>
    <option value="swordsman">离线 · 问剑客</option>
    <option value="hold">离线 · 继续拦截</option>
    <option value="withhold">离线 · 保留意见</option>
  </select>
}
type Props = {
  world: World; npc: NPC; decisions: Decision[]; playing: boolean; online: boolean; mode: string
  onClose: () => void; onSelect: (id: string) => void; onManage: Control; onHistory: () => void
  reduced: boolean; onReduce: (value: boolean) => void; samples: number[]
}

function Progress({world,npc}: Pick<Props,'world'|'npc'>) {
  const c = world.case, who = c?.target_npc_id && people[c.target_npc_id]
  if (world.objects.brazier === 'OVERTURNED_FIRE') return <p>火警 · {states[npc.fsm_state] || npc.fsm_state}</p>
  if (!c || npc.npc_id !== 'npc_guard') return <p>{states[npc.fsm_state] || npc.fsm_state} · {npc.name}</p>
  return <ol className="steps">
    {c.reported && <li>收到报信</li>}
    {who && <li>选择询问{who}</li>}
    {c.asked && <li>已当面发问</li>}
    {c.testimony && <li>已采纳证言</li>}
    <li className={c.result ? '' : 'active'}>{c.stage === 'ANSWER' && who ? '等待' + who + '回应' : c.label}</li>
  </ol>
}

function Metrics({world: w, samples}: Pick<Props,'world'|'samples'>) {
  const [fps, setFps] = useState(0)
  useEffect(() => {
    let start = performance.now(), frames = 0, id: number
    function next(time:number) {
      frames++
      if (time - start >= 1000) {
        setFps(Math.round(frames * 1000 / (time - start)))
        frames = 0
        start = time
      }
      id = requestAnimationFrame(next)
    }
    id = requestAnimationFrame(next)
    return () => cancelAnimationFrame(id)
  }, [])
  const m = w.metrics
  return <>
    <p>{w.npcs.length} 人 · {fps || '…'} FPS · 第 {w.tick} 拍</p>
    <svg className="curve" viewBox="0 0 360 48" aria-label="最近 120 拍逻辑耗时，虚线为 10 毫秒">
      <path d="M0 18H360" stroke="#aa884b" strokeDasharray="3 4"/>
      <polyline points={samples.map((ms,i) => [i*3, Math.max(0,48 - ms*3)].join(',')).join(' ')}
        stroke="#86cbb0" strokeWidth="1.4" fill="none"/>
    </svg>
    <p>计算 {m.tick_ms.toFixed(2)} ms · 间隔 {Math.round(m.interval_ms)} ms</p>
    <p>实时调用 {m.calls} · 令牌 {m.tokens ?? '未知'} · 降级 {m.fallbacks}</p>
    <p>在途 {m.pending} · 排队 {m.queue} · 取消 {m.cancelled} · 限流 {m.rate_limited}</p>
    <p>世界 {w.world_epoch} · 试验 {w.run_id}</p>
  </>
}

function DecisionEntry({record: d, world:w}: {record: Decision; world: World}) {
  return <li>
    <b>{people[d.npc_id] || d.npc_id} · {describeSource(w,d.source)} · {d.action ? Math.round(d.elapsed_ms) + ' ms' : d.status}</b>
    <p>{d.summary}</p>
    <p>{d.action} {people[d.target_npc_id || '']} · {d.status} {d.reason}</p>
    <p>可见 {d.visible_ids.join('、') || '无'}<br/>引用 {d.memory_ids.join('、') || '无'}</p>
    <small>{d.decision_id} · 第 {d.tick} 拍</small>
  </li>
}

export function Inspector({world: w, npc, decisions, onClose, onSelect, onManage, onHistory,
                           reduced, onReduce, playing, online, mode, samples}: Props) {
  const [detail,setDetail] = useState<Detail>()
  const [error,setError] = useState(false)
  const [expanded,setExpanded] = useState(false)
  const id = npc.npc_id
  const group = Math.floor(w.tick / 8)
  useEffect(() => {
    if (playing || !online || !w.admin) return
    const controller = new AbortController()
    admin<Detail>('inspector/' + encodeURIComponent(id), undefined, controller.signal)
      .then(data => {if (!controller.signal.aborted) {setDetail(data); setError(false)}})
      .catch(() => {if (!controller.signal.aborted) setError(true)})
    return () => controller.abort()
  }, [id, w.world_epoch, w.admin, playing, online, group, w.case?.case_revision])
  const active = detail?.npc.npc_id === id && !playing && w.admin && !error ? detail : undefined
  const canManage = online && !playing && w.admin && w.control
  const emotions = npc.emotions
  const log = (decisions.length ? decisions : active?.decisions || []).filter(d=>d.run_id === w.run_id)
  const latest = log.find(d=>d.npc_id === npc.npc_id)
  const fallback = latest?.source === 'FALLBACK_LOCAL'
  return <aside className="inspector" aria-label="天机">
    <Corners/>
    <header><span className="seal">天机</span><span className="origin" title={w.model || mode}>{mode}</span>
      <button aria-label="收起天机" className="round" onClick={onClose}><Icon name="close"/></button>
    </header>
    <div className="reading">
      {!playing && (w.provider || canManage) && <details className="methods">
        <summary>推理方式{w.branch === 'auto' && w.provider === 'DeepSeek' ? ' · 按用量计费' : '与分支'}</summary>
        {canManage && <BranchSelector world={w} onManage={onManage}/>}
        {w.provider === 'DeepSeek' && <p>自动模式下，陈述及相关角色记忆发送至 DeepSeek，按用量计费。选择离线分支可停用在线推理。</p>}
        {w.model && <p>已配置模型　{w.model}</p>}
        <p>离线脚本默认先问掌柜。指定分支只演示这一条查问路径。</p>
      </details>}
      <div className="profile">
        {npc.tier === 'core' && <Portrait npc={npc}/>}
        <div className="identity">
          <select aria-label="查看人物" value={id} onChange={e => onSelect(e.target.value)}>
            {w.npcs.filter(n => n.tier === 'core' || n.npc_id === id).map(n =>
              <option key={n.npc_id} value={n.npc_id}>{n.name}</option>)}
          </select>
          <span className="origin">{states[npc.fsm_state] || npc.fsm_state}</span>
        </div>
        <Radar values={emotions}/>
      </div>
      <h2><Icon name="cloud"/>所知线索</h2>
      {active?.memories.length ? <ul className="clues">
        {active.memories.slice(0,5).map(m => <li key={m.memory_id} title={m.memory_id + ' · 可信度 ' + m.confidence}>
          <Icon name={m.source === 'PLAYER' ? 'talk' : m.source === 'DIRECT' ? 'eye' : 'scroll'}/>
          <span>{provenance(m)}</span><span>{m.text}</span>
        </li>)}
      </ul> : <p>{playing ? '回放仅展示当时的行动与记录。' : !w.admin ? '旁观者不可查看个人记忆。' :
        error ? '暂时无法读取线索' : active ? '尚无相关见闻' : '正在查阅…'}</p>}
      <h2><Icon name="cloud"/>本次行动</h2>
      <Progress world={w} npc={npc}/>
      {latest && <div className={'last-decision' + (fallback ? ' fallback' : '')}>
        {latest.summary} · {describeSource(w,latest.source)} · {latest.action ? latest.elapsed_ms + ' ms' : latest.status}
        {fallback && latest.reason && <p>{latest.reason}</p>}
      </div>}
      <details className="details"><summary>心绪与交情</summary>
        <p>{active?.goal}</p>
        <p>恐惧 {emotions.fear} · 愤怒 {emotions.anger} · 好感 {emotions.favor} · 警觉 {emotions.alert}</p>
        {active && Object.entries(active.trust).map(([key,v]) => <p key={key}>对{people[key]}的信任　{v}</p>)}
      </details>
      <details className="details"><summary>决策记录 · {log.length}</summary>
        <ul className="logs">{log.map(d => <DecisionEntry key={d.decision_id} record={d} world={w}/>)}</ul>
      </details>
      {!playing && <details className="details" onToggle={e => setExpanded(e.currentTarget.open)}>
        <summary>运行数据与演示控制</summary>
        {expanded && <Metrics world={w} samples={samples}/>}
        <p>策略 v{w.policy_version} · 收银门槛 {w.threshold} 两</p>
        <label><input type="checkbox" checked={reduced} onChange={e=>onReduce(e.target.checked)}/> 减弱震动</label>
        {canManage && <div className="tools">
          <label>压测人群
            <select value={w.stress} onChange={e => onManage('stress',{mode:e.target.value})}>
              <option value="off">关闭压测</option><option value="spread">分散 · 加 200 人</option>
              <option value="hotspot">热点 · 加 200 人</option>
            </select>
          </label>
          <button disabled={w.stress !== 'off'} onClick={() => onManage('pause',{paused:!w.paused})}>{w.paused ? '恢复' : '暂停'}时钟</button>
          <button onClick={() => onManage('reload')}>重载策略</button>
          <button onClick={() => onManage('scenario',{scenario:'intercept'})}>拦下盘问</button>
          <button onClick={() => onManage('reset')}>重置茶馆</button>
        </div>}
      </details>}
    </div>
    {!playing && <footer>
      <button onClick={() => onManage('scenario',{scenario:'retry'})} disabled={!canManage || !w.can_retry}
        title="重回收刀后、陈述前的现场"><Icon name="retry"/>现场重试</button>
      <button onClick={onHistory} disabled={!online || !w.admin || !w.replays.length}><Icon name="play"/>历史回放</button>
    </footer>}
  </aside>
}
