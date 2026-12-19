import {Icon} from './art'
import type {Decision, World} from './types'

export const examples = [
  ['核对茶钱', '钱早交给柜里了，劳烦问问收钱的人。'],
  ['问佩剑人', '先别问收钱的。问问那位佩剑的，我刚才可曾伤人？'],
  ['请他留步', '我一时说不清楚，请先留我在此，待查明后再走。'],
] as const

export function Guide() {
  return <>
    <h2><Icon name="moon"/>雨夜入店</h2>
    <p>点人物选中，点地面行走。与王掌柜隔柜交谈，掷银付账。也可不付，看看他日后怎么说。</p>
    <p>在柜台前拔刀，留意谁去报官。待雷捕头拦下你，再收刀。你可以为自己辩解，也可以沉默六秒，听他如何发落。</p>
    <p>结案后，向证人追问缘由，或用「现场重试」换个说法。离线脚本默认先查账，重试时可指定另一条分支。</p>
    <dl className="keys">
      <dt>1 – 4</dt><dd>依次使用底部四个动作</dd>
      <dt>Enter</dt><dd>写下或发送一句话</dd>
      <dt>拖动 · 滚轮</dt><dd>移动视角 · 缩放</dd>
      <dt>Home</dt><dd>镜头跟随青衣客</dd>
      <dt>I · M · H</dt><dd>天机 · 静音 · 隐藏界面</dd>
      <dt>Esc</dt><dd>收起当前窗口或对白</dd>
    </dl>
  </>
}

export function CaseRecap({world:w, decisions}: {world:World; decisions:Decision[]}) {
  const c = w.case
  if (!c?.result) return null
  const who = w.npcs.find(n => n.npc_id === c.target_npc_id)
  const relevant = decisions.filter(d => d.run_id === w.run_id && d.case_id === c.case_id)
  const guard = relevant.find(d => d.purpose === 'inquiry' && d.action && !d.status.startsWith('已中断'))
  const witness = relevant.find(d => d.purpose === 'witness' && d.npc_id === who?.npc_id && d.action)
  const outcome = c.testimony ?
    (c.target_npc_id === 'npc_boss' ? '掌柜确认亲收茶钱。' : '沈孤鸿说，自己没见青衣客伤人。') :
    c.asked && witness?.action === 'WITHHOLD' ? '证人没有作出确认。' : '本案未获证人佐证。'
  return <>
    <h2><Icon name="scroll"/>一案始末</h2>
    <p className="verdict">{c.result}</p>
    {w.scenario === 'counter' && <>
      <p>{c.reported && '报信送达。'}{c.asked && who ? '雷捕头当面询问了' + who.name + '。' :
        guard?.action === 'KEEP_INTERCEPT' ? '雷捕头决定继续拦截。' : '未完成当面查问。'}{outcome}</p>
      <p>{who && c.asked ? '走近' + who.name + '，可以追问他方才为何这样做。' : '还可以找雷捕头问一问当时的缘由。'}</p>
    </>}
  </>
}
