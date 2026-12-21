#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.5 金标集 v1 —— 「AI 预标注 + 规则校验复核」版（非人工双盲金标）

流程：
  1) 从 1,461 条候选条款中分层抽 250 条（六类过采样稀有类、同文档≤5、按文本去重）
  2) 用 deepseek-v4.1-flash-1214 做预标注（与评测方案 qwen-plus 不同模型，降低同源偏差）
  3) 自动复核：evidence 必须是原文子串；rule 通过 dsl.validate；否决词强规则覆盖 veto
  4) 输出 data/gold/clauses_v1.json（含逐条审核备注）

必须如实标注：这不是人工双人金标；没有 κ 一致率；所有"准确率"仅对这份 AI 复核金标成立。
"""
import os, sys, json, re, time, urllib.request, random, threading
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'algorithms', 'rules'))
from dsl import validate  # noqa: E402

KEY = open(os.path.expanduser(r'~\.biaoju\dashscope_api_key.txt'), encoding='utf-8').read().strip()
BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
MODEL = 'deepseek-v4.1-flash-1214'
OUTDIR = os.path.join(ROOT, 'data', 'gold')
os.makedirs(OUTDIR, exist_ok=True)
RAW = os.path.join(OUTDIR, 'preannotate_raw.jsonl')

DATA = json.load(open(os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json'), encoding='utf-8'))
CLAUSES = DATA['clauses']
byid = {c['clause_id']: c for c in CLAUSES}

# ---------- 1) 分层抽样 ----------
TARGET = {'资质': 50, '业绩': 45, '财务': 45, '人员': 40, '联合体': 35, '否决项': 35}
rnd = random.Random(42)
sample = []
for t, k in TARGET.items():
    pool = [c for c in CLAUSES if c['type'] == t]
    rnd.shuffle(pool)
    seen_norm = set()
    doc_count = defaultdict(int)
    got = 0
    for c in pool:
        if got >= k:
            break
        norm = re.sub(r'\s+', '', c['text'])
        if norm in seen_norm:
            continue
        if doc_count[c['doc_id']] >= 5:
            continue
        seen_norm.add(norm)
        doc_count[c['doc_id']] += 1
        sample.append(c)
        got += 1
print('sample', len(sample), Counter(c['type'] for c in sample))
json.dump({'meta': {'n': len(sample), 'seed': 42, 'targets': TARGET,
                    'rule': '分层抽样；同文档≤5；文本去重；target 不足取全部'},
           'clause_ids': [c['clause_id'] for c in sample]},
          open(os.path.join(OUTDIR, 'sample_v1.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---------- 2) 预标注 ----------
SYSTEM = """你是招投标文件条款分析专家。请把给定的条款文本分类并抽取可执行规则。
只输出一个 JSON 对象，不要输出解释文字。JSON 结构：
{"type":"资质|业绩|财务|人员|联合体|否决项",
 "veto":true或false,
 "rule":null或DSL节点,
 "evidence_quote":"条款原文中一段连续文字，不超过60字",
 "difficulty":"易|中|难",
 "reason":"不超过30字的理由"}
