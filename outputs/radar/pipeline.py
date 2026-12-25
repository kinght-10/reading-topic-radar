# coding: utf-8
"""Unified CLI pipeline for Reading Topic Radar: --collect, --digest, --build."""
import argparse, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from scan import ROOT, now

WORK = ROOT.parent.parent / 'work'
HTML_OUT = ROOT.parent / '读书选题雷达.html'
EDITORIAL_FILES = [
    'extra.json', 'verified.json', 'questions.json', 'support.json',
    'ideas.json', 'week_aliases.json', 'cross_topics.json', 'analysis.json',
]


def run_py(script, *args, timeout=420):
    cmd = [sys.executable, '-X', 'utf8', str(ROOT / script), *args]
    return subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout)


def backup():
    tag = now().strftime('%Y-%m-%d_%H%M')
    dest = WORK / f'backup-{tag}'
    dest.mkdir(parents=True, exist_ok=True)
    if HTML_OUT.exists():
        shutil.copy2(HTML_OUT, dest / HTML_OUT.name)
    for name in EDITORIAL_FILES:
        src = ROOT / name
        if src.exists():
            shutil.copy2(src, dest / name)
    print(f'备份完成: {dest}')
    return dest


def do_collect(scan_limit):
    backup()
    steps = [
        ('discover.py', ()),
        ('boards.py', ()),
        ('scan.py', ('--limit', str(scan_limit))),
        ('weekly_fetch.py', ()),
    ]
    failed = 0
    for script, args in steps:
        print(f'=== 运行 {script} {" ".join(args)} ===', flush=True)
        r = run_py(script, *args)
        out = r.stdout.strip()
        if out:
            lines = out.splitlines()
            print('\n'.join(lines[-8:] if len(lines) > 12 else lines), flush=True)
        if r.returncode != 0:
            failed += 1
            print(f'[ERR] {script} exit={r.returncode}: {r.stderr.strip()[:240]}', flush=True)
    return 1 if failed == len(steps) else 0


def do_digest():
    WORK.mkdir(parents=True, exist_ok=True)
    out_md = WORK / 'latest_digest.md'
    stamp = now().strftime('%Y-%m-%d %H:%M')

    wk = run_py('weekly.py').stdout.strip()
    comb = run_py('combined.py').stdout.strip()
    comb_rev = run_py('combined.py', '--review').stdout.strip().splitlines()[:45]
    qs_rev = run_py('questions.py').stdout.strip().splitlines()
    # Keep top recent clues (head + tail where newest items appear)
    qs_pick = qs_rev[:40] + (['... (省略中间项) ...'] + qs_rev[-50:] if len(qs_rev) > 90 else [])
    b_rev = run_py('build.py', '--review').stdout.strip().splitlines()
    hot_lines = [l for l in b_rev if l.startswith('热度候选')][:40]
    pending_idx = next((i for i, l in enumerate(b_rev) if '待核实抖音/视频号' in l), None)
    pending_lines = b_rev[pending_idx:] if pending_idx is not None else []
    lint_out = run_py('lint.py').stdout.strip()

    md = [
        f'# 读书选题雷达审阅简报（{stamp}）',
        '',
        '## 1. 质检与冷门大类提示（lint.py）',
        '```text',
        lint_out,
        '```',
        '',
        '## 2. 15 平台周榜概览（weekly.py）',
        '```text',
        wk,
        '```',
        '',
        '## 3. 跨平台综合榜 Top 20（combined.py）',
        '```text',
        '\n'.join(comb.splitlines()[:20]),
        '```',
        '',
        '## 4. 新增跨平台聚合候选（combined.py --review 前 45 组）',
        '```text',
        '\n'.join(comb_rev),
        '```',
        '',
        '## 5. 待核实抖音/视频号高潜抽核清单',
        '```text',
        '\n'.join(pending_lines) if pending_lines else '无新增待核实高潜条目',
        '```',
        '',
        '## 6. 近 30 日未入选高热候选 Top 40（build.py --review）',
        '```text',
        '\n'.join(hot_lines),
        '```',
        '',
        '## 7. 未引用新线索摘录（questions.py）',
        '```text',
        '\n'.join(qs_pick),
        '```',
    ]
    out_md.write_text('\n'.join(md) + '\n', encoding='utf-8')
    print(f'审阅简报已生成: {out_md} ({out_md.stat().st_size} 字节)')
    return 0


