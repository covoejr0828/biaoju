const http = require('http');
const https = require('https');
const { URL } = require('url');

const urls = process.argv.slice(2);

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get({
      hostname: u.hostname, path: u.pathname + u.search,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', 'Accept-Encoding': 'identity' },
      timeout: 15000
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
        resolve({ status: res.statusCode, len: t.length, text: t, type: res.headers['content-type'] });
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

(async () => {
  for (const url of urls) {
    try {
      const r = await get(url);
      const title = (r.text.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
      const hasXY = r.text.includes('襄阳');
      console.log(`[${r.status}] len=${r.len} xy=${hasXY} type=${r.type || ''}\n  ${url}\n  title=${title.trim().slice(0, 60)}`);
      if (!hasXY && r.len < 4000) console.log('  body:', r.text.replace(/\s+/g, ' ').slice(0, 200));
    } catch (e) {
      console.log(`[ERR] ${e.message}\n  ${url}`);
    }
  }
})();
