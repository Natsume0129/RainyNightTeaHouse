export type Place = 'tea' | 'market' | 'dock' | 'archive'
export type Phase = 'intro' | 'explore' | 'dialogue' | 'result' | 'deduce' | 'verdict' | 'dawn' | 'ending'
export type StoryNode = {id:string; name:string; who:string|null; place:Place; done:boolean; followup:boolean}
export type Clue = {id:string; name:string; text:string; night:number; place:Place; node:string}
export type Choice = {label:string; locked:string|null; cost:number}
export type HistoryEntry = {night:number; title:string; text:string; tag:string}
export type SaveSlot = {slot:number; title:string; night:number; place:Place; phase:Phase; updated:string; solved:number}
export type Profile = {
  endings:{id:string;title:string;lines:string[]}[]
  endingCount:number; clues:number; clueCount:number; runs:number
  achievements:{id:string;name:string;text:string;unlocked:boolean}[]
  provider:string|null; model:string|null
}
export interface StoryState {
  night:number; title:string; goal:string; phase:Phase; place:Place
  energy:number; coin:number; folk:number; danger:number; solved:number
  bonds:Record<string,number>; items:string[]; clues:Clue[]; nodes:StoryNode[]
  history:HistoryEntry[]; lines:string[]; choices:Choice[]; who:string|null
  heading:string; changes:string[]; active:string|null; teaUsed:boolean
  question:string; theories:string[]; correct:boolean|null; ending:string|null
  tea:{name:string;hint:string;target:number[];guest:string;start:number[];limit:number;moves:{name:string;delta:number[]}[]}
  ferryUsed:boolean; ferry:{rows:string[];budget:number}
  version:string; visited:string[]; canDeduce:boolean
  tested:boolean; testReport:string; tip:string; favors:string[]
  challenge:string|null
}
export interface StoryResponse {state:StoryState|null; slots:SaveSlot[]; profile:Profile}
export interface StoryAPI extends StoryResponse {
  loading:boolean; busy:boolean; error:string
  act:(type:string,payload?:Record<string,unknown>)=>Promise<boolean>
  ask:(text:string,online?:boolean)=>Promise<{reply:string;source:string}>
  freePlay:()=>void; clearError:()=>void
}
