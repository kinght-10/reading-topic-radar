// This view uses dated public charts, independent of the video follower filters.
const weekView=(()=>{
 const w=data.week,boards=w.boards,dailyDates=w.dailyDates||[],byDate=w.byDate||{};
 const short=d=>d.slice(5).replace('-','/');
 const weekday=d=>'周'+'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()];
 const number=v=>v>=1e8?+(v/1e8).toFixed(2)+'亿':v>=10000?+(v/10000).toFixed(2)+'万':v.toLocaleString('zh-CN');
 const iconMap={'抖音':'抖','视频号':'视','B 站':'B','小红书':'红','知乎':'知','公众号':'公','微博':'微','百度':'百','今日头条':'头','快手':'快','贴吧':'贴','腾讯新闻':'腾','百家号':'号','豆瓣小组':'豆','V2EX':'V'};
 const colors=['#253434','#df8225','#3483a1','#be494c','#3467aa','#21805e','#bf5142','#536db0','#bb4336','#be5c1c','#556bb0','#267593','#364aa1','#3f8155','#666b7e'];
 const metric=(b,x)=>b.unit==='榜位'?'最高第 '+x.rank+' 名':number(x.value)+' '+b.unit;
 const stamp=b=>b.kind==='发布样本'?'发布':b.kind==='采集快照'?'采到':b.kind==='文章榜期'?'榜期':'上榜';
 const unit=b=>b.unit==='热度'?'峰值热度':b.unit==='榜位'?'日榜积分':b.unit+'样本';
 const qty=boards.reduce((n,b)=>n+b.items.length,0),total=boards.filter(b=>b.items.length).length;
 let chosen=-1,view=[];
 const options=boards.map((b,i)=>'<option value="'+i+'">'+esc(b.name)+'</option>').join('');
 $('#weekPlatform').innerHTML='<option value="-1">全部平台</option>'+options;
 const weekArchiveMap={};
 for(const dt of dailyDates){
  const dm=byDate[dt]||{};
  const pCount=Object.keys(dm).length;
  if(!pCount)continue;
  const iCount=Object.values(dm).reduce((s,b)=>s+(b.items?.length||0),0);
  weekArchiveMap[dt]={tip:weekday(dt)+' · '+pCount+' 平台 · '+iCount+' 条热榜'};
 }
 const weekPicker=createArchiveDatePicker('#weekDate',{
  mode:'single',
  emptyLabel:'全部 7 天（周榜）',
  ariaLabel:'按归档日期筛选热榜',
  dates:weekArchiveMap,
  formatLabel:v=>v?v+'（'+weekday(v)+'）':'全部 7 天（周榜）',
  onChange:()=>render()
 });
 $('#weekSearchLabel').insertAdjacentHTML('afterbegin',icon('find',16));
 $('#weekExport').innerHTML=icon('down',16)+'导出';
 $('#weekHelp').innerHTML=icon('rule',16)+'周榜口径';
 function line(b,x,idx,j,singleDay){
  const dt=short(x.dt),different=x.label!==x.title;
  return '<details class="wkEntry"><summary><span class="wkNumber">'+(j+1)+'</span><span class="wkBody"><span class="wkTitle">'+esc(x.label)+'</span><span class="wkSub"><strong>'+metric(b,x)+'</strong> · '+dt+' '+stamp(b)+(!singleDay&&x.days>1?' · '+x.days+' 天出现':'')+'</span></span><span class="wkArrow">⌄</span></summary><div class="wkMore">'+(different?'<p>代表内容 · '+esc(x.title)+'</p>':'')+'<p>'+esc(x.dt)+' '+stamp(b)+(b.unit==='榜位'?' · '+x.points+' 积分':' · '+x.value.toLocaleString('zh-CN')+' '+b.unit)+(x.rank&&b.unit!=='榜位'?' · 当日第 '+x.rank+' 名':'')+'</p><div>'+link(x.url,x.source===x.url?(b.name==='V2EX'?'看讨论':'查看榜单'):'查看来源')+(x.source!==x.url?link(x.source,'查看榜单'):'')+'<button data-wkcopy="'+idx+'">'+icon('copy',13)+'复制话题</button></div></div></details>';
 }
 function updateMeta(selDate,platCount){
  if(selDate){
   $('h1').textContent='各平台每日热榜';
   $('#meta').textContent=selDate+'（'+weekday(selDate)+'）当日热榜　·　'+platCount+' 个平台　·　'+view.length+' 条话题';
  }else{
   $('h1').textContent='各平台一周热榜';
   $('#meta').textContent=w.start+' 至 '+w.end+'　·　'+total+' 个平台　·　'+qty+' 条话题';
  }
 }
 function render(){
  const q=$('#weekSearch').value.trim().toLowerCase(),full=$('#weekFull').checked,selDate=weekPicker?weekPicker.get():'';
  chosen=Number($('#weekPlatform').value);
  $('#weekFullWrap').hidden=!!selDate;
  view=[];let html='',activePlats=0;
  boards.forEach((orig,i)=>{
   if(chosen>=0&&i!==chosen)return;
   if(!selDate&&full&&orig.dates.length<7)return;
   let b=orig;
   if(selDate){
    const dayData=byDate[selDate]?.[String(i)];
    if(!dayData){
     if(chosen<0)return;
     b={name:orig.name,unit:orig.unit,kind:orig.kind,total:0,items:[],dates:[]};
    }else{
     b={name:orig.name,unit:dayData.unit,kind:dayData.kind,total:dayData.total,items:dayData.items,dates:[selDate]};
    }
   }
   let content='';
   b.items.forEach((x,j)=>{
    if(q&&![b.name,x.label,x.title].join(' ').toLowerCase().includes(q))return;
    const idx=view.length;
    view.push({b,x,j,selDate});
    content+=line(b,x,idx,j,!!selDate);
   });
   if(!content&&(q||selDate&&chosen<0))return;
   if(b.items.length)activePlats++;
   const dateBars=w.days.map(day=>{
    const has=orig.dates.includes(day);
    if(!has)return '<i title="'+esc(day)+' 无数据"></i>';
    return '<button type="button" class="ok'+(selDate===day?' cur':'')+'" data-wkdate="'+esc(day)+'" title="点击筛选 '+esc(day)+' 当日热榜" aria-label="筛选 '+esc(day)+'"></button>';
   }).join('');
   const cap=selDate?'<span class="wkDayTag">'+short(selDate)+' 当日</span>':(orig.dates.length===7?'7 天齐全':orig.dates.length+' 天样本');
   const foot=selDate?(b.kind+' · '+selDate+'（'+weekday(selDate)+'）'):(orig.kind+' · '+orig.dates.map(short).join(' / '));
   html+='<article class="wkCard"><div class="wkHead"><span class="wkIcon" style="background:'+colors[i]+'">'+iconMap[b.name]+'</span><div><h2>'+esc(b.name)+'</h2><span>'+unit(b)+' · '+b.total+' 个话题</span></div><div class="wkSpan" title="'+esc(orig.kind+' '+orig.dates.join(' / '))+'"><span>'+cap+'</span><div>'+dateBars+'</div></div></div>'+(content||'<div class="empty">'+(selDate?selDate+' 暂无该平台样本':'本周暂无可核实的数据')+'</div>')+(content?'<div class="wkFoot">'+foot+'</div>':'')+'</article>'
  });
  $('#weekGrid').innerHTML=html||'<div class="empty">没有匹配的话题 <button class="basic" id="wkClear">重置筛选</button></div>';
  $('#weekCount').textContent=(selDate?selDate+' · ':'')+'显示 '+view.length+' 条';
  $('#weekExport').disabled=!view.length;
  if(!$('#platformView').hidden&&!$('#week').hidden)updateMeta(selDate,activePlats);
 }
 $('#weekGrid').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='wkClear'){$('#weekPlatform').value=-1;weekPicker?.clear(true);$('#weekSearch').value='';$('#weekFull').checked=false;render();return}
  if(b.dataset.wkdate){
   const target=b.dataset.wkdate;
   if(weekArchiveMap[target]){
    const cur=weekPicker?weekPicker.get():'';
    const next=cur===target?'':target;
    weekPicker?.set(next,true);
    render();
    toast(next?'已切换至 '+target+' 当日热榜':'已返回 7 天周榜汇总');
   }
   return;
  }
  if(b.dataset.wkcopy===undefined)return;
  const entry=view[Number(b.dataset.wkcopy)];if(!entry)return;
  const {b:board,x,j,selDate}=entry;
  const span=selDate?selDate+' 当日':w.start+' 至 '+w.end;
  const txt=[x.label,board.name+' · '+span+' · 样本第 '+(j+1)+' 名',metric(board,x)+' · '+x.dt+' '+stamp(board),x.url].join('\n');
  try{await navigator.clipboard.writeText(txt);toast('已复制话题和出处')}catch{let a=document.createElement('textarea');a.value=txt;document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();toast(ok?'已复制':'请手动选择话题复制')}
 });
 for(const id of ['#weekPlatform','#weekSearch','#weekFull'])$(id).addEventListener('input',render);
 const platformHelp=()=>modal('<p>周榜汇总范围为北京时间 '+w.start+' 至 '+w.end+'，含采集当天；点击「归档日历」仅显示有抓取数据的日期（共 '+Object.keys(weekArchiveMap).length+' 天，无归档日期自动置灰禁用），点击卡片右上角绿色小格也可直达该日热榜。仅用于观察热度，榜单标题中的说法仍需核实。</p><p>抖音、B 站、小红书、知乎、微博、百度、今日头条、快手和贴吧采用 okdata 日榜。取同一话题在已采到的日榜中的最高热度，热度相同优先出现天数多的。缺少热度数值的条目不参与。日榜快照可能错过短时高峰。</p><p>公众号采用 JustOneAPI 所列微小榜近三日榜的榜期，腾讯新闻取热搜日榜。按每个榜期内最高名次的倒数累计，积分相同先看最高名次。若无公众号日榜则用墨鱼数据的文章阅读样本。</p><p>视频号看墨鱼数据公开样本中的单条点赞，百家号看阅读，按作品发布日期筛选。豆瓣小组看精选讨论的喜欢，V2EX 看讨论回复，按采集日归入本周。平台不公布的指标不作推算。部分来源仅能打开滚动榜单。</p><p>相同标题及已核对的同一话题合并，保留表现最好的一条。未核对的不同表述可能分列。周榜不受粉丝、书目、题材筛选影响。</p>');
 const platformExport=()=>{
  if(!view.length)return;
  const selDate=weekPicker?weekPicker.get():'';
  const rows=[['平台','样本排名','话题','原始标题','统计开始','统计结束','有数据日期','日期口径','代表日期','指标','数值','日榜最高位次或峰值当日排名','出现天数','链接','榜单'],...view.map(({b,x,j})=>[b.name,j+1,x.label,x.title,selDate||w.start,selDate||w.end,b.dates.join(' '),b.kind,x.dt,unit(b),x.points??x.value,x.rank??'',x.days,x.url,x.source])];
  const csv=rows.map(a=>a.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=(selDate?'各平台日榜-'+selDate:'各平台周榜-'+w.end)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 };
 $('#modeCombined').innerHTML='综合榜<small>'+w.combined.length+'</small>';
 $('#modePlatform').innerHTML='各平台榜<small>'+total+'</small>';
 function change(combined){
  try{history.replaceState(null,'',combined?'#combined':'#week')}catch{location.hash=combined?'combined':'week'}
  show(combined)
 }
 $('#modeCombined').onclick=()=>change(true);
 $('#modePlatform').onclick=()=>change(false);
 function show(combined=false){
  combinedView.close();
  $('#modeCombined').setAttribute('aria-pressed',String(combined));
  $('#modePlatform').setAttribute('aria-pressed',String(!combined));
  $('#crossView').hidden=!combined;$('#platformView').hidden=combined;
  $('#weekHelp').onclick=combined?combinedView.help:platformHelp;
  $('#weekExport').onclick=combined?combinedView.download:platformExport;
  if(combined){combinedView.show();return}
  render()
 }
 return {total,show}
})();

