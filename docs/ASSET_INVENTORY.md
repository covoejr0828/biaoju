# 资产清单（docs/ASSET_INVENTORY.md）

> 阶段 0 · 0.3　盘点日期 2026-12-21　对应仓库 `covoejr0828/biaoju`（1.0 线上版）+ 本地工作副本 `biaoju/`

## 一、运行时代码（网页本体）

| 路径 | 作用 | 类型 |
|---|---|---|
| `index.html` | 唯一入口（多文件版），哈希路由 SPA | 页面 |
| `assets/app.js` | 应用层：路由、看板/检索/详情/画像/导入、交互 | 前端脚本 |
| `assets/data.js` | 合成数据生成 + 算法 API（goNoGo / overlap / fingerprint / abnormalScore / checkQualification / quoteTiers / predictBidders / finOf / payOf）+ importProjects | 数据层 |
| `assets/amount-class.js` | 金额分类（预算口径）：A–G 七档 + 未载明；`AmountClass.classify/counts` | 口径模块 |
| `assets/real-data.js` | 真实采集数据（window.REAL_TENDERS，当前 1,314 条） | 数据 |
| `assets/regions-full.js` | 民政部四级行政区划（41,960 节点） | 数据 |
| `assets/sources.js` | 178 个平台来源登记 | 数据 |
| `assets/style.css` | 视觉样式 | 样式 |
| `assets/back-arrow.png` | 返回图标（白色） | 图片 |
| `assets/logo.svg` / `logo-512.png` | 标局品牌图标「B·标心」左侧竖干置顶版（v10，几何同 v6）：左侧 13×88 圆头竖胶囊置顶 + 上/下圆盘 + 两枚菱形字腔（矢量 / 512 位图） | 图片 |
| `assets/logo-v9.svg` / `logo-v8.svg` / `logo-v7.svg` / `logo-v6.svg` / `logo-v5.svg` / `logo-v4.svg` / `logo-letter.svg` / `logo-target.svg` / `logo-dark.svg` | 前序版本：右竖干（v9）/ 切边无竖干（v8）/ 中缝留白（v7）/ 竖干置顶（v6）/ 半幅竖干（v5）/ 全宽竖干（v4）/ 字标版（v3）/ 金印靶心（v2）/ 墨底金靶（v1），保留备选 | 图片 |
| `assets/favicon.ico` / `favicon.png` | 站点图标（B·标心 左侧竖干置顶版 v10，由 `make-favicon.py` 生成） | 图片 |
| `assets/fengshui-bg-1920.jpg` / `fengshui-bg-2560.jpg` / `fengshui-bg-2560.png` | 新中式风水招财网站背景（招财进宝 · 山水聚宝盆）；详见 `docs/FENGSHUI_BG.md` | 背景图 |
| `dist/标局.html` | 单文件离线版（内联 CSS/JS/数据/图标） | 产物 |

## 二、数据与证据文件

| 路径 | 说明 |
|---|---|
| `collectors/real-ccgp.csv` | 中国政府采购网采集原始 CSV（定时更新覆盖） |
| `collectors/xiangyang.csv` | 襄阳辖区采集 CSV（定时更新覆盖） |
| `collectors/platform-status.csv` | 218 个平台探测结果（153 可访问） |
| `collectors/platform-status` | 探测脚本见 `probe-platforms.js` |
| `tests/test_no_fabrication.js` | 阶段 0 防伪造单测（23 条断言） |
| `tests/test_amount_class.js` | 金额分类边界 / 缺失值 / 库内计数一致性单测（16 条断言） |
| `experiments/amount_class_stats.js` → `data/stats/amount_class_stats.json` | 金额分类统计脚本与 2026-12-21 快照 |
| `docs/AMOUNT_CLASSIFICATION.md` | 金额分类口径、断点法规依据、分布与限制 |
| `docs/BRAND_ICON.md` | B·标心 左侧竖干置顶版（v10）图标方案、几何颜色、文件与使用约定 |
| `shots/brand-icon-preview.png` | B·标心 左侧竖干置顶版标识预览板（含 v9→v10 对比） |
| `shots/fengshui-bg-preview.png` / `fengshui-bg-demo.png` | 招财风水背景 1280 预览 / 网站文字叠加排版演示 |
| `docs/FENGSHUI_BG.md` | 招财风水背景图说明、寓意与网站使用建议 |
| `shots/amount_class_*.png` | 金额分类页面截图（看板 / 检索 / 详情 / 详情·未载明） |
| `docs/*.md` | 阶段 0 文档（本目录） |
| `shots/*.png` | 关键页面截图（本地） |

## 三、采集与工具脚本

| 脚本 | 作用 |
|---|---|
| `collectors/ccgp.js` | 中国政府采购网列表+详情采集（Node 内置模块，无限速依赖） |
| `collectors/hubei-xy.js` | 湖北省公共资源交易平台 JSON 接口采集（襄阳 area 007） |
| `collectors/to-js.js` | CSV → `assets/real-data.js` |
| `collectors/merge-real.js` | 历史 + 新增增量合并去重（编号+标题；无编号按标题+来源+日期） |
| `collectors/probe-platforms.js` | 218 平台可访问性探测 |
| `collectors/build-regions.py` | 民政部区划文档 → `regions-full.js` |
| `collectors/build-sources.py` | 平台清单 xlsx → `sources.js` |
| `collectors/build-single.js` | 打包单文件 `dist/标局.html` |
| `collectors/make-favicon.py` | 生成站点图标 |
| `collectors/make-back-icon.py` | 从参考图提取白色返回箭头 |
| `collectors/deploy-github.js` | 用 GitHub API 上传仓库结构并开启 Pages |
| `collectors/deploy-gitee.js` | 码云版上传脚本（码云 Pages 已于 2024-05 下线，仅作仓库备份） |
| `collectors/cleanup-github.js` | 一次性清理根目录散落文件 |
| `collectors/md2docx.py` | 竞赛说明 Markdown → Word |

## 四、外部运行件（不在仓库内）

| 位置 | 说明 |
|---|---|
| `C:\Users\ASUS\.biaoju\update.js` / `update.bat` / `run.vbs` | 本地定时更新入口（每 6 小时，隐藏窗口） |
| `C:\Users\ASUS\.biaoju\node.exe` | 便携 Node 运行时 |
| `C:\Users\ASUS\.biaoju\token.txt` | GitHub 令牌（**不入仓库、不对外**） |
| `C:\Users\ASUS\.biaoju\update.log` | 定时更新日志 |
| Windows 计划任务 `BiaojuAutoUpdate` | 每 6 小时触发一次 |

## 五、数据来源与真实性

- 真实数据：中国政府采购网（www.ccgp.gov.cn）公开招标公告；湖北省公共资源交易平台·襄阳（公开接口）。
- 合成数据：`assets/data.js` 生成器按区划、行业、预算区间等规则生成，**仅用于界面联调与压力演示**，带 `is_synthetic=true`。
- 平台来源登记（178）来自《主流招标平台清单.xlsx》去重；探测脚本只访问公开首页，未绕过登录/验证码。
