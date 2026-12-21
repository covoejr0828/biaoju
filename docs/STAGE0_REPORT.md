# 阶段 0 执行记录（数据可信度止血）· 标局 2.0

> 依据《标局 2.0 · 优化分步制作指南》阶段 0（W1–W2）执行。
> 执行日期：2026-12-21　执行环境：本机（Windows / Node 24 / Python 3.13 bundled），未安装 Docker、PostgreSQL、Git，故 0.1、0.2、0.8 的容器/CI 部分未执行（见文末"未完成项"）。

## 一、本阶段完成的代码改造（0.4 / 0.5）

### 1. 导入逻辑不再编造数据（0.4）

| 改造前（1.0） | 改造后（阶段 0） |
|---|---|
| 预算缺失 → `Math.round(rf(80,1800))` 随机生成 | 预算缺失 → 0，`budget_missing=true`，页面显示"未载明" |
| 发布日期缺失 → 随机生成 TODAY 前 20 天内日期 | 发布日期缺失 → 空字符串，不参与时间筛选与排序 |
| 开标时间缺失 → `addDays(pub,20)` 推算 | 开标时间缺失 → 空字符串，`daysLeft=null`，倒计时显示"开标时间未载明" |
| 无编号 → 生成 `IMP-xxxx` 当作项目编号 | `code=''`，内部记录 id 仍为 IMP-xxxx；按"标题+来源+日期"去重；`code_missing=true`、`confidence='low'` |
| 无采购人 → 用区县名拼"未标注采购人" | `buyerName=''`、`buyer=null`；`buyer_missing=true` |

### 2. 真实/导入公告一律拒判（0.4）

- `goNoGo()` 对 `project.imported` 直接返回 `abstain:true, score:null, light:'unknown', label:'数据不足，暂不判断'`，`factors=[]`、`comps=[]`。
- `predictBidders()` → `[]`；`competitorsOf()` → `[]`；`quoteTiers()` → `null`。
- 页面表现：详情页「胜率推演」变为拒判说明（列出缺什么、字段状态）；「竞争画像」不再展示推演对手；「决策速览」显示数据不足；检索列表不显示评分排序，沉底；看板「高潜机会推荐」不再推荐拒判项。
- 「资格审查」标题对导入数据改为「资格审查 · 行业模板参考（非原文结论）」，不再输出"存在缺口，直接投标将触发废标"的结论。
- 「履约风险」对 `unknown:true` 的采购方不再展示资金集中度/付款周期等默认值，改为"暂无数据"。

### 3. 真实/合成强制隔离（0.5）

新增字段（每条标讯）：

| 字段 | 合成样例 | 真实采集/外部导入 |
|---|---|---|
| `is_synthetic` | `true` | `false` |
| `source_url` | `''` | 原文链接 |
| `collected_at` | `''` | 采集/导入时间 ISO 字符串 |
| `confidence` | `null` | `high`/`medium`/`low`（按编号/日期/预算完整性） |
| `code_missing` / `budget_missing` / `deadline_missing` / `buyer_missing` | — | 布尔缺失标记 |

检索页筛选面板新增「数据范围」：**全部（含演示样例） / 仅真实数据**。

> 2026-12-21 后续调整：按用户要求，检索页已删除「数据范围」筛选组、不再显示；`is_synthetic` 标记、卡片来源标签与合成区块提示保留。

> 与指南 0.5 的偏差：指南要求"查询默认过滤合成数据"。考虑到当前真实数据只有公开公告、没有任何投标明细，若默认仅真实会让全部推演功能为空转演示；本轮保留默认"全部"并在卡片上逐条标注「真实抓取 / 外部导入」，同时提供一键切换「仅真实数据」。待真实数据规模满足阶段 1 后，将默认值切换为「仅真实」。
> 看板「开标结果复盘」标题已加注"演示样例数据（合成）"，避免把合成结果当作验证证据。

### 4. 防伪造单测（0.4 验收）

- 新增 `tests/test_no_fabrication.js`（Node 原生断言，零依赖）。
- 运行：`node tests/test_no_fabrication.js` → **23/23 通过**。
- 覆盖：缺预算/日期/开标/编号/采购人不补值；导入记录字段与缺失标记；拒判返回结构；`predictBidders/competitorsOf/quoteTiers` 空返回；全部真实采集公告无一条带分数；合成样例仍可评分且因子对账（抽样 300 条 0 误差）；缺编号记录重复导入去重。

## 二、文档产出（0.3 / 0.6 / 0.7）

| 指南要求 | 产出 |
|---|---|
| 0.3 资产盘点 | `docs/ASSET_INVENTORY.md` |
| 0.6 材料口径修正 | `docs/CLAIMS.md`；README 顶部补充阶段 0 说明 |
| 0.7 合规复核 | `docs/COMPLIANCE_CHECK.md` |
| 0.1 / 0.8 环境与容器 | 未执行，见下 |

## 三、未完成项（需要条件，如实记录）

| 项 | 状态 | 原因 |
|---|---|---|
| 0.1 Python/Docker/PostgreSQL/Git 环境安装 | 未执行 | 本机无 Docker、PostgreSQL、Git；Python 与 Node 为 DSH 运行时自带的便携版本 |
| 0.2 `biaoju2` monorepo 与私有仓库 | 未执行 | 未安装 git；如需可用 GitHub API 建独立仓库（现有 `covoejr0828/biaoju` 为 1.0 仓库） |
| 0.8 Docker Compose 三服务骨架 + CI | 未执行 | 依赖 Docker；需团队在装有 Docker 的机器上补 |
| 指南要求的 GitHub Actions CI 跑单测 | 未执行 | 可把 `tests/test_no_fabrication.js` 挂到现有 workflow（待确认后加） |

## 四、执行后状态快照（2026-12-21）

- 在库标讯：**4,215 条** = 合成 2,901 + 真实采集 1,314（定时任务持续新增）
- 真实采集缺失：预算 35、开标时间 2、项目编号 202、省级 16、市级 261、区县 605（共 1,314 条）
- `node tests/test_no_fabrication.js`：23/23
- 检索页、真实标讯详情页、看板截图核对：渲染正常，真实标讯显示"数据不足，暂不判断"
