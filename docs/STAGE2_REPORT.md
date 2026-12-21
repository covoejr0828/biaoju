# 阶段 2 执行记录 · 招标文件条款 → 可执行规则（规则版基线）

> 2026-12-21。语料：`data/raw/files/`（中国政府采购网 20 个附件，31.5 MB）。
> 说明：本轮为**规则版基线**，未进行人工金标标注，未接入任何 LLM；不能宣称准确率。

## 2.1 文件解析（已完成）

- 工具：pdfplumber 0.11.11（本轮 pip 安装）；docx 用 python-docx；zip 递归解析条目。
- 脚本：`algorithms/doc/parse_pdf.py` → `data/clauses/parsed/*.json`（每份文档：页数 + 每页文本 + 元数据）。
- 结果：20 个附件 → **36 份文档**（pdf/docx/zip 内条目），**763 页、725,270 字**；2 份旧版 `.doc` 不支持；其中 1 份 pdf（HTQ 招标公告）解析为 0 字（疑似扫描件，需 OCR）。

## 2.2 条款切分与分类（规则版基线）

- 脚本：`algorithms/doc/split_clauses.py` → `data/clauses/split/clauses_v1.json`
- 规则：关键词词典命中 → 六类（资质/业绩/财务/人员/联合体/否决项）；命中即给置信度 0.45–0.95。
- 结果：32 份可用文档 → **1,461 条候选条款**：资质 406、联合体 355、财务 309、否决项 267、人员 77、业绩 47。
- 问题（已知）：关键词会命中模板性文字（比如联合体承诺、免责说明），条款边界较粗（按行切分）；需要人工金标集评估。

## 2.3 规则 DSL（已完成并有单测）

- `algorithms/rules/dsl.py`：`evaluate(node, ctx)` 支持 AND / OR / NOT / HAS_CERT / COUNT_GE(带 window_months) / AMOUNT_GE / NUM_GE / FACT；`validate()` 做结构校验。
- `tests/test_rule_dsl.py`：**14/14 通过**（AND/OR/NOT、阈值、时间窗、缺失指标不通过、结构校验）。

## 2.4 证据绑定与规则抽取（规则版，覆盖率低）

- `algorithms/rules/extract_rules.py` → `data/clauses/rules_v1.json`
- 抽取到 **35 条规则**，全部是 `HAS_CERT` 模板（来自「具备…资质」句式）；veto 规则 0 条。
- 每条规则带 `clause_id / doc_id / page / quote / extract_confidence / rule_version` —— 100% 有证据（页码 + 原文片段）。
- 局限：规则版只覆盖了最简单的「具备…资质」句式；业绩/财务条款因表述差异大未抽出；不少 HAS_CERT 是模板性文字（如"翻译资质"），**真实准确率未经人工评估，不能对外宣称准确率**。

## 2.5 金标集（未做）

需要人工复核 200–300 份条款（正例/反例/边界），目前 0 条人工金标。未用规则输出冒充金标。

## 2.6 三方案对比（已完成试点，弱金标，非人工金标）

获得百炼 API Key 后，用 `experiments/clause/run_compare.py` 跑了试点：

- 模型：**qwen-plus**（阿里云百炼，OpenAI 兼容端点），temperature=0，response_format=json_object
- 样本：六类条款各分层抽 3 条，共 **18 条**（不是 200–300 份人工金标）
- 金标：**弱金标**＝`split_clauses.py` 的关键词规则标签（未经人工复核，存在循环评估风险）
- 三种方案：A 纯 LLM；B 附 3 条 n-gram 相似检索示例（RAG 简易版）；C 在 B 上做规则校验（DSL 结构校验 + evidence 原文子串校验 + 否决词强规则覆盖）

