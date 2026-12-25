# coding: utf-8
"""Editorial depth & schema quality gate for Reading Topic Radar."""
import argparse, json, re, sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from scan import ROOT, read, now

WEAR_PATTERNS = [
    r'告别内耗', r'学会爱自己', r'松弛感', r'情绪价值拉满',
    r'三招搞定', r'干货满满', r'普通人逆袭', r'快收藏起来',
]
FAQ_PREFIXES = [
    r'^(?:怎么|如何)查(?:我的|看).{0,10}(?:范围|批次)',
    r'^提前多久出门',
]


def check_wear(text):
    hits = [p for p in WEAR_PATTERNS if re.search(p, text or '')]
    return hits


def run(strict_style=False):
    errors = []
    warnings = []

    qs = read('questions.json', {})
    ideas = read('ideas.json', {})
    ct = read('cross_topics.json', {})
    groups = read('groups.json', {})
    dates = read('dates.json', {})
    analysis = read('analysis.json', [])
    today = now().date()
    recent_cutoff = str(today - timedelta(days=14))

    # 1. Validate analysis.json schema + cross-view refs
    if not isinstance(analysis, list) or not analysis:
        errors.append('analysis.json 不能为空，且须为按期倒序数组')
    else:
        for idx, item in enumerate(analysis):
            prefix = f'analysis[{idx}]({item.get("id", "?")})'
            for f in ('id', 'window', 'updated', 'framework', 'title', 'proposition', 'summary30s'):
                if not str(item.get(f, '')).strip():
                    errors.append(f'{prefix} 缺少必填字段 {f}')
            if len(item.get('clusters') or []) < 2:
                errors.append(f'{prefix} clusters 至少需 2 组信号簇')
            emos = item.get('emotions') or {}
            for ef in ('surface', 'contradiction', 'wish'):
                if not str(emos.get(ef, '')).strip():
                    errors.append(f'{prefix} 集体情绪三层缺少 {ef}')
            nar = item.get('narratives') or {}
            if not (nar.get('failing') and nar.get('residual')):
                errors.append(f'{prefix} narratives 须同时包含 failing 与 residual')
            causes = item.get('causes') or {}
            if not causes.get('boundary'):
                errors.append(f'{prefix} causes 缺少竞争性解释与证据边界 (boundary)')
            theories = item.get('theories') or []
            if len(theories) < 2 or any(not t.get('boundary') for t in theories):
                errors.append(f'{prefix} theories 至少 2 组且每组须写明解释边界 (boundary)')
            if len(item.get('wearWarnings') or []) < 2:
                errors.append(f'{prefix} wearWarnings 至少 2 条语义磨损禁区')
            if len(item.get('phenomena') or []) < 3:
                errors.append(f'{prefix} phenomena 至少 3 个可命名现象')
            cards = item.get('cards') or []
            if len(cards) < 7:
                errors.append(f'{prefix} cards 至少需 7 张推荐选题卡')
            seen_books = set()
            for ci, card in enumerate(cards):
                for cf in ('badge', 'title', 'oldToNew', 'proposition', 'evidence', 'book', 'hook', 'angle', 'risk'):
                    if not str(card.get(cf, '')).strip():
                        errors.append(f'{prefix}.cards[{ci}] 缺少 {cf}')
                bk = str(card.get('book', '')).strip().strip('《》')
                if bk:
                    if bk in seen_books:
                        errors.append(f'{prefix}.cards[{ci}] 共读书目重复《{bk}》，7 张选题卡须搭配不同书目')
                    seen_books.add(bk)
                for ref in (card.get('refs') or []):
                    rt, rid = ref.get('type'), ref.get('id')
                    if rt == 'cross' and rid not in ct:
                        errors.append(f'{prefix}.cards[{ci}] 跨链失效 cross:{rid}')
                    elif rt == 'idea' and rid not in ideas:
                        errors.append(f'{prefix}.cards[{ci}] 跨链失效 idea:{rid}')
                    elif rt == 'q' and rid not in qs:
                        errors.append(f'{prefix}.cards[{ci}] 跨链失效 q:{rid}')
            for ci, cl in enumerate(item.get('clusters') or []):
                for ref in (cl.get('refs') or []):
                    rt, rid = ref.get('type'), ref.get('id')
                    if rt == 'cross' and rid not in ct:
                        errors.append(f'{prefix}.clusters[{ci}] 跨链失效 cross:{rid}')
                    elif rt == 'idea' and rid not in ideas:
                        errors.append(f'{prefix}.clusters[{ci}] 跨链失效 idea:{rid}')
                    elif rt == 'q' and rid not in qs:
                        errors.append(f'{prefix}.clusters[{ci}] 跨链失效 q:{rid}')

    # 2. Check semantic wear on recent entries (last 14 days)
    for k, q in qs.items():
        if q.get('added', '') >= recent_cutoff:
            hits = check_wear(' '.join([q.get('q', ''), q.get('scene', ''), q.get('need', ''), q.get('plan', '')]))
            if hits:
                warnings.append(f'questions.{k} 命中语义磨损词: {hits}')
    for k, idea in ideas.items():
        if dates.get(k, '') >= recent_cutoff:
            hits = check_wear(' '.join(str(x) for x in idea[1:]))
            if hits:
                warnings.append(f'ideas.{k} 命中语义磨损词: {hits}')

    # 3. Check active cross_topics top 10 for FAQ-style shallow openers
    from weekly import pack as pack_week
    from combined import aggregate
    week_full = pack_week(full=True)
    active_cross = aggregate(week_full, ct)
    active_ids = {x['id'] for x in active_cross}
    dormant = len(ct) - len(active_ids)
    for item in active_cross[:10]:
        first_q = item['questions'][0]['question']
        if any(re.search(p, first_q) for p in FAQ_PREFIXES):
            warnings.append(f'cross_topics.{item["id"]} (#{item["position"]}) 首问偏客服 FAQ: {first_q}')
        hits = check_wear(' '.join(q['question'] + q['plan'] for q in item['questions']))
        if hits:
            warnings.append(f'cross_topics.{item["id"]} 命中语义磨损词: {hits}')

    # 4. Check 8-category coverage (total & recent 14 days)
    group_of = {n: g for g, ids in groups.items() for n in ids}
    total_cat = Counter()
    recent_cat = Counter()
    for k, idea in ideas.items():
        labels = idea[0] if isinstance(idea[0], list) else [idea[0]]
        gs = {group_of[n] for n in labels if n in group_of}
        for g in gs:
            total_cat[g] += 1
            if dates.get(k, '') >= recent_cutoff:
                recent_cat[g] += 1
    cold_cats = [g for g in groups if recent_cat[g] == 0]

    print(f'=== LINT SUMMARY ({today.isoformat()}) ===')
    print(f'硬校验错误: {len(errors)} | 深度/风格提醒: {len(warnings)}')
    print(f'综合榜本期活跃: {len(active_cross)} / 台账总计 {len(ct)} (窗口外休眠 {dormant})')
    print('8 大类覆盖 (近14日 / 累计): ' + ' | '.join(f'{g} {recent_cat[g]}/{total_cat[g]}' for g in groups))
    if cold_cats:
        print('近14日冷门待补大类: ' + '、'.join(cold_cats))
    for e in errors:
        print('[ERROR]', e)
    for w in warnings:
        print('[WARN]', w)
    if errors or (strict_style and warnings):
        return 1
    return 0


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--strict-style', action='store_true', help='将语义磨损提醒也视为阻断错误')
    sys.exit(run(p.parse_args().strict_style))
