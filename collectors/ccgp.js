#!/usr/bin/env node
/**
 * 中国政府采购网 标讯采集器（无第三方依赖，Node 16+）
 *
 * 用法：
 *   node collectors/ccgp.js --pages 5 --detail true --out ccgp.csv
 *
 * 参数：
 *   --pages   抓取列表页数（每页约 20 条），默认 3
 *   --detail  是否进入详情页补全「采购人 / 预算 / 项目编号 / 地区」，默认 true（更慢但更精确）
 *   --out     输出 CSV 路径，默认 ccgp.csv
 *   --delay   每次请求间隔毫秒，默认 800（请勿调得太小）
 *   --limit   最多输出多少条，默认不限制
 *
 * 输出的 CSV 可直接拖进标局原型的「＋ 导入标讯」。
 *
 * 注意：请遵守目标网站的 robots.txt 与服务条款，控制频率，仅作个人研究/内部演示用途。
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const { URL } = require('url');

/* ------------------------------------------------ 参数 */
const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}
const PAGES = Math.max(1, parseInt(args.pages || '3', 10));
const DETAIL = String(args.detail || 'true') !== 'false';
const OUT = args.out || 'ccgp.csv';
const DELAY = Math.max(300, parseInt(args.delay || '800', 10));
const LIMIT = args.limit ? parseInt(args.limit, 10) : Infinity;

const BASE = 'https://www.ccgp.gov.cn';
const CHANNEL = args.channel || 'gkzb';   // gkzb=公开招标公告, zbgg=中标公告, gzgg=更正公告
const LIST_URL = p => (p === 1 ? `${BASE}/cggg/dfgg/${CHANNEL}/index.htm` : `${BASE}/cggg/dfgg/${CHANNEL}/index_${p - 1}.htm`);

/* ------------------------------------------------ HTTP */
function request(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(e); }
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get({
      hostname: u.hostname,
      path: u.pathname + u.search,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Encoding': 'identity',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      },
      timeout: 20000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 3) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode + ' ' + url)); }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        let buf = Buffer.concat(chunks);
        let text = buf.toString('utf8');
        // 简单判定编码：出现大量替换字符则按 gb18030 重解码
        if ((text.match(/\uFFFD/g) || []).length > 5) {
          try { text = new TextDecoder('gb18030').decode(buf); } catch (e) { /* 忽略 */ }
        }
        resolve(text);
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout ' + url)));
    req.on('error', reject);
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ------------------------------------------------ 解析 */
function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function parseList(html) {
  const items = [];
  const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = liRe.exec(html))) {
    const block = m[1];
    const a = block.match(/<a[^>]*href="([^"]+\.htm)"[^>]*?(?:title="([^"]*)")?[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    let href;
    try { href = new URL(a[1], BASE + '/cggg/dfgg/' + CHANNEL + '/').href; } catch (e) { continue; }
    if (href.indexOf('/cggg/') < 0) continue;
    let title = (a[2] || stripTags(a[3]) || '').trim();
    if (!title) continue;
    // 仅招标频道过滤"招标类"；中标/更正频道保留对应类型公告
    if (CHANNEL === 'gkzb') {
      if (!/(招标|磋商|谈判|询价|比选|竞价|单一来源|采购)/.test(title)) continue;
      if (/(中标|成交|结果|更正|终止|废标|合同|验收)/.test(title)) continue;
    }
    const d = block.match(/(\d{4}-\d{2}-\d{2})/) || href.match(/t(\d{4})(\d{2})(\d{2})_/);
    let date = '';
    if (d) date = d[0] && d[0].includes('-') ? d[0] : `${d[1]}-${d[2]}-${d[3]}`;
    items.push({ title, url: href, date });
  }
  const seen = new Set();
  return items.filter(it => (seen.has(it.url) ? false : (seen.add(it.url), true)));
}

function pick(text, patterns) {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return '';
}

