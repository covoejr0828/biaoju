#!/usr/bin/env node
/**
 * 用 qwen-plus 从已保存的 ggzy 中标候选人公示快照正文里抽取「中标候选人/投标人名单」。
 * 输入：data/raw/ggzy/snapshots/manifest.json（b_file）
 * 输出：data/linked/ggzy_bidders_llm_v1.json
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'data/raw/ggzy/snapshots');
const MAN = JSON.parse(fs.readFileSync(path.join(SNAP, 'manifest.json'), 'utf8'));
const OUT = path.join(ROOT, 'data/linked/ggzy_bidders_llm_v1.json');
const KEY = fs.readFileSync(path.join(process.env.USERPROFILE || 'C:/Users/ASUS', '.biaoju', 'dashscope_api_key.txt'), 'utf8').trim();
const URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
const MODEL = 'qwen-plus';
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SYS = '你是招投标数据抽取助手。从“中标候选人公示”正文中抽取全部候选人/投标人及其报价、得分、排名。只输出JSON：{"bidders":[{"name":"公司名","price":"报价原文","score":"得分或空","rank":1或null}],"winner":"第一中标候选人公司名或空"}。没有名单就输出空数组。只依据原文，不要编造。';

async function call(text) {
  const body = { model: MODEL, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS }, { role: 'user', content: text.slice(0, 12000) }] };
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(URL, { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      const c = j.choices && j.choices[0].message.content;
      if (!c) throw new Error(JSON.stringify(j).slice(0, 200));
      return JSON.parse(c.replace(/^```json/, '').replace(/```$/, '').trim());
    } catch (e) { await sleep(1200 * (k + 1)); }
  }
  return null;
}

(async () => {
  const out = []; let withB = 0, total = 0;
  const recs = MAN.records.filter(r => r.b_file);
  const todo = recs.filter(r => !fs.existsSync(OUT) ? true : true);
  for (let start = 0; start < recs.length; start += 6) {
    const batch = recs.slice(start, start + 6);
    const res = await Promise.all(batch.map(async rec => {
      try {
        const html = fs.readFileSync(path.join(SNAP, rec.b_file), 'utf8');
        const text = unesc(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const ans = await call(text);
        return { rec, ans };
      } catch (e) { return { rec, ans: null }; }
    }));
    for (const { rec, ans } of res) {
      const bidders = (ans && Array.isArray(ans.bidders)) ? ans.bidders.filter(b => b && b.name) : [];
      out.push({ title: rec.title, publishTime: rec.publishTime, provinceText: rec.provinceText, industryTypeText: rec.industryTypeText, url: rec.url, bidder_count: bidders.length, bidders, winner: (ans && ans.winner) || '' });
      if (bidders.length) { withB++; total += bidders.length; }
    }
    console.log('progress', Math.min(start + 6, recs.length), '/', recs.length);
  }
  fs.writeFileSync(OUT, JSON.stringify({ meta: { source: 'ggzy snapshots → qwen-plus extraction', date: new Date().toISOString().slice(0, 10), records: out.length, with_bidders: withB, total_bidders: total }, results: out }, null, 1), 'utf8');
  console.log('saved', OUT, '| records', out.length, '| with bidders', withB, '| total bidders', total);
})();
