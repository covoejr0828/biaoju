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
  const t = await get('https://www.hbggzyfwpt.cn/');
  console.log('len', t.length);
  const scripts = [...new Set([...t.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]))];
  console.log('scripts:\n' + scripts.slice(0, 15).join('\n'));
  const apis = [...new Set([...t.matchAll(/["']([^"']*(?:api|search|query|list)[^"']*)["']/gi)].map(m => m[1]))].slice(0, 30);
  console.log('\napi-ish:\n' + apis.join('\n'));
  const xy = [...t.matchAll(/href="([^"]+)"[^>]*>([^<]{0,40}襄阳[^<]{0,40})</g)].slice(0, 5).map(m => m[2] + ' -> ' + m[1]);
  console.log('\nxy links:\n' + xy.join('\n'));
})();
