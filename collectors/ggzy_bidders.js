#!/usr/bin/env node
/**
 * 全国公共资源交易平台「中标候选人公示」→ 投标人名单 + 评标得分/排名（中标结果）
 *
 * 新增（本轮）：
 *   - 快照：列表 JSON、a 页 html、b 页 html 全部落盘 data/raw/ggzy/snapshots/
 *   - --offline：不发任何网络请求，只读快照并重放解析 → data/linked/ggzy_bidders_v1.json
 *
 * 用法：
 *   node collectors/ggzy_bidders.js --pages 3            # 在线抓取并保存快照
 *   node collectors/ggzy_bidders.js --offline             # 离线回放解析
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'data', 'raw', 'ggzy', 'snapshots');
const MANIFEST = path.join(SNAP, 'manifest.json');
const OUT = path.join(ROOT, 'data', 'linked', 'ggzy_bidders_v1.json');
const API = 'https://www.ggzy.gov.cn/information/pubTradingInfo/getTradList';
const BASE = 'https://www.ggzy.gov.cn';
const UA = 'Mozilla/5.0 Chrome/120';
const OFFLINE = process.argv.includes('--offline');
const PAGES = parseInt(process.argv.includes('--pages') ? process.argv[process.argv.indexOf('--pages') + 1] : '3', 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function unescapeHtml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
}
const sha1 = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

async function fetchWithRetry(url, opts = {}, tries = 4) {
  let last;
  for (let k = 0; k < tries; k++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, ...(opts.headers || {}) }, method: opts.method, body: opts.body });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) { last = e; await sleep(1500 * (k + 1)); }
  }
  throw last;
}

function readManifest() { try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch (e) { return { records: [] }; } }
function saveManifest(m) { fs.mkdirSync(SNAP, { recursive: true }); fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 1), 'utf8'); }

/* ---------------- 解析 ---------------- */
function parseBidders(text) {
  const i = text.indexOf('评标情况');
  if (i < 0) return [];
  let seg = text.slice(i, i + 6000);
  const j = seg.indexOf('第一中标候选人');
  if (j > 0) seg = seg.slice(0, j);
  seg = seg.replace(/ \/ /g, ' 0 ').replace(/\u00a0/g, ' ');
  seg = seg.replace(/评标情况|单位名称|投标报价（元\/%）|报价得分|技术得分|商务得分|其他分|汇总分|排名|商务分|技术分|报价分/g, ' ');
  const re = /([\u4e00-\u9fa5A-Za-z0-9（）()·,;；、.&\-]{4,}?)\s+([\d,]+(?:\.\d+)?)\s*(元|%)\s+((?:[\d.]+\s+){2,6})(\d+)(?=\s|$)/g;
  const out = []; let m;
  while ((m = re.exec(seg))) {
    const nums = m[4].trim().split(/\s+/).map(Number);
    out.push({ name: m[1].trim(), price_text: m[2] + m[3], price: parseFloat(m[2].replace(/,/g, '')), scores: nums.slice(0, -1), total: nums[nums.length - 1], rank: parseInt(m[5], 10) });
  }
  return out;
}

function extractTitle(text) { const m = text.match(/<h4[^>]*>([\s\S]*?)<\/h4>/); return m ? m[1].replace(/<[^>]+>/g, '').trim() : ''; }

function buildResults(manifest) {
  const results = [];
  for (const rec of manifest.records) {
    if (!rec.b_file) continue;
    const bHtml = fs.readFileSync(path.join(SNAP, rec.b_file), 'utf8');
    const text = unescapeHtml(bHtml).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const bidders = parseBidders(text);
    const first = (text.match(/第一中标候选人[^。]{0,100}/) || [''])[0].slice(0, 160);
    results.push({ title: rec.title, publishTime: rec.publishTime, provinceText: rec.provinceText, industryTypeText: rec.industryTypeText,
      url: rec.url ? BASE + rec.url : '', b_url: rec.b_url || '',
      bidder_count: bidders.length, bidders, first_candidate_text: first });
  }
  return results;
}

function writeOutput(results, extra) {
  const withBidders = results.filter(r => r.bidders.length).length;
  const totalBidders = results.reduce((s, r) => s + r.bidders.length, 0);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ meta: { source: 'ggzy.gov.cn 中标候选人公示（快照回放）', date: new Date().toISOString().slice(0, 10), records: results.length, with_bidders: withBidders, total_bidders: totalBidders, ...extra }, results }, null, 1), 'utf8');
  console.log('saved', OUT, '| records', results.length, '| with bidders', withBidders, '| bidder rows', totalBidders);
}

/* ---------------- 主流程 ---------------- */
(async () => {
  fs.mkdirSync(SNAP, { recursive: true });
  const manifest = readManifest();

  if (!OFFLINE) {
    // 1) 列表页（每页都存快照）
    for (let p = 1; p <= PAGES; p++) {
      let j = null;
      try {
        const txt = await fetchWithRetry(API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: 'https://www.ggzy.gov.cn/deal/dealList.html' },
          body: new URLSearchParams({ PAGENUMBER: String(p), FINDTXT: '中标候选人公示' }) });
        j = JSON.parse(txt);
      } catch (e) { console.log('列表失败 page', p, e.message); break; }
      if (!j || !j.data || !j.data.records || !j.data.records.length) { console.log('列表 page', p, '无记录 / code', j && j.code); break; }
      fs.writeFileSync(path.join(SNAP, 'list_' + p + '.json'), JSON.stringify(j), 'utf8');
      for (const rec of j.data.records) {
        const isCandidate = rec.informationTypeText === '交易结果公示' && /中标候选人/.test(rec.title || '');
        if (!isCandidate) continue;
        if (manifest.records.find(x => x.id === rec.id)) continue;
        const item = { id: rec.id, title: rec.title, publishTime: rec.publishTime, informationType: rec.informationType,
          informationTypeText: rec.informationTypeText, provinceText: rec.provinceText, industryTypeText: rec.industryTypeText, url: rec.url };
        try {
          // a 页
          const aHtml = await fetchWithRetry(BASE + rec.url);
          const aFile = 'a_' + sha1(rec.url) + '.html';
          fs.writeFileSync(path.join(SNAP, aFile), aHtml, 'utf8');
          item.a_file = aFile;
          item.a_fetched_at = new Date().toISOString();
          const bUrls = [...new Set([...aHtml.matchAll(/['"]([^'"]*\/html\/b\/[^'"]*\.html)['"]/g)].map(m => m[1]))];
          let bUrl = bUrls.find(u => u.includes('/' + (rec.informationType || '0104') + '/')) || bUrls[bUrls.length - 1];
          if (bUrl) {
            const bHtml = await fetchWithRetry(BASE + bUrl);
            const bFile = 'b_' + sha1(bUrl) + '.html';
            fs.writeFileSync(path.join(SNAP, bFile), bHtml, 'utf8');
            item.b_url = BASE + bUrl; item.b_file = bFile;
          }
          manifest.records.push(item); saveManifest(manifest);
          console.log('snapshot', (rec.title || '').slice(0, 30), 'b?', !!item.b_file);
        } catch (e) { console.log('抓取失败(保留待续)', (rec.title || '').slice(0, 26), e.message.slice(0, 60)); }
        await sleep(600);
      }
      await sleep(800);
    }
  }

  const results = buildResults(manifest);
  writeOutput(results, { snapshot_dir: 'data/raw/ggzy/snapshots', offline: OFFLINE, manifest_records: manifest.records.length });
  console.log('manifest records', manifest.records.length);
})();
