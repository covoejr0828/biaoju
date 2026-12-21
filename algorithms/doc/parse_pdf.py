#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
阶段 2 · 2.1 文件解析与版面还原
输入：data/raw/files/（fetch_docs.js 下载的 pdf / docx / zip / doc）
输出：data/clauses/parsed/*.json  每份文档：页数 + 每页文本 + 元数据
说明：pdf 用 pdfplumber 逐页抽取文本；zip 内 pdf/docx 递归解析；旧版 .doc 无法直接解析（标记 unsupported）。
"""
import os, sys, json, io, zipfile, hashlib, re
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FILES = os.path.join(ROOT, 'data', 'raw', 'files')
OUT = os.path.join(ROOT, 'data', 'clauses', 'parsed')
MANIFEST = os.path.join(ROOT, 'data', 'raw', 'docs_manifest.json')

os.makedirs(OUT, exist_ok=True)
manifest = {}
if os.path.exists(MANIFEST):
    for m in json.load(open(MANIFEST, encoding='utf-8')):
        if m.get('status') == 'ok':
            manifest[m.get('saved_as')] = m


def parse_pdf_bytes(data):
    import pdfplumber
    pages = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for i, pg in enumerate(pdf.pages, 1):
            txt = pg.extract_text() or ''
            pages.append(dict(page=i, text=txt))
    return dict(page_count=len(pages), pages=pages)


def parse_docx_bytes(data):
    from docx import Document
    d = Document(io.BytesIO(data))
    paras = [p.text for p in d.paragraphs if p.text and p.text.strip()]
    # docx 没有稳定页码：用 1 页代表全文（证据以段落序号+原文为准）
    return dict(page_count=1, pages=[dict(page=1, text='\n'.join(paras))])


def doc_id_of(name, idx=0):
    m = re.match(r'([0-9a-f]{8})__', name)
    return (m.group(1) if m else hashlib.md5(name.encode('utf-8')).hexdigest()[:8]) + (('-'+str(idx)) if idx else '')


stats = dict(files=0, parsed=0, unsupported=0, errors=0, pages=0, chars=0)
for fn in sorted(os.listdir(FILES)):
    path = os.path.join(FILES, fn)
    ext = fn.rsplit('.', 1)[-1].lower()
    stats['files'] += 1
    meta = manifest.get(fn, {})
    base = dict(source_file=fn, notice_title=meta.get('notice_title', ''), notice_url=meta.get('notice_url', ''),
                collected_at=meta.get('collected_at', ''), sha256=meta.get('sha256', ''))
    try:
        if ext == 'pdf':
            r = parse_pdf_bytes(open(path, 'rb').read())
            did = doc_id_of(fn)
            out = dict(doc_id=did, kind='pdf', **base, **r)
            json.dump(out, open(os.path.join(OUT, did + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
            stats['parsed'] += 1; stats['pages'] += r['page_count']; stats['chars'] += sum(len(p['text']) for p in r['pages'])
            print('PDF', fn[:40], r['page_count'], '页', sum(len(p['text']) for p in r['pages']), '字')
        elif ext == 'zip':
            z = zipfile.ZipFile(path)
            k = 0
            for zi in z.infolist():
                if zi.is_dir(): continue
                ne = zi.filename.rsplit('.', 1)[-1].lower()
                if ne not in ('pdf', 'docx'): continue
                k += 1
                did = doc_id_of(fn, k)
                try:
                    raw = z.read(zi)
                    r = parse_pdf_bytes(raw) if ne == 'pdf' else parse_docx_bytes(raw)
                    out = dict(doc_id=did, kind=ne, entry_name=zi.filename, **base, **r)
                    json.dump(out, open(os.path.join(OUT, did + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
                    stats['parsed'] += 1; stats['pages'] += r['page_count']; stats['chars'] += sum(len(p['text']) for p in r['pages'])
                    print('  ZIP·' + ne, zi.filename[:40], r['page_count'], '页')
                except Exception as e:
                    stats['errors'] += 1; print('  ZIP 条目失败', zi.filename[:40], str(e)[:80])
        elif ext == 'docx':
            r = parse_docx_bytes(open(path, 'rb').read())
            did = doc_id_of(fn)
            out = dict(doc_id=did, kind='docx', **base, **r)
            json.dump(out, open(os.path.join(OUT, did + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
            stats['parsed'] += 1; stats['pages'] += r['page_count']; stats['chars'] += sum(len(p['text']) for p in r['pages'])
            print('DOCX', fn[:40], r['page_count'], '页')
        else:
            stats['unsupported'] += 1
            print('SKIP', ext, fn[:40])
    except Exception as e:
        stats['errors'] += 1
        print('ERROR', fn[:60], str(e)[:120])

json.dump(stats, open(os.path.join(ROOT, 'data', 'clauses', 'parse_stats.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('==== 解析统计 ====')
print(stats)
