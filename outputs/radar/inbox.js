;(()=>{
const box=data.inbox, qs=box.questions, today=box.asof.slice(0,10);
for(const q of qs)q.hot=heatFor(q);
const refs=r=>r.refs.map(k=>box.sources[k]),unique=a=>[...new Set(a)],platformsOf=r=>unique(refs(r).map(x=>x.p)),pd=r=>r.added;
const getset=key=>{try{return new Set(JSON.parse(localStorage.getItem('reading-'+key)||'[]'))}catch{return new Set()}};
const stars=getset('stars'),done=getset('answered');
let group='全部',tab='全部',fav=false,selected='',shown=[],size=35;
function toggle(key,set,id){
 if(set.has(id))set.delete(id);else set.add(id);
 try{localStorage.setItem('reading-'+key,JSON.stringify([...set]))}catch{toast('当前浏览器只支持临时保存')}
 draw();if(!shown.length)close()
}
const tag=r=>'<span class="qtype '+(r.type==='热点延伸'?'c':r.type==='困境提炼'?'b':'')+'">'+esc(r.type)+'</span>';
const mark=r=>'<button class="bookmark '+(stars.has(r.id)?'saved':'')+'" aria-label="'+(stars.has(r.id)?'移出收藏':'收藏')+'" data-qstar="'+esc(r.id)+'">'+icon('save',18,stars.has(r.id))+'</button>';
function card(r){
 const sources=platformsOf(r);
 return '<article class="row '+(selected===r.id?'selected':'')+'"><button class="choose" data-openq="'+esc(r.id)+'"><span class="src">'+tag(r)+'<span class="chip">'+esc(r.cat)+'</span>'+(done.has(r.id)?'<span class="qstat">已回答</span>':'')+'<span>'+pd(r).slice(5)+' 收录</span></span><h3>'+esc(r.q)+'</h3>'+heatLine(r.hot)+'<span class="qneed">'+esc(r.need)+'</span>'+'<span class="qinfo">'+esc(sources.join(' · '))+(sources.length>1?'　'+sources.length+' 个平台':'')+'　'+r.refs.length+' 条参考</span></button>'+mark(r)+'</article>'
}
function cite(s,i){
 const name=s.label==='搜索快照'?'搜索快照':s.kind;
 return link(s.url,esc((i+1)+' · '+s.p+' '+name))+(s.source?link(s.source,'榜单快照'):'')
}
function detail(r){
 const d=$('#qdetail');
 if(!r){d.innerHTML='<div class="empty">换一个筛选条件，继续找问题</div>';return}
 let items=refs(r),head='<div class="line">'+tag(r)+'<div class="flex"><span class="mini">'+esc(r.cat)+'</span>'+mark(r)+'<button class="close" id="qclose" aria-label="关闭详情">'+icon('close',20)+'</button></div></div>';
 const body='<h2>'+esc(r.q)+'</h2>'+heatPanel(r.hot)+'<div class="quote"><div class="label">最需要讲清楚的事</div><p>'+esc(r.need)+'</p></div><div class="section"><div class="label">卡在哪里</div><p>'+esc(r.scene)+'</p></div><div class="section"><div class="label">回答可以从这里开始</div><p>'+esc(r.plan)+'</p></div>'+(r.book?'<div class="tag">'+icon('book')+' 可参考《'+esc(r.book)+'》</div>':''); 
 const reason=({'原帖提问':'首条出处有明确提问，标题和情境经过改写。','困境提炼':'从当事人遇到的困难中提炼问题。','热点延伸':'从公开话题延伸的创作问题。'})[r.type];
 d.innerHTML=head+body+'<div class="foot"><button class="primary" id="qcopy">'+icon('copy',15)+'复制问题与思路</button><button class="basic" id="qprompt">'+icon('star',14,true)+'复制创作 Prompt</button><button class="basic" id="qdone">'+(done.has(r.id)?'标为待回答':'标为已回答')+'</button></div><div class="original"><div class="label">参考出处</div><p class="hint">'+reason+'</p><div class="qcite">'+items.map(cite).join('')+'</div></div>';
 $('#qclose').onclick=close;
 $('#qdone').onclick=()=>{toggle('answered',done,r.id);toast(done.has(r.id)?'已标为回答过':'已移回待回答');if(!shown.some(x=>x.id===r.id))close()};
 $('#qprompt').onclick=async()=>{
  const txt=[
   '请基于以下「读书选题雷达」读者真问题，调用 /laoming-write（故事小锤子 + 维度升维）或 /book-koubo-script 展开深度回应稿：',
   '',
   '【读者问题】'+r.q,
   '【分类与类型】'+r.cat+' · '+r.type,
   '【卡在哪里】'+r.scene,
   '【最需要讲清楚的事】'+r.need,
   '【回答切入思路】'+r.plan,
   r.book?'【可参考书目】《'+r.book+'》':'【书目原则】本题无需强行配书，以现实机制与可落地视角拆解。',
   heatSummary(r.hot)?'【热度依据】'+heatSummary(r.hot):'',
   '【写作红线】严禁套用“告别内耗/松弛感/三招搞定”等语义磨损表达，先接住真实处境，再拆机制。'
  ].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(txt);toast('已复制创作启动 Prompt')}catch{let t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();toast(ok?'已复制创作启动 Prompt':'复制受限，请手动复制')}
 };
 $('#qcopy').onclick=async()=>{
  const txt=[r.q,heatSummary(r.hot),r.scene,r.need,r.plan,r.book?'可参考《'+r.book+'》':'',...items.map(x=>x.p+' · '+x.kind+'\n'+x.url)].filter(Boolean).join('\n\n');
  try{await navigator.clipboard.writeText(txt);toast('已复制')}catch{let t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();let success=false;try{success=document.execCommand('copy')}catch{}t.remove();toast(success?'已复制':'复制受限，可直接选中文字复制')}
 }
}
function close(){$('#qshade').hidden=true;$('#qdetail').classList.remove('open');document.body.style.overflow=''}
function open(id){
 selected=id;draw();$('#qdetail').scrollTop=0;
 if(matchMedia('(max-width:900px)').matches){$('#qdetail').classList.add('open');$('#qshade').hidden=false;document.body.style.overflow='hidden';$('#qclose')?.focus()}
}
function matchtab(r,label){
 if(label==='全部')return true;
 if(label==='待回答')return !done.has(r.id);
 if(label==='已回答')return done.has(r.id);
 if(label==='多平台')return platformsOf(r).length>=2;
 return label===r.type
}
const qArchiveCount={};
for(const r of qs){const d=pd(r);if(d)qArchiveCount[d]=(qArchiveCount[d]||0)+1}
const qArchiveMap=Object.fromEntries(Object.entries(qArchiveCount).map(([d,n])=>[d,{tip:'收录 '+n+' 个问题'}]));
const qPicker=createArchiveDatePicker('#qDatePicker',{
 mode:'range',
 emptyLabel:'按归档日期',
 ariaLabel:'按收录归档日期筛选问题',
 dates:qArchiveMap,
 onChange:v=>{
  $('#qtime').value=(v.from||v.to)?'custom':'0';
  size=35;selected='';draw()
 }
});
function draw(){
 const term=$('#qsearch').value.toLowerCase().trim().split(/\s+/).filter(Boolean),platform=$('#qsource').value,tmode=$('#qtime').value,rng=qPicker?qPicker.get():{from:'',to:''},from=rng.from,to=rng.to,sort=$('#qsort').value;
 const days=tmode==='custom'?0:+tmode,useRange=tmode==='custom'||!!from||!!to;
 let all=qs.filter(r=>(!fav||stars.has(r.id))&&(group==='全部'||r.cat===group)&&(!platform||platformsOf(r).includes(platform))&&(useRange?((!from||pd(r)>=from)&&(!to||pd(r)<=to)):(!days||(Date.parse(today)-Date.parse(pd(r)))<days*86400000))&&(!term.length||term.every(word=>[r.q,r.cat,r.need,r.scene,r.plan,r.book,...refs(r).flatMap(x=>[x.p,x.kind,x.label])].join(' ').toLowerCase().includes(word))));
 const tabs=['全部','待回答','原帖提问','多平台','已回答'];
 const groups=unique(qs.map(x=>x.cat));
 $('#qgroup').innerHTML=['全部',...groups].map(g=>'<button class="'+(g===group?'on':'')+'" data-group="'+esc(g)+'">'+esc(g==='全部'?'全部生活场景':g)+'</button>').join('');
 $('#qtabs').innerHTML=tabs.map(t=>'<button class="'+(tab===t?'on':'')+'" data-qtab="'+t+'">'+t+'<small>'+all.filter(r=>matchtab(r,t)).length+'</small></button>').join('');
 $('#qstars').innerHTML=icon('save',16,fav)+(fav?'退出收藏':'收藏')+'<span class="saveCount">'+qs.filter(r=>stars.has(r.id)).length+'</span>';
 $('#qstars').classList.toggle('on',fav);
 shown=all.filter(r=>matchtab(r,tab));
 shown.sort((a,b)=>{
  if(sort==='spread')return platformsOf(b).length-platformsOf(a).length||b.refs.length-a.refs.length||pd(b).localeCompare(pd(a));
  if(sort==='recent')return pd(b).localeCompare(pd(a));
    return Number(done.has(a.id))-Number(done.has(b.id))||(sort==='default'?b.hot.score-a.hot.score:0)||pd(b).localeCompare(pd(a));
 });
 if(!shown.some(r=>r.id===selected))selected=shown[0]?.id||'';
 size=Math.max(size,shown.findIndex(r=>r.id===selected)+1);
 $('#qsummary').textContent=(fav?'我的收藏 · ':'')+shown.length+' 个问题　'+shown.filter(r=>r.type==='原帖提问').length+' 个源自直接提问 · '+shown.filter(r=>platformsOf(r).length>1).length+' 个有跨平台参考';
 $('#qlist').innerHTML=shown.slice(0,size).map(card).join('')+(shown.length>size?'<button id="qmore">再看 '+Math.min(35,shown.length-size)+' 条 ↓</button>':'')||'<div class="empty">当前筛选没有结果。<button class="basic" id="qreset">显示全部</button></div>';
 detail(shown.find(x=>x.id===selected))
}
function clear(){group='全部';tab='全部';size=35;selected='';fav=false;$('#qsearch').value='';$('#qtime').value='0';qPicker?.clear(true);$('#qsource').value='';$('#qsort').value='default'}
function viewAs(v){
 closeSheet();close();combinedView.close();const old=v==='legacy',weekly=v==='week',ana=v==='analysis',isQ=v==='questions';
 $('#weekActions').hidden=!weekly;$('#week').hidden=!weekly;
 $('#qactions').hidden=!isQ;$('#inbox').hidden=!isQ;
 $('#oldactions').hidden=!old;$('#legacy').hidden=!old;
 $('#analysisActions').hidden=!ana;$('#analysis').hidden=!ana;
 $('#navtop').innerHTML=[['week','各平台周榜',weekView.total],['questions','问题清单',qs.length],['legacy','热门选题',data.items.length],['analysis','选题分析',analysisView.count]].map(([i,n,m])=>'<button data-view="'+i+'" class="'+(v===i?'on':'')+'">'+n+'<small>'+m+'</small></button>').join('');
 if(weekly){weekView.show(location.hash==='#combined');return}
 if(ana){analysisView.show();return}
 $('h1').textContent=old?'读书选题雷达':'大家在问什么？';
 $('#meta').innerHTML=old?legacyMeta:box.asof+' 更新　·　<b>'+qs.length+'</b> 个问题　·　<b>'+qs.filter(x=>x.added===today).length+'</b> 个本期收录';
 if(old)return;
 $('#qsort').innerHTML='<option value="default">话题热度优先</option><option value="todo">待回答优先</option><option value="recent">最新收录</option><option value="spread">参考平台最多</option>';
 $('#qsource').innerHTML='<option value="">全部平台</option>'+unique(qs.flatMap(platformsOf)).sort((a,b)=>a.localeCompare(b,'zh')).map(p=>'<option>'+esc(p)+'</option>').join('');
 clear();draw()
}

$('#navtop').onclick=e=>{let v=e.target.closest('[data-view]')?.dataset.view;if(v){if(v==='week'&&!$('#week').hidden)return;try{history.replaceState(null,'','#'+v)}catch{location.hash=v}viewAs(v)}};
$('#inbox').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;let d=b.dataset;
 if(d.qstar)return toggle('stars',stars,d.qstar);
 if(d.openq)return open(d.openq);
 if(d.group)group=d.group;else if(d.qtab)tab=d.qtab;
 else if(b.id==='qmore'){size+=35;draw();return}
 else if(b.id==='qreset'){clear();tab='全部'}else return;
 size=35;selected='';draw()
});
for(let el of document.querySelectorAll('#inbox select,#inbox input'))el.addEventListener('input',e=>{
 if(e.target.id==='qtime'){
  if(e.target.value==='custom')setTimeout(()=>qPicker?.open(),0);
  else qPicker?.clear(true);
 }
 size=35;selected='';draw()
});
$('#qshade').onclick=close;document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
$('#qlabel').insertAdjacentHTML('afterbegin',icon('find',16));
$('#qstars').onclick=()=>{const was=fav;clear();tab='全部';fav=!was;draw()};
$('#qhelp').innerHTML=icon('rule',16)+'来源说明';
$('#qhelp').onclick=()=>modal(heatRules(1000)+'<p>问题按待回答和已回答分组，各组内按话题热度排序。无热度依据的问题仍然保留，问题清单的作品门槛固定为 1,000 粉丝。</p><p>原帖提问来自公开讨论中明确提出的问题。困境提炼和热点延伸由编辑根据实际场景提出。每个问题都保留了参考出处。</p><p>收录时间指问题进入清单的日期。参考平台数用来寻找不同视角，无法据此推算提问人数。部分榜单会更新，链接可能只能打开榜单或话题页。</p><p class="hint">问题清单和热门选题分别收藏。收藏和已回答状态保存在当前浏览器。</p>');
$('#qexport').innerHTML=icon('down',16)+'导出';
$('#qexport').onclick=()=>{
 if(!shown.length)return toast('当前没有可导出的结果');
 const table=[['问题','热度依据','场景分类','来源类型','卡在哪里','要回答什么','回答思路','参考书','平台','来源形式','链接','首次收录','状态'],...shown.map(x=>[x.q,heatSummary(x.hot),x.cat,x.type,x.scene,x.need,x.plan,x.book,platformsOf(x).join('、'),refs(x).map(r=>r.kind).join('\n'),refs(x).map(r=>r.url).join('\n'),pd(x),done.has(x.id)?'已回答':'待回答'])];
 const content=table.map(a=>a.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.download='问题清单'+'-'+today+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+content],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
};
function byHash(){viewAs(location.hash==='#combined'?'week':['#week','#questions','#legacy','#analysis'].includes(location.hash)?location.hash.slice(1):'week')}
window.radarJump=(type,id)=>{
 if(type==='cross'){
  try{history.replaceState(null,'','#combined')}catch{location.hash='combined'}
  viewAs('week');combinedView.focus(id);return
 }
 if(type==='q'){
  try{history.replaceState(null,'','#questions')}catch{location.hash='questions'}
  viewAs('questions');clear();open(id);
  const el=$('#qlist .row.selected');if(el)el.scrollIntoView({block:'center',behavior:'smooth'});return
 }
 if(type==='idea'){
  try{history.replaceState(null,'','#legacy')}catch{location.hash='legacy'}
  viewAs('legacy');window.legacyFocus?.(id)
 }
};
const BK_KEYS=['reading-stars','reading-answered','read-topic-star-v1','reading-combined-stars'];
const readArr=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch{return []}};
$('#stateBackup').innerHTML=icon('save',14)+'数据备份';
$('#stateBackup').onclick=()=>{
 const snap=Object.fromEntries(BK_KEYS.map(k=>[k,readArr(k)]));
 modal('<p>当前浏览器本地保存的收藏与已回答记录按文件路径独立存储。在更换浏览器或迁移网页目录前，可先导出 JSON 备份，再在新路径导入恢复。</p>'
  +'<div class="bkBox">问题清单收藏：<b>'+snap['reading-stars'].length+'</b> 条<br>问题清单已回答：<b>'+snap['reading-answered'].length+'</b> 条<br>热门选题收藏：<b>'+snap['read-topic-star-v1'].length+'</b> 条<br>跨平台综合榜收藏：<b>'+snap['reading-combined-stars'].length+'</b> 条</div>'
  +'<div class="bkBtns"><button class="primary" id="bkExport">'+icon('down',15)+'导出备份 JSON</button><button class="basic" id="bkImport">'+icon('copy',14)+'导入恢复 JSON</button><input type="file" id="bkFile" accept="application/json,.json" hidden></div>');
 $('#bkExport').onclick=()=>{
  const payload=JSON.stringify({version:1,exportedAt:new Date().toISOString(),keys:snap},null,2);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([payload],{type:'application/json;charset=utf-8'}));
  a.download='读书选题雷达-本地状态备份-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);toast('已导出本地状态备份')
 };
 $('#bkImport').onclick=()=>$('#bkFile').click();
 $('#bkFile').onchange=async e=>{
  const f=e.target.files?.[0];if(!f)return;
  try{
   const obj=JSON.parse(await f.text()),src=obj.keys||obj;
   let restored=0;
   for(const k of BK_KEYS){
    if(Array.isArray(src[k])){
     const merged=[...new Set([...readArr(k),...src[k].filter(x=>typeof x==='string')])];
     localStorage.setItem(k,JSON.stringify(merged));restored+=merged.length
    }
   }
   toast('已合并恢复 '+restored+' 条记录，正在刷新视图');setTimeout(()=>location.reload(),600)
  }catch{toast('备份文件格式无效，请确认选择正确的 JSON 文件')}
 };
};
document.addEventListener('keydown',e=>{
 if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 const tag=document.activeElement?.tagName;
 if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||$('#dialog')?.open)return;
 const delta=e.key==='ArrowDown'?1:-1;
 if(!$('#inbox').hidden){
  if(!shown.length)return;
  e.preventDefault();
  const i=shown.findIndex(r=>r.id===selected);
  const nextIdx=Math.max(0,Math.min(shown.length-1,(i<0?0:i)+delta));
  if(nextIdx>=size)size=nextIdx+15;
  const next=shown[nextIdx];if(!next||next.id===selected)return;
  selected=next.id;draw();$('#qdetail').scrollTop=0;
  $('#qlist .row.selected')?.scrollIntoView({block:'nearest'});return
 }
 if(!$('#legacy').hidden){e.preventDefault();window.legacyStep?.(delta);return}
 if(!$('#week').hidden&&!$('#crossView').hidden){e.preventDefault();combinedView.step?.(delta)}
});
window.addEventListener('hashchange',byHash);byHash();
})();
