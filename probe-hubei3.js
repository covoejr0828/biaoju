const https = require('https');

function req(url, opts = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const o = Object.assign({
      hostname: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: u.pathname + u.search, method: opts.method || 'GET',
      headers: Object.assign({
        'User-Agent': 'Mozilla/5.0 Chrome/120',
        'Accept-Encoding': 'identity',
        'Accept': 'text/html,application/xhtml+xml'
      }, opts.headers || {})
    }, opts.body ? { headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(opts.body) }, o.headers || {}, { 'Content-Type': 'application/x-www-form-urlencoded' }) } : {});
    const r = (u.protocol === 'https:' ? https : require('http')).request(o, res => {
      const cs = [];
      res.on('data', c => cs.push(c));
      res.on('end', () => {
        const b = Buffer.concat(cs);
        let t = b.toString('utf8');
        if ((t.match(/\uFFFD/g) || []).length > 5) { try { t = new TextDecoder('gb18030').decode(b); } catch (e) {} }
        resolve({ status: res.statusCode, text: t, headers: res.headers });
      });
    });
    r.on('error', reject);
    r.on('timeout', () => r.destroy(new Error('timeout')));
    if (opts.body) r.write(opts.body);
    r.end();
  });
}

(async () => {
  const base = 'https://www.ccgp-hubei.gov.cn:9040';
  const r = await req(base + '/quSer/searchXmgg.html');
  console.log('status', r.status, 'len', r.text.length);
  const forms = [...r.text.matchAll(/<form[\s\S]*?<\/form>/gi)].map(x => x[0].replace(/\s+/g, ' ').slice(0, 500));
  console.log('forms:', forms.join('\n---\n').slice(0, 1200));

  const inputs = [...r.text.matchAll(/<input[^>]*>/gi)].map(x => x[0]).slice(0, 20);
  console.log('\ninputs:\n' + inputs.join('\n'));

  const idx = r.text.indexOf('襄阳');
  console.log('\nhas 襄阳:', idx >= 0);
  if (idx > 0) console.log(r.text.slice(idx - 300, idx + 300).replace(/\s+/g, ' '));
})();
