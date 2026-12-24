// Only adjudicated sources may contribute to a topic. Never add different platform metrics.
const minFans=()=>Number(document.querySelector('#floor').value);
const meetsFloor=(r,f)=>r.fans>=f&&!(r.fansRounded&&f>0&&Math.abs(r.fans-f)<1000);
function heatFor(r,f=1000){
 const seen=new Set(),all=[];
 for(const id of r.heatRefs){
  const v=data.evidence[id];
  if(!v||seen.has(v.url)||v.fans!=null&&!meetsFloor({fans:v.fans,fansRounded:v.rounded},f))continue;
  all.push(v);seen.add(v.url)
 }
 all.sort((a,b)=>b.weight-a.weight);
 const top=all[0],count=new Set(all.map(x=>x.p)).size;
 const score=top?top.weight+Math.min(3,count-1)*11+Math.min(2,all.length-count)*3:0;
 const scope=count>1?count+' 平台热议':all.length>1?all.length+' 条同平台讨论':top?.unit==='热榜'?'平台热榜':top?.unit==='回复'?'社区讨论':top?'单条高传播':'';
 return {all,score,scope,top}
}
function heatMetric(v){
 return v.unit==='热榜'?'热榜第 '+v.n+' 名':num(v.n)+' '+v.unit
}
function heatSummary(h){
 return h.top?h.scope+' · '+h.top.p+' '+heatMetric(h.top):'';
}
function heatLine(h){
 return h.top?'<span class="heatline"><b>'+esc(h.scope)+'</b>'+esc(h.top.p+' '+heatMetric(h.top))+'</span>':''
}
function heatPanel(h){
 if(!h.top)return '';
 return '<div class="heatpanel"><div class="line"><strong>话题热度依据</strong><span>'+esc(h.scope)+'</span></div>'+h.all.map(v=>'<div class="heatrow">'+link(v.url,esc(v.p+' '+heatMetric(v)))+'<span>'+esc(v.heat?'热度 '+num(v.heat):v.reply!=null?num(v.reply)+' 评论':'')+'</span><time>'+(v.date?v.date.slice(5):'日期未知')+'</time></div>').join('')+'<small>数据对应来源话题或作品，选题由编辑延伸。</small></div>'
}
function heatRules(f){
 return '<p>先看话题传播。公开热榜按名次分档，作品看绝对播放、点赞和评论，讨论帖看回复。取最强一条作为基础，跨平台出现、同平台多条讨论可加分。同一链接只计一次。发布或上榜时间每过 14 天，基础权重减半，近 30 日以外不计。无发布日期的社区讨论仅参考近 7 天采集记录并降权。</p><p>作品需核实作者'+(f?'至少 '+num(f)+' 粉丝，':'粉丝数，')+'B 站单条至少 10 万播放，抖音和视频号单条至少 1 万赞。公开热榜取有热度数据的前 50 名，社区讨论至少 30 条回复。平台热榜和社区提问没有作者粉丝要求。仅统计有直接关联的出处。</p><p>各平台数字分开列示。同一话题的多个出处可能讨论同一事件，不能据此推算总人数。单条高传播只说明作品受到关注。播粉比、赞粉比均不参与热度排序。</p>'
}
