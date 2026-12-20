#!/usr/bin/env node
/**
 * 合并增量标讯：读取已有的 assets/real-data.js（历史真实数据）+ 新采集的 CSV，
 * 去重后重新生成 assets/real-data.js，用于「定时更新」流程。
 *
 *   node collectors/merge-real.js --prev assets/real-data.js \
 *        --in collectors/real-ccgp.csv,collectors/xiangyang.csv \
 *        --out assets/real-data.js
 */
const fs = require('fs');
const vm = require('vm');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}
const PREV = args.prev || 'assets/real-data.js';
const OUT = args.out || 'assets/real-data.js';
const INS = (args.in || 'collectors/real-ccgp.csv').split(',').map(s => s.trim()).filter(Boolean);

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
  title: ['项目名称', '标题'], code: ['项目编号', '招标编号'], buyer: ['采购人', '采购单位'],
  budget: ['预算'], deadline: ['开标时间'], province: ['省'], city: ['市'], county: ['区县'],
  industry: ['行业'], source: ['来源'], publishDate: ['发布日期'], url: ['原文链接']
};

const map = {};
const prev = [];
if (PREV && fs.existsSync(PREV)) {
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(PREV, 'utf8'), sandbox, { timeout: 5000 });
    (sandbox.window.REAL_TENDERS || []).forEach(t => {
      const key = (t.code || '') + '|' + t.title;
      if (!map[key]) { map[key] = true; prev.push(t); }
    });
  } catch (e) {
    console.error('读取历史数据失败（忽略）：', e.message);
  }
}

let added = 0;
for (const file of INS) {
  if (!fs.existsSync(file)) { console.error('跳过不存在的文件：', file); continue; }
  const table = parseCsv(fs.readFileSync(file, 'utf8'));
  if (table.length < 2) continue;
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
    if (map[key]) continue;
    map[key] = true;
    const bRaw = get('budget');
    prev.push({
      title, code: get('code'), buyer: get('buyer'),
      budget: bRaw ? Math.round(parseFloat(bRaw.replace(/[,，]/g, '')) || 0) : 0,
      deadline: get('deadline'), publishDate: get('publishDate'),
      province: get('province'), city: get('city'), county: get('county'),
      industry: get('industry'), source: get('source') || '中国政府采购网',
      url: get('url'), real: true
    });
    added++;
  }
}

prev.sort((a, b) => (b.publishDate || '') < (a.publishDate || '') ? -1 : 1);

const body = '/* 由 collectors/merge-real.js 生成：中国政府采购网 + 湖北省公共资源交易平台（真实抓取，增量合并） */\n' +
  'window.REAL_TENDERS = ' + JSON.stringify(prev, null, 0).replace(/\},\{/g, '},\n{') + ';\n';
fs.writeFileSync(OUT, body, 'utf8');
console.log(`历史 ${prev.length - added} 条 + 新增 ${added} 条 = ${prev.length} 条 → ${OUT}`);
