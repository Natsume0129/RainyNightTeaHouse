const sprites: [RegExp, number][] = [
  [/船|舟|白荻|艘|帆/, 11], [/水尺|涨|水位|刻度|潮/, 10], [/茶|盏|碗/, 13],
  [/粮|米|稻|袋|麦|谷|粥/, 5], [/绳|索|缆|结|麻/, 8], [/印|玺|钤|章/, 4],
  [/帛|绸|布|衣|帕|巾/, 14], [/桥|桩|木|板|闸|钉/, 9], [/灯|烛|夜|更/, 12],
  [/牌|铜|铁|锁|符|钥/, 6], [/单|文|诏|榜|令|票|据|契/, 2], [/钱|银|金|债|欠|价/, 7],
  [/图|岸|堤|河|巷|街|埠|舆/, 3], [/账|名|册|簿|卷|录|本|抄/, 1], [/花|芦|苇|羽|叶/, 15],
]

export function Relic({name,size=56}:{name:string;size?:number}) {
  const tile = sprites.find(([pattern])=>pattern.test(name))?.[1] ?? 0
  return <span aria-hidden="true" style={{
    display:'inline-block',width:size,height:size,flexShrink:0,verticalAlign:'middle',
    backgroundImage:'url(/assets/story/play/clues.png)',backgroundSize:'400% 400%',
    backgroundPosition:(tile%4)*100/3+'% '+Math.floor(tile/4)*100/3+'%',
    filter:'drop-shadow(0 3px 3px #140c0755)',
  }}/>
}
