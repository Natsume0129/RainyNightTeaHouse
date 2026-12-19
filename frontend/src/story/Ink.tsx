import {useEffect, useRef} from 'react'

const marks = {
  close: 'M9 9l22 22M31 9 9 31',
  sound: 'M5 15h6l9-8v26l-9-8H5ZM26 13q6 7 0 14M31 8q11 12 0 24',
  mute: 'M5 15h6l9-8v26l-9-8H5ZM26 15l10 10m0-10L26 25',
  next: 'M3 20h32m-10-8 10 8-10 8M9 17l4 3-4 3',
  check: 'M6 22l9 9L34 8',
  ink: 'M6 32q2-7 7-6l18-20q4-4 5-1L17 30q-3 6-13 5l2-3Zm7-6 4 4M6 16q2-9 10-10M5 21q4-6 9-7',
  book: 'M5 7q7-4 15 1 8-5 15-1v26q-7-4-15 1-8-5-15-1zM20 8v26M9 13q4-1 7 0m-7 5q4-1 7 0m8-5q3-1 7 0m-7 5q3-1 7 0m-7 5q3-1 5 0',
  scroll: 'M6 8a3 3 0 0 1 3-3h23q6 0 4 7h-6m-20-1H6V8m4 0v22q1 5-4 5h20q5 0 4-5V9q0-3 2-4M6 35q-4 0-3-6h21q-1 5 3 6M15 13h10M15 18h8m-8 5h9',
  menu: 'M5 10h11m6 0h13M5 20h19m6 0h5M5 30h5m6 0h19M19 7l3 3-3 3-3-3ZM27 17l3 3-3 3-3-3ZM13 27l3 3-3 3-3-3Z',
  tea: 'M6 18h26q-1 11-10 13H15Q6 28 6 18ZM31 20q8-3 5 3-2 4-7 3M7 34h23M13 14q4-3 1-6-2-2 2-5M21 14q4-3 1-6-2-2 2-5M3 18h31',
  market: 'M4 19 8 8h24l4 11M7 19v14h26V19M15 33V23h10v10M3 18q2 6 8 0 5 5 9 0 4 5 9 0 6 6 8 0M11 18l2-10m7 10V8m9 10L27 8M4 34h32',
  dock: 'M3 24q15 5 34-2l-6 8H10zM19 25V4l13 16H19M17 8 7 20h10M3 34q5-3 9 0t8 0 8 0 9 0',
  archive: 'M4 14q10-3 16-10 6 7 16 10h-32Zm5 4h22M9 32h22M4 35h32M11 18v14m6-14v14m6-14v14m6-14v14M17 11h6',
  coin: 'M34 20a14 14 0 1 1-28 0 14 14 0 0 1 28 0Zm-3 0a11 11 0 1 1-22 0 11 11 0 0 1 22 0ZM16 16h8v8h-8Z',
  folk: 'M7 28q-3-7 2-10 5-3 8 2m16 8q3-7-2-10-5-3-8 2M15 13a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM11 32q0-10 9-10t9 10ZM7 14a3 3 0 1 1 6 0m14 0a3 3 0 1 1 6 0',
  danger: 'M18 3q0 9-6 14 0-5-4-7 1 5-2 12-2 14 14 14t14-14q-1-7-8-11 3 9-3 11 4-12-5-19ZM19 24q-4 5-4 7t5 5q8-2 2-8',
  moon: 'M26 5A16 16 0 1 0 35 27 15 15 0 0 1 26 5ZM31 8v9m-4-5h8M8 7h5m-2-3v6',
  lamp: 'M13 7h14v4H13zM15 11q-18 7 0 17h10q18-10 0-17M17 11q-6 8 0 17m6-17q6 8 0 17m-10 3h14M20 3v4m0 25v5M6 20h28',
  bag: 'M16 14q-6-5-5-9l9 3 9-3q1 4-5 9m-8 1q-13 6-9 15 3 6 13 5t13-5q4-9-9-15m-12-1h16m-5 2 7 6M14 26h12m-6-5v10',
  compass: 'M35 20a15 15 0 1 1-30 0 15 15 0 0 1 30 0ZM13 27l4-10 10-4-4 10ZM17 17l6 6M20 5v4m15 11h-4M20 35v-4M5 20h4',
}

export type Mark = keyof typeof marks
export function Ink({name}: {name: Mark}) {
  return <svg aria-hidden="true" className="ch-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65"><path d={marks[name]}/></svg>
}

export function Branch() {
  return <svg className="ch-branch" aria-hidden="true" viewBox="0 0 310 20" fill="currentColor">
    <path d="M0 10 126 9l9-3 6 4-6 4-9-3Zm310 0L184 9l-9-3-6 4 6 4 9-3Z"/>
    <path d="M140 10q10-2 15-9 5 7 15 9-10 2-15 9-5-7-15-9Z" fill="none" stroke="currentColor"/>
    <path d="m151 10 4-4 4 4-4 4Z"/>
  </svg>
}

export const number = (n:number) => ['零','一','二','三','四','五','六','七','八','九','十'][n] ?? String(n)

/** Two depths of windblown rain and individually timed impacts on the river. */
export function Rain({still}: {still:boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    if (!el || still) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    let width=0, height=0, raf=0, last=0
    const observer = new ResizeObserver(() => {
      width = el.width = el.clientWidth
      height = el.height = el.clientHeight
    })
    observer.observe(el)
    const trails = Array.from({length:285},()=>({
      u:Math.random(),v:Math.random(), fall: .42+Math.random()*.53, length:7+Math.random()*14,
    }))
    const ripples = Array.from({length:21},()=>({
      x:.27+Math.random()*.32,y:.7+Math.random()*.27, offset:Math.random(),speed:.6+Math.random()*.8,
    }))
    const paint = (ts:number) => {
      raf=requestAnimationFrame(paint)
      if (ts-last < 32 || width===0 || height===0) return
      last=ts
      ctx.clearRect(0,0,width,height)
      for (const far of [true,false]) {
        ctx.beginPath()
        for (const drop of trails) {
          if (far !== (drop.length < 17)) continue
          const y=(drop.v+ts*.001*drop.fall)%1 * (height+40)-20
          const x=(drop.u*(width+height*.27) - y*.27)
          ctx.moveTo(x,y)
          ctx.lineTo(x-drop.length*.27,y+drop.length)
        }
        ctx.lineWidth=far ? .6 : .92
        ctx.strokeStyle=far?'#d8e9ec22':'#e4f5fa3f'
        ctx.stroke()
      }
      for (const ripple of ripples) {
        const t=(ripple.offset+ts*.001*ripple.speed)%1
        ctx.strokeStyle='rgba(212,224,215,' + (1-t)*.25 + ')'
        ctx.beginPath()
        ctx.ellipse(width*ripple.x,height*ripple.y,t*15,t*3,0,0,Math.PI*2)
        ctx.stroke()
      }
    }
    raf=requestAnimationFrame(paint)
    return ()=>{cancelAnimationFrame(raf);observer.disconnect()}
  },[still])
  return <canvas className="ch-rain" aria-hidden="true" ref={canvas}/>
}
