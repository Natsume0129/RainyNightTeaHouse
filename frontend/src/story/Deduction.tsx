import {useEffect,useState} from 'react'
import {Ink,number} from './Ink'
import {names,places,Face} from './Ledger'
import {Relic} from './Relic'
import {chime} from './score'
import type {StoryAPI} from './types'

const favors:Record<string,string>={
  npc_boss:'借支三两银', npc_waiter:'打听去处，行动 +1',
  npc_swordsman:'护送，险情 −2', npc_guard:'补取一件关键物证',
}

export function Deduction({api}:{api:StoryAPI}) {
  const s=api.state!
  const clues=s.clues.filter(c=>c.night===s.night)
  const [proof,pick]=useState<string[]>([])
  const [theory,select]=useState(-1)
  const [confirm,confirming]=useState('')
  const ready=proof.length===2 && theory>=0
  const leave=()=>api.act('leave')
  const canClose=()=>{if(confirm)confirming('');else void leave()}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==='Escape' && !api.busy){e.preventDefault();canClose()}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  function toggle(id:string){
    pick(old=>old.includes(id)?old.filter(key=>key!==id):[...old.slice(-1),id])
    chime('SELECT')
  }
  const oldFavor=confirm in favors
  async function submit(){
    const ok=oldFavor?await api.act('favor',{who:confirm}):await api.act('conclude',{proof,theory,abstain:confirm==='abstain'})
    if(ok)chime(oldFavor?'SILVER':'PAGE')
    confirming('')
  }
  return <section className="nb-case" aria-label="灯下推案">
    <div className="nb-desk">
      <header className="nb-row">
        <div><small>第{number(s.night)}夜　·　{ s.title }</small><h2>灯下推案</h2></div>
        <div className="nb-formula" aria-label="已选物证">
          {[0,1].map(i=>{
            const clue=clues.find(c=>c.id===proof[i])
            return <button key={i} disabled={!clue} onClick={()=>clue&&toggle(clue.id)}>
              {clue?<><Relic name={clue.name} size={42}/>{clue.name}</>:('物证'+number(i+1))}
            </button>
          })}
        </div>
        <button disabled={api.busy} onClick={leave}>返回查访 <Ink name="next"/></button>
      </header>
      <div className="nb-evidence">
        <article className="nb-inventory">
          <div className="nb-row"><h3>取两件物证互证</h3><small>已选 {proof.length} / 2</small></div>
          <div className="nb-papers">
            {clues.map(c=><button key={c.id} className="nb-proof" aria-pressed={proof.includes(c.id)}
              onClick={()=>toggle(c.id)} aria-label={c.name}>
              <Relic name={c.name} size={66}/>
              <span><small>{places[c.place]}　/　{c.node}</small><strong>{c.name}</strong><p>{c.text}</p></span>
              <i>{proof.includes(c.id)?number(proof.indexOf(c.id)+1):''}</i>
            </button>)}
            {clues.length<2 && <p className="nb-empty">还差{number(2-clues.length)}件物证。可返回查访，或先把疑点记下，等明日再查。</p>}
          </div>
        </article>
        <article className="nb-reason">
          <h3>{s.question}</h3>
          {s.theories.map((name,i)=><button key={name} className="nb-claim" aria-pressed={theory===i}
            onClick={()=>{select(i);chime('PAGE')}}><b>{'甲乙丙丁'[i]}</b><span>{name}</span></button>)}
          {s.tip && <p className="nb-note">来信　{s.tip}</p>}
          {s.testReport && <p aria-live="polite" className="nb-note" key={s.testReport}>{s.testReport}</p>}
          <p className="nb-sub">{s.tested?'今夜已覆核，可以改选后再定案。':'每夜可覆核一次，听取意见后仍可改选。'}</p>
          <div className="nb-row nb-verbs">
            <button disabled={api.busy} onClick={()=>confirming('abstain')}>暂时存疑</button>
            <button disabled={api.busy||!ready||s.tested}
              onClick={async()=>{if(await api.act('verify',{proof,theory}))chime('QUESTION')}}>覆核</button>
            <button disabled={api.busy||!ready} className="nb-primary" onClick={()=>confirming('decide')}>落笔定案</button>
          </div>
        </article>
      </div>
      <footer className="nb-row nb-helpers">
        <strong>请人相助<small>人情满二，每人一回</small></strong>
        {Object.entries(favors).map(([who,help])=><button key={who} disabled={api.busy||s.favors.includes(who)||s.bonds[who]<2}
          onClick={()=>confirming(who)}>
          <Face id={who}/><span>{names[who]}　{s.bonds[who]}<small>{s.favors.includes(who)?'已相助':help}</small></span>
        </button>)}
      </footer>
    </div>
    {confirm && <div className="nb-scrim" role="dialog" aria-modal="true">
      <div className="nb-confirm"><h3>{oldFavor?'托付'+names[confirm]:confirm==='abstain'?'把疑点留到明日？':'这一笔，落定了？'}</h3>
        <p>{oldFavor?favors[confirm]+'。这一卷里只能请他相助一回。':confirm==='abstain'?
          '本夜不算查明，仍可作出取舍。'+(s.night<7?'下一夜有来信和额外一次行动。':'将按存疑作最后的选择。'):
          s.theories[theory]+'。落笔会结束查访，证物或推论有误将增加一点险情。'}</p>
        <div className="nb-row nb-end">
          <button disabled={api.busy} onClick={()=>confirming('')}>再想想</button>
          <button className="nb-primary" disabled={api.busy} onClick={submit}>{oldFavor?'请他相助':confirm==='abstain'?'存疑收卷':'确认落笔'}</button>
        </div>
      </div>
    </div>}
  </section>
}
