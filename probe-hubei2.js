const https = require('https');
const { URL } = require('url');

function get(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get({
      hostname: u.hostname, path: u.pathname + u.search,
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
  const t = await get('https://www.ccgp-hubei.gov.cn/');
  const hrefs = [...t.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  const seg = {};
  hrefs.forEach(h => {
    const m = h.match(/^\/([a-zA-Z0-9_-]+)\//);
    if (m) seg[m[1]] = (seg[m[1]] || 0) + 1;
  });
  console.log('path segments:', Object.entries(seg).sort((a, b) => b[1] - a[1]).slice(0, 20).map(x => x[0] + ':' + x[1]).join(' '));

  const sample = [...new Set(hrefs.filter(h => /^\/[a-z]+\//i.test(h)))].slice(0, 40);
  console.log('\nsample hrefs:\n' + sample.join('\n'));

  const api = [...new Set([...t.matchAll(/["']([^"']*(?:api|list|json|search|query)[^"']*)["']/gi)].map(m => m[1]))].slice(0, 25);
  console.log('\napi-ish:\n' + api.join('\n'));

  // 招标(采购) 区块附近的 HTML
  const idx = t.indexOf('招标(采购)');
  if (idx > 0) console.log('\nnear 招标(采购):\n' + t.slice(idx, idx + 700).replace(/\s+/g, ' '));
})();
