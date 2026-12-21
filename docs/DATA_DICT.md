# 数据字典（docs/DATA_DICT.md）

> 阶段 1 起步文档（基于阶段 0 代码现状整理）。字段名称与 `assets/data.js` 中项目对象字段一致。

## 一、核心字段

| 字段 | 类型 | 可空 | 口径 / 单位 | 缺失处理 |
|---|---|---|---|---|
| id | string | 否 | 记录主键（合成 P2026-xxxx / 导入 IMP-xxxx） | — |
| title | string | 否 | 公告标题 | 缺失则该行不入库（bad++） |
| code | string | 是 | 项目编号（公告原文载明才填） | 缺失为空，`code_missing=true`，不编造 |
| buyerName | string | 是 | 采购人名称 | 缺失为空，`buyer=null`，不拼接区县名 |
| budget | number | 是 | 预算（万元） | 缺失为 0，`budget_missing=true`，禁用规模适配/报价/期望收益 |
| amount_class（派生，不落库） | object | 否 | 按 `budget` 分 A–G 七档（含下限、不含上限）+「未载明」；由 `assets/amount-class.js` 的 `AmountClass.classify()` 计算 | 预算为 0/空/非正数 → `na`「未载明」，不补值、不参与分档 |
| publishDate | string | 是 | 发布日期 YYYY-MM-DD | 缺失为空，不进入时间筛选/as-of 特征 |
| deadline | string | 是 | 开标/截止日期 YYYY-MM-DD | 缺失为空，`daysLeft=null`，不排序为"即将开标" |
| deadline_missing / publishDate 缺失 | bool | — | 缺失标记 | 同上 |
| province / city / county / town | string | 是 | 行政区划名称逐级 | 能到哪级算哪级，不补值 |
| regionId / regionPath | string | 否 | 区划树节点 id / 全路径 | 缺失按「其他 › 未标注地区」挂载 |
| industry | string | 否 | 28 类之一（8 常驻 + 20 扩展） | 缺省按标题关键词推断 |
| source / sources / sourceCount | string / array / number | 否 | 主来源 / 全部来源 / 来源数 | 导入默认"用户导入" |
| url / source_url | string | 是 | 原文链接 | 真实采集均有链接；缺失按空处理 |
| collected_at | string | 是 | 采集/导入时间（ISO） | 合成数据为空 |
| is_synthetic | bool | 否 | true=程序生成演示样例；false=真实采集或用户导入 | 查询可按此过滤 |
| confidence | string/null | 是 | high / medium / low（按编号、日期、预算完整性） | 合成数据为 null |
| imported | bool | 否 | true=来自公开采集或用户导入（触发拒判） | — |
| real | bool | 否 | true=公开采集（区别于"外部导入"） | — |
| sourceCount | number | 否 | 多平台同步数（合成按哈希分配） | — |

## 二、合成样例专有（算法演示用，不得当作真实证据）

| 字段 | 说明 |
|---|---|
| bids[] | 投标明细：companyId、price、discount、result（中标/废标/弃标/未中标）、consortium |
| bidderIds | 投标人列表（仅已开标合成项目；未开标为空） |
| reqs[] | 资格条件模板（合成项目生成；导入项目为行业模板，非原文） |
| clauses[] / doc | 原文锚点（合成项目为模板生成；**非真实招标文件抽取**） |
| buyer.topShare / payDelay / disputes / reviews | 采购方画像（合成项目内置；真实采购方 `unknown:true`，不显示这些值） |

## 三、缺失字段处理规则（阶段 0 起生效）

1. 预算缺失 → 不使用预算做任何计算（排序/推荐/报价/期望收益），金额分类归「未载明」；详见 `docs/AMOUNT_CLASSIFICATION.md`。
2. 开标时间缺失 → daysLeft=null，不按"未开标"或"已开标"处理，排序沉底。
3. 采购人缺失 → 不创建采购方画像，不评估付款。
4. 编号缺失 → 不生成仿真的"项目编号"；按 标题+来源+日期 去重，置信度 low。
5. 导入/真实公告一律 `goNoGo → abstain`：不输出分数、竞对、报价。
