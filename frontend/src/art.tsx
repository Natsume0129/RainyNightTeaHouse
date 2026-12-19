import { useId } from 'react'
import type {NPC} from './types'

type Mark = 'blade' | 'silver' | 'beam' | 'fire' | 'scroll' | 'moon' | 'sound' | 'mute' |
  'close' | 'talk' | 'send' | 'retry' | 'play' | 'eye' | 'cloud'

/** The small gilded silhouettes stay sharp at both HUD and inspector sizes. */
export function Icon({name}: {name: Mark}) {
  const id = useId().replace(/:/g, '')
  const gold = 'url(#g' + id + ')', metal = 'url(#m' + id + ')'
  const art = {
    blade: <g transform="rotate(39 36 36)">
      <path fill={metal} d="M32 23h8v36l-5 12-3-9Z"/><path fill="#76533e" d="M36 26h1v32l-2 9Z"/>
      <path fill={gold} d="M33 5h6v17h-6zM26 20h20l3 5-6-1-7 2-7-2-6 1ZM32 3h8v4h-8Z"/>
      <path stroke="#783924" strokeWidth="2" d="m33 8 6 3m-6 1 6 3m-6 1 6 3"/>
      <path fill="none" stroke="#eda858" d="M40 5Q53 4 55 17"/><circle cx="55" cy="17" r="2.5" fill={gold}/>
      <path fill="#b74e33" d="M56 19q8 6 13 10-1 4-5 6l-10-15Z"/><path d="m56 20 10 12" stroke="#f3985d"/>
    </g>,
    silver: <g stroke="#eed4a6" strokeWidth="1.2" strokeLinejoin="round">
      <path fill="#443526" d="M6 28Q9 23 26 28l18-2q15-10 22-5L53 46 25 49Z"/>
      <path fill={metal} d="M17 39Q30 8 46 24q4 4 8 12l-20 8Z"/>
      <path fill={metal} d="M6 28q32 21 60-7l-10 26c-6 14-36 16-40 4Z"/>
      <path fill="none" stroke="#fffbe1" d="M12 32q21 14 46-2M28 27l6-4"/>
    </g>,
    beam: <g fill={gold}>
      <path d="M4 57q44-5 66-25l-2 6Q41 57 9 62Zm15 6 35-12-18 13-10 2Zm32-5 11-10-5 10-13 7Z"/>
      <circle cx="49" cy="12" r="4.6"/><path d="M49 8q6-7 8 0l-5 3Zm-6 5L29 12l-10 8 4 1 8-4 4 1-8 10-14 5 12 1-13 14 5-1 19-13 7-2-4 8 6 1 7-13-10-4 4-5 9 5 8-3-8-1-7-5Z"/>
      <path d="M34 14Q20 7 9 22q8-7 17-6ZM7 50l12-9-6 7Z"/>
    </g>,
    fire: <g>
      <path d="M14 31h44l-6 25H20ZM22 54v7m28-7v7" fill="#542a19" stroke="#bc8651" strokeWidth="3"/>
      <path stroke="#ef9f45" strokeWidth="4" strokeDasharray="5 4" d="M19 39h35M21 48h30"/>
      <ellipse cx="36" cy="30" rx="23" ry="6" fill="#59251b" stroke={gold} strokeWidth="2"/>
      <path d="M25 31Q16 19 28 12q-2 9 4 11Q42 15 38 4q14 9 6 20l7-6q4 10-6 14Z" fill="#e77438"/>
      <path d="M31 31q-4-7-1-10l5 6 6-10q4 12-3 15Z" fill="#ffe39a"/>
    </g>,
    scroll: <g transform="rotate(12 36 36)" fill={gold} stroke="#704329" strokeWidth="1.8">
      <path d="M18 14h36l-2 45H17Z"/><path d="M11 10h49v9H11ZM11 53h49v9H11Z"/>
      <path fill="none" d="M24 27h22M24 33h22M24 39h15M24 45h19"/>
    </g>,
    moon: <path fill={gold} d="M49 5A32 32 0 1 0 67 52 29 29 0 0 1 49 5Z"/>,
    sound: <><path fill={gold} d="M6 27h12L34 14v44L18 45H6Z"/><path d="M44 24q12 12 0 24M52 15q20 20 0 42" strokeWidth="4" stroke={gold} fill="none"/></>,
    mute: <><path fill={gold} d="M6 27h12L34 14v44L18 45H6Z"/><path d="M44 25l20 22m0-22L44 47" strokeWidth="5" stroke={gold}/></>,
    close: <path fill="none" stroke="currentColor" strokeWidth="4" d="m15 15 42 42m0-42L15 57"/>,
    talk: <g fill="currentColor"><path d="M29 55Q6 52 6 33C6 3 66 3 66 33Q66 55 38 55L24 64Z" stroke="currentColor" strokeWidth="3" fill="none"/><circle cx="22" cy="34" r="3"/><circle cx="36" cy="34" r="3"/><circle cx="50" cy="34" r="3"/></g>,
    send: <path fill={gold} d="M6 6l62 30L6 66l14-27 26-3-26-3Z"/>,
    retry: <g fill={gold}><path d="M12 33A25 25 0 0 1 55 19M60 39A25 25 0 0 1 17 53" fill="none" stroke={gold} strokeWidth="4"/><path d="M59 8v17H42ZM13 64V47h17Z"/></g>,
    play: <path fill={gold} d="M15 9v54l49-27Z"/>,
    eye: <g fill={gold}><path d="M3 36Q36 3 69 36Q36 69 3 36Z" fill="none" stroke={gold} strokeWidth="4"/><circle cx="36" cy="36" r="13"/></g>,
    cloud: <path fill="none" stroke={gold} strokeWidth="4" d="M2 35q5-10 13-3 2-12 13-11c15 2 5 21 0 12-12 5 6 15 13 5 17-26 15 2 28-11M14 39q6 13 21 12t19-10l13-5"/>,
  }
  return <svg viewBox="0 0 72 72" aria-hidden="true" className={'glyph glyph-' + name}>
    <defs>
      <linearGradient id={'g'+id} x2="50%" y2="100%">
        <stop stopColor="#ffe9af"/><stop offset=".55" stopColor="#e8b76d"/><stop offset="1" stopColor="#b8783c"/>
      </linearGradient>
      <linearGradient id={'m'+id} x2="100%" y2="30%">
        <stop stopColor="#75533b"/><stop offset=".3" stopColor="#ddc8a4"/><stop offset=".46" stopColor="#fff5d7"/>
        <stop offset=".75" stopColor="#9a8062"/><stop offset="1" stopColor="#e1c9a1"/>
      </linearGradient>
    </defs>
    {art[name]}
  </svg>
}

export function Corners() {
  return <>{[0,1,2,3].map(i => <svg key={i} aria-hidden="true" className={'corner c'+i} viewBox="0 0 24 24">
    <path d="M0 24V10h16V5h-6v11H5v-6M10 5V0h14" stroke="currentColor" fill="none" strokeWidth="1.4"/>
  </svg>)}</>
}

const portraits: Record<string, string> = {
  npc_boss: '0 0', npc_waiter:'100% 0', npc_swordsman:'0 100%', npc_guard:'100% 100%'
}
export function Portrait({npc}: {npc: NPC}) {
  const {fsm_state, emotions: e} = npc
  const face = ['COWER','FLEE','EXTINGUISH'].includes(fsm_state) ? 'fear' :
    fsm_state === 'COMBAT' ? 'anger' : e.fear >= 60 ? 'fear' : e.anger >= 60 ? 'anger' :
    e.alert >= 55 ? 'alert' : e.favor >= 70 ? 'smile' : 'neutral'
  return <span className="portrait" aria-hidden="true" style={{
    backgroundPosition: portraits[npc.npc_id], backgroundImage: 'url(/assets/ui/' + face + '.png)',
  }}/>
}
