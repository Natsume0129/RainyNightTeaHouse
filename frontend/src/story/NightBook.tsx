import {useEffect, useRef, useState} from 'react'
import {Game} from './Game'
import type {StoryAPI, StoryResponse} from './types'
import './play.css'

const blank:StoryResponse = {
  state:null, slots:[], profile:{endings:[],endingCount:0,clues:0,clueCount:0,runs:0,achievements:[],provider:null,model:null},
}
const token = new URLSearchParams(location.search).get('token')
async function request<T>(body?:unknown, suffix=''):Promise<T> {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer '+token)
  if (body) headers.set('Content-Type','application/json')
  const res = await fetch('/admin/story'+suffix, {cache:'no-store', method:body?'POST':'GET', headers,
    body:body?JSON.stringify(body):undefined})
  if (!res.ok) {
    const problem = await res.json().catch(()=>null)
    throw Object.assign(new Error(typeof problem?.detail==='string'?problem.detail:'未能保存，请检查茶馆服务。'),{status:res.status})
  }
  return res.json()
}

export function NightBook() {
  const [book,install]=useState<StoryResponse>(blank)
  const [error,fail]=useState('')
  const [busy,setBusy]=useState(false)
  const [loading,loadingSet]=useState(true)
  const lock=useRef(false)
  useEffect(()=>{
    let active = true
    request<StoryResponse>().then(data=>{if(active)install(data)})
      .catch(e=>{if(active)fail(e.message)}).finally(()=>{if(active)loadingSet(false)})
    return ()=>{active=false}
  },[])
  const version=book.state?.version ?? null
  const act:StoryAPI['act']=async (type,payload={})=>{
    if(lock.current || loading) return false
    lock.current=true
    setBusy(true)
    fail('')
    try {
      const next=await request<StoryResponse>({type,payload,version})
      install(next)
      return true
    } catch(e) {
      if(e instanceof Error && 'status' in e && e.status===409) {
        await request<StoryResponse>().then(install).catch(()=>{})
      }
      fail(e instanceof TypeError?'与茶馆断开连接，恢复后请再试。':(e as Error).message)
      return false
    } finally {lock.current=false;setBusy(false)}
  }
  const ask:StoryAPI['ask']=(text,online=false)=>request({text,online,version},'/ask')
  return <Game api={{...book,busy,loading,error,act,ask,clearError:()=>fail(''),
    freePlay:()=>{location.hash='teahouse';location.reload()}}}/>
}