function parseDetail(html) {
  const text = stripTags(html).replace(/\s+/g, ' ');

  const buyer = pick(text, [
    /采购单位\s+([^\s，。；]{2,30})/,
    /采购人信息\s*名\s*称[：:]\s*([^\s，。；]{2,30})/,
    /采购人(?:名称)?[：:]\s*([^\s，。；]{2,30})/,
    /招标人(?:名称)?[：:]\s*([^\s，。；]{2,30})/
  ]);

  let budget = 0;
  const bm = text.match(/(预算金额|采购预算)[^0-9]{0,10}([\d,，.]+)\s*(万元|元)?/);
  if (bm) {
    budget = parseFloat(bm[2].replace(/[,，]/g, ''));
    if (bm[3] === '元') budget = Math.round(budget / 10000);
  }
  if (!budget) {
    const bm2 = text.match(/￥\s*([\d.,]+)\s*万元/);
    if (bm2) budget = Math.round(parseFloat(bm2[1].replace(/,/g, '')));
  }

  const code = pick(text, [
    /项目编号[：:]\s*([A-Za-z0-9\-_（）()]{3,40})/,
    /招标编号[：:]\s*([A-Za-z0-9\-_（）()]{3,40})/
  ]);

  const deadline = pick(text, [
    /(?:开标时间|投标截止时间|响应文件提交截止时间)[^0-9]{0,12}(\d{4}[-年]\d{1,2}[-月]\d{1,2})/,
    /(\d{4}[-年]\d{1,2}[-月]\d{1,2}日?)\s*[0-9]{0,2}[:：]?[0-9]{0,2}\s*开标/
  ]).replace(/[年月]/g, '-').replace(/日/g, '');

  const addr = pick(text, [
    /采购单位地址\s+([^\s，。；]{4,60})/,
    /采购人地址[：:]\s*([^\s，。；]{4,60})/,
    /代理机构地址\s+([^\s，。；]{4,60})/,
    /地\s*址[：:]\s*([^\s，。；]{4,60})/
  ]);

  // 省份：取正文中最早出现的省级名称
  let province = '';
  let best = Infinity;
  PROVINCES.forEach(p => {
    const i = text.indexOf(p);
    if (i >= 0 && i < best) { best = i; province = p; }
  });

  const loc = splitRegion((province ? province : '') + ' ' + addr);
  return {
    buyer, budget, code, deadline,
    province: loc.province || province,
    city: loc.city,
    county: loc.county
  };
}

/* ------------------------------------------------ 地区拆分 */
const PROVINCES = ['北京市', '天津市', '河北省', '山西省', '内蒙古自治区', '辽宁省', '吉林省', '黑龙江省', '上海市', '江苏省', '浙江省', '安徽省', '福建省', '江西省', '山东省', '河南省', '湖北省', '湖南省', '广东省', '广西壮族自治区', '海南省', '重庆市', '四川省', '贵州省', '云南省', '西藏自治区', '陕西省', '甘肃省', '青海省', '宁夏回族自治区', '新疆维吾尔自治区'];

function splitRegion(region) {
  if (!region) return { province: '', city: '', county: '' };
  let rest = String(region).trim();
  let province = PROVINCES.find(p => rest.includes(p)) || '';
  if (!province) {
    const alias = [['新疆', '新疆维吾尔自治区'], ['内蒙古', '内蒙古自治区'], ['广西', '广西壮族自治区'], ['宁夏', '宁夏回族自治区'], ['西藏', '西藏自治区'], ['黑龙江', '黑龙江省']]
      .find(([a]) => rest.includes(a));
    if (alias) province = alias[1];
  }
  if (province) rest = rest.split(province).join(' ').trim();
  const alias2 = { '新疆维吾尔自治区': '新疆', '内蒙古自治区': '内蒙古', '广西壮族自治区': '广西', '宁夏回族自治区': '宁夏', '西藏自治区': '西藏', '黑龙江省': '黑龙江' }[province];
  if (alias2) rest = rest.split(alias2).join(' ').trim();
  rest = rest.replace(/^[省市区\s]+/, '');
  const cityM = rest.match(/^(.{2,9}?(?:市|自治州|地区|盟))/);
  const city = cityM ? cityM[1].trim() : '';
  let rest2 = city ? rest.slice(city.length).trim() : rest;
  const countyM = rest2.match(/^(.{2,8}?(?:区|县|市|旗))/);
  return { province, city, county: countyM ? countyM[1].trim() : '' };
}

