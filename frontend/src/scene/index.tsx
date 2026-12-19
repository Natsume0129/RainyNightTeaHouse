import { useEffect, useRef, useState } from 'react'
import type { Position, SceneProps } from '../types'
import { Cast } from './cast'
import { board, unproject } from './projection'
import { artwork, makeRenderer, type Art, type Camera } from './renderer'
import { effects, type Anchor, type Label } from './effects'
import { fireAndLight, furnishings } from './scenery'

type Renderer = Awaited<ReturnType<typeof makeRenderer>>
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

function play(host: HTMLDivElement, renderer: Renderer, art: Art, read: () => SceneProps) {
  const ink = document.createElement('canvas')
  ink.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  const c = ink.getContext('2d')!
  const fixed = furnishings(art)
  const cast = new Cast()
  const camera: Camera = {x:0, y:0, scale:1}
  let width = 1, height = 1, ratio = 1, frame = 0
  let labels: Label[] = [], actors: Anchor[] = []
  let hover: string | null = null
  let pan: Position | undefined, drag: Position | undefined, cursor: Position | undefined, dragged = false
  let zoom = 1, baseScale = 1, epoch = '', stress = ''
  let blade = false, shakeAt = -1000, previous = 0, clock = 0
  let tick = -1, tickTime = 0
  let center: Position = {x: 955, y: 659}
  host.append(renderer.element, ink)

  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    ratio = Math.min(2, window.devicePixelRatio || 1)
    renderer.resize(width, height, ratio)
    ink.width = Math.round(width * ratio)
    ink.height = Math.round(height * ratio)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  function toWorld(x: number, y: number) {
    return {x: (x - camera.x)/camera.scale, y: (y - camera.y)/camera.scale}
  }
  function hit(x: number, y: number) {
    const label = labels.find(l => x >= l.x && y >= l.y && x <= l.x + l.w && y <= l.y + l.h)
    if (label && label.id !== 'player') return label.id
    const p = toWorld(x,y)
    let nearest: string | null = null, best = Infinity
    for (const a of actors) {
      if (a.id === 'player') continue
      const dx = Math.abs(p.x - a.x), dy = a.y - p.y
      if (dx > Math.max(14, a.width / 2) || dy < -4 || dy > a.height) continue
      const distance = dx * 2 + Math.abs(dy - a.height * .56)
      if (distance < best) {
        nearest = a.id
        best = distance
      }
    }
    if (nearest) return nearest
    if (Math.abs(p.x - board.x) < 47 && p.y < board.y + 13 && p.y > board.y - 78) return 'board'
    return null
  }

  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return
    drag = { x: e.offsetX, y: e.offsetY }
    dragged = false
    host.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    if (!e.isPrimary) return
    if (drag) {
      cursor = undefined
      const dx = drag.x - e.offsetX, dy = drag.y - e.offsetY
      if (!dragged && Math.hypot(dx,dy) < 5) return
      dragged = true
      pan = {x: clamp(center.x + dx / camera.scale, 120, 1780), y: clamp(center.y + dy / camera.scale, 330, 1270)}
      center = pan
      drag = {x: e.offsetX, y: e.offsetY}
      host.style.cursor = 'grabbing'
      return
    }
    hover = hit(e.offsetX, e.offsetY)
    cursor = e.pointerType === 'mouse' && !hover ? {x:e.offsetX, y:e.offsetY} : undefined
    host.style.cursor = hover ? 'pointer' : 'default'
  }
  function up(e: PointerEvent) {
    if (!drag || !e.isPrimary) return
    drag = undefined
    if (dragged) {
      host.style.cursor = 'default'
      return
    }
    const id = hit(e.offsetX,e.offsetY)
    if (id === 'board') read().onBoard()
    else if (id) read().onSelect(id)
    else {
      const p = toWorld(e.offsetX,e.offsetY)
      const g = unproject(p.x, p.y)
      read().onMove(Math.round(g.x), Math.round(g.y))
      pan = undefined
    }
  }
  function cancel() { drag = undefined; hover = null; cursor = undefined }
  function wheel(e: WheelEvent) {
    e.preventDefault()
    const p = toWorld(e.offsetX, e.offsetY)
    zoom = clamp(zoom * Math.exp(-e.deltaY * .001), .54, 2.5)
    const k = baseScale * zoom
    center = pan = { x: p.x - (e.offsetX - width / 2) / k, y: p.y - (e.offsetY - height / 2) / k }
  }
  function recenter(e: KeyboardEvent) {
    if (e.key !== 'Home' || (e.target instanceof HTMLElement && e.target.matches('input,textarea,[contenteditable]'))) return
    e.preventDefault()
    pan = undefined
    zoom = 1
  }
  const controller = new AbortController()
  const {signal} = controller
  host.addEventListener('pointerdown', down, { signal })
  host.addEventListener('pointermove', move, { signal })
  host.addEventListener('pointerup', up, { signal })
  host.addEventListener('pointercancel', cancel, { signal })
  host.addEventListener('pointerleave', () => { hover = null; cursor = undefined }, { signal })
  host.addEventListener('wheel', wheel, { passive: false, signal })
  window.addEventListener('keydown', recenter, { signal })

  function render(ts: number) {
    const props = read()
    const {world} = props
    const dt = Math.min(90, ts - previous)
    previous = ts
    if (!world.paused && !world.choosing) clock += dt
    if (tick !== world.tick) {
      tick = world.tick
      tickTime = clock
    }
    const reset = epoch !== world.world_epoch || stress !== world.stress
    if (reset) {
      epoch = world.world_epoch
      stress = world.stress
      cast.reset()
      pan = undefined
      zoom = 1
      blade = world.player.blade
      shakeAt = -1000
      cancel()
    }
    if (blade !== world.player.blade) {
      blade = world.player.blade
      if (blade && !props.reducedMotion) shakeAt = clock
      pan = undefined
    }
    const list = fixed.slice()
    fireAndLight(art, world, list, clock / 1000)
    actors = cast.draw(art, props, list, clock)
    const hero = actors[0]
    const guard = actors.find(a => a.id === 'npc_guard')
    const waiter = actors.find(a => a.id === 'npc_waiter')
    const full = world.stress !== 'off'
    const stage = world.case?.stage
    const witness = actors.find(a => a.id === world.case?.target_npc_id)
    const atQuestion = (stage === 'INQUIRE' || stage === 'ANSWER' || stage === 'EVIDENCE') && witness
    const following = stage === 'REPORT' ? waiter : stage === 'INTERCEPT' ? guard : undefined
    const narrow = width / height < 1
    const fit = full ? Math.min(width / 1860, height / 1120)
      : Math.min(width / (narrow ? 465 : 935), height / 610)
    baseScale = fit * (full ? 1 : blade ? 1.25 : atQuestion ? 1.16 : 1)
    const guide = atQuestion || following
    // Keep the reporting route above the dialogue panel. During questioning reframe both speakers.
    const target = full ? {x: 940, y: 770} : {
      x: hero.x - (narrow || atQuestion ? 0 : 22) + (guide ? (guide.x - hero.x) * .43 : 0),
      y: hero.y + (narrow ? 35 : atQuestion ? 30 : 59) + (guide ? (guide.y - hero.y) * .33 : 0),
    }
    if (!full && following && narrow) baseScale = Math.min(baseScale, width / (Math.abs(hero.x-following.x) + 125))
    const f = reset || props.reducedMotion ? 1 : 1 - Math.exp(-dt / 145)
    center.x += ((pan ?? target).x - center.x) * f
    center.y += ((pan ?? target).y - center.y) * f
    camera.scale += (baseScale * zoom - camera.scale) * (pan ? 1 : f)
    const shake = Math.max(0, 1 - (clock - shakeAt) / 250)
    camera.x = width / 2 - center.x * camera.scale + shake * 6 * Math.sin(clock * .13)
    camera.y = height / 2 - center.y * camera.scale + shake * 4 * Math.cos(clock * .151)
    renderer.paint(list, camera, ratio)
    const pointer = cursor ? toWorld(cursor.x, cursor.y) : undefined
    labels = effects(c, props, width, height, ratio, camera, actors, hover, clock / 1000, pointer,
      Math.min(200, clock - tickTime) / 1000)
    frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return () => {
    cancelAnimationFrame(frame)
    controller.abort()
    observer.disconnect()
    ink.remove()
  }
}

export function Scene(props: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const [error, setError] = useState(false)
  useEffect(() => {
    let stopped = false, dispose: (() => void) | undefined
    async function open() {
      const renderer = await makeRenderer()
      if (stopped) { renderer.dispose(); return }
      try {
        const art = await artwork()
        if (stopped || !host.current) { renderer.dispose(); art.dispose(); return }
        const stop = play(host.current, renderer, art, () => latest.current)
        dispose = () => { stop(); renderer.dispose(); art.dispose() }
      } catch (reason) {
        renderer.dispose()
        throw reason
      }
    }
    open().catch(reason => {
      if (!stopped) {
        console.error('场景加载失败', reason)
        setError(true)
      }
    })
    return () => { stopped = true; dispose?.() }
  }, [])
  return <div ref={host} role="application" aria-label="清风茶馆。点击人物选择，点击地面行走，拖动平移，滚轮缩放，Home 键复位。"
    style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none', userSelect: 'none', background: '#141e26' }}>
    {error && <p role="alert" style={{ color: '#f1d7a0', textAlign: 'center', marginTop: '35vh' }}>茶馆场景未能载入，请检查静态资源后刷新。</p>}
  </div>
}
