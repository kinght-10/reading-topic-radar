# coding: utf-8
"""Automated Friday laoming-write topic analysis generator for Reading Topic Radar.

Supports:
  - Gemini Interactions API (default, via `google-genai` SDK + `GEMINI_API_KEY`, default model `gemini-4-neon`)
  - OpenAI-compatible Chat Completions API fallback (`OPENAI_API_KEY` + optional `OPENAI_BASE_URL` / `OPENAI_MODEL`)

Generates a structured entry matching all `lint.py` quality gates, sanitizes cross-view
references against real ledger IDs, self-repairs on schema/semantic-wear violations,
and prepends the new Friday report to `outputs/radar/analysis.json`.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from lint import WEAR_PATTERNS, check_wear
from scan import ROOT, now, read, write
from weekly import pack as pack_week

WORK = ROOT.parent.parent / 'work'
DEFAULT_GEMINI_MODEL = 'gemini-4-neon'
DEFAULT_OPENAI_BASE = 'https://api.openai.com/v1'
DEFAULT_OPENAI_MODEL = 'gpt-4.1'
FRAMEWORK_LABEL = 'laoming-write · 时代情绪探测（一横） × 老树新芽概念簇'

REF_ITEM_SCHEMA = {
    'type': 'object',
    'properties': {
        'type': {'type': 'string', 'enum': ['cross', 'idea', 'q']},
        'id': {'type': 'string'},
        'label': {'type': 'string'},
    },
    'required': ['type', 'id', 'label'],
}

ANALYSIS_SCHEMA = {
    'type': 'object',
    'properties': {
        'title': {'type': 'string'},
        'proposition': {'type': 'string'},
        'summary30s': {'type': 'string'},
        'clusters': {
            'type': 'array',
            'minItems': 3,
            'maxItems': 4,
            'items': {
                'type': 'object',
                'properties': {
                    'name': {'type': 'string'},
                    'tag': {'type': 'string'},
                    'evidence': {'type': 'string'},
                    'insight': {'type': 'string'},
                    'refs': {'type': 'array', 'items': REF_ITEM_SCHEMA},
                },
                'required': ['name', 'tag', 'evidence', 'insight', 'refs'],
            },
        },
        'causes': {
            'type': 'object',
            'properties': {
                'far': {'type': 'string'},
                'mid': {'type': 'string'},
                'near': {'type': 'string'},
                'amplifier': {'type': 'string'},
                'boundary': {'type': 'string'},
            },
            'required': ['far', 'mid', 'near', 'amplifier', 'boundary'],
        },
        'narratives': {
            'type': 'object',
            'properties': {
                'failing': {'type': 'string'},
                'residual': {'type': 'string'},
            },
            'required': ['failing', 'residual'],
        },
        'emotions': {
            'type': 'object',
            'properties': {
                'surface': {'type': 'string'},
                'contradiction': {'type': 'string'},
                'wish': {'type': 'string'},
            },
            'required': ['surface', 'contradiction', 'wish'],
        },
        'theories': {
            'type': 'array',
            'minItems': 2,
            'maxItems': 3,
            'items': {
                'type': 'object',
                'properties': {
                    'title': {'type': 'string'},
                    'plain': {'type': 'string'},
                    'theory': {'type': 'string'},
                    'boundary': {'type': 'string'},
                },
                'required': ['title', 'plain', 'theory', 'boundary'],
            },
        },
        'wearWarnings': {
            'type': 'array',
            'minItems': 2,
            'maxItems': 4,
            'items': {
                'type': 'object',
                'properties': {
                    'label': {'type': 'string'},
                    'why': {'type': 'string'},
                },
                'required': ['label', 'why'],
            },
        },
        'phenomena': {
            'type': 'array',
            'minItems': 3,
            'maxItems': 5,
            'items': {
                'type': 'object',
                'properties': {
                    'name': {'type': 'string'},
                    'def': {'type': 'string'},
                    'model': {'type': 'string'},
                    'evidence': {'type': 'string'},
                    'proposition': {'type': 'string'},
                },
                'required': ['name', 'def', 'model', 'evidence', 'proposition'],
            },
        },
        'cards': {
            'type': 'array',
            'minItems': 7,
            'maxItems': 7,
            'items': {
                'type': 'object',
                'properties': {
                    'badge': {'type': 'string'},
                    'title': {'type': 'string'},
                    'oldToNew': {'type': 'string'},
                    'proposition': {'type': 'string'},
                    'evidence': {'type': 'string'},
                    'book': {'type': 'string'},
                    'hook': {'type': 'string'},
                    'angle': {'type': 'string'},
                    'risk': {'type': 'string'},
                    'refs': {'type': 'array', 'items': REF_ITEM_SCHEMA},
                },
                'required': [
                    'badge', 'title', 'oldToNew', 'proposition', 'evidence',
                    'book', 'hook', 'angle', 'risk', 'refs',
                ],
            },
        },
    },
    'required': [
        'title', 'proposition', 'summary30s', 'clusters', 'causes',
        'narratives', 'emotions', 'theories', 'wearWarnings', 'phenomena', 'cards',
    ],
}

SYSTEM_INSTRUCTION = """你是「读书选题雷达」的资深内容主编，精通 laoming-write 双核方法论：
1. 时代情绪探测（一横）：从本周全网 15 平台实测热榜、跨平台综合热点、读者真问题与高播粉比样本中，穿透表层情绪，定位深层结构矛盾、正在失效的旧叙事与残留旧评价标准，给出远因/中因/近因/放大器/证据边界五层归因与 2–3 组带明确解释边界的理论透镜。
2. 老树新芽概念簇重铸：先排雷语义磨损禁区，再提炼 3–5 个可命名现象与跨领域同构，最后产出 **7 张**高张力、互不重叠、覆盖多元现实切片（如职场边界、消费信任、自我心理、副业风险、AI与岗位、人际沟通、亲密与代际等）的推荐选题卡（每张必须搭配**互不重复**的真实经典书名、不带书名号、极具体感的口播开场与书中展开机理）。

