const https = require('https');
const qs = require('querystring');

function post(path, data) {
  return new Promise((resolve, reject) => {
    const body = qs.stringify(data);
    const r = https.request({
      hostname: 'www.hbggzyfwpt.cn', path, method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body),
        'User-Agent': 'Mozilla/5.0 Chrome/120', 'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json', 'Referer': 'https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=007'
      }, timeout: 20000
    }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => resolve(Buffer.concat(cs).toString('utf8')));
    });
    r.on('error', reject); r.write(body); r.end();
  });
}

function strip(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

(async () => {
  const t = await post('/jyxxAjax/jsgcZbggNew', { currentPage: 1, pageSize: 100, currentArea: '007' });
  const j = JSON.parse(t);
  const it = j.data[0];
  const text = strip(it.bulletinContent || '');
  console.log('title', it.bulletinName);
  console.log('text len', text.length);
  console.log(text.slice(0, 1500));
})();
