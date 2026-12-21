#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.4 条款 → 可执行规则（规则版抽取）+ 证据绑定

输入：data/clauses/split/clauses_v1.json
输出：data/clauses/rules_v1.json
每条规则携带：clause_id / doc_id / page / quote（原文片段）/ extract_confidence / rule_version / veto
"""
import os, json, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json')
OUT = os.path.join(ROOT, 'data', 'clauses', 'rules_v1.json')

d = json.load(open(SRC, encoding='utf-8'))
clauses = d['clauses']

CN_NUM = {'一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '十二': 12, '二十四': 24, '三十六': 36}


def cn2int(s):
    if s.isdigit():
        return int(s)
    return CN_NUM.get(s)


def window_months(text):
    m = re.search(r'近\s*([一二两三四五六七八九十0-9]+)\s*年', text)
    if m:
        y = cn2int(m.group(1))
        if y:
            return y * 12
    m = re.search(r'近\s*([0-9]+)\s*个月', text)
    if m:
        return int(m.group(1))
    return None


def extract_count(text):
    m = re.search(r'(?:不少于|不低于|至少|达到|≥|以上)\s*([0-9]+|[一二两三四五六七八九十]+)\s*(项|个|份|次)', text)
    if m:
        return cn2int(m.group(1))
    m = re.search(r'([0-9]+|[一二两三四五六七八九十]+)\s*(项|个|份)(?:以上|及以上)', text)
    if m:
        return cn2int(m.group(1))
    return None


def extract_amount(text):
    m = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*万元', text)
    if m:
        return float(m.group(1))
    return None


rules = []
for c in clauses:
    t = c['text']
    txt = t
    conf = c['confidence']
    made = None
    if c['type'] == '业绩':
        n = extract_count(txt)
        if n is not None:
            made = {'op': 'COUNT_GE', 'metric': '同类业绩', 'threshold': n}
            wm = window_months(txt)
            if wm:
                made['window_months'] = wm
    elif c['type'] == '财务':
        amt = extract_amount(txt)
        if amt is not None and ('营业收入' in txt or '资产' in txt):
            metric = '营业收入' if '营业收入' in txt else '资产总额'
            if ('不低于' in txt or '不少于' in txt or '以上' in txt or '≥' in txt):
                made = {'op': 'AMOUNT_GE', 'metric': metric, 'threshold': amt}
    elif c['type'] == '资质':
        m = re.search(r'(?:具备|具有|须取得|取得)[^，。；]{0,18}?(资质|许可证)', txt)
        if m:
            made = {'op': 'HAS_CERT', 'value': txt[m.start():m.end()][:40]}
    if made is None:
        continue
    veto = ('否决' in txt or '无效' in txt or '废标' in txt)
    rules.append({
        'rule_id': 'R-' + c['clause_id'],
        'clause_id': c['clause_id'], 'doc_id': c['doc_id'], 'source_file': c['source_file'],
        'notice_title': c.get('notice_title', ''), 'page': c['page'], 'type': c['type'],
        'quote': txt[:160], 'logic': made, 'veto': veto,
        'extract_confidence': round(float(conf) * 0.9, 2), 'rule_version': 'rule_v1'
    })

json.dump(dict(meta=dict(schema='rules_v1', rule_version='rule_v1', source=SRC,
                         note='规则版抽取（非 LLM）；extract_confidence 为规则匹配置信，非人工标定准确率'),
               rules=rules), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
from collections import Counter
print('rules', len(rules), dict(Counter(r['type'] for r in rules)), 'veto', sum(1 for r in rules if r['veto']))
print('saved', OUT)
for r in rules[:4]:
    print(' ', r['type'], r['page'], json.dumps(r['logic'], ensure_ascii=False)[:90], '|', r['quote'][:40])