硬性纪律：
- 所有热度、名次、平台数、播放与点赞必须严格来源于输入简报与台账，严禁编造数字或虚构网友原话；不把新闻标题当已证实结论。
- 除 `wearWarnings`（语义磨损禁区警示）外，严禁在标题、命题、摘要、信号簇、现象表、选题卡等任何正文字段中出现以下语义磨损禁用词：告别内耗、学会爱自己、松弛感、情绪价值拉满、三招搞定、干货满满、普通人逆袭、快收藏起来。
- clusters[].refs 与 cards[].refs 只能从输入提供的「可用引用 ID 白名单」中选择精确匹配的 type 和 id，严禁自造 ID。
- 7 张推荐选题卡须做到：切入领域不撞车、核心命题不重复、共读书目不重复、第 1 张为本期最稳压轴旗舰卡。
- 所有字段使用自然、锋利、克制的中文，绝不空泛说教。严格输出符合 Schema 的单个 JSON 对象。"""


def ensure_digest():
    digest_path = WORK / 'latest_digest.md'
    if not digest_path.exists():
        subprocess.run(
            [sys.executable, '-X', 'utf8', str(ROOT / 'pipeline.py'), '--digest'],
            check=True,
        )
    return digest_path.read_text(encoding='utf-8')


def load_valid_refs():
    ct = read('cross_topics.json', {})
    ideas = read('ideas.json', {})
    qs = read('questions.json', {})
    return {
        'cross': set(ct.keys()),
        'idea': set(ideas.keys()),
        'q': set(qs.keys()),
    }, ct, ideas, qs


def build_prompt(digest_text, week_meta, ct, ideas, qs, existing_analysis):
    active_cross = week_meta.get('combined', [])[:20]
    cross_lines = [
        f'- cross:{x["id"]} | #{x["position"]} {x["name"]} ({len(x["sources"])}平台/{x["score"]}分)'
        for x in active_cross
    ]
    if not cross_lines:
        cross_lines = [f'- cross:{k} | {v.get("name", "")}' for k, v in list(ct.items())[:20]]

    dates = read('dates.json', {})
    recent_ideas = sorted(ideas.items(), key=lambda kv: dates.get(kv[0], ''), reverse=True)[:25]
    idea_lines = [
        f'- idea:{k} | {v[1]}（《{v[2]}》, 入选 {dates.get(k, "—")}）'
        for k, v in recent_ideas
    ]

    recent_qs = sorted(qs.items(), key=lambda kv: kv[1].get('added', ''), reverse=True)[:20]
    q_lines = [
        f'- q:{k} | [{v.get("cat", "")}] {v.get("q", "")}（{v.get("added", "—")}）'
        for k, v in recent_qs
    ]

    exemplar = existing_analysis[0] if existing_analysis else None
    exemplar_hint = ''
    if exemplar:
        exemplar_hint = (
            '\n## 上一期风格参考（请保持同等洞察密度与字段格式，但必须完全基于本期新数据重写，切勿照抄）\n'
            + json.dumps({
                'title': exemplar.get('title'),
                'proposition': exemplar.get('proposition'),
                'causes': exemplar.get('causes'),
                'narratives': exemplar.get('narratives'),
                'card_sample': (exemplar.get('cards') or [None])[0],
            }, ensure_ascii=False, indent=1)
        )

    digest_trimmed = digest_text[:18000]
    return f"""请基于以下「读书选题雷达」本期实测简报与台账，生成本周五的深度选题分析 JSON。

