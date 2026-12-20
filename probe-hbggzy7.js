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
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(cs).toString('utf8') }));
    });
    r.on('error', reject);
    r.write(body);
    r.end();
  });
}

(async () => {
  const endpoints = [
    ['/jyxxAjax/jsgcZbggNew', { currentPage: 1, pageSize: 20, currentArea: '007' }],
    ['/jyxxAjax/jsgcZbgggsNew', { currentPage: 1, pageSize: 20, currentArea: '007' }],
    ['/jyxxAjax/jsgcXmxxNew', { currentPage: 1, pageSize: 20, currentArea: '007' }]
  ];
  for (const [p, d] of endpoints) {
    try {
      const r = await post(p, d);
      let j = null;
      try { j = JSON.parse(r.text); } catch (e) {}
      console.log('\n==', p, r.status, 'len', r.text.length, 'pages', j && j.pages, 'items', j && j.data && j.data.length);
      if (j && j.data && j.data[0]) {
        console.log('fields:', Object.keys(j.data[0]).join(','));
        console.log('first:', JSON.stringify(j.data[0]).slice(0, 500));
      } else {
        console.log(r.text.slice(0, 200));
      }
    } catch (e) { console.log('ERR', p, e.message); }
  }
})();
