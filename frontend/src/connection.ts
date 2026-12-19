import {useCallback, useEffect, useRef, useState} from 'react'
import type {Decision, GameEvent, NPC, World} from './types'

type Payload = Record<string, unknown>
type Send = (type: string, payload: Payload, accepted?: () => void) => void
export type Replay = {frames: {world: World; events: GameEvent[]}[]; decisions: Decision[]}
const token = new URLSearchParams(location.search).get('token')

export async function admin<T>(path: string, body?: Payload, signal?: AbortSignal): Promise<T> {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body) headers.set('Content-Type', 'application/json')
  const response = await fetch('/admin/' + path, {
    method: body ? 'POST' : 'GET', body: JSON.stringify(body), headers, signal,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : data.error || '操作未受理')
  return data
}

const interrupt = new Set(['FIRE', 'DRAW', 'BEAM_UP', 'BEAM_DOWN', 'EXTINGUISHED'])
export function pushEvent(events: GameEvent[], event: GameEvent) {
  const previous = interrupt.has(event.kind) ? [] : events
  return [...previous.filter(e => event.tick - e.tick <= 32), event].slice(-100)
}

export function useConnection(notify: (message: string) => void) {
  const [world, setWorld] = useState<World>()
  const [online, setOnline] = useState(false)
  const [events, setEvents] = useState<GameEvent[]>([])
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [attempts, setAttempts] = useState(0)
  const sender = useRef<Send>()
  const send: Send = useCallback((type, payload, accepted) => {
    sender.current?.(type, payload, accepted)
  }, [])

  useEffect(() => {
    let socket: WebSocket, timer: number, tries = 0, stopped = false
    let current: World | undefined
    const seen = new Set<string>()
    function connect() {
      const url = new URL('/ws/world', location.href)
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      if (token) url.searchParams.set('token', token)
      const ws = socket = new WebSocket(url)
      let outgoing = 0, incoming = -1, syncing = true
      const pending = new Map<number, () => void>()
      function transmit(type: string, payload: Payload, done?: () => void) {
        if (!current || ws.readyState !== WebSocket.OPEN || ws !== socket) return
        const seq = ++outgoing
        if (done) pending.set(seq, done)
        ws.send(JSON.stringify({type, seq, ts: Date.now(), world_epoch: current.world_epoch, payload}))
      }
      ws.onmessage = message => {
        if (stopped || ws !== socket) return
        const {type, seq, world_epoch, payload} = JSON.parse(message.data)
        if (seq <= incoming) return
        incoming = seq
        if (type === 'SNAPSHOT') {
          if (current?.world_epoch !== world_epoch) {
            if (current && tries) notify('茶馆已重新开局，旧操作已清除')
            setDecisions([])
            seen.clear()
          }
          setEvents([])
          pending.clear()
          syncing = false
          current = {...payload, world_epoch} as World
          sender.current = transmit
          setWorld(current)
          setOnline(true)
          setAttempts(tries = 0)
          return
        }
        if (!current || current.world_epoch !== world_epoch || syncing) return
        if (type === 'DELTA_TICK') {
          if (payload.base_tick !== current.tick) {
            syncing = true
            sender.current = undefined
            setOnline(false)
            transmit('REQUEST_SNAPSHOT', {tick: current.tick})
            return
          }
          const {npc_changes, base_tick, ...patch} = payload as Partial<World> & {
            npc_changes?: Record<string, Partial<NPC>>; base_tick:number
          }
          if (npc_changes) {
            patch.npcs = current.npcs.map(n => {
              const changed = npc_changes[n.npc_id]
              return changed ? {...n, ...changed} : n
            })
          }
          current = {...current, ...patch}
          setWorld(current)
        } else if (type === 'INPUT_RESULT') {
          if (payload.accepted) pending.get(payload.seq)?.()
          else notify(payload.reason || '此刻无法行动')
          pending.delete(payload.seq)
        } else if (type === 'WORLD_EVENT' || type === 'DIALOGUE_EVENT') {
          if (seen.has(payload.event_id)) return
          seen.add(payload.event_id)
          if (seen.size > 1024) seen.delete(seen.values().next().value!)
          setEvents(old => pushEvent(old, payload))
        } else if (type === 'DECISION_LOG') {
          setDecisions(old => [payload, ...old.filter(d => d.decision_id !== payload.decision_id)].slice(0, 50))
        } else if (type === 'RUMOR_BOARD_UPDATE' && Array.isArray(payload.rumors)) {
          current = {...current, rumors: payload.rumors}
          setWorld(current)
        }
      }
      ws.onclose = () => {
        if (stopped || ws !== socket) return
        sender.current = undefined
        pending.clear()
        setOnline(false)
        setAttempts(++tries)
        timer = window.setTimeout(connect, Math.min(3, tries) * 1000)
      }
    }
    connect()
    return () => {stopped = true; clearTimeout(timer); socket.close(); sender.current = undefined}
  }, [notify])
  return {world, online, events, decisions, attempts, send}
}
