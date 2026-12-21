# 阶段 1 执行记录 · 可信数据底座与全过程实体对齐

> 依据《标局 2.0 · 优化分步制作指南》阶段 1（W3–W4）。执行日期 2026-12-21。
> 本轮起由 AI（deepseek-harness）按用户授权独立推进，不再依赖五人分工。

## 逐项结果

| 步骤 | 状态 | 产出与数字 |
|---|---|---|
| 1.1 收缩数据边界 | ✅ | `docs/DATA_SCOPE.md`：中国政府采购网 + 湖北（6 条），时间窗 2026-12-04 ~ 12-21，30 省、1,161 采购人；说明未做到 2–3 年的原因 |
| 1.2 扩展采集链路 | 🟡 部分 | `ccgp.js` 增加 `--channel`（gkzb/zbgg/gzgg），新增采集**中标公告 40 条、更正公告 40 条**（`collectors/notice_zbgg.csv`、`notice_gzgg.csv`）；合同公告 htgg 频道 404，未采到；采集时间戳、来源 URL 保留 |
| 1.3 数据字典与缺失口径 | ✅（前一轮已产出） | `docs/DATA_DICT.md`、`docs/DATA_QUALITY.md` |
| 1.4 全过程公告关联链 | 🟡 部分 | `collectors/link_notices.js`：1,394 条公告 → **1,390 个项目**；`data/linked/projects.json`；含标段/包号签名与"编号不同绝不合并"约束；**跨类型关联 0 条**（原因见下） |
| 1.5 企业实体对齐 | ⛔ 未完成 | 缺企业工商/统一社会信用代码数据源；当前只有采购人名称（1,161 个）与初步规范化 `normBuyer`；金标集需人工/权威数据 |
| 1.6 时序竞争图谱 v1 | ✅（真实公告版） | `algorithms/graph/build_graph.py` → `data/graph/graph.json`：节点 **2,589**（项目 1,390 / 采购人 1,161 / 行业 8 / 省 30），边 **6,444**（发布 1,390、品目归属 1,390、地区 1,342、采购人-品目 1,196、采购人-地区 1,126），边带日期 |
| 1.7 as-of 快照与泄漏检测 | ✅ | `algorithms/features/make_asof_snapshot.py` → `data/features/asof_v1.json`（**1,390 条快照**，5 个特征）；`tests/test_no_leakage.py` **PASS**（as-of 与窗口独立重算一致，无结果类字段） |
| 1.8 标注与抽检机制 | ⛔ 未完成 | 公告类型目前来自频道标签（规则），企业对齐与条款类别标注需人工双标；本轮无标注人员 |

## 关键发现：跨类型关联为 0

- 中标公告（40）与更正公告（40）都只采到 **12-21** 当天（各 2 页）；
- 手中招标公告覆盖 12-04 ~ 12-21，而 12-21 的中标/更正公告对应的招标项目大多在更早时间发布（不在当前窗口）；
- 因此三类公告之间目前只有各自独立的簇；4 个"多公告簇"都是同日同类招标公告（同一采购项目的不同标段/包，按标段签名未能拆分的小部分）。
- 这不是算法失败，而是**窗口不重叠**：要得到跨类型关联，需要把 zbgg/gzgg 回翻到 12-04 之前足够多页，或把招标公告向前回溯数月。

## 运行命令

```bash
node collectors/ccgp.js --channel zbgg --pages 2 --detail true --delay 700 --out collectors/notice_zbgg.csv
node collectors/ccgp.js --channel gzgg --pages 2 --detail true --delay 700 --out collectors/notice_gzgg.csv
node collectors/link_notices.js
python algorithms/graph/build_graph.py
python algorithms/features/make_asof_snapshot.py
python tests/test_no_leakage.py
node tests/test_no_fabrication.js
```

## 遗留问题（下一轮）

1. 回溯招标公告历史（到数月前），让中标/更正公告能关联上；
2. 企业实体对齐：需要工商注册/统一社会信用代码数据或 200–300 对人工金标；现无来源，不伪造；
3. 标注抽检（1.8）需要人工或可用的标注方案；
4. 合同公告入口未找到（htgg 404）。
