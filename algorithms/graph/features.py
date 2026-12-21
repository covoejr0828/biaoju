#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 3 · 3.2 时间衰减图特征（v1，真实公告版）

对每个项目（as-of = first_date），只用 date < asof 的历史公告计算：
  buyer_decay_90          同一采购人历史公告的时间衰减计数  Σ exp(-days/90)
  buyer_industry_decay_90 同一采购人 × 同一行业
  industry_decay_90 / province_decay_90
  buyer_recent_30         同一采购人近 30 天公告数
时间衰减系数 λ（此处 90 天）为常数 —— 没有验证标签，无法做网格搜索（照说明如实记录）。
输出 experiments/features/graph_features_v1.json
"""
import os, json, math
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(os.path.join(ROOT, 'data/linked/projects.json'), encoding='utf-8'))
LAMBDA = 90.0

D = date.fromisoformat
rows = []
for p in P:
    for n in p.get('notices', []):
        if n.get('date'):
            rows.append(dict(pid=p['project_id'], date=n['date'], buyer=p.get('buyer', ''),
                             industry=p.get('industry', ''), province=p.get('province', '')))

out = []
violations = 0
for p in P:
    asof = p.get('first_date')
    if not asof:
        continue
    td = D(asof)
    b, ind, prov = p.get('buyer', ''), p.get('industry', ''), p.get('province', '')
    f = dict(buyer_decay_90=0.0, buyer_industry_decay_90=0.0, industry_decay_90=0.0, province_decay_90=0.0, buyer_recent_30=0)
    for r in rows:
        if r['pid'] == p['project_id'] or r['date'] >= asof:
            continue
        d = (td - D(r['date'])).days
        if d < 0: violations += 1
        w = math.exp(-d / LAMBDA)
        if b and r['buyer'] == b:
            f['buyer_decay_90'] += w
            if r['industry'] == ind: f['buyer_industry_decay_90'] += w
            if d <= 30: f['buyer_recent_30'] += 1
        if ind and r['industry'] == ind: f['industry_decay_90'] += w
        if prov and r['province'] == prov: f['province_decay_90'] += w
    out.append(dict(project_id=p['project_id'], asof=asof, features={k: round(v, 4) for k, v in f.items()}))

os.makedirs(os.path.join(ROOT, 'experiments/features'), exist_ok=True)
json.dump(dict(meta=dict(lambda_days=LAMBDA, n=len(out), rule='只使用 date < asof 的历史公告'),
               features=out), open(os.path.join(ROOT, 'experiments/features/graph_features_v1.json'), 'w', encoding='utf-8'),
          ensure_ascii=False)
print('features', len(out), 'leakage violations', violations)
print(out[200])
