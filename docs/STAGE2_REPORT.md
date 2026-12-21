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
- 结果：32 份可用文档 → **1,461 条候选条款**：否决项 406、联合体 355、资质 309、财务 267、人员 77、业绩 47。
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

## 2.6 三方案对比（未做）

纯 LLM / RAG / RAG+规则校验 需要 LLM API 密钥；本轮没有可用密钥，未执行，也未编造结果。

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
