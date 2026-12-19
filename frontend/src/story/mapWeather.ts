import type {Place,StoryState} from './types'
import {clamp, type Point} from './mapGround'

type Ink = CanvasRenderingContext2D
const tau = Math.PI*2
const windows:Record<Place, [number,number,number,number][]> = {
  tea: [[321,174,146,118], [1472,278,124,115], [1561,467,85,67]],
  archive: [[181,110,111,127], [667,243,104,125], [1607,142,73,102], [824,32,74,65], [1077,28,71,67]],
  dock: [[322,422,98,108], [914,434,152,82], [1308,132,51,66], [1446,112,49,61]],
  market: [[214,281,114,106], [459,296,73,65], [1058,240,97,90], [1565,241,90,104]],
}
const steam:Record<Place,Point[]> = {
  tea: [[1350,354], [1323,370], [1575,407]], market:[[248,340],[314,294],[347,367]], dock:[], archive:[],
}
const seeds = Array.from({length:1200}, (_,i) => {
  const n = (j:number) => Math.abs(Math.sin((i+342)*j) * 26438.751) % 1
  return {x:n(4.13),y:n(6.71),f:n(2.32),r:n(1.93)}
})

export function light(c:Ink,x:number,y:number,w:number,h:number,color:string) {
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const g = c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,'transparent')
  c.fillStyle = g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

export function flood(state:StoryState) {
  if (state.ending) return .04
  return clamp(.04 + (state.night - 1)*.05 + Math.max(0,state.night-3)*.13 + state.danger*.018,0,1)
}

// Light glancing off ripples, separate from the quay and the moving characters.
function river(c:Ink,level:number,t:number) {
  const surface = 545 + Math.pow(level,2)*62
  const wave = (x:number) => surface + (2 + level*4) * Math.sin(x/47+t*2.6) + 2.6*Math.sin(x/19-t*3)
  c.save()
  c.beginPath()
  c.moveTo(330,534)
  for (let x=330;x<=1420;x+=9) c.lineTo(x,wave(x))
  c.lineTo(1420,515)
  c.lineTo(330,515)
  c.closePath()
  const wet = c.createLinearGradient(0,515,0,surface+7)
  wet.addColorStop(0,'#21485c00')
  wet.addColorStop(.42,'rgba(30,73,91,'+level*.61+')')
  wet.addColorStop(.94,'rgba(58,100,113,'+level*.73+')')
  wet.addColorStop(1,'#c2dfe324')
  c.fillStyle = wet
  c.fill()
  c.beginPath()
  for (let i=0; i<84; i++) {
    const d = seeds[i]
    const x = 341+d.x*1053, y = wave(x) - d.y*level*21
    c.moveTo(x,y)
    c.quadraticCurveTo(x+5,y-2,x+5+12*d.r,y-d.f*2)
  }
  c.lineWidth = 1.5
  c.strokeStyle = 'rgba(206,230,232,'+(.09 + level*.39)+')'
  c.stroke()
  c.strokeStyle = '#d3ecf35c'
  c.beginPath()
  for (let i=0;i<90;i++) {
    const p = seeds[i]
    const f = (p.f+t*(.8+p.y))%1
    const x = 1274+p.x*145-f*52, y=420+f*73+p.r*13
    c.moveTo(x,y)
    c.lineTo(x-2-p.r*5,y+3)
  }
  c.stroke()
  // The two open stretches are bounded by the vessel, trees, piles and gate.
  c.beginPath()
  c.rect(353,342,160,98)
  c.rect(528,330,97,89)
  c.rect(946,320,137,37)
  c.rect(1089,467,145,63)
  c.clip()
  for (let i=0;i<158;i++) {
    const d=seeds[i]
    const x=346+d.x*889+Math.sin(t+d.f*32)*9, y=323+d.y*193
    c.fillStyle = i%3 ? '#bdd7df42' : '#ffca804f'
    c.fillRect(x,y,4+15*d.r,1+d.f)
  }
  c.restore()
}

