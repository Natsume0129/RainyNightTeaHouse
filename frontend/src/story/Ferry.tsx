import {useState,useEffect} from 'react'
import {Ink,number} from './Ink'
import {chime} from './score'
import type {StoryAPI} from './types'

const points=(cell:number)=>[cell%6,Math.floor(cell/6)]
const adjacent=(a:number,b:number)=>{
  const [x,y]=points(a),[u,v]=points(b)
  return Math.abs(x-u)+Math.abs(y-v)===1
}
const names:Record<string,string>={'#':'断桩','~':'急流','人':'待渡者',G:'高岸',S:'渡口','.':'浅水'}

function Stone() {
  return <svg viewBox="0 0 70 60" aria-hidden="true" className="nb-posts">
    <ellipse cx="35" cy="44" rx="30" ry="9" fill="none" stroke="#829b98"/>
    {[13,39,27].map((x,i)=><g key={x} transform={'translate('+x+' '+(i*6)+')'}>
      <path d="M1 9v28q8 5 15 0V9" fill="#362923" stroke="#a59373"/>
      <path d="M5 13v23m7-21v17" stroke="#805d44" strokeWidth="2"/>
      <ellipse cx="8.5" cy="9" rx="7.5" ry="3.7" fill="#af9676" stroke="#594631"/>
      <path d="M0 19q6 3 17 0M0 22q6 3 17 0" fill="none" stroke="#bf9c6d"/>
    </g>)}
  </svg>
}

export function Ferry({api,onClose}:{api:StoryAPI;onClose:()=>void}) {
  const {ferry,night}=api.state!
  const [route,set]=useState<number[]>([])
  const cells=ferry.rows.join('').split('')
  const here=route.at(-1) ?? 0
  const row=points(here)
  const arrived=cells[here]==='G'
  const path=[0,...route]
  const count=new Set(route.filter(i=>cells[i]==='人')).size
  const cost=(i:number)=>cells[i]==='~'?2:1
  const energy=route.reduce((n,i)=>n-cost(i),ferry.budget)
  const can=(i:number)=>!arrived&&cells[i]!=='#'&&adjacent(here,i)&&energy>=cost(i)
  function step(i:number){
    if(!can(i)||api.busy)return
    set([...route,i])
    chime(cells[i]==='人'&&!route.includes(i)?'SILVER':'POUR')
  }
  useEffect(()=>{
    const keys:Record<string,number>={ArrowUp:-6,ArrowDown:6,ArrowLeft:-1,ArrowRight:1}
    function key(e:KeyboardEvent){
      if(api.busy)return
      if(e.key==='Escape')onClose()
      if(e.key==='Backspace')set(old=>old.slice(0,-1))
      if(e.key in keys){e.preventDefault();const to=here+keys[e.key];if(to>=0&&to<30)step(to)}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  return <section className="nb-field nb-crossing" role="dialog" aria-modal="true" aria-label="夜渡">
    <button className="nb-x" onClick={onClose} aria-label="离开摆渡"><Ink name="close"/></button>
    <div className="nb-cross-content">
      <div className="nb-water">
        {cells.map((symbol,i)=><button key={i} aria-label={names[symbol]+' '+(i+1)} data-cell={i}
          className={can(i)?'available':''} disabled={!can(i)||api.busy} onClick={()=>step(i)}>
          {symbol==='#'?<Stone/>:symbol==='人'&&!route.includes(i)?<span className="nb-lantern"><Ink name="lamp"/></span>:
          symbol==='G'?<b>高岸</b>:symbol==='~'?<span className="nb-fast">≈</span>:symbol==='S'?<small>渡口</small>:null}
        </button>)}
        <svg className="nb-track" viewBox="0 0 600 500" aria-hidden="true">
          <polyline fill="none" stroke="#efd995" strokeWidth="3" strokeDasharray="7 5" points={path.map(i=>{const [x,y]=points(i);return (50+x*100)+','+(50+y*100)}).join(' ')}/>
        </svg>
        <span className="nb-boat" style={{left:(row[0]+.5)/6*100+'%',top:(row[1]+.5)/5*100+'%'}}><Ink name="dock"/></span>
      </div>
      <div className="nb-voyage">
        <small>汴河码头　/　第{number(night)}夜</small>
        <h2>灯下渡人</h2>
        <p>河里还有人举着灯。接上他们，顺水送到右下的高岸。</p>
        <div className="nb-river-count"><span>桨力 <b>{energy}</b> / {ferry.budget}</span><span>船客 <b>{count}</b> 人</span></div>
        <p>点击船边亮格或按方向键行船。浅水用一桨，急流「≈」用两桨，断桩不可越过。到高岸即停。</p>
        <div className="nb-tiers">{['一人　碎银 +1','两人　再得民心 +1','三人　再减险情 1'].slice(0,cells.filter(c=>c==='人').length).map((t,i)=>
          <span key={t} className={count>i?'earned':''}><Ink name={count>i?'check':'lamp'}/>{t}</span>)}</div>
        <div className="nb-row nb-end">
          <button onClick={()=>set(route.slice(0,-1))} disabled={!route.length||api.busy}>撤一桨</button>
          <button onClick={()=>set([])} disabled={!route.length||api.busy}>重划</button>
          <button className="nb-primary" disabled={!arrived||!count||api.busy}
            onClick={async()=>{if(await api.act('ferry',{route})){chime('RELEASED');onClose()}}}>靠岸</button>
        </div>
        <small aria-live="polite">{arrived&&count?'船靠稳了，可以上岸。':arrived?'尚未接到人，撤一桨试试。':
          energy<Math.abs(5-row[0])+Math.abs(4-row[1])?'剩下的桨力到不了岸，试试别的航道。':'靠岸前可随时重划，不耗行动。'}</small>
      </div>
    </div>
  </section>
}
