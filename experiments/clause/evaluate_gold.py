#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""用 223 条「AI 预标注 + 规则复核」金标评估 A/B/C 三方案（数据来自 full_raw.jsonl 已有的 qwen-plus 全量结果）。"""
import os, json, re, math, random
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G = json.load(open(os.path.join(ROOT, 'data/gold/clauses_v1.json'), encoding='utf-8'))['clauses']
gmap = {g['clause_id']: g for g in G}
rows = [json.loads(l) for l in open(os.path.join(ROOT, 'experiments/clause/full_raw.jsonl'), encoding='utf-8') if l.strip()]
by = defaultdict(dict)
for r in rows:
    if r['clause_id'] in gmap:
        by[r['scheme']][r['clause_id']] = r

TYPES = ['资质', '业绩', '财务', '人员', '联合体', '否决项']
norm = lambda s: re.sub(r'\s+', '', s or '')


def boot_ci(vals, n=1000):
    rnd = random.Random(42); N = len(vals); xs = []
    for _ in range(n):
        s = sum(vals[rnd.randrange(N)] for _ in range(N)) / N
        xs.append(s)
    xs.sort()
    return round(xs[int(0.025 * n)], 3), round(xs[int(0.975 * n)], 3)


def macro_f1(pairs):
    f1s = []
    for t in TYPES:
        tp = sum(1 for g, p in pairs if g == t and p == t)
        fp = sum(1 for g, p in pairs if g != t and p == t)
        fn = sum(1 for g, p in pairs if g == t and p != t)
        f1s.append(2 * tp / (2 * tp + fp + fn) if (2 * tp + fp + fn) else 0)
    return sum(f1s) / len(TYPES)


out_rows = []
for s in ['A', 'B', 'C']:
    rs = by[s]
    pairs = [(gmap[cid]['gold_type'], rs[cid]['out_json'].get('type')) for cid in gmap if cid in rs]
    acc = sum(1 for g, p in pairs if g == p) / len(pairs)
    ci = boot_ci([1 if g == p else 0 for g, p in pairs])
    # veto
    vt = [(gmap[cid]['gold_veto'], bool(rs[cid]['out_json'].get('veto'))) for cid in gmap if cid in rs]
    tp = sum(1 for g, p in vt if g and p); fn = sum(1 for g, p in vt if g and not p); fp = sum(1 for g, p in vt if not g and p)
    rec = tp / (tp + fn) if tp + fn else 0; prec = tp / (tp + fp) if tp + fp else 0
    miss_reject = fn / (tp + fn) if tp + fn else 0
    # evidence & no-evidence
    ev_ok = 0
    for cid in gmap:
        j = rs[cid]['out_json']; e = j.get('evidence_quote') or ''
        if e and norm(e) in norm(gmap[cid]['quote']):
            ev_ok += 1
    ev_rate = ev_ok / len(gmap)
    # rules
    rules = [rs[cid]['out_json'].get('rule') for cid in gmap if rs[cid]['out_json'].get('rule') is not None]
    import sys
    sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
    from dsl import validate
    rule_valid = sum(1 for r in rules if validate(r) == []) / max(1, len(rules))
    out_rows.append(dict(scheme=s, n=len(pairs), type_accuracy=round(acc, 3), ci_low=ci[0], ci_high=ci[1],
                         macro_f1=round(macro_f1(pairs), 3), veto_recall=round(rec, 3), veto_precision=round(prec, 3),
                         missed_veto_rate=round(miss_reject, 3), evidence_substring_rate=round(ev_rate, 3),
                         no_evidence_rate=round(1 - ev_rate, 3), rules_returned=len(rules),
                         rule_valid_rate=round(rule_valid, 3)))

# 配对比较：C vs B 类型正确性（McNemar）
def mcnemar(s1, s2):
    ids = [cid for cid in gmap if cid in by[s1] and cid in by[s2]]
    b = sum(1 for cid in ids if by[s1][cid]['out_json'].get('type') == gmap[cid]['gold_type'] and by[s2][cid]['out_json'].get('type') != gmap[cid]['gold_type'])
    c = sum(1 for cid in ids if by[s1][cid]['out_json'].get('type') != gmap[cid]['gold_type'] and by[s2][cid]['out_json'].get('type') == gmap[cid]['gold_type'])
    if b + c == 0: return b, c, 1.0
    chi = (abs(b - c) - 1) ** 2 / (b + c)
    p = math.erfc(math.sqrt(chi / 2))
    return b, c, round(p, 4)


mc_cb = mcnemar('C', 'B'); mc_ba = mcnemar('B', 'A')
json.dump({'meta': {'gold_version': 'clauses_v1', 'gold_annotation': 'AI pre-annotation + rule review, NOT human double-annotated',
                    'model': 'qwen-plus', 'n': len(G)},
           'rows': out_rows, 'mcnemar_C_vs_B': mc_cb, 'mcnemar_B_vs_A': mc_ba},
          open(os.path.join(ROOT, 'experiments/clause/gold_eval.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open(os.path.join(ROOT, 'experiments/clause/gold_metrics.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    cols = list(out_rows[0].keys()); f.write(','.join(cols) + '\n')
    for r in out_rows: f.write(','.join(str(r[c]) for c in cols) + '\n')
for r in out_rows: print(r)
print('mcnemar C vs B', mc_cb, '| B vs A', mc_ba)
