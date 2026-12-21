const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/linked/ggzy_bidders_llm_v1.json'), 'utf8'));
const results = (d.results || []).map(r => ({ title: r.title, publishTime: r.publishTime, provinceText: r.provinceText, industryTypeText: r.industryTypeText, bidder_count: r.bidder_count, winner: r.winner, bidders: r.bidders }));
const allNames = new Set(); results.forEach(r => (r.bidders || []).forEach(b => b.name && allNames.add(b.name)));
const out = { meta: { ...d.meta, unique_names: allNames.size }, results };
fs.writeFileSync(path.join(ROOT, 'assets/award-data.js'), 'window.AWARD_DATA = ' + JSON.stringify(out) + ';\n', 'utf8');
console.log('award-data.js', results.length, 'records', allNames.size, 'unique names');
