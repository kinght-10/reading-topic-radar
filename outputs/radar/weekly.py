"""Build a seven-day, per-platform digest, independent of the curated ideas."""
from weekly_fetch import PLAT,BASE,MOYU,CACHE,TODAY
from scan import read
from discover import safeurl,clean_id
from bs4 import BeautifulSoup
from datetime import date,timedelta
from collections import defaultdict
from urllib.parse import urlsplit
import json,re,unicodedata
ORDER=['抖音','视频号','B 站','小红书','知乎','公众号','微博','百度','今日头条','快手','贴吧','腾讯新闻','百家号','豆瓣小组','V2EX']
def safe(u):
 return bool(u) and safeurl(u) and not any(c in u for c in "'<>\\")
def number(s):
 m=re.search(r'([\d.,]+)\s*([万亿wW]?)',s)
 if not m:return None
 try:return round(float(m[1].replace(',',''))*{'万':1e4,'w':1e4,'W':1e4,'亿':1e8}.get(m[2],1))
 except ValueError:return None
def topic_key(title,p):
 t=clean_id(unicodedata.normalize('NFKC',title))
 if p=='视频号' and re.search('早安|清晨|早上好|问候|祝您和家人|美好.*周末|愉快的周末|愿您心境|冬日祝福',title):return '晨间问候与祝福'
 if p=='公众号' and '三分钟新闻早餐' in title:return '三分钟新闻早餐'
 return t
def daily_chart(f):
 raw=f.read_text('utf-8-sig')
 dt=re.search(r'读取于 (\d{4}-\d\d-\d\d)',raw[:350])
 if dt:dt=dt[1]
 else:
  match=re.match(r'# (\d{4})年(\d{1,2})月(\d{1,2})日',raw)
  if not match:return
  dt=str(date(*map(int,match.groups())))
 src=BASE+f.stem+'/'+dt+'/'
 has_heat='| 热度 |' in raw
 for line in raw.splitlines():
  if not re.match(r'^\| *\d+ *\|',line):continue
  parts=[s.strip() for s in re.split(r'\s*\|\s*',line.strip().strip('|'))]
  if len(parts)<3:continue
  link=re.fullmatch(r'\[(.*)\]\((https://[^ ]+)\)',parts[1])
  title,url=(link[1],link[2]) if link else (parts[1],src)
  if not safe(url):url=src
  amount=number(parts[2]) if has_heat else None
  if has_heat and not amount:continue
  yield dt,title,url,amount,int(parts[0]),src
