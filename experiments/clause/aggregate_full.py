# -*- coding: utf-8 -*-
"""汇总 full_raw.jsonl -> full_metrics.csv / full_summary.json（弱金标：规则分类标签，非人工金标）"""
import os, json, re, sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
from dsl import validate

RAW = os.path.join(ROOT, 'experiments', 'clause', 'full_raw.jsonl')
OUT = os.path.join(ROOT, 'experiments', 'clause')

rows = [json.loads(l) for l in open(RAW, encoding='utf-8') if l.strip()]
DATA = json.load(open(os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json'), encoding='utf-8'))
CTEXT = {c['clause_id']: c['text'] for c in DATA['clauses']}
print('rows', len(rows))

res = []
for s in ['A', 'B', 'C']:
    rs = [r for r in rows if r['scheme'] == s]
    ok = [r for r in rs if r.get('out_json') and not r.get('error')]
    tacc = sum(1 for r in ok if r['out_json'].get('type') == r['weak_gold']) / max(1, len(rs))
    rules = [r for r in ok if r['out_json'].get('rule') is not None]
    valid = sum(1 for r in rules if validate(r['out_json']['rule']) == []) / max(1, len(rules))
    ev = [r for r in ok if r['out_json'].get('evidence_quote')]
    evok = sum(1 for r in ev if re.sub(r'\s+', '', r['out_json']['evidence_quote']) in re.sub(r'\s+', '', CTEXT.get(r['clause_id'], '')))
    res.append(dict(scheme=s, n=len(rs), parse_ok=len(ok), type_agree_weak=round(tacc, 3),
                    rules_returned=len(rules), rule_valid_rate=round(valid, 3),
                    evidence_checked=len(ev), evidence_substring_rate=round(evok / max(1, len(ev)), 3)))

json.dump({'meta': 'weak gold = rule-based labels; NOT human gold', 'summary': res},
          open(os.path.join(OUT, 'full_summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open(os.path.join(OUT, 'full_metrics.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    cols = list(res[0].keys())
    f.write(','.join(cols) + '\n')
    for s in res:
        f.write(','.join(str(s[c]) for c in cols) + '\n')
for s in res: print(s)
