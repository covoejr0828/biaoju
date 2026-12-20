const https = require('https');
const { URL } = require('url');

function get(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const p = u.pathname + u.search.replace(/[\u4e00-\u9fa5]/g, c => encodeURIComponent(c));
    https.get({ hostname: u.hostname, path: p, headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity' }, timeout: 20000 }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve(t);
      });
    }).on('error', reject);
  });
}

(async () => {
  const t = await get('https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=420600&businessTypeValue=0');
  const idx = t.indexOf('function jump');
  console.log(idx);
  console.log(t.slice(idx, idx + 500).replace(/\s+/g, ' '));
  const ajax = [...t.matchAll(/url\s*:\s*["']([^"']+)["']/g)].map(m => m[1]);
  console.log('ajax urls', [...new Set(ajax)]);
  const forms = [...t.matchAll(/<form[^>]*>/g)].map(m => m[0]).slice(0, 5);
  console.log('forms', forms);
})();
