import {useEffect, useMemo, useRef, useState} from 'react'
import type {StoryState} from './types'
import {actorHeight, bystanders, drawCast, loadMap, type Art, type Walker} from './mapCast'
import {clamp, distance, floorPoint, plate, route, sitesFor, spawn, type Point, type Site} from './mapGround'
import {atmosphere, flood, weather} from './mapWeather'
import './worldMap.css'

type WorldMapProps = {
  state: StoryState
  onVisit: (id: string) => void
  disabled: boolean
  reduced: boolean
}

type Scene = WorldMapProps & {sites:Site[]}
type Camera = {x:number; y:number; scale:number; w:number; h:number}
interface Command {go:(site:Site)=>void; hover:(id:string|null)=>void}
type Step = {at:Point; start:number}
const names:Record<string,string> = {
  npc_boss:'王掌柜', npc_waiter:'阿福', npc_swordsman:'沈孤鸿', npc_guard:'雷捕头',
  peach:'桃儿',keeper:'何九',captain:'严四娘',porter:'脚夫',cook:'粥摊',trader:'粮商',
}
const tau=Math.PI*2

function siteAt(sites:Site[], [x,y]:Point) {
  return sites.find(site => {
    const dx=Math.abs(x-site.at[0]), dy=site.at[1]-y
    if (site.person) {
      const h=actorHeight(site)
      return dx<h*.39 && dy>(site.person==='npc_boss'?100:-8) && dy<h+16
    }
    return Math.hypot(dx,dy)<64
  })
}

function marker(c:CanvasRenderingContext2D,p:Point,t:number,small=false) {
  c.save()
  c.translate(...p)
  const r=(small?17:32)+(small?0:Math.sin(t*5)*3)
  c.strokeStyle=small?'#eed49aaa':'#fbd58b'
  c.lineWidth=small?1.7:2.2
  c.setLineDash([r*.58,r*.21])
  c.beginPath()
  c.ellipse(0,0,r,r*.35,0,0,tau)
  c.stroke()
  c.fillStyle=small?'#e6c4821c':'#e7aa4128'
  c.fill()
  c.restore()
}

function labelLayout(host:HTMLElement, scene:Scene, view:Camera, walker:Walker) {
  if (scene.disabled) return
  const buttons = host.querySelectorAll<HTMLButtonElement>('button[data-node]')
  const placed: {x:number;y:number;w:number}[]=[]
  const inset = view.w > 820 ? 94 : 13
  buttons.forEach((el,i) => {
    const spot = scene.sites[i]
    if (!spot) return
    const [mx,my]=spot.at, width=el.offsetWidth
    const anchorX=view.x+mx*view.scale
    const anchorY=view.y+(my-(spot.person?actorHeight(spot):47))*view.scale
    const x=clamp(anchorX,12+width/2,view.w-inset-width/2)
    const nearHero=Math.abs(x-(view.x+walker.at[0]*view.scale))<width*.5+58
    const above=nearHero?Math.min(anchorY,view.y+(walker.at[1]-270)*view.scale):anchorY
    const minY=Math.max(view.h*.16,view.w<720?117:84)
    let y=clamp(above-15,minY,view.h*.65)
    for (const prev of placed) {
      if (Math.abs(x-prev.x)<(prev.w+width)/2+12 && Math.abs(y-prev.y)<56)
        y=prev.y+55<view.h*.66?prev.y+55:prev.y-55
    }
    placed.push({x,y,w:width})
    const edge=anchorX<12?'left':anchorX>view.w-inset?'right':''
    if (el.dataset.edge!==edge) el.dataset.edge=edge
    el.style.transform='translate3d('+Math.round(x-width/2)+'px,'+Math.round(y-el.offsetHeight)+'px,0)'
  })
}

