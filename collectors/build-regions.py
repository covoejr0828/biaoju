#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
把《中国行政区划四级名录（省市县乡·2025）.docx》解析成前端可用的四级树。
输出 assets/regions-full.js：window.FULL_REGIONS = ["北京市", [["北京市", [["东城区", ["东华门街道", ...]]]]]]]

规则（依据文档“编排体例”）：
  一、省           -> 省级
  （一）市          -> 地级（直辖市此级为区县，自动补一层同名市）
  1. 县            -> 县级
  “街道、镇、乡……” -> 乡级（顿号分隔，句号结尾）
"""
import json
import re
import sys

import docx

DOCX = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\ASUS\Desktop\中国行政区划四级名录（省市县乡·2025）.docx'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/regions-full.js'

CN_NUM = '一二三四五六七八九十百'
RE_PROV = re.compile(r'^([%s]+)、(.+)$' % CN_NUM)
RE_CITY = re.compile(r'^（([%s]+)）(.+)$' % CN_NUM)
RE_COUNTY = re.compile(r'^(\d+)\.\s*(.+)$')

MUNI = {'北京市', '天津市', '上海市', '重庆市'}

doc = docx.Document(DOCX)
lines = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

tree = []          # [(province_name, [ (city_name, [ (county_name, [towns...]) ]) ])]
prov = None
city = None
county = None
stats = {'prov': 0, 'city': 0, 'county': 0, 'town': 0}
skipped = []

for raw in lines:
    line = raw.strip()
    if not line:
        continue

    m = RE_PROV.match(line)
    if m and len(m.group(2)) <= 12 and ('省' in m.group(2) or '市' in m.group(2) or '自治区' in m.group(2)):
        prov = [m.group(2), []]
        tree.append(prov)
        stats['prov'] += 1
        city = None
        county = None
        continue

    m = RE_CITY.match(line)
    if m and prov is not None:
        name = m.group(2).strip()
        if name.startswith('辖'):
            continue
        if prov[0] in MUNI:
            # 直辖市：这一级是区县，补一层同名市
            if not prov[1]:
                prov[1].append([prov[0], []])
            city = prov[1][0]
            county = [name, []]
            city[1].append(county)
            stats['county'] += 1
        else:
            city = [name, []]
            prov[1].append(city)
            stats['city'] += 1
            county = None
        continue

    m = RE_COUNTY.match(line)
    if m and city is not None:
        name = m.group(2).strip()
        county = [name, []]
        city[1].append(county)
        stats['county'] += 1
        continue

    # 乡级：顿号分隔
    if county is not None and '、' in line:
        text = line.rstrip('。')
        towns = [t.strip() for t in text.split('、') if t.strip()]
        if towns:
            county[1].extend(towns)
            stats['town'] += len(towns)
            continue

    # 兜底：只有一个乡级单位时会没有顿号，整行就是一个乡级名称
    if county is not None and len(line) <= 20 and '。' not in line and not line.startswith('（'):
        county[1].append(line.rstrip('。'))
        stats['town'] += 1
        continue

    skipped.append(line[:40])

print('统计：', stats, '跳过行', len(skipped))
if skipped[:5]:
    print('跳过示例：', skipped[:5])

body = '/* 由 《中国行政区划四级名录（省市县乡·2025）》 自动生成，数据来源：民政部国家地名信息库 */\n'
body += 'window.FULL_REGIONS = ' + json.dumps(tree, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(body)

import os
print('输出：', OUT, round(os.path.getsize(OUT) / 1024), 'KB')
