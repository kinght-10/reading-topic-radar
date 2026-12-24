"""Evidence for editorial ranking. Metrics from different platforms stay separate."""
from datetime import date
from math import log10
from scan import read

def evidence(x,video,asof):
    p=x['p']
    dt=x.get('date')
    rank=x.get('rank')
    base={'p':p,'date':dt,'url':x['url']}
    if video and not video.get('trend'):
        if not video.get('verified') or video.get('snapshot') or not video.get('fans'): return
        bili=video['p']==2
        n=video.get('view' if bili else 'like') or 0
        target=100000 if bili else 10000
        if n<target:return
        replies=video.get('reply') or 0
        # 1x, 10x, 100x the threshold. Replies reward discussion, not audience size.
        strength=44+min(36,24*log10(n/target))+min(16,5*log10(1+replies/10))
        base.update(fans=video['fans'],rounded=bool(video.get('fansRounded')),n=n,unit='播放' if bili else '赞',reply=replies)
    elif (x.get('label')=='公开热榜' or (video and video.get('trend'))) and rank and 1<=rank<=50 and x.get('heat'):
        strength=90 if rank<=3 else 80 if rank<=10 else 68 if rank<=20 else 54
        base.update(n=rank,unit='热榜',heat=x['heat'],url=x.get('source') or x['url'])
    elif x['kind'] in ['讨论帖','问答页','问题页','求助帖'] and (x.get('reply') or 0)>=30:
        strength=min(70,36+22*log10(x['reply']/30))
        base.update(n=x['reply'],unit='回复')
    else:return
    if dt:
        age=(date.fromisoformat(asof[:10])-date.fromisoformat(dt)).days
        if age<0 or age>=30:return
        strength*=2**(-age/14)
    else:
        # Unknown publication date. Do not label today's observation a fresh post.
        if (date.fromisoformat(asof[:10])-date.fromisoformat(x['at'][:10])).days>=7:return
        strength*=.55
    base['weight']=round(strength,3)
    return base

def attach(meta,rows,pool):
    ev={}
    supports=read('support.json',{})
    def include(ids):
        for k in ids:
            assert k in pool,k
            if k not in ev:
                signal=evidence(pool[k],rows.get(k),meta['inbox']['asof'])
                if signal:ev[k]=signal
    for q in meta['inbox']['questions']:
        refs=q.setdefault('heatRefs',q['refs'][:1])
        assert set(refs)<=set(q['refs']),q['id']
        include(refs)
    for r in meta['items']:
        r['heatRefs']=list(dict.fromkeys([r['id'],*supports.get(r['id'],[])]))
        include(r['heatRefs'])
    meta['evidence']=ev

