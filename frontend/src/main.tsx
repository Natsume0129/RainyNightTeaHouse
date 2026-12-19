import {useCallback, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Scene} from './scene'
import {TeaHouseAudio} from './audio'
import {Icon, Corners, Portrait} from './art'
import {BranchSelector, describeSource, Inspector} from './Inspector'
import {CaseRecap, examples, Guide} from './guidance'
import {admin, pushEvent, useConnection, type Replay} from './connection'
import type {GameEvent, NPC, World} from './types'
import './style.css'
import {NightBook} from './story/NightBook'

const audio = new TeaHouseAudio()
const guard = 'npc_guard'
const boss = 'npc_boss'
const byNewest = (events: GameEvent[], test: (e: GameEvent) => boolean) => [...events].reverse().find(test)

function actions(w: World, target?: NPC) {
  const {hidden,blade,position:{x,y}} = w.player
  const floor = hidden ? '请先下梁' : ''
  const hall = x >= 4 && x <= 28 && y >= 13 && y <= 28
  const distant = target && Math.hypot(x-target.position.x, y-target.position.y) > 5
  return [
    {icon:'blade', label:blade ? '收刀' : '拍案拔刀', reason:floor,
      payload:{action:'ACTION_DRAW_BLADE',mode:blade?'sheathe':'draw'}},
    {icon:'silver', label:'掷碎银', reason:floor || (target?.tier === 'crowd' ? '请选一位能收银的人' :
      distant ? '请靠近对方至 5 格内' : ''),
      payload:{action:'ACTION_TOSS_SILVER',amount:50,target_npc_id:target?.npc_id}},
    {icon:'beam', label:hidden?'下梁':'跃上房梁', reason:!hidden && !hall ? '请先走到大堂' : '',
      payload:{action:'ACTION_LEAP_BEAM', mode:hidden?'down':'up'}},
    {icon:'fire',label:'踢翻火盆',reason:floor || (w.objects.brazier !== 'LIT' ? '火盆已翻倒' :
      !hall || Math.hypot(x-16, y-20) > 4 ? '请靠近火盆至 4 格内' : ''),
      payload:{action:'ACTION_KICK_BRAZIER'}},
  ] as const
}

function usePlayback() {
  const [record,setRecord] = useState<Replay>()
  const [index,setIndex] = useState(0)
  const [paused,setPaused] = useState(false)
  const frame = record?.frames[index]
  useEffect(() => {
    if (!record || paused || index >= record.frames.length-1) return
    const ticks = record.frames[index+1].world.tick - record.frames[index].world.tick
    const timer = setTimeout(() => setIndex(index+1), Math.max(ticks,1)*200)
    return () => clearTimeout(timer)
  }, [record,index,paused])
  const recent: GameEvent[] = []
  if (record && frame) {
    for (let i = index; i >= 0 && record.frames[i].world.tick >= frame.world.tick-32; i--)
      recent.unshift(...record.frames[i].events)
  }
  return {
    record, frame, index, setIndex, paused, setPaused, events:recent.reduce(pushEvent,[] as GameEvent[]),
    change: (value?: Replay) => {setRecord(value); setIndex(0); setPaused(false)},
  }
}

