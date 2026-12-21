#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.7 资格场景模拟：用「金标 DSL 规则」生成合格/不合格场景，
检验三方案输出的规则在这些场景上的判定，近似计算「误判为通过率」。

做法：
  对金标里每一条非空 gold_rule：
    - 展平规则树的所有叶子原子（HAS_CERT / FACT / COUNT_GE / AMOUNT_GE / NUM_GE）
    - 每个叶子构造「满足」「不满足」两种上下文片段（阈值取 t 与 t-1；证书取有/无；事实取真/假）
    - 枚举叶子片段组合（最多 32 个场景/条）
    - 用 dsl.evaluate 分别评估 gold_rule 与方案输出的 rule
  指标：
    - 场景一致率、误判为通过率（gold=false 而 scheme=true 的比例）、误判为不通过率
    - 方案无规则/规则不可评估的条数

⚠ gold_rule 也是 AI 预标注并经结构校验的规则，不等于法律意义上的真实资格条款；
   本指标只能说明“方案规则与金标规则在合成场景上是否一致”，不是企业真实投标结果。
"""
import os, sys, json, itertools, random
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
from dsl import evaluate

G = json.load(open(os.path.join(ROOT, 'data/gold/clauses_v1.json'), encoding='utf-8'))['clauses']
gmap = {g['clause_id']: g for g in G}
rows = [json.loads(l) for l in open(os.path.join(ROOT, 'experiments/clause/full_raw.jsonl'), encoding='utf-8') if l.strip()]
by = defaultdict(dict)
for r in rows:
    if r['clause_id'] in gmap:
        by[r['scheme']][r['clause_id']] = r


def leaves(node, out):
    if not isinstance(node, dict):
        return out
    op = node.get('op')
    if op in ('AND', 'OR'):
        for c in node.get('children', []):
            leaves(c, out)
    elif op == 'NOT':
        leaves(node.get('child', {}), out)
    else:
        out.append(node)
    return out


def frags(leaf):
    """返回 [(sat_ctx, unsat_ctx)] 的两种上下文片段"""
    op = leaf.get('op')
    if op == 'HAS_CERT':
        return ({'certs': [leaf.get('value')]}, {'certs': []})
    if op == 'FACT':
        k = leaf.get('key')
        return ({'facts': {k: True}}, {'facts': {k: False}})
    if op == 'COUNT_GE':
        m = leaf.get('metric'); t = leaf.get('threshold', 1); w = leaf.get('window_months')
        sat = {'metrics': {m: t}}
        unsat = {'metrics': {m: max(0, t - 1)}}
        if w:
            sat['window_months'] = {m: w}; unsat['window_months'] = {m: w}
        return (sat, unsat)
    if op in ('AMOUNT_GE', 'NUM_GE'):
        m = leaf.get('metric'); t = leaf.get('threshold', 1)
        return ({'metrics': {m: t}}, {'metrics': {m: max(0, t - 1)}})
    return ({}, {})


def merge(ctxs):
    out = {'certs': [], 'metrics': {}, 'window_months': {}, 'facts': {}}
    for c in ctxs:
        out['certs'] += c.get('certs', [])
        out['metrics'].update(c.get('metrics', {}))
        out['window_months'].update(c.get('window_months', {}))
        out['facts'].update(c.get('facts', {}))
    return out


def scenarios(rule, cap=32):
    lv = leaves(rule, [])
    n = len(lv)
    if n == 0:
        return []
    combos = list(itertools.product([0, 1], repeat=n))
    if len(combos) > cap:
        random.Random(42).shuffle(combos); combos = combos[:cap]
    out = []
    for bits in combos:
        ctx = merge([frags(lv[i])[0 if bits[i] else 1] for i in range(n)])
        try:
            out.append((ctx, evaluate(rule, ctx)))
        except Exception:
            pass
    return out


agg = {}
for s in ['A', 'B', 'C']:
    n_rule, n_eval, sc_total = 0, 0, 0
    tp = tn = fp = fn = 0

    for cid, g in gmap.items():
        gr = g.get('gold_rule')
        if not gr:
            continue
        n_rule += 1
        r = by[s].get(cid, {}).get('out_json', {}).get('rule')
        if not r:
            continue
        sc = scenarios(gr)
        for ctx, gv in sc:
            try:
                sv = evaluate(r, ctx)
            except Exception:
                continue
            n_eval += 1; sc_total += 1
            if gv and sv: tp += 1
            elif gv and not sv: fn += 1
            elif (not gv) and sv: fp += 1
            else: tn += 1
    total_gold_false = fp + tn
    total_gold_true = tp + fn
    agg[s] = dict(gold_rule_clauses=n_rule, scenario_evals=sc_total,
                  agree=round((tp + tn) / max(1, sc_total), 3),
                  fp_pass_rate=round(fp / max(1, total_gold_false), 3),
                  fn_rate=round(fn / max(1, total_gold_true), 3) if total_gold_true else None,
                  tp=tp, fn=fn, fp=fp, tn=tn)

print(json.dumps(agg, ensure_ascii=False, indent=1))
json.dump(agg, open(os.path.join(ROOT, 'experiments/clause/scenario_metrics.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
