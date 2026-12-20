const https = require('https');
const { URL } = require('url');

function get(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get({
      hostname: u.hostname, path: u.pathname + decodeURIComponent(u.search).replace(/[^\x00-\x7F]/g, c => encodeURIComponent(c)),
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120', 'Accept-Encoding': 'identity' }, timeout: 20000
    }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve({ status: res.statusCode, text: t });
      });
    }).on('error', reject);
  });
}

(async () => {
  const urls = [
    'https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=&businessTypeValue=0',
    'https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=420600&businessTypeValue=0'
  ];
  for (const url of urls) {
    try {
      const r = await get(url);
      console.log('\n==', url, 'status', r.status, 'len', r.text.length, 'has襄阳', r.text.includes('襄阳'));
      const rows = [...r.text.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]{4,80}?)<\/a>/g)]
        .map(m => ({ href: m[1], text: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }))
        .filter(x => x.text.length > 8)
        .slice(0, 8);
      rows.forEach(x => console.log('  ', x.text.slice(0, 40), '->', x.href));
      const pager = r.text.match(/totalPage[^,;]{0,20}|共[\s\S]{0,10}?条|pageNo|currentPage/gi);
      console.log('  pager', (pager || []).slice(0, 6));
    } catch (e) {
      console.log('ERR', url, e.message);
    }
  }
})();
