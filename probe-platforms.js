#!/usr/bin/env node
/**
 * 探测《主流招标平台清单》里每个平台的连通性与页面类型，输出报告。
 *   node collectors/probe-platforms.js --out collectors/platform-status.csv
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const { URL } = require('url');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}
const OUT = args.out || 'collectors/platform-status.csv';
const CONC = Math.max(1, parseInt(args.conc || '8', 10));

global.window = {};
require('../assets/sources.js');
const list = global.window.PLATFORMS || [];

function normalize(u) {
  if (!u) return '';
  u = String(u).trim();
  if (/^https?:\/\//i.test(u)) return u;
  return 'https://' + u.replace(/^\/+/, '');
}

function fetchOnce(url, timeout = 9000) {
  return new Promise(resolve => {
    let u;
    try { u = new URL(url); } catch (e) { return resolve({ ok: false, err: 'bad url' }); }
    const mod = u.protocol === 'https:' ? https : http;
    let done = false;
    const finish = r => { if (!done) { done = true; resolve(r); } };
    const req = mod.get({
      hostname: u.hostname, port: u.port || undefined, path: u.pathname + u.search,
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity', 'Accept': 'text/html' },
      timeout
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && !res._followed) {
        res.resume();
        const next = new URL(res.headers.location, url).href;
        return fetchOnce(next, timeout).then(finish);
      }
      const cs = [];
      res.on('data', c => { cs.push(c); if (cs.length > 400) res.destroy(); });
      res.on('end', () => {
        const buf = Buffer.concat(cs);
        let t = buf.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(buf); } catch (e) {} }
        const title = (t.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
        finish({ ok: true, status: res.statusCode, len: t.length, title: title.replace(/\s+/g, ' ').trim().slice(0, 40) });
      });
    });
    req.on('timeout', () => { req.destroy(); finish({ ok: false, err: 'timeout' }); });
    req.on('error', e => finish({ ok: false, err: e.code || e.message }));
  });
}

(async () => {
  const rows = [];
  let idx = 0;
  async function worker() {
    while (idx < list.length) {
      const i = idx++;
      const p = list[i];
      const url = normalize(p.url);
      let r;
      try { r = await fetchOnce(url); } catch (e) { r = { ok: false, err: e.message }; }
      rows[i] = {
        序号: p.seq, 分类: p.cat, 平台: p.name, 地址: url,
        状态: r.ok ? r.status : 'ERR',
        可访问: r.ok && r.status === 200 ? '是' : '否',
        页面类型: r.ok ? (r.len > 20000 ? '动态/门户' : '静态小页') : (r.err || ''),
        标题: r.ok ? r.title : '',
        返回长度: r.ok ? r.len : 0
      };
      process.stderr.write(`[${i + 1}/${list.length}] ${r.ok ? r.status : r.err} ${p.name}\n`);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));

  const ok = rows.filter(r => r.可访问 === '是').length;
  const head = ['序号', '分类', '平台', '地址', '状态', '可访问', '页面类型', '标题', '返回长度'];
  const cell = v => { const s = String(v == null ? '' : v).replace(/"/g, '""'); return /[",\n]/.test(s) ? `"${s}"` : s; };
  fs.writeFileSync(OUT, '\uFEFF' + head.join(',') + '\n' + rows.map(r => head.map(h => cell(r[h])).join(',')).join('\n') + '\n', 'utf8');
  console.log(`完成：${rows.length} 个平台，可访问 ${ok} 个 → ${OUT}`);
})();
