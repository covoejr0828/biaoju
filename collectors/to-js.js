#!/usr/bin/env node
/**
 * 把采集到的 CSV 转成前端可直接加载的 assets/real-data.js
 *
 *   node collectors/to-js.js collectors/real-ccgp.csv assets/real-data.js
 *   node collectors/to-js.js collectors/real-ccgp.csv,collectors/xiangyang.csv assets/real-data.js
 *
 * 多个 CSV 用英文逗号分隔；每个文件按自己的表头解析，字段自动映射。
 */

const fs = require('fs');

const IN_ARG = process.argv[2] || 'collectors/real-ccgp.csv';
const OUT = process.argv[3] || 'assets/real-data.js';
const INPUTS = IN_ARG.split(',').map(s => s.trim()).filter(Boolean);

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = [];
  let cur = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { cur.push(field); field = ''; }
    else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else field += ch;
  }
  cur.push(field);
  if (cur.length > 1) rows.push(cur);
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

const ALIAS = {
  title: ['项目名称', '标题'],
  code: ['项目编号', '招标编号'],
  buyer: ['采购人', '采购单位'],
  budget: ['预算'],
  deadline: ['开标时间'],
  province: ['省'],
  city: ['市'],
  county: ['区县'],
  industry: ['行业'],
  source: ['来源'],
  publishDate: ['发布日期'],
  url: ['原文链接']
};

const out = [];
const seen = new Set();

for (const file of INPUTS) {
  const table = parseCsv(fs.readFileSync(file, 'utf8'));
  if (table.length < 2) { console.error('跳过空文件：' + file); continue; }
  const header = table[0].map(h => h.trim());
  const col = {};
  Object.keys(ALIAS).forEach(k => {
    col[k] = header.findIndex(h => ALIAS[k].some(a => h === a || h.indexOf(a) === 0));
  });

  for (let r = 1; r < table.length; r++) {
    const cells = table[r];
    const get = k => (col[k] >= 0 && cells[col[k]] != null ? String(cells[col[k]]).trim() : '');
    const title = get('title');
    if (!title || title === '项目名称') continue;
    const key = get('code') + '|' + title;
    if (seen.has(key)) continue;
    seen.add(key);
    const bRaw = get('budget');
    const budget = bRaw ? Math.round(parseFloat(bRaw.replace(/[,，]/g, '')) || 0) : 0;
    out.push({
      title,
      code: get('code'),
      buyer: get('buyer'),
      budget,
      deadline: get('deadline'),
      publishDate: get('publishDate'),
      province: get('province'),
      city: get('city'),
      county: get('county'),
      industry: get('industry'),
      source: get('source') || '中国政府采购网',
      url: get('url'),
      real: true
    });
  }
  console.error(`  ${file}: ${table.length - 1} 行`);
}

const body = '/* 由 collectors/to-js.js 生成：中国政府采购网公开公告（真实抓取） */\n' +
  'window.REAL_TENDERS = ' + JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + ';\n';

fs.writeFileSync(OUT, body, 'utf8');
console.error(`已写出 ${out.length} 条 → ${OUT}`);
