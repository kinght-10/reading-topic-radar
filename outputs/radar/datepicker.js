// Self-contained archive-aware calendar picker: only dates with archived data are active; dates without archives are grayed out & disabled.
const createArchiveDatePicker=(()=>{
 const CAL_SVG='<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
 const WD=['日','一','二','三','四','五','六'];
 const pad=n=>String(n).padStart(2,'0');
 const escHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ymOf=d=>d.slice(0,7);
 const daysIn=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
 const firstWd=(y,m)=>new Date(Date.UTC(y,m-1,1)).getUTCDay();
 let openPop=null,openClose=null;

 function closeAny(){
  if(openPop){openPop.remove();openPop=null}
  if(openClose){openClose();openClose=null}
 }
 document.addEventListener('click',e=>{
  if(openPop&&!openPop.contains(e.target)&&!e.target.closest('.dpWrap'))closeAny();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeAny()});
 window.addEventListener('resize',closeAny);

 return function create(host,opts){
  const el=typeof host==='string'?document.querySelector(host):host;
  if(!el)return null;
  const mode=opts.mode||'single'; // 'single' | 'range'
  const emptyLabel=opts.emptyLabel||'全部日期';
  const allowClear=opts.allowClear!==false;
  const archived=opts.dates||{}; // { 'YYYY-MM-DD': { tip?: string, mark?: boolean } | string | number }
  const sortedDates=Object.keys(archived).sort((a,b)=>b.localeCompare(a));
  const months=[...new Set(sortedDates.map(ymOf))].sort();
  let val=mode==='range'?{from:opts.value?.from||'',to:opts.value?.to||''}:(opts.value||'');
  let viewYm=months.length?months[months.length-1]:new Date().toISOString().slice(0,7);

  el.classList.add('dpWrap');
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='dpBtn';
  if(opts.ariaLabel)btn.setAttribute('aria-label',opts.ariaLabel);
  el.innerHTML='';
  el.appendChild(btn);

  function infoOf(dt){
   const raw=archived[dt];
   if(raw==null)return null;
   if(typeof raw==='object')return raw;
   return {tip:String(raw)};
  }

  function hasValue(){
   return mode==='range'?!!(val.from||val.to):!!val;
  }

  function formatLabel(){
   if(opts.formatLabel)return opts.formatLabel(val);
   if(mode==='range'){
    if(!val.from&&!val.to)return emptyLabel;
    if(val.from&&val.to&&val.from===val.to)return val.from;
    return (val.from||'不限')+' 至 '+(val.to||'不限');
   }
   return val||emptyLabel;
  }

  function syncBtn(){
   const active=hasValue();
   btn.classList.toggle('active',active);
   btn.innerHTML=CAL_SVG+'<span>'+escHtml(formatLabel())+'</span>'+(active&&allowClear?'<span class="dpClear" data-dpclear="1" title="清除日期筛选" aria-label="清除日期筛选">×</span>':'');
  }

  function emit(){
   syncBtn();
   if(opts.onChange)opts.onChange(mode==='range'?{...val}:val);
  }

  function setValue(next,silent=false){
   if(mode==='range'){
    val={from:next?.from||'',to:next?.to||''};
    if(val.to&&archived[val.to])viewYm=ymOf(val.to);
    else if(val.from&&archived[val.from])viewYm=ymOf(val.from);
   }else{
    val=next||'';
    if(val&&archived[val])viewYm=ymOf(val);
   }
   if(silent)syncBtn();else emit();
  }

  function pickDate(dt){
   if(!archived[dt])return;
   if(mode==='single'){
    if(allowClear&&val===dt){val=''}else{val=dt}
    emit();
    closeAny();
    return;
   }
   if(!val.from||(val.from&&val.to&&val.from!==val.to)){
    val={from:dt,to:dt};
   }else if(val.from===val.to){
    if(dt===val.from){
     if(allowClear)val={from:'',to:''};
    }else if(dt<val.from){
     val={from:dt,to:val.from};
    }else{
     val={from:val.from,to:dt};
    }
   }
   emit();
   renderPop();
  }

  function position(pop){
   const r=btn.getBoundingClientRect(),pw=pop.offsetWidth||296,ph=pop.offsetHeight||320;
   let left=r.left;
   if(left+pw>window.innerWidth-8)left=Math.max(8,window.innerWidth-pw-8);
   let top=r.bottom+6;
   if(top+ph>window.innerHeight-8&&r.top-ph-6>8)top=r.top-ph-6;
   pop.style.left=left+'px';
   pop.style.top=top+'px';
  }

  function renderPop(){
   if(!openPop)return;
   const [y,m]=viewYm.split('-').map(Number);
   const mIdx=months.indexOf(viewYm);
   const prevDisabled=mIdx<=0,nextDisabled=mIdx<0||mIdx>=months.length-1;
   const first=firstWd(y,m),total=daysIn(y,m);
   let cells='';
   for(let i=0;i<first;i++)cells+='<span class="dpCell pad"></span>';
   for(let d=1;d<=total;d++){
    const dt=y+'-'+pad(m)+'-'+pad(d);
    const info=infoOf(dt);
    if(!info){
     cells+='<button type="button" class="dpCell off" disabled aria-disabled="true" title="'+dt+' 无归档">'+d+'</button>';
     continue;
    }
    const isSel=mode==='range'?(val.from===dt||val.to===dt):(val===dt);
    const inRng=mode==='range'&&val.from&&val.to&&dt>val.from&&dt<val.to;
    const tip=info.tip?(dt+' · '+info.tip):(dt+' 已归档');
    cells+='<button type="button" class="dpCell has'+(info.mark?' mark':'')+(inRng?' inRange':'')+(isSel?' sel':'')+'" data-dpday="'+dt+'" title="'+escHtml(tip)+'">'+d+'</button>';
   }
   const chips=sortedDates.slice(0,12).map(dt=>{
    const isSel=mode==='range'?(val.from===dt&&val.to===dt):(val===dt);
    const info=infoOf(dt);
    return '<button type="button" class="dpChip'+(isSel?' sel':'')+'" data-dpday="'+dt+'" title="'+escHtml(info?.tip||dt)+'">'+dt.slice(5)+'</button>';
   }).join('');
   openPop.innerHTML=
    '<div class="dpHead"><button type="button" class="dpNav" data-dpnav="-1"'+(prevDisabled?' disabled':'')+' aria-label="上一归档月">‹</button><b>'+y+' 年 '+pad(m)+' 月</b><button type="button" class="dpNav" data-dpnav="1"'+(nextDisabled?' disabled':'')+' aria-label="下一归档月">›</button></div>'
    +'<div class="dpWeek">'+WD.map(w=>'<span>'+w+'</span>').join('')+'</div>'
    +'<div class="dpGrid">'+cells+'</div>'
    +(sortedDates.length?'<div class="dpChips" title="仅列出有归档记录的日期">'+chips+'</div>':'')
    +'<div class="dpFoot"><span class="dpLegend"><span><i class="lgHas"></i>有归档('+sortedDates.length+')</span><span><i class="lgOff"></i>无归档</span></span><div>'+(allowClear&&hasValue()?'<button type="button" data-dpall="1">'+escHtml(emptyLabel)+'</button>':'')+(mode==='range'&&hasValue()?'<button type="button" data-dpdone="1">完成</button>':'')+'</div></div>';
   position(openPop);
  }

  function open(){
   const wasMine=openPop&&openPop._owner===el;
   closeAny();
   if(wasMine)return;
   if(mode==='single'&&val&&archived[val])viewYm=ymOf(val);
   else if(mode==='range'&&(val.to||val.from)&&archived[val.to||val.from])viewYm=ymOf(val.to||val.from);
   else if(months.length&&!months.includes(viewYm))viewYm=months[months.length-1];

   const pop=document.createElement('div');
   pop.className='dpPop';
   pop.setAttribute('role','dialog');
   pop.setAttribute('aria-label',opts.ariaLabel||'归档日期选择');
   pop._owner=el;
   document.body.appendChild(pop);
   openPop=pop;
   openClose=()=>btn.setAttribute('aria-expanded','false');
   btn.setAttribute('aria-expanded','true');
   renderPop();

   pop.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.dpnav){
     const cur=months.indexOf(viewYm),next=cur+Number(b.dataset.dpnav);
     if(next>=0&&next<months.length){viewYm=months[next];renderPop()}
     return;
    }
    if(b.dataset.dpday){pickDate(b.dataset.dpday);return}
    if(b.dataset.dpall){
     val=mode==='range'?{from:'',to:''}:'';
     emit();closeAny();return;
    }
    if(b.dataset.dpdone){closeAny();return}
   });
  }

  btn.addEventListener('click',e=>{
   if(e.target.closest('[data-dpclear]')){
    e.stopPropagation();
    val=mode==='range'?{from:'',to:''}:'';
    emit();closeAny();return;
   }
   open();
  });

  syncBtn();
  return {
   get:()=>mode==='range'?{...val}:val,
   set:setValue,
   clear:(silent=false)=>setValue(mode==='range'?{from:'',to:''}:'',silent),
   open,
   dates:sortedDates
  };
 };
})();