function run(host:HTMLDivElement, canvas:HTMLCanvasElement, art:Art, read:()=>Scene,
  changeTarget:(id:string|null)=>void) {
  const c=canvas.getContext('2d',{alpha:false})!
  const place=read().state.place
  const actor:Walker={at:spawn(place), facing:-1, row:1, moving:false, stride:0}
  const view:Camera={x:0,y:0,scale:1,w:0,h:0}
  const footprints:Step[]=[]
  let ratio=1,t=0,last=0,frame=0,impact=0,settle=0
  let target:string|null=null, hover:string|null=null, pointer:Point|undefined
  let path:Point[]=[]
  let handles:Point|undefined, dragged=false, pan=0
  let center=plate.width/2, magnify=1, initial=true
  let lastLayout='', nightLevel=flood(read().state)

  function resize() {
    view.w=Math.max(1,host.clientWidth)
    view.h=Math.max(1,host.clientHeight)
    ratio=Math.min(2,window.devicePixelRatio||1,2560/view.w,1800/view.h)
    canvas.width=Math.round(view.w*ratio)
    canvas.height=Math.round(view.h*ratio)
    c.imageSmoothingQuality='high'
    lastLayout=''
    initial=true
  }
  resize()
  const observer=new ResizeObserver(resize)
  observer.observe(host)

  function cancel() {
    actor.moving=false
    path=[]
    settle=0
    if (target) changeTarget(null)
    target=null
  }
  function moveTo(p:Point, site?:Site) {
    const scene=read()
    if (scene.disabled || (site?.node.done && !site.node.followup) || (site && target===site.node.id)) return
    const occupied=scene.sites.filter(s => s.person && s.person!=='npc_boss').map(s => s.at)
    for (const [,p] of bystanders(place,scene.sites)) occupied.push(p)
    const next=route(place,actor.at,p,occupied)
    if (!next.length) return
    path=next
    settle=0
    target=site?.node.id??null
    actor.moving=true
    pointer=undefined
    changeTarget(target)
    pan=0
  }
  const command:Command={
    go:s=>moveTo(s.approach,s),
    hover:id=>{hover=id;pointer=undefined},
  }

  function world(e:PointerEvent):Point {
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left-view.x)/view.scale,(e.clientY-rect.top-view.y)/view.scale]
  }
  function down(e:PointerEvent) {
    if (!e.isPrimary || read().disabled || e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    handles=[e.clientX,e.clientY]
    dragged=false
  }
  function drag(e:PointerEvent) {
    if (!e.isPrimary || read().disabled) return
    if (handles) {
      const delta=handles[0]-e.clientX
      if (!dragged && Math.hypot(delta,e.clientY-handles[1])<7) return
      dragged=true
      pan=clamp(pan+delta/view.scale,-plate.width,plate.width)
      handles=[e.clientX,e.clientY]
      canvas.style.cursor='grabbing'
      pointer=undefined
      return
    }
    const p=world(e)
    const current=siteAt(read().sites,p)
    hover=current?.node.id??null
    const snapped=floorPoint(place,p)
    pointer=!current && distance(snapped,p)<42 && e.pointerType==='mouse' ? snapped : undefined
    canvas.style.cursor=current&&(!current.node.done||current.node.followup)?'pointer':pointer?'crosshair':'default'
  }
  function release(e:PointerEvent) {
    if (!handles || !e.isPrimary) return
    handles=undefined
    canvas.style.cursor='default'
    if (dragged || read().disabled) return
    const p=world(e), site=siteAt(read().sites,p)
    if (site) { command.go(site); return }
    const destination=floorPoint(place,p)
    if (distance(p,destination)<124) moveTo(destination)
  }
  const input=new AbortController()
  const {signal}=input
  canvas.addEventListener('pointerdown',down,{signal})
  canvas.addEventListener('pointerup',release,{signal})
  canvas.addEventListener('pointermove',drag,{signal})
  canvas.addEventListener('pointercancel',()=>{handles=undefined},{signal})
  canvas.addEventListener('pointerleave',()=>{hover=null;pointer=undefined},{signal})
  window.addEventListener('keydown',e=>{
    if (!read().disabled && e.key==='Escape' && (target || path.length || pan)) {
      e.preventDefault()
      cancel()
      pan=0
    }
  },{signal,capture:true})

  function advance(scene:Scene,dt:number) {
    if (scene.disabled) {
      if (target || path.length) cancel()
      handles=undefined
      hover=null
      return
    }
    if (settle && t>=settle && target) {
      const id=target
      const node=scene.sites.find(s=>s.node.id===id)
      cancel()
      if (node && (!node.node.done || node.node.followup) && distance(actor.at,node.approach)<8) scene.onVisit(id)
      return
    }
    let stride=dt*365
    while (path.length && stride>0) {
      const to=path[0]
      const dx=to[0]-actor.at[0], dy=to[1]-actor.at[1]
      const remaining=distance(to,actor.at)
      if (Math.abs(dx)>2) actor.facing=Math.sign(dx)
      actor.row=Math.abs(dy)>.28*Math.abs(dx)?dy<0?1:2:0
      const step=Math.min(remaining,stride)
      actor.stride+=step
      if (remaining<=stride) {
        actor.at=to
        path.shift()
      } else {
        actor.at=[actor.at[0]+dx*step/remaining,actor.at[1]+dy*step/remaining]
      }
      stride-=step
      if (actor.stride-impact>61) {
        impacts(actor.at)
        impact=actor.stride
      }
      if (!path.length) {
        actor.moving=false
        const arrival=scene.sites.find(s=>s.node.id===target)
        if (arrival) {
          actor.facing=arrival.at[0]<actor.at[0]?-1:1
          actor.row=1
          settle=t+.15
        }
      }
    }
  }
  function impacts(at:Point) {
    if (place==='market'||place==='dock') footprints.push({at,start:t})
  }

  function camera(scene:Scene,dt:number) {
    const follow=scene.sites.find(s=>s.node.id===target)
    const desiredZoom=scene.reduced?1:follow?1.075:1.014
    const f=initial || scene.reduced?1:1-Math.exp(-dt*5.8)
    magnify+=(desiredZoom-magnify)*f
    view.scale=Math.max(view.w/plate.width,view.h/plate.height)*magnify
    const range=view.w/(2*view.scale)
    const base=(actor.at[0]*.7+(follow?.at[0]??actor.at[0])*.3)
    const focus=clamp(base+pan,range,plate.width-range)
    center=clamp(center+(focus-center)*f,range,plate.width-range)
    const verticalHalf=view.h/(2*view.scale)
    const y=clamp(508+(actor.at[1]-650)*.28,verticalHalf,plate.height-verticalHalf)
    view.x=view.w/2-center*view.scale
    view.y=view.h/2-y*view.scale
    initial=false
  }

  function render(ts:number) {
    frame=requestAnimationFrame(render)
    const scene=read()
    const rate=actor.moving?60:scene.disabled?20:32
    if (ts-last<1000/rate-1) return
    const dt=Math.min(.07,(ts-last)/1000)
    last=ts
    t+=dt
    advance(scene,dt)
    camera(scene,dt)
    const time=scene.reduced?0:t
    const focus=target||hover
    nightLevel+=(flood(scene.state)-nightLevel)*Math.min(1,dt*2)
    c.setTransform(view.scale*ratio,0,0,view.scale*ratio,view.x*ratio,view.y*ratio)
    c.drawImage(art.background,0,0,plate.width,plate.height)
    atmosphere(c,scene.state,time,nightLevel)
    while (footprints.length && footprints[0].start<t-.43) footprints.shift()
    if (!scene.reduced) for (const foot of footprints) {
      const p=(t-foot.start)/.43
      c.strokeStyle='rgba(238,228,208,'+.4*(1-p)+')'
      c.lineWidth=1.75
      c.beginPath()
      c.ellipse(...foot.at,8+p*32,3+p*9,0,0,tau)
      c.stroke()
    }
    if (!scene.disabled) {
      if (path.length) marker(c,path[path.length-1],time)
      else if (pointer && !hover) marker(c,pointer,time,true)
      for (const s of scene.sites) {
        if (!s.person && !s.node.done) marker(c,s.at,time,s.node.id!==focus)
      }
    }
    drawCast(c,art,scene.state,scene.sites,actor,time,focus)
    weather(c,scene.state,time,nightLevel,scene.reduced)
    const layout=[host.childElementCount,Math.round(view.x),Math.round(view.y),Math.round(actor.at[0]),Math.round(actor.at[1]),scene.disabled,
      scene.sites.map(s=>s.node.done).join(','),target].join(':')
    if (lastLayout!==layout) {
      labelLayout(host,scene,view,actor)
      lastLayout=layout
    }
  }
  frame=requestAnimationFrame(render)
  return {command, close() {input.abort();observer.disconnect();cancelAnimationFrame(frame)}}
}

