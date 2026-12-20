const https = require('https');

const kw = process.argv[2] || '襄阳';
const page = process.argv[3] || '1';
const url = 'https://search.ccgp.gov.cn/bxsearch?searchtype=1&page_index=' + page +
  '&bidSort=0&buyerName=&projectId=&pinMu=0&bidType=0&dbselect=bidx&kw=' + encodeURIComponent(kw) +
  '&start_time=2025%3A01%3A01&end_time=2026%3A12%3A31&timeType=6&displayZone=&zoneId=&pppStatus=0&agentName=';

https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Encoding': 'identity' }, timeout: 20000 }, r => {
  const cs = [];
  r.on('data', c => cs.push(c));
  r.on('end', () => {
    const b = Buffer.concat(cs);
    let t = b.toString('utf8');
    if ((t.match(/\uFFFD/g) || []).length > 5) {
      try { t = new TextDecoder('gb18030').decode(b); } catch (e) {}
    }
    console.log('STATUS', r.statusCode, 'LEN', t.length, 'HAS_KW', t.includes(kw));
    const hint = t.match(/找到[\s\S]{0,30}?条/);
    console.log('hint', hint && hint[0]);
    const re = /href="([^"]*t\d{8}_\d+\.htm)"/g;
    let m, links = [];
    while ((m = re.exec(t)) && links.length < 5) links.push(m[1]);
    console.log('sample links', links);
    const idx = t.indexOf('襄阳');
    if (idx >= 0) console.log('ctx', t.slice(Math.max(0, idx - 200), idx + 120).replace(/\s+/g, ' '));
  });
}).on('error', e => console.log('ERR', e.message));
