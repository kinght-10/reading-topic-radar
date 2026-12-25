"""Cache public chart snapshots separately from editorial data."""
from pathlib import Path
from datetime import timedelta
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor
import requests, urllib.robotparser, time
from scan import ROOT,now
import re,json
from bs4 import BeautifulSoup
BASE='https://okdata.online/zh/tools/hot-search/'
MOYU='https://www.moyudata.com/hot/'
PLAT={'douyin':'抖音','bilibili':'B 站','xiaohongshu':'小红书','zhihu':'知乎','weibo':'微博','baidu':'百度','toutiao':'今日头条','kuaishou':'快手','tieba':'贴吧','tencent':'腾讯新闻'}
STAMP=now().strftime('%Y-%m-%d %H:%M')
TODAY=now().date()
CACHE=ROOT/'weekly_cache'
def requests_for(source):
 if source=='articles':
  for day in range(7):
   dt=str(TODAY-timedelta(days=day))
   yield 'https://justoneapi.com/zh/trends/wechat/'+dt,'wxrank',dt
 elif source=='douban':
  yield 'https://www.douban.com/group/explore','douban',str(TODAY)
 elif source=='community':
  for suffix,key in [('?tab=hot','v2hot'),('go/life','v2life'),('go/career','v2work'),('go/random','v2chat'),('?tab=qna','v2ask')]:
   yield 'https://www.v2ex.com/'+suffix,key,str(TODAY)
 elif source=='daily':
  for day in range(7):
   dt=str(TODAY-timedelta(days=day))
   for slug in PLAT:
    yield BASE+slug+('/'+dt if day else '')+'.md',slug,dt
 else:
  for sub in ['','/workplace','/education','/finance','/lifestyle','/health','/creator','/ai-tech','/entertainment','/food','/auto']:
   for slug in ['wechat-video','wechat','baijiahao']:
    if sub and (slug=='baijiahao' or (slug=='wechat' and sub in ['/creator','/ai-tech','/entertainment','/food','/auto'])):continue
    yield MOYU+slug+sub,slug+sub.replace('/','-'),str(TODAY)

def groups(body):
 data=[]
 for node in BeautifulSoup(body,'html.parser').select('.channel-item'):
  a=node.select_one('h3 a[href]')
  n=node.select_one('.likes')
  if a and n and re.match(r'https://www.douban.com/group/topic/\d+/',a['href']):
   likes=re.search(r'[\d,]+',n.get_text(strip=True))
   if likes:data.append([a.get_text(' ',strip=True),a['href'].split('?')[0],int(likes[0].replace(',',''))])
 if not data:raise ValueError('empty douban')
 return json.dumps(data,ensure_ascii=False)
def fetch(source):
 base=next(requests_for(source))[0]
 session=requests.Session()
 session.headers['User-Agent']='ReadingTopics/1.0 (public listings)'
 robots=urllib.robotparser.RobotFileParser()
 errors=[];n=0
 try:
  robot=session.get('https://'+urlsplit(base).hostname+'/robots.txt',timeout=10)
  if robot.status_code!=404:robot.raise_for_status()
  robots.parse(robot.text.splitlines() if robot.ok else [])
 except Exception as exc:return dict(ok=0,errors=[str(exc)[:120]])
 for url,key,dt in requests_for(source):
  target=CACHE/dt/(key+('.md' if source=='daily' else '.html'))
  miss=CACHE/dt/(key+'.miss')
  if dt!=str(TODAY) and miss.exists():continue
  if target.exists() and dt!=str(TODAY) and (source=='articles' or target.read_text('utf8').startswith('# 20')):continue
  if not robots.can_fetch('ReadingTopics',url):
   errors.append((key,dt,'robots'));continue
  try:
   time.sleep(1.02)
   r=session.get(url,timeout=(5,12))
   if r.status_code==404 and dt!=str(TODAY):
    miss.parent.mkdir(parents=True,exist_ok=True);miss.write_text('404','utf8')
    errors.append((key,dt,'404-cached'));continue
   if r.status_code in (401,403,412,418,429) or re.search(r'captcha|signin|/login',r.url):
    errors.append((key,dt,'blocked'));break
   r.raise_for_status()
   body=r.content.decode('utf8','replace')
   if re.search('安全验证|登录后访问|请完成验证',body[:500]):
    errors.append((key,dt,'verification'));break
   if source=='daily':
    if not re.search(r'^\|\s*1\s*\|',body,re.M):raise ValueError('empty daily')
   elif source=='douban':
    body=groups(body)
   elif source=='articles':
    article=BeautifulSoup(body,'html.parser').article
    if not article or not article.select('li[data-rank]'):raise ValueError('missing article')
    body=str(article)
   elif source=='community':
    from discover import v2
    records=[item for item in v2(BeautifulSoup(body,'html.parser'),url,'V2EX',key) if item]
    if not records:raise ValueError('no topics')
    body=json.dumps(records,ensure_ascii=False)
   else:
    articles=BeautifulSoup(body,'html.parser').select('li article')
    if not articles:raise ValueError('empty category')
    body='\n'.join(map(str,articles))
   target.parent.mkdir(parents=True,exist_ok=True)
   tmp=target.with_suffix('.part');tmp.write_text(body,'utf8');tmp.replace(target)
   n+=1
  except Exception as exc:errors.append((key,dt,str(exc)[:96]))
 return dict(ok=n,errors=errors)
def prune_cache(keep_days=21):
 import shutil
 cutoff=str(TODAY-timedelta(days=keep_days))
 if not CACHE.exists():return
 for entry in CACHE.iterdir():
  if entry.is_dir() and re.fullmatch(r'20\d\d-\d\d-\d\d',entry.name) and entry.name<cutoff:
   shutil.rmtree(entry,ignore_errors=True)
def run():
 CACHE.mkdir(exist_ok=True)
 with ThreadPoolExecutor(4) as ex:logs=dict(zip(['daily','category','articles','community','douban'],ex.map(fetch,['daily','category','articles','community','douban'])))
 ok=sum(result['ok'] for result in logs.values())
 logs['at']=STAMP
 target=CACHE/('last.json' if ok else 'failed.json')
 tmp=target.with_suffix('.tmp')
 tmp.write_text(json.dumps(logs,ensure_ascii=False,indent=1),'utf8')
 tmp.replace(target)
 prune_cache()
 if not ok:raise RuntimeError('周榜未能获取数据，保留上一轮有效日期')
 print(logs)
if __name__=='__main__':run()
