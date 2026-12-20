#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把《主流招标平台清单.xlsx》解析成前端可用的来源注册表 assets/sources.js"""
import json
import sys

import openpyxl

SRC = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\ASUS\Desktop\主流招标平台清单.xlsx'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sources.js'

wb = openpyxl.load_workbook(SRC, data_only=True)
ws = wb['平台清单'] if '平台清单' in wb.sheetnames else wb.worksheets[0]

rows = []
for r in ws.iter_rows(min_row=2, values_only=True):
    if not r or not r[2]:
        continue
    seq, cat, name, org, url, note = (list(r) + [None] * 6)[:6]
    name = str(name).strip()
    if not name:
        continue
    rows.append({
        'seq': int(seq) if str(seq).strip().isdigit() else len(rows) + 1,
        'cat': str(cat or '其他').strip(),
        'name': name,
        'org': str(org or '').strip(),
        'url': str(url or '').strip(),
        'note': str(note or '').strip()
    })

cats = {}
for r in rows:
    cats.setdefault(r['cat'], 0)
    cats[r['cat']] += 1

body = '/* 由 《主流招标平台清单.xlsx》 自动生成：%d 个平台 */\n' % len(rows)
body += 'window.PLATFORMS = ' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n'

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(body)

print('平台数:', len(rows))
for k, v in sorted(cats.items(), key=lambda x: -x[1]):
    print('  %s: %d' % (k, v))
import os
print('输出', OUT, round(os.path.getsize(OUT) / 1024), 'KB')
