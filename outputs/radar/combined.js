const combinedView=(()=>{
 const week=data.week,items=week.combined;
 let selected='',visible=[],onlySaved=false;
 const storeKey='reading-combined-stars';
 let stars=new Set();
 try{stars=new Set(JSON.parse(localStorage.getItem(storeKey)||'[]'))}catch{}
 function bookmark(r){
  return '<button class="bookmark '+(stars.has(r.id)?'saved':'')+'" aria-label="'+(stars.has(r.id)?'取消收藏':'收藏')+'" data-cstar="'+r.id+'">'+icon('save',17,stars.has(r.id))+'</button>'
 }
 const points=x=>String(Number(x.toFixed(2)));
 const count=rows=>rows.reduce((n,r)=>n+r.questions.length,0);
 const keyText=()=>$('#crossSearch').value.trim().toLowerCase();
 const matches=q=>keyText()&&[q.label,q.question,q.plan,q.book,q.angle].join(' ').toLowerCase().includes(keyText());
 const ordered=r=>[...r.questions].sort((a,b)=>Number(!!matches(b))-Number(!!matches(a)));
 const row=r=>{const qs=ordered(r);return '<article class="row '+(selected===r.id?'selected':'')+'"><span class="crRank">'+String(r.position).padStart(2,'0')+'</span><button class="choose" data-cross="'+r.id+'"><span class="crContext"><b>'+esc(r.name)+'</b><span>'+r.sources.length+' 个平台 · '+r.dates.length+' 天</span></span><h3>'+esc(qs[0].question)+'</h3><span class="crTopics">'+qs.length+' 问　'+qs.map(q=>esc(q.label)).join(' · ')+'</span></button><span class="crValue"><strong>'+points(r.score)+'</strong>热度分</span>'+bookmark(r)+'</article>'};
 const reading=q=>q.book?'《'+q.book+'》 '+q.angle:'';
 function card(q,i){
  return '<section class="crQuestion"><div class="line"><b>'+esc(q.label)+'</b><button class="basic" data-copyone="'+i+'">'+icon('copy',13)+'复制此问</button></div><h3>'+esc(q.question)+'</h3><p>'+esc(q.plan)+'</p>'+(q.book?'<div class="crRead">延伸阅读 '+esc(reading(q))+'</div>':'')+'</section>'
 }
 function measure(x){
  return x.unit==='榜位'?'最高第 '+x.rank+' 名':num(x.value)+' '+x.unit
 }
 const origin=x=>esc(x.platform)+' · 周内第 '+x.position+' / '+x.total;
 function source(x){
  return '<div class="crSource"><div class="line"><b>'+origin(x)+'</b><span>+'+points(x.score)+' 分</span></div><div class="crRaw">'+link(x.url,esc(x.title))+'</div><div class="crFacts"><span>'+x.dt.slice(5)+' · '+esc(x.kind)+' · '+measure(x)+'</span>'+(x.source!==x.url?link(x.source,'榜单'):'')+'</div></div>'
 }
 function detail(r){
  const d=$('#crossDetail');
  if(!r){d.innerHTML='<div class="empty">换个关键词或筛选条件试试</div>';return}
  const qs=ordered(r);
  d.scrollTop=0;
  d.innerHTML='<div class="line"><span class="label">综合榜 #'+r.position+'　'+qs.length+' 个问题</span><div class="flex">'+bookmark(r)+'<button id="crossClose" class="close" aria-label="关闭详情">'+icon('close',20)+'</button></div></div><h2>'+esc(r.name)+'</h2>'+qs.map(card).join('')+'<div class="foot"><button id="crossCopy" class="primary">'+icon('copy',15)+'复制全部问题与出处</button></div><div class="crEvidence"><div class="line"><strong>热度依据 · '+r.sources.length+' 个平台</strong><strong>'+points(r.score)+' 分</strong></div><div class="hint">平台贡献 '+points(r.score-r.dates.length)+' 分，出现 '+r.dates.length+' 天加 '+r.dates.length+' 分。各平台取周内样本排名最高的一条。</div>'+r.sources.map(source).join('')+'</div>';
  $('#crossClose').onclick=close;
  $('#crossCopy').onclick=()=>copy(qs,true);
  d.querySelectorAll('[data-copyone]').forEach(b=>b.onclick=()=>copy([qs[+b.dataset.copyone]],false));
  async function copy(list,all){
   const txt=[r.name,...list.map(q=>['【'+q.label+'】'+q.question,q.plan,reading(q)].filter(Boolean).join('\n')),...(all?r.sources.map(x=>x.platform+' · '+x.title+'\n'+x.url):[])].join('\n\n');
   try{await navigator.clipboard.writeText(txt);toast(all?'全部问题与出处已复制':'问题与思路已复制')}catch{
    const t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();toast(ok?'已复制':'请手动选择内容复制')
   }
  }
 }
 function close(){
  const d=$('#crossDetail');
  if(d.classList.contains('open'))document.body.style.overflow='';
  d.classList.remove('open');$('#crossShade').hidden=true
 }
 const crossArchiveMap={};
 for(const d of week.days){
  const n=items.filter(r=>r.dates.includes(d)).length;
  if(n>0)crossArchiveMap[d]={tip:n+' 个跨平台热点'};
 }
 const crossPicker=createArchiveDatePicker('#crossDate',{
  mode:'single',
  emptyLabel:'全部 7 天',
  ariaLabel:'按归档日期筛选综合榜',
  dates:crossArchiveMap,
  onChange:()=>{selected='';render()}
 });
 function render(){
  const key=$('#crossSearch').value.trim().toLowerCase(),min=+$('#crossMin').value,p=$('#crossPlatform').value,dt=crossPicker?crossPicker.get():'';
  visible=items.filter(r=>(!onlySaved||stars.has(r.id))&&r.sources.length>=min&&(!dt||r.dates.includes(dt))&&(!p||r.sources.some(x=>x.platform===p))&&(!key||[r.name,...r.questions.flatMap(q=>Object.values(q)),...r.sources.flatMap(x=>[x.title,x.platform])].join(' ').toLowerCase().includes(key)));
  if(!visible.some(r=>r.id===selected))selected=visible[0]?.id||'';
  $('#crossSaved').innerHTML=icon('save',15,onlySaved)+(onlySaved?'退出收藏':'收藏')+' '+items.filter(r=>stars.has(r.id)).length;
  $('#crossSaved').setAttribute('aria-pressed',String(onlySaved));
  $('#crossCount').textContent=(dt?dt+' · ':'')+visible.length+' 个话题 · '+count(visible)+' 问';
  $('#weekExport').disabled=!visible.length;
  $('#crossList').innerHTML=visible.map(row).join('')||'<div class="empty">'+(items.length?'没有匹配的选题 <button class="basic" id="crossReset">重置筛选</button>':'本期暂无经过核对的跨平台话题')+'</div>';
  detail(visible.find(r=>r.id===selected));
  if(!visible.length)close()
 }
 $('#crossPlatform').innerHTML='<option value="">全部平台</option>'+week.boards.filter(b=>items.some(r=>r.sources.some(x=>x.platform===b.name))).map(b=>'<option>'+esc(b.name)+'</option>').join('');
 $('#crossSearchLabel').insertAdjacentHTML('afterbegin',icon('find',16));
 $('#crossShade').onclick=close;
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 for(const el of document.querySelectorAll('#crossView input,#crossView select'))el.addEventListener('input',()=>{selected='';render()});
 $('#crossView').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {cross,cstar}=b.dataset;
  if(cstar){
   if(stars.has(cstar))stars.delete(cstar);else stars.add(cstar);
   try{localStorage.setItem(storeKey,JSON.stringify([...stars]))}catch{toast('收藏只在当前页面有效')}
   render()
  }else if(b.id==='crossReset'){
   $('#crossSearch').value='';crossPicker?.clear(true);$('#crossMin').value='2';$('#crossPlatform').value='';onlySaved=false;render()
  }else if(b.id==='crossSaved'){onlySaved=!onlySaved;render()}
  else if(cross){
   selected=cross;render();const d=$('#crossDetail');d.scrollTop=0;
   if(matchMedia('(max-width:900px)').matches){
    $('#crossShade').hidden=false;d.classList.add('open');document.body.style.overflow='hidden';$('#crossClose').focus()
   }
  }
 });
 function download(){
  if(!visible.length)return;
  const dt=crossPicker?crossPicker.get():'';
  const rows=[['周内排名','热度分','统计开始','统计结束','合并话题','角度','读者问题','延伸阅读','书中角度','回答思路','平台数','出现日期','来源与周内排名','链接'],...visible.flatMap(r=>r.questions.map(q=>[r.position,r.score,week.start,week.end,r.name,q.label,q.question,q.book||'',q.angle||'',q.plan,r.sources.length,r.dates.join(' '),r.sources.map(x=>x.platform+' '+x.position+'/'+x.total+' '+x.title).join('\n'),r.sources.map(x=>x.url).join('\n')]))];
  const csv=rows.map(a=>a.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='读书选题综合榜-'+(dt||week.end)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 function help(){modal('<p>综合榜从本周各平台的完整采集样本中寻找同一事件或同一个具体问题。至少两个平台有直接相关的出处才入选。不同议题即使含有相同关键词也应分开。</p><p>同一平台只计周内排名最高的一条。每个平台贡献 4 至 10 分，第一名 10 分，末位 4 分，按其在该平台周内样本中的位置等距递减。同一话题出现的不同日期各加 1 分，最多 7 分。总分越高越靠前。筛选不会改变原榜名次。</p><p>分数用于本期选题比较。样本日期与覆盖范围因平台而异，转载也可能让同一事件在多处出现。点各平台榜可以核对取样日期。榜单原题用于追溯来源，问题与书目是编辑建议。</p>')}
 function show(){
  $('h1').textContent='跨平台话题综合榜';
  $('#meta').textContent=week.start+' 至 '+week.end+'　·　'+items.length+' 个热点 · '+count(items)+' 个问题';
  render()
 }
 function focus(id){
  $('#crossSearch').value='';crossPicker?.clear(true);$('#crossMin').value='2';$('#crossPlatform').value='';onlySaved=false;
  selected=id;render();
  const rowEl=$('#crossList .row.selected');if(rowEl)rowEl.scrollIntoView({block:'center',behavior:'smooth'});
  if(matchMedia('(max-width:900px)').matches){
   const d=$('#crossDetail');$('#crossShade').hidden=false;d.classList.add('open');document.body.style.overflow='hidden';$('#crossClose')?.focus()
  }
 }
 function step(delta){
  if(!visible.length)return;
  const i=visible.findIndex(r=>r.id===selected);
  const next=visible[Math.max(0,Math.min(visible.length-1,(i<0?0:i)+delta))];
  if(!next||next.id===selected)return;
  selected=next.id;render();
  $('#crossList .row.selected')?.scrollIntoView({block:'nearest'})
 }
 return {show,help,download,close,focus,step}
})();
