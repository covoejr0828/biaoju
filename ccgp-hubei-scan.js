#!/usr/bin/env node
/**
 * 湖北省政府采购网近期公告扫描：把首页能看到的公告链接全部过一遍，筛出目标城市。
 * 适合"某市最近这一批公告"的补齐，历史全量需分页接口。
 *
 *   node collectors/ccgp-hubei-scan.js --city 襄阳 --out collectors/xiangyang-hb.csv
 */

const https = require('https');
const fs = require('fs');
const { URL } = require('url');
const { parseDetail, guessIndustry } = require('./ccgp.js');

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
const OUT = args.out || `collectors/${CITY}-hb.csv`;
const DELAY = Math.max(200, parseInt(args.delay || '350', 10));

const BASE = 'https://www.ccgp-hubei.gov.cn';
const KEYWORDS = ['襄阳', '襄州', '襄城', '樊城', '枣阳', '宜城', '南漳', '谷城', '保康', '老河口'];
const COUNTIES = [
  ['襄州区', /襄州/], ['襄城区', /襄城/], ['樊城区', /樊城/], ['枣阳市', /枣阳/],
  ['宜城市', /宜城/], ['南漳县', /南漳/], ['谷城县', /谷城/], ['保康县', /保康/], ['老河口市', /老河口/]
];

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : require('http');
    const r = mod.get({
      hostname: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: u.pathname + u.search,
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity' },
      timeout: 20000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 3) {
        res.resume();
        return resolve(get(new URL(res.headers.location, url).href, redirects + 1));
      }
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

function matchCounty(text) {
  for (const [name, re] of COUNTIES) if (re.test(text)) return name;
  return '';
}

(async () => {
  const home = await get(BASE + '/');
  const anchors = [];
  const re = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]{0,80}?)<\/a>/g;
  let m;
  while ((m = re.exec(home))) {
    const href = m[1];
    const text = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!text || text.length < 6) continue;
    if (!KEYWORDS.some(k => text.includes(k) || decodeURIComponent(href).includes(encodeURIComponent(k)))) continue;
    const url = href.startsWith('http') ? href : BASE + (href.startsWith('/') ? href : '/' + href);
    anchors.push({ title: text, url });
  }
  console.error(`首页命中 ${anchors.length} 条`);

  const rows = [];
  for (const a of anchors) {
    let d = {};
    try {
      await sleep(DELAY);
      d = parseDetail(await get(a.url));
    } catch (e) {
      console.error('  detail fail', a.url, e.message);
    }
    rows.push({
      项目名称: a.title,
      项目编号: d.code || '',
      采购人: d.buyer || '',
      预算: d.budget || '',
      开标时间: d.deadline || '',
      省: '湖北省',
      市: '襄阳市',
      区县: matchCounty(a.title),
      乡镇: '',
      行业: guessIndustry(a.title),
      来源: '湖北政府采购网',
      公告类型: '公告',
      发布日期: '',
      原文链接: a.url
    });
    console.error(`  + ${a.title.slice(0, 32)}`);
  }

  const headers = ['项目名称', '项目编号', '采购人', '预算', '开标时间', '省', '市', '区县', '乡镇', '行业', '来源', '公告类型', '发布日期', '原文链接'];
  const cell = v => {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  fs.writeFileSync(OUT, '\uFEFF' + headers.join(',') + '\n' + rows.map(r => headers.map(h => cell(r[h])).join(',')).join('\n') + '\n', 'utf8');
  console.error(`完成：${rows.length} 条 → ${OUT}`);
})();
