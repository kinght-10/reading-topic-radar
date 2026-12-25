const analysisView=(()=>{
 const list=Array.isArray(data.analysis)?data.analysis:[];
 let idx=0,scope='all';
 const current=()=>list[idx]||null;
 const count=list.length?(list[0].cards?.length||list.length):0;
 $('#analysisHelp').innerHTML=icon('rule',16)+'方法说明';
 $('#analysisCopy').innerHTML=icon('copy',15)+'复制全文';
 $('#analysisExport').innerHTML=icon('down',16)+'导出';

 function toMarkdown(item){
  if(!item)return '';
  const lines=[
   '# '+item.title,
   '',
   '> 周期：'+item.window+' ｜ 更新：'+item.updated+' ｜ 方法：'+item.framework,
   '',
   '## 一句时代共鸣命题',
   '> '+item.proposition,
   '',
   '## 30 秒结论',
   item.summary30s,
   '',
   '## 一、时代情绪探测（一横）',
   '### 四大高热信号簇',
   ...item.clusters.map(c=>'- **'+c.name+'**（'+c.tag+'）：'+c.insight+'（依据：'+c.evidence+'）'),
   '',
   '### 集体情绪三层与旧叙事对照',
   '- **表层情绪**：'+item.emotions.surface,
   '- **深层矛盾**：'+item.emotions.contradiction,
   '- **未说出口的愿望**：'+item.emotions.wish,
   '- **'+item.narratives.failing+'**',
   '- **'+item.narratives.residual+'**',
   '',
   '### 归因与证据边界',
   '- '+item.causes.far,
   '- '+item.causes.mid,
   '- '+item.causes.near,
   '- '+item.causes.amplifier,
   '- '+item.causes.boundary,
   '',
   '### 理论透镜',
   ...item.theories.map(t=>'- **'+t.title+'**：'+t.plain+' ｜ '+t.theory+' ｜ '+t.boundary),
   '',
   '## 二、老树新芽选题方向（概念簇重铸）',
   '### 语义磨损禁区',
   ...item.wearWarnings.map(w=>'- **'+w.label+'**：'+w.why),
   '',
   '### 可命名现象与跨领域同构',
   ...item.phenomena.map(p=>'- **'+p.name+'**：'+p.def+' ｜ 同构：'+p.model+' ｜ 依据：'+p.evidence+' ｜ 命题：'+p.proposition),
   '',
   '### 本周推荐选题卡',
   ...item.cards.flatMap((c,i)=>[
    '#### '+(i+1)+'. 【'+c.badge+'】'+c.title,
    '- 概念嫁接：'+c.oldToNew,
    '- 核心命题：'+c.proposition,
    '- 共读书目：《'+c.book+'》',
    '- 热度依据：'+c.evidence,
    '- 口播开场：'+c.hook,
    '- 书中展开：'+c.angle,
    '- 写作风险：'+c.risk,
    ''
   ])
  ];
  return lines.join('\n');
 }

 async function copyText(txt,msg){
  try{await navigator.clipboard.writeText(txt);toast(msg)}catch{
   const t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();
   let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();
   toast(ok?msg:'复制受限，请手动选择复制')
  }
 }

 $('#analysisHelp').onclick=()=>modal('<p>「选题分析」融合 <b>laoming-write</b> 双核方法论生成：先用<b>时代情绪探测器（一横）</b>穿透本周 15 平台热榜与高播粉比样本背后的结构性矛盾、旧叙事失效与理论机制，再用<b>老明选题概念簇（老树新芽）</b>做语义磨损排雷、可命名现象提炼与高张力选题卡重铸。</p><p>所有热度、排名、播放与通报均来自本轮实测数据与公开来源；社会结构归因与理论透镜为编辑分析视角，并在每期报告中单列证据边界与竞争性解释。</p>');
 $('#analysisCopy').onclick=()=>{const it=current();if(it)copyText(toMarkdown(it),'已复制完整选题分析报告')};
 $('#analysisExport').onclick=()=>{
  const it=current();if(!it)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+toMarkdown(it)],{type:'text/markdown;charset=utf-8'}));
  a.download='选题分析-'+it.id+'.md';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 };

 function jumpTags(refs){
  if(!refs||!refs.length)return '';
  return '<div class="anJumpRow">'+refs.map(r=>'<button class="anJump" data-jumptype="'+esc(r.type)+'" data-jumpid="'+esc(r.id)+'">'+esc(r.label)+icon('arrow',12)+'</button>').join('')+'</div>';
 }

 function cardPrompt(it,c){
  return [
   '请基于以下「读书选题雷达 × 老明双核」已核实选题卡，进入下一步创作（可调用 /laoming-write 故事小锤子 + 维度升维，或 /book-koubo-script 生成可直接录制的口播逐字稿）：',
   '',
   '【选题方向】'+c.badge+' · '+c.title,
   '【老树 → 新芽】'+c.oldToNew,
   '【核心命题】'+c.proposition,
   '【时代情绪总背景】'+it.proposition,
   '【共读书目】《'+c.book+'》',
   '【建议开场】'+c.hook,
   '【书中展开机理】'+c.angle,
   '【实测热度依据】'+c.evidence,
   '【写作红线与语义磨损禁区】'+c.risk+'；严禁使用“告别内耗、学会爱自己、松弛感、三招搞定”等语义磨损套话，不虚构网友原话或数据。'
  ].join('\n');
 }

 function parseRange(win){
  const m=String(win||'').match(/(\d{4}-\d{2}-\d{2})\s*[至~到-]\s*(\d{4}-\d{2}-\d{2})/);
  return m?[m[1],m[2]]:null;
 }

 const anArchiveMap={};
 for(const x of list){
  const r=parseRange(x.window);
  if(r){
   let cur=new Date(r[0]+'T00:00:00Z'),end=new Date(r[1]+'T00:00:00Z'),guard=0;
   while(cur<=end&&guard++<60){
    const dt=cur.toISOString().slice(0,10);
    if(!anArchiveMap[dt]||dt===x.id)anArchiveMap[dt]={tip:x.window+' · '+x.title,mark:dt===x.id};
    cur.setUTCDate(cur.getUTCDate()+1);
   }
  }
  if(x.id)anArchiveMap[x.id]={tip:'发布日 · '+x.window+' · '+x.title,mark:true};
 }

 function findPeriodByDate(dt){
  if(!dt)return -1;
  return list.findIndex(x=>{
   if(x.id===dt)return true;
   const r=parseRange(x.window);
   return r?dt>=r[0]&&dt<=r[1]:false;
  });
 }

 function render(){
  const root=$('#analysisBody'),it=current();
  if(!it){root.innerHTML='<div class="empty">暂无选题分析报告</div>';return}
  const periodSelect='<select id="anPeriod" aria-label="按期次筛选选题分析">'+list.map((x,i)=>'<option value="'+i+'"'+(i===idx?' selected':'')+'>'+esc(x.id)+' · '+esc(x.window)+'</option>').join('')+'</select>';
  const bar='<div class="anBar"><div class="anModes" role="group" aria-label="分析视图">'
   +'<button data-anscope="all" aria-pressed="'+(scope==='all')+'">完整研报</button>'
   +'<button data-anscope="era" aria-pressed="'+(scope==='era')+'">时代情绪 · 一横</button>'
   +'<button data-anscope="cluster" aria-pressed="'+(scope==='cluster')+'">老树新芽 · 选题卡</button>'
   +'</div><div class="flex" style="flex-wrap:wrap">'+periodSelect+'<span id="anDateJump"></span><span class="mini">共 '+list.length+' 期 · 更新于 '+esc(it.updated)+'</span></div></div>';

  const hero='<section class="anHero"><span class="anRoute">'+esc(it.framework)+'</span><h2>'+esc(it.title)+'</h2><div class="anProp">'+esc(it.proposition)+'</div><p class="anSum">'+esc(it.summary30s)+'</p></section>';

  const eraSection=(scope==='all'||scope==='era')?(
   '<section class="anBlock"><div class="anBlockHead"><h3>一、时代情绪探测（一横）</h3><span>从实测热榜穿透到结构矛盾与理论边界</span></div>'
   +'<div class="anGrid2">'+it.clusters.map(c=>'<article class="anCard"><h4>'+esc(c.name)+'<span class="anTag">'+esc(c.tag)+'</span></h4><p>'+esc(c.insight)+'</p><div class="anSub"><b>实测依据：</b>'+esc(c.evidence)+'</div>'+jumpTags(c.refs)+'</article>').join('')+'</div>'
   +'<div class="anGrid3" style="margin-top:14px">'
   +'<div class="anEmo"><b>表层情绪</b><p>'+esc(it.emotions.surface)+'</p></div>'
   +'<div class="anEmo core"><b>深层矛盾（核心撕裂）</b><p>'+esc(it.emotions.contradiction)+'</p></div>'
   +'<div class="anEmo"><b>未说出口的愿望</b><p>'+esc(it.emotions.wish)+'</p></div>'
   +'</div>'
   +'<div class="anNar"><div class="fail">'+esc(it.narratives.failing)+'</div><div>'+esc(it.narratives.residual)+'</div></div>'
   +'<div class="anCauseList">'
   +'<div class="anCause">'+esc(it.causes.far)+'</div>'
   +'<div class="anCause">'+esc(it.causes.mid)+'</div>'
   +'<div class="anCause">'+esc(it.causes.near)+'</div>'
   +'<div class="anCause">'+esc(it.causes.amplifier)+'</div>'
   +'<div class="anCause full">'+esc(it.causes.boundary)+'</div>'
   +'</div>'
   +'<div class="anGrid3" style="margin-top:14px">'+it.theories.map(t=>'<article class="anCard"><h4>'+esc(t.title)+'</h4><p>'+esc(t.plain)+'</p><div class="anSub"><b>理论锚点：</b>'+esc(t.theory)+'<br>'+esc(t.boundary)+'</div></article>').join('')+'</div>'
   +'</section>'
  ):'';

  const clusterSection=(scope==='all'||scope==='cluster')?(
   '<section class="anBlock"><div class="anBlockHead"><h3>二、老树新芽选题方向（概念簇重铸）</h3><span>反语义磨损 · 可命名现象 · '+it.cards.length+' 张推荐选题卡</span></div>'
   +'<div class="anWearGrid">'+it.wearWarnings.map(w=>'<div class="anWear"><b>禁区 · '+esc(w.label)+'</b>'+esc(w.why)+'</div>').join('')+'</div>'
   +'<div class="anTableWrap"><table class="anTable"><thead><tr><th>可命名现象</th><th>定义</th><th>跨领域同构</th><th>实测依据</th><th>重铸命题</th></tr></thead><tbody>'
   +it.phenomena.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.def)+'</td><td>'+esc(p.model)+'</td><td>'+esc(p.evidence)+'</td><td><b>'+esc(p.proposition)+'</b></td></tr>').join('')
   +'</tbody></table></div>'
   +'<div class="anTopicCards" style="margin-top:18px">'+it.cards.map((c,i)=>'<article class="anTopicCard'+(i===0&&it.cards.length%3===1&&it.cards.length>3?' lead':'')+'"><div class="anTopicTop"><span class="anBadge">'+String(i+1).padStart(2,'0')+' · '+esc(c.badge)+'</span><div class="anCardBtns"><button class="anCopyOne" data-ancopy="'+i+'">'+icon('copy',13)+'复制</button><button class="anPromptBtn" data-anprompt="'+i+'">'+icon('star',12,true)+'创作 Prompt</button></div></div><h4>'+esc(c.title)+'</h4><div class="anMetaLine"><b>老树 → 新芽：</b>'+esc(c.oldToNew)+'<br><b>共读书目：</b>《'+esc(c.book)+'》</div><div class="anHook">“'+esc(c.hook)+'”</div><div class="anField"><b>核心命题</b>'+esc(c.proposition)+'</div><div class="anField"><b>从书里怎么展开</b>'+esc(c.angle)+'</div><div class="anField"><b>实测依据</b>'+esc(c.evidence)+'</div>'+jumpTags(c.refs)+'<div class="anRisk"><b>写作风险提示：</b>'+esc(c.risk)+'</div></article>').join('')+'</div>'
   +'</section>'
  ):'';

  root.innerHTML=bar+hero+eraSection+clusterSection;
  const sel=$('#anPeriod');
  if(sel)sel.onchange=()=>{idx=+sel.value;show()};
  createArchiveDatePicker('#anDateJump',{
   mode:'single',
   allowClear:false,
   value:it.id,
   ariaLabel:'按归档日期定位周度选题分析',
   dates:anArchiveMap,
   formatLabel:v=>(v||it.id)+' 归档日历',
   onChange:picked=>{
    const found=findPeriodByDate(picked);
    if(found>=0&&found!==idx){idx=found;show();toast('已定位到 '+list[found].window+' 期选题分析')}
   }
  });
 }

 $('#analysisBody').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.anscope){scope=b.dataset.anscope;render();return}
  if(b.dataset.jumptype&&b.dataset.jumpid){window.radarJump?.(b.dataset.jumptype,b.dataset.jumpid);return}
  if(b.dataset.anprompt!==undefined){
   const it=current(),c=it?.cards?.[+b.dataset.anprompt];
   if(c)copyText(cardPrompt(it,c),'已复制创作启动 Prompt，可直接粘贴给 AI 写稿');
   return
  }
  if(b.dataset.ancopy!==undefined){
   const it=current(),c=it?.cards?.[+b.dataset.ancopy];
   if(!c)return;
   const txt=['【'+c.badge+'】'+c.title,'老树→新芽：'+c.oldToNew,'核心命题：'+c.proposition,'共读书目：《'+c.book+'》','口播第一句：'+c.hook,'从书里展开：'+c.angle,'实测依据：'+c.evidence,'写作风险：'+c.risk].join('\n\n');
   copyText(txt,'已复制该选题卡')
  }
 });

 function show(){
  const it=current();
  $('h1').textContent='选题深度分析';
  $('#meta').innerHTML=it?(esc(it.window)+'　·　<b>'+it.clusters.length+'</b> 个时代信号簇　·　<b>'+it.phenomena.length+'</b> 个可命名现象　·　<b>'+it.cards.length+'</b> 张推荐选题卡'):'暂无分析内容';
  render()
 }

 return {count,show}
})();
