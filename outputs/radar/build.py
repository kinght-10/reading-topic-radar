"""Build the offline page. Only curated ideas are included."""
from scan import *
from urllib.parse import urlsplit
def stamp(ts):return datetime.fromtimestamp(ts,TZ).strftime('%Y-%m-%d %H:%M')
def pool():
    data=read('data.json',{'videos':{},'logs':[]})
    boards=read('boards.json',{'items':{},'logs':[]})
    rows=boards['items']
    for k,r in read('verified.json',{}).items():
        x=rows.setdefault(k,{'id':k})
        if x.get('board'):
            x['boardDate']=x['date'];x['board']=False
            x['boardView']=x.pop('view',None)
        x.update(r,verified=True)
    for k,r in data['videos'].items():
        x={f:r.get(f) for f in ('title','author','fans','view','like','favorite','reply','share','history')}
        x.update(p=2,id=k,date=stamp(r['pub'])[:10],at=stamp(r['at']),first=stamp(r['first']),url='https://www.bilibili.com/video/'+k+'/',verified=True)
        rows[k]=x
    return rows,data['logs'],boards['logs']
def validurl(url):
    u=urlsplit(url)
    return u.scheme=='https' and u.hostname in ('www.douyin.com','www.bilibili.com','www.moyudata.com','okdata.online','aihotrod.tech','channels.weixin.qq.com','www.youwant.cn','youwant.cn')
def build():
    rows,bl,dl=pool();ideas=read('ideas.json',{})
    # Aggregate the detailed scan topics for display without changing saved IDs.
    groups=read('groups.json',{})
    fields=list(topics)
    assert groups and all(groups.values())
    assert sorted(n for ids in groups.values() for n in ids)==list(range(len(fields))), '请核对 groups.json 的主题编号'
    group_of={n:i for i,ids in enumerate(groups.values()) for n in ids}
    selected=[]
    dates=read('dates.json',{})
    for k,idea in ideas.items():
        r=rows[k]
        assert re.fullmatch(r'[a-zA-Z0-9_-]+',k)
        r['picked']=dates.setdefault(k, max(x['at'] for x in rows.values())[:10])
        labels=idea[0] if isinstance(idea[0],list) else [idea[0]]
        assert len(idea)==6 and labels and all(type(n)==int and 0<=n<len(topics) for n in labels) and len(set(labels))==len(labels) and all(idea[1:]),k
        for f in ('url','source'):
            if r.get(f):assert validurl(r[f]),r[f]
        assert r.get('source') or r.get('url'),k
        cats=list(dict.fromkeys(group_of[n] for n in labels))
        r.update(cat=cats[0],cats=cats,keywords=[fields[n] for n in labels],headline=idea[1],book=idea[2],hook=idea[3],why=idea[4],angle=idea[5])
        selected.append(r)
    times=[x['at'] for x in rows.values()]
    asof=max(times)
    stats=[]
    for p in range(3):
        rs=[r for r in rows.values() if r['p']==p]
        latest=max((r['at'] for r in rs),default='—')
        stats.append([len(rs),latest])
    meta={'topics':list(groups),'at':asof,'stats':stats,'size':len(rows),'bError':bl[-1].get('reason') if bl else None,'failed':len(dl[-1]['failed']) if dl else 0,'items':selected}
    from questions import pack
    pack(rows,meta)
    from weekly import pack as pack_week
    meta['week']=pack_week()
    if not any(b['items'] for b in meta['week']['boards']):
        raise ValueError('本周缺少有效榜单，保留原网页')
    meta['analysis']=read('analysis.json',[])
    assert isinstance(meta['analysis'],list), 'analysis.json 须为列表'
    print('周榜',meta['week']['start'],meta['week']['end'],sum(len(b['items']) for b in meta['week']['boards']))
    print('综合榜',len(meta['week']['combined']),'选题分析',len(meta['analysis']))
    s=(ROOT/'page.html').read_text('utf-8-sig')
    s=s.replace('</style>',(ROOT/'inbox.css').read_text('utf-8-sig')+(ROOT/'week.css').read_text('utf-8-sig')+(ROOT/'combined.css').read_text('utf-8-sig')+(ROOT/'analysis.css').read_text('utf-8-sig')+(ROOT/'datepicker.css').read_text('utf-8-sig')+'</style>')
    js='\n'.join((ROOT/file).read_text('utf-8-sig') for file in ['heat.js','datepicker.js','app.js','combined.js','week.js','analysis.js','inbox.js'])
    page=s.replace('</script>',js+'</script>').replace('/*DATA*/',json.dumps(meta,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
    assert '/*DATA*/' in s and len(selected)>0
    out=ROOT.parent/'读书选题雷达.html'
    tmp=out.with_suffix('.tmp');tmp.write_text(page,'utf8');tmp.replace(out)
    web_index=ROOT.parent.parent/'index.html'
    tmp_idx=web_index.with_suffix('.tmp');tmp_idx.write_text(page,'utf8');tmp_idx.replace(web_index)
    write('dates.json',dates)
    if meta['week'].get('byDate'):
        write('daily_history.json',meta['week']['byDate'])
    print('最新采集',asof,'素材库',stats,'选题',len(selected))
def review():
    rows,_,_=pool()
    ideas=read('ideas.json',{})
    from heat import evidence
    from questions import assemble
    collected,_=assemble(rows)
    today=now().date().isoformat()
    def priority(k):
        r=rows[k]
        ev=evidence(collected[k],r,today)
        if ev and ev.get('fans',1000)>=1000:return (0,-ev['weight'],r['p'])
        # Pending original checks remain visible for editorial review.
        return (1,r['p'],-(r.get('like') or r.get('view') or 0))
    pending_verify=[]
    for k in sorted(rows,key=priority):
        r=rows[k]
        if k in ideas or r['date']<str(now().date()-timedelta(days=30)):continue
        is_hot=priority(k)[0]==0
        print('热度候选' if is_hot else '其他',k,r['date'],r.get('label','B站'),'粉丝',r.get('fans'),'热度' if r.get('trend') else '播放' if r['p']==2 else '赞',r.get('heat') if r.get('trend') else r.get('view') if r['p']==2 else r.get('like'),'评论',r.get('reply'),r['title'][:62])
        if not is_hot and not r.get('trend') and r['p'] in (0,1) and ((r.get('like') or 0)>=5000 or (r.get('view') or 0)>=100000):
            pending_verify.append(r)
    if pending_verify:
        pending_verify.sort(key=lambda x:(x.get('like') or 0, x.get('view') or 0, x['date']),reverse=True)
        print('\n=== 待核实抖音/视频号高潜 Top 5 抽核清单 ===')
        for r in pending_verify[:5]:
            p_name='抖音' if r['p']==0 else '视频号'
            print(p_name,r['id'],r['date'],r.get('label',''),'赞',r.get('like'),'播',r.get('view'),'粉',r.get('fans'),r['title'][:52],r.get('url') or r.get('source',''))
if __name__=='__main__':
    if '--review' in sys.argv:review()
    else:build()

