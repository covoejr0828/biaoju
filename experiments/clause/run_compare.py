#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.6 三方案对比试点（规则标签为弱金标，非人工金标）

  A 纯 LLM：只给条款文本，让模型输出 {type, veto, rule(DSL 或 null), evidence_quote}
  B RAG：在 A 的基础上，附 3 条按字符 n-gram 相似度检索到的同类条款示例
  C RAG + 规则校验：在 B 的基础上，用 dsl.validate 校验结构、校验 evidence_quote 是否原文子串、
      否决词强规则覆盖 veto，校验不通过则丢弃 rule 并标记

样本：六类条款各分层抽 3 条（共 18 条）。弱金标 = split_clauses.py 的规则分类。
运行：python experiments/clause/run_compare.py   （需要本机 ~/.biaoju/dashscope_api_key.txt）
"""
import os, json, re, time, urllib.request
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys
sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
from dsl import validate  # noqa: E402

KEY = open(os.path.expanduser(r'~\.biaoju\dashscope_api_key.txt'), encoding='utf-8').read().strip()
BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
MODEL = 'qwen-plus'
DATA = json.load(open(os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json'), encoding='utf-8'))
CLAUSES = DATA['clauses']

# ---------- 分层抽样 ----------
by_type = {}
for c in CLAUSES:
    by_type.setdefault(c['type'], []).append(c)
sample = []
for t in ['资质', '业绩', '财务', '人员', '联合体', '否决项']:
    arr = sorted(by_type.get(t, []), key=lambda x: x['clause_id'])
    if not arr:
        continue
    k = min(3, len(arr))
    for i in range(k):
        sample.append(arr[int(i * (len(arr) - 1) / max(1, k - 1)) if k > 1 else 0])
sample_ids = {c['clause_id'] for c in sample}
print('sample', len(sample), Counter(c['type'] for c in sample))


def grams(s):
    s = re.sub(r'\s+', '', s)
    return set(s[i:i + 2] for i in range(len(s) - 1))


def retrieve(c, k=3):
    g = grams(c['text'])
    scored = []
    for o in CLAUSES:
        if o['clause_id'] in sample_ids or o['type'] != c['type']:
            continue
        og = grams(o['text'])
        if not og:
            continue
        inter = len(g & og)
        scored.append((inter / max(1, len(g | og)), o))
    scored.sort(key=lambda x: -x[0])
    return [o for _, o in scored[:k]]

SYSTEM = """你是招投标文件条款分析助手。请把给定的条款文本分类并抽取可执行规则。
只输出一个 JSON 对象，不要输出解释文字。JSON 结构：
{"type":"资质|业绩|财务|人员|联合体|否决项",
 "veto":true或false,
 "rule":null或DSL节点,
 "evidence_quote":"条款原文中一段连续文字，不超过80字"}
