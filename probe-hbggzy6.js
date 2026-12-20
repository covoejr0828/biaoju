const https = require('https');
const qs = require('querystring');

function post(path, data) {
  return new Promise((resolve, reject) => {
    const body = qs.stringify(data);
    const r = https.request({
      hostname: 'www.hbggzyfwpt.cn', path, method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
        'User-Agent': 'Mozilla/5.0 Chrome/120',
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Referer': 'https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=007&businessTypeValue=0',
        'Origin': 'https://www.hbggzyfwpt.cn'
      },
      timeout: 20000
    }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const t = Buffer.concat(cs).toString('utf8');
        resolve({ status: res.statusCode, text: t, type: res.headers['content-type'] });
      });
    });
    r.on('error', reject);
    r.write(body);
    r.end();
  });
}

(async () => {
  const tries = [
    ['/jyxxAjax/jsgcXmxxNew', { currentPage: 1, pageSize: 10, currentArea: '007', businessTypeValue: '0' }],
    ['/jyxxAjax/jsgcXmxxNew', { page: 1, limit: 10, currentArea: '007' }],
    ['/jyxxAjax/jsgcXmxxNew2', { currentPage: 1, pageSize: 10, currentArea: '007' }],
    ['/jyxx/zfcg/cgggNew', { currentPage: 1, pageSize: 10, currentArea: '007' }]
  ];
  for (const [p, d] of tries) {
    try {
      const r = await post(p, d);
      console.log('\n==', p, JSON.stringify(d), '->', r.status, (r.type || '').slice(0, 30), 'len', r.text.length);
      console.log(r.text.slice(0, 300).replace(/\s+/g, ' '));
    } catch (e) { console.log('ERR', p, e.message); }
  }
})();
