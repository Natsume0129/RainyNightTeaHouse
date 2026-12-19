import {people, type Frame} from '../scene/atlas'
import type {Place,StoryState} from './types'
import {type Person,type Point,type Site,clamp} from './mapGround'
import {light} from './mapWeather'

const sheets = new Map<string, Promise<HTMLImageElement>>()
function load(file:string) {
  let pending = sheets.get(file)
  if (!pending) {
    const image = new Image()
    image.src = '/assets/' + file + '.png'
    pending = image.decode().then(() => image).catch(error => {
      sheets.delete(file)
      throw error
    })
    sheets.set(file,pending)
  }
  return pending
}

export async function loadMap(place:Place) {
  const [background, walk, actors, neighbors, evidence] = await Promise.all([
    load('story/maps/'+place),load('story/maps/walk'),load('scene/actors'),load('story/maps/neighbors'),load('story/maps/evidence'),
  ])
  return {background, walk, actors, neighbors, evidence}
}

export type Art = Awaited<ReturnType<typeof loadMap>>
type Ink = CanvasRenderingContext2D
const props:Record<string,Frame> = {
  bowl:[461,87,352,319],basket:[867,0,430,432],gong:[1372,0,386,443],red:[0,511,445,315],
  bench:[448,495,512,368],gauge:[1022,437,181,450],warrant:[1281,493,493,348],
}
const cast:Record<Person,[keyof Art,Frame,boolean]> = {
  peach:['evidence',[113,0,200,448],true],
  npc_boss:['actors',people.npc_boss,true], npc_waiter:['actors',people.npc_waiter,true],
  npc_guard:['actors',people.npc_guard,true], npc_swordsman:['actors',people.npc_swordsman,true],
  keeper:['neighbors',[352,0,327,539],true], captain:['neighbors',[770,4,245,535],false],
  porter:['neighbors',[1083,10,294,528],false], trader:['neighbors',[45,544,280,542],false],
  cook:['neighbors',[375,551,277,535],false], clerk:['neighbors',[769,542,239,544],false],
  umbrella:['neighbors',[1084,539,328,547],false],
}
export type Walker = {at:Point; facing:number; row:number; stride:number; moving:boolean}
const heights = [327,332,329]
// The centre of each body is above the supporting foot. Hair and robe hems
// extend beyond that centre by different amounts in each frame.
const centers = [[218,555,902,1260],[206,562,905,1262],[210,545,893,1250]]
const rows = [14,374,737]
function sprite(c:Ink,img:HTMLImageElement,f:Frame,[x,y]:Point,h:number,flip:boolean,anchor=.5,wet=false) {
  const w=h*f[2]/f[3]
  c.save()
  c.translate(x,y)
  if (flip) c.scale(-1,1)
  if (wet) {
    c.save()
    c.globalAlpha=.105
    c.scale(1,-.28)
    c.drawImage(img,...f,-w*anchor,-h,w,h)
    c.restore()
  }
  c.drawImage(img,...f,-w*anchor,-h,w,h)
  c.restore()
}

const heightAt = (y:number) => clamp(186+(y-490)*.22,164,268)
export function actorHeight(s:Site) {
  return s.person === 'peach' ? 154 : s.person === 'npc_boss' ? 188 : heightAt(s.at[1])
}

function shadow(c:Ink, [x,y]:Point, h:number) {
  light(c,x+10,y+3,h*.44,h*.116,'#120d0bb3')
  light(c,x,y,h*.23,h*.054,'#0d0a09e6')
}

function drawPerson(c:Ink,art:Art,person:Person,p:Point,h:number,left:boolean,wet:boolean,responding=false) {
  const [sheet,frame,looksLeft] = cast[person]
  const behind = person === 'npc_boss'
  c.save()
  if (behind) {
    c.beginPath()
    c.rect(268,175,262,187)
    c.clip()
  } else shadow(c,p,h)
  const pose=responding && person==='npc_boss' ? people.testify :
    responding && person==='npc_guard' ? people.inquire : frame
  sprite(c,art[sheet],pose,p,h,left!==(pose===people.testify ? false : looksLeft),.5,wet)
  c.restore()
}

