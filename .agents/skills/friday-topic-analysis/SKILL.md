---
name: friday-topic-analysis
description: 每周五自动执行「读书选题雷达」全量审阅与 laoming-write 双核深度选题分析，更新 week_aliases.json、cross_topics.json、questions.json 与 analysis.json，通过 lint.py 严格质检并重建发布支持按日期筛选的网页。Use whenever 用户要求“运行周五选题分析”“跑本周选题分析”“更新本期读书选题雷达分析”或在每周五定时任务中触发。
---

# 周五读书选题雷达自动化分析（Antigravity SOP）

本技能用于衔接**每日 21:00 自动抓取热点**，在**每周五**由 Antigravity 一键完成整周数据的编审归并与 `laoming-write`（时代情绪探测 · 一横 × 老树新芽概念簇）深度选题分析，并发布到 GitHub Pages。

## 执行步骤

### 1. 同步最新每日抓取数据
```bash
git pull --rebase origin main
```
确认 Python 依赖已就绪（`pip install -r requirements.txt`）。

### 2. 刷新本周全量样本并生成审阅简报
```bash
python3 -X utf8 outputs/radar/pipeline.py --collect --digest
```
若当日已跑过采集且网络受限，可只运行 `python3 -X utf8 outputs/radar/pipeline.py --digest`，确保 `work/latest_digest.md` 为最新状态。

### 3. 阅读关键上下文
依次读取：
- `work/latest_digest.md`（本周质检提示、15 平台周榜、综合榜 Top 20、跨平台聚合候选、未入选高热候选、新线索）
- `outputs/radar/维护说明.md`（口径红线与字段规范）
- `outputs/radar/analysis.json`（只读最新一期作为结构参考，**严禁删除历史期次**，新期次前置插入数组首位 `[new_item, ...old]` 以保留日期归档筛选）
- 按需查看 `outputs/radar/week_aliases.json`、`outputs/radar/cross_topics.json`、`outputs/radar/questions.json`、`outputs/radar/ideas.json`

### 4. 执行本周五编审更新
严格遵守事实核查与口径红线（不虚构网友原话、不夸大单条样本、不把新闻标题当已证实结论、禁用“告别内耗 / 学会爱自己 / 松弛感 / 情绪价值拉满 / 三招搞定 / 干货满满 / 普通人逆袭 / 快收藏起来”等语义磨损词）：

1. **`outputs/radar/week_aliases.json`**：把同一事件在不同标题下的重复表述归并到同一简洁话题名（仅限同一事件）。
2. **`outputs/radar/cross_topics.json`**：
   - 新增或更新本周至少 2 个不同平台有直接依据的跨平台事件。
   - 保留既有英文小写+数字+连字符 ID；每条至少 3 个不同角度的具体问题（以中文问号结尾），首问直击最具共鸣的结构性困境（避免客服 FAQ 式提问）；有直接关联书目时同时填 `book`（无书名号）与 `angle`，否则两者都省略。
3. **`outputs/radar/questions.json`**：
   - 从本周新线索中提炼高价值读者真问题，前置写入，`added` 填本周五日期 `YYYY-MM-DD`，`refs` 仅引用真实存在的素材 ID，`heatRefs` 须为 `refs` 的子集。
4. **`outputs/radar/analysis.json`**（核心交付）：
   - 在数组**首位**前置插入本期周五报告（按期倒序，便于网页 `#analysis` 按日期筛选历史期次），必填字段须 100% 满足 `outputs/radar/lint.py` 门禁：
     - `id`：本周五北京时间日期 `YYYY-MM-DD`
     - `window`：`<7天前 YYYY-MM-DD> 至 <本周五 YYYY-MM-DD>`
     - `updated`：北京时间 `YYYY-MM-DD HH:MM`
     - `framework`：`laoming-write · 时代情绪探测（一横） × 老树新芽概念簇`
     - `title`、`proposition`、`summary30s`
     - `clusters`（至少 2 组，建议 3–4 组）：含 `name`、`tag`、`evidence`、`insight`、`refs`（`type` 为 `cross`/`idea`/`q`，`id` 必须存在于对应 JSON 台账！）
     - `emotions`：`surface`、`contradiction`、`wish`
     - `narratives`：`failing`、`residual`
     - `causes`：`far`、`mid`、`near`、`amplifier`、`boundary`
     - `theories`（至少 2 组，建议 3 组）：每组含 `title`、`plain`、`theory`、`boundary`
     - `wearWarnings`（至少 2 条）：`label`、`why`
     - `phenomena`（至少 3 个）：`name`、`def`、`model`、`evidence`、`proposition`
     - `cards`（至少 7 张推荐选题卡，建议覆盖不同生活切面且书目互不重复）：第 1 张为主力旗舰卡（网页大屏通栏展示），其余 6 张分别切入不同领域（如周期/风险、职场/个体状态、副业/商业止损、AI/职业重估、沟通/人际博弈、亲密/代际关系等），每张含 `badge`、`title`、`oldToNew`、`proposition`、`evidence`、`book`、`hook`、`angle`、`risk`、`refs`（所有 `refs` 必须有效，严禁不同卡片重复推荐同一本书！）

### 5. 严格质检与网页重建
```bash
python3 -X utf8 outputs/radar/pipeline.py --build --strict-style
```
必须确认：
- `lint.py --strict-style` 退出码为 `0`（0 错误、0 语义磨损警告）
- `build.py` 成功生成 `index.html` 与 `outputs/读书选题雷达.html`（含最新 `byDate` 每日索引）
- `node --check` 校验通过

### 6. 提交、推送与汇报
- 将变更提交到分支并推送（若在功能分支则创建 PR；若用户授权直推 `main` 则推送至 `main`）。
- 若存在当日 `weekly-digest` GitHub Issue，可在完成后回复本期分析链接（`https://kinght-10.github.io/reading-topic-radar/#analysis`）与 7 张推荐选题卡摘要。
- 向用户输出简洁的周五结案简报：本期周期、新增跨平台热点/问题数、本期时代共鸣命题、7 张推荐选题卡标题与共读书目。
