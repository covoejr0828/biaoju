const https = require('https');
const { URL } = require('url');

const BASE = 'https://www.ccgp-hubei.gov.cn';

function get(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get({
      hostname: u.hostname, path: u.pathname + u.search,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', 'Accept-Encoding': 'identity' },
      timeout: 20000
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
  const r = await get(BASE + '/');
  const t = r.text;
  console.log('status', r.status, 'len', t.length);

  const anchors = [];
  const re = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]{0,60}?)<\/a>/g;
  let m;
  while ((m = re.exec(t))) {
    const text = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (/公告|采购|招标|襄阳|交易|信息/.test(text) || /gonggao|caigou|zhaobiao|list|xxgk/i.test(m[1])) {
      anchors.push(text.slice(0, 24) + ' -> ' + m[1]);
    }
    if (anchors.length > 60) break;
  }
  console.log(anchors.slice(0, 45).join('\n'));

  const forms = [...t.matchAll(/<form[^>]*>/gi)].map(x => x[0]).slice(0, 5);
  console.log('forms:', forms.join(' | '));
  const scripts = [...t.matchAll(/<script[^>]+src="([^"]+)"/gi)].map(x => x[1]).slice(0, 10);
  console.log('scripts:', scripts.join(' '));
})();
