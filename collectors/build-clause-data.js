#!/usr/bin/env node
/** 把阶段 2 的条款审查结果汇总成前端数据 assets/clause-data.js（window.CLAUSE_DATA） */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const split = read('data/clauses/split/clauses_v1.json');
const rules = read('data/clauses/rules_v1.json');
const gold = read('data/gold/clauses_v1.json');
const evalx = read('experiments/clause/gold_eval.json');
const scen = read('experiments/clause/scenario_metrics.json');
const stats = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/clauses/parse_stats.json'), 'utf8'));

const byType = {};
split.clauses.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
const goldByType = {};
gold.clauses.forEach(c => { goldByType[c.gold_type] = (goldByType[c.gold_type] || 0) + 1; });

const samples = rules.rules.slice(0, 14).map(r => ({
  clause_id: r.clause_id, type: r.type, page: r.page, quote: r.quote,
  rule: r.logic, doc: r.notice_title || r.source_file, confidence: r.extract_confidence
}));

const out = {
  meta: {
    date: '2026-12-21',
    files: stats.files, parsed: stats.parsed, pages: stats.pages, chars: stats.chars,
    clauses: split.clauses.length, rules: rules.rules.length,
    gold: gold.clauses.length, goldWithRule: gold.clauses.filter(g => g.gold_rule).length,
    unsupported: stats.unsupported
  },
  byType, goldByType,
  eval: evalx.rows,
  scenario: scen,
  samples
};
fs.writeFileSync(path.join(ROOT, 'assets/clause-data.js'), 'window.CLAUSE_DATA = ' + JSON.stringify(out) + ';\n', 'utf8');
console.log('clause-data.js written', JSON.stringify(out.meta), JSON.stringify(byType));