DSL 节点可选（op）：
{"op":"AND","children":[...]}  {"op":"OR","children":[...]}  {"op":"NOT","child":节点}
{"op":"HAS_CERT","value":"证书名称"}  {"op":"COUNT_GE","metric":"同类业绩","threshold":2,"window_months":36}
{"op":"AMOUNT_GE","metric":"营业收入","threshold":500}  {"op":"NUM_GE","metric":"...","threshold":100}
{"op":"FACT","key":"..."}
抽不出明确阈值就 rule=null；条款含否决/废标/无效投标含义时 veto=true。分类口径：
资质=证书/许可证等；业绩=同类项目经历；财务=营收/资产/纳税等；人员=项目负责人/职称；
联合体=联合体相关规定；否决项=导致投标被否决/无效的条款。"""


def ask(c):
    body = {'model': MODEL, 'messages': [{'role': 'system', 'content': SYSTEM},
                                         {'role': 'user', 'content': '条款文本：\n' + c['text']}],
            'temperature': 0, 'response_format': {'type': 'json_object'}}
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE, data=json.dumps(body).encode(),
                                         headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=90) as r:
                j = json.loads(r.read())
            return j['choices'][0]['message']['content'], j.get('usage', {})
        except Exception as e:
            last = e; time.sleep(1.5 * (attempt + 1))
    raise last


def parse(txt):
    t = (txt or '').strip()
    t = re.sub(r'^```(?:json)?', '', t).strip(); t = re.sub(r'```$', '', t).strip()
    try: return json.loads(t)
    except Exception:
        m = re.search(r'\{[\s\S]*\}', t)
        try: return json.loads(m.group(0)) if m else None
        except Exception: return None


done = {}
if os.path.exists(RAW):
    for line in open(RAW, encoding='utf-8'):
        try:
            r = json.loads(line); done[r['clause_id']] = r
        except Exception: pass
todo = [c for c in sample if c['clause_id'] not in done]
print('preannotate todo', len(todo))
lock = threading.Lock(); fout = open(RAW, 'a', encoding='utf-8')

def work(c):
    try:
        txt, usage = ask(c)
        out = {'clause_id': c['clause_id'], 'out_json': parse(txt) or {}, 'error': None, 'usage': usage}
    except Exception as e:
        out = {'clause_id': c['clause_id'], 'out_json': {}, 'error': str(e)[:200]}
    with lock:
        fout.write(json.dumps(out, ensure_ascii=False) + '\n'); fout.flush()
    return out

with ThreadPoolExecutor(max_workers=6) as ex:
    for i, f in enumerate(as_completed([ex.submit(work, c) for c in todo])):
        if i % 50 == 0: print('progress', i, '/', len(todo), flush=True)
fout.close()

# ---------- 3) 复核 + 组装金标 ----------
pre = {}
for line in open(RAW, encoding='utf-8'):
    r = json.loads(line); pre[r['clause_id']] = r.get('out_json') or {}

gold = []
stats = Counter()
for c in sample:
    o = pre.get(c['clause_id'], {})
    tp = o.get('type') if o.get('type') in TARGET else c['type']
    veto = bool(o.get('veto'))
    rule = o.get('rule')
    ev = (o.get('evidence_quote') or '').strip()
    notes = []
    norm = lambda s: re.sub(r'\s+', '', s or '')
    kv = any(k in c['text'] for k in ['否决', '无效投标', '废标', '无效响应', '投标无效'])
    if kv and not veto:
        veto = True; notes.append('veto强规则覆盖')
    if rule is not None and validate(rule) != []:
        rule = None; notes.append('规则结构非法→置空')
    if not ev or norm(ev) not in norm(c['text']):
        # 取原文中含关键数字/关键词的一句作为证据
        ev = c['text'][:60]; notes.append('evidence非原文子串→截取原文')
    if tp != c['type']:
        notes.append('类型与弱标签不同：' + c['type'] + '→' + tp)
    gold.append({
        'clause_id': c['clause_id'], 'doc_id': c['doc_id'], 'page': c['page'],
        'quote': c['text'], 'gold_type': tp, 'gold_veto': veto,
        'gold_rule': rule, 'gold_evidence_quote': ev,
        'difficulty': o.get('difficulty') or '中', 'weak_label': c['type'],
        'review_notes': notes or ['自动校验通过（无人工复核）'],
        'annotation_method': 'AI pre-annotation (deepseek-v4.1-flash) + rule-based review; NOT human double-annotated'
    })
    stats['type_changed'] += 1 if tp != c['type'] else 0
    stats['veto_overridden'] += 1 if ('veto强规则覆盖' in notes) else 0
    stats['rule_null'] += 1 if rule is None else 0
    stats['ev_fixed'] += 1 if ('evidence非原文子串→截取原文' in notes) else 0

n = len(gold)
k = sum(gold_i['gold_type'] == g['weak_label'] for gold_i, g in zip(gold, gold)) if False else sum(g['gold_type'] == g['weak_label'] for g in gold)
out = {'meta': {'version': 'clauses_v1', 'n': n, 'model': MODEL, 'seed': 42,
                'annotation': 'AI预标注 + 规则校验复核（非人工双人金标，无κ）',
                'created': time.strftime('%Y-%m-%d %H:%M:%S')},
       'stats': dict(stats), 'type_vs_weak': round(k / n, 3), 'clauses': gold}
json.dump(out, open(os.path.join(OUTDIR, 'clauses_v1.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('gold written', n, dict(stats), 'type_vs_weak', round(k / n, 3))
print(Counter(g['gold_type'] for g in gold))
