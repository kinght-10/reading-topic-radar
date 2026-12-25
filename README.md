# 读书选题雷达（Weekly Reading Topic Radar）

单文件离线 / 静态托管版读书内容选题雷达，聚合多平台公开周榜、跨平台综合热点、读者真问题清单、核实热门选题与基于 **laoming-write**（时代情绪探测 · 一横 × 老树新芽概念簇）的每周深度选题分析。

## 在线访问

- **GitHub Pages**：`https://kinght-10.github.io/reading-topic-radar/`
  - `#week`：各平台周榜（默认首屏）
  - `#combined`：跨平台综合榜
  - `#questions`：问题清单
  - `#legacy`：热门选题（8 大类 + 话题热榜 / 低粉爆款）
  - `#analysis`：选题分析（时代情绪探测 + 老树新芽推荐选题卡）

## 本地一键更新与发布

依赖本机 **Python 3.11+**（安装依赖：`pip install -r requirements.txt`），可选 `node` 做内嵌 JS 语法校验：

```powershell
# 1. 自动备份并采集多平台最新线索与周榜缓存
py -3.11 -X utf8 outputs/radar/pipeline.py --collect

# 2. 生成精简审阅简报 work/latest_digest.md
py -3.11 -X utf8 outputs/radar/pipeline.py --digest

# 3. 无损质检（lint + 源码/内嵌 JS 语法 + HTML 产物一致性）
py -3.11 -X utf8 outputs/radar/pipeline.py --verify

# 4. 编辑台账后执行质检门禁、网页重建与 JS 语法校验（同步输出 index.html）
py -3.11 -X utf8 outputs/radar/pipeline.py --build

# 5. 可选：构建并通过校验后推送至 GitHub Pages
py -3.11 -X utf8 outputs/radar/pipeline.py --build --push
```

日常零 Token 补齐 7 天周榜缓存可直接运行 `py -3.11 -X utf8 outputs/radar/daily_collect.py`。详细口径见 [维护说明.md](./outputs/radar/维护说明.md)。

## 自动化任务（每日抓取 + 每周五 Antigravity 选题分析）

### 1. 云端 GitHub Actions（免开机，全自动闭环）

仓库已内置 4 套工作流（均支持在 GitHub Actions 页面一键 `Run workflow` 手动触发）：

| 工作流 | 触发时间（北京时间） | 执行内容 |
| --- | --- | --- |
| [daily-radar.yml](.github/workflows/daily-radar.yml) | 每天 21:00 | 运行 `daily_collect.py`，通过 Actions Cache 滚动保留 21 天 `weekly_cache`，生成按日索引（`byDate` / `daily_history.json`）并自动重建推送 GitHub Pages，支持网页端按日期回看每日热点 |
| [weekly-radar.yml](.github/workflows/weekly-radar.yml) | 每周五 06:00 | 运行全量 `pipeline.py --collect --digest --build`，上传 `latest_digest.md` Artifact，自动创建/更新周五任务 Issue，并推送最新网页 |
| [friday-analysis.yml](.github/workflows/friday-analysis.yml) | 每周五 08:00 | 运行 `outputs/radar/friday_analyze.py`（默认调用 Gemini `gemini-4-neon` Structured Output，支持自修复校验与 OpenAI/DeepSeek 兼容接口），自动向 `analysis.json` 前置写入本期 `laoming-write` 深度选题分析，跑通 `--build --strict-style` 后自动发布 GitHub Pages 并在周五 Issue 回复摘要 |
| [ci-verify.yml](.github/workflows/ci-verify.yml) | 每次 Push / PR | 自动校验 Python 语法、`lint.py` 门禁、前端源码与内嵌 JS 语法，以及 `index.html` 与 `outputs/读书选题雷达.html` 一致性 |

> **云端启用提示**：
> 1. 确认仓库 **Settings → Actions → General → Workflow permissions** 已开启 **Read and write permissions**。
> 2. 在仓库 **Settings → Secrets and variables → Actions → Repository secrets** 添加 **`GEMINI_API_KEY`**（默认模型 `gemini-4-neon`，可在 **Variables** 中配置 `GEMINI_MODEL` 如 `gemini-helium` / `gemini-4-carbon`；若使用 OpenAI / DeepSeek 等兼容接口，改为添加 `OPENAI_API_KEY` 并在 Variables 配置 `OPENAI_BASE_URL` 与 `OPENAI_MODEL`）。

### 2. 手动或通过 Antigravity 深度编审（可选补充）

若希望在云端自动分析之外做更深度的跨平台归并（`cross_topics.json` / `questions.json` / `ideas.json`），仓库同样内置了项目技能 [.agents/skills/friday-topic-analysis/SKILL.md](.agents/skills/friday-topic-analysis/SKILL.md) 与启动模板 [scripts/friday_antigravity_prompt.md](scripts/friday_antigravity_prompt.md)，随时可在 Antigravity 中一键触发。

### 3. 全视图日期筛选

- **各平台榜（`#week`）**：支持下拉选择近 21 天任意已抓取日期查看当日各平台 Top 5 热榜，也可直接点击卡片右上角绿色日期小格切换。
- **跨平台综合榜（`#combined`）**：支持按具体出现日期筛选当日活跃跨平台热点。
- **问题清单（`#questions`）与热门选题（`#legacy`）**：保留快捷时间预设，并新增起止日期区间选择器（`开始日期 至 结束日期`），支持查单日或任意区间。
- **选题分析（`#analysis`）**：支持按期次下拉切换，并可通过日期选择器一键定位覆盖该日期的周五深度选题分析。

### 4. 本机定时任务（国内网络直连备选）

若部分国内公开榜站在海外机房偶发限流，可在自己电脑一键启用本机定时任务：

- **Windows（任务计划程序）**：
  ```powershell
  # 一键注册：每日 21:00 采集构建 + 每周五 06:00 全量采集与简报（支持休眠唤醒补跑）
  powershell -ExecutionPolicy Bypass -File scripts/install_windows_tasks.ps1

  # 若需同时自动推送到 GitHub Pages，加上 -Push
  powershell -ExecutionPolicy Bypass -File scripts/install_windows_tasks.ps1 -Push

  # 一键卸载计划任务
  powershell -ExecutionPolicy Bypass -File scripts/uninstall_windows_tasks.ps1
  ```
- **Linux / macOS（cron）**：
  ```cron
  0 21 * * * /path/to/reading-topic-radar/scripts/run_radar_task.sh daily --build
  0 6 * * 5  /path/to/reading-topic-radar/scripts/run_radar_task.sh weekly --build --push
  ```

