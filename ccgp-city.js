#!/usr/bin/env node
/**
 * 按城市采集：遍历中国政府采购网「地方公告」各频道列表，按地名关键词筛出该市的所有公告，
 * 再逐条进详情页补全字段。用于"把某个市（含下辖区县）的标讯全部补齐"。
 *
 *   node collectors/ccgp-city.js --city 襄阳 --out collectors/xiangyang.csv
 *   node collectors/ccgp-city.js --city 襄阳 --pages 25 --delay 500
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const { URL } = require('url');
const { parseList, parseDetail, guessIndustry } = require('./ccgp.js');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}

const CITY = args.city || '襄阳';
const PAGES = Math.max(1, parseInt(args.pages || '25', 10));
const DELAY = Math.max(300, parseInt(args.delay || '500', 10));
const OUT = args.out || `collectors/${CITY}.csv`;

const BASE = 'https://www.ccgp.gov.cn';
// 地方公告下的公告类型频道
const CHANNELS = [
  { path: '/cggg/dfgg/gkzb/', name: '公开招标' },
  { path: '/cggg/dfgg/jzxcs/', name: '竞争性磋商' },
  { path: '/cggg/dfgg/jzxtpgg/', name: '竞争性谈判' },
  { path: '/cggg/dfgg/xjgg/', name: '询价' },
  { path: '/cggg/dfgg/yqzbgg/', name: '邀请' },
  { path: '/cggg/dfgg/dylygg/', name: '单一来源' }
];

// 该市下辖区县关键词 → 区县名
const COUNTRY_MAP = {
  '襄阳': [
    ['襄州区', /襄州/],
    ['襄城区', /襄城/],
    ['樊城区', /樊城/],
    ['枣阳市', /枣阳/],
    ['宜城市', /宜城/],
    ['南漳县', /南漳/],
    ['谷城县', /谷城/],
    ['保康县', /保康/],
    ['老河口市', /老河口/]
  ]
};

function request(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : http;
    const r = mod.get({
      hostname: u.hostname, path: u.pathname + u.search,
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity' },
      timeout: 20000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 3) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve(t);
      });
    });
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', reject);
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function pageUrl(ch, p) {
  return p === 1 ? BASE + ch.path + 'index.htm' : BASE + ch.path + `index_${p - 1}.htm`;
}

function matchCounty(title) {
  const list = COUNTRY_MAP[CITY] || [];
  for (const [name, re] of list) if (re.test(title)) return name;
  return '';
}

(async () => {
  const hits = [];
  const seen = new Set();

  for (const ch of CHANNELS) {
    for (let p = 1; p <= PAGES; p++) {
      let html;
      try {
        html = await request(pageUrl(ch, p));
      } catch (e) {
        process.stderr.write(`[${ch.name}] 第 ${p} 页失败：${e.message}\n`);
        break;
      }
      const items = parseList(html);
      if (!items.length) break;

      for (const it of items) {
        if (!it.title.includes(CITY) && !matchCounty(it.title)) continue;
        if (seen.has(it.url)) continue;
        seen.add(it.url);
        hits.push({ ...it, channel: ch.name });
      }
      process.stderr.write(`[${ch.name}] p${p}: ${items.length} 条，累计命中 ${hits.length}\n`);
      await sleep(DELAY);
    }
  }

  process.stderr.write(`\n共命中 ${hits.length} 条，开始补详情…\n`);
  const rows = [];
  for (const it of hits) {
    let d = { buyer: '', budget: 0, code: '', deadline: '', province: '湖北省', city: '襄阳市', county: '' };
    try {
      await sleep(DELAY);
      d = Object.assign(d, parseDetail(await request(it.url)));
    } catch (e) {
      process.stderr.write(`[detail] 失败 ${it.url}：${e.message}\n`);
    }
    rows.push({
      项目名称: it.title,
      项目编号: d.code || '',
      采购人: d.buyer || '',
      预算: d.budget || '',
      开标时间: d.deadline || '',
      省: '湖北省',
      市: '襄阳市',
      区县: matchCounty(it.title) || (d.county && /襄阳|襄州|襄城|樊城|枣阳|宜城|南漳|谷城|保康|老河口/.test(d.county) ? d.county : ''),
      乡镇: '',
      行业: guessIndustry(it.title),
      来源: '中国政府采购网',
      公告类型: it.channel,
      发布日期: it.date,
      原文链接: it.url
    });
    process.stderr.write(`  + ${it.title.slice(0, 34)}\n`);
  }

  const headers = ['项目名称', '项目编号', '采购人', '预算', '开标时间', '省', '市', '区县', '乡镇', '行业', '来源', '公告类型', '发布日期', '原文链接'];
  const csvCell = v => {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  const csv = '\uFEFF' + headers.join(',') + '\n' + rows.map(r => headers.map(h => csvCell(r[h])).join(',')).join('\n') + '\n';
  fs.writeFileSync(OUT, csv, 'utf8');
  process.stderr.write(`\n完成：${rows.length} 条 → ${OUT}\n`);
})();
