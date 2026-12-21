# 数据质量报告（docs/DATA_QUALITY.md）

> 阶段 1 起步统计。统计日期 2026-12-21，真实采集公告共 **1,314 条**（定时更新仍在持续增长，引用前请重新统计）。

## 一、缺失统计（真实采集公告）

| 字段 | 缺失条数 | 缺失率 | 2.0 处理规则 |
|---|---|---|---|
| budget 预算 | 35 | 2.7% | 置 0 + `budget_missing`，禁用规模适配 / 报价 / 期望收益 |
| deadline 开标时间 | 2 | 0.2% | 置空，`daysLeft=null`，不参与时间排序 |
| publishDate 发布日期 | 0 | 0% | — |
| code 项目编号 | 202 | 15.4% | 置空，`code_missing`，`confidence=low`，按标题+来源+日期去重 |
| province 省级 | 16 | 1.2% | 按可用粒度降级，不补值 |
| city 市级 | 261 | 19.9% | 同上 |
| county 区县 | 605 | 46.0% | 同上 |
| buyer 采购人 | 0 | 0% | — |
| url 原文链接 | 0 | 0% | — |

（对比指南附录 C 引用的旧口径：预算 10、开标 1、编号 109、省 17、市 256、县 351，对应当时 894 条；数字变化来自后续定时采集新增公告。）

## 二、统计方法（可复现）

```js
global.window = global;
require('./assets/regions-full.js'); require('./assets/sources.js');
require('./assets/data.js'); require('./assets/real-data.js');
const DB = window.DB; DB.api.importProjects(window.REAL_TENDERS);
const real = DB.projects.filter(p => p.imported);
const missing = fn => real.length - real.filter(fn).length;
console.log({ total: real.length, budget: missing(p => p.budget > 0), deadline: missing(p => !!p.deadline),
  code: missing(p => !!p.code), province: missing(p => !!p.province && p.province !== '其他'),
  city: missing(p => !!p.city), county: missing(p => !!p.county) });
```

## 三、质量问题记录

1. **真实公告只有公告级字段**，没有投标人名单、报价、开标结果、合同公告——这是阶段 1 的关键缺口，也是 `docs/ROUTE_DECISION.md` 触发"主线路由切换"的直接依据。
2. 区县/市级缺失率高，来自公告正文中地址信息不足；按指南要求**不补值**，仅按可用粒度使用。
3. 合成样例（2,901 条）的所有统计（投标明细 11,088 条、企业 32 家）**不属于真实数据质量范围**，只能用于界面联调。

## 四、下一步（阶段 1，未执行）

- 扩展公告类型（变更 / 中标候选人 / 中标结果 / 合同公告）采集，建立全过程关联链；
- 企业实体对齐金标集（200–300 对）；
- as-of 特征快照与泄漏检测（`tests/test_no_leakage.js`，当前尚无该文件）。
