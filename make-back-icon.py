#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""从参考图里提取返回箭头，去底色、改白色，输出透明 PNG。"""
from PIL import Image

SRC = r'C:\Users\ASUS\.dsh\attachments\v1\objects\2d\2d36ae7de004271080e46164b3208109acca72f26ef2d03e61df7951c70ecfdb'
OUT = 'assets/back-arrow.png'

im = Image.open(SRC).convert('RGB')
W, H = im.size

# 画布范围（已探测）
X0, X1, Y0, Y1 = 52, 442, 85, 482
crop = im.crop((X0, Y0, X1, Y1))

cw, ch = crop.size
px = crop.load()

# 1) 找暗像素包围盒
minx, miny, maxx, maxy = cw, ch, 0, 0
for y in range(ch):
    for x in range(cw):
        r, g, b = px[x, y]
        if (r + g + b) / 3 < 120:
            minx = min(minx, x); maxx = max(maxx, x)
            miny = min(miny, y); maxy = max(maxy, y)

pad = 3
minx = max(0, minx - pad); miny = max(0, miny - pad)
maxx = min(cw - 1, maxx + pad); maxy = min(ch - 1, maxy + pad)
icon = crop.crop((minx, miny, maxx + 1, maxy + 1))
print('icon box', icon.size)

# 2) 亮度阈值生成 alpha，统一涂白
iw, ih = icon.size
out = Image.new('RGBA', (iw, ih), (0, 0, 0, 0))
ip = icon.load()
op = out.load()
for y in range(ih):
    for x in range(iw):
        r, g, b = ip[x, y]
        lum = (r * 299 + g * 587 + b * 114) // 1000
        # 越暗越不透明；170 以上视为底色（棋盘格/白）
        a = 0 if lum >= 170 else int((170 - lum) * 255 / 130)
        a = min(255, max(0, a))
        if a > 8:
            op[x, y] = (255, 255, 255, a)

out.save(OUT, 'PNG')
print('saved', OUT, out.size)
