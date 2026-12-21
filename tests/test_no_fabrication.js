/**
 * 阶段 0 · 数据可信度止血 单测（不依赖第三方库）
 * 运行：node tests/test_no_fabrication.js
 *
 * 断言：缺失字段不补值、真实/导入标讯不输出推演结论、合成基线评分仍可对账。
 */
const path = require('path');
global.window = global;
require('../assets/regions-full.js');
require('../assets/sources.js');
require('../assets/data.js');
require('../assets/real-data.js');

const DB = window.DB;
const A = DB.api;
const results = [];
function check(name, cond) { results.push({ name, ok: !!cond }); }

/* ---------- 1. 缺失字段：不补值 ---------- */
const res = A.importProjects([{
  title: '【单测】缺失字段样例标讯', source: '单测来源', industry: '工程建设'
}]);
check('导入成功', res.added === 1);

// 找到刚导入的那条
const sample = DB.projects.slice().reverse().find(p => p.title === '【单测】缺失字段样例标讯');
check('缺预算不随机补值（为 0）', sample.budget === 0);
check('缺发布日期不随机生成（为空）', sample.publishDate === '');
check('缺开标时间不推算（为空）', sample.deadline === '');
check('缺开标时间 daysLeft 为 null', sample.daysLeft === null);
check('缺编号不编造编号（code 为空）', sample.code === '');
check('缺采购人不编造采购人（buyerName 为空、buyer 为空）', sample.buyerName === '' && !sample.buyer);
check('缺失标记齐全', sample.budget_missing && sample.deadline_missing && sample.code_missing && sample.buyer_missing);
check('导入记录带来源/采集时间字段', typeof sample.collected_at === 'string' && sample.collected_at.length > 0);
check('导入记录 is_synthetic=false', sample.is_synthetic === false);
check('低置信度标记（缺编号）', sample.confidence === 'low');

/* ---------- 2. 导入/真实标讯：拒判、不输出虚构推演 ---------- */
const g = A.goNoGo(sample, 'C05');
check('导入标讯 goNoGo 拒判（score 为 null）', g.score === null && g.abstain === true && g.light === 'unknown');
check('拒判时无因子、无对手', g.factors.length === 0 && g.comps.length === 0);
check('拒判时给出原因', typeof g.abstainReason === 'string' && g.abstainReason.length > 0);
check('装不下虚构对手：predictBidders 为空数组', Array.isArray(A.predictBidders(sample, 'C05')) && A.predictBidders(sample, 'C05').length === 0);
check('装不下虚构对手：competitorsOf 为空数组', A.competitorsOf(sample, 'C05').length === 0);
check('装不下报价：quoteTiers 为 null', A.quoteTiers(sample) === null);
check('未知采购方付款评分标记 unknown', (A.payOf(sample.buyerName || '不存在的采购人') || {}).unknown !== false);

/* ---------- 3. 真实采集数据全部不输出评分 ---------- */
let realAbstain = true, realWithScore = 0;
window.REAL_TENDERS.forEach(row => {
  const p = DB.projects.find(x => x.source_url === row.url && x.title === row.title);
  if (!p) return;
  const r = A.goNoGo(p, 'C05');
  if (r.score != null || !r.abstain) { realWithScore++; realAbstain = false; }
});
check('真实采集公告全部拒判（无一条带分数）', realAbstain && realWithScore === 0);

/* ---------- 4. 合成基线仍可用，评分对账零误差 ---------- */
let synthetics = 0, mism = 0;
DB.projects.filter(p => p.is_synthetic === true).slice(0, 300).forEach(p => {
  const r = A.goNoGo(p, 'C05');
  synthetics++;
  const sum = r.factors.reduce((s, f) => s + (f.d || 0), 0);
  if (100 + sum !== r.score) mism++;
});
check('合成样例仍可评分且因子对账（抽样 300 条）', synthetics === 300 && mism === 0);
const anySyn = DB.projects.find(p => p.is_synthetic === true);
check('合成数据带 is_synthetic=true 标记', !!anySyn && anySyn.is_synthetic === true);
check('合成样例仍可给出报价与对手（不受拒判影响）', A.quoteTiers(anySyn) !== null && A.predictBidders(anySyn, 'C05').length > 0);

/* ---------- 5. 去重：缺编号记录按 标题+来源+日期 去重 ---------- */
const res2 = A.importProjects([{ title: '【单测】缺失字段样例标讯', source: '单测来源', industry: '工程建设' }]);
check('重复导入不新增（缺编号走标题键）', res2.added === 0 && res2.dup >= 1);

/* ---------- 输出 ---------- */
let pass = 0;
for (const r of results) { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name); if (r.ok) pass++; }
console.log(`\n${pass}/${results.length} 通过`);
process.exit(pass === results.length ? 0 : 1);