const IND_RULES = [
  ['交通市政', /道路|市政|公路|桥梁|管网|交通|停车|轨道/],
  ['乡村振兴', /农田|乡村|农村|饮水|水利|农业|示范带|脱贫/],
  ['环保水务', /污水|环保|河道|水环境|供水|垃圾|黑臭|生态/],
  ['医疗器械', /医疗|医院|卫生|彩超|检验|体检|器械|药品/],
  ['信息化软件', /平台|系统|信息化|数据|智慧|软件|网络|云/],
  ['教育装备', /教学|教室|课桌|实训|校园|黑板|实验室/],
  ['工程建设', /工程|施工|建设|改造|装修|安装|厂房|维修/]
];
function guessIndustry(title) {
  for (const [name, re] of IND_RULES) if (re.test(title)) return name;
  return '政府采购';
}

/* ------------------------------------------------ CSV */
function csvCell(v) {
  const s = String(v == null ? '' : v).replace(/"/g, '""');
  return /[",\n]/.test(s) ? `"${s}"` : s;
}

/* ------------------------------------------------ 主流程 */
async function main() {
  const rows = [];
  const seenTitle = new Set();

  for (let page = 1; page <= PAGES; page++) {
    const url = LIST_URL(page);
    process.stderr.write(`[list] page ${page} → ${url}\n`);
    let html;
    try {
      html = await request(url);
    } catch (e) {
      process.stderr.write(`[list] 失败：${e.message}\n`);
      break;
    }
    const items = parseList(html);
    process.stderr.write(`[list] page ${page} 解析到 ${items.length} 条\n`);
    if (!items.length) break;

    for (const it of items) {
      if (rows.length >= LIMIT) break;
      if (seenTitle.has(it.title)) continue;
      seenTitle.add(it.title);

      let extra = { buyer: '', budget: 0, code: '', deadline: '', province: '', city: '', county: '' };
      if (DETAIL) {
        try {
          await sleep(DELAY);
          const detailHtml = await request(it.url);
          extra = parseDetail(detailHtml);
        } catch (e) {
          process.stderr.write(`[detail] 失败 ${it.url}：${e.message}\n`);
        }
      }
      rows.push({
        项目名称: it.title,
        项目编号: extra.code || '',
        采购人: extra.buyer || '',
        预算: extra.budget || '',
        开标时间: extra.deadline || '',
        省: extra.province || '',
        市: extra.city || '',
        区县: extra.county || '',
        乡镇: '',
        行业: guessIndustry(it.title),
        来源: '中国政府采购网',
        发布日期: it.date,
        原文链接: it.url
      });
      process.stderr.write(`  + ${it.title.slice(0, 30)}\n`);
    }
    await sleep(DELAY);
  }

  const headers = ['项目名称', '项目编号', '采购人', '预算', '开标时间', '省', '市', '区县', '乡镇', '行业', '来源', '发布日期', '原文链接'];
  const csv = '\uFEFF' + headers.join(',') + '\n' +
    rows.map(r => headers.map(h => csvCell(r[h])).join(',')).join('\n') + '\n';
  fs.writeFileSync(OUT, csv, 'utf8');
  process.stderr.write(`\n完成：${rows.length} 条 → ${OUT}\n`);
}

if (require.main === module) {
  main().catch(e => {
    console.error('失败：', e);
    process.exit(1);
  });
}

module.exports = { parseList, parseDetail, splitRegion, guessIndustry, stripTags };