## 本期统计窗口
- 统计周期：{week_meta['start']} 至 {week_meta['end']}
- 本期活跃平台数：{sum(1 for b in week_meta['boards'] if b['items'])} / 15
- 本期跨平台综合榜活跃话题数：{len(week_meta.get('combined', []))}

## 可用引用 ID 白名单（clusters[].refs 与 cards[].refs 必须严格从此白名单选取）
### 跨平台综合榜（type="cross"）
{chr(10).join(cross_lines)}

### 已核实热门选题（type="idea"）
{chr(10).join(idea_lines)}

### 读者真问题清单（type="q"）
{chr(10).join(q_lines)}

## 本期审阅简报（work/latest_digest.md）
{digest_trimmed}
{exemplar_hint}

## 输出要求
1. 仅输出符合 JSON Schema 的 JSON 对象，不要附加 Markdown 代码块以外的解释文字。
2. `book` 字段填写书名本身，不带书名号《》。
3. `causes.far`、`causes.mid`、`causes.near`、`causes.amplifier`、`causes.boundary` 建议以「远因（…）：」「中因（…）：」「近因（…）：」「放大器：」「竞争性解释与证据边界：」开头，便于前端清晰展示。
4. `narratives.failing` 以「正在失效的旧叙事：」开头，`narratives.residual` 以「仍在残留的旧评价标准：」开头。
5. `wearWarnings` 必须列出 2–4 个本周真实出现的高频磨损方向，但**绝对不能包含系统禁用词列表中的原词**（不要写出那 8 个禁用词本身，改用机制化命名概括）。
"""


def sanitize_and_validate(entry, valid_refs):
    """Sanitize cross-view refs and validate against all lint.py rules."""
    errors = []

    for section in ('clusters', 'cards'):
        for item in entry.get(section) or []:
            clean_refs = []
            seen = set()
            for ref in item.get('refs') or []:
                if not isinstance(ref, dict):
                    continue
                rt = str(ref.get('type', '')).strip()
                rid = str(ref.get('id', '')).strip()
                label = str(ref.get('label', '')).strip()
                if rt in valid_refs and rid in valid_refs[rt] and (rt, rid) not in seen:
                    seen.add((rt, rid))
                    clean_refs.append({'type': rt, 'id': rid, 'label': label or rid})
            item['refs'] = clean_refs[:4]

    for card in entry.get('cards') or []:
        if isinstance(card.get('book'), str):
            card['book'] = card['book'].strip().strip('《》')

    for f in ('id', 'window', 'updated', 'framework', 'title', 'proposition', 'summary30s'):
        if not str(entry.get(f, '')).strip():
            errors.append(f'缺少必填字段 {f}')

    clusters = entry.get('clusters') or []
    if len(clusters) < 2:
        errors.append('clusters 至少需 2 组信号簇')
    for i, cl in enumerate(clusters):
        for cf in ('name', 'tag', 'evidence', 'insight'):
            if not str(cl.get(cf, '')).strip():
                errors.append(f'clusters[{i}] 缺少 {cf}')

    emos = entry.get('emotions') or {}
    for ef in ('surface', 'contradiction', 'wish'):
        if not str(emos.get(ef, '')).strip():
            errors.append(f'emotions 缺少 {ef}')

    nar = entry.get('narratives') or {}
    if not (str(nar.get('failing', '')).strip() and str(nar.get('residual', '')).strip()):
        errors.append('narratives 须同时包含 failing 与 residual')

    causes = entry.get('causes') or {}
    for cf in ('far', 'mid', 'near', 'amplifier', 'boundary'):
        if not str(causes.get(cf, '')).strip():
            errors.append(f'causes 缺少 {cf}')

    theories = entry.get('theories') or []
    if len(theories) < 2 or any(not str(t.get('boundary', '')).strip() for t in theories):
        errors.append('theories 至少 2 组且每组须写明 boundary')

    if len(entry.get('wearWarnings') or []) < 2:
        errors.append('wearWarnings 至少 2 条')

    if len(entry.get('phenomena') or []) < 3:
        errors.append('phenomena 至少 3 个可命名现象')

    cards = entry.get('cards') or []
    if len(cards) < 7:
        errors.append('cards 至少需 7 张推荐选题卡')
    seen_books = {}
    for ci, card in enumerate(cards):
        for cf in ('badge', 'title', 'oldToNew', 'proposition', 'evidence', 'book', 'hook', 'angle', 'risk'):
            if not str(card.get(cf, '')).strip():
                errors.append(f'cards[{ci}] 缺少 {cf}')
        book = str(card.get('book', '')).strip()
        if book:
            if book in seen_books:
                errors.append(f'cards[{ci}] 书目《{book}》与 cards[{seen_books[book]}] 重复，须保持 7 张卡书目互异')
            else:
                seen_books[book] = ci

    checked_copy = {k: v for k, v in entry.items() if k != 'wearWarnings'}
    serialized = json.dumps(checked_copy, ensure_ascii=False)
    wear_hits = check_wear(serialized)
    if wear_hits:
        errors.append(f'正文字段命中语义磨损禁用词: {wear_hits}')

    return errors


def extract_json_object(raw_text):
    text = (raw_text or '').strip()
    if text.startswith('```'):
        text = re.sub(r'^```(?:json)?\s*', '', text)
        text = re.sub(r'\s*```$', '', text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r'\{.*\}', text, re.S)
        if not m:
            raise
        return json.loads(m.group(0))


def call_gemini(prompt, model):
    from google import genai

    client = genai.Client()
    interaction = client.interactions.create(
        model=model,
        system_instruction=SYSTEM_INSTRUCTION,
        input=prompt,
        store=False,
        response_format={
            'type': 'text',
            'mime_type': 'application/json',
            'schema': ANALYSIS_SCHEMA,
        },
    )
    if not interaction.output_text:
        raise RuntimeError('Gemini Interactions API 返回空文本')
    return extract_json_object(interaction.output_text)


def call_openai_compat(prompt, model, base_url, api_key):
    import requests

    url = base_url.rstrip('/') + '/chat/completions'
    headers = {
        'Authorization': f'Bearer {api_key}',
        'Content-Type': 'application/json',
    }
    schema_note = (
        '\n\n请严格遵循以下 JSON Schema 返回合法 JSON 对象：\n'
        + json.dumps(ANALYSIS_SCHEMA, ensure_ascii=False)
    )
    payload = {
        'model': model,
        'temperature': 0.5,
        'response_format': {'type': 'json_object'},
        'messages': [
            {'role': 'system', 'content': SYSTEM_INSTRUCTION},
            {'role': 'user', 'content': prompt + schema_note},
        ],
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=180)
    resp.raise_for_status()
    content = resp.json()['choices'][0]['message']['content']
    return extract_json_object(content)


def generate_entry(prompt, provider, model, valid_refs, meta_fields, max_retries=2):
    current_prompt = prompt
    last_errors = []
    for attempt in range(1, max_retries + 2):
        print(f'=== 调用 {provider} ({model}) 生成周五选题分析 [第 {attempt} 次] ===', flush=True)
        if provider == 'gemini':
            raw = call_gemini(current_prompt, model)
        else:
            raw = call_openai_compat(
                current_prompt,
                model,
                os.environ.get('OPENAI_BASE_URL', DEFAULT_OPENAI_BASE),
                os.environ['OPENAI_API_KEY'],
            )
        entry = {**meta_fields, **raw}
        for k, v in meta_fields.items():
            entry[k] = v
        errors = sanitize_and_validate(entry, valid_refs)
        if not errors:
            return entry
        last_errors = errors
        print(f'[WARN] 第 {attempt} 次生成未通过校验: {errors}', flush=True)
        current_prompt = (
            prompt
            + '\n\n## 上次输出未通过自动质检，请修复以下问题后重新输出完整 JSON：\n'
            + '\n'.join(f'- {e}' for e in errors)
        )
    raise RuntimeError(f'连续 {max_retries + 1} 次生成仍未通过质检: {last_errors}')


def resolve_provider(model_override=None):
    if os.environ.get('GEMINI_API_KEY'):
        model = model_override or os.environ.get('GEMINI_MODEL') or DEFAULT_GEMINI_MODEL
        return 'gemini', model
    if os.environ.get('OPENAI_API_KEY'):
        model = model_override or os.environ.get('OPENAI_MODEL') or DEFAULT_OPENAI_MODEL
        return 'openai', model
    return None, None


def main():
    p = argparse.ArgumentParser(description='读书选题雷达 · 周五云端自动选题分析生成器')
    p.add_argument('--model', default='', help='指定模型 ID（默认读取 GEMINI_MODEL 或 gemini-4-neon）')
    p.add_argument('--force', action='store_true', help='若当日已存在分析期次，强制重新生成并覆盖')
    p.add_argument('--dry-run', action='store_true', help='仅生成与校验，不写入 analysis.json')
    p.add_argument('--validate-only', action='store_true', help='离线自检当前 analysis.json 与白名单引用')
    args = p.parse_args()

    valid_refs, ct, ideas, qs = load_valid_refs()
    existing = read('analysis.json', [])
    if not isinstance(existing, list):
        raise ValueError('analysis.json 须为数组')

    if args.validate_only:
        all_ok = True
        for idx, item in enumerate(existing):
            errs = sanitize_and_validate(json.loads(json.dumps(item)), valid_refs)
            if errs:
                print(f'[ERR] analysis[{idx}]({item.get("id")}): {errs}')
                all_ok = False
        print(f'离线校验完成：共 {len(existing)} 期，状态={"OK" if all_ok else "FAILED"}')
        return 0 if all_ok else 1

    today_str = now().date().isoformat()
    if any(item.get('id') == today_str for item in existing) and not args.force:
        print(f'analysis.json 已包含本期 ({today_str})，跳过重复生成（如需重跑请加 --force）')
        return 0

    provider, model = resolve_provider(args.model.strip() or None)
    if not provider:
        print(
            '[ERR] 未检测到 GEMINI_API_KEY 或 OPENAI_API_KEY 环境变量。\n'
            '请在 GitHub 仓库 Settings -> Secrets and variables -> Actions 中添加 GEMINI_API_KEY。',
            file=sys.stderr,
        )
        return 2

    week_meta = pack_week()
    digest_text = ensure_digest()
    prompt = build_prompt(digest_text, week_meta, ct, ideas, qs, existing)
    meta_fields = {
        'id': today_str,
        'window': f'{week_meta["start"]} 至 {week_meta["end"]}',
        'updated': now().strftime('%Y-%m-%d %H:%M'),
        'framework': FRAMEWORK_LABEL,
    }

    new_entry = generate_entry(prompt, provider, model, valid_refs, meta_fields)

    print(f'生成成功：{new_entry["id"]} | {new_entry["title"]}')
    print(f'核心命题：{new_entry["proposition"]}')
    for idx, card in enumerate(new_entry['cards'], 1):
        print(f'  卡片 {idx}: [{card["badge"]}] {card["title"]} —— 《{card["book"]}》')

    if args.dry_run:
        print('[DRY-RUN] 校验通过，未写入 analysis.json')
        return 0

    updated_list = [new_entry] + [item for item in existing if item.get('id') != today_str]
    write('analysis.json', updated_list)
    print(f'已写入 outputs/radar/analysis.json（当前累计 {len(updated_list)} 期归档）')
    return 0


if __name__ == '__main__':
    sys.exit(main())
