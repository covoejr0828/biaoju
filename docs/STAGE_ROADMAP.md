# 阶段进度台账（docs/STAGE_ROADMAP.md）

> 依据《标局 2.0 · 优化分步制作指南》（阶段 0–7，16 周，5 人）。更新：2026-12-21。
> 状态：✅ 已完成 ｜ 🟡 部分完成 ｜ ⛔ 未开始（依赖条件/待团队）

| 阶段 | 指南目标 | 当前状态 | 说明 |
|---|---|---|---|
| 0 环境与仓库、数据可信度止血 | 一键环境、CI；下线补值/虚构推演；口径一致 | 🟡 核心止血完成 | 已：0.4 防伪造改造 + 0.5 真/假隔离 + 0.6/0.7 文档 + 单测 23/23。未：Docker/PostgreSQL/Git 环境、CI |
| 1 可信数据底座与实体对齐 | 真实数据集、公告关联链、时序图谱、as-of 快照与泄漏检测 | 🟡 文档起步 | 已产出 DATA_DICT / DATA_QUALITY / ROUTE_DECISION；未：多类型公告采集、关联链、实体对齐、图谱、as-of |
| 2 条款 → 可执行规则 | PDF 解析、六类条款、规则 DSL、证据绑定、三方案标定 | ⛔ 未开始 | W4 熔断后应升格为主线；需要真实招标文件 PDF 与人工金标集 |
| 3 时序竞争图谱与两阶段预测 | 参与预测 + 中标预测、基线 B1–B5、消融 | ⛔ 降级为进阶 | 无真实投标名单/中标结果，无法训练验证（见 ROUTE_DECISION） |
| 4 校准、拒判与端到端 MVP | 概率校准、资格硬约束、期望收益、拒判、六中心 | 🟡 拒判已落地 | 已：真实公告拒判、"数据不足"提示、数据范围筛选。未：校准、期望收益、报价区间、后端 API |
| 5 对比实验与消融 | 时间外切分、显著性与消融、失败案例、技术报告 | ⛔ 未开始 | 依赖阶段 1–4 的真实数据与模型 |
| 6 进阶拓展与企业试用 | 履约反馈、围串标线索、GNN、治理沙盒、企业试用 | ⛔ 未开始 | 同上；试用需真实企业且不得虚构 |
| 7 参赛材料与答辩 | 三套演示、离线包、答辩题库、终稿 | 🟡 有 1.0 材料 | 已有《挑战者杯-项目说明》但需按 2.0 新口径重写；三套演示未录 |

## 本轮新增/修改文件

- `assets/data.js`：importProjects 不补值；新增 is_synthetic / source_url / collected_at / confidence / *_missing；goNoGo 对 imported 拒判；predictBidders / competitorsOf / quoteTiers 对 imported 返回空。
- `assets/app.js`：unknown 灯色、拒判页、真实项目不显示模板资格结论、履约页 unknown 采购方不显示编造指标、数据范围筛选（全部 / 仅真实）、复盘区块标注"演示样例数据（合成）"。
- `tests/test_no_fabrication.js`：阶段 0 防伪造单测（23 条断言，全通过）。
- `docs/`：ASSET_INVENTORY / CLAIMS / COMPLIANCE_CHECK / DATA_DICT / DATA_QUALITY / ROUTE_DECISION / STAGE0_REPORT / STAGE_ROADMAP。

## 需要团队/条件才能继续

1. Docker Desktop + PostgreSQL + Git 环境（0.1/0.2/0.8）；
2. 真实招标文件 PDF 语料 + 人工标注人力（阶段 2）；
3. LLM API（阶段 2 三方案对比中的 A/B 方案）；
4. 真实企业试用（阶段 6-E，不得虚构）。
5. 真实投标名单与中标结果（若可获得，可重审阶段 3 是否升回主线）。