function App() {
  const [toast,setToast] = useState('')
  const toastTimer = useRef<number>()
  const notify = useCallback((text: string) => {
    setToast(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3100)
  }, [])
  const live = useConnection(notify)
  const replay = usePlayback()
  const playing = !!replay.frame
  const world = replay.frame?.world || live.world
  const events = playing ? replay.events : live.events
  const [selection,setSelection] = useState<string|null>(boss)
  const [drawer,setDrawer] = useState(false)
  const [hidden,setHidden] = useState(false)
  const [popup,setPopup] = useState<'history'|'board'|'confirm'|'guide'|'recap'|null>(null)
  const [guide,setGuide] = useState(true)
  const [paid,setPaid] = useState(false)
  const [muted,setMuted] = useState(false)
  const [reduced,setReduced] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [draft,setDraft] = useState('')
  const [lastAction,setLastAction] = useState(1)
  const [dismissed,setDismissed] = useState('')
  const [quote,setQuote] = useState<GameEvent>()
  const request = useRef<{path:string; payload:Record<string,unknown>}>()
  const signaled = useRef('')
  const cueIds = useRef(new Set<string>())
  const samples = useRef<number[]>([])
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const stage = world?.case?.stage
  const epoch = world?.world_epoch
  const rehearsal = (playing ? 'history:' : 'live:') + epoch
  const active = world?.npcs.find(n=>n.npc_id === selection)
  const currentTarget = world?.choosing ? guard : active?.npc_id
  const blocked = !live.online ? '连接中断，请稍候' : !world?.control ? '当前为只读旁观' :
    world.paused ? '演示时钟已暂停' : playing ? '历史回放中' : ''

  useEffect(() => {
    window.addEventListener('pointerdown',audio.unlock)
    window.addEventListener('keydown',audio.unlock)
    return () => {
      window.removeEventListener('pointerdown',audio.unlock)
      window.removeEventListener('keydown',audio.unlock)
      audio.close()
      clearTimeout(toastTimer.current)
    }
  }, [])
  useEffect(()=>audio.mute(muted),[muted])
  useEffect(()=>{
    if (!popup) return
    const before = document.activeElement
    const element = dialog.current
    element?.querySelector('button')?.focus({preventScroll:true})
    audio.cue('PAGE')
    function trap(e:KeyboardEvent) {
      if (e.key !== 'Tab' || !element) return
      const buttons = element.querySelectorAll<HTMLElement>('button:not([disabled]), select')
      const first = buttons[0], last = buttons[buttons.length-1]
      if (e.shiftKey && document.activeElement === first) {e.preventDefault(); last?.focus()}
      else if (!e.shiftKey && document.activeElement === last) {e.preventDefault(); first?.focus()}
    }
    window.addEventListener('keydown',trap)
    return () => {
      window.removeEventListener('keydown',trap)
      if (before instanceof HTMLElement && before.isConnected) before.focus({preventScroll:true})
    }
  }, [popup])
  useEffect(()=>{
    setDraft('')
    setQuote(undefined)
    setDismissed('')
    setLastAction(1)
    setPaid(false)
    setPopup(null)
    setSelection(world?.choosing || world?.scenario === 'intercept' ? guard : boss)
    signaled.current = ''
    cueIds.current.clear()
    samples.current = []
    audio.mix(world?.music === 'tense', true)
  }, [rehearsal])
  useEffect(() => {
    if (!world) return
    samples.current.push(world.metrics.tick_ms)
    if (samples.current.length > 120) samples.current.shift()
  }, [world?.tick])
  useEffect(() => {audio.mix(world?.music === 'tense')}, [world?.music])
  useEffect(() => {
    for (const event of events) {
      if (cueIds.current.has(event.event_id)) continue
      cueIds.current.add(event.event_id)
      if (cueIds.current.size > 1024) cueIds.current.delete(cueIds.current.values().next().value!)
      audio.cue(event.kind)
      if (['DRAW','FIRE','BEAM_UP','BEAM_DOWN','SHEATHE','RELEASED','DISMISSED','HOLD'].includes(event.kind)) {
        setQuote(undefined)
        setGuide(false)
        setToast('')
      }
      if (event.kind === 'SILVER' && !playing) {
        if (event.npc_id === boss) {setPaid(true); setLastAction(0)}
        notify(event.text)
      }
      if (event.kind === 'CHAT' && event.target_npc_id === 'player' &&
        !(event.npc_id === boss && events.some(e=>e.kind === 'DRAW' && e.tick === event.tick))) setQuote(event)
    }
  }, [events, notify])
  useEffect(() => {
    if (stage === 'WAIT' || stage === 'CONTROL') {
      setSelection(guard)
      setQuote(undefined)
      if (stage === 'CONTROL') setLastAction(0)
    }
    if (stage) setGuide(false)
    if (stage === 'WAIT' && !playing && !popup && !blocked && matchMedia('(pointer:fine)').matches)
      input.current?.focus({preventScroll:true})
  }, [stage, rehearsal])

  async function manage(path:string,payload:Record<string,unknown>={},confirmed=false) {
    if (!world?.admin || !world.control || playing || !live.online) return
    if (!confirmed && (path === 'reset' || (path === 'scenario' && payload.scenario === 'intercept'))) {
      request.current = {path,payload}
      setPopup('confirm')
      return
    }
    try {
      const answer = await admin<{message?:string}>(path,payload)
      if (path === 'scenario' || path === 'reset') {
        setDrawer(false)
        setToast('')
        setGuide(path === 'reset')
      } else if (path === 'reload') notify(answer.message || '策略已校验，请查看版本与门槛')
      else if (path === 'branch') notify(payload.branch === 'auto' && world.provider ? '已启用实时推理' : '已启用离线脚本')
    } catch (e) {notify((e as Error).message)}
  }

  async function viewHistory(runId:string,caseId:string) {
    try {
      const replayData = await admin<Replay>('replay/' + encodeURIComponent(runId) + '/' + encodeURIComponent(caseId))
      if (!replayData.frames?.length) throw new Error('此案暂无可回放画面')
      setPopup(null)
      setDrawer(false)
      replay.change(replayData)
    } catch (e) {notify((e as Error).message)}
  }

  const choices = world ? actions(world,active) : []
  function act(index:number) {
    const choice = choices[index]
    const reason = blocked || (world?.choosing ? '请先陈述或保持沉默' : '') || choice.reason
    if (reason) return notify(reason)
    setQuote(undefined)
    setLastAction(index)
    live.send('PLAYER_ACTION',choice.payload)
  }
  function select(id:string) {
    if (world?.choosing && id !== guard) return notify('请先对雷捕头陈述或保持沉默')
    const line = id === selection && byNewest(events,e=>e.npc_id === id && !!e.text && e.kind !== 'GOSSIP')
    setQuote(line || undefined)
    setSelection(id || null)
    if (id !== selection) audio.cue('SELECT')
  }
  function move(x:number,y:number) {
    if (blocked) return notify(blocked)
    if (world?.choosing) return notify('请先陈述或保持沉默')
    setQuote(undefined)
    live.send('PLAYER_MOVE',{target_x:x,target_y:y})
  }
  function startStatement() {
    const c = world?.case
    if (blocked || !c || c.stage !== 'WAIT' || c.extended || currentTarget !== guard || world.choosing) return
    const key = c.case_id + '-' + c.round
    if (signaled.current === key) return
    signaled.current = key
    live.send('STATEMENT_STARTED',{case_id:c.case_id,round:c.round})
  }
  function chat() {
    if (blocked) return notify(blocked)
    if (!draft.trim()) return notify('请先写下你想说的话')
    if (Array.from(draft.trim()).length > 120) return notify('请将发言缩短至 120 字以内')
    live.send('PLAYER_CHAT',{text:draft.trim(),target_npc_id:currentTarget}, () => {
      setDraft(old => old === draft ? '' : old)
      audio.cue('SENT')
      if (input.current?.value === draft) input.current.blur()
    })
  }

  const draw = byNewest(events,e => e.kind === 'DRAW')
  const protest = byNewest(events,e=>e.kind === 'CHAT' && e.npc_id === boss && e.tick === draw?.tick)
  const bossNpc = world?.npcs.find(n=>n.npc_id === boss)
  const startled = draw && protest && world && world.tick - draw.tick <= 20 && bossNpc?.fsm_state === 'COWER' &&
    world.player.blade && dismissed !== draw.event_id && stage !== 'CONTROL'
  const speaker = startled ? bossNpc : quote && world?.npcs.find(n=>n.npc_id === quote.npc_id)
  const dismiss = () => {setQuote(undefined); if (draw) setDismissed(draw.event_id)}
  function followUp() {
    if (speaker && !startled) {
      setSelection(speaker.npc_id)
      dismiss()
    }
    requestAnimationFrame(() => input.current?.focus({preventScroll:true}))
  }
  useEffect(() => {
    function keydown(e:KeyboardEvent) {
      if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        if (popup) setPopup(null)
        else if (hidden) setHidden(false)
        else if (speaker) dismiss()
        else if (document.activeElement === input.current) input.current?.blur()
        else if (drawer) setDrawer(false)
        else if (playing) replay.change()
        else input.current?.blur()
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || popup) return
      if (e.code === 'KeyM') setMuted(m => !m)
      if (e.key === '?') setPopup('guide')
      if (e.code === 'KeyH') setHidden(h => !h)
      if (e.code === 'KeyI') {setDrawer(v => !v); setHidden(false)}
      if (!playing && !hidden && /^[1-4]$/.test(e.key)) act(Number(e.key)-1)
      if (e.key === 'Enter' && !playing && !hidden && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        followUp()
      }
    }
    window.addEventListener('keydown',keydown)
    return () => window.removeEventListener('keydown',keydown)
  })
  if (!world) return <main className="loading"><Icon name="moon"/><h1>清风茶馆</h1>
    <p>{live.attempts ? '茶馆连接中断，正在重连…' : '正候客来…'}</p></main>

  const w = world, c = w.case
  const fire = w.objects.brazier === 'OVERTURNED_FIRE'
  const watching = stage === 'DECIDING' || stage === 'INQUIRE' || stage === 'ANSWER' || stage === 'EVIDENCE'
  const inspected = active || w.npcs.find(n=>n.npc_id === guard)!
  const recentSource = byNewest(events,e => e.source !== 'RULE' && w.tick - e.tick < 20)?.source
  const mode = (playing ? '历史回放 · ' : '') + (w.branch === 'offline' ? '离线脚本' :
    w.branch !== 'auto' ? '指定分支 · 脚本' : describeSource(w,recentSource || w.mode))
  const title = fire ? '大堂失火' : watching ? '查问中' : c && !c.result ? '柜台争执' : '开封 · 雨夜'
  const witness = w.npcs.find(n=>n.npc_id === c?.target_npc_id)
  const status = fire ? '火起！请避开火盆' : w.choosing ? '重回收刀之时，请向雷捕头陈述' :
    w.player.hidden ? '梁上旁观 · 下梁后可交谈' : stage === 'CONTROL' ? '拦下盘问 · 请先收刀' :
    stage === 'REPORT' && w.npcs.some(n=>n.fsm_state === 'REPORT') ? '阿福赶去报官' :
    stage === 'INTERCEPT' ? '雷捕头正赶来' :
    stage === 'HOLD' ? '尚无佐证，留步盘问 · ' + Math.ceil(c?.remaining || 0) + ' 秒' :
    stage === 'ANSWER' && witness ? '等' + witness.name + '回话' :
    stage === 'INQUIRE' && witness ? '雷捕头去问' + witness.name :
    stage === 'WAIT' ? '向雷捕头陈述 · ' + Math.ceil(c?.remaining || 0) + ' 秒' : c?.label
  const paused = !live.online ? '与茶馆失去连接，正在重连…' : !playing && w.paused ? '时钟已暂停' :
    !playing && !w.control ? '只读旁观' : ''
  const targetName = currentTarget === guard ? '雷捕头' : active?.name
  const waitingReply = !playing && live.decisions.some(d => d.run_id === w.run_id &&
    d.purpose === 'chat' && d.npc_id === currentTarget && d.status === '权衡中' && w.tick - d.tick < 17)
  const quoteSource = startled ? '规则' : quote && describeSource(w,quote.source)
  const listener = startled || quote?.target_npc_id === 'player' ? '青衣客' :
    w.npcs.find(n=>n.npc_id === quote?.target_npc_id)?.name
  const log = replay.record?.decisions.filter(d=>(d.finished_tick ?? d.tick)<=w.tick) || live.decisions

  return <main className={(w.player.blade || fire ? 'danger ' : '') + (reduced ? 'still' : '')}>
    <section className="stage">
      <Scene world={w} selected={selection} events={events} hideHud={hidden} reducedMotion={reduced}
        onSelect={select} onMove={move} onBoard={()=>setPopup('board')}/>
      {!hidden && <>
        <div className="shade"/>
        <div className="location">
          <div className="plaque"><Corners/><Icon name="moon"/><div><h1>清风茶馆</h1><span>{title}</span></div></div>
          {!speaker && <button className="rumor" onClick={()=>setPopup('board')}><Icon name="scroll"/>江湖传闻</button>}
        </div>
        <div className="service">
          <button className="origin book-return" onClick={()=>{location.hash='';location.reload()}}>回到夜簿</button>
          <button title="游玩指引 · ?" aria-label="游玩指引" className="round help" onClick={()=>setPopup('guide')}>?</button>
          <button title="隐藏界面 · H" aria-label="隐藏界面" className="round eye" onClick={()=>setHidden(true)}><Icon name="eye"/></button>
          <button title="静音切换 · M" aria-label={muted?'开启音效':'静音'} className="round" onClick={()=>setMuted(!muted)}>
            <Icon name={muted?'mute':'sound'}/>
          </button>
          {!drawer && <><button className={'origin' + (recentSource === 'FALLBACK_LOCAL' ? ' fallback' : '')}
            title="查看推理来源和分支" onClick={()=>setDrawer(true)}>{mode}</button>
            <button title="查看天机 · I" className="seal" onClick={()=>setDrawer(true)}>天机</button></>}
        </div>
        {guide && !playing && !c && !fire && !w.player.hidden && !speaker && !waitingReply &&
          <button className="guide" onClick={()=>setGuide(false)}>
            {paid ? '茶钱已清。拔刀后，留意谁会离开大堂。' : '先到柜台付茶钱，看看出了事谁能替你说话'}<Icon name="close"/></button>}
        {(paused || status) && <div className="status" role="status">
          <span key={paused || stage}>{paused || status}</span>
          {w.choosing && !playing && <button onClick={()=>live.send('SCENARIO_SILENCE',{})} disabled={!!blocked}>保持沉默</button>}
          {c?.result && !playing && !fire && !w.player.hidden && <button onClick={()=>setPopup('recap')}>复盘</button>}
          {c?.result && !playing && !fire && !w.player.hidden && w.can_retry && w.admin && w.control &&
            <button onClick={()=>manage('scenario',{scenario:'retry'})}>现场重试</button>}
        </div>}
        {playing && replay.record ?
          <div className="playback">
            <button onClick={()=>{
              if (replay.index === replay.record!.frames.length-1) {replay.setIndex(0);replay.setPaused(false)}
              else replay.setPaused(!replay.paused)
            }}>{replay.index === replay.record.frames.length-1 ? '重播' : replay.paused ? '播放' : '暂停'}</button>
            <input type="range" aria-label="回放进度" min="0" max={replay.record.frames.length-1} value={replay.index}
              onChange={e=>{replay.setIndex(Number(e.target.value));replay.setPaused(true)}}/>
            <button onClick={()=>replay.change()}>返回现场</button>
          </div> :
          speaker && speaker.tier === 'core' ?
          <div className="conversation">
            <button className="speech" title="点击收起对白 · Esc" onClick={dismiss}><Corners/>
              <b>{speaker.name}</b><small>{listener && ' 对' + listener + '说'}　·　{quoteSource}</small>
              <span>{startled ? protest?.text : quote?.text} <i>◇</i></span>
            </button>
            <Portrait npc={speaker}/>
            {w.player.blade && <button className="sheathe" onClick={()=>act(0)}><Icon name="blade"/>收刀 <kbd>1</kbd></button>}
            {!w.player.blade && !blocked && !w.player.hidden && !watching &&
              <button className="sheathe" onClick={followUp}><Icon name="talk"/>继续交谈 <kbd>↵</kbd></button>}
          </div> :
          <div className="dock">
            {!w.choosing && <div className="skills">
              {choices.map(({icon,label,reason},i) =>
                <button key={icon} className={(i === lastAction?'chosen ':'') + ((reason || blocked)?'unavailable':'')}
                  aria-disabled={!!(reason || blocked)} aria-keyshortcuts={String(i+1)} aria-label={label} onClick={()=>act(i)}
                  title={reason || blocked || (i === 1 ? '掷银 50 两' : label) + ' · ' + (i+1)}>
                  <span className="medallion"><Icon name={icon}/></span><strong>{label}</strong>
                  <kbd aria-hidden="true">{i+1}</kbd>
                  <span className="hint">{reason || blocked || [w.player.blade ? '收刀后可向捕头陈述' : '引起附近人物注意',
                    '向'+(active?.name || '近处的人')+'掷银五十两',w.player.hidden ? '回到大堂' : '隐身梁上，静听动静','惊动堂内众人'][i]}</span>
                </button>)}
            </div>}
            {stage === 'WAIT' && currentTarget === guard && !blocked && !fire &&
              <div className="counsel">
                {w.choosing && w.admin && <BranchSelector world={w} onManage={manage}/>}
                <span>范句</span>
                {examples.map(([topic,text])=><button key={topic} title={'填入草稿 · ' + text}
                  onClick={()=>{startStatement();setDraft(text);input.current?.focus()}}>{topic}</button>)}
              </div>}
            {(!watching || draft) && <form className="chat" onSubmit={e=>{e.preventDefault();chat()}}>
              <Corners/><Icon name="talk"/>
              <input ref={input} aria-label="交谈内容" autoComplete="off" value={draft} disabled={!!blocked}
                onCompositionStart={startStatement}
                onChange={e=>{setDraft(e.target.value); if (e.target.value) startStatement()}}
                placeholder={w.player.hidden ? '梁上不可交谈' : waitingReply ? targetName+'正在斟酌…' :
                  targetName ? '与'+targetName+'交谈…' : '与身边的人交谈…'}/>
              {draft.length > 90 && <small>{Array.from(draft).length}/120</small>}
              <button aria-label="发送" title="发送 · Enter" disabled={!!blocked || waitingReply}><Icon name="send"/></button>
            </form>}
          </div>}
      </>}
      {hidden && <button className="restore" onClick={()=>setHidden(false)}>显示界面 · H</button>}
    </section>
    {drawer && !hidden && <Inspector key={rehearsal} world={w} npc={inspected} mode={mode} decisions={log}
      online={live.online} playing={playing} onManage={manage} onSelect={select} onClose={()=>setDrawer(false)}
      reduced={reduced} onReduce={setReduced} onHistory={()=>setPopup('history')} samples={samples.current}/>}
    {popup && <div className="veil" onClick={()=>setPopup(null)}>
      <section ref={dialog} className="paper" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        <Corners/><button className="round" aria-label="关闭" onClick={()=>setPopup(null)}><Icon name="close"/></button>
        {popup === 'guide' ? <Guide/> : popup === 'recap' ? <>
          <CaseRecap world={w} decisions={log}/>
          <div className="confirm">
            {w.admin && w.replays.length > 0 && <button onClick={()=>setPopup('history')}>历史回放</button>}
            {w.admin && w.control && <button onClick={()=>manage('reset')}>重开茶馆</button>}
            {w.admin && w.control && w.can_retry && <button onClick={()=>manage('scenario',{scenario:'retry'})}>现场重试</button>}
            <button onClick={()=>setPopup(null)}>回到茶馆</button>
          </div>
        </> : popup === 'board' ? <><h2><Icon name="scroll"/>江湖传闻</h2>{w.rumors.map((text,i)=><p key={i}>{text}</p>)}</> :
         popup === 'history' ? <><h2><Icon name="play"/>历史回放</h2><p>只读回放，茶馆仍在继续运转。</p>
           {w.replays.map(r=><button className="run" key={r.run_id+r.case_id} onClick={()=>viewHistory(r.run_id,r.case_id)}>
             {r.label}　<small>{r.run_id}</small></button>)}</> :
         <><h2>另开一局</h2><p>将清空当前茶馆、记忆和历史回放。</p><div className="confirm">
           <button onClick={()=>setPopup(null)}>取消</button>
           <button onClick={()=>{setPopup(null);const req=request.current!;void manage(req.path,req.payload,true)}}>确认开局</button>
         </div></>}
      </section>
    </div>}
    {toast && <button className="toast" role="status" onClick={()=>setToast('')}>{toast}</button>}
  </main>
}

const idle = location.hash === '#teahouse'
createRoot(document.getElementById('root')!).render(idle ? <App/> : <NightBook/>)
