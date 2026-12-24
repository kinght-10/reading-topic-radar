"""Combine actual posts, question lists and public charts while preserving provenance."""
from scan import read,write,now,ROOT
from discover import clean_id,safeurl
from collections import Counter
from datetime import date,timedelta
import re,sys
P=['抖音','视频号','B 站']
from language import ask,stuck
def assemble(rows):
    raw=read('signals.json',{'items':{},'runs':[]})
    allrows=dict(raw['items'])
    allrows.update(read('extra.json',{}))
    for k,x in rows.items():
        r=dict(p=P[x['p']],at=x['at'],first=x.get('first',x['at']),date=x['date'],title=x['title'],url=x.get('url') or x.get('source'),kind=('话题页' if x.get('trend') else '作品页') if x.get('url') else '榜单摘录',dateKind='上榜' if x.get('board') else '发布',label=x.get('label','作品'))
        if x.get('url') and x.get('source'):r['source']=x['source']
        for f in ['view','like','reply','heat','rank']:
            if x.get(f) is not None:r[f]=x[f]
        allrows[k]=r
    for k,r in allrows.items():
        assert re.fullmatch('[a-zA-Z0-9_-]+',k),k
        assert safeurl(r['url']) and (not r.get('source') or safeurl(r['source'])),k
        if r.get('snapshot'):r['kind']='榜单快照'
        r['id']=k
        r['flag']='提问' if ask.search(r['title']) else '困境' if stuck.search(r['title']) else '其他'
        r['first']=r.get('first',r['at'])[:10]
        r['at']=r['at'][:16]
    return allrows,raw['runs'][-1] if raw['runs'] else {}
def review(rows,all_signals=False):
    pool,_=assemble(rows)
    prev=read('questions.json',{})
    used=set(k for q in prev.values() for k in q['refs'])
    for i,(k,r) in enumerate(pool.items()):
        if not all_signals and (k in used or (r['at'][:10]<str(now().date()-timedelta(days=6)))):continue
        print(i,r['p'],r['flag'],k,r.get('date','—'),r['title'][:80])
def pack(rows,meta):
    pool,_=assemble(rows)
    topics=read('questions.json',{});seen=set();refs=set()
    for k,r in topics.items():
        assert re.fullmatch('[a-zA-Z0-9_-]+',k),k
        assert r['q'].endswith('？') and clean_id(r['q']) not in seen,k
        seen.add(clean_id(r['q']))
        assert r['type'] in ['原帖提问','困境提炼','热点延伸'] and all(r[x] for x in ['scene','need','plan','cat','refs']),k
        assert all(i in pool for i in r['refs']) and len(set(r['refs']))==len(r['refs']),k
        if r['type']=='原帖提问':assert pool[r['refs'][0]]['kind'] in ['问题页','问答页','讨论帖','求助帖'],k
        date.fromisoformat(r['added'])
        refs.update(r['refs']);r['id']=k
    latest=max(r['at'] for r in pool.values());cutoff=str(date.fromisoformat(latest[:10])-timedelta(days=29))
    feed=[v for k,v in pool.items() if k in refs or v['at'][:10]>=cutoff]
    count=Counter(r['p'] for r in feed if r['at'].startswith(latest[:10]))
    print('问题',len(topics),'来源',len(count),dict(count),'近30日线索',len(feed),'提问或困境措辞',sum(x['flag']!='其他' for x in feed))
    # Only export the references needed by curated questions.
    sources={k:{f:v[f] for f in ('p','kind','label','url','source') if f in v} for k,v in pool.items() if k in refs}
    meta['inbox']=dict(asof=latest,sources=sources,questions=list(topics.values()))
    from heat import attach
    attach(meta,rows,pool)
if __name__=='__main__':
    from build import pool
    review(pool()[0],'--all' in sys.argv)
