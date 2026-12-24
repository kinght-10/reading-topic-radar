"""Public listings for everyday questions. No logins, profiles or private content."""
from scan import ROOT, read,write,now
from bs4 import BeautifulSoup
from urllib.parse import urlsplit,urljoin
import requests, re, time, hashlib, concurrent.futures, urllib.robotparser
from datetime import timedelta
stamp=now().strftime('%Y-%m-%d %H:%M')
def digest(v):
    return hashlib.sha256(v.encode()).hexdigest()[:16]
def clean(t):
    return re.sub(r'\s+',' ',t.strip())[:175]
def clean_id(t):
    return re.sub(r'[\W_]+','',t).lower()
def safeurl(u):
    p=urlsplit(u)
    return p.scheme=='https' and p.hostname and not p.username and not any(c in u for c in '\r\n "<>')
def row(p,title,url,label,**kw):
    title=clean(title)
    if not safeurl(url) or len(title)<3:return
    return dict(p=p,title=title,url=url,label=label,at=stamp,**kw)
def v2(s,u,p,label):
    for a in s.select('a[href^="/t/"]'):
        m=re.match(r'/t/(\d+)',a['href'])
        title=a.get_text(' ',strip=True)
        if not m or len(title)<4 or title.isdigit() or not re.search(r'[\u4e00-\u9fff]',title):continue
        div=a.find_parent('div',class_='cell')
        tag=div.select_one('a.node') if div else None
        if tag and tag.text.strip() in ['推广','二手交易','酷工作']:continue
        replies=re.search(r'#reply(\d+)',a['href'])
        yield row(p,title,'https://www.v2ex.com/t/'+m[1],tag.text if tag else label,reply=int(replies[1]) if replies else None,kind='讨论帖')
def xin(s,u,p,label):
    for a in s.select('a[href]'):
        m=re.fullmatch(r'/qa/(\d+)(?:\?.*)?',a['href'])
        if not m:continue
        yield row(p,a.get_text(' ',strip=True),'https://www.xinli001.com/qa/'+m[1],label,kind='问答页')
def ok(t,u,p,label):
    d=re.search(r'读取于 (20\d\d-\d\d-\d\d)',t[:350])
    if not d:return
    for line in t.splitlines():
        m=re.match(r'^\| *(\d+) *\| *\[(.*?)\]\((https://[^ ]+?)\) *\| *([\d,]*) *\|',line)
        if not m:continue
        url=m[3]
        yield row(p,m[2],url,label,kind='问题页' if 'zhihu.com/question/' in url else '话题页',source=u[:-3]+'/'+d[1]+'/',date=d[1],dateKind='上榜',rank=int(m[1]),heat=int(m[4].replace(',','') or '0') or None)
def moyu(s,u,p,label):
    for i,a in enumerate(s.select('li article')):
        title=a.find('h3')
        if not title:continue
        spans=[x.get_text(strip=True) for x in a.select('span')]
        date=next((v for v in spans if re.fullmatch(r'20\d\d-\d\d-\d\d',v)),None)
        if not date:continue
        metric=' · '.join(x for x in spans if re.match(r'^(?:阅读|点赞|评论|收藏|回答|转发|分享)\s*[\d.,万w]+$',x))[:72]
        yield row(p,title.get_text(' ',strip=True),u,label,kind='榜单摘录',rank=i+1,date=date,dateKind='发布',metric=metric)
def feeds():
    online=['zhihu','xiaohongshu','weibo','baidu','tieba','toutiao']
    for slug,p in zip(online,['知乎','小红书','微博','百度','贴吧','今日头条']):
        yield 'https://okdata.online/zh/tools/hot-search/'+slug+'.md',p,'公开热榜',ok
    for slug,p in [('wechat','公众号'),('xiaohongshu','小红书'),('zhihu','知乎'),('kuaishou','快手'),('baijiahao','百家号')]:
        subs=[('','综合')]+([('/workplace','职场'),('/finance','财经'),('/education','成长'),('/lifestyle','生活'),('/health','健康')] if slug in ['wechat','xiaohongshu','zhihu'] else [])
        for sub,label in subs:
            yield 'https://www.moyudata.com/hot/'+slug+sub,p,label+'榜',moyu
    for slug,label in [('?tab=qna','问答'),('go/life','生活'),('go/career','职场'),('go/random','随想'),('?tab=all','综合')]:
        yield 'https://www.v2ex.com/'+slug,'V2EX',label,v2
    yield 'https://www.xinli001.com/qa','壹心理','心理问答',xin
def collect(group):
    results=[];log=[];session=requests.Session()
    session.headers['User-Agent']='ReadingTopics/1.0 (public listings)'
    base=urlsplit(group[0][0]).netloc;stop=''
    robots=urllib.robotparser.RobotFileParser()
    try:
        resp=session.get('https://'+base+'/robots.txt',timeout=9)
        if resp.status_code!=404:resp.raise_for_status()
        robots.parse(resp.text.splitlines() if resp.ok else [])
    except Exception as e:stop='规则页访问失败 '+str(e)[:90]
    for u,p,label,parse in group:
        stat=dict(p=p,label=label,url=u,n=0)
        log.append(stat)
        if stop or not robots.can_fetch('ReadingTopics',u):
            stat['error']=stop or '路径不可读取';continue
        try:
            time.sleep(1.05)
            resp=session.get(u,timeout=(5,12))
            if resp.status_code in (401,403,412,418,429):stop='访问受限 '+str(resp.status_code)
            resp.raise_for_status()
            t=resp.content.decode('utf8','replace')
            if 'signin' in resp.url or 'captcha' in resp.url or '登录 - ' in t[:240]:
                stop='需要登录或验证';stat['error']=stop;continue
            content=t if parse==ok else BeautifulSoup(t,'html.parser')
            entries=[x for x in parse(content,u,p,label) if x]
            if not entries:stat['error']='没有可读条目'
            stat['n']=len(entries);results+=entries
        except Exception as e:stat['error']=str(e)[:110]
    return results,log
def run():
    db=read('signals.json',{'items':{},'runs':[]});groups={}
    for task in feeds():groups.setdefault(urlsplit(task[0]).netloc,[]).append(task)
    current=dict(at=stamp,logs=[],new=0,seen=[])
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for rows,log in ex.map(collect,groups.values()):
            current['logs']+=log
            for r in rows:
                key=r['url'] if r['kind'] in ['问答页','问题页','讨论帖'] else clean_id(r['title'])
                k='sig-'+digest(r['p']+'|'+key)
                if k in current['seen']:continue
                current['seen'].append(k)
                old=db['items'].get(k)
                if not old:current['new']+=1
                r['first']=old['first'] if old else stamp
                r['days']=sorted(set((old or {}).get('days',[])+[stamp[:10]]))[-30:]
                db['items'][k]=r
    db['runs']=db['runs'][-44:]+[current];write('signals.json',db)
    print(stamp,len(current['seen']),'new',current['new'])
    for x in current['logs']:print(x['p'],x['label'],x['n'],x.get('error',''))
if __name__=='__main__': run()
