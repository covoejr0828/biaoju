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
      }, timeout: 20000
    }, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => resolve(Buffer.concat(cs).toString('utf8')));
    });
    r.on('error', reject);
    r.write(body);
    r.end();
  });
}

(async () => {
  const variants = [
    { currentPage: 1, pageSize: 100, currentArea: '007' },
    { currentPage: 1, pageSize: 100, currentArea: '007', businessTypeValue: '0' },
    { currentPage: 2, pageSize: 20, currentArea: '007' },
    { currentPage: 1, pageSize: 100, currentArea: '' },
    { currentPage: 1, pageSize: 100, currentArea: '007', timeStart: '2025-01-01', timeEnd: '2026-12-31' }
  ];
  for (const v of variants) {
    try {
      const t = await post('/jyxxAjax/jsgcZbggNew', v);
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      console.log(JSON.stringify(v), '-> len', t.length, 'pages', j && j.pages, 'items', j && j.data && j.data.length);
      if (j && j.data && j.data.length) {
        console.log('   first region', j.data[0].regionCode, j.data[0].bulletinIssueTime, j.data[0].tenderProjectName.slice(0, 30));
        console.log('   last  region', j.data[j.data.length - 1].regionCode, j.data[j.data.length - 1].bulletinIssueTime);
      }
    } catch (e) { console.log('ERR', e.message); }
  }
})();
