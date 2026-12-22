# 标识手册 · B·标心 · 左侧竖干置顶版（docs/BRAND_ICON.md）

> 2026-12-22 · 标局品牌图标最终版 v10（恢复左侧竖干，几何同 v6）· **三块几何形拼成的 B，两个菱形字腔，左侧半幅竖干置顶完整显示** · 预览见 `shots/brand-icon-preview.png` · 实际页面见 `shots/brand-icon-home.png`

## 一、方案：B · 标心

**字母 B 是骨架，靶心是它的眼神。**

以圆头竖胶囊作 B 的左侧竖干（**宽度 26 → 13 减半**，再置顶完整显示），上、下两枚圆盘作字腹，拼出一个圆润、带拼接缝的字母 B；**两个孔都雕成菱形标点**——上小下大，像一双看向标的的眼。

| 部件 | 几何参数（128 网格） | 在图标里的角色 |
|---|---|---|
| 左侧圆头竖胶囊 | `rect x35 y20 w13 h88 rx6.5` | B 的竖干；最后绘制、置顶完整显示 |
| 上圆盘 | `circle c(65,42) r23` | B 的上字腹，内镂菱形字腔 `d=11.5` |
| 下圆盘 | `circle c(65,81) r28` | B 的下字腹，内镂菱形字腔 `d=14` |
| 铜金细缝 | 圆盘描边 `2.5` 的镂空 | 让几何形各自可见（被竖干盖住的部分不见） |
| 铜金印底 | `rect 128×128 rx32`，渐变 `#EACD7F → #B58932` | 承托整个 B 的金印 |

- **圆润**：竖干两端全圆角，字腹是两枚完整圆盘，印底圆角 32
- **竖条只留一半**：胶囊宽度 26 → 13（rx 13 → 6.5）
- **竖干置顶**：竖干在最上层、从顶到底完整显示；圆盘伸入竖干的金缝与弧线被竖干盖住
- **两个菱形孔**：上小（`d11.5`）下大（`d14`），金色透底，像两枚靶心
- **形似、神似**：仍是字母 B，仍是一击即中的靶心——**B 中有标，标在 B 中**
- **B 的三重含义**：Biao（标）· Bid（投标）· Bureau（局）

## 二、几何与颜色（SVG 实现）

以 128×128 网格为母版（`assets/logo.svg`）：

- 印底：`<rect width="128" height="128" rx="32" fill="url(#gold)"/>`
- 墨蓝渐变 `#15293C → #0B1621`：`<rect width="128" height="128" fill="url(#ink)" mask="url(#b-mask)"/>`
- `mask#b-mask`（`maskUnits="userSpaceOnUse"`，范围 0..128）的绘制顺序：
  1. 白：上圆盘 `(65,42) r23`、下圆盘 `(65,81) r28`
  2. 黑：两枚圆盘的 `stroke-width="2.5"` 描边（边界金缝）
  3. 黑：上菱形 `M65 30.5 L76.5 42 L65 53.5 L53.5 42 Z`；下菱形 `M65 67 L79 81 L65 95 L51 81 Z`
  4. **白（最后、最上层）**：左侧竖胶囊 `rect x35 y20 w13 h88 rx6.5`——完整显示，并盖住圆盘伸入竖干的金缝与弧线
- 结果：竖干在前的圆润 B；两枚透出金底的菱形字腔

## 三、文件

| 文件 | 说明 |
|---|---|
| `assets/logo.svg` | **主图标 v10**：B·标心 · 左侧竖干置顶版（128 网格矢量；几何同 v6） |
| `assets/logo-512.png` | 512×512 主图标位图 |
| `assets/favicon.png` | 192×192 站点 / 触屏图标 |
| `assets/favicon.ico` | 16 / 32 / 48 / 64 / 128 / 256 多尺寸站点图标 |
| `assets/logo-v9.svg` | 前序 v9「切边 + 右竖干」（保留备选） |
| `assets/logo-v8.svg` | 前序 v8「切边无竖干」（保留备选） |
| `assets/logo-v7.svg` | 前序 v7「中缝留白」（保留备选） |
| `assets/logo-v6.svg` | v6「竖干置顶」——v10 恢复了这套几何（保留） |
| `assets/logo-v5.svg` / `logo-v4.svg` / `logo-letter.svg` / `logo-target.svg` / `logo-dark.svg` | 更早的探索版本（保留备选） |
| `shots/brand-icon-preview.png` | 标识方案预览板（当前版 + v9→v10 对比） |
| `shots/brand-icon-home.png` / `brand-icon-search.png` | 当前版在单文件首页 / 检索页顶栏的实际效果 |
| `collectors/make-favicon.py` | 位图生成脚本（Pillow + numpy，8× 超采样；纯几何绘制） |

## 四、页面接入

- `index.html`：顶栏 `<img class="brand-seal" src="assets/logo.svg?v=20261222j" width="34" height="34">`；favicon / apple-touch-icon 已指向当前版
- `assets/style.css`：`.brand-seal` 34×34，保留轻投影
- `collectors/build-single.js`：单文件打包把 `logo.svg` 内联为 data URI
- 首页功能入口小方块（检 / 览 / 画 / 审…）是功能分类符号，不属于品牌图标，保持不变

## 五、使用约定

- 最小尺寸 16×16；32px 以上金缝与半幅竖干清晰
- 四周至少留出图标边长的 1/8 作为安全留白，不加额外边框或外发光
- 不改变竖干宽度 13、位置 x35..48；不改变铜金印底与墨蓝印纹的搭配
- v1–v9 均为探索存档，不替代当前主图标

## 六、复现

```bash
python collectors/make-favicon.py      # 生成 logo-512.png / favicon.png / favicon.ico
node collectors/build-single.js        # 重建 dist/标局.html（logo 已内联）
```

