#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 1 · 1.7 as-of 特征快照 v1

对每个项目，以它的第一条公告日期 T 为 as-of 时点，只使用 日期 < T 的其他公告
构造特征（严格早于）。不包含任何结果类字段（中标人/中标金额/参投人数等）。
输出：data/features/asof_v1.json
"""
import json, sys, os
from datetime import date

SRC = sys.argv[sys.argv.index('--in') + 1] if '--in' in sys.argv else 'data/linked/projects.json'
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'data/features/asof_v1.json'

with open(SRC, encoding='utf-8') as f:
    projects = json.load(f)

D = lambda s: date.fromisoformat(s) if s else None
rows = []
for p in projects:
    for n in p.get('notices', []):
        if n.get('date'):
            rows.append(dict(pid=p['project_id'], date=n['date'], buyer=p.get('buyer', ''),
                             industry=p.get('industry', ''), province=p.get('province', ''),
                             budget=n.get('budget') or 0))

out = []
for p in projects:
    T = p.get('first_date')
    if not T:
        continue
    td = D(T)
    prior = [r for r in rows if r['pid'] != p['project_id'] and r['date'] < T]
    def cnt(pred): return sum(1 for r in prior if pred(r))
    in365 = [r for r in prior if (td - D(r['date'])).days <= 365]
    b = p.get('buyer', ''); ind = p.get('industry', ''); prov = p.get('province', '')
    buyer_dates = [r['date'] for r in prior if b and r['buyer'] == b]
    budgets = [r['budget'] for r in in365 if b and r['buyer'] == b and r['budget'] > 0]
    out.append(dict(project_id=p['project_id'], asof=T, features=dict(
        buyer_prior_notices_365=cnt(lambda r: b and r['buyer'] == b and (td - D(r['date'])).days <= 365),
        industry_prior_notices_365=cnt(lambda r: ind and r['industry'] == ind and (td - D(r['date'])).days <= 365),
        province_prior_notices_365=cnt(lambda r: prov and r['province'] == prov and (td - D(r['date'])).days <= 365),
        buyer_avg_budget_prior365=(round(sum(budgets) / len(budgets), 2) if budgets else None),
        days_since_buyer_last_notice=(min((td - D(d)).days for d in buyer_dates) if buyer_dates else None),
    )))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(dict(meta=dict(source=SRC, asof_rule='asof = 项目第一条公告日期 T；只使用 date < T 的其他公告',
                             features=['buyer_prior_notices_365', 'industry_prior_notices_365',
                                       'province_prior_notices_365', 'buyer_avg_budget_prior365',
                                       'days_since_buyer_last_notice'],
                             forbidden=['winner', 'win_amount', 'bidder_count', 'award_amount', '中标人', '中标金额']),
                   snapshots=out), f, ensure_ascii=False)
print('snapshots', len(out), '→', OUT)
print('示例:', out[0])
