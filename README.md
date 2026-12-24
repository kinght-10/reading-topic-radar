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

依赖本机 **Python 3.11**、`requests`、`beautifulsoup4`（可选 `node` 做内嵌 JS 语法校验）：

```powershell
# 1. 自动备份并采集多平台最新线索与周榜缓存
py -3.11 -X utf8 outputs/radar/pipeline.py --collect

# 2. 生成精简审阅简报 work/latest_digest.md
py -3.11 -X utf8 outputs/radar/pipeline.py --digest

# 3. 编辑台账后执行质检门禁、网页重建与 JS 语法校验（同步输出 index.html）
py -3.11 -X utf8 outputs/radar/pipeline.py --build

# 4. 可选：构建并通过校验后推送至 GitHub Pages
py -3.11 -X utf8 outputs/radar/pipeline.py --build --push
```

日常零 Token 补齐 7 天周榜缓存可直接运行 `py -3.11 -X utf8 outputs/radar/daily_collect.py`。详细口径见 [维护说明.md](./outputs/radar/维护说明.md)。
