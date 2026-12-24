"""Read public Douyin and Channels rankings without requiring credentials."""
from scan import read,write,now,TZ
from datetime import timedelta
import re,requests,time,hashlib,argparse
from bs4 import BeautifulSoup
s=requests.Session()
def get(url):
    time.sleep(.8)
    r=s.get(url,timeout=13)
    r.raise_for_status()
    return r.content.decode('utf-8')
def num(t):
    m=re.search(r'(\d+(?:\.\d+)?)([w万亿]?)',t.replace(',',''))
    return round(float(m[1])*{'':1,'万':10000,'w':10000,'亿':100000000}[m[2]]) if m else None
def gather(days):
    db=read('boards.json',{'items':{},'logs':[]})
    items=db['items']; day=now().date();stamp=now().strftime('%Y-%m-%d %H:%M')
    log=dict(time=stamp,seen=[],ok={},failed={})
    db['logs']=db['logs'][-60:]+[log]
    def store(r):
        k=r['id'];r['at']=stamp
        r['first']=items.get(k,{}).get('first',stamp)
        items[k]=r
        if k not in log['seen']:log['seen'].append(k)
    def run(url,func,*args):
        try:
            n=func(get(url),*args)
            if not n:raise ValueError('未解析到榜单条目')
            log['ok'][url]=n
        except Exception as e:log['failed'][url]=str(e)[:110]
        write('boards.json',db)
    def okrows(text,board,date):
        d=re.search(r'20\d\d-\d\d-\d\d',text[:310])
        if not d and not date:return 0
        dt=date or d[0];n=0
        for l in text.splitlines():
            m=re.search(r'^\|\s*(\d+) *\| *\[(.*?)\]\((https://www.douyin.com/(?:video|note)/(\d+))\) *\| *([\d,]+) *\|',l)
            if not m:continue
            k='dy'+m[4]
            if k in items and (dt<items[k]['date'] or (items[k].get('low') and board!='low-fan')):n+=1;continue
            store(dict(id=k,p=0,title=m[2][:105],url=m[3],date=dt,view=num(m[5]),source='https://okdata.online/zh/tools/hot-search/douyin/videos-'+board+'/'+dt+'/',rank=int(m[1]),label={'low-fan':'低粉爆款榜','high-like':'高点赞率榜','high-follow':'高涨粉率榜','high-completion':'高完播率榜'}[board],low=board=='low-fan',board=True))
            n+=1
        return n
    def moyu(text,u,p,category):
        soup=BeautifulSoup(text,'html.parser');n=0
        for i,a in enumerate(soup.select('li article')):
            if not a.h3:continue
            vals=[v.get_text(strip=True) for v in a.select('span')]
            def field(name):return next((v[len(name):].strip() for v in vals if v.startswith(name)), '')
            author=field('作者：');date=next((v for v in vals if re.fullmatch(r'20\d\d-\d\d-\d\d',v)),None)
            if not author or not date:continue
            title=a.h3.get_text(strip=True).strip('"')
            k=['dm','wx'][p]+hashlib.sha1((author+title+date).encode()).hexdigest()[:10]
            n+=1
            if k in log['seen']:continue
            store(dict(id=k,p=p,title=title[:120],author=author,date=date,source=u,label=category+'榜',rank=i+1,fans=num(field('粉丝')),like=num(field('点赞')),favorite=num(field('收藏')),reply=num(field('评论')),approx=True))
        return n
    def trendrows(text,base,label):
        match=re.search(r'20\d\d-\d\d-\d\d',text[:300])
        if not match:return 0
        n=0
        for line in text.splitlines():
            m=re.search(r'^\|\s*(\d+) *\| *\[(.*?)\]\((https://www.douyin.com/search/[^)]+)\) *\| *([\d,]*) *\|',line)
            if not m:continue
            k='hot'+hashlib.sha1(m[2].encode()).hexdigest()[:10]
            store(dict(id=k,p=0,title=m[2],date=match[0],url=m[3],source=base+'/'+match[0]+'/',rank=int(m[1]),heat=num(m[4]),label=label,board=True,trend=True))
            n+=1
        return n
    base='https://okdata.online/zh/tools/hot-search/douyin'
    run(base+'.md',trendrows,base,'热搜榜')
    for b in ['low-fan','high-like','high-follow','high-completion']:
        base='https://okdata.online/zh/tools/hot-search/douyin/videos-'+b
        for i in range(days if b=='low-fan' else 1):
            dt=str(day-timedelta(days=i)) if i else ''
            if i>1 and any(r['date']==dt and r.get('low') for r in items.values()):continue
            run(base+('/'+dt if dt else '')+'.md',okrows,b,dt)
    for p,base in enumerate(['douyin','wechat-video']):
        for sub,label in [('','热门'),('/workplace','职场管理'),('/finance','财经商业'),('/education','教育成长'),('/lifestyle','生活'),('/creator','自媒体'),('/ai-tech','科技'),('/health','健康'),('/entertainment','娱乐'),('/food','饮食'),('/auto','出行')]:
            u='https://www.moyudata.com/hot/'+base+sub
            run(u,moyu,u,p,label)
    print(stamp,'本轮去重',len(log['seen']),'失败',log['failed'])
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--days',type=int,default=2)
    gather(p.parse_args().days)

