# coding: utf-8
"""Small, incremental scanner for public Bilibili video detail pages. Python 3.11."""
import argparse, json, math, re, time, random, sys, urllib.robotparser
from pathlib import Path
from datetime import datetime, timedelta, timezone
import requests
from language import ask, stuck

ROOT = Path(__file__).resolve().parent
TZ = timezone(timedelta(hours=8))
QUEUE_LIMIT = 2500


def now():
    return datetime.now(TZ)


def read(name, default):
    p = ROOT / name
    return json.loads(p.read_text('utf-8-sig')) if p.exists() else default


def write(name, data):
    p = ROOT / name
    tmp = p.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), 'utf8')
    tmp.replace(p)


topics = read('topics.json', {})
patterns = list(topics.values())
assert len(patterns) >= 3
books = '读书|书单|读完|这本书|《|好书|拆书|讲书|精读|书籍|书评|读懂|新书'
bad = '真题|题库|英语口语|练听力|全集免费|完整版网盘|短剧|动漫|爽文|小说推文|股票代码|涨停|妖股|短线|赛道股|牛股|复盘大盘|荐股|币圈|炒股|股票推荐|[0-9]月[0-9]+日复盘|塔罗|星座|玄学|桃花运|游戏实况|赛季|直播回放'
rx = [re.compile(p, re.I) for p in patterns]


def classify(t, extra='', fallback=None):
    if re.search(bad, t):
        return None
    scores = [(3 if r.search(t) else 0) + len(set(r.findall(t))) + bool(r.search(extra)) for r in rx]
    if max(scores):
        return max(range(len(scores)), key=lambda j: (scores[j], j >= 3, j))
    return fallback if re.search(books, t) else None


def unpack(html, vid):
    state = json.JSONDecoder().raw_decode(re.split(r'window\.__INITIAL_STATE__\s*=\s*', html, maxsplit=1)[1].lstrip())[0]
    v = state['videoData']
    up = state['upData']
    st = v['stat']
    if v['bvid'] != vid or str(up['mid']) != str(v['owner']['mid']):
        raise ValueError('author or video mismatch')
    tags = ' '.join(i.get('tag_name', '') for i in (state.get('tags') or []))
    rec = dict(
        id=vid, title=v['title'], author=up['name'], mid=str(up['mid']),
        fans=up.get('fans'), aid=v['aid'], pub=v['pubdate'],
        at=int(now().timestamp()), tags=tags, duration=v['duration'],
    )
    for k in ['view', 'like', 'favorite', 'reply', 'share', 'coin']:
        rec[k] = st.get(k) if type(st.get(k)) == int and st[k] >= 0 else None
    if type(rec['fans']) != int or rec['fans'] < 0:
        rec['fans'] = None
    return rec, state.get('related') or []


def prune_queue(queue, videos, limit=QUEUE_LIMIT):
    """Keep seeds + top high-potential candidates; drop scanned or dead items."""
    cleaned = {}
    candidates = []
    peak = max([x.get('aid', 0) for x in queue.values()] + [0])
    for k, x in queue.items():
        if k in videos or not re.fullmatch('BV[a-zA-Z0-9]{10}', k):
            continue
        if x.get('seed'):
            cleaned[k] = x
            continue
        if x.get('fails', 0) >= 2:
            continue
        t = x.get('title', '')
        rank = min(0, (x.get('aid', 0) - peak) / 1e11)
        inquiry = bool(ask.search(t) or stuck.search(t))
        pri = max(-14, rank) * 1.3 + 2.4 * math.log10(max(1, x.get('view', 1))) + (3.2 if inquiry else 0) + (0.8 if re.search(books, t) else 0)
        candidates.append((pri, k, x))
    candidates.sort(key=lambda item: item[0], reverse=True)
    for _, k, x in candidates[:limit]:
        cleaned[k] = x
    return cleaned


