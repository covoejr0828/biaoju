#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 3 · 3.5 时间切分（真实公告关联项目）
只按 first_date 排序：较早的做 train，中间 valid，最近 test。
输出 experiments/split.json；不随机打散。
"""
import os, json, sys
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = json.load(open(os.path.join(ROOT, 'data/linked/projects.json'), encoding='utf-8'))

# 可用数据只有 2026-12-04 ~ 2026-12-21（18 天），切分只能很粗；阈值可在命令行覆盖
train_until = sys.argv[sys.argv.index('--train-until') + 1] if '--train-until' in sys.argv else '2026-12-15'
valid_until = sys.argv[sys.argv.index('--valid-until') + 1] if '--valid-until' in sys.argv else '2026-12-19'

groups = {'train': [], 'valid': [], 'test': []}
for p in P:
    d = p.get('first_date') or ''
    if not d:
        continue
    g = 'train' if d <= train_until else ('valid' if d <= valid_until else 'test')
    groups[g].append(p['project_id'])

out = {'meta': {'source': 'data/linked/projects.json', 'train_until': train_until,
                'valid_until': valid_until, 'rule': '按 first_date 时间先后切分，不随机打散',
                'note': '真实数据仅 18 天；样本极小，且没有真实参投/中标标签，切分只作流水线演示'},
       'counts': {k: len(v) for k, v in groups.items()}, 'groups': groups}
json.dump(out, open(os.path.join(ROOT, 'experiments/split.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(out['counts'])
