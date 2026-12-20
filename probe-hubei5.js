const https = require('https');
const { URL } = require('url');

function req(url, opts = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const data = opts.body ? Buffer.from(opts.body) : null;
    const headers = Object.assign({
      'User-Agent': 'Mozilla/5.0 Chrome/120',
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Encoding': 'identity'
    }, opts.headers || {});
    if (data) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = data.length;
    }
    const r = https.request({
      hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search,
      method: data ? 'POST' : 'GET', headers
    }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve({ status: res.statusCode, text: t, setCookie: res.headers['set-cookie'], loc: res.headers.location });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  // 1) 月份目录是否可列
  for (const p of ['/notice/202612/', '/notice/202612', '/notice/index_1.html', '/notice/202612/index.html']) {
    const r = await req('https://www.ccgp-hubei.gov.cn' + p).catch(e => ({ status: 'ERR ' + e.message, text: '' }));
    console.log(p, '->', r.status, 'len', r.text.length, 'links', (r.text.match(/notice_[a-f0-9]{32}\.html/g) || []).length);
  }

  // 2) 带 cookie 再搜
  const seed = await req('https://www.ccgp-hubei.gov.cn:9040/quSer/searchXmgg.html');
  const cookies = (seed.setCookie || []).map(c => c.split(';')[0]).join('; ');
  console.log('cookies:', cookies || '(none)');

  const body = 'queryInfo.type=xmgg&queryInfo.key=%E8%A5%84%E9%98%B3&queryInfo.jhhh=&queryInfo.fbr=&queryInfo.cgr=&queryInfo.city=%E6%B9%96%E5%8C%97%E7%9C%81&queryInfo.district=%E5%85%A8%E7%9C%81&queryInfo.begin=&queryInfo.end=';
  const r2 = await req('https://www.ccgp-hubei.gov.cn:9040/quSer/search', {
    body, headers: { 'Cookie': cookies, 'Referer': 'https://www.ccgp-hubei.gov.cn:9040/quSer/searchXmgg.html' }
  });
  console.log('search status', r2.status, 'len', r2.text.length, 'loc', r2.loc);
  console.log('has 襄阳', r2.text.includes('襄阳'), 'notice links', (r2.text.match(/notice_[a-f0-9]{32}\.html/g) || []).length);
  console.log(r2.text.replace(/\s+/g, ' ').slice(0, 400));
})();