| 方案 | 解析成功 | 与弱金标类型一致率 | 输出规则数 | 规则结构合法率 | 证据为原文子串率 | 否决召回 | 平均耗时 |
|---|---|---|---|---|---|---|---|
| A 纯 LLM | 18/18 | 0.889 | 9 | 1.000 | 0.944 | 1.0 | 1.47s |
| B RAG | 18/18 | 1.000 | 9 | 1.000 | 0.944 | 1.0 | 1.65s |
| C RAG+规则校验 | 18/18 | 1.000 | 9 | 1.000 | **1.000** | 1.0 | 2.40s |

解读（须谨慎）：唯一可说的收益是 **C 把证据子串率从 0.944 提到 1.000**（B 中 1 条 evidence 不原文一致，C 被强制替换为原文子串）；类型一致率、规则合法率差异在 18 条样本下没有统计意义（无置信区间、无显著性检验）。**不能宣称 RAG/C 显著优于 A**。

产物：`experiments/clause/pilot_raw.json`（每条方案的原始模型输出）、`experiments/clause/pilot_metrics.csv`。

> 第一次运行误把弱标签"条款类型"放进提示词，已发现并修正后重跑（本次数字为修正后的结果）。

### 全量扩样结果（1,461 条 × A/B/C = 4,383 次调用，2026-12-21）

- 脚本：`experiments/clause/run_compare_full.py`（并发 8，断点续跑）；约 15.6 分钟跑完，**0 次错误**
- 汇总：`experiments/clause/full_metrics.csv`、`full_summary.json`；原始输出 `full_raw.jsonl`
- **仍是弱金标（规则分类标签）——不是准确率，不能对外当准确率引用**

| 方案 | n | 解析成功 | 与弱金标类型一致率 | 输出规则数 | 规则结构合法率 | 证据为原文子串率 |
|---|---|---|---|---|---|---|
| A 纯 LLM | 1461 | 1461 | 0.859 | 991 | 0.992 | 0.848 |
| B RAG | 1461 | 1461 | 0.869 | 1024 | 0.994 | 0.854 |
| C RAG+规则校验 | 1461 | 1461 | 0.864 | 1022 | 1.000 | **1.000** |

**看这组数字能说什么**：

- C 的证据原文子串率 100%（B 为 85.4%），说明规则校验的“证据必须是原文连续子串”这一约束在**全量**上稳定生效（A/B 有约 15% 证据引文并非原文精确子串）。
- 三方案与弱标签的一致率只差 1 个百分点左右（85.9% vs 86.9% vs 86.4%），**没有显著差异**；B 的 RAG 相对 A 仅有边际提升，C 的规则校验也没有提升类型一致率。
- 规则合法率接近 1，C 达到 1.000（校验后把不合法规则丢弃/修正）。
- 仍然未计算**误判为通过率**等真正业务指标——需要人工金标（方案见 `docs/CLAUSE_EVAL_PLAN.md`）。

**与试点（18 条）对照**：18 条时 B/C 的 type agreement 是 1.000，全量降到 0.864–0.869 → 小样本结果明显偏乐观，扩样是必要的。

## 2.7 指标（见 `experiments/clause/metrics.csv`）

已记录可复现的数字：解析页数、字符、条款数、类型分布、规则数、证据绑定率、单测通过数。准确性指标（误判为通过率、证据定位准确率等）待金标集完成后才能计算。

## 2.8 服务化（未做）

FastAPI 未安装（本轮未装）；计划接口 `POST /clause/extract`、`POST /clause/evaluate`。

## 复现命令

```bash
python algorithms/doc/parse_pdf.py
python algorithms/doc/split_clauses.py
python tests/test_rule_dsl.py
python algorithms/rules/extract_rules.py
```

## 下一步（优先级）

1. 接入 LLM API 做条款抽取（A/B/C 三方案），或先做小规模人工金标（50–100 条）来评估规则版基线；
2. 改进切分（按编号/条款段落合并，按"第X章/第X条"切），过滤模板重复文本；
3. 覆盖更多规则类型（业绩计数、财务金额、人员配置、否决项 veto）；
4. 加 FastAPI 服务（/clause/extract、/clause/evaluate）。