def pack(last=None,full=False,history_days=30):
 log=read('weekly_cache/last.json',{})
 last=last or log.get('at',str(TODAY))[:10]
 end=date.fromisoformat(last)
 days=[str(end-timedelta(days=i)) for i in reversed(range(7))]
 keep_days=set(str(end-timedelta(days=i)) for i in range(max(7,history_days)))
 pool=defaultdict(list)
 daily_pool=defaultdict(lambda: defaultdict(list))
 # dates are either ranking dates, publication dates or observation dates, never mixed within a platform.
 def put(p,dt,title,url,value,rank,src):
  if not dt or dt not in keep_days or not safe(url) or not safe(src):return
  title=' '.join(title.split()).strip('# "')
  if len(title)<2 or not topic_key(title,p) or re.search(r'1[3456789]\d{9}',title):return
  rec=dict(dt=dt,title=title[:180],url=url,value=value,rank=rank,source=src)
  daily_pool[dt][p].append(rec)
  if dt in days:pool[p].append(rec)
 for dt in sorted(keep_days):
  folder=CACHE/dt
  if not folder.exists():continue
  for f in sorted(folder.glob('*.md')):
   if f.stem in PLAT:
    for line in daily_chart(f):put(PLAT[f.stem],*line)
  for f in sorted(folder.glob('*.html')):
   k=f.stem
   if k=='wxrank':
    soup=BeautifulSoup(f.read_text('utf8'),'html.parser')
    match=re.search(r'榜期\s*(\d{4}-\d\d-\d\d)',soup.get_text(' ',strip=True))
    if not match:continue
    src='https://justoneapi.com/zh/trends/wechat/'+dt
    for node in soup.select('li[data-rank]'):
     a=node.select_one('a[href]');title=node.select_one('bdi')
     if title and node['data-rank'].isdigit():put('公众号',match[1],title.get_text(' ',strip=True),a['href'] if a and safe(a['href']) else src,None,int(node['data-rank']),src)
   elif k=='douban':
    for title,url,v in json.loads(f.read_text('utf8')):put('豆瓣小组',dt,title,url,v,None,'https://www.douban.com/group/explore')
   elif k.startswith('v2'):
    for x in json.loads(f.read_text('utf8')):
     if x.get('reply')!=None:put('V2EX',dt,x['title'],x['url'],x['reply'],None,x['url'])
   elif k.startswith('wechat-video') or k=='baijiahao' or k.startswith('wechat'):
    slug='wechat-video' if k.startswith('wechat-video') else k.split('-')[0]
    p={'wechat-video':'视频号','baijiahao':'百家号','wechat':'公众号预览'}[slug]
    src=MOYU+slug+k[len(slug):].replace('-','/',1)
    for a in BeautifulSoup(f.read_text('utf8'),'html.parser').select('article'):
     if not a.h3:continue
     spans=[n.get_text(' ',strip=True) for n in a.select('span')]
     day=next((v for v in spans if re.fullmatch(r'20\d\d-\d\d-\d\d',v)),None)
     value=next((number(v) for v in spans if v.startswith('点赞' if p=='视频号' else '阅读')),None)
     if value:put(p,day,a.h3.get_text(' ',strip=True),src,value,None,src)
 # Supplement intermittent snapshots only with matching date and metric types.
 for x in read('boards.json',{}).get('items',{}).values():
  if x.get('p')==1 and x.get('like') and x.get('source'):put('视频号',x['date'],x['title'],x['source'],x['like'],None,x['source'])
  if x.get('trend') and x.get('heat'):put('抖音',x['date'],x['title'],x['url'],x['heat'],x.get('rank'),x['source'])
 for x in read('signals.json',{}).get('items',{}).values():
  p=x['p']
  if x.get('label')=='公开热榜' and x.get('heat') and p in ORDER:put(p,x['date'],x['title'],x['url'],x['heat'],x['rank'],x.get('source',x['url']))
  if p=='V2EX' and x.get('reply') and x.get('at'):put(p,x['at'][:10],x['title'],x['url'],x['reply'],None,x['url'])
  if p in ['公众号','百家号']:
   v=re.search(r'阅读\s*([\d,\.万w]+)',x.get('metric',''))
   if v and number(v[1]):put(p if p=='百家号' else '公众号预览',x.get('date'),x['title'],x['url'],number(v[1]),None,x['url'])
 aliases=read('week_aliases.json',{})
 def rank_board(p,raw_map):
  fallback=p=='公众号' and not raw_map[p]
  raw=raw_map['公众号预览'] if fallback else raw_map[p]
  unit,kind={'视频号':('点赞','发布样本'),'百家号':('阅读','发布样本'),'公众号':('阅读','发布样本') if fallback else ('榜位','文章榜期'),'腾讯新闻':('榜位','上榜日期'),'V2EX':('回复','采集快照'),'豆瓣小组':('喜欢','采集快照')}.get(p,('热度','上榜日期'))
  def priority(r):return (r.get('value') or 0,-(r.get('rank') or 999),r['dt'])
  topics=defaultdict(list)
  for x in raw:
   alias=aliases.get(p,{}).get(x['title'])
   key=alias or topic_key(x['title'],p)
   topics[key].append(x)
  items=[]
  for k,rows in topics.items():
   best=max(rows,key=priority).copy()
   best['days']=len(set(x['dt'] for x in rows))
   best['label']=aliases.get(p,{}).get(best['title'],k if k in ['晨间问候与祝福','三分钟新闻早餐'] else best['title'])
   if unit=='榜位':
    best['points']=round(sum(1/min(x['rank'] for x in rows if x['dt']==day) for day in set(x['dt'] for x in rows)),4)
   best['_dates']=sorted(set(x['dt'] for x in rows))
   items.append(best)
  def order(x):
   v,rank,dt=priority(x)
   return (v,x['days'],rank,dt) if unit!='榜位' else (x['points'],rank,dt)
  items.sort(key=order,reverse=True)
  dates=sorted(set(x['dt'] for x in raw))
  return dict(name=p,dates=dates,kind=kind,unit=unit,items=items,total=len(items))
 boards=[rank_board(p,pool) for p in ORDER]
 week=dict(start=days[0],end=last,days=days,boards=boards,at=log.get('at',''))
 if full:return week
 from combined import aggregate
 week['combined']=aggregate(week)
 for board in boards:
  board['items']=board['items'][:5]
  for item in board['items']:item.pop('_dates')
 saved_hist=read('daily_history.json',{})
 by_date={}
 all_dts=sorted((set(daily_pool.keys())|set(saved_hist.keys()))&keep_days,reverse=True)
 for dt in all_dts:
  prev_day=saved_hist.get(dt,{}) if isinstance(saved_hist.get(dt),dict) else {}
  day_map=dict(prev_day)
  if dt in daily_pool:
   for idx,p in enumerate(ORDER):
    b=rank_board(p,daily_pool[dt])
    if not b['items']:continue
    top5=b['items'][:5]
    for item in top5:item.pop('_dates',None)
    day_map[str(idx)]=dict(unit=b['unit'],kind=b['kind'],total=b['total'],items=top5)
  if day_map:by_date[dt]=day_map
 week['dailyDates']=list(by_date.keys())
 week['byDate']=by_date
 return week
if __name__=='__main__':
 w=pack()
 for b in w['boards']:
  print(b['name'],len(b['dates']),b['total'],' '.join(x['label'][:17]+' '+str(x['value'] or x['rank']) for x in b['items']))