def check_embedded_js(html_path):
    node = shutil.which('node')
    if not node:
        print(f'跳过 node 语法校验（未安装 node），产物 {html_path.stat().st_size} 字节')
        return 0
    html = html_path.read_text(encoding='utf-8')
    m = re.search(r'<script>(.*)</script>', html, re.S)
    if not m:
        print(f'[ERR] {html_path.name} 中未找到 <script> 块')
        return 1
    tmp = Path(tempfile.gettempdir()) / 'radar_pipeline_check.js'
    tmp.write_text(m.group(1), encoding='utf-8')
    nr = subprocess.run([node, '--check', str(tmp)], capture_output=True, text=True)
    if nr.returncode != 0:
        print(f'[ERR] {html_path.name} JS 语法校验失败:', nr.stderr)
        return 1
    print(f'JS 语法校验通过 (node --check exit=0)，产物 {html_path.stat().st_size} 字节')
    return 0


def do_verify(strict_style=False):
    print('=== 1. 运行 lint.py ===')
    lr = run_py('lint.py', *(['--strict-style'] if strict_style else []))
    print(lr.stdout.strip())
    if lr.returncode != 0:
        print('[FAIL] lint.py 未通过')
        return lr.returncode

    node = shutil.which('node')
    if node:
        print('=== 2. 校验前端源码 JS 语法 ===')
        for js_file in sorted(ROOT.glob('*.js')):
            nr = subprocess.run([node, '--check', str(js_file)], capture_output=True, text=True)
            if nr.returncode != 0:
                print(f'[ERR] {js_file.name} 语法校验失败:', nr.stderr)
                return 1
        print('前端源码 JS 语法校验通过')

    print('=== 3. 校验已构建 HTML 产物与一致性 ===')
    web_index = ROOT.parent.parent / 'index.html'
    for p in (HTML_OUT, web_index):
        if not p.exists():
            print(f'[ERR] 缺少构建产物: {p}')
            return 1
    if HTML_OUT.read_bytes() != web_index.read_bytes():
        print('[ERR] index.html 与 outputs/读书选题雷达.html 内容不一致，请运行 pipeline.py --build 同步')
        return 1
    return check_embedded_js(web_index)


def do_build(strict_style=False):
    print('=== 1. 运行 lint.py ===')
    lr = run_py('lint.py', *(['--strict-style'] if strict_style else []))
    print(lr.stdout.strip())
    if lr.returncode != 0:
        print('[ABORT] lint.py 未通过，终止构建以保护现有网页')
        return lr.returncode

    print('=== 2. 运行 build.py ===')
    br = run_py('build.py')
    print(br.stdout.strip())
    if br.returncode != 0:
        print('[ABORT] build.py 失败:', br.stderr.strip())
        return br.returncode

    print('=== 3. 校验内嵌 JS 语法 ===')
    return check_embedded_js(HTML_OUT)


def do_push():
    repo = ROOT.parent.parent
    if not (repo / '.git').exists():
        print('[ERR] 当前目录尚未初始化 Git 仓库')
        return 1
    stamp = now().strftime('%Y-%m-%d %H:%M')
    cmds = [
        ['git', 'add', 'index.html', '.nojekyll', '.gitignore', 'README.md', 'outputs'],
        ['git', 'status', '--short'],
    ]
    subprocess.run(cmds[0], cwd=repo, check=True)
    st = subprocess.run(cmds[1], cwd=repo, capture_output=True, text=True, encoding='utf-8').stdout.strip()
    if st:
        subprocess.run(['git', 'commit', '-m', f'chore(radar): update reading topic radar ({stamp})'], cwd=repo, check=True)
    else:
        print('无新增变更需要提交，直接同步远端')
    r = subprocess.run(['git', 'push', '-u', 'origin', 'main'], cwd=repo, capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        print('[ERR] git push 失败:', (r.stderr or r.stdout).strip())
        return r.returncode
    print('已推送至 GitHub origin/main')
    return 0


def main():
    p = argparse.ArgumentParser(description='读书选题雷达统一流水线')
    p.add_argument('--collect', action='store_true', help='自动备份并顺序运行采集脚本')
    p.add_argument('--scan-limit', type=int, default=66, help='scan.py 每次扫描上限')
    p.add_argument('--digest', action='store_true', help='生成精简 Markdown 审阅简报 work/latest_digest.md')
    p.add_argument('--verify', action='store_true', help='无损质检：运行 lint + 源码/内嵌 JS 语法与产物一致性校验')
    p.add_argument('--build', action='store_true', help='运行 lint + build + JS 校验')
    p.add_argument('--strict-style', action='store_true', help='构建或校验时严格拦截语义磨损词')
    p.add_argument('--push', action='store_true', help='提交并推送最新构建结果至 GitHub')
    a = p.parse_args()
    if not (a.collect or a.digest or a.verify or a.build or a.push):
        p.print_help()
        return 1
    code = 0
    if a.collect:
        code = do_collect(a.scan_limit) or code
    if a.digest:
        code = do_digest() or code
    if a.verify:
        code = do_verify(a.strict_style) or code
    if a.build:
        code = do_build(a.strict_style) or code
    if a.push and code == 0:
        code = do_push() or code
    return code


if __name__ == '__main__':
    sys.exit(main())
