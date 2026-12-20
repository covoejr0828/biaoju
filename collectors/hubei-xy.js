#!/usr/bin/env node
/**
 * 湖北省公共资源交易平台：按地市拉取「今日」工程建设项目招标公告（含公告全文）。
 *
 *   node collectors/hubei-xy.js --area 007 --out collectors/xiangyang.csv
 *
 * currentArea 编码：001 武汉 002 黄石 003 十堰 004 宜昌? … 007 襄阳（以站点右上角地市菜单为准）
 * 该接口只返回当日新发布的公告；要积累历史需每天跑一次（追加写 CSV）。
 */

const https = require('https');
const qs = require('querystring');
const fs = require('fs');
const { parseDetail, guessIndustry } = require('./ccgp.js');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}
const AREA = args.area || '007';
const CITY = args.city || '襄阳市';
const OUT = args.out || 'collectors/xiangyang.csv';

// 湖北行政区划代码 → 区县
const REGION = {
  '420600': '',
  '420602': '襄城区',
  '420606': '樊城区',
  '420607': '襄州区',
  '420624': '南漳县',
  '420625': '谷城县',
  '420626': '保康县',
  '420682': '老河口市',
  '420683': '枣阳市',
  '420684': '宜城市'
};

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
        'Referer': 'https://www.hbggzyfwpt.cn/jyxx/jsgcXmxx?currentArea=' + AREA,
        'Origin': 'https://www.hbggzyfwpt.cn'
      }, timeout: 25000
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

function fmtDate(s) {
  if (!s || s.length < 8) return '';
  return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// 从湖北招标公告全文里抽关键字段
function parseBulletin(html) {
  const text = stripTags(html);
  let buyer = '';
  let m = text.match(/招标人为([^\s，。；、]{3,40})/) || text.match(/项目业主为([^\s，。；、]{3,40})/) ||
    text.match(/招标人[：:]\s*([^\s，。；]{3,40})/);
  if (m) buyer = m[1];

  let budget = 0;
  m = text.match(/合同估算价[：:]\s*([\d,.]+)\s*万元/) || text.match(/招标控制价[：:]\s*([\d,.]+)\s*万元/);
  if (m) budget = Math.round(parseFloat(m[1].replace(/,/g, '')));
  if (!budget) {
    m = text.match(/合同估算价[：:]\s*([\d,.]+)\s*元/) || text.match(/项目总投资[：:]?\s*([\d,.]+)\s*万元/);
    if (m) budget = m[0].includes('元') && !m[0].includes('万元')
      ? Math.round(parseFloat(m[1].replace(/,/g, '')) / 10000)
      : Math.round(parseFloat(m[1].replace(/,/g, '')));
  }

  let deadline = '';
  m = text.match(/(?:投标文件递交截止时间|投标截止时间|递交投标文件截止时间)[^0-9]{0,12}(\d{4}年\d{1,2}月\d{1,2}日)/) ||
    text.match(/(\d{4}年\d{1,2}月\d{1,2}日)\s*\d{1,2}[时:：]\d{0,2}[分]?\s*开标/);
  if (m) deadline = m[1].replace(/[年月]/g, '-').replace('日', '');

  let place = '';
  m = text.match(/建设地点[：:]\s*([^\s，。；]{2,40})/);
  if (m) place = m[1];

  return { buyer, budget, deadline, place };
}

(async () => {
  const text = await post('/jyxxAjax/jsgcZbggNew', { currentPage: 1, pageSize: 100, currentArea: AREA });
  let json;
  try { json = JSON.parse(text); } catch (e) { console.error('返回不是 JSON，长度', text.length); process.exit(1); }

  const items = (json.data || []).filter(x => !x.regionCode || String(x.regionCode).startsWith('4206'));
  console.error(`接口返回 ${json.data ? json.data.length : 0} 条，其中襄阳辖区 ${items.length} 条`);

  const rows = [];
  for (const it of items) {
    const detail = parseBulletin(it.bulletinContent || '');
    const county = REGION[String(it.regionCode)] || '';
    rows.push({
      项目名称: it.bulletinName || it.tenderProjectName || '',
      项目编号: it.tenderProjectCode || '',
      采购人: detail.buyer || '',
      预算: detail.budget || '',
      开标时间: detail.deadline || '',
      省: '湖北省',
      市: CITY,
      区县: county,
      乡镇: detail.place || '',
      行业: guessIndustry(it.bulletinName || ''),
      来源: '湖北省公共资源交易平台',
      公告类型: '招标公告',
      发布日期: fmtDate(it.bulletinIssueTime),
      原文链接: 'https://www.hbggzyfwpt.cn/jyxx/jsgcZbggDetail?guid=' + it.tenderBulletinGuid
    });
    console.error('  +', (it.bulletinName || '').slice(0, 30), '|', county || '-', '|', detail.budget || '-', '万 |', detail.buyer || '-');
  }

  const headers = ['项目名称', '项目编号', '采购人', '预算', '开标时间', '省', '市', '区县', '乡镇', '行业', '来源', '公告类型', '发布日期', '原文链接'];
  const cell = v => {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  fs.writeFileSync(OUT, '\uFEFF' + headers.join(',') + '\n' + rows.map(r => headers.map(h => cell(r[h])).join(',')).join('\n') + '\n', 'utf8');
  console.error(`完成：${rows.length} 条 → ${OUT}`);
})();
