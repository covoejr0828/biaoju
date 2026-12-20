const https = require('https');
const { URL } = require('url');

function get(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const p = u.pathname + u.search.replace(/[\u4e00-\u9fa5]/g, c => encodeURIComponent(c));
    https.get({
      hostname: u.hostname, path: p,
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity' }, timeout: 20000
    }, res => {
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
  const i = t.indexOf('襄阳');
  console.log('first 襄阳 at', i);
  console.log(t.slice(Math.max(0, i - 600), i + 400).replace(/\s+/g, ' '));
  console.log('\n--- script hints ---');
  const s = t.match(/<script[^>]*>([\s\S]*?)<\/script>/g) || [];
  s.filter(x => /currentPage|totalPage|ajax|url\s*:/.test(x)).slice(0, 3).forEach(x => console.log(x.replace(/\s+/g, ' ').slice(0, 600)));
})();
