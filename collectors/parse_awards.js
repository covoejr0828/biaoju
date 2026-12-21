#!/usr/bin/env node
/**
 * 阶段 3 数据准备：解析 40 条中标公告，抽取「中标供应商 / 中标金额 / 评审得分」
 * 输出 data/linked/award_results_v1.json
 *
 * 用法：node collectors/parse_awards.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSV = path.join(ROOT, 'collectors', 'notice_zbgg.csv');
const OUT = path.join(ROOT, 'data', 'linked', 'award_results_v1.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = []; let cur = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { cur.push(field); field = ''; }
    else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else field += ch;
  }
  cur.push(field); if (cur.length > 1) rows.push(cur);
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}
const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

function parseTables(html) {
  const out = [];
  const tableRe = /<table[\s\S]*?<\/table>/gi;
  let m;
  while ((m = tableRe.exec(html))) {
    const t = m[0];
    if (!/供应商名称/.test(t)) continue;
    const rows = [...t.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(r => r[0]);
    let header = null;
    for (const r of rows) {
      const cells = [...r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => strip(c[1]));
      if (cells.some(c => c.includes('供应商名称'))) { header = cells; continue; }
      if (!header || cells.length < 2) continue;
      const pick = (kw) => { const i = header.findIndex(h => h.includes(kw)); return i >= 0 ? (cells[i] || '') : ''; };
      const name = pick('供应商名称');
      if (!name) continue;
      out.push({ supplier: name, address: pick('供应商地址'), amount_text: pick('中标（成交）金额') || pick('中标(成交)金额') || pick('金额'), score: pick('评审总得分') || pick('得分') });
    }
  }
  return out;
}

async function get(url) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) { await sleep(1500 * (k + 1)); }
  }
  throw new Error('fetch failed ' + url);
}

(async () => {
  const rows = parseCsv(fs.readFileSync(CSV, 'utf8'));
  const head = rows[0].map(h => h.trim());
  const col = n => head.indexOf(n);
  const results = [];
  let ok = 0, fail = 0, nAwards = 0, unmatched = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const url = r[col('原文链接')];
    if (!url) continue;
    try {
      const html = await get(url);
      const awards = parseTables(html);
      const budget = parseFloat(String(r[col('预算')] || '').replace(/,/g, '')) || 0;
      results.push({ notice_url: url, notice_title: r[col('项目名称')], project_code: r[col('项目编号')], buyer: r[col('采购人')],
        publish_date: r[col('发布日期')], budget, awards });
      if (awards.length) { ok++; nAwards += awards.length; } else { unmatched++; }
    } catch (e) { fail++; results.push({ notice_url: url, notice_title: r[col('项目名称')], awards: [], error: e.message }); }
    await sleep(350);
    if (i % 10 === 0) console.log('progress', i, '/', rows.length - 1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ meta: { source: 'collectors/notice_zbgg.csv', date: new Date().toISOString().slice(0, 10), notice_count: rows.length - 1 }, results }, null, 1), 'utf8');
  console.log('notices', rows.length - 1, '| with awards', ok, '| awards', nAwards, '| unmatched', unmatched, '| fail', fail);
  console.log('saved', OUT);
  const sample = results.find(x => x.awards && x.awards.length);
  if (sample) console.log(JSON.stringify(sample.awards[0]));
})();