function rainfall(c:Ink,place:Place,t:number,level:number) {
  const inside = place === 'tea' || place === 'archive'
  c.save()
  if (inside) {
    c.beginPath()
    if (place === 'tea') c.rect(710,207,312,262)
    else c.ellipse(1424,204,135,146,0,0,tau)
    c.clip()
  }
  const count = Math.round(335 + level*830)
  for (let j=0;j<2;j++) {
    c.beginPath()
    for (let i=j;i<count;i+=2) {
      const d = seeds[i]
      const x = (d.x*1760 + 1760 - (t*(55+level*70+d.f*22))%1760)%1760
      const y = (d.y*1000 + t*(357 + d.f*290 + level*162))%1000 - 32
      const length = 8 + d.r*16 + level*10
      c.moveTo(x,y)
      c.lineTo(x-length*(.105+level*.079),y+length)
    }
    c.strokeStyle = j ? '#c9dce433' : '#e2f0fd49'
    c.lineWidth = j ? 1.15 : .65
    c.stroke()
  }
  if (!inside) {
    c.lineWidth = 1.25
    for (let k=0;k<3;k++) {
      c.beginPath()
      for (let i=k;i<count*.22;i+=3) {
        const d=seeds[i]
        const f=(t*(.85+d.f)+d.r)%1
        if (f>.62) continue
        const x=d.x*1672, y=569+d.y*353
        if ((place==='dock' && x<340 && y<786) || (place==='market' && (x<285 || x>1419) && y>743)) continue
        const r=1+f*(8+12*d.f)
        c.moveTo(x+r,y)
        c.ellipse(x,y,r,r*.31,0,0,tau*.93)
      }
      c.strokeStyle = ['#e2ece336','#e1cc9d4b','#cae1ed4d'][k]
      c.stroke()
    }
  }
  c.restore()
}

export function atmosphere(c:Ink,state:StoryState,t:number,level:number) {
  const place=state.place
  if (place==='dock') river(c,level,t)
  const indoor=place==='tea'||place==='archive'
  if (indoor && !state.ending) rainfall(c,place,t,level)
  c.save()
  c.globalCompositeOperation='screen'
  windows[place].forEach(([x,y,w,h],i) => {
    const pulse=.95+.04*Math.sin(t*2.3+i)+.013*Math.sin(t*8+i)
    light(c,x,y,w*pulse,h*pulse,'#ff9b3849')
    light(c,x,y,w*.4*pulse,h*.5*pulse,'#ffcc8133')
  })
  for (const [x,y] of steam[place]) {
    for (let j=0;j<6;j++) {
      const u=(t*.34+j/6+x*.011)%1
      const a=x+Math.sin(u*6+t*.7)*16*u
      light(c,a,y-74*u,6+u*14,12+u*19,'rgba(244,225,198,'+.195*(1-u)+')')
    }
  }
  if (indoor) {
    c.fillStyle='#ffe5a961'
    for (let i=0; i<39; i++) {
      const d=seeds[i]
      c.beginPath()
      c.arc(90+d.x*1490+Math.sin(t*.4+i)*12,156+(d.y*496+t*(1+d.f*6))%496,.6+1.1*d.r,0,tau)
      c.fill()
    }
  }
  c.restore()
}

export function weather(c:Ink,state:StoryState,t:number,level:number,reduced:boolean) {
  if (!state.ending && (state.place==='dock'||state.place==='market')) {
    rainfall(c,state.place,t,level)
    if (!reduced && level>.56) {
      const u=t%17
      const flash=Math.max(0,1-Math.abs(u-12.2)*7)+.47*Math.max(0,1-Math.abs(u-12.57)*6)
      if (flash) light(c,1037,0,1523,900,'rgba(204,227,255,'+flash*.25+')')
    }
  }
  if (state.ending || state.phase==='dawn') {
    const sun = c.createLinearGradient(0,0,0,890)
    sun.addColorStop(0,'#ffad6285')
    sun.addColorStop(.72,'#ffce9020')
    sun.addColorStop(1,'#ffce9000')
    c.fillStyle=sun
    c.fillRect(0,0,1672,941)
  } else if (level>.55) {
    c.fillStyle='rgba(10,32,58,'+((level-.55)*.23)+')'
    c.fillRect(0,0,1672,941)
  }
}
