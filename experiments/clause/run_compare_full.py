#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.6 三方案对比 —— 全量扩样（1,461 条条款 × A/B/C）

  A 纯 LLM  ｜ B RAG（3 条 n-gram 相似示例）｜ C RAG + 规则校验
  模型 qwen-plus，temperature=0，response_format=json_object
  并发 8，失败重试 3 次；断点可续（按 clause_id + scheme 去重）
  输出：experiments/clause/full_raw.jsonl + full_metrics.csv + full_summary.json
"""
import os, sys, json, re, time, urllib.request, threading, random
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
from dsl import validate  # noqa: E402

KEY = open(os.path.expanduser(r'~\.biaoju\dashscope_api_key.txt'), encoding='utf-8').read().strip()
BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
MODEL = 'qwen-plus'
LIMIT = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 99999
WORKERS = int(sys.argv[sys.argv.index('--workers') + 1]) if '--workers' in sys.argv else 8
OUTDIR = os.path.join(ROOT, 'experiments', 'clause')
RAW = os.path.join(OUTDIR, 'full_raw.jsonl')

DATA = json.load(open(os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json'), encoding='utf-8'))
CLAUSES = DATA['clauses'][:LIMIT]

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

# ---- 预计算 bigram，供检索 ----
def grams(s):
    s = re.sub(r'\s+', '', s or '')
    return set(s[i:i + 2] for i in range(len(s) - 1))

G = {}
for c in DATA['clauses']:
    G[c['clause_id']] = grams(c['text'])
BY_TYPE = {}
for c in DATA['clauses']:
    BY_TYPE.setdefault(c['type'], []).append(c['clause_id'])


def retrieve(c, k=3):
    g = G[c['clause_id']]
    if not g:
        return []
    cand = []
    for oid in BY_TYPE.get(c['type'], []):
        if oid == c['clause_id']:
            continue
        og = G[oid]
        if not og:
            continue
        inter = len(g & og)
        if inter:
            cand.append((inter / (len(g) + len(og) - inter), oid))
    cand.sort(reverse=True)
    return [x[1] for x in cand[:k]]


def ask(messages):
    body = {'model': MODEL, 'messages': messages, 'temperature': 0, 'response_format': {'type': 'json_object'}}
    data = json.dumps(body).encode()
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE, data=data, headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=90) as r:
                j = json.loads(r.read())
            return j['choices'][0]['message']['content'], j.get('usage', {})
        except Exception as e:
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise last


def parse(txt):
    t = (txt or '').strip()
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


done = set()
if os.path.exists(RAW):
    for line in open(RAW, encoding='utf-8'):
        try:
            r = json.loads(line)
            done.add(r['clause_id'] + '|' + r['scheme'])
        except Exception:
            pass
print('already done', len(done), 'of', len(CLAUSES) * 3)

write_lock = threading.Lock()
fout = open(RAW, 'a', encoding='utf-8')


def work(c, scheme):
    key = c['clause_id'] + '|' + scheme
    if key in done:
        return None
    user = '条款文本：\n' + c['text']
    msgs = [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': user}]
    if scheme in ('B', 'C'):
        ids = retrieve(c, 3)
        byid = {x['clause_id']: x for x in CLAUSES} if False else None
        exs = []
        for oid in ids:
            exs.append(oid)
        # 取示例文本（需全量查）
        exs_txt = []
        for oid in ids:
            co = ALLBY.get(oid)
            if co:
                exs_txt.append('示例（类型仅供参考）：\n' + co['text'][:260])
        if exs_txt:
            msgs[1] = {'role': 'user', 'content': '参考示例：\n' + '\n\n'.join(exs_txt) + '\n\n' + user}
    out = {'clause_id': c['clause_id'], 'scheme': scheme, 'weak_gold': c['type']}
    try:
        txt, usage = ask(msgs)
        parsed = parse(txt) or {}
        out.update(out_json=parsed, usage=usage, error=None)
        if scheme == 'C':
            rule = parsed.get('rule')
            valid = None; dropped = False
            if rule is not None:
                valid = (validate(rule) == [])
                if not valid:
                    parsed['rule'] = None; dropped = True
            ev = parsed.get('evidence_quote') or ''
            ok = bool(ev) and re.sub(r'\s+', '', ev) in re.sub(r'\s+', '', c['text'])
            if ev and not ok:
                parsed['evidence_quote'] = c['text'][:80]
            kv = any(k in c['text'] for k in ['否决', '无效投标', '废标', '无效响应', '投标无效'])
            override = bool(kv and not parsed.get('veto'))
            if override:
                parsed['veto'] = True
            out['c_checks'] = {'rule_valid': valid, 'evidence_substring': (ok if ev else None),
                               'dropped_rule': dropped, 'veto_override': override}
    except Exception as e:
        out.update(out_json={}, usage={}, error=str(e)[:200])
    with write_lock:
        fout.write(json.dumps(out, ensure_ascii=False) + '\n'); fout.flush()
    return out


ALLBY = {c['clause_id']: c for c in DATA['clauses']}
tasks = [(c, s) for c in CLAUSES for s in ('A', 'B', 'C') if c['clause_id'] + '|' + s not in done]
random.seed(42); random.shuffle(tasks)
print('to do', len(tasks), 'workers', WORKERS)
t0 = time.time(); n = 0; errs = 0
with ThreadPoolExecutor(max_workers=WORKERS) as ex:
    futs = [ex.submit(work, c, s) for c, s in tasks]
    for f in as_completed(futs):
        try:
            r = f.result()
            if r and r.get('error'):
                errs += 1
        except Exception as e:
            errs += 1
        n += 1
        if n % 100 == 0:
            print('progress', n, '/', len(tasks), 'errs', errs, 'sec', round(time.time() - t0), flush=True)
fout.close()
print('finished', n, 'errs', errs, 'sec', round(time.time() - t0, 1))
