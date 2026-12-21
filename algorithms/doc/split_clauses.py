#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.2 条款切分与分类（规则版，六类）

输入：data/clauses/parsed/*.json（parse_pdf.py 产物）
输出：data/clauses/split/clauses_v1.json
  clause: {clause_id, doc_id, source_file, notice_title, page, type, types, text, confidence, matched}
六类：资质 / 业绩 / 财务 / 人员 / 联合体 / 否决项
"""
import os, json, glob, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PARSED = os.path.join(ROOT, 'data', 'clauses', 'parsed')
OUT = os.path.join(ROOT, 'data', 'clauses', 'split', 'clauses_v1.json')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

RULES = {
    '资质': ['资质', '许可证', '认证', '营业执照', '安全生产许可证', '信用代码', '资格条件', '资质证书', '行政许可'],
    '业绩': ['业绩', '同类项目', '类似项目', '同类业绩', '项目经验', '同类采购', '同类服务', '同类工程', '类似业绩'],
    '财务': ['财务', '营业收入', '审计报告', '净利润', '资产负债', '纳税', '社会保障', '社保', '缴纳税收', '财务状况', '资金证明'],
    '人员': ['项目负责人', '项目经理', '技术负责人', '注册建造师', '职称', '执业资格', '从业人员', '人员配置', '项目团队', '拟派'],
    '联合体': ['联合体'],
    '否决项': ['否决投标', '投标无效', '无效投标', '无效响应', '废标', '作无效', '将被否决', '取消其投标资格', '投标将被拒绝', '不予接收', '按无效投标处理']
}

docs = sorted(glob.glob(os.path.join(PARSED, '*.json')))
clauses = []
skipped_docs = 0
for dp in docs:
    d = json.load(open(dp, encoding='utf-8'))
    text_all = '\n'.join(p.get('text', '') for p in d.get('pages', []))
    if len(text_all.strip()) < 200:
        skipped_docs += 1
        continue
    for pg in d.get('pages', []):
        lines = [l.strip() for l in (pg.get('text') or '').split('\n')]
        for li, line in enumerate(lines):
            line = re.sub(r'\s+', ' ', line).strip()
            if len(line) < 8:
                continue
            types, matched = [], {}
            for tp, kws in RULES.items():
                hit = [k for k in kws if k in line]
                if hit:
                    types.append(tp); matched[tp] = hit
            if not types:
                continue
            main = '否决项' if '否决项' in types else max(types, key=lambda t: len(matched[t]))
            conf = min(0.95, 0.45 + 0.1 * len(matched[main]) + (0.1 if main == '否决项' else 0))
            cid = '%s-C%04d' % (d.get('doc_id', 'DOC'), len(clauses) + 1)
            clauses.append(dict(clause_id=cid, doc_id=d.get('doc_id', ''), source_file=d.get('source_file', ''),
                                notice_title=d.get('notice_title', ''), page=pg.get('page', 0), line=li + 1,
                                type=main, types=types, text=line[:500], confidence=round(conf, 2),
                                matched={k: v for k, v in matched.items()}))

out = dict(meta=dict(schema='clauses_v1', docs_parsed=len(docs), docs_skipped=skipped_docs,
                     clause_types=list(RULES.keys()), note='规则版预标注：未经人工金标复核'), clauses=clauses)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)

from collections import Counter
cnt = Counter(c['type'] for c in clauses)
print('docs used', len(docs) - skipped_docs, '| clauses', len(clauses))
print('by type', dict(cnt))
print('saved', OUT)
