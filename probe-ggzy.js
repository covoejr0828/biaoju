const http = require('http');
const qs = require('querystring');

const data = {
  DEAL_TIME: '02',
  DEAL_CLASSIFY: '01',
  DEAL_STAGE: '',
  DEAL_PROVINCE: '420000',
  DEAL_CITY: '420600',
  DEAL_COUNTY: '',
  DEAL_PLATFORM: '',
  DEAL_TRADE: '',
  M_PROJECT_TYPE: '',
  TIMEBEGIN_SHOW: '',
  TIMEEND_SHOW: '',
  TIMEBEGIN: '',
  TIMEEND: '',
  SOURCE_TYPE: '1',
  DEAL_NAME: '',
  page: '1'
};
const body = qs.stringify(data);

const req = http.request({
  hostname: 'deal.ggzy.gov.cn',
  path: '/ds/deal/dealList_find.jsp',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(body),
    'User-Agent': 'Mozilla/5.0 Chrome/120',
    'Accept': 'application/json,text/plain,*/*',
    'Origin': 'http://deal.ggzy.gov.cn',
    'Referer': 'http://deal.ggzy.gov.cn/ds/deal/dealList.jsp'
  },
  timeout: 20000
}, res => {
  const cs = [];
  res.on('data', c => cs.push(c));
  res.on('end', () => {
    const t = Buffer.concat(cs).toString('utf8');
    console.log('STATUS', res.statusCode, 'LEN', t.length);
    console.log(t.slice(0, 600));
    try {
      const j = JSON.parse(t);
      console.log('keys', Object.keys(j));
      if (j.data) console.log('data len', j.data.length, 'total', j.total);
    } catch (e) { console.log('not json'); }
  });
});
req.on('error', e => console.log('ERR', e.message));
req.on('timeout', () => { console.log('TIMEOUT'); req.destroy(); });
req.write(body);
req.end();
