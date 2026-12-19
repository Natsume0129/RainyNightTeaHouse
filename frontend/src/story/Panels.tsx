import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Ink,number} from './Ink'
import {Gallery,Ledger,places} from './Ledger'
import {chime} from './score'
import type {StoryAPI} from './types'

const titles = {
  guide:'游玩指引', settings:'设置', journal:'调查手账', review:'七夜回顾', save:'保存进度',
  load:'读取存档', collection:'夜簿图鉴', restart:'另起一卷', free:'茶馆闲游', menu:'返回主菜单',
}
export type Page = keyof typeof titles
type Props = {
  page:Page; api:StoryAPI; inGame:boolean; close:()=>void; open:(page:Page)=>void
  load:(slot:number)=>void; start:()=>void; menu:()=>void; muted:boolean; reduced:boolean
  toggleSound:()=>void; toggleMotion:()=>void; saved:(slot:number)=>void
}

function Modal({title,close,wide,children}:{title:string;close:()=>void;wide:boolean;children:ReactNode}) {
  const box=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const d=box.current!
    d.showModal()
    return ()=>d.close()
  },[])
  return <dialog ref={box} aria-label={title} className={'ch-dialog' + (wide?' ch-wide':'')}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if (e.target===box.current) close()}}>
    <div className="ch-sheet">
      <header><div className="ch-stamp">夜<br/>簿</div><h2>{title}</h2>
        <button className="ch-round" aria-label="关闭" onClick={close}><Ink name="close"/></button>
      </header>
      <div className="ch-paper-body">{children}</div>
    </div>
  </dialog>
}

function Guide() {
  return <div className="ch-guide">
    <h3>一百二十袋赈粮，七夜之限</h3>
    <p>官簿上写着船沉粮没。你是青衣客，往来汴河两岸，寻出赈粮去处，查清水闸背后的隐情。</p>
    <h3>走街访人</h3>
    <p>点下方地名往来四处，再点场景中的人物或物件。每晚起初有四次行动，选定做法前可以退出。去清风茶馆点茶可争取额外行动，在码头摆渡救人可得到银钱或民心。每夜各限一次。</p>
    <h3>勘验线索</h3>
    <p>有了物证，地图上会出现「追」字。回去找那个人，听听他话里的疑点，再挑一件物证给他看。追问另有回报，不耗行动。</p>
    <p>证物和人情记在手账里。至少调查一处便可开始推理。每夜可先对证一次，根据反馈修正判断。交情达到 2，就能请那个人帮忙推理，每人每局一次。证据不足也可存疑。</p>
    <h3>键盘操作</h3>
    <p>1 – 4 切换地点或选择答复　·　J 打开手账　·　M 静音　·　Esc 设置或返回　·　回车继续读卷</p>
    <p>进度自动记录在续玩档，另有三份手动存档。新故事会覆盖续玩档，请先保存想保留的进度。</p>
  </div>
}

const dateFormat = new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
function Slots({api,page,load,saved}:Props) {
  const writing=page==='save'
  const [selection,setSelection]=useState<number>()
  const act=(slot:number)=>{
    if (writing) saved(slot)
    else load(slot)
  }
  if (selection!==undefined) return <Confirm
    text={writing ? '覆盖手动存档「'+number(selection)+'」？原存档将无法恢复。' : '读档会替换当前的自动进度。确定从此处继续？'}
    confirm={writing?'覆盖存档':'读取存档'} run={()=>act(selection)} back={()=>setSelection(undefined)} busy={api.busy}/>
  return <div className="ch-slots">
    {(writing ? [1,2,3] : [0,1,2,3]).map(slot=>{
      const file=api.slots.find(f=>f.slot===slot)
      return <button key={slot} disabled={api.busy || (!file && !writing)} onClick={()=>{
        if ((writing && file) || (!writing && slot>0 && api.slots.some(f=>f.slot===0))) setSelection(slot)
        else act(slot)
      }}>
        <b>{slot===0?'自动':'手动 '+number(slot)}</b>
        <div>{file ? <><strong>第{number(file.night)}夜　{file.title}</strong>
          <small>{places[file.place]}　·　查明 {file.solved} 案　·　{dateFormat.format(new Date(file.updated))}</small></> :
          <span>空白卷页</span>}</div><Ink name={writing?'ink':'next'}/>
      </button>
    })}
  </div>
}

function Confirm({text,confirm,run,back,busy}:{text:string;confirm:string;run:()=>void;back:()=>void;busy:boolean}) {
  return <div className="ch-confirm"><p>{text}</p>
    <div><button onClick={back}>取消</button><button disabled={busy} onClick={run}>{confirm}</button></div>
  </div>
}

export function Panel(props: Props) {
  const {page,close,open,api,muted,reduced,inGame}=props
  const profile=api.profile
  const confirm=page==='restart' || page==='free' || page==='menu'
  return <Modal key={page} title={titles[page]} close={close} wide={['journal','review','collection'].includes(page)}>
    {page==='guide' && <Guide/>}
    {page==='settings' && <div className="ch-settings">
      <button aria-pressed={!muted} onClick={props.toggleSound}><Ink name={muted?'mute':'sound'}/>音乐与音效<b>{muted?'已关闭':'已开启'}</b></button>
      <button aria-pressed={reduced} onClick={props.toggleMotion}><Ink name="moon"/>减少动态<b>{reduced?'已开启':'已关闭'}</b></button>
      <button onClick={()=>open('guide')}><Ink name="compass"/>游玩指引<Ink name="next"/></button>
      {inGame && <button onClick={()=>open('save')}><Ink name="ink"/>保存进度<Ink name="next"/></button>}
      <button onClick={()=>open('load')} disabled={!api.slots.length}><Ink name="scroll"/>读取存档<Ink name="next"/></button>
      <button onClick={()=>open('collection')}><Ink name="book"/>夜簿图鉴<Ink name="next"/></button>
      <button onClick={()=>open('free')}><Ink name="tea"/>茶馆闲游<Ink name="next"/></button>
      {inGame && <button onClick={()=>open('menu')}><Ink name="lamp"/>返回主菜单<Ink name="next"/></button>}
      <p>{profile.provider ? '自由提问可使用 ' + profile.provider + ' 进行在线推理，可能产生费用。' : '当前使用离线对话。'}七夜主线可全程离线游玩。</p>
    </div>}
    {confirm && <Confirm busy={api.busy} back={close}
      text={page==='restart'?'开启新故事将覆盖自动存档。手动存档和已收集的图鉴会保留。' :
        page==='free'?'进入独立的茶馆自由游玩场景。这里可拔刀、报官、旁观众人问证，七夜主线进度另行保留。':'离开本局后，可从主菜单继续自动保存的进度。'}
      confirm={page==='restart'?'开启新故事':page==='free'?'前往茶馆':'返回主菜单'}
      run={page==='restart'?props.start:page==='free'?api.freePlay:props.menu}/>}
    {(page==='save' || page==='load') && <Slots {...props}/>}
    {page==='collection' && <Gallery profile={profile}/>}
    {(page==='journal'||page==='review') && api.state && <Ledger s={api.state} review={page==='review'}/>}
    {api.error && <button role="alert" className="ch-error" onClick={()=>{chime('SELECT');api.clearError()}}>{api.error}　×</button>}
  </Modal>
}
