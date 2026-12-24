// This view uses dated public charts, independent of the video follower filters.
const weekView=(()=>{
 const w=data.week,boards=w.boards;
 const short=d=>d.slice(5).replace('-','/');
 const number=v=>v>=1e8?+(v/1e8).toFixed(2)+'亿':v>=10000?+(v/10000).toFixed(2)+'万':v.toLocaleString('zh-CN');
 const iconMap={'抖音':'抖','视频号':'视','B 站':'B','小红书':'红','知乎':'知','公众号':'公','微博':'微','百度':'百','今日头条':'头','快手':'快','贴吧':'贴','腾讯新闻':'腾','百家号':'号','豆瓣小组':'豆','V2EX':'V'};
 const colors=['#253434','#df8225','#3483a1','#be494c','#3467aa','#21805e','#bf5142','#536db0','#bb4336','#be5c1c','#556bb0','#267593','#364aa1','#3f8155','#666b7e'];
 const metric=(b,x)=>b.unit==='榜位'?'最高第 '+x.rank+' 名':number(x.value)+' '+b.unit;
 const stamp=b=>b.kind==='发布样本'?'发布':b.kind==='采集快照'?'采到':b.kind==='文章榜期'?'榜期':'上榜';
 const unit=b=>b.unit==='热度'?'峰值热度':b.unit==='榜位'?'日榜积分':b.unit+'样本';
 const get=i=>boards[i],qty=boards.reduce((n,b)=>n+b.items.length,0),total=boards.filter(b=>b.items.length).length;
 let chosen=-1,view=[];
 const options=boards.map((b,i)=>'<option value="'+i+'">'+esc(b.name)+'</option>').join('');
 $('#weekPlatform').innerHTML='<option value="-1">全部平台</option>'+options;
 $('#weekSearchLabel').insertAdjacentHTML('afterbegin',icon('find',16));
 $('#weekExport').innerHTML=icon('down',16)+'导出';
 $('#weekHelp').innerHTML=icon('rule',16)+'周榜口径';
 function line(b,x,i,j){
  const dt=short(x.dt),different=x.label!==x.title;
  return '<details class="wkEntry"><summary><span class="wkNumber">'+(j+1)+'</span><span class="wkBody"><span class="wkTitle">'+esc(x.label)+'</span><span class="wkSub"><strong>'+metric(b,x)+'</strong> · '+dt+' '+stamp(b)+(x.days>1?' · '+x.days+' 天出现':'')+'</span></span><span class="wkArrow">⌄</span></summary><div class="wkMore">'+(different?'<p>代表内容 · '+esc(x.title)+'</p>':'')+'<p>'+esc(x.dt)+' '+stamp(b)+(b.unit==='榜位'?' · '+x.points+' 积分':' · '+x.value.toLocaleString('zh-CN')+' '+b.unit)+(x.rank&&b.unit!=='榜位'?' · 当日第 '+x.rank+' 名':'')+'</p><div>'+link(x.url,x.source===x.url?(b.name==='V2EX'?'看讨论':'查看榜单'):'查看来源')+(x.source!==x.url?link(x.source,'查看榜单'):'')+'<button data-wkcopy="'+i+'-'+j+'">'+icon('copy',13)+'复制话题</button></div></div></details>';
 }
 function render(){
  const q=$('#weekSearch').value.trim().toLowerCase(),full=$('#weekFull').checked;
  chosen=Number($('#weekPlatform').value);
  view=[];let html='';
  boards.forEach((b,i)=>{
   if((chosen>=0&&i!==chosen)||(full&&b.dates.length<7))return;
   let content='';
   b.items.forEach((x,j)=>{
    if(q&&![b.name,x.label,x.title].join(' ').toLowerCase().includes(q))return;
    content+=line(b,x,i,j);view.push({b,x,j})
   });
   if(!content&&q)return;
   const dates=w.days.map(day=>'<i title="'+esc(day)+' '+(b.dates.includes(day)?'有数据':'无数据')+'" class="'+(b.dates.includes(day)?'ok':'')+'"></i>').join('');
   const cap=b.dates.length===7?'7 天齐全':b.dates.length+' 天样本';
   html+='<article class="wkCard"><div class="wkHead"><span class="wkIcon" style="background:'+colors[i]+'">'+iconMap[b.name]+'</span><div><h2>'+esc(b.name)+'</h2><span>'+unit(b)+' · '+b.total+' 个话题</span></div><div class="wkSpan" title="'+esc(b.kind+' '+b.dates.join(' / '))+'"><span>'+cap+'</span><div>'+dates+'</div></div></div>'+ (content||'<div class="empty">本周暂无可核实的数据</div>')+(content?'<div class="wkFoot">'+b.kind+' · '+b.dates.map(short).join(' / ')+'</div>':'')+'</article>'
  });
  $('#weekGrid').innerHTML=html||'<div class="empty">没有匹配的话题 <button class="basic" id="wkClear">重置筛选</button></div>';
  $('#weekCount').textContent='显示 '+view.length+' 条';
  $('#weekExport').disabled=!view.length;
 }
 $('#weekGrid').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='wkClear'){$('#weekPlatform').value=-1;$('#weekSearch').value='';$('#weekFull').checked=false;render();return}
  if(!b.dataset.wkcopy)return;
  const [i,j]=b.dataset.wkcopy.split('-').map(Number),board=get(i),x=board.items[j];
  const txt=[x.label,board.name+' · '+w.start+' 至 '+w.end+' · 样本第 '+(j+1)+' 名',metric(board,x)+' · '+x.dt+' '+stamp(board),x.url].join('\n');
  try{await navigator.clipboard.writeText(txt);toast('已复制话题和出处')}catch{let a=document.createElement('textarea');a.value=txt;document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();toast(ok?'已复制':'请手动选择话题复制')}
 });
 for(const id of ['#weekPlatform','#weekSearch','#weekFull'])$(id).addEventListener('input',render);
 const platformHelp=()=>modal('<p>范围为北京时间 '+w.start+' 至 '+w.end+'，含采集当天。各平台独立取前 5，名次由雷达根据公开样本计算。仅用于观察热度，榜单标题中的说法仍需核实。</p><p>抖音、B 站、小红书、知乎、微博、百度、今日头条、快手和贴吧采用 okdata 日榜。取同一话题在已采到的日榜中的最高热度，热度相同优先出现天数多的。缺少热度数值的条目不参与。日榜快照可能错过短时高峰。</p><p>公众号采用 JustOneAPI 所列微小榜近三日榜的榜期，腾讯新闻取热搜日榜。按每个榜期内最高名次的倒数累计，积分相同先看最高名次。若无公众号日榜则用墨鱼数据的文章阅读样本。</p><p>视频号看墨鱼数据公开样本中的单条点赞，百家号看阅读，按作品发布日期筛选。豆瓣小组看精选讨论的喜欢，V2EX 看讨论回复，按采集日归入本周。平台不公布的指标不作推算。部分来源仅能打开滚动榜单。</p><p>相同标题及已核对的同一话题合并，保留表现最好的一条。未核对的不同表述可能分列。绿色小格从左到右对应这七天有数据的日期。周榜不受粉丝、书目、题材筛选影响。</p>');
 const platformExport=()=>{
  if(!view.length)return;
  const rows=[['平台','周内样本排名','话题','原始标题','统计开始','统计结束','有数据日期','日期口径','代表日期','指标','数值','日榜最高位次或峰值当日排名','出现天数','链接','榜单'],...view.map(({b,x,j})=>[b.name,j+1,x.label,x.title,w.start,w.end,b.dates.join(' '),b.kind,x.dt,unit(b),x.points??x.value,x.rank??'',x.days,x.url,x.source])];
  const csv=rows.map(a=>a.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='各平台周榜-'+w.end+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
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
  $('h1').textContent='各平台一周热榜';
  $('#meta').textContent=w.start+' 至 '+w.end+'　·　'+total+' 个平台　·　'+qty+' 条话题';
  render()
 }
 return {total,show}
})();

