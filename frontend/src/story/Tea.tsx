import {useEffect,useState} from 'react'
import {Ink,number} from './Ink'
import {names} from './Ledger'
import {chime} from './score'
import type {StoryAPI} from './types'

const traits=['汤温','茶味','汤花']
export function Tea({api,onClose}:{api:StoryAPI;onClose:()=>void}) {
  const s=api.state!, tea=s.tea
  const [steps,set]=useState<number[]>([])
  const [preview,hover]=useState<number>()
  const pour=(values:number[],i:number)=> values.map((v,k)=>Math.min(9,Math.max(0,v+tea.moves[i].delta[k])))
  const now=steps.reduce(pour,tea.start)
  const done=steps.length>=tea.limit
  const next=preview===undefined||done ? now : pour(now,preview)
  const gap=now.reduce((sum,v,i)=>sum+Math.abs(v-tea.target[i]),0)
  function play(i:number) {
    if(done || api.busy)return
    chime(i===0?'POUR':'TEA')
    set(old=>[...old,i])
    hover(undefined)
  }
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(api.busy||e.repeat)return
      if(e.key==='Escape')onClose()
      if(/^[1-4]$/.test(e.key))play(Number(e.key)-1)
      if(e.key==='Backspace')set(old=>old.slice(0,-1))
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  return <section className="nb-field nb-tea" role="dialog" aria-modal="true" aria-label="点茶">
    <button className="nb-x" onClick={onClose} aria-label="离开点茶"><Ink name="close"/></button>
    <div className="nb-table" aria-hidden="true">
      <div className="nb-bowl">
        <i key={steps.length} className="nb-ripple"/>
        <div className="nb-froth" style={{opacity:now[2]*.064}}/>
        {[0,1,2].map(i=><i key={i} className="nb-vapor" style={{animationDelay:-1.5*i+'s',left:32+i*18+'%'}}/>)}
      </div>
    </div>
    <div className="nb-recipe">
      <small>清风茶馆　/　第{number(s.night)}夜</small>
      <h2>{tea.name}</h2>
      <p>{names[tea.guest]}　「{tea.hint}」</p>
      <div className="nb-cupstats">
        {traits.map((t,i)=><div key={t} className={now[i]===tea.target[i]?'nb-match':''}>
          <b>{t}</b><div className="nb-segments">{Array.from({length:9},(_,n)=><i key={n}
            className={(n<now[i]?'filled ':'') + (n<next[i]!== (n<now[i])?'proposed ':'') + (n+1===tea.target[i]?'goal':'')}/>)}</div>
          <strong>{now[i]} <em>/ {tea.target[i]}</em></strong>
        </div>)}
      </div>
      <div className="nb-row nb-hands">
        <span>余 {tea.limit-steps.length} 手</span>
        <span>{steps.map(i=>tea.moves[i].name).join(' · ') || '把三项调到金框处'}</span>
      </div>
      <div className="nb-techniques">{tea.moves.map((m,i)=><button key={m.name} disabled={done||api.busy}
        onPointerEnter={()=>hover(i)} onPointerLeave={()=>hover(undefined)} onFocus={()=>hover(i)} onBlur={()=>hover(undefined)}
        onClick={()=>play(i)} aria-label={m.name}>
        <Ink name={(['tea','bag','ink','moon'] as const)[i]}/>
        <strong>{m.name}</strong><small>{m.delta.map(v=>v>0?'+'+v:v||'·').join('　')}</small>
      </button>)}</div>
      <small>手法下的数字依次影响汤温、茶味、汤花。可撤手重试。</small>
      <div className="nb-row nb-end">
        <button disabled={!steps.length||api.busy} onClick={()=>set(steps.slice(0,-1))}>撤一手</button>
        <button disabled={!steps.length||api.busy} onClick={()=>set([])}>重来</button>
        <button disabled={!steps.length||api.busy} className="nb-primary"
          onClick={async()=>{if(await api.act('tea',{steps})){chime(gap===0?'RELEASED':'TEA');onClose()}}}>奉茶</button>
      </div>
      <p className="nb-outcome" aria-live="polite">{gap===0?'雪沫咬盏 · 行动 +2，人情 +1':gap<=3?'一盏回甘 · 行动 +1，碎银 +1':'粗茶暖手 · 行动 +1'}</p>
    </div>
  </section>
}
