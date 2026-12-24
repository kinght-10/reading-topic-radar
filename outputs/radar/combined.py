"""Cross-platform ranking from the full weekly pool. Suggestions never publish automatically."""
import re,sys,unicodedata
from collections import defaultdict
from scan import read
from discover import clean_id

def norm(s):
    return clean_id(unicodedata.normalize('NFKC',s))

def titles(x):
    return {norm(s) for s in (x['title'],x['label']) if norm(s)}

def aggregate(week,topics=None):
    if topics is None:topics=read('cross_topics.json',{})
    lookup={}
    for key,t in topics.items():
        assert re.fullmatch('[a-z0-9-]+',key) and t['name'] and t['refs'],key
        qs=t['questions']
        assert len(qs)>=3 and len({q['question'].strip() for q in qs})==len(qs)==len({q['label'].strip() for q in qs}),key
        for q in qs:
            assert q['label'].strip() and q['question'].endswith('？') and q['plan'].strip() and bool(q.get('book'))==bool(q.get('angle')),key
        for platform,anchors in t['refs'].items():
            for title in anchors:
                token=(platform,norm(title))
                assert token[1] and lookup.setdefault(token,key)==key,token
    found=defaultdict(dict)
    for b in week['boards']:
        p=b['name']
        for i,x in enumerate(b['items'],1):
            keys={lookup[p,z] for z in titles(x) if (p,z) in lookup}
            if not keys:continue
            assert len(keys)==1,(p,x['title'],keys)
            key=next(iter(keys))
            if p not in found[key]:
                # The board is already in descending weekly order.
                found[key][p]=dict(platform=p,position=i,total=b['total'],unit=b['unit'],kind=b['kind'],
                    dt=x['dt'],source=x['source'],url=x['url'],title=x['title'],value=x['value'],rank=x['rank'],
                    score=10 if b['total']==1 else round(4+6*(b['total']-i)/max(1,b['total']-1),2),dates=[])
            e=found[key][p]
            e['dates']=sorted(set(e['dates']).union(x['_dates']))
    result=[]
    for key,by_platform in found.items():
        if len(by_platform)<2:continue
        t=topics[key]
        dates=sorted({d for s in by_platform.values() for d in s['dates']})
        sources=sorted(by_platform.values(),key=lambda e:-e['score'])
        score=round(sum(s['score'] for s in sources)+len(dates),2)
        result.append(dict(id=key,name=t['name'],questions=t['questions'],
            score=score,dates=dates,sources=sources))
    result.sort(key=lambda v:(v['score'],len(v['sources']),len(v['dates']),v['dates'][-1]),reverse=True)
    for n,v in enumerate(result,1):v['position']=n
    return result

def review(week):
    """Find repeated title fragments for manual event matching across platforms."""
    clusters=defaultdict(dict)
    refs=read('cross_topics.json',{})
    assigned={(p,norm(t)) for d in refs.values() for p,ts in d['refs'].items() for t in ts}
    for b in week['boards']:
        p=b['name']
        for i,x in enumerate(b['items'],1):
            if any((p,t) in assigned for t in titles(x)):continue
            z=norm(x['title'])
            for n in (4,6,9):
                for start in range(len(z)-n+1):
                    word=z[start:start+n]
                    if word.isdigit():continue
                    clusters[word].setdefault(p,(i,x['title'][:40]))
    seen=set()
    for token,by_p in sorted(clusters.items(),key=lambda kv:(-len(kv[1]),-len(kv[0]),min(x[0] for x in kv[1].values()))):
        if len(by_p)<2:break
        ids=tuple((p,r[0]) for p,r in by_p.items())
        if ids in seen:continue
        print(token,' | '.join(f'{p}#{i} {t}' for p,(i,t) in by_p.items()))
        seen.add(ids)
if __name__=='__main__':
    from weekly import pack
    w=pack(full=True)
    if '--review' in sys.argv:review(w)
    elif '--list' in sys.argv:
        for b in w['boards']:
            for i,x in enumerate(b['items'],1):print(b['name'],i,x['title'])
    else:
        for v in aggregate(w):print(v['position'],v['score'],v['name'],len(v['sources']),' / '.join(q['question'] for q in v['questions']))