function hero(c:Ink,art:Art,player:Walker,wet:boolean) {
  const {at,row}=player
  const height=heightAt(at[1])+8
  shadow(c,at,height)
  const step = player.moving ? Math.floor(player.stride/26)%4 : 3
  const cx=centers[row][step]
  const f:Frame=[cx-171,rows[row],342,heights[row]]
  const lift = player.moving ? Math.sin(player.stride*Math.PI/52)**2*3 : 0
  sprite(c,art.walk,f,[at[0],at[1]-lift],height,player.facing<0,.5,wet)
}

function dressing(c:Ink,art:Art,state:StoryState,clock:number) {
  const item = (name:string,x:number,y:number,h:number) => {
    light(c,x,y-1,h*.55,h*.12,'#150f0cba')
    sprite(c,art.evidence,props[name],[x,y],h,false)
  }
  const place=state.place
  if (place==='tea') {
    if (state.night===1) item('bowl',1415,386,46)
    if (state.night===3 || state.night===4) item('basket',1140,546,97)
    if (state.night===5) item('red',465,393,61)
    if (state.night===7) item('gong',1168,551,155)
    // A passer-by under the eaves, seen only through the open doorway.
    const x = 527+(clock*26)%1120
    if (x>632 && x<1110) {
      c.save()
      c.beginPath()
      c.rect(709,216,315,257)
      c.clip()
      c.globalAlpha=.66
      drawPerson(c,art,'umbrella',[x,429],107,false,false)
      c.restore()
    }
  }
  if (place==='market') {
    if (state.night===1) item('bench',1148,585,111)
    const f = (clock%32)/32
    const u = .5-.5*Math.cos(f*Math.PI*2)
    const y = 243+u*166
    c.save()
    c.globalAlpha=.83
    drawPerson(c,art,'umbrella',[669-u*85,y],92+u*57,f<.5,true)
    c.restore()
  }
  if (place==='dock') {
    item('gauge',1197,568,175)
    if (state.night===3) item('basket',375,617,92)
  }
  if (place==='archive') item('warrant',1007,353,state.night===7?82:57)
}

export function bystanders(place:Place,sites:Site[]) {
  const extras: [Person,Point,number][] = []
  if (place==='market') {
    if (!sites.some(s=>s.at[0]<560)) extras.push(['cook',[326,601],195])
    if (!sites.some(s=>s.at[0]>1060)) extras.push(['trader',[1355,598],205])
  }
  if (place==='archive' && !sites.some(s=>s.at[0]<605)) extras.push(['clerk',[394,553],188])
  return extras
}

export function drawCast(c:Ink,art:Art,state:StoryState,sites:Site[],player:Walker,t:number,focus:string|null) {
  const wet=state.place==='dock' || state.place==='market'
  dressing(c,art,state,t)
  const actors = sites.filter(s=>s.person).sort((a,b)=>a.at[1]-b.at[1])
  for (const [person,p,h] of bystanders(state.place,sites)) drawPerson(c,art,person,p,h,p[0]>800,wet)
  let drawn=false
  for (const s of actors) {
    if (!drawn && s.at[1]>player.at[1]) {
      hero(c,art,player,wet)
      drawn=true
    }
    const left = Math.abs(s.at[0]-player.at[0])<385 ? s.at[0]>player.at[0] : s.at[0]>820
    const h=actorHeight(s)
    if (s.node.id===focus && s.person!=='npc_boss') light(c,s.at[0],s.at[1],101,30,'#ecb34d53')
    drawPerson(c,art,s.person!,s.at,h,left,wet,state.active===s.node.id && state.phase==='dialogue')
    if (s.person==='keeper') {
      light(c,s.at[0]+(left?-19:19),s.at[1]-h*.36,58,62,'#ed8f345c')
    }
  }
  if (!drawn) hero(c,art,player,wet)
}
