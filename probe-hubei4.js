const https = require('https');
const { URL } = require('url');

function request(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const data = body ? Buffer.from(body) : null;
    const opts = {
      hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search,
      method: data ? 'POST' : 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 Chrome/120',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Encoding': 'identity',
        'Referer': 'https://www.ccgp-hubei.gov.cn:9040/quSer/searchXmgg.html'
      }
    };
    if (data) {
      opts.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      opts.headers['Content-Length'] = data.length;
    }
    const r = https.request(opts, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, null));
      }
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve({ status: res.statusCode, text: t });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const body = 'queryInfo.type=xmgg&queryInfo.key=%E8%A5%84%E9%98%B3&queryInfo.jhhh=&queryInfo.fbr=&queryInfo.cgr=&queryInfo.city=%E6%B9%96%E5%8C%97%E7%9C%81&queryInfo.district=%E5%85%A8%E7%9C%81&queryInfo.begin=&queryInfo.end=';
  const r = await request('https://www.ccgp-hubei.gov.cn:9040/quSer/search', body);
  console.log('status', r.status, 'len', r.text.length, 'has襄阳', r.text.includes('襄阳'));
  const links = [...r.text.matchAll(/href="([^"]*(?:notice|detail|content)[^"]*\.html[^"]*)"/g)].map(m => m[1]);
  console.log('links found', links.length, links.slice(0, 5));
  const titles = [...r.text.matchAll(/<a[^>]+href="([^"]+)"[^>]*title="([^"]*)"/g)].map(m => m[2]).slice(0, 8);
  console.log('titles', titles);
  const pager = r.text.match(/共[\s\S]{0,20}?条|page|下一页/gi);
  console.log('pager hints', (pager || []).slice(0, 6));
  console.log(r.text.replace(/\s+/g, ' ').slice(0, 600));
})();
