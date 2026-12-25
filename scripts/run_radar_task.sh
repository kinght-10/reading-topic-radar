#!/usr/bin/env bash
# 读书选题雷达 Linux / macOS 定时任务执行脚本（适用于 cron / systemd timer / launchd）
# 用法:
#   ./scripts/run_radar_task.sh daily --build
#   ./scripts/run_radar_task.sh weekly --build --push --scan-limit 66

set -uo pipefail

MODE="${1:-daily}"
shift || true

DO_BUILD=false
DO_PUSH=false
SCAN_LIMIT=66
PYTHON_BIN="${PYTHON_BIN:-python3}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --build) DO_BUILD=true ;;
    --push) DO_BUILD=true; DO_PUSH=true ;;
    --scan-limit) SCAN_LIMIT="${2:-66}"; shift ;;
    *) echo "未知参数: $1" >&2; exit 2 ;;
  esac
  shift
done

if [[ "$MODE" != "daily" && "$MODE" != "weekly" ]]; then
  echo "用法: $0 {daily|weekly} [--build] [--push] [--scan-limit N]" >&2
  exit 2
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK_DIR="${REPO_ROOT}/work"
mkdir -p "$WORK_DIR"
LOG_FILE="${WORK_DIR}/task_${MODE}.log"

export PYTHONUTF8=1
export PYTHONIOENCODING=utf-8
export TZ=Asia/Shanghai

log() {
  printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" | tee -a "$LOG_FILE"
}

cd "$REPO_ROOT"
log "=== 开始执行 ${MODE} 任务 (build=${DO_BUILD}, push=${DO_PUSH}, scan_limit=${SCAN_LIMIT}) ==="

if [[ "$MODE" == "daily" ]]; then
  "$PYTHON_BIN" -X utf8 outputs/radar/daily_collect.py 2>&1 | tee -a "$LOG_FILE"
  COLLECT_RC=${PIPESTATUS[0]}
else
  "$PYTHON_BIN" -X utf8 outputs/radar/pipeline.py --collect --scan-limit "$SCAN_LIMIT" --digest 2>&1 | tee -a "$LOG_FILE"
  COLLECT_RC=${PIPESTATUS[0]}
fi
log "采集阶段完成，退出码: ${COLLECT_RC}"

BUILD_RC=0
if [[ "$DO_BUILD" == "true" ]]; then
  BUILD_ARGS=(outputs/radar/pipeline.py --build)
  if [[ "$DO_PUSH" == "true" ]]; then
    BUILD_ARGS+=(--push)
  fi
  "$PYTHON_BIN" -X utf8 "${BUILD_ARGS[@]}" 2>&1 | tee -a "$LOG_FILE"
  BUILD_RC=${PIPESTATUS[0]}
  log "构建/推送阶段完成，退出码: ${BUILD_RC}"
fi

if [[ "$COLLECT_RC" -ne 0 && "$BUILD_RC" -ne 0 ]]; then
  log "任务异常结束 (collect=${COLLECT_RC}, build=${BUILD_RC})"
  exit 1
fi

log "=== ${MODE} 任务结束 ==="
exit "$BUILD_RC"
