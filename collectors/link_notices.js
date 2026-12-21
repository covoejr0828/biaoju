#!/usr/bin/env node
/**
 * 阶段 1 · 1.4 全过程公告关联链
 * 输入：中国政府采购网 招标公告 / 中标公告 / 更正公告 三个 CSV
 * 输出：data/linked/projects.json（project_id + notices[]）
 *
 * 关联规则（按优先级）：
 *   1) 项目编号完全一致 → 同一 project
 *   2) 编号缺失：标题归一化后的字符二元组 Jaccard ≥ 0.70，采购人一致，日期相差 ≤ 60 天 → 同一 project
 */
const fs = require('fs');
const path = require('path');

const FILES = [
  { file: 'collectors/real-ccgp.csv', type: '招标公告' },
  { file: 'collectors/notice_zbgg.csv', type: '中标公告' },
  { file: 'collectors/notice_gzgg.csv', type: '更正公告' }
];
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'data/linked/projects.json';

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

function normTitle(t) {
  let s = String(t || '').replace(/[（(].*?[）)]/g, '').replace(/\s+/g, '').replace(/[「」“”"'、，,。．.:：·\-—_]/g, '');
  s = s.replace(/(公开招标公告|采购公告|招标公告|竞争性磋商公告|磋商公告|谈判公告|询价公告|中标（成交）结果公告|中标成交结果公告|中标结果公告|中标公告|成交结果公告|成交公告|结果公告|更正公告|变更公告|修改公告|采购更正公告|更正公告（.*?）|更正公告（第.*?次）)$/g, '');
  s = s.replace(/^(关于)/, '').replace(/(的更正公告|的修改公告|的变更公告)$/g, '');
  return s;
}
function lotSig(t) {
  const T = String(t || '');
  const pats = [
    /[（(]\s*([A-Za-z])\s*包[组]?\s*[）)]/, /[（(]\s*([A-Za-z0-9]{1,3})\s*包\s*[）)]/,
    /标项\s*([一二三四五六七八九十0-9]+)/, /(?:^|[^0-9])(\d{1,2})\s*包(?:[^组]|$)/,
    /([0-9]{1,2})\s*标(?![段项])/, /标段\s*([一二三四五六七八九十0-9]+)/,
    /第\s*([一二三四五六七八九十0-9]+)\s*(?:次|标段|包)/, /采购包\s*([A-Za-z0-9]+)/
  ];
  for (const re of pats) { const m = T.match(re); if (m && m[1]) return m[1]; }
  return '';
}

function normBuyer(b) { return String(b || '').replace(/[\s（）()]/g, '').replace(/（本级）/g, ''); }
function normCode(c) { return String(c || '').toUpperCase().replace(/\s+/g, '').replace(/[（）()]/g, ''); }
function bigrams(s) { const set = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); set.set(g, (set.get(g) || 0) + 1); } return set; }
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0; a.forEach((v, k) => { if (b.has(k)) inter++; });
  return inter / (a.size + b.size - inter);
}
function sim(a, b) { return jaccard(bigrams(a), bigrams(b)); }

const notices = [];
FILES.forEach(f => {
  if (!fs.existsSync(f.file)) { console.warn('缺文件', f.file); return; }
  const t = parseCsv(fs.readFileSync(f.file, 'utf8'));
  const head = t[0].map(h => h.trim());
  const idx = n => head.indexOf(n);
  t.slice(1).forEach((r, i) => {
    const title = (r[idx('项目名称')] || '').trim(); if (!title) return;
    notices.push({
      notice_id: 'N' + String(notices.length + 1).padStart(5, '0'),
      notice_type: f.type, title,
      code: (r[idx('项目编号')] || '').trim(), buyer: (r[idx('采购人')] || '').trim(),
      budget: parseFloat(r[idx('预算')]) || 0, date: (r[idx('发布日期')] || '').trim(),
      deadline: (r[idx('开标时间')] || '').trim(), province: (r[idx('省')] || '').trim(),
      city: (r[idx('市')] || '').trim(), county: (r[idx('区县')] || '').trim(),
      industry: (r[idx('行业')] || '').trim(), url: (r[idx('原文链接')] || '').trim()
    });
  });
});
// 并入真实数据合并稿（含历史：2026-12-04 ~ 2026-12-21）中的招标公告
const vm = require('vm');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('assets/real-data.js', 'utf8'), sandbox, { timeout: 8000 });
const RE = sandbox.window.REAL_TENDERS || [];
const seenUrl = new Set(notices.map(n => n.url).filter(Boolean));
RE.forEach(t => {
  if (t.url && seenUrl.has(t.url)) return;
  seenUrl.add(t.url || '');
  notices.push({ notice_id: 'N' + String(notices.length + 1).padStart(5, '0'), notice_type: '招标公告', title: t.title || '', code: t.code || '', buyer: t.buyer || '', budget: t.budget || 0, date: t.publishDate || '', deadline: t.deadline || '', province: t.province || '', city: t.city || '', county: t.county || '', industry: t.industry || '', url: t.url || '' });
});

