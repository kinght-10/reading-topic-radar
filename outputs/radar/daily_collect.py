# coding: utf-8
"""Zero-token daily public chart & signal sampler (safe with lockfile)."""
import os, subprocess, sys, time
from pathlib import Path
from scan import ROOT, now

WORK = ROOT.parent.parent / 'work'
LOCK = WORK / 'daily_collect.lock'
LOG = WORK / 'daily_collect.log'
SCRIPTS = ['discover.py', 'boards.py', 'weekly_fetch.py']


def acquire_lock():
    WORK.mkdir(parents=True, exist_ok=True)
    if LOCK.exists():
        age = time.time() - LOCK.stat().st_mtime
        if age < 1800:
            raise RuntimeError(f'已有采集进程运行中 (lock age={int(age)}s)')
        LOCK.unlink(missing_ok=True)
    LOCK.write_text(f'{os.getpid()} {now().isoformat()}', encoding='utf-8')


def run():
    t0 = time.time()
    stamp = now().strftime('%Y-%m-%d %H:%M')
    acquire_lock()
    results = []
    try:
        for script in SCRIPTS:
            cmd = [sys.executable, '-X', 'utf8', str(ROOT / script)]
            proc = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
            last_line = next((l.strip() for l in reversed(proc.stdout.splitlines()) if l.strip()), '')
            if proc.returncode != 0:
                err = (proc.stderr or proc.stdout).strip().splitlines()[-1:] or ['failed']
                results.append(f'{script}:ERR({proc.returncode}) {err[0][:80]}')
            else:
                results.append(f'{script}:OK {last_line[:90]}')
    finally:
        LOCK.unlink(missing_ok=True)
    elapsed = round(time.time() - t0, 1)
    summary = f'[{stamp}] ({elapsed}s) ' + ' | '.join(results)
    lines = LOG.read_text(encoding='utf-8').splitlines() if LOG.exists() else []
    lines = lines[-89:] + [summary]
    LOG.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(summary)
    return 1 if any(':ERR(' in r for r in results) else 0


if __name__ == '__main__':
    sys.exit(run())
