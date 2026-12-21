# -*- coding: utf-8 -*-
"""
阶段 1 · 1.7 泄漏检测（纯 Python，可直接运行）
  python tests/test_no_leakage.py
断言：
  1) 每条快照的 asof = 该项目第一条公告日期；
  2) 所有滚动窗口特征只统计 date < asof 的公告（用独立重算比对）；
  3) 快照字段中不含任何结果类字段名（中标/成交/参评等）。
"""
import json, os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
projects = json.load(open(os.path.join(ROOT, 'data/linked/projects.json'), encoding='utf-8'))
snap = json.load(open(os.path.join(ROOT, 'data/features/asof_v1.json'), encoding='utf-8'))['snapshots']
snap_by = {s['project_id']: s for s in snap}

rows = []
for p in projects:
    for n in p.get('notices', []):
        if n.get('date'):
            rows.append((p['project_id'], n['date'], p.get('buyer', ''), p.get('industry', ''), p.get('province', '')))

D = date.fromisoformat
ok = 0
for s in snap:
    p = next(x for x in projects if x['project_id'] == s['project_id'])
    asof = s['asof']
    assert asof == p['first_date'], 'asof 不等于第一条公告日期：' + s['project_id']
    td = D(asof)
    prior = [r for r in rows if r[0] != s['project_id'] and r[1] < asof]          # 严格早于
    f = s['features']
    # 独立重算（窗口 365 天）
    def w(pred):
        return sum(1 for r in prior if pred(r) and (td - D(r[1])).days <= 365)
    assert f['buyer_prior_notices_365'] == w(lambda r: p.get('buyer') and r[2] == p['buyer'])
    assert f['industry_prior_notices_365'] == w(lambda r: p.get('industry') and r[3] == p['industry'])
    assert f['province_prior_notices_365'] == w(lambda r: p.get('province') and r[4] == p['province'])
    for k in f:
        assert not any(bad in k.lower() for bad in ['winner', 'win_amount', 'bidder_count', 'award', '中标', '成交', '投标人数']), '出现结果类字段 ' + k
    ok += 1

print('PASS 泄漏检测：', ok, '条快照；as-of 与窗口重算一致，无结果类字段')
