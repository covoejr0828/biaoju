#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 1 · 1.6 时序竞争图谱 v1（真实公告版）

数据：data/linked/projects.json（招标/中标/更正公告关联后的项目）
节点：project / buyer / industry / province
边（带时间戳）：
  project --发布--> buyer        （每个项目的公告日期）
  project --属于品目--> industry
  project --位于--> province
聚合边：
  buyer --采购品目--> industry   （weight = 次数）
  buyer --活跃地区--> province
  buyer --再次发布--> buyer? 不使用
输出：data/graph/graph.json，并打印节点/边统计。
"""
import json, os, sys
from collections import defaultdict

SRC = sys.argv[sys.argv.index('--in') + 1] if '--in' in sys.argv else 'data/linked/projects.json'
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'data/graph/graph.json'

with open(SRC, encoding='utf-8') as f:
    projects = json.load(f)

nodes, edges = {}, defaultdict(list)

def add_node(nid, ntype, label, **kw):
    if nid not in nodes:
        nodes[nid] = dict(id=nid, type=ntype, label=label, **kw)

def add_edge(src, dst, etype, date='', weight=1):
    edges[etype].append(dict(source=src, target=dst, type=etype, date=date, weight=weight))

bi = defaultdict(lambda: [0, ''])   # buyer-industry -> [count, last_date]
bp = defaultdict(lambda: [0, ''])   # buyer-province

for p in projects:
    pid = p['project_id']
    add_node(pid, 'project', p['title'][:60], date=p.get('first_date', ''))
    if p.get('buyer'):
        b = 'buyer:' + p['buyer']
        add_node(b, 'buyer', p['buyer'])
        add_edge(pid, b, 'issued_by', p.get('first_date', ''))
    if p.get('industry'):
        i = 'industry:' + p['industry']
        add_node(i, 'industry', p['industry'])
        add_edge(pid, i, 'in_industry', p.get('first_date', ''))
    if p.get('province'):
        r = 'province:' + p['province']
        add_node(r, 'province', p['province'])
        add_edge(pid, r, 'in_region', p.get('first_date', ''))
    if p.get('buyer') and p.get('industry'):
        k = ('buyer:' + p['buyer'], 'industry:' + p['industry'])
        bi[k][0] += 1
        bi[k][1] = max(bi[k][1], p.get('first_date', ''))
    if p.get('buyer') and p.get('province'):
        k = ('buyer:' + p['buyer'], 'province:' + p['province'])
        bp[k][0] += 1
        bp[k][1] = max(bp[k][1], p.get('first_date', ''))

for (s, t), (c, d) in bi.items():
    add_edge(s, t, 'buys_industry', d, c)
for (s, t), (c, d) in bp.items():
    add_edge(s, t, 'active_in', d, c)

stats = {t: len(v) for t, v in edges.items()}
node_types = defaultdict(int)
for n in nodes.values():
    node_types[n['type']] += 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(dict(meta=dict(source=SRC, node_count=len(nodes), edge_count=sum(stats.values()),
                             node_types=dict(node_types), edge_types=stats,
                             note='真实公开公告图；不含企业参投/中标关系（真实投标明细不可得）'),
                   nodes=list(nodes.values()), edges=edges), f, ensure_ascii=False)

print('nodes', len(nodes), dict(node_types))
print('edges', sum(stats.values()), stats)
print('saved', OUT)
