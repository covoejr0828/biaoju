#!/usr/bin/env node
/**
 * 阶段 2 数据准备：从公开招标公告详情页下载「招标文件 / 采购文件」附件。
 *
 * 当前适配：中国政府采购网（www.ccgp.gov.cn）详情页的 bizDownload 附件链接
 *   → http://download.ccgp.gov.cn/oss/download?uuid=<附件id>
 *
 * 用法：
 *   node collectors/fetch_docs.js --csv collectors/real-ccgp.csv --limit 30 --out data/raw/files
 *
 * 合规：仅抓公开页面；请求间隔可调（默认 800ms）；不绕过登录/验证码。
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}
const CSV = args.csv || 'collectors/real-ccgp.csv';
const LIMIT = parseInt(args.limit || '30', 10);          // 最多下载多少个附件
const OUT = args.out || 'data/raw/files';
const MAX_MB = parseFloat(args['max-mb'] || '150');
const DELAY = Math.max(300, parseInt(args.delay || '800', 10));
const PAGE_LIMIT = parseInt(args.pages || '80', 10);     // 最多检查多少个详情页
const MANIFEST = args.manifest || 'data/raw/docs_manifest.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

const sleep = ms => new Promise(r => setTimeout(r, ms));

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = []; let cur = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { cur.push(field); field = ''; }
    else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else field += ch;
  }
  cur.push(field); if (cur.length > 1) rows.push(cur);
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

function get(url, { binary = false, redirects = 3 } = {}) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(e); }
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get({
      hostname: u.hostname, path: u.pathname + u.search,
      headers: { 'User-Agent': UA, 'Accept': '*/*', 'Referer': 'https://www.ccgp.gov.cn/' },
      timeout: 60000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        const next = new URL(res.headers.location, url).href;
        return resolve(get(next, { binary, redirects: redirects - 1 }));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode + ' ' + url));
        const buf = Buffer.concat(chunks);
        resolve(binary ? buf : buf.toString('utf8'));
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout ' + url)));
    req.on('error', reject);
  });
}

function safeName(s) {
  return String(s).replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'attachment';
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });

  const table = parseCsv(fs.readFileSync(CSV, 'utf8'));
  const head = table[0].map(h => h.trim());
  const col = n => head.indexOf(n);
  const iTitle = col('项目名称'), iUrl = col('原文链接'), iPub = col('发布日期'), iCode = col('项目编号'), iBuyer = col('采购人');
  const rows = table.slice(1).filter(r => r[iUrl]);
  console.log('详情页候选：', rows.length, '（最多检查 ' + PAGE_LIMIT + ' 个）');

  const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
  const seen = new Set(manifest.filter(m => m.status === 'ok').map(m => m.doc_id));
  let downloaded = 0, totalBytes = 0, pagesChecked = 0, pagesWithAtt = 0, failed = 0, skippedKnown = 0;
  const limitBytes = MAX_MB * 1024 * 1024;

  for (const r of rows.slice(0, PAGE_LIMIT)) {
    if (downloaded >= LIMIT || totalBytes >= limitBytes) break;
    const noticeUrl = r[iUrl];
    let html;
    try { html = await get(noticeUrl); }
    catch (e) { console.log('[详情] 失败', noticeUrl.slice(-40), e.message); await sleep(DELAY); continue; }
    await sleep(DELAY);
    pagesChecked++;

    const atts = [];
    const re = /<a\b[^>]*class=['"][^'"]*bizDownload[^'"]*['"][^>]*>/gi;
    let m;
    while ((m = re.exec(html))) {
      const tag = m[0];
      const idm = tag.match(/id=['"]([^'"]+)['"]/i);
      const after = html.slice(m.index + tag.length);
      const txt = (after.match(/^([\s\S]*?)<\/a>/i) || [])[1] || '';
      if (idm) atts.push({ id: idm[1], name: txt.replace(/<[^>]+>/g, '').trim() || '附件' });
    }
    if (!atts.length) { continue; }
    pagesWithAtt++;
    console.log(`[附件 ${atts.length}]`, r[iTitle].slice(0, 26), '|', atts.map(a => a.name).join(' / '));

    for (const a of atts) {
      if (downloaded >= LIMIT || totalBytes >= limitBytes) break;
      const docId = 'ccgp:' + a.id;
      if (seen.has(docId)) { skippedKnown++; continue; }
      const url = 'http://download.ccgp.gov.cn/oss/download?uuid=' + encodeURIComponent(a.id);
      const fileName = a.id.slice(0, 8) + '__' + safeName(a.name);
      const dest = path.join(OUT, fileName);
      try {
        const buf = await get(url, { binary: true });
        if (buf.length < 200) throw new Error('文件过小(' + buf.length + 'B)');
        fs.writeFileSync(dest, buf);
        const sha = crypto.createHash('sha256').update(buf).digest('hex');
        manifest.push({
          doc_id: docId, source_platform: '中国政府采购网', source_kind: 'official',
          notice_title: r[iTitle] || '', notice_url: noticeUrl, notice_date: iPub >= 0 ? r[iPub] : '',
          project_code: iCode >= 0 ? r[iCode] : '', buyer: iBuyer >= 0 ? r[iBuyer] : '',
          attachment_id: a.id, file_name: a.name, saved_as: fileName, download_url: url,
          bytes: buf.length, sha256: sha, collected_at: new Date().toISOString(), status: 'ok'
        });
        seen.add(docId); downloaded++; totalBytes += buf.length;
        console.log('   ↓ ' + fileName + ' (' + (buf.length / 1024).toFixed(0) + ' KB)');
        await sleep(DELAY);
      } catch (e) {
        failed++;
        manifest.push({ doc_id: docId, notice_title: r[iTitle] || '', notice_url: noticeUrl, attachment_id: a.id, file_name: a.name, download_url: url, status: 'failed', error: e.message, collected_at: new Date().toISOString() });
        console.log('   ✗ 下载失败', a.name, e.message.slice(0, 80));
      }
    }
  }

  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n==== 汇总 ====');
  console.log('检查详情页', pagesChecked, '| 含附件页', pagesWithAtt, '| 已下载附件', downloaded, '| 失败', failed, '| 跳过已存在', skippedKnown);
  console.log('累计下载', (totalBytes / 1024 / 1024).toFixed(1), 'MB →', OUT);
  console.log('清单 →', MANIFEST);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
