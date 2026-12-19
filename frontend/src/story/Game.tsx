import {useEffect,useRef,useState} from 'react'
import {Ask,Present} from './Ask'
import {Deduction} from './Deduction'
import {Ferry} from './Ferry'
import {Tea} from './Tea'
import {WorldMap} from './WorldMap'
import {Branch,Ink,number,Rain} from './Ink'
import {Relic} from './Relic'
import {Face,names,places} from './Ledger'
import {Panel,type Page} from './Panels'
import {chime,score} from './score'
import type {Clue,Place,StoryAPI,StoryState} from './types'
import './game.css'

const route:Place[]=['tea','dock','market','archive']
type Open=(type:Page)=>void
type Start=()=>void
type Side='tea'|'ferry'

function preference(key:string,initial:boolean) {
  try {return (localStorage.getItem('bianhe.'+key) ?? String(initial))==='true'}
  catch {return initial}
}
function usePreference(key:string,initial=false) {
  const [value,set]=useState(()=>preference(key,initial))
  useEffect(()=>{try {localStorage.setItem('bianhe.'+key,String(value))} catch { /* Session only. */ }},[key,value])
  return [value,()=>set(v=>!v)] as const
}

function Title({api,open,start,load,reduced}:{api:StoryAPI;open:Open;start:Start;load:(n:number)=>void;reduced:boolean}) {
  const auto=api.slots.find(f=>f.slot===0)
  const list=useRef<HTMLElement>(null)
  return <section className="ch-title" aria-label="主菜单">
    <Rain still={reduced}/>
    <div className="ch-mast">
      <h1><span>雨夜清风</span><img src="/assets/story/ui/wordmark.png" alt="汴河夜簿"/></h1>
      <Branch/>
      {api.loading ? <p className="ch-loading" role="status">正在展卷…</p> :
        <nav className="ch-menu" ref={list} onKeyDown={e=>{
          if (!['ArrowDown','ArrowUp'].includes(e.key)) return
          const buttons=Array.from(list.current!.querySelectorAll('button:not(:disabled)')) as HTMLButtonElement[]
          e.preventDefault()
          const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
          buttons[(i+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length]?.focus()
        }}>
          {auto && <button disabled={api.busy} onClick={()=>load(0)}>继续游戏
            <small>第{number(auto.night)}夜 · {auto.title}</small></button>}
          <button disabled={api.busy} onClick={start}>新游戏</button>
          {api.slots.length>0 && <button onClick={()=>open('load')}>读取存档</button>}
          <button onClick={()=>open('collection')}>夜簿图鉴</button>
          <button onClick={()=>open('settings')}>设置</button>
        </nav>}
    </div>
    <nav className="ch-lower">
      <button onClick={()=>open('guide')}><Ink name="compass"/>游玩指引</button>
      <button onClick={()=>open('free')}><Ink name="tea"/>茶馆闲游</button>
    </nav>
  </section>
}

function Tools({open,inGame,muted,toggle}:{open:Open;inGame:boolean;muted:boolean;toggle:Start}) {
  return <nav className="ch-tools">
    {inGame && <>
      <button onClick={()=>open('journal')} title="调查手账 · J"><Ink name="book"/><span>手账</span></button>
      <button onClick={()=>open('save')} title="保存进度"><Ink name="scroll"/><span>存档</span></button>
    </>}
    <button className="ch-round" title="静音切换 · M" aria-label={muted?'开启声音':'静音'} onClick={toggle}>
      <Ink name={muted?'mute':'sound'}/>
    </button>
    {inGame && <button className="ch-round" title="设置 · Esc" aria-label="设置" onClick={()=>open('settings')}><Ink name="menu"/></button>}
  </nav>
}

function Resources({s}:{s:StoryState}) {
  return <div className="ch-resources">
    <span title="余下行动次数"><Ink name="lamp"/><span>行动</span>
      <i aria-hidden="true">{Array.from({length:Math.max(4,s.energy)},(_,i)=><i key={i} className={s.energy>i?'on':''}/>)}</i>{s.energy}
    </span>
    <span title="银钱"><Ink name="coin"/><span>银钱</span>{s.coin}</span>
    <span title="民心"><Ink name="folk"/><span>民心</span>{s.folk}</span>
    <span title="险情"><Ink name="danger"/><span>险情</span>{s.danger}</span>
  </div>
}

function HUD({api,side,open}: {api:StoryAPI;side:(v:Side)=>void;open:Open}) {
  const s=api.state!
  const remaining=s.nodes.filter(n=>!n.done && n.place===s.place)
  const follow=s.nodes.find(n=>n.followup)
  const hint = follow?.place===s.place ? '带上物证，找标有「追」的人再问一句，不耗行动' :
    !s.energy ? !s.teaUsed ? '灯油将尽，可回茶馆点茶，或开始推理' : '行动已尽，整理线索开始推理' :
    !remaining.length ? '此处已访完，前往别处继续调查' : !s.canDeduce ? '点亮着名签的人物或物件，走近调查' : ''
  const extra=s.place==='tea' && !s.teaUsed ? 'tea' : s.place==='dock' && !s.ferryUsed ? 'ferry' : null
  return <>
    <div className="ch-hud-top">
      <button className="ch-heading" onClick={()=>open('journal')} title="展开调查手账">
        <span className="ch-stamp">第{number(s.night)}夜</span>
        <span><b>{s.title}</b><small>{places[s.place]}</small></span>
      </button>
      <Resources s={s}/>
      <p className="ch-goal"><Ink name="compass"/>{s.goal}</p>
    </div>
    <div className="ch-hud-base">
      <div className="ch-walk">
        {hint && <span>{hint}</span>}
        <nav aria-label="前往地点">{route.map((place,i)=>{
          const count=s.nodes.filter(n=>n.place===place && !n.done).length
          return <button key={place} disabled={api.busy} aria-pressed={place===s.place}
            onClick={()=>{if (place!==s.place) {chime('PAGE');void api.act('travel',{place})}}}
            title={places[place]+' · '+(i+1)+'　尚有 '+count+' 处未访'}>
            <Ink name={place}/><strong>{places[place]}</strong>
            {!!count && <sup aria-label={count+'处未访'}>{count}</sup>}
            {follow?.place===place && <i className="nb-more" aria-label="可以追问">追</i>}
          </button>
        })}</nav>
      </div>
      {extra && <button className="ch-extra" onClick={()=>side(extra)} disabled={api.busy}>
        <Ink name={extra==='tea'?'tea':'dock'}/><span>{extra==='tea'?'点茶':'摆渡'}
        <small>{extra==='tea'?'争取额外行动':'渡人得助'}</small></span>
      </button>}
      <button className="ch-deduce" disabled={api.busy || !s.canDeduce} onClick={()=>api.act('deduce')}
        title={s.canDeduce?'审视今晚的线索':'至少完成一处调查'}>
        <Ink name="ink"/><span>推理<small>{s.canDeduce?'今夜 '+s.clues.filter(c=>c.night===s.night).length+' 条线索':'先调查一处'}</small></span>
      </button>
    </div>
  </>
}

function Lines({s,found=[]}:{s:StoryState;found?:Clue[]}) {
  const changes=s.changes.filter(note=>!found.some(c=>note==='线索 · '+c.name))
  return <><div className="ch-lines">{s.lines.map((l,i)=>{
    const cut=l.indexOf('｜')
    return <p key={i}>{cut>0?<><span className="nb-speaker">{l.slice(0,cut)}</span>{l.slice(cut+1)}</>:l}</p>
  })}</div>
    {!!changes.length && <div className="ch-changes" aria-live="polite">
      {changes.map((c,i)=>{
        const loss=c.startsWith('险情') ? c.includes('+') : c.includes('-')
        return <span key={i} className={c.startsWith('人情可用')?'milestone':loss?'cost':'gain'}>{c}</span>
      })}
    </div>}</>
}

function Talk({api,found}:{api:StoryAPI;found:Clue[]}) {
  const s=api.state!, person=s.who && names[s.who], verdict=s.phase==='verdict'
  return <section className={'ch-talk'+(verdict?' ch-verdict':'')} aria-label={verdict?'作出判决':'调查经过'}>
    <div className="ch-talk-inner">
      <div className="ch-scene-text">
        {person && s.who && <Face id={s.who} expression={(s.bonds[s.who]||0)>0?'smile':'neutral'}/>}
        <article>
          <small>{verdict?'第'+number(s.night)+'夜 · 定夺':places[s.place]}{person && person!==s.heading?'　/　'+person:''}</small>
          <h2>{s.heading || person || s.title}</h2>
          <Lines s={s} found={found}/>
          {found.map(c=><div className="ch-found" key={c.id}>
            <Relic name={c.name} size={64}/><span><small>新线索</small><b>{c.name}</b></span>
            <i className="ch-stamp">入簿</i>
          </div>)}
        </article>
      </div>
      <div className="ch-choices">
        {s.phase==='result' ? <button className="ch-forward" disabled={api.busy} onClick={()=>api.act('advance')}>继续<Ink name="next"/></button> :
          s.choices.map((option,i)=>
            <button key={i} disabled={api.busy || !!option.locked} onClick={()=>api.act('choose',{index:i})}>
              <i>{number(i+1)}</i><span>{option.label}
                {option.locked && <small>{option.locked}</small>}</span>
              {option.cost>0 && <b><Ink name="coin"/>{option.cost}</b>}
            </button>)}
        {s.challenge && <Present api={api}/>}
        {s.phase==='dialogue' && <div className="ch-aside">
          <button disabled={api.busy} onClick={()=>api.act('leave')}>暂且离开</button>
          {person && <Ask api={api}/>}
        </div>}
      </div>
    </div>
  </section>
}

function Chapter({api,open,menu,reduced}:{api:StoryAPI;open:Open;menu:Start;reduced:boolean}) {
  const s=api.state!, intro=s.phase==='intro', end=s.phase==='ending'
  return <section className={'ch-chapter '+(intro?'ch-night':'ch-dawn')} aria-label={intro?'入夜':end?'七夜结局':'破晓'}>
    {intro && <Rain still={reduced}/>}
    <article>
      <div className="ch-eyebrow">{end?'七夜终卷':'第'+number(s.night)+'夜　·　'+(intro?'入夜':'破晓')}</div>
      <h2>{intro?s.title:s.heading || s.title}</h2>
      <Branch/>
      <Lines s={s}/>
      {intro && <p className="ch-objective"><Ink name="compass"/>{s.goal}</p>}
      {end && <div className="ch-total">查明 {s.solved} 案　·　民心 {s.folk}　·　险情 {s.danger}</div>}
      {!intro && !end && <p className="ch-total">
        <i className={'ch-stamp'+(s.correct?'':' ch-doubt')}>{s.correct?'查明':'存疑'}</i>　累计查明 {s.solved} 案</p>}
      {end ? <nav className="ch-final">
        <button onClick={()=>open('review')}>七夜回顾</button><button onClick={()=>open('collection')}>夜簿图鉴</button>
        <button onClick={menu}>主菜单<Ink name="next"/></button>
      </nav> : <button className="ch-forward" disabled={api.busy} onClick={()=>api.act('advance')}>
        {intro?'开始调查':s.night===7?'翻到终卷':'进入第'+number(s.night+1)+'夜'}<Ink name="next"/>
      </button>}
    </article>
  </section>
}

export function Game({api}:{api:StoryAPI}) {
  const [active,play]=useState(false)
  const [page,setPage]=useState<Page>()
  const [side,setSide]=useState<Side>()
  const [toast,tell]=useState('')
  const [found,setFound]=useState<Clue[]>([])
  const lastState=useRef<StoryState>()
  const badges=useRef<Set<string>>()
  const [muted,toggleSound]=usePreference('muted')
  const [reduced,toggleMotion]=usePreference('reduced',matchMedia('(prefers-reduced-motion: reduce)').matches)
  const s=active ? api.state : null, phase=s?.phase
  const chapter=phase==='intro'||phase==='dawn'||phase==='ending'
  const inField=!!s && !chapter && phase!=='deduce'
  const pending=useRef(false)
  const open=(v:Page)=>{api.clearError();setPage(v);chime('PAGE')}
  const close=()=>{api.clearError();setPage(undefined)}
  const menu=()=>{close();setSide(undefined);play(false)}
  async function launch(type:'load'|'new',slot=0) {
    if (pending.current || api.busy) return
    pending.current=true
    try {
      if (await api.act(type,type==='load'?{slot}:{})) {
        lastState.current=undefined
        setFound([]);close(); setSide(undefined); play(true); chime('REPORT')
      }
    } finally {pending.current=false}
  }
  const auto=api.slots.find(f=>f.slot===0)
  const start=()=>auto?open('restart'):void launch('new')
  const load=(slot:number)=>void launch('load',slot)
  async function save(slot:number) {
    if (await api.act('save',{slot})) {
      close();tell('已存入第'+number(slot)+'卷');chime('SENT')
    }
  }
  useEffect(()=>{
    if (!toast) return
    const id=setTimeout(()=>tell(''),3600)
    return ()=>clearTimeout(id)
  },[toast])
  useEffect(()=>{
    const last=lastState.current
    if (s?.phase==='result' && last && last.phase!=='result') {
      const additions=s.clues.filter(c=>!last.clues.some(old=>old.id===c.id))
      setFound(additions)
      if (additions.length) chime('SILVER')
    } else if (s?.phase!=='result') setFound([])
    lastState.current=s??undefined
  },[s])
  useEffect(()=>{
    if (api.loading) return
    const unlocked=api.profile.achievements.filter(a=>a.unlocked)
    const gained=unlocked.filter(a=>badges.current && !badges.current.has(a.id))
    if (gained.length && active) {
      tell('成就解锁　'+gained.map(a=>a.name).join(' · '))
      chime('REPORT')
    }
    badges.current=new Set(unlocked.map(a=>a.id))
  },[api.profile,api.loading,active])
  useEffect(()=>{
    window.addEventListener('pointerdown',score.unlock)
    window.addEventListener('keydown',score.unlock)
    return ()=>{
      window.removeEventListener('pointerdown',score.unlock)
      window.removeEventListener('keydown',score.unlock)
      score.close()
    }
  },[])
  useEffect(()=>score.mute(muted),[muted])
  useEffect(()=>{
    score.mix(phase==='verdict' || phase==='deduce' || side==='ferry')
  },[phase,side])
  useEffect(()=>{
    if (phase==='dialogue') chime('SELECT')
    if (phase==='result') chime('TESTIFY')
    if (phase==='verdict') chime('QUESTION')
    if (phase==='ending' || phase==='dawn') chime(s?.correct===false?'DISMISSED':'RELEASED')
    if (phase!=='explore') setSide(undefined)
    if (phase==='explore') tell('')
  },[phase])

  useEffect(()=>{
    function keys(e:KeyboardEvent) {
      if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || api.busy || api.loading) return
      if (page || side || phase==='deduce' || document.querySelector('[aria-modal=true],dialog[open]')) return
      if (e.target instanceof HTMLElement && e.target.matches('input,select,textarea,[contenteditable=true]')) return
      if (e.key==='Escape') {
        if (phase==='dialogue') void api.act('leave')
        else open('settings')
      } else if (e.key==='?') open('guide')
      else if (e.code==='KeyM') toggleSound()
      else if (e.code==='KeyJ' && s) open('journal')
      else if (e.key==='Enter' && !(e.target instanceof HTMLButtonElement)) {
        if (!s) {if (auto) load(0);else start()}
        else if (phase==='intro'||phase==='result'||phase==='dawn') void api.act('advance')
      } else if (s && /^[1-4]$/.test(e.key)) {
        const i=Number(e.key)-1
        if (phase==='explore' && s.place!==route[i]) void api.act('travel',{place:route[i]})
        if ((phase==='dialogue'||phase==='verdict') && s.choices[i] && !s.choices[i].locked)
          void api.act('choose',{index:i})
      }
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })

  return <div className={'chronicle'+(reduced?' ch-still':'')}>
    {!s && <Title api={api} open={open} start={start} load={load} reduced={reduced}/>}
    {s && chapter && <Chapter key={s.phase+s.night} api={api} open={open} menu={menu} reduced={reduced}/>}
    {s && inField && <>
      <WorldMap state={s} reduced={reduced} disabled={api.busy || !!side || !!page || phase!=='explore'}
        onVisit={id=>{if (!api.busy && !page && !side && phase==='explore') void api.act('visit',{id})}}/>
      {phase==='explore' ? <HUD api={api} open={open} side={setSide}/> : <Talk api={api} key={phase} found={found}/>}
    </>}
    {s && phase==='deduce' && <Deduction api={api}/>}
    {phase!=='deduce' && !side && <Tools open={open} inGame={!!s} muted={muted} toggle={toggleSound}/>}
    {side==='tea' && <Tea api={api} onClose={()=>setSide(undefined)}/>}
    {side==='ferry' && <Ferry api={api} onClose={()=>setSide(undefined)}/>}
    {page && <Panel key={page} page={page} api={api} inGame={!!s} close={close} open={open}
      load={load} start={()=>void launch('new')} menu={menu} saved={save}
      muted={muted} reduced={reduced} toggleSound={toggleSound} toggleMotion={toggleMotion}/>}
    {!page && (api.error || toast) &&
      <button className="ch-msg" role="status" onClick={()=>{api.clearError();tell('')}}>{api.error || toast}<Ink name="close"/></button>}
  </div>
}
