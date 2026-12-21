# 对外数字口径清单（docs/CLAIMS.md）

> 规则：本表之外的数字不得对外宣称；每个数字必须能指回数据文件或计算脚本。
> 核验日期：2026-12-21。数据会随定时任务增长，引用前请重新运行 `node tests/test_no_fabrication.js` 或统计命令核对。

| 编号 | 对外口径 | 当前值 | 来源 / 计算 |
|---|---|---|---|
| C-01 | 在库标讯 | 4,215 条 | `assets/data.js` 生成 2,901 + `window.REAL_TENDERS` 1,314（`loadRealData` 导入） |
| C-02 | 真实采集公告 | 1,314 条 | `assets/real-data.js`（中国政府采购网 + 湖北省公共资源交易平台） |
| C-03 | 合成演示样例 | 2,901 条 | `assets/data.js` 生成器；`is_synthetic=true` |
| C-04 | 真实数据时间范围 | 2026-12-04 至 2026-12-21 | `real-data.js` 的 publishDate |
| C-05 | 登记平台来源 | 178 个 | `assets/sources.js`（218 行平台清单去重） |
| C-06 | 探测可访问平台 | 153 / 218 | `collectors/platform-status.csv` 的"可访问=是"列 |
| C-07 | 行政区划节点 | 41,960 个（含根） | `assets/regions-full.js` 遍历计数 |
| C-08 | 省级行政区 | 31 个 | 同上 |
| C-09 | 行业分类 | 28 个（8 常驻 + 20 扩展） | `DB.industries` / `DB.extraIndustries` |
| C-10 | 企业主体 | 32 家（合成演示） | `DB.companies` |
| C-11 | 投标明细 | 11,088 条（合成演示） | `DB.bids` |
| C-12 | 评分因子对账 | 合成样例 3,795 条时 0 误差（历史）；现抽样 300 条 0 误差 | `tests/test_no_fabrication.js`、历史对账脚本 |
| C-13 | 性能实测 | 300 次 Go/No-Go：552ms → 51ms | 本地实测（缓存优化前/后） |
| C-14 | 定时更新 | 每 6 小时；累计新增 1,314 条真实公告 | `C:\Users\ASUS\.biaoju\update.log` |
| C-15 | 单文件版体积 | 约 1.3 MB | `dist/标局.html` |
| C-16 | 自动更新 | 本地 Windows 计划任务 `BiaojuAutoUpdate` | 任务计划程序 |
| C-17 | 真实公告缺失字段 | 预算 35、开标 2、编号 202、省级 16、市级 261、区县 605 | `docs/DATA_QUALITY.md` 统计命令 |
| C-18 | 金额分类（预算口径，A–G 七档 + 未载明） | 全库 4,215 = 有效预算 4,180 + 未载明 35；仅真实 1,314 = 有效 1,279 + 未载明 35；逐档条数见 docs | `docs/AMOUNT_CLASSIFICATION.md`、`data/stats/amount_class_stats.json`（`node experiments/amount_class_stats.js`） |

## 禁止使用的说法（阶段 0 口径纪律）

- 不得说"覆盖全国所有平台"：登记 178 个来源，真实采集仅 2 个官方来源（中国政府采购网、湖北省公共资源交易平台）。
- 不得把 2,901 条合成样例当作真实数据或用于任何"准确率/显著"结论。
- 不得说"实时"：数据更新为每 6 小时定时更新。
- 不得把合成数据的"因子对账零误差"说成模型有效性证据（对账只证明加法一致，不证明预测准确）。
- 不得说"已接入大模型/AI 审查"：页面上的"AI 摘要""AI 资格"是规则引擎/模板生成。
- 不得说"与任何监管机构合作"或"官方委托"。
