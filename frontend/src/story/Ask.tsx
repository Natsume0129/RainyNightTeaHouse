import {useEffect,useRef,useState} from 'react'
import type {StoryAPI} from './types'
import {names,Face} from './Ledger'
import {chime} from './score'
import {Relic} from './Relic'

export function Present({api}:{api:StoryAPI}) {
  const ref=useRef<HTMLDialogElement>(null)
  const s=api.state!
  const items=s.clues.filter(c=>c.night===s.night)
  async function select(id:string) {
    if(await api.act('present',{id}))chime('TESTIFY')
    else chime('WITHHOLD')
  }
  return <>
    <button className="nb-present" disabled={api.busy} onClick={()=>{api.clearError();ref.current?.showModal()}}>
      <i>追</i>出示物证 <small>不耗行动</small>
    </button>
    <dialog className="nb-ask nb-show" ref={ref} aria-label="出示物证" onClose={api.clearError}>
      <div className="nb-row"><h2>当面追问</h2>
        <button className="nb-x" aria-label="收起物证" onClick={()=>ref.current?.close()}>×</button>
      </div>
      <p>{s.challenge}</p>
      {api.error && <p role="alert" className="nb-rejection">{api.error}</p>}
      {items.map(c=><button key={c.id} className="nb-offer" aria-label={c.name} disabled={api.busy} onClick={()=>select(c.id)}>
        <Relic name={c.name} size={46}/><span><b>{c.name}</b><small>{c.text}</small></span></button>)}
    </dialog>
  </>
}

export function Ask({api}:{api:StoryAPI}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const [draft,set]=useState('')
  const [online,connect]=useState(false)
  const [reply,show]=useState('')
  const [source,by]=useState('')
  const [busy,wait]=useState(false)
  const [question,asked]=useState('')
  const who=api.state!.who!
  const id=useRef(0)
  useEffect(()=>()=>{id.current++},[])
  async function send() {
    if(!draft.trim()||busy)return
    const serial=++id.current
    wait(true);asked(draft.trim());by('');show('');chime('QUESTION')
    try {
      const answer=await api.ask(draft.trim(),online)
      if(serial!==id.current)return
      show(answer.reply);by(answer.source);set('');chime('SENT')
    } catch(e) {if(serial===id.current)show((e as Error).message)}
    finally {if(serial===id.current)wait(false)}
  }
  return <>
    <button onClick={()=>dialog.current?.showModal()}>再问一句</button>
    <dialog className="nb-ask" ref={dialog} aria-label="私下问话">
      <div className="nb-row">
        <Face id={who}/><h2>{names[who]}</h2>
        <button className="nb-x" aria-label="收起问话" onClick={()=>dialog.current?.close()}>×</button>
      </div>
      <div aria-live="polite" className="nb-words">
        {question && <p>你问　{question}</p>}
        <strong>{busy?'他想了想，望向檐外的雨……':reply || '有什么想问的，趁着这里清静，问吧。'}</strong>
        {source && <small>{source}</small>}
      </div>
      <div className="nb-row nb-samples">{['你最担心什么？','你亲眼瞧见了什么？'].map(t=>
        <button disabled={busy} key={t} onClick={()=>set(t)}>{t}</button>)}</div>
      <form className="nb-row" onSubmit={e=>{e.preventDefault();void send()}}>
        <input aria-label="问题" maxLength={120} disabled={busy} value={draft} placeholder="写下一句想问的话…" onChange={e=>set(e.target.value)}/>
        <button className="nb-primary" disabled={busy||!draft.trim()}>发问</button>
      </form>
      {api.profile.provider && <label><input type="checkbox" checked={online} disabled={busy} onChange={e=>connect(e.target.checked)}/>
        用 {api.profile.provider} 回应，发出问题与在场台词，按量计费</label>}
      <small>不耗行动。私问仅供参考，不计作物证。</small>
    </dialog>
  </>
}