def scan(limit, days, delay):
    db = read('data.json', {'videos': {}, 'logs': []})
    videos = db['videos']
    # Migrate legacy embedded queue out of data.json into standalone queue.json
    legacy_queue = db.pop('queue', None)
    queue = read('queue.json', {})
    if isinstance(legacy_queue, dict) and legacy_queue:
        for k, v in legacy_queue.items():
            queue.setdefault(k, v)
    start = int(now().timestamp())
    today = now().strftime('%Y-%m-%d')
    seeds = read('seeds.json', {})
    for k, c in seeds.items():
        if k not in videos and re.fullmatch('BV[a-zA-Z0-9]{10}', k):
            queue[k] = dict(cat=c, seed=True)
    for x in queue.values():
        if not x.get('seed'):
            guess = classify(x['title'])
            x['cat'] = guess if guess is not None else -1
    s = requests.Session()
    s.headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    log = dict(at=start, ok=0, failed=0, added=0, reason='', seen=[])
    db['logs'] = db['logs'][-99:] + [log]

    def save(prune=False):
        nonlocal queue
        if prune:
            queue = prune_queue(queue, videos)
        write('data.json', db)
        write('queue.json', queue)

    try:
        robots = urllib.robotparser.RobotFileParser()
        res = s.get('https://www.bilibili.com/robots.txt', timeout=12)
        res.raise_for_status()
        robots.parse(res.text.splitlines())
        if 'User-agent:' not in res.text:
            raise ValueError('robots unavailable')
        nerr = 0
        visited = set()
        authors = set()
        refresh = []
        for k, r in videos.items():
            elapsed = start - r['at']
            age = start - r['pub']
            if elapsed > 36000 and age < days * 86400 and (r.get('fans') or 0) >= 1000 and (r['view'] or 0) > 3000:
                refresh.append(k)
        refresh.sort(key=lambda k: (videos[k]['at'] // 86400, -(videos[k]['view'] or 0), -(videos[k].get('reply') or 0)))
        refresh = refresh[:max(1, limit // 4)]
        turn = sum(l.get('added', 0) for l in db['logs'][:-1])
        for i in range(limit):
            def score(pair):
                k, x = pair
                if x.get('seed'):
                    return 100
                rank = min(0, (x['aid'] - peak) / 1e11)
                t = x['title']
                inquiry = bool(ask.search(t) or stuck.search(t))
                if turn // (len(patterns) + 1) % 2 == 1:
                    return 7 * inquiry + max(-12, rank) * .7 + random.random() * 2
                return max(-14, rank) * 1.3 + 2.6 * math.log10(max(1, x['view'])) + .6 * bool(re.search(books, t)) + random.random() * .9

            if refresh and i % 4 == 0:
                vid = refresh.pop(0)
                c = videos[vid]['cat']
            else:
                peak = max([x.get('aid', 0) for x in queue.values()] + [0])
                opts = [
                    (k, x) for k, x in queue.items()
                    if k not in visited and k not in videos and x.get('mid') not in authors
                    and x.get('retry', 0) <= start and x.get('fails', 0) < 2
                    and re.fullmatch('BV[a-zA-Z0-9]{10}', k)
                ]
                if not opts:
                    if refresh:
                        continue
                    break
                slot = turn % (len(patterns) + 1)
                turn += 1
                seeds_due = [p for p in opts if p[1].get('seed')]
                lane = [p for p in opts if p[1]['cat'] == slot] if slot < len(patterns) else opts
                vid, x = max(seeds_due or lane or opts, key=score)
                c = x['cat']
            url = 'https://www.bilibili.com/video/' + vid + '/'
            if not robots.can_fetch('*', url):
                log['reason'] = 'robots'
                break
            visited.add(vid)
            time.sleep(delay + random.random() * .5)
            try:
                res = s.get(url, timeout=(6, 12), allow_redirects=False)
                if res.status_code in (403, 412, 429):
                    log['reason'] = 'HTTP ' + str(res.status_code)
                    log['failed'] += 1
                    break
                res.raise_for_status()
                r, related = unpack(res.content.decode('utf8'), vid)
                r['cat'] = classify(r['title'], r['tags'], c)
                previous = videos.get(vid)
                if previous:
                    r['first'] = previous['first']
                    history = previous.get('history', {})
                else:
                    r['first'] = r['at']
                    log['added'] += 1
                    history = {}
                if r['view'] is not None:
                    history[today] = r['view']
                r['history'] = dict(list(history.items())[-32:])
                videos[vid] = r
                queue.pop(vid, None)
                authors.add(r['mid'])
                log['ok'] += 1
                log['seen'].append(vid)
                nerr = 0
                for a in related:
                    try:
                        k = a['bvid']
                        title = a['title']
                        v = a['stat']['view']
                        mid = str(a['owner']['mid'])
                        cat = classify(title, '', r['cat'] if r['cat'] is not None else c)
                        inquiry = bool(ask.search(title) or stuck.search(title))
                        if cat is None and isinstance(v, int) and (inquiry or v >= 50000):
                            cat = c
                        if cat is None or k in videos or k in seeds or not isinstance(v, int) or (v < 3500 and not inquiry) or not re.fullmatch('BV[a-zA-Z0-9]{10}', k):
                            continue
                        prev_q = queue.get(k, {})
                        queue[k] = dict(cat=cat, mid=mid, title=title, view=v, aid=a['aid'], retry=prev_q.get('retry', 0), fails=prev_q.get('fails', 0))
                    except (TypeError, KeyError):
                        continue
                ratio = (r['view'] or 0) / max(1, r['fans'] or 1)
                print(vid, r['cat'], datetime.fromtimestamp(r['pub'], TZ).date(), r['fans'], r['view'], round(ratio, 1), r['title'][:45], flush=True)
            except Exception as e:
                log['failed'] += 1
                nerr += 1
                if vid in queue:
                    queue[vid]['retry'] = start + 86400 * 3
                    queue[vid]['fails'] = queue[vid].get('fails', 0) + (2 if isinstance(e, (KeyError, IndexError, ValueError)) else 1)
                print(vid, type(e).__name__, str(e)[:80], flush=True)
                if nerr >= 3:
                    log['reason'] = type(e).__name__
                    break
            if i and i % 15 == 0:
                save(prune=False)
    except Exception as e:
        log['reason'] = type(e).__name__ + ' ' + str(e)[:100]
    finally:
        log['end'] = int(now().timestamp())
        save(prune=True)
        print({k: v for k, v in log.items() if k != 'seen'}, 'queue', len(queue))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--limit', type=int, default=66)
    p.add_argument('--days', type=int, default=30)
    p.add_argument('--delay', type=float, default=1.6)
    a = p.parse_args()
    scan(a.limit, a.days, max(1.1, a.delay))