DSL 节点可选（op）：
{"op":"AND","children":[节点,...]}  {"op":"OR","children":[...]}  {"op":"NOT","child":节点}
{"op":"HAS_CERT","value":"证书名称"}  {"op":"COUNT_GE","metric":"同类业绩","threshold":2,"window_months":36}
{"op":"AMOUNT_GE","metric":"营业收入","threshold":500}  {"op":"NUM_GE","metric":"...","threshold":100}
{"op":"FACT","key":"..."}
抽不出明确阈值就 rule=null；条款含否决/废标/无效投标含义时 veto=true。"""


def ask(messages):
    body = {'model': MODEL, 'messages': messages, 'temperature': 0,
            'response_format': {'type': 'json_object'}}
    req = urllib.request.Request(BASE, data=json.dumps(body).encode(),
                                 headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
    t = time.time()
    with urllib.request.urlopen(req, timeout=90) as r:
        j = json.loads(r.read())
    dt = time.time() - t
    txt = j['choices'][0]['message']['content']
    usage = j.get('usage', {})
    return txt, dt, usage


def parse(txt):
    t = txt.strip()
    t = re.sub(r'^```(?:json)?', '', t).strip()
    t = re.sub(r'```$', '', t).strip()
    try:
        return json.loads(t)
    except Exception:
        m = re.search(r'\{[\s\S]*\}', t)
        try:
            return json.loads(m.group(0)) if m else None
        except Exception:
            return None


results = []
t0 = time.time()
for i, c in enumerate(sample):
    base_msgs = [{'role': 'system', 'content': SYSTEM},
                 {'role': 'user', 'content': '条款文本：\n' + c['text']}]
    # A 纯 LLM
    for scheme in ['A', 'B', 'C']:
        msgs = list(base_msgs)
        if scheme in ('B', 'C'):
            ex = retrieve(c, 3)
            ex_text = '\n\n'.join('示例 %d（类型：%s，仅供参考）\n%s' % (k + 1, e['type'], e['text'][:260]) for k, e in enumerate(ex))
            msgs = [msgs[0], {'role': 'user', 'content': '参考示例：\n' + ex_text + '\n\n' + msgs[1]['content']}]
        try:
            txt, dt, usage = ask(msgs)
            out = parse(txt) or {}
            err = None
        except Exception as e:
            out, dt, usage, err = {}, 0, {}, str(e)[:200]
        rec = {'clause_id': c['clause_id'], 'weak_gold': c['type'], 'scheme': scheme,
               'text': c['text'], 'out': out, 'seconds': round(dt, 2), 'error': err,
               'usage': usage}
        if scheme == 'C':
            # 规则校验：结构合法 + evidence 原文子串 + 否决词强规则
            valid, ev_ok, dropped = None, None, False
            rule = out.get('rule')
            if rule is not None:
                valid = (validate(rule) == [])
                if not valid:
                    dropped = True
                    out['rule'] = None
            ev = out.get('evidence_quote') or ''
            if ev:
                norm = lambda s: re.sub(r'\s+', '', s)
                ev_ok = norm(ev) in norm(c['text'])
                if not ev_ok:
                    out['evidence_quote'] = c['text'][:80]
            kv = any(k in c['text'] for k in ['否决', '无效投标', '废标', '无效响应', '投标无效'])
            rec['c_checks'] = {'rule_valid': valid, 'evidence_substring': ev_ok, 'dropped_rule': dropped,
                               'veto_overridden': bool(kv and not out.get('veto'))}
            if kv and not out.get('veto'):
                out['veto'] = True
        results.append(rec)
    print('done', i + 1, '/', len(sample), c['clause_id'], 'total sec', round(time.time() - t0))

# ---------- 汇总 ----------
def nunique(a): return len(set(a))
summary = []
for s in ['A', 'B', 'C']:
    rs = [r for r in results if r['scheme'] == s]
    ok = [r for r in rs if r['error'] is None and r['out']]
    tacc = sum(1 for r in ok if r['out'].get('type') == r['weak_gold']) / max(1, len(rs))
    rules = [r for r in ok if r['out'].get('rule') is not None]
    val = sum(1 for r in rules if validate(r['out']['rule']) == []) / max(1, len(rules))
    ev = [r for r in ok if r['out'].get('evidence_quote')]
    evok = sum(1 for r in ev if re.sub(r'\s+', '', r['out']['evidence_quote']) in re.sub(r'\s+', '', r['text'])) / max(1, len(ev))
    veto_gold = [r for r in ok if any(k in r['text'] for k in ['否决', '无效投标', '废标', '无效响应', '投标无效'])]
    veto_ok = sum(1 for r in veto_gold if r['out'].get('veto')) / max(1, len(veto_gold))
    summary.append(dict(scheme=s, n=len(rs), parse_ok=len(ok), type_agree_weak=round(tacc, 3),
                        rules_returned=len(rules), rule_valid_rate=round(val, 3),
                        evidence_substring_rate=round(evok, 3), veto_recall=round(veto_ok, 3),
                        avg_seconds=round(sum(r['seconds'] for r in rs) / max(1, len(rs)), 2)))

json.dump({'meta': {'model': MODEL, 'n': len(sample), 'gold': 'weak labels from split_clauses.py (rule-based), NOT human gold',
                    'timestamp': time.strftime('%Y-%m-%d %H:%M:%S')},
           'summary': summary, 'results': results},
          open(os.path.join(ROOT, 'experiments', 'clause', 'pilot_raw.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)

with open(os.path.join(ROOT, 'experiments', 'clause', 'pilot_metrics.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    cols = ['scheme', 'n', 'parse_ok', 'type_agree_weak', 'rules_returned', 'rule_valid_rate',
            'evidence_substring_rate', 'veto_recall', 'avg_seconds']
    f.write(','.join(cols) + '\n')
    for s in summary:
        f.write(','.join(str(s[c]) for c in cols) + '\n')

print('\n===== 汇总（弱金标：规则标签，非人工金标） =====')
for s in summary:
    print(s)
print('total sec', round(time.time() - t0, 1))