export function WorldMap(props:WorldMapProps) {
  const {state,disabled,reduced}=props
  const sites=useMemo(()=>sitesFor(state.nodes,state.place),[state.nodes,state.place])
  const scene=useRef<Scene>({...props,sites})
  scene.current={...props,sites}
  const host=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const commands=useRef<Command>()
  const [target,setTarget]=useState<string|null>(null)
  const [ready,setReady]=useState<'wait'|'done'|'error'>('wait')
  const [reload,setReload]=useState(0)
  useEffect(()=>{
    let stopped=false, close:(()=>void)|undefined
    setReady('wait')
    setTarget(null)
    loadMap(state.place).then(art=>{
      if (stopped || !host.current || !canvas.current) return
      const game=run(host.current,canvas.current,art,()=>scene.current,setTarget)
      commands.current=game.command
      close=game.close
      setReady('done')
    }).catch(reason=>{
      if (!stopped) {console.error('场景资源加载失败',reason);setReady('error')}
    })
    return ()=>{stopped=true;close?.();commands.current=undefined}
  },[state.place,state.night,reload])
  return <div ref={host} className={'river-stage'+(reduced?' river-quiet':'')} data-ready={ready}
    data-place={state.place} data-walking={target||undefined}>
    <canvas ref={canvas} aria-label="点击地面行走，点击人物或物件前往查访。拖动画面环顾，按 Esc 取消行走。"/>
    {ready==='wait'&&<div className="river-wait" role="status">挑灯赶路…</div>}
    {ready==='error'&&<button className="river-retry" onClick={()=>setReload(n=>n+1)}>场景加载失败，重新载入</button>}
    {ready==='done'&&!disabled&&sites.map(s=><button type="button" key={s.node.id}
      className={'river-label'+(target===s.node.id?' river-moving':'')}
      data-node={s.node.id} data-challenge={s.node.followup||undefined} aria-label={s.node.name}
      aria-pressed={target===s.node.id} disabled={s.node.done&&!s.node.followup}
      onClick={()=>commands.current?.go(s)}
      onPointerEnter={()=>commands.current?.hover(s.node.id)}
      onPointerLeave={()=>commands.current?.hover(null)}
      onFocus={()=>commands.current?.hover(s.node.id)}
      onBlur={()=>commands.current?.hover(null)}>
      <span aria-hidden="true" className="river-sign">{target===s.node.id?'行':s.node.followup?'追':s.node.done?'✓':s.person?'问':'察'}</span>
      <span>{s.node.name}</span>
      {s.person&&<span className="river-who">{target===s.node.id?'前往中':s.node.done&&!s.node.followup?'已访':names[s.person]}</span>}
    </button>)}
  </div>
}
