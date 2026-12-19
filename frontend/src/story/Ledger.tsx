import {useState} from 'react'
import {Ink, number} from './Ink'
import type {Place, Profile, StoryState} from './types'
import {chime} from './score'
import {Relic} from './Relic'

export const places:Record<Place,string> = {tea:'清风茶馆',dock:'汴河码头',market:'州桥夜市',archive:'县衙案库'}
export const names:Record<string,string> = {npc_boss:'王掌柜',npc_waiter:'阿福',npc_swordsman:'沈孤鸿',npc_guard:'雷捕头'}
const portraits:Record<string,string> = {npc_boss:'0 0',npc_waiter:'100% 0',npc_swordsman:'0 100%',npc_guard:'100% 100%'}
export function Face({id,expression='neutral'}:{id:string;expression?:string}) {
  if (!portraits[id]) return null
  return <span className="ch-face" aria-hidden="true"
    style={{backgroundImage:'url(/assets/ui/'+expression+'.png)',backgroundPosition:portraits[id]}}/>
}

function Tabs({labels,index,set}:{labels:string[];index:number;set:(i:number)=>void}) {
  return <div className="ch-tabs">{labels.map((label,i) => <button key={label} aria-pressed={index===i}
    onClick={()=>{set(i);chime('PAGE')}}>{label}</button>)}</div>
}

export function Ledger({s,review}:{s:StoryState;review:boolean}) {
  const [page,setPage] = useState(review ? 3 : 0)
  const [night,setNight] = useState(s.night)
  const [chosen,select] = useState('')
  const clues=s.clues.filter(c=>c.night===night)
  const selected=clues.find(c=>c.id===chosen) ?? clues.at(-1)
  const history=s.history.filter(h=>h.night===night)
  return <>
    <Tabs labels={['线索','行囊','人情','夜录']} index={page} set={setPage}/>
    {(page===0 || page===3) && <nav className="ch-chapters" aria-label="查阅往夜">
      {Array.from({length:7},(_,i)=><button key={i} aria-pressed={night===i+1} disabled={i+1>s.night}
        onClick={()=>{setNight(i+1);chime('PAGE')}}>第{number(i+1)}夜</button>)}
    </nav>}
    {page===0 && <div className="ch-spread">
      <div className="ch-index">
        <h3>第{number(night)}夜 · 拾得{clues.length}条</h3>
        {!clues.length && <p>此夜尚无见闻入簿。</p>}
        {clues.map(c=><button key={c.id} onClick={()=>{select(c.id);chime('SELECT')}} aria-pressed={c.id===selected?.id}>
          <Ink name={c.place}/>{c.name}<Ink name="next"/>
        </button>)}
      </div>
      <article key={selected?.id ?? night} className="ch-folio">
        {selected ? <>
          <div className="ch-relic"><Relic name={selected.name} size={88}/></div>
          <span className="ch-red">{places[selected.place]}</span>
          <h3>{selected.name}</h3><p>{selected.text}</p>
        </> : <><h3>今夜所查</h3><p>{s.goal}</p>
          <p>看看哪些地方还亮着灯。问话、搜查或帮人一个忙，都可能有所发现。</p></>}
      </article>
    </div>}
    {page===1 && <>
      <div className="ch-account">携银 {s.coin}　·　民心 {s.folk}　·　险情 {s.danger}</div>
      {s.items.length ? <ul className="ch-possessions">{s.items.map((item,i) =>
        <li key={i}><Relic name={item} size={54}/>{item}</li>)}</ul> : <p className="ch-blank">行囊尚空。旅途中收下的物件，会记在这里。</p>}
    </>}
    {page===2 && <><p className="ch-account">交情达到 2 时，可在推理中请此人相助。每人每局一次。</p><div className="ch-contacts">
      {Object.entries(s.bonds).map(([id,value])=><div key={id}>
        <Face id={id} expression={value>0?'smile':value<0?'alert':'neutral'}/>
        <strong>{names[id] || id}</strong><span>交情　{value>0?'+':''}{value}
          <small>{s.favors.includes(id)?'已出手相助':value>=2?'可请相助':'尚待结交'}</small></span>
      </div>)}
    </div></>}
    {page===3 && <div className="ch-history">
      {!history.length && <p>此夜才刚开始。</p>}
      {history.map((h,i)=><article key={i}><h3>{h.title} <small>{h.tag}</small></h3><p>{h.text}</p></article>)}
    </div>}
  </>
}

export function Gallery({profile:p}:{profile:Profile}) {
  const [page,setPage] = useState(0)
  const [picked,setPicked] = useState(0)
  const ending=p.endings[picked]
  return <>
    <Tabs labels={['结局','成就']} index={page} set={setPage}/>
    <div className="ch-account">走过 {p.runs} 局　·　线索 {p.clues} / {p.clueCount}　·　结局 {p.endings.length} / {p.endingCount}</div>
    {page===0 ? <div className="ch-spread">
      <div className="ch-index">{Array.from({length:p.endingCount},(_,i)=>
        <button key={i} disabled={!p.endings[i]} aria-pressed={!!p.endings[i] && picked===i}
          onClick={()=>{setPicked(i);chime('PAGE')}}><Ink name="scroll"/>{p.endings[i]?.title || '尚未解锁'}</button>)}</div>
      <article className="ch-folio" key={picked}>{ending ? <>
        <h3>{ending.title}</h3>{ending.lines.map((l,i)=><p key={i}>{l}</p>)}</> :
        <><h3>汴水长流</h3><p>走完七夜，结局便会收入此册。重走旧路，未必遇见相同的人和事。</p></>}
      </article>
    </div> : <div className="ch-achievements">{p.achievements.map(a=>
      <article key={a.id} className={a.unlocked ? '' : 'ch-unearned'}>
        <Ink name={a.unlocked?'check':'moon'}/><div><h3>{a.name}</h3><p>{a.text}</p></div>
      </article>)}</div>}
  </>
}