console.log('公告总数：', notices.length);

const clusters = [];
const byCode = new Map();
notices.forEach(nm => { nm.t = normTitle(nm.title); nm.b = normBuyer(nm.buyer); nm.c = normCode(nm.code); nm.lot = lotSig(nm.title); });
notices.sort((a, b) => (a.date < b.date ? -1 : 1));

let linkedByCode = 0, linkedByTitle = 0, newCluster = 0;
for (const nm of notices) {
  let hit = nm.c ? byCode.get(nm.c + '|' + nm.lot) : null;
  if (hit) linkedByCode++;
  if (!hit) {
    // 标题相似 + 同采购人 + 时间窗
    let best = null, bestSim = 0;
    for (const c of clusters) {
      if (nm.b && c.b && nm.b !== c.b) continue;
      if (nm.lot && c.lot && nm.lot !== c.lot) continue;
      if (nm.c && c.code && nm.c !== c.code) continue;   // 双方都有编号且不同：绝不合并
      if (nm.date && c.date && Math.abs(Date.parse(nm.date) - Date.parse(c.date)) > 60 * 86400000) continue;
      const s = Math.max(...c.titleVariants.slice(-6).map(v => sim(nm.t, v)), 0);
      if (s > bestSim) { bestSim = s; best = c; }
    }
    if (best && bestSim >= 0.70) { hit = best; linkedByTitle++; }
  }
  if (!hit) {
    hit = {
      project_id: 'PRJ-' + String(clusters.length + 1).padStart(5, '0'),
      code: nm.c || '', title: nm.title, buyer: nm.buyer, date: nm.date,
      province: nm.province, industry: nm.industry,
      titleVariants: [], notices: [], b: nm.b, date: nm.date, lot: nm.lot || '',
      lot_id: (nm.c || 'NA') + '-' + (nm.lot || 'all')
    };
    clusters.push(hit); newCluster++;
  }
  hit.notices.push(nm);
  hit.titleVariants.push(nm.t);
  if (!hit.code && nm.c) { hit.code = nm.c; byCode.set(nm.c, hit); }
  if (nm.c && !byCode.has(nm.c)) byCode.set(nm.c, hit);
}

// 组装输出
const projects = clusters.map(c => {
  const types = [...new Set(c.notices.map(n => n.notice_type))];
  const tender = c.notices.find(n => n.notice_type === '招标公告');
  return {
    project_id: c.project_id, lot_id: c.lot_id, code: c.code, title: (tender || c.notices[0]).title,
    buyer: c.buyer, province: c.province, industry: c.industry,
    first_date: c.notices.map(n => n.date).filter(Boolean).sort()[0] || '',
    last_date: c.notices.map(n => n.date).filter(Boolean).sort().slice(-1)[0] || '',
    notice_types: types,
    notices: c.notices.map(n => ({ notice_id: n.notice_id, notice_type: n.notice_type, title: n.title, date: n.date, code: n.code, budget: n.budget, deadline: n.deadline, url: n.url }))
  };
});

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(projects, null, 1), 'utf8');

const multi = projects.filter(p => p.notices.length > 1);
const withResult = projects.filter(p => p.notice_types.indexOf('中标公告') >= 0);
const withChange = projects.filter(p => p.notice_types.indexOf('更正公告') >= 0);
console.log('聚类为 project：', projects.length, '| 多公告项目：', multi.length, '| 含中标公告：', withResult.length, '| 含更正公告：', withChange.length);
console.log('关联方式：编号', linkedByCode, '| 标题相似', linkedByTitle, '| 新建', newCluster);
multi.slice(0, 8).forEach(p => console.log(' ', p.project_id, p.notice_types.join('+'), '|', p.title.slice(0, 30)));
console.log('输出 →', OUT);
