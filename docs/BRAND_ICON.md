# 标识手册 · B·标心 · 几何拼接版 · 半幅竖干（docs/BRAND_ICON.md）

> 2026-12-22 · 标局品牌图标 v5 · **三块几何形拼成的 B，两个菱形字腔，左侧竖干宽度减半** · 预览见 `shots/brand-icon-preview.png` · 实际页面见 `shots/brand-icon-home.png`

## 一、方案：B · 标心（几何拼接版）

**三个几何形，拼出一个有靶心的 B。**

以圆头竖胶囊作 B 的竖干（**宽度减半：26 → 13**），上、下两枚圆盘作字腹，拼出一个圆润、带拼接缝的字母 B；**两个孔都雕成菱形标点**——上小下大，像一双看向标的的眼。

| 部件 | 几何参数（128 网格） | 在图标里的角色 |
|---|---|---|
| 圆头竖胶囊 | `rect x35 y20 w13 h88 rx6.5`（原为宽 26 / rx13） | B 的竖干（半幅宽、两端全圆角） |
| 上圆盘 | `circle c(65,42) r23` | B 的上字腹，内镂菱形字腔 `d=11.5` |
| 下圆盘 | `circle c(65,81) r28` | B 的下字腹，内镂菱形字腔 `d=14` |
| 铜金细缝 | 两个圆盘描边 `2.5` 的镂空 | 让三块几何形各自可见，读得出「拼接」 |
| 铜金印底 | `rect 128×128 rx32`，渐变 `#EACD7F → #B58932` | 承托整个 B 的金印 |

- **圆润**：竖干两端全圆角，字腹是两枚完整圆盘，印底圆角由 28 加圆到 32
- **竖条只留一半**：左侧圆头胶囊宽度 26 → 13（rx 13 → 6.5），从「一根柱」收成「一笔细金线」
- **几何明显**：圆头胶囊 + 两枚圆盘 + 两枚菱形 = 五个可以指认的几何元素；2.5 的铜金细缝把拼接关系画出来
- **两个菱形孔**：上小（`d11.5`）下大（`d14`），都是上一版「菱形标点」的延续；金色透底，像两枚靶心
- **形似、神似**：仍是字母 B，仍是一击即中的靶心——**B 中有标，标在 B 中**
- **B 的三重含义**：Biao（标）· Bid（投标）· Bureau（局）

## 二、几何与颜色（SVG 实现）

以 128×128 网格为母版（`assets/logo.svg`）：

- 印底：`<rect width="128" height="128" rx="32" fill="url(#gold)"/>`
- 墨蓝渐变 `#15293C → #0B1621`：`<rect width="128" height="128" fill="url(#ink)" mask="url(#b-mask)"/>`
- `mask#b-mask`（`maskUnits="userSpaceOnUse"`，范围 0..128）：
  1. 白：胶囊竖干 `(35,20) 13×88 r6.5`、上圆盘 `(65,42) r23`、下圆盘 `(65,81) r28`（三块取并集 = B 的圆润外轮廓）
  2. 黑：两枚圆盘的同半径 `stroke-width="2.5"` 描边（沿边界切出 2.5 的金缝）
  3. 黑：上菱形 `M65 30.5 L76.5 42 L65 53.5 L53.5 42 Z`；下菱形 `M65 67 L79 81 L65 95 L51 81 Z`
- 结果：三块墨蓝几何形 + 两枚透出金底的菱形字腔，外轮廓由三块并集自然拼成 B

## 三、文件

| 文件 | 说明 |
|---|---|
| `assets/logo.svg` | **主图标 v5**：B·标心 · 几何拼接版 · 半幅竖干（128 网格矢量） |
| `assets/logo-512.png` | 512×512 主图标位图 |
| `assets/favicon.png` | 192×192 站点 / 触屏图标 |
| `assets/favicon.ico` | 16 / 32 / 48 / 64 / 128 / 256 多尺寸站点图标 |
| `assets/logo-v4.svg` | 前序 v4「全宽竖干版」（保留备选） |
| `assets/logo-letter.svg` | 前序 v3「字标版 B」（单菱形下字腔，保留备选） |
| `assets/logo-target.svg` | 前序 v2「金印靶心」（完整靶环，保留备选） |
| `assets/logo-dark.svg` | 前序 v1「墨底金靶」（保留备选） |
| `shots/brand-icon-preview.png` | 标识方案预览板（几何部件、参数、配色、尺寸、前序版本） |
| `shots/brand-icon-home.png` / `brand-icon-search.png` | 几何拼接版在单文件首页 / 检索页顶栏的实际效果 |
| `collectors/make-favicon.py` | 位图生成脚本（Pillow + numpy，8× 超采样；纯几何绘制，不依赖字体） |

## 四、页面接入

- `index.html`：顶栏 `<img class="brand-seal" src="assets/logo.svg?v=20261222e" width="34" height="34">`；favicon / apple-touch-icon 已指向 v5
- `assets/style.css`：`.brand-seal` 34×34，保留轻投影
- `collectors/build-single.js`：单文件打包把 `logo.svg` 内联为 data URI
- 首页功能入口小方块（检 / 览 / 画 / 审…）是功能分类符号，不属于品牌图标，保持不变

## 五、使用约定

- 最小尺寸 16×16；16px 时两枚菱形仍可辨为两个亮点，32px 以上金缝与半幅竖干清晰
- 四周至少留出图标边长的 1/8 作为安全留白，不加额外边框或外发光
- 不拆用胶囊、圆盘或菱形作其他品牌标记；不改变铜金印底与墨蓝印纹的搭配
- v1–v4 保留为前序备选，不替代 v5 主图标

## 六、复现

```bash
python collectors/make-favicon.py      # 生成 logo-512.png / favicon.png / favicon.ico
node collectors/build-single.js        # 重建 dist/标局.html（logo 已内联）
```
