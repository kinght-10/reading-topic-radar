const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cats=data.topics,platforms=['抖音','视频号','B 站'],modes=['话题热榜','低粉爆款','待核实','全部选题'],paths={
 save:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',book:'M3 5Q7 4 12 7Q17 4 21 5V19Q16 18 12 21Q7 18 3 19ZM12 7V21',down:'M12 3V16M7 11L12 16L17 11M4 16V21H20V16',rule:'M3 7H10M14 7H21M3 17H6M10 17H21M14 7a2 2 0 1 1 -4 0a2 2 0 1 1 4 0M10 17a2 2 0 1 1 -4 0a2 2 0 1 1 4 0',find:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15.5 15.5L21 21',close:'M5 5L19 19M19 5L5 19',copy:'M8 8H20V21H8ZM5 16H3V3H15V5',arrow:'M5 19L19 5M7 5H19V17',star:'M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10Z'};
function icon(k,size=17,fill=false){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const logos=['<rect width="20" height="20" rx="6" fill="#202329"/><path d="M11 4Q12 8 16 8M11 4V12a3 3 0 1 1-3-3" stroke="#4ae1d7" stroke-width="2.5" transform="translate(-.7 -.3)"/><path d="M11 4Q12 8 16 8M11 4V12a3 3 0 1 1-3-3" stroke="#fb365f" stroke-width="2.5" transform="translate(.8 .6)"/><path d="M11 4Q12 8 16 8M11 4V12a3 3 0 1 1-3-3" stroke="white" stroke-width="2"/>','<rect width="20" height="20" rx="6" fill="#ee8e21"/><path d="M10 10C5 1 0 10 5 13C9 16 11 3 15 7C20 11 15 18 10 10Z" stroke="white" stroke-width="1.9"/>','<rect width="20" height="20" rx="6" fill="#51acd7"/><path d="M4 7H16V16H4ZM7 4l2 3m4-3-2 3M7 10v3m6-3v3" stroke="white" stroke-width="1.5"/>'];
function logo(i){return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none">'+logos[i]+'</svg> '+platforms[i]}
const num=n=>n==null?'—':n>=10000?Number((n/1e4).toFixed(1))+'万':n.toLocaleString('zh-CN');
const storage='read-topic-star-v1';let saved=new Set;try{saved=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}
let fresh=false,cat=-1,mode=0,only=false,focusId='',shown=[],timer;
const cap=()=>Number($('#cap').value), metric=r=>r.p===2?r.view:r.like, ratio=r=>r.fans>0&&metric(r)!=null?metric(r)/r.fans:0;
function pending(r){
 return !r.trend&&(!r.verified||r.fans==null||r.fans<=0||metric(r)==null||r.snapshot)
}
function low(r){
 return !r.trend&&!pending(r)&&meetsFloor(r,minFans())&&r.fans<=cap()&&!(r.fansRounded&&Math.abs(r.fans-cap())<1000)&&metric(r)>=(r.p===2?10000:1000)&&ratio(r)>=(r.p===2?5:1)
}
function matches(r,m){
 if(m===3)return true;
 if(m===2)return pending(r);
 if(m===1)return low(r);
 return !!data.evidence[r.id]&&(r.trend||meetsFloor(r,minFans()))
}
function badge(r){
 if(pending(r))return '待核实';
 if(mode===1&&low(r))return '低粉爆款';
 if(matches(r,0))return r.trend?'热榜话题':'热门作品';
 if(!meetsFloor(r,minFans()))return '未达粉丝下限';
 return low(r)?'低粉爆款':'历史参考'
}
const relative=(r)=>r.p===2?'播粉比':'赞粉比';
function ratioText(r){return (r.p===2?'':'≈')+Number(ratio(r).toFixed(1))+'×'}
function dateLabel(r){return (r.board?'上榜 ':'发布 ')+r.date.slice(5)}
function toggleSave(id){if(saved.has(id))saved.delete(id);else saved.add(id);
 try{localStorage.setItem(storage,JSON.stringify([...saved]));toast(saved.has(id)?'已加入收藏夹':'已移出收藏夹')}catch{toast('浏览器限制存储，本次收藏仅当前页有效')}
 render();if(!shown.length)closeSheet()}
function toast(t){$('#toast').hidden=false;$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,2400)}
function savedBtn(r){return '<button class="bookmark '+(saved.has(r.id)?'saved':'')+'" aria-label="'+(saved.has(r.id)?'取消收藏':'收藏')+'" title="收藏或取消收藏" data-star="'+r.id+'">'+icon('save',19,saved.has(r.id))+'</button>'}
function topicNames(r){return r.cats.map(i=>cats[i]).join('、')}
function topicTags(r){
 const order=r.cats.includes(cat)?[cat,...r.cats.filter(i=>i!==cat)]:r.cats;
 return order.map(i=>'<span class="chip c'+i+'">'+esc(cats[i])+'</span>').join(' ')
}
function row(r){
 let m=r.trend?'第 '+r.rank+' 名':num(metric(r)),desc=r.trend?'抖音热搜':r.p===2?'播放':'点赞';
 return '<article class="row '+(focusId===r.id?'selected':'')+'"><button class="choose" data-select="'+r.id+'"><span class="src">'+logo(r.p)+' <span class="sep">/</span> '+topicTags(r)+'<span class="stamp">'+dateLabel(r)+'</span>'+(mode===3?'<span class="badge">'+badge(r)+'</span>':'')+'</span><h3>'+esc(r.headline)+'</h3>'+(r.hot.top&&matches(r,0)?'<span class="heatline"><b>'+esc(r.hot.scope)+'</b>'+esc(r.trend?'热度 '+num(r.heat):r.reply!=null?num(r.reply)+' 评论':'')+'</span>':'')+'<span class="book">'+icon('book',14)+'《'+esc(r.book)+'》</span></button><div class="ratio"><strong class="'+(mode!==0?'soft':'')+'">'+m+'</strong><small>'+desc+'</small><small>'+(r.fans!=null?(r.fansRounded?'约':'')+num(r.fans)+' 粉':r.trend?'话题':'粉丝未知')+'</small></div>'+savedBtn(r)+'</article>'
}
function warning(r){
 if(r.trend)return '热搜反映话题关注度，不代表单条作品表现。';
 if(r.snapshot)return '来自公开榜单的历史搜索快照，未显示粉丝数。原榜滚动更新，可能已换榜。';
 if(r.fans==null)return '未查到作者粉丝数，仅作选题线索。';
 if(!meetsFloor(r,minFans()))return '粉丝不足或约数处于下限边界，保留为历史参考。';
 if(pending(r))return '缺少原作数据或尚未交叉核对。';
 return (matches(r,0)?'已达热门作品门槛。':'未达当前热门作品门槛。')+(low(r)?'同时符合低粉筛选。':'')+(r.fansRounded?'粉丝为平台约数。':'')+' '+relative(r)+' '+ratioText(r)+'，仅供参考。'
}
function link(u,title){return '<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">'+title+icon('arrow',14)+'</a>'}
function show(r){
 if(!r){$('#sheet').innerHTML='<div class="empty">切换筛选条件后，在这里查看选题拆解</div>';return}
 let metrics=[['粉丝',r.fans],['播放',r.view],['点赞',r.like],['评论',r.reply],['收藏',r.favorite],['分享',r.share],['热度',r.heat],['榜单位次',r.trend?r.rank:null]].filter(x=>x[1]!=null||x[0]==='粉丝'&&!r.trend);
 let h=r.history?Object.entries(r.history):[];
 let extra=h.length>1?'与 '+h.at(-2)[0]+' 相比，播放变化 '+(r.view-h.at(-2)[1]).toLocaleString('zh-CN',{signDisplay:'always'})+'。':'';
 $('#sheet').innerHTML='<div class="line"><span class="label">'+icon('star',16,true)+' 选题拆解</span><div class="flex"><span class="badge">'+badge(r)+'</span>'+savedBtn(r)+'<button class="close" aria-label="关闭详情" id="close">'+icon('close',21)+'</button></div></div><h2>'+esc(r.headline)+'</h2>'+(matches(r,0)?heatPanel(r.hot):'')+'<div class="src topicline">'+topicTags(r)+'</div><div class="tag">'+icon('book',17)+' 建议共读《'+esc(r.book)+'》</div><div class="quote"><div class="label">开场怎么说</div><p>'+esc(r.hook)+'</p></div><div class="section"><div class="label">爆点在哪</div><p>'+esc(r.why)+'</p></div><div class="section"><div class="label">从书里怎么讲</div><p>'+esc(r.angle)+'</p></div><div class="original"><div class="line"><span class="src">'+logo(r.p)+' · '+esc(r.author||r.label)+'</span><span class="hint">'+(r.board?'上榜 ':'发布 ')+r.date+'</span></div><div class="sourceTitle">'+esc(r.title)+'</div><div class="stats">'+metrics.map(([k,n])=>'<span title="'+esc(n??'未知')+'"><b>'+num(n)+'</b>'+k+'</span>').join('')+'</div><div class="hint">'+warning(r)+' '+extra+'<br>入选于 '+r.picked+' · 采集于 '+r.at+(r.source?' · '+(r.snapshot?'视频号热度榜':r.source.includes('okdata')?'okdata':'墨鱼数据')+' '+esc(r.label)+' #'+r.rank:'')+(r.boardDate?' · '+r.boardDate.slice(5)+' 上榜':'')+'</div></div><div class="foot"><button id="copy" class="primary">'+icon('copy',15)+'复制选题</button><button id="copyPrompt" class="basic">'+icon('star',14,true)+'复制创作 Prompt</button>'+(r.url?link(r.url,r.trend?'查话题':'看原作'):'')+(r.source?link(r.source,'看榜单'):'')+'</div>';
 $('#copy').onclick=()=>copy(r);$('#copyPrompt').onclick=()=>copyLegacyPrompt(r);$('#close').onclick=closeSheet
}
function closeSheet(){$('#sheet').classList.remove('open');$('#shade').hidden=true;document.body.style.overflow=''}
const legacyArchiveCount={};
for(const r of data.items){if(r.date)legacyArchiveCount[r.date]=(legacyArchiveCount[r.date]||0)+1}
const legacyArchiveMap=Object.fromEntries(Object.entries(legacyArchiveCount).map(([d,n])=>[d,{tip:n+' 条选题归档'}]));
const legacyPicker=createArchiveDatePicker('#legacyDatePicker',{
 mode:'range',
 emptyLabel:'按归档日期',
 ariaLabel:'按归档日期筛选热门选题',
 dates:legacyArchiveMap,
 onChange:v=>{
  $('#days').value=(v.from||v.to)?'custom':'0';
  focusId='';render()
 }
});
function render(){
 $('#cap').hidden=mode!==1;
 for(const option of $('#cap').options)option.disabled=+option.value<minFans();
 if(cap()<minFans())$('#cap').value=10000;
 for(const r of data.items)r.hot=heatFor(r,minFans());
 let v=$('#query input').value.trim().toLowerCase(),p=+$('#platform').value,dmode=$('#days').value,rng=legacyPicker?legacyPicker.get():{from:'',to:''},from=rng.from,to=rng.to;
 let d=dmode==='custom'?0:+dmode,useRange=dmode==='custom'||!!from||!!to;
 let pool=data.items.filter(r=>(!fresh||r.picked===data.at.slice(0,10))&&(!only||saved.has(r.id))&&(p<0||r.p===p)&&(useRange?((!from||r.date>=from)&&(!to||r.date<=to)):(!d||Date.parse(data.at.slice(0,10))-Date.parse(r.date)<d*86400000))&&[topicNames(r),...r.keywords,r.headline,r.book,r.author,r.title,r.hook,r.angle].join(' ').toLowerCase().includes(v));
 const a=pool.filter(r=>cat<0||r.cats.includes(cat));
 const active=pool.filter(r=>matches(r,mode));
 $('#fresh').textContent=fresh?'取消仅看本期':'本期新增 '+data.items.filter(r=>r.picked===data.at.slice(0,10)).length+' 题';
 $('#categories').innerHTML=['全部主题',...cats].map((c,i)=>{
 const n=i===0?active.length:active.filter(r=>r.cats.includes(i-1)).length;
 return '<button data-cat="'+(i-1)+'" aria-pressed="'+(cat===i-1)+'" class="'+(cat===i-1?'on':'')+'">'+esc(c)+'<small>'+n+'</small></button>'
 }).join('');
 $('#allSaved').innerHTML=icon('save',17,only)+(only?'退出收藏':'收藏夹')+'<span class="saveCount">'+saved.size+'</span>';
 $('#tabs').innerHTML=modes.map((c,i)=>'<button class="'+(i===mode?'on':'')+'" data-mode="'+i+'">'+c+'<small>'+(a.filter(r=>matches(r,i)).length)+'</small></button>').join('');
 let sort=$('#sorter').value;
 shown=a.filter(r=>matches(r,mode)).sort((x,y)=>{let diff=x.p-y.p;
 if(sort==='picked')return y.picked.localeCompare(x.picked)||diff;
 if(sort==='new')return y.date.localeCompare(x.date);
 if(sort==='few')return (x.fans??Infinity)-(y.fans??Infinity);
 if(sort==='likes')return (y.like??-1)-(x.like??-1);
 if(sort==='ratio')return diff||ratio(y)-ratio(x);
 if(sort==='platform'&&diff)return diff;
 return y.hot.score-x.hot.score||diff||y.date.localeCompare(x.date)});
 if(!shown.some(r=>r.id===focusId))focusId=shown[0]?.id||'';
 $('#summary').textContent=(only?'我的收藏 · ':'')+shown.length+' 条'+(mode===0?'热门选题　热搜不设粉丝门槛':mode===1?'低粉爆款　按作品核算':mode===2?'待核实　暂不计入热榜':'选题　含历史和未达标作品');
 $('#list').innerHTML=shown.map(row).join('')||(a.length?'<div class="empty">'+(p===1&&mode<2?'当前没有达到门槛的已核实视频号作品。':'此分组暂无匹配的选题。')+'<button class="basic" id="seePool">查看当前筛选下的 '+a.length+' 个选题</button></div>':'<div class="empty">'+(only&&!saved.size?'点选题旁的书签，就能留到下次再看。':'当前没有符合条件的选题。')+'<button class="basic" id="reset">查看全部选题</button></div>');
 show(shown.find(x=>x.id===focusId))
}
function reset(){fresh=false;cat=-1;mode=3;only=false;$('#query input').value='';$('#platform').value=-1;$('#days').value='0';legacyPicker?.clear(true);$('#floor').value=1000;$('#cap').value=10000;$('#sorter').value='default'}
document.addEventListener('click',e=>{
 let t=e.target.closest('button');if(!t||(!t.closest('#legacy')&&!t.closest('#oldactions')))return;
 if(t.dataset.star)return toggleSave(t.dataset.star);
 if(t.dataset.select){focusId=t.dataset.select;render();$('#sheet').scrollTop=0;
 if(matchMedia('(max-width:900px)').matches){$('#sheet').classList.add('open');$('#shade').className='shade';$('#shade').hidden=false;document.body.style.overflow='hidden';$('#close').focus()}return}
 if(t.id==='fresh'){fresh=!fresh}
 else if(t.dataset.cat)cat=+t.dataset.cat;
 else if(t.dataset.mode)mode=+t.dataset.mode;
 else if(t.id==='seePool')mode=3;
 else if(t.id==='reset')reset();
 else if(t.id==='allSaved'){let before=only;reset();only=!before;if(before){mode=0;$('#days').value=30}}
 else return;focusId='';render()
});
$('#shade').onclick=closeSheet;document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
function modal(body){$('#dialog').innerHTML='<div class="line"><h2>筛选与数据口径</h2><button onclick="this.closest(\'dialog\').close()" aria-label="关闭">'+icon('close',22)+'</button></div>'+body;$('#dialog').showModal()}
$('#rules').innerHTML=icon('rule')+'筛选说明';
$('#rules').onclick=()=>modal(heatRules(minFans())+'<p>低粉爆款是独立筛选，允许和话题热榜重叠。粉丝上限只用于低粉筛选。抖音、视频号至少 1,000 赞且赞粉比 ≥ 1，B 站至少 1 万播放且播粉比 ≥ 5。约数跨越筛选边界时从严处理。全部选题保留历史记录，忽略粉丝限制。</p><p>同一作品可有多个主题，全部主题按作品去重。上榜日与发布日期分开标注，榜单可能轮换。收藏保存在当前浏览器。</p><p class="hint">'+data.stats.map(([n,t],i)=>platforms[i]+' · 最近采集 '+t).join('<br>')+(data.failed?' · 部分榜单未读取':'')+(data.bError?' · B 站读取中断':'')+'</p>');
function brief(r){return [r.headline,heatSummary(r.hot),'主题　'+topicNames(r),'建议共读《'+r.book+'》','开场　'+r.hook,'爆点　'+r.why,'展开　'+r.angle,'参考　'+platforms[r.p]+' '+(r.author||r.label)+' '+r.title,r.url,r.source].filter(Boolean).join('\n\n')}
async function copy(r){try{await navigator.clipboard.writeText(brief(r));toast('选题已复制')}catch{let t=document.createElement('textarea');t.value=brief(r);document.body.append(t);t.select();let ok=document.execCommand('copy');t.remove();toast(ok?'选题已复制':'复制受限，请选择文本后复制')}}
async function copyLegacyPrompt(r){
 const txt=[
  '请基于以下「读书选题雷达」已核实热门选题，调用 /laoming-write（故事小锤子 + 维度升维）或 /book-koubo-script 生成可直接录制的深度口播稿：',
  '',
  '【选题标题】'+r.headline,
  '【主题分类】'+topicNames(r),
  '【共读书目】《'+r.book+'》',
  '【建议开场】'+r.hook,
  '【爆点机制】'+r.why,
  '【书中展开角度】'+r.angle,
  '【实测热度依据】'+heatSummary(r.hot)+'（原题：'+r.title+'）',
  '【创作要求】先说人话再讲机制，避免“告别内耗/松弛感/三招搞定”等语义磨损词，严禁虚构案例或未核实数据。'
 ].join('\n');
 try{await navigator.clipboard.writeText(txt);toast('已复制创作启动 Prompt')}catch{let t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();let ok=document.execCommand('copy');t.remove();toast(ok?'已复制创作启动 Prompt':'复制受限，请手动复制')}
}
window.legacyFocus=id=>{
 fresh=false;cat=-1;only=false;$('#query input').value='';$('#platform').value=-1;$('#days').value='0';legacyPicker?.clear(true);$('#floor').value=0;
 const target=data.items.find(x=>x.id===id);
 mode=(target&&matches(target,0))?0:3;
 focusId=id;render();
 const el=$('#list .row.selected');if(el)el.scrollIntoView({block:'center',behavior:'smooth'});
 if(matchMedia('(max-width:900px)').matches){$('#sheet').classList.add('open');$('#shade').className='shade';$('#shade').hidden=false;document.body.style.overflow='hidden';$('#close')?.focus()}
};
$('#download').innerHTML=icon('down')+'导出';$('#download').title='导出筛选结果为 CSV';
$('#download').onclick=()=>{
 if(!shown.length)return toast('当前没有可导出的选题');
 let table=[['选题','分类','标记','热度依据','平台','推荐书','开场','爆点','展开','来源标题','作者','粉丝','点赞','播放','评论','收藏','分享','话题热度','倍数口径','倍数','日期','日期类型','采集时间','原作或话题','来源榜单','说明'],...shown.map(r=>[r.headline,topicNames(r),badge(r),heatSummary(r.hot),platforms[r.p],r.book,r.hook,r.why,r.angle,r.title,r.author,r.fans,r.like,r.view,r.reply,r.favorite,r.share,r.heat,ratio(r)?relative(r):'',ratio(r)?ratio(r).toFixed(2):'',r.date,r.board?'上榜':'发布',r.at,r.url,r.source,warning(r)])];
 let content=table.map(a=>a.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+content],{type:'text/csv;charset=utf-8'}));link.download='读书选题-'+data.at.slice(0,10)+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
};
window.legacyStep=delta=>{
 if(!shown.length)return;
 const i=shown.findIndex(r=>r.id===focusId);
 const next=shown[Math.max(0,Math.min(shown.length-1,(i<0?0:i)+delta))];
 if(!next||next.id===focusId)return;
 focusId=next.id;render();$('#sheet').scrollTop=0;
 $('#list .row.selected')?.scrollIntoView({block:'nearest'})
};
$('#query').insertAdjacentHTML('afterbegin',icon('find',16));
const legacyMeta=data.at+' 更新　·　精选 <b>'+data.items.length+'</b> 题';
for(let el of document.querySelectorAll('#legacy select,#legacy input'))el.addEventListener('input',e=>{
 if(e.target.id==='days'){
  if(e.target.value==='custom')setTimeout(()=>legacyPicker?.open(),0);
  else legacyPicker?.clear(true);
 }
 focusId='';render()
});
render();
