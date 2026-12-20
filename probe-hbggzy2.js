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
  const anchors = [];
  const re = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]{0,50}?)<\/a>/g;
  let m;
  while ((m = re.exec(t))) {
    const text = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (/交易信息|招标|公告|中标|公示|更多/.test(text)) anchors.push(text.slice(0, 16) + ' -> ' + m[1]);
    if (anchors.length > 40) break;
  }
  console.log(anchors.join('\n'));
})();
