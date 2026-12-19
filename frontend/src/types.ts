export type Position = { x: number; y: number }
export type Source = 'RULE' | 'MOCK_LLM' | 'LLM' | 'FALLBACK_LOCAL'
export type Branch = 'auto' | 'offline' | 'boss' | 'swordsman' | 'hold' | 'withhold'
export type Emotions = {fear:number; anger:number; favor:number; alert:number}
export interface NPC {
  npc_id: string; name: string; tier: 'core'|'crowd'; position: Position; fsm_state: string
  emotions: Emotions; facing: Position; pose: string; moving: boolean
}
export interface Player {
  position: Position; blade: boolean; hidden: boolean; facing: Position; moving: boolean; destination: Position|null
}
export interface Case {
  case_id:string; case_revision:number; round:number; stage:'REPORT'|'INTERCEPT'|'CONTROL'|'WAIT'|'DECIDING'|'INQUIRE'|'ANSWER'|'EVIDENCE'|'HOLD'|'RELEASED'|'DISMISSED'|'SEARCH'|'BRIBE'
  label:string; target_npc_id:string|null; topic:string|null; remaining:number|null
  reported:boolean; asked:boolean; testimony:boolean; result:string|null; extended:boolean
}
export interface GameEvent {
  event_id:string; tick:number; kind:string; text:string; npc_id:string|null; target_npc_id:string|null
  position:Position; source:Source; decision_id?:string; from_position?:Position; to_position?:Position
}
export interface Memory {
  memory_id:string; event_id:string; text:string; source:string; provider:string|null; kind:string; tick:number; confidence:number; hops:number
}
export interface Decision {
  decision_id:string; npc_id:string; case_id:string|null; run_id:string; tick:number; purpose:string; source:Source
  action:string; target_npc_id:string|null; reason:string; elapsed_ms:number; status:string
  memory_ids:string[]; visible_ids:string[]; summary:string; finished_tick?: number
}
export interface Inspector { npc:NPC; goal:string; trust:Record<string,number>; memories:Memory[]; decisions:Decision[] }
export interface Metrics {
  tick_ms:number; interval_ms:number; calls:number; tokens:number|null; fallbacks:number; cancelled:number; pending:number; queue:number; rate_limited:number
}
export interface World {
  provider:string|null; model:string|null
  tick:number; run_id:string; world_epoch:string; player:Player; npcs:NPC[]; case:Case|null
  objects:{brazier:'LIT'|'OVERTURNED_FIRE'|'EXTINGUISHED'}; rumors:string[]; music:'calm'|'tense'
  mode:Source; branch:Branch; scenario:'counter'|'intercept'; paused:boolean; choosing:boolean; can_retry:boolean
  stress:'off'|'spread'|'hotspot'; policy_version:number; threshold:number; metrics:Metrics
  control:boolean; admin:boolean; replays:{run_id:string;case_id:string;label:string}[]
}
export interface SceneProps {
  world:World; selected:string|null; events:GameEvent[]; reducedMotion:boolean; hideHud:boolean
  onSelect:(id:string)=>void; onMove:(x:number,y:number)=>void; onBoard:()=>void
}
