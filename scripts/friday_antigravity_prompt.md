# 每周五 Antigravity 选题分析启动指令

可将以下指令直接粘贴到 Antigravity 定时/每周五对话中运行（仓库已内置 `.agents/skills/friday-topic-analysis/SKILL.md`，Antigravity 会自动按 SOP 执行完整闭环）：

```text
请执行仓库内置技能 friday-topic-analysis，完成本周五的「读书选题雷达」深度选题分析：
1. 先同步 main 分支本周一至周五的每日抓取热点数据；
2. 生成并阅读 work/latest_digest.md；
3. 按 laoming-write（时代情绪探测 · 一横 × 老树新芽概念簇）更新 week_aliases.json、cross_topics.json、questions.json，并在 analysis.json 首位新增本周五的深度选题分析（保留全部历史期次以支持按日期筛选）；
4. 运行 python3 -X utf8 outputs/radar/pipeline.py --build --strict-style，确保 0 校验错误、0 语义磨损警告并同步重建 index.html；
5. 提交变更并推送（或创建 PR），最后给我一份本期核心命题与 7 张推荐选题卡摘要。
```
