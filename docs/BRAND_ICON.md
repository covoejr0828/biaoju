# 标识手册 · B·标心 · 切边几何版 · 右竖干（docs/BRAND_ICON.md）

> 2026-12-22 · 标局品牌图标 v9 · **两枚圆盘 + 两枚菱形字腔；左侧切边，右侧加上半幅竖干** · 预览见 `shots/brand-icon-preview.png` · 实际页面见 `shots/brand-icon-home.png`

## 一、方案：B · 标心（切边几何版）

**把左侧竖干去掉，让圆盘的竖向切边自己成为 B 的竖笔。**

按用户标注：黑色涂掉左侧圆头竖胶囊，黄色竖线（约 `x=46.5`）沿它的右缘切齐。上圆盘 `c(65,42) r23`、下圆盘 `c(65,81) r28` 的左侧被一条竖线裁平，两枚圆盘在中间仍相交；这条**竖向平边**直接充当 B 的竖笔，圆盘成为上下字腹。

- **圆润**：字腹是两枚完整圆盘（上小下大），上圆盘顶部、下圆盘底部与右侧全是圆弧
- **切边**：所有几何形沿同一条 `x=46.5` 竖线切平，左边没有独立的竖条
- **右竖干**：在右侧 `x=80..93, y=20..108` 加一根半幅圆头竖胶囊（13×88、r6.5），置顶、完整显示，与左切边呼应
- **两个菱形孔**：上 `d=11.5`、下 `d=14`，金色透底，是上一版「菱形标点」的延续
- **两圆相交**：按标注图的形状，上下圆盘中间保留透镜（眼形）金缝，不再拉开
- **形似、神似**：仍是字母 B，仍是一击即中的靶心——**B 中有标，标在 B 中**
- **B 的三重含义**：Biao（标）· Bid（投标）· Bureau（局）

## 二、几何与颜色（SVG 实现）

以 128×128 网格为母版（`assets/logo.svg`）：

- 印底：`<rect width="128" height="128" rx="32" fill="url(#gold)"/>`，渐变 `#EACD7F → #B58932`
- 墨蓝渐变 `#15293C → #0B1621`：`<rect width="128" height="128" fill="url(#ink)" mask="url(#b-mask)"/>`
- `mask#b-mask`（`maskUnits="userSpaceOnUse"`，范围 0..128）的绘制顺序：
  1. 白：上圆盘 `(65,42) r23`、下圆盘 `(65,81) r28`
  2. 黑：两枚圆盘的同半径 `stroke-width="2.5"` 描边（圆盘边界留 2.5 金缝）
  3. 黑：上菱形 `M65 30.5 L76.5 42 L65 53.5 L53.5 42 Z`；下菱形 `M65 67 L79 81 L65 95 L51 81 Z`
  4. 黑：左侧切边 `<rect x="0" y="0" width="46.5" height="128"/>`——把 `x<46.5` 全部裁掉，圆盘左缘成为竖向平边
  5. 白（最后、置顶）：右竖干 `<rect x="80" y="20" width="13" height="88" rx="6.5"/>`——右侧半幅圆头胶囊
- 左侧无竖干（切边本身是左竖笔），右侧为新增的半幅竖干

## 三、文件

| 文件 | 说明 |
|---|---|
| `assets/logo.svg` | **主图标 v9**：B·标心 · 切边几何版 · 右竖干（128 网格矢量） |
| `assets/logo-512.png` | 512×512 主图标位图 |
| `assets/favicon.png` | 192×192 站点 / 触屏图标 |
| `assets/favicon.ico` | 16 / 32 / 48 / 64 / 128 / 256 多尺寸站点图标 |
| `assets/logo-v8.svg` | 前序 v8「切边无竖干版」（保留备选） |
| `assets/logo-v7.svg` | 前序 v7「中缝留白版」（两圆分开 + 细竖干，保留备选） |
| `assets/logo-v6.svg` | 前序 v6「竖干置顶版」（保留备选） |
| `assets/logo-v5.svg` | 前序 v5「半幅竖干版」（保留备选） |
| `assets/logo-v4.svg` | 前序 v4「全宽竖干版」（保留备选） |
| `assets/logo-letter.svg` / `logo-target.svg` / `logo-dark.svg` | 前序 v3 / v2 / v1（保留备选） |
| `shots/brand-icon-preview.png` | 标识方案预览板（含 v8→v9 对比） |
| `shots/brand-icon-home.png` / `brand-icon-search.png` | 切边几何版在单文件首页 / 检索页顶栏的实际效果 |
| `collectors/make-favicon.py` | 位图生成脚本（Pillow + numpy，8× 超采样；纯几何绘制） |

## 四、页面接入

- `index.html`：顶栏 `<img class="brand-seal" src="assets/logo.svg?v=20261222i" width="34" height="34">`；favicon / apple-touch-icon 已指向 v9
- `assets/style.css`：`.brand-seal` 34×34，保留轻投影
- `collectors/build-single.js`：单文件打包把 `logo.svg` 内联为 data URI
- 首页功能入口小方块（检 / 览 / 画 / 审…）是功能分类符号，不属于品牌图标，保持不变

## 五、使用约定

- 最小尺寸 16×16；32px 以上切边与菱形清晰
- 四周至少留出图标边长的 1/8 作为安全留白，不加额外边框或外发光
- 不改变切边位置 `x=46.5`（它决定 B 的竖笔比例）；不改变铜金印底与墨蓝印纹的搭配
- v1–v8 保留为前序备选，不替代 v9 主图标

## 六、复现

```bash
python collectors/make-favicon.py      # 生成 logo-512.png / favicon.png / favicon.ico
node collectors/build-single.js        # 重建 dist/标局.html（logo 已内联）
```
