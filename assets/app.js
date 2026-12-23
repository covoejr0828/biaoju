/* ============================================================================
   标局 · 应用层（视图渲染 / 路由 / 交互 / 图表）
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.DB;
  var A = DB.api;
  var AMT = window.AmountClass;

  /* ---------------------------------------------------------- 状态 */
  var S = {
    companyId: 'C05',
    tab: 'overview',
    q: '', excl: '',
    inds: [],
    sources: [],
    moreOpen: false,
    srcOpen: false,
    regionId: null,
    time: 'all',
    amt: 'all',
    status: 'all',
    sort: 'rec',
    limit: 60,
    openRegions: { R0: true },
    watched: {},
    coPick: null
  };

  /* ---------------------------------------------------------- 返回栈 */
  var BUILD = '2026-12-22j';
  var navStack = [];
  var pendingBack = false;
  var curHash = null;

  var LIGHT = {    green: { label: '高潜机会', short: '建议投标', color: 'var(--green)', cls: 'tag-green', varName: 'green' },
    amber: { label: '竞争激烈', short: '谨慎评估', color: '#A9761F', cls: 'tag-amber', varName: 'amber' },
    red: { label: '高危标段', short: '建议放弃', color: '#A83229', cls: 'tag-red', varName: 'red' },
    unknown: { label: '数据不足', short: '数据不足', color: '#6B7C8E', cls: 'tag-ink', varName: 'unknown' }
  };

  /* ---------------------------------------------------------- 缓存 */
  var fpCache = {}, rawFp = A.fingerprint;
  A.fingerprint = function (id) { return fpCache[id] || (fpCache[id] = rawFp(id)); };

  var gngCache = {}, qualCache = {}, compCache = {};
  function risk(p) {
    var k = p.id + '|' + S.companyId;
    if (!gngCache[k]) gngCache[k] = A.goNoGo(p, S.companyId);
    return gngCache[k];
  }
  function qual(p) {
    var k = p.id + '|' + S.companyId;
    if (!qualCache[k]) qualCache[k] = A.checkQualification(p, S.companyId);
    return qualCache[k];
  }
  function comps(p) {
    var k = p.id + '|' + S.companyId;
    if (!compCache[k]) compCache[k] = A.competitorsOf(p, S.companyId);
    return compCache[k];
  }

  /* ---------------------------------------------------------- 工具 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { return Number(v).toLocaleString('zh-CN'); }
  function wan(v) { return n(Math.round(v)) + ' 万元'; }
  function money(v) {
    if (v >= 10000) return (v / 10000).toFixed(2).replace(/\.?0+$/, '') + ' 亿元';
    return n(Math.round(v)) + ' 万元';
  }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 0 : d) + '%'; }
  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
  function addDaysStr(d, k) { return new Date(Date.parse(d + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10); }
  function cd(p) {
    var d = p.daysLeft;
    if (d == null) return { t: '开标时间未载明', cls: 'cd-normal' };
    if (d < 0) return { t: '已开标 ' + (-d) + ' 天', cls: 'cd-normal' };
    if (d === 0) return { t: '今日开标', cls: 'cd-hot' };
    if (d <= 3) return { t: '仅剩 ' + d + ' 天', cls: 'cd-hot' };
    if (d <= 7) return { t: '还剩 ' + d + ' 天', cls: 'cd-soon' };
    return { t: '还剩 ' + d + ' 天', cls: 'cd-normal' };
  }
  function coLink(id, text) {
    return '<a class="co" href="#/company/' + id + '" data-act="noop">' + esc(text) + '</a>';
  }
  function coName(id) { return (DB.companyById[id] || { short: id }).short; }

  var SRC_SHORT = {};
  DB.sources.forEach(function (s) { SRC_SHORT[s.name] = s.short; });
  function srcShort(name) { return SRC_SHORT[name] || name; }

  function toast(msg, kind) {
    var root = $('#toastRoot');
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 2200);
  }

  /* ---------------------------------------------------------- 图表 */
  function trendSVG(points, color) {
    color = color || 'var(--green)';
    var W = 640, H = 208, pl = 46, pr = 16, pt = 16, pb = 28;
    var vals = points.map(function (p) { return p.value; });
    var max = Math.max.apply(null, vals.concat([1])) * 1.15;
    var step = (W - pl - pr) / Math.max(1, points.length - 1);
    function x(i) { return pl + i * step; }
    function y(v) { return pt + (H - pt - pb) * (1 - v / max); }
    var line = points.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.value).toFixed(1); }).join(' ');
    var area = line + ' L' + x(points.length - 1).toFixed(1) + ' ' + (H - pb) + ' L' + pl + ' ' + (H - pb) + ' Z';
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = pt + (H - pt - pb) * g / 3;
      var gv = max - max * g / 3;
      grid += '<line class="grid-line" x1="' + pl + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pr) + '" y2="' + gy.toFixed(1) + '"/>';
      grid += '<text class="axis-text" x="' + (pl - 8) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end">' + Math.round(gv) + '</text>';
    }
    var labels = points.map(function (p, i) {
      return '<text class="axis-text" x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(p.label) + '</text>';
    }).join('');
    var dots = points.map(function (p, i) {
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="3" fill="#fff" stroke="' + color + '" stroke-width="2"/>';
    }).join('');
    var last = points.length - 1;
    var lastLabel = '<text class="axis-text" x="' + (x(last) - 4).toFixed(1) + '" y="' + (y(points[last].value) - 10).toFixed(1) + '" text-anchor="end" fill="' + color + '" font-size="11" font-weight="600">' + Math.round(points[last].value) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" preserveAspectRatio="xMidYMid meet">' +
      '<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.18"/>' +
      '<stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path d="' + area + '" fill="url(#ga)"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots + labels + lastLabel + '</svg>';
  }

  function histogramSVG(values, opts) {
    opts = opts || {};
    if (!values.length) return '<div class="hint" style="padding:20px;color:#93A1AE">暂无报价样本</div>';
    var lo = Math.floor(Math.min.apply(null, values));
    var hi = Math.ceil(Math.max.apply(null, values));
    if (hi - lo < 3) hi = lo + 3;
    var bins = [];
    for (var v = lo; v < hi; v++) bins.push({ from: v, to: v + 1, count: 0 });
    values.forEach(function (x) {
      var i = Math.min(bins.length - 1, Math.max(0, Math.floor(x - lo)));
      bins[i].count++;
    });
    var maxC = Math.max.apply(null, bins.map(function (b) { return b.count; }).concat([1]));
    var W = 420, H = 132, pl = 10, pr = 10, pt = 10, pb = 22;
    var bw = (W - pl - pr) / bins.length;
    var bars = bins.map(function (b, i) {
      var h = (H - pt - pb) * (b.count / maxC);
      var x = pl + i * bw + 1.5, y = H - pb - h, w = Math.max(2, bw - 3);
      var isPeak = b.count === maxC;
      return '<rect class="hist-bar' + (isPeak ? '' : ' dim') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(1, h).toFixed(1) + '" rx="1.5"/>' +
        (i % 2 === 0 ? '<text class="axis-text" x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + b.from + '</text>' : '');
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg">' + bars + '</svg>' +
      '<div class="hint" style="font-size:11px;color:#93A1AE;margin-top:2px">横轴：下浮率区间（%）　纵轴：投标次数</div>';
  }

  function networkSVG(centerId, items) {
    var W = 430, H = 336, cx = 215, cy = 156, R = 112;
    var n = items.length || 1;
    var links = '', nodes = '';
    items.forEach(function (it, i) {
      var ang = -Math.PI / 2 + i * 2 * Math.PI / n;
      var x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang);
      var w = Math.min(6, 1 + it.overlap * 0.35);
      links += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) +
        '" stroke="var(--green)" stroke-width="' + w.toFixed(1) + '" stroke-opacity="' + (0.12 + Math.min(0.5, it.overlap * 0.03)).toFixed(2) + '"/>';
      var r = 9 + Math.min(9, (it.winRate || 0) * 18);
      var col = it.abnormal >= 55 ? '#A83229' : (it.abnormal >= 35 ? '#A9761F' : 'var(--ink-3)');
      nodes += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#fff" stroke="' + col + '" stroke-width="1.6"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y + r + 12).toFixed(1) + '" text-anchor="middle" font-size="10" fill="var(--ink-3)">' + esc(it.company.short) + '</text>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="middle" font-size="9" fill="' + col + '" font-family="monospace">' + it.overlap + '</text>';
    });
    var center = DB.companyById[centerId];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg net-svg">' + links +
      '<circle cx="' + cx + '" cy="' + cy + '" r="30" fill="#0E1822"/>' +
      '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="10" fill="#F2F5F7">' + esc(center.short.slice(0, 3)) + '</text>' +
      nodes + '</svg>';
  }

  function gaugeSVG(score, color) {
    var r = 45, c = 2 * Math.PI * r, off = c * (1 - score / 100);
    return '<svg viewBox="0 0 106 106" width="100%" height="100%" style="display:block">' +
      '<circle cx="53" cy="53" r="' + r + '" fill="none" stroke="#EDF0F2" stroke-width="8"/>' +
      '<circle cx="53" cy="53" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="8" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 53 53)"/></svg>';
  }

  function barRows(items, color, total) {
    var max = total || Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
    return items.map(function (it) {
      var w = Math.max(2, it.value / max * 100);
      return '<div class="bar-row"><span style="color:var(--ink-3)">' + esc(it.label) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + w.toFixed(1) + '%;background:' + (color || 'var(--green)') + '"></div></div>' +
        '<span class="bar-val">' + esc(it.text) + '</span></div>';
    }).join('');
  }

  /* ---------------------------------------------------------- 区域树 */
  var regionCount = {};
  function buildRegionCount() {
    regionCount = { R0: DB.projects.length };
    DB.projects.forEach(function (p) {
      var r = DB.regionById[p.regionId];
      while (r) {
        regionCount[r.id] = (regionCount[r.id] || 0) + 1;
        r = r.parentId && r.parentId !== 'R0' ? DB.regionById[r.parentId] : null;
      }
    });
  }
  buildRegionCount();

  function treeHTML(rid, depth) {
    var r = DB.regionById[rid];
    var kids = r.children || [];
    // 直辖市：省下只有一个同名「市」节点，直接展开成下辖区县，避免重复一层
    if (kids.length === 1) {
      var only = DB.regionById[kids[0]];
      if (only && only.name === r.name && only.children && only.children.length) kids = only.children;
    }
    var open = !!S.openRegions[rid];
    var hasKids = kids.length > 0;
    var isOn = (rid === 'R0' && !S.regionId) || S.regionId === rid;
    var isRoot = rid === 'R0';
    var searchBox = isRoot ? '<span class="tree-searchbox"><span class="tree-search-ico">⌕</span><input id="regionSearch" class="tree-search" type="text" data-act="noop" autocomplete="off" placeholder="搜索地区：如 杭州 / 西湖区" aria-label="按名称搜索地区" value="' + esc(regionQ) + '"><button type="button" class="tree-search-x" data-act="clearRegionQ" aria-label="清空地区搜索">✕</button></span>' : '';
    var html = '<div class="tree-node ' + (isOn ? 'on' : '') + ' lv-' + depth + (isRoot ? ' tree-root' : '') + '" data-act="region" data-rid="' + rid + '">' +
      '<span class="tree-caret ' + (open ? 'open' : '') + ' ' + (hasKids ? '' : 'leaf') + '" data-act="toggleRegion" data-rid="' + rid + '">▶</span>' +
      '<span class="tree-name">' + esc(r.name) + '</span>' +
      searchBox +
      '<span class="tree-count">' + (regionCount[rid] || 0) + '</span></div>';
    if (isRoot) html += '<div class="tree-matches" id="regionMatches">' + regionMatchesHTML(regionQ) + '</div>';
    if (hasKids) {
      if (!open) return html; // 懒渲染：折叠时不生成子节点，避免 3.8 万个节点一次性进 DOM
      html += '<div class="tree-children">';
      kids.forEach(function (kid) { html += treeHTML(kid, depth + 1); });
      html += '</div>';
    }
    return html;
  }

  var regionQ = '';
  function regionMatchesHTML(q) {
    q = String(q || '').trim();
    if (!q) return '';
    var needle = q.toLowerCase().replace(/\s+/g, '');
    var hits = [];
    DB.regions.forEach(function (r) {
      var nm = r.name.toLowerCase(), fn = r.fullName.toLowerCase();
      if (fn.indexOf(needle) < 0) return;
      var sc = nm === needle ? 0 : nm.indexOf(needle) === 0 ? 1 : (nm.indexOf(needle) >= 0 ? 2 : 3);
      hits.push({ r: r, sc: sc, n: regionCount[r.id] || 0 });
    });
    hits.sort(function (a, b) { return a.sc - b.sc || b.n - a.n || a.r.level - b.r.level; });
    if (!hits.length) return '<div class="tree-match-empty">未找到「' + esc(q) + '」相关的地区</div>';
    var shown = hits.slice(0, 50);
    return '<div class="tree-match-head">匹配到 ' + hits.length + ' 个地区' + (hits.length > 50 ? '（显示前 50 个）' : '') + '，点击直接定位</div>' +
      shown.map(function (h) {
        var par = h.r.path.slice(0, -1).join(' / ');
        return '<button type="button" class="tree-match" data-act="region" data-rid="' + h.r.id + '">' +
          '<span class="tree-match-nm">' + esc(h.r.name) + '</span>' +
          (par ? '<span class="tree-match-path">' + esc(par) + '</span>' : '') +
          '<span class="tree-match-count">' + h.n + ' 条</span></button>';
      }).join('');
  }
  function updateRegionMatches() {
    var box = document.getElementById('regionMatches'); if (box) box.innerHTML = regionMatchesHTML(regionQ);
    var tr = document.getElementById('tree'); if (tr) tr.classList.toggle('has-q', !!regionQ);
  }
  function rebuildRegionTree() {
    var tr = document.getElementById('tree'); if (!tr) return;
    tr.classList.toggle('has-q', !!regionQ);
    tr.innerHTML = treeHTML('R0', 0);
  }

  /* ---------------------------------------------------------- 金额分类 */
  function amtCell(c, count, total, activeKey) {
    var share = total ? count / total * 100 : 0;
    var missing = c.key === 'na';
    var tip = missing ? '预算未载明：不补值、不参与分档' :
      '金额分类 ' + c.code + ' 类 · ' + c.name + '：预算 ' + c.range + '（含下限、不含上限）';
    return '<button type="button" class="amt-cell' + (missing ? ' amt-na' : '') + (activeKey === c.key ? ' on' : '') +
      '" data-act="amt" data-v="' + c.key + '" title="' + esc(tip) + '">' +
      '<span class="amt-cell-top"><i class="amt-code">' + esc(c.code) + '</i><span class="amt-cell-name">' + esc(c.name) + '</span></span>' +
      '<span class="amt-cell-range">' + esc(c.range) + '</span>' +
      '<span class="amt-cell-count"><b class="num">' + n(count) + '</b> 条<em>' + share.toFixed(1) + '%</em></span>' +
      '<span class="amt-bar"><i style="width:' + share.toFixed(2) + '%"></i></span></button>';
  }

  function amountOverview(baseList, scopeLabel, activeKey) {
    if (activeKey == null) activeKey = S.amt;
    var c = AMT.counts(baseList);
    var total = c.total;
    var cells = AMT.classes.map(function (x) { return amtCell(x, c[x.key] || 0, total, activeKey); }).join('') +
      amtCell(AMT.missing, c[AMT.missing.key] || 0, total, activeKey);
    return '<div class="card amt-card">' +
      '<div class="amt-card-head"><div><b>金额分类</b><span>按采购预算（万元）分 7 档 · 含下限不含上限</span></div>' +
      '<button type="button" class="amt-reset" data-act="amt" data-v="all"' + (activeKey === 'all' ? ' disabled' : '') + '>查看全部金额</button></div>' +
      '<div class="amt-grid">' + cells + '</div>' +
      '<div class="amt-note">' + esc(scopeLabel || '按当前筛选范围（不含金额条件）') + ' · 共 ' + n(total) +
      ' 条，其中预算未载明 ' + n(c[AMT.missing.key] || 0) + ' 条。缺失不补值，单列「未载明」；点击任一档可按该金额分类筛选。金额分档仅用于检索分层，不构成法定必须招标认定。</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------- 筛选 */
  function filtered(skipAmt) {
    var list = DB.projects.filter(function (p) {
      if (S.regionId && S.regionId !== 'R0') {
        var r = DB.regionById[S.regionId];
        if (!r || p.regionPath.indexOf(r.fullName) !== 0) return false;
      }
      if (S.inds.length && S.inds.indexOf(p.industry) < 0) return false;
      if (S.q) {
        var q = S.q.trim();
        if (q && (p.title + p.buyerName + p.code).indexOf(q) < 0) return false;
      }
      if (S.excl) {
        var ex = S.excl.trim();
        if (ex && (p.title + p.buyerName).indexOf(ex) >= 0) return false;
      }
      if (S.time !== 'all') {
        var lim = Number(S.time);
        if (daysBetween(p.publishDate, DB.today) > lim) return false;
      }
      if (!skipAmt && S.amt !== 'all' && AMT.classify(p.budget).key !== S.amt) return false;
      if (S.status === 'open' && p.daysLeft < 0) return false;
      if (S.status === 'closed' && p.daysLeft >= 0) return false;
      return true;
    });
    if (S.sort === 'rec') {
      list.sort(function (a, b) {
        var ao = a.daysLeft > 0 ? 1 : 0, bo = b.daysLeft > 0 ? 1 : 0;
        if (ao !== bo) return bo - ao;            // 未开标优先，已截止的沉底
        var sa = risk(a).score, sb = risk(b).score;
        if (sa == null && sb != null) return 1;   // 拒判（无评分）项沉底
        if (sb == null && sa != null) return -1;
        var d = (sb == null ? 0 : sb) - (sa == null ? 0 : sa);   // 其内按推演评分
        if (d !== 0) return d;
        return tieKey(a) - tieKey(b);            // 同分随机轮换，每次打开看到的不完全一样
      });
    } else if (S.sort === 'new') list.sort(function (a, b) { return a.publishDate < b.publishDate ? 1 : -1; });
    else if (S.sort === 'deadline') list.sort(function (a, b) {
      var ao = a.daysLeft >= 0, bo = b.daysLeft >= 0;
      if (ao !== bo) return ao ? -1 : 1;
      return ao ? a.daysLeft - b.daysLeft : b.daysLeft - a.daysLeft;
    });
    else if (S.sort === 'budget') list.sort(function (a, b) { return b.budget - a.budget; });
    else if (S.sort === 'score') list.sort(function (a, b) { return risk(b).score - risk(a).score; });
    return list;
  }

  /* ---------------------------------------------------------- 组件片段 */
  function lightTag(r, big) {
    var L = LIGHT[r.light];
    return '<span class="tag ' + L.cls + ' tag-dot">' + (r.score == null ? '数据不足 · 不参与评分排序' : L.short + ' · ' + r.score + ' 分') + '</span>';
  }

  function tenderCard(p) {
    var r = risk(p);
    var L = LIGHT[r.light];
    var q = qual(p);
    var c = cd(p);
    var watches = !!S.watched[p.id];
    var ac = AMT.classify(p.budget);
    var acMissing = ac.key === 'na';
    return '<article class="tender risk-' + r.light + '" data-act="open" data-id="' + p.id + '">' +
      '<div class="tender-top"><div style="min-width:0">' +
      '<div class="tender-title">' + esc(p.title) + '</div>' +
      '<div class="tender-meta">' +
      '<span class="m"><span class="lbl">采购人</span><b>' + esc(p.buyerName) + '</b></span>' +
      '<span class="m"><span class="lbl">地区</span><b>' + esc(p.county || p.city || p.province || '未标注') + '</b></span>' +
      '<span class="m"><span class="lbl">开标</span><b>' + p.deadline + '</b><span class="countdown ' + c.cls + '">' + c.t + '</span></span>' +
      '</div></div>' +
      '<div class="tender-budget"><div class="v num">' + (acMissing ? '未载明' : n(Math.round(p.budget))) + '</div>' +
      '<div class="u">' + (acMissing ? '预算缺失不补值' : '万元 · ' + esc(p.category)) + '</div>' +
      '<div class="amt-badge' + (acMissing ? ' amt-na' : '') + '" title="' + esc(acMissing ? '预算未载明：不参与金额分档' : '金额分类：预算 ' + ac.range + '（含下限、不含上限）') + '">' +
      (acMissing ? '金额未载明' : esc(ac.code + ' 类 · ' + ac.name)) + '</div></div>' +
      '</div>' +
      '<div class="tender-bottom">' +
      '<div class="tender-tags">' +
      '<span class="tag ' + L.cls + ' tag-dot">' + L.short + '</span>' +
      '<span class="tag tag-blue" title="' + esc(p.sources.join('、')) + '">' + esc(srcShort(p.source)) + (p.sourceCount > 1 ? ' +' + (p.sourceCount - 1) : '') + '</span>' +
      (p.real ? '<span class="tag tag-green">真实抓取</span>' : (p.imported ? '<span class="tag tag-amber">外部导入</span>' : '')) +
      '<span class="tag">' + esc(p.industry) + '</span>' +
      (p.imported ? '<span class="tag tag-ink">无原文条款 · 不做资格判定</span>' : '<span class="tag ' + (q.passed === q.total ? 'tag-green' : 'tag-red') + '">资格 ' + q.passed + '/' + q.total + '</span>' +
      '<span class="tag">重叠对手 ' + r.strongCount + ' 家</span>') +
      (p.buyer && p.buyer.topShare >= 0.7 ? '<span class="tag tag-red">甲方绑定 ' + Math.round(p.buyer.topShare * 100) + '%</span>' : '') +
      '</div>' +
      '<div class="tender-actions">' +
      '<button class="mini-btn" data-act="watch" data-id="' + p.id + '">' + (watches ? '★ 已关注' : '☆ 关注') + '</button>' +
      '<button class="mini-btn" data-act="open" data-id="' + p.id + '">设沙盘推演 →</button>' +
      '</div></div></article>';
  }

  /* ---------------------------------------------------------- 看板 */
  function renderBoard() {
    var co = DB.companyById[S.companyId];
    var st = A.stats();
    setPageSources(DB.projects);
    var sourceRaw = DB.projects.reduce(function (s, p) { return s + p.sourceCount; }, 0);
    var awards = A.awardsOf(S.companyId);
    var totalAmt = awards.reduce(function (s, a) { return s + a.amount; }, 0);

    var circle = DB.companies.filter(function (c) { return c.id !== S.companyId; })
      .map(function (c) { return { company: c, overlap: A.overlap(c.id, S.companyId).count, winRate: A.fingerprint(c.id).winRate, abnormal: A.abnormalScore(c.id) }; })
      .filter(function (c) { return c.overlap >= 3; })
      .sort(function (a, b) { return b.overlap - a.overlap; });

    var myInds = {};
    A.bidHistory(S.companyId).forEach(function (b) {
      var pp = DB.projectById(b.projectId);
      if (pp) myInds[pp.industry] = 1;
    });
    var up = DB.projects.filter(function (p) { return p.daysLeft >= 0; })
      .map(function (p) { return { p: p, r: risk(p) }; });
    var mine = up.filter(function (x) { return myInds[x.p.industry]; });
    var pool = mine.length >= 3 ? mine : up;
    var heroes = [
      pool.filter(function (x) { return x.r.light === 'red'; }).sort(function (a, b) { return a.r.score - b.r.score; })[0],
      pool.filter(function (x) { return x.r.light === 'amber'; }).sort(function (a, b) { return Math.abs(a.r.score - 56) - Math.abs(b.r.score - 56); })[0],
      pool.filter(function (x) { return x.r.light === 'green'; }).sort(function (a, b) { return b.r.score - a.r.score; })[0]
    ].filter(Boolean).map(function (x) { return x.p; });

    var myProv = DB.companyById[S.companyId].prov;
    var recs = DB.projects.filter(function (p) { return p.daysLeft >= 0 && myInds[p.industry]; })
      .map(function (p) { return { p: p, r: risk(p) }; })
      .filter(function (x) { return !x.r.abstain; })
      .sort(function (a, b) {
        var sa = a.r.score + (a.p.province === myProv ? 8 : 0);
        var sb = b.r.score + (b.p.province === myProv ? 8 : 0);
        return sb - sa;
      }).slice(0, 4);

    var myPast = DB.projects.filter(function (p) { return p.daysLeft < 0 && p.bidderIds.indexOf(S.companyId) >= 0; });
    var hits = myPast.filter(function (p) {
      var rr = risk(p);
      var won = DB.bidsOf(p.id).some(function (b) { return b.companyId === S.companyId && b.result === '中标'; });
      return (rr.light === 'green') === won;
    });
    var reviews = myPast.slice().sort(function (a, b) { return a.deadline < b.deadline ? 1 : -1; }).slice(0, 4);

    var trend = halfYearPoints(S.companyId);
    var regions = regionBreakdown(S.companyId).slice(0, 4);

    var hot = DB.projects.filter(function (p) { return p.daysLeft >= 0 && p.daysLeft <= 7; }).length;
    var recent = DB.projects.filter(function (p) { return daysBetween(p.publishDate, DB.today) <= 30; });
    var mx = recent.length ? recent.reduce(function (m, p) { return p.budget > m.budget ? p : m; }) : null;

    /* 新增：今日行动 / 开标日历 / 行业机会榜 / 资格短板 */
    var urgent = up.filter(function (x) { return x.p.daysLeft <= 3 && x.p.daysLeft >= 0; });
    var qualGap = 0, qualCan = 0, gapList = [];
    up.forEach(function (x) {
      if (x.p.imported || x.r.abstain) return;
      var qq = qual(x.p);
      if (qq.passed >= qq.total) qualCan++;
      else { qualGap++; gapList.push({ p: x.p, r: x.r, q: qq, miss: qq.total - qq.passed }); }
    });
    gapList.sort(function (a, b) { return b.miss - a.miss; });
    var fresh = DB.projects.filter(function (p) { var dd = daysBetween(p.publishDate, DB.today); return dd >= 0 && dd <= 7; }).length;
    var strongC = circle.filter(function (c) { return c.overlap >= 8; });
    var cal = [], calMax = 1;
    for (var cd = 0; cd < 14; cd++) {
      var cdate = addDaysStr(DB.today, cd), cw = ['日', '一', '二', '三', '四', '五', '六'][new Date(cdate + 'T00:00:00').getDay()];
      cal.push({ d: cdate, md: cdate.slice(5), w: cw, n: 0 });
    }
    up.forEach(function (x) { var dl = x.p.daysLeft; if (dl >= 0 && dl < 14) { var ci = Math.floor(dl); if (cal[ci]) cal[ci].n++; } });
    cal.forEach(function (c) { if (c.n > calMax) calMax = c.n; });
    var indMap = {};
    up.forEach(function (x) { var it = x.p.industry || '其他'; if (!indMap[it]) indMap[it] = { ind: it, n: 0, amt: 0, green: 0 }; indMap[it].n++; indMap[it].amt += (x.p.budget || 0); if (!x.r.abstain && x.r.light === 'green') indMap[it].green++; });
    var indTop = Object.keys(indMap).map(function (k) { return indMap[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
    var indMax = indTop.length ? indTop[0].n : 1;

    var bdExtra = '<section class="section" style="margin-top:16px">' +
      '<div class="section-head"><h2>今日行动 · 决策清单</h2><span class="hint" style="font-size:12px;color:#93A1AE">按当前身份「' + esc(co.short) + '」实时生成</span></div>' +
      '<div class="bd-acts">' +
      '<button class="bd-act" data-act="boardAct" data-v="urgent"><span class="bd-act-k">紧迫 · 开标倒计时</span><span class="bd-act-n">' + n(urgent.length) + '<i>条</i></span><span class="bd-act-d">3 天内开标，优先确认是否参投</span><span class="bd-act-go">按开标时间查看 →</span></button>' +
      '<button class="bd-act" data-act="boardAct" data-v="qual"><span class="bd-act-k">自查 · 资格条件</span><span class="bd-act-n">' + n(qualGap) + '<i>条有缺口</i></span><span class="bd-act-d">' + n(qualCan) + ' 条资格条件全部满足，可直接跟标</span><span class="bd-act-go">去标讯检索核对 →</span></button>' +
      '<button class="bd-act" data-act="boardAct" data-v="fresh"><span class="bd-act-k">新鲜 · 近 7 天新发</span><span class="bd-act-n">' + n(fresh) + '<i>条</i></span><span class="bd-act-d">刚发布的公告，竞争格局尚未固化</span><span class="bd-act-go">看最新发布 →</span></button>' +
      '<button class="bd-act" data-act="boardAct" data-v="rival"><span class="bd-act-k">对手 · 高强度竞争</span><span class="bd-act-n">' + n(strongC.length) + '<i>家</i></span><span class="bd-act-d">与你同场 ≥ 8 次，报价前先看一眼它的习惯</span><span class="bd-act-go">打开竞争画像 →</span></button>' +
      '</div></section>' +

      '<section class="section"><div class="section-head"><h2>近 14 天开标日历</h2><span class="hint" style="font-size:12px;color:#93A1AE">右侧为未来开标场次，每一天都是可以提前锁定资格与报价的窗口</span></div>' +
      '<div class="card"><div class="card-pad"><div class="bd-cal">' + cal.map(function (c) {
        return '<div class="bd-cal-c' + (c.d === DB.today ? ' today' : '') + '"><span class="bd-cal-d">' + c.md + '</span><span class="bd-cal-w">周' + c.w + '</span><span class="bd-cal-v">' + c.n + '</span><span class="bd-cal-bar"><i style="height:' + Math.max(2, Math.round(c.n / calMax * 100)) + '%"></i></span></div>';
      }).join('') + '</div></div></div></section>' +

      '<section class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>行业机会榜</h3><span class="hint">按未开标数量排序 · 点击查看该行业标讯</span></div><div class="card-pad">' +
      indTop.map(function (it) {
        return '<button class="bd-ind-row" data-act="boardInd" data-ind="' + esc(it.ind) + '">' +
          '<span class="bd-ind-nm">' + esc(it.ind) + '</span>' +
          '<span class="bd-ind-bar"><i style="width:' + (it.n / indMax * 100) + '%"></i></span>' +
          '<span class="bd-ind-meta">' + n(it.n) + ' 条 · 均预算 ' + (it.n ? Math.round(it.amt / it.n) : 0) + ' 万 · 高潜 ' + it.green + ' 条</span>' +
          '<span class="bd-ind-go">查看 →</span></button>';
      }).join('') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>资格自查 · 待补短板</h3><span class="hint">按缺口数量排序</span></div><div class="card-pad">' +
      (gapList.length ? gapList.slice(0, 4).map(function (g) {
        var missItem = (g.q.items || []).filter(function (x) { return !x.pass; })[0];
        return '<a class="bd-gap-row" href="#/project/' + g.p.id + '/qualify">' +
          '<span class="bd-gap-t">' + esc(g.p.title) + '<em>缺 ' + g.miss + ' 项' + (missItem ? ' · 如：' + esc(missItem.k) : '') + '</em></span>' +
          '<span class="bd-gap-go">查看资格自查 →</span></a>';
      }).join('') : '<div class="empty" style="padding:20px">暂无需补资格的标段</div>') +
      '</div></div>' +
      '</div></section>';

    html(
      '<div class="page-head"><div>' +
      '<h1 class="page-title">情报看板<span class="accent"> · </span>' + esc(co.short) + '</h1>' +
      '<p class="page-desc">数据截至 ' + DB.today + ' · 覆盖 ' + st.counties + ' 个区县 / 乡镇街道 · ' + st.sources + ' 个招标平台' + (realCount ? ' · 其中真实抓取 ' + realCount + ' 条' : '') + ' · 全部指标基于投标明细实时计算</p>' +
      '</div><div class="page-head-right">' +
      '<button class="btn btn-ghost btn-sm" data-act="switch-co">切换企业身份</button>' +
      '<a class="btn btn-green btn-sm" href="#/search">进入标讯检索</a>' +
      '</div></div>' +

      '<div class="grid g-4">' +
      kpi('k-blue', '在库标讯', n(st.total) + '<small>条</small>', '近 30 天新增 ' + recent.length + ' 条') +
      kpi('k-amber', '未来 7 天开标', n(hot) + '<small>条</small>', '需优先决策的标段') +
      kpi('k-red', '高危标段', n(st.highRisk) + '<small>条</small>', '采购方高度绑定单一供应商') +
      kpi('k-green', '我的竞争圈', n(circle.length) + '<small>家</small>', '近 3 年同场 ≥ 3 次') +
      '</div>' +

      bdExtra +
      '<div style="margin-top:16px">' + amountOverview(DB.projects, '全库（含演示样例）', 'all') + '</div>' +

      '<div class="grid g-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>今日决策摘要</h3><span class="hint">由结构化数据生成 · 可溯源</span></div>' +
      '<div class="card-pad" style="display:flex;flex-direction:column;gap:10px">' + digest(co, heroes, circle) + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>我的履约实力</h3><a class="hint" href="#/company/' + S.companyId + '">查看完整画像 →</a></div>' +
      '<div class="card-pad">' +
      '<div style="display:flex;gap:26px;margin-bottom:6px">' +
      '<div><div class="kpi-label">近 3 年中标</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + awards.length + ' <span style="font-size:12px;font-weight:400;color:var(--muted)">项</span></div></div>' +
      '<div><div class="kpi-label">中标总额</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + money(totalAmt) + '</div></div>' +
      '<div><div class="kpi-label">胜率</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + pct(A.fingerprint(S.companyId).winRate) + '</div></div>' +
      '</div>' + trendSVG(trend) + '</div></div>' +
      '</div>' +

      '<div class="section"><div class="section-head"><h2>三盏灯 · 今日重点标的</h2><span class="hint" style="font-size:12px;color:#93A1AE">从 ' + up.length + ' 个未开标标段中取红 / 黄 / 绿三种典型结论</span></div>' +
      '<div class="grid g-3">' + heroes.map(heroCard).join('') + '</div></div>' +


      '<div class="section"><div class="section-head"><h2>开标结果复盘 · 推演校验<span style="font-size:11px;font-weight:400;color:#A9761F;margin-left:8px">演示样例数据（合成）</span></h2>' +
      '<span class="hint" style="font-size:12px;color:#93A1AE">历史 ' + myPast.length + ' 个同场标段中，推演结论与实际结果一致 ' + hits.length + ' 个（' + (myPast.length ? Math.round(hits.length / myPast.length * 100) : 0) + '%）</span></div>' +
      '<div class="card">' + reviews.map(reviewRow).join('') + '</div></div>' +

      '<div class="section"><div class="section-head"><h2>数据源覆盖 · ' + st.sources + ' 个招标平台</h2>' +
      '<span class="hint" style="font-size:12px;color:#93A1AE">同一标段多平台同步时按项目编号归一，标讯不重复计数</span></div>' +
      '<div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>各平台收录量</h3><span class="hint">去重后条数</span></div><div class="card-pad">' +
      (function () {
        var all = DB.sourceStats.slice().sort(function (a, b) { return b.count - a.count; });
        var rows = S.srcOpen ? all : all.slice(0, 10);
        var out = barRows(rows.map(function (x) { return { label: x.name, value: x.count, text: n(x.count) + ' 条' }; }), '#2A527A');
        if (all.length > 10) {
          out += '<div style="display:flex;justify-content:center;margin-top:12px">' +
            '<button class="btn btn-ghost btn-sm" data-act="srcToggle">' +
            (S.srcOpen ? '收起 ▴' : '展开全部 ' + all.length + ' 个平台 ▾') + '</button></div>';
        }
        return out;
      })() +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>聚合与去重</h3><span class="hint">官方源为主，聚合平台二次分发</span></div><div class="card-pad">' +
      '<div style="display:flex;gap:26px;margin-bottom:12px">' +
      '<div><div class="kpi-label">去重后标讯</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + n(st.total) + ' <span style="font-size:12px;font-weight:400;color:var(--muted)">条</span></div></div>' +
      '<div><div class="kpi-label">平台原始收录</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + n(sourceRaw) + ' <span style="font-size:12px;font-weight:400;color:var(--muted)">条</span></div></div>' +
      '<div><div class="kpi-label">单标平均来源</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + (st.total ? (sourceRaw / st.total).toFixed(1) : '0') + ' <span style="font-size:12px;font-weight:400;color:var(--muted)">个</span></div></div>' +
      '</div>' +
      '<div style="font-size:12px;color:var(--muted);line-height:1.9">' +
      '<b>官方源</b>：全国公共资源交易平台、中国政府采购网、中国招标投标公共服务平台、中国招标投标网 —— 按行业自动归位，作为标讯主来源。<br>' +
      '<b>聚合源</b>：千里马招标网、剑鱼标讯、寻标宝（百度）、乙方宝招标、立达标讯、比地标讯网、采购与招标网 —— 作为二次分发源，' + n(st.multiSource) + ' 条标讯被 2 个以上平台同时收录，页面已合并展示并保留全部来源。' +
      '</div></div></div></div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>核心竞争圈</h3><span class="hint">按同场次数排序</span></div><div class="card-pad">' +
      circle.slice(0, 5).map(function (c) {
        return '<div style="display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px dashed #EDF0F2">' +
          '<div style="flex:1;min-width:0">' + coLink(c.company.id, c.company.name) +
          '<div style="font-size:11.5px;color:var(--muted)">胜率 ' + pct(c.winRate) + ' · 异常指数 ' + c.abnormal + '</div></div>' +
          '<div style="width:110px"><div class="bar-track"><div class="bar-fill" style="width:' + (c.overlap / Math.max(1, circle[0].overlap) * 100) + '%"></div></div></div>' +
          '<div class="num" style="font-size:12px;color:var(--ink-3);width:52px;text-align:right">' + c.overlap + ' 次</div></div>';
      }).join('') +
      (circle.length ? '' : '<div class="empty" style="padding:24px">暂无同场记录</div>') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>我的中标区域分布</h3><span class="hint">按中标金额</span></div><div class="card-pad">' +
      barRows(regions, '#2A527A') + '</div></div>' +
      '</div></div>'
    );
  }

  function kpi(cls, label, value, foot) {
    return '<div class="kpi ' + cls + '"><div class="kpi-label">' + label + '</div>' +
      '<div class="kpi-value">' + value + '</div><div class="kpi-foot">' + foot + '</div></div>';
  }

  function digest(co, heroes, circle) {
    if (!heroes.length) return '<div class="empty" style="padding:20px">暂无未开标标段</div>';
    var h1 = heroes[0], h3 = heroes[2] || heroes[1] || heroes[0];
    var r1 = risk(h1), r3 = risk(h3);
    var fp = A.fingerprint(S.companyId);
    var strong = circle.filter(function (c) { return c.overlap >= 8; });
    var avgComp = strong.length ? strong.reduce(function (s, c) { return s + (A.fingerprint(c.company.id).avgDisc || 0); }, 0) / strong.length : 0;
    var topName = circle.length ? esc(coName(circle[0].company.id)) : '—';
    var topOverlap = circle.length ? circle[0].overlap : 0;
    var items = [
      ['风险预警', '<b>' + esc(h1.buyerName) + '</b>：' + esc(r1.factors[0].t) + ' —— ' + esc(r1.factors[0].v) + '。推演结论：' + LIGHT[r1.light].short + '。'],
      ['竞争格局', '与你同场 ≥ 8 次的企业共 <b>' + strong.length + '</b> 家，其中 <b>' + topName + '</b> 同场 ' + topOverlap + ' 次，是你在本地最大的隐形对手。'],
      ['报价空间', '你的历史下浮率中枢为 <b>' + fp.avgDisc + '%</b>，竞争圈均值为 <b>' + (avgComp ? avgComp.toFixed(1) : '—') + '%</b>，若按平衡型策略应报下浮 ' + (avgComp ? (avgComp * 0.6 + fp.avgDisc * 0.4).toFixed(1) : fp.avgDisc) + '% 附近。'],
      ['机会提示', '<b>' + esc(h3.title.slice(0, 18)) + '…</b> 资格条件 ' + qual(h3).passed + '/' + qual(h3).total + '，采购方新拓，推演结论：' + LIGHT[r3.light].short + '。']
    ];
    return items.map(function (it) {
      return '<div style="display:flex;gap:10px;font-size:12.5px;line-height:1.7">' +
        '<span class="tag tag-ink" style="flex:0 0 auto;margin-top:2px">' + it[0] + '</span>' +
        '<span style="color:var(--ink-2)">' + it[1] + '</span></div>';
    }).join('');
  }

  function reviewRow(p) {
    var bids = DB.bidsOf(p.id);
    var win = bids.filter(function (b) { return b.result === '中标'; })[0];
    var mine = bids.filter(function (b) { return b.companyId === S.companyId; })[0];
    var r = risk(p);
    var L = LIGHT[r.light];
    var hit = (r.light === 'green') === !!(mine && mine.result === '中标');
    return '<div style="display:flex;align-items:center;gap:16px;padding:13px 18px;border-bottom:1px solid #EDF0F2">' +
      '<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600;line-height:1.5">' + esc(p.title) + '</div>' +
      '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">开标 ' + p.deadline + ' · ' + esc(p.county + p.town) + ' · 预算 ' + n(Math.round(p.budget)) + ' 万</div></div>' +
      '<div style="text-align:right;min-width:150px">' +
      (win ? '<div style="font-size:12.5px">' + esc(coName(win.companyId)) + ' <span class="num">' + n(win.price) + ' 万</span></div>' +
        '<div style="font-size:11px;color:#93A1AE">中标下浮 ' + win.discount.toFixed(1) + '%</div>' : '') +
      '</div>' +
      '<div style="text-align:right;min-width:112px"><span class="tag ' + L.cls + ' tag-dot">推演 ' + L.short + '</span>' +
      '<div style="font-size:11px;color:' + (hit ? 'var(--green)' : '#A83229') + ';margin-top:4px">' + (hit ? '结论命中' : '与结果不符') + '</div></div></div>';
  }

  function heroCard(p) {    var r = risk(p);
    var L = LIGHT[r.light];
    var c = cd(p);
    var top = r.factors[0];
    return '<div class="card" data-act="open" data-id="' + p.id + '" style="cursor:pointer;padding:16px 18px;border-top:3px solid ' + L.color + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">' +
      '<span class="tag ' + L.cls + ' tag-dot">' + L.label + '</span>' +
      '<span class="countdown ' + c.cls + '">' + c.t + '</span></div>' +
      '<div style="font-size:14.5px;font-weight:600;line-height:1.5;margin:10px 0 8px;min-height:44px">' + esc(p.title) + '</div>' +
      '<div style="display:flex;align-items:baseline;gap:6px"><span class="num" style="font-family:var(--serif);font-size:22px;font-weight:700">' + n(Math.round(p.budget)) + '</span><span style="font-size:11.5px;color:var(--muted)">万元</span>' +
      '<span style="margin-left:auto;font-size:11.5px;color:var(--muted)">' + esc(p.county + p.town) + '</span></div>' +
      '<div style="margin-top:10px;padding-top:9px;border-top:1px dashed #EDF0F2;font-size:12px;color:var(--muted);line-height:1.6">' +
      '<b style="color:' + L.color + '">' + r.label + '（' + r.score + ' 分）</b> · ' + esc(top.t) + '</div></div>';
  }

  /* ---------------------------------------------------------- 检索页 */
  function renderSearch() {
    S.limit = 60;
    var baseInds = DB.industries;
    var list = filtered();
    var baseList = filtered(true);
    var amtChips = [['all', '不限']].concat(AMT.classes.map(function (x) {
      return [x.key, x.code + ' ' + x.name + ' ' + x.range];
    }), [[AMT.missing.key, '未载明']]);
    var picked = [];
    if (S.regionId) { var prg = DB.regionById[S.regionId]; if (prg) picked.push('<span class="ft-pick">' + esc(prg.fullName) + '<button type="button" data-act="clearRegion" aria-label="移除">✕</button></span>'); }
    S.inds.forEach(function (ind) { picked.push('<span class="ft-pick">' + esc(ind) + '<button type="button" data-act="ind" data-ind="' + esc(ind) + '" aria-label="移除">✕</button></span>'); });
    if (S.time !== 'all') picked.push('<span class="ft-pick">' + ({ '7': '近 7 天', '30': '近 30 天', '90': '近 90 天' }[S.time] || S.time) + '<button type="button" data-act="time" data-v="all" aria-label="移除">✕</button></span>');
    if (S.amt !== 'all') { var am = amtChips.filter(function (x) { return x[0] === S.amt; })[0]; picked.push('<span class="ft-pick">' + esc(am ? am[1] : S.amt) + '<button type="button" data-act="amt" data-v="all" aria-label="移除">✕</button></span>'); }
    if (S.status !== 'all') picked.push('<span class="ft-pick">' + (S.status === 'open' ? '未开标' : '已开标') + '<button type="button" data-act="status" data-v="all" aria-label="移除">✕</button></span>');
    if (S.q) picked.push('<span class="ft-pick">关键词：' + esc(S.q) + '<button type="button" data-act="clearQ" aria-label="移除">✕</button></span>');
    if (S.excl) picked.push('<span class="ft-pick">排除：' + esc(S.excl) + '<button type="button" data-act="clearExcl" aria-label="移除">✕</button></span>');
    setPageSources(list);
    html(
      '<div class="page-head"><div>' +
      '<h1 class="page-title">标讯检索<span class="accent"> · </span>四级下沉</h1>' +
      '<p class="page-desc">省 → 市 → 区县 → 乡镇街道逐级锁定，覆盖 31 个省级行政区 · 支持行业矩阵、数据来源与负向排除</p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">当前身份 ' + esc(DB.companyById[S.companyId].short) + '</span></div></div>' +

      '<section class="filters-top">' +
      '<div class="ft-head"><strong>筛选条件</strong>' +
      '<div class="ft-picked"><span class="ft-picked-lbl">您选择了：</span>' + (picked.length ? picked.join('') : '<span class="ft-none">未选择条件</span>') + '</div>' +
      '<button class="ft-clear" type="button" data-act="clearFilters">清空</button></div>' +

      '<div class="ft-row"><div class="ft-label">所在区域<span>可逐级下钻</span></div><div class="ft-opts">' +
      '<div class="tree' + (regionQ ? ' has-q' : '') + '" id="tree">' + treeHTML('R0', 0) + '</div></div></div>' +

      '<div class="ft-row"><div class="ft-label">所属行业</div><div class="ft-opts"><div class="chips">' +
      baseInds.map(function (ind) {
        return '<button class="chip ' + (S.inds.indexOf(ind) >= 0 ? 'on' : '') + '" data-act="ind" data-ind="' + ind + '">' + ind + '</button>';
      }).join('') +
      (S.moreOpen ? (DB.extraIndustries || []).map(function (ind) {
        return '<button class="chip ' + (S.inds.indexOf(ind) >= 0 ? 'on' : '') + '" data-act="ind" data-ind="' + ind + '">' + ind + '</button>';
      }).join('') : '') +
      '<button class="chip chip-more" data-act="moreInd">' + (S.moreOpen ? '收起 ▴' : '展开 ▾') + '</button></div></div></div>' +

      '<div class="ft-row"><div class="ft-label">关键词</div><div class="ft-opts"><div class="ft-kw">' +
      '<input class="input" id="qInput" placeholder="项目名称 / 采购人 / 编号" value="' + esc(S.q) + '">' +
      '<input class="input" id="exclInput" placeholder="排除词：如 物业、食堂，命中即剔除" value="' + esc(S.excl) + '">' +
      '</div></div></div>' +

      '<div class="ft-row"><div class="ft-label">发布时间</div><div class="ft-opts"><div class="chips">' +
      [['all', '不限'], ['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 90 天']].map(function (t) {
        return '<button class="chip ' + (S.time === t[0] ? 'on' : '') + '" data-act="time" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div></div>' +

      '<div class="ft-row"><div class="ft-label">金额分类<span>预算 · 含下限不含上限</span></div><div class="ft-opts"><div class="chips">' +
      amtChips.map(function (t) {
        return '<button class="chip ' + (S.amt === t[0] ? 'on' : '') + '" data-act="amt" data-v="' + t[0] + '">' + esc(t[1]) + '</button>';
      }).join('') + '</div></div></div>' +

      '<div class="ft-row"><div class="ft-label">标段状态</div><div class="ft-opts"><div class="chips">' +
      [['all', '全部'], ['open', '未开标'], ['closed', '已开标']].map(function (t) {
        return '<button class="chip ' + (S.status === t[0] ? 'on' : '') + '" data-act="status" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div></div>' +
      '</section>' +

      '<div class="search-results">' +
      '<div class="result-bar">' +
      '<div class="result-count" id="resultCount"></div>' +
      '<div class="result-tools">' +
      '<div class="seg">' + [['rec', '推荐'], ['new', '最新发布'], ['deadline', '开标时间'], ['budget', '预算']].map(function (t) {
        return '<button data-act="sort" data-v="' + t[0] + '" class="' + (S.sort === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '</div></div>' +
      '<div id="amtOverview">' + amountOverview(baseList) + '</div>' +
      '<div id="resultList">' + listHTML(list) + '</div>' +
      '</div>'
    );
    updateResultCount(list.length);
  }

  function listHTML(list) {
    var shown = list.slice(0, S.limit);
    var html_ = shown.length ? shown.map(tenderCard).join('') : '';
    if (!list.length) {
      var indHasData = S.inds.length ? DB.projects.some(function (p) { return S.inds.indexOf(p.industry) >= 0; }) : true;
      html_ = '<div class="empty card"><div class="big">没有匹配的标段</div>' +
        (!indHasData ? '所选行业暂无收录标讯（分类已预留，数据接入后自动出现）' : '试试放宽区域、行业或时间条件') + '</div>';
    } else if (list.length > shown.length) {
      html_ += '<button class="btn btn-ghost" style="width:100%;height:38px;margin-top:4px" data-act="more">加载更多（还有 ' + (list.length - shown.length) + ' 条）</button>';
    }
    return html_;
  }

  function updateResultCount(count) {
    var el = $('#resultCount');
    if (el) el.innerHTML = '共 <b>' + count + '</b> 条标讯 · 当前身份 <b>' + esc(DB.companyById[S.companyId].short) + '</b> 视角推演';
  }

  function rerenderResults() {
    var list = filtered();
    $('#resultList').innerHTML = listHTML(list);
    updateResultCount(list.length);
    var ov = $('#amtOverview');
    if (ov) ov.innerHTML = amountOverview(filtered(true));
  }

  /* ---------------------------------------------------------- 详情页 */
  function renderProject(id) {
    var p = DB.projectById(id);
    if (!p) { location.hash = '#/search'; return; }
    setPageSources([p]);
    var r = risk(p);
    var L = LIGHT[r.light];
    var q = qual(p);
    var c = cd(p);
    var buyer = p.buyer;
    var ac = AMT.classify(p.budget);
    var tabs = [['overview', '标的概况'], ['decision', '胜率推演'], ['compete', '竞争画像'], ['qualify', '资格审查'], ['source', '原文溯源'], ['risk', '履约风险'], ['finance', '财务与付款']];

    html(
      '<div class="crumbs"><a href="#/board">情报看板</a><span class="sep">/</span><a href="#/search">标讯检索</a>' +
      '<span class="sep">/</span><span>' + esc(p.province) + ' · ' + esc(p.county + p.town) + '</span><span class="sep">/</span><span>' + esc(p.industry) + '</span></div>' +

      '<div class="detail-head risk-' + r.light + '">' +
      '<h1 class="detail-title">' + esc(p.title) + '</h1>' +
      '<div class="detail-meta">' +
      '<span class="item"><span class="lbl">项目编号</span><b class="num">' + (p.code || '未载明') + '</b></span>' +
      '<span class="item"><span class="lbl">采购人</span><b>' + esc(p.buyerName || '未载明') + '</b></span>' +
      '<span class="item"><span class="lbl">代理机构</span><b>' + esc(p.agent) + '</b></span>' +
      '<span class="item"><span class="lbl">开标</span><b>' + (p.deadline ? p.deadline + ' 09:30' : '未载明') + '</b><span class="countdown ' + c.cls + '">' + c.t + '</span></span>' +
      '<span class="item"><span class="lbl">来源</span><b>' + esc(p.source) + '</b></span>' +
      '</div>' +
      '<div class="detail-toolbar">' +
      '<div class="budget-big"><span class="v num">' + (p.budget > 0 ? n(Math.round(p.budget)) : '未载明') + '</span><span class="u">' + (p.budget > 0 ? '万元 采购预算' : '预算（缺失不补值）') + ' · ' + esc(p.category) + ' · ' + esc(ac.key === 'na' ? '金额未载明（不参与分档）' : '金额 ' + ac.code + ' 类 · ' + ac.name + '（' + ac.range + '）') + '</span></div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<span class="tag ' + L.cls + ' tag-dot">' + (r.score == null ? '数据不足 · 暂不判断' : L.short + ' · ' + r.score + ' 分') + '</span>' +
      (p.daysLeft == null ? '<span class="tag tag-ink">开标时间未载明</span>' : p.daysLeft < 0 ? '<span class="tag tag-ink">已开标 · 复盘</span>' : '<span class="tag tag-ink">未开标</span>') +
      '<button class="btn btn-ghost btn-sm" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '★ 已关注' : '☆ 加入关注') + '</button>' +
      '<button class="btn btn-sm" data-act="doc" data-id="' + p.id + '" data-clause="c2">查看招标原文</button>' +
      '</div></div></div>' +

      '<div class="tabs">' + tabs.map(function (t) {
        return '<button class="' + (S.tab === t[0] ? 'on' : '') + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +

      '<div class="detail-grid"><div>' + projectTab(p, r, q, buyer) + '</div>' +
      '<aside class="side-stack">' + sidePanel(p, r, q) + '</aside></div>'
    );
  }

  function projectTab(p, r, q, buyer) {
    var L = LIGHT[r.light];
    if (S.tab === 'overview') return overviewTab(p, r, q);
    if (S.tab === 'decision') return decisionTab(p, r);
    if (S.tab === 'compete') return competeTab(p, r);
    if (S.tab === 'qualify') return qualifyTab(p, q);
    if (S.tab === 'source') return sourceTab(p);
    if (S.tab === 'finance') return financeTab(p, r);
    return riskTab(p, buyer, r);
  }

  function financeTab(p, r) {
    var pay = A.payOf(p.buyerName);
    var riskColor = { low: 'var(--green)', mid: '#A9761F', high: '#A83229' };

    var payCard;
    if (!pay || pay.unknown) {
      payCard = '<div class="card"><div class="card-head"><h3>采购方付款状况</h3><span class="hint">' + esc(p.buyerName) + '</span></div>' +
        '<div class="card-pad" style="font-size:12.5px;color:var(--muted);line-height:1.9">该采购方为外部采集/导入主体，系统中暂无历史付款记录与财报数据。<br>' +
        '不臆造付款周期与涉诉情况；接入工商与司法数据后会自动补全。</div></div>';
    } else {
      payCard = '<div class="card"><div class="card-head"><h3>采购方近 5 年付款表现</h3><span class="hint">' + esc(p.buyerName) + '</span></div>' +
        '<div class="card-pad"><div style="display:flex;gap:24px;align-items:center;margin-bottom:12px">' +
        '<div><div class="kpi-label">付款能力评分</div><div style="font-family:var(--serif);font-size:28px;font-weight:700;color:' + riskColor[pay.risk] + '">' + pay.score + '<span style="font-size:12px;color:var(--muted)"> /100</span></div></div>' +
        '<div><div class="kpi-label">平均付款周期</div><div style="font-family:var(--serif);font-size:22px;font-weight:700">' + pay.avgDelay + ' <span style="font-size:12px">天</span></div></div>' +
        '<div><div class="kpi-label">5 年趋势</div><div style="font-size:14px;font-weight:600;color:' + (pay.trend > 5 ? '#A83229' : pay.trend < -5 ? 'var(--green)' : 'var(--ink-3)') + '">' + (pay.trend > 0 ? '+' : '') + pay.trend + ' 天</div></div>' +
        '</div>' +
        '<table class="table"><thead><tr><th>年度</th><th class="num">平均付款周期</th><th class="num">准时付款率</th><th class="num">涉诉件数</th></tr></thead><tbody>' +
        pay.rows.map(function (x) {
          return '<tr><td>' + x.year + '</td><td class="num">' + x.delay + ' 天</td><td class="num">' + x.timely + '%</td><td class="num">' + x.disputes + ' 件</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:12px;padding:11px 13px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;font-size:12.5px;color:var(--ink-3);line-height:1.8">' +
        '<b style="color:var(--green)">AI 摘要</b>　' + esc(A.paySummary(p.buyerName)) + '</div></div></div>';
    }

    var peers = r.comps.slice(0, 3).map(function (c) {
      return { c: c.company, f: A.finOf(c.id) };
    }).filter(function (x) { return x.f; });

    var peerCard = '<div class="card" style="margin-top:14px"><div class="card-head"><h3>主要竞争对手近 5 年财报</h3><span class="hint">按竞争关联度取前 3 家</span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>企业</th><th class="num">2025 营收</th><th class="num">5 年 CAGR</th><th class="num">净利率</th><th class="num">资产负债率</th><th class="num">现金流/净利</th><th>财务评级</th></tr></thead><tbody>' +
      peers.map(function (x) {
        var f = x.f;
        return '<tr><td>' + coLink(x.c.id, x.c.short) + '</td>' +
          '<td class="num">' + n(f.rows[4].rev) + ' 万</td>' +
          '<td class="num" style="color:' + (f.cagr >= 0 ? 'var(--green)' : '#A83229') + '">' + (f.cagr * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (f.avgMargin * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (f.debtRatio * 100).toFixed(0) + '%</td>' +
          '<td class="num">' + f.cashRatio.toFixed(2) + '</td>' +
          '<td><span class="tag ' + (f.risk === 'low' ? 'tag-green' : f.risk === 'mid' ? 'tag-amber' : 'tag-red') + '">' + f.score + ' 分</span></td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="card-pad" style="font-size:11.5px;color:#93A1AE;line-height:1.8">财务评级取自营收增速、净利率、资产负债率、经营现金流/净利润、应收账款周转五项加权；对手财报为演示数据，真实接入后自动替换。</div>';

    var myFin = A.finOf(S.companyId);
    var myCard = '';
    if (myFin) {
      myCard = '<div class="card" style="margin-top:14px"><div class="card-head"><h3>本企业财报对照</h3><span class="hint">' + esc(DB.companyById[S.companyId].short) + '</span></div>' +
        '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>年度</th><th class="num">营业收入</th><th class="num">净利润</th><th class="num">资产负债率</th><th class="num">经营现金流</th></tr></thead><tbody>' +
        myFin.rows.map(function (r2) {
          return '<tr><td>' + r2.year + '</td><td class="num">' + n(r2.rev) + ' 万</td><td class="num">' + n(r2.np) + ' 万</td>' +
            '<td class="num">' + (r2.liab / r2.assets * 100).toFixed(0) + '%</td><td class="num">' + n(r2.ocf) + ' 万</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="card-pad" style="padding-top:0"><div style="padding:11px 13px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;font-size:12.5px;color:var(--ink-3);line-height:1.8">' +
        '<b style="color:var(--green)">AI 摘要</b>　' + esc(A.finSummary(S.companyId)) + '</div></div></div>';
    }

    return payCard + peerCard + myCard;
  }

  function overviewTab(p, r, q) {
    var ac = AMT.classify(p.budget);
    var budgetCell = ac.key === 'na' ? '未载明（缺失不补值，不参与金额分档）' :
      '<b class="num">' + n(Math.round(p.budget)) + '</b> 万元（最高限价） <span class="amt-badge" title="' +
      esc('金额分类：预算 ' + ac.range + '（含下限、不含上限）') + '">' + esc(ac.code + ' 类 · ' + ac.name + '（' + ac.range + '）') + '</span>';
    return '<div class="card"><div class="card-head"><h3>标的概况</h3><span class="hint">数据来源：' + esc(p.source) + '</span></div>' +
      '<div class="card-pad"><div class="kv kv-2">' +
      kv('项目编号', '<span class="num">' + p.code + '</span>') +
      kv('采购预算', budgetCell) +
      kv('采购人', esc(p.buyerName)) +
      kv('招标代理', esc(p.agent)) +
      kv('所属行业', esc(p.industry)) +
      kv('项目类型', esc(p.category) + '类') +
      kv('行政层级', esc(p.regionPath)) +
      kv('公告发布', p.publishDate) +
      kv('开标时间', p.deadline + ' 09:30') +
      kv('信息来源', esc(p.source) + (p.sourceCount > 1 ? ' 等 ' + p.sourceCount + ' 个平台同步发布' : '') + ' <a class="check-src" data-act="tab" data-v="source">查看原文锚点</a>') +
      kv('投标保证金', bondText(p) + ' <a class="check-src" data-act="doc" data-id="' + p.id + '" data-clause="c8">原文</a>') +
      kv('当前资格匹配', q.passed + '/' + q.total + ' 项 <a class="check-src" data-act="tab" data-v="qualify">查看差距</a>') +
      '</div></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>关键时间节点</h3><span class="hint">倒计时以开标时间为准 · 日期按公告规则推算，具体以招标文件为准</span></div>' +
      '<div class="card-pad"><div class="timeline">' +
      tl(p.publishDate, '发布招标公告，标讯入库', 'done',
        '采购人/代理机构在公开的政府采购网或公共资源交易平台发布招标公告，标讯同步进入平台。从这一天起可下载招标文件，并要持续关注更正（澄清、修改）公告。',
        '建议动作：下载招标文件，核对资格条件、预算金额、投标保证金与开标时间。') +
      tl(addDaysStr(p.publishDate, 5), '招标文件获取截止（预计发布后 5 日）', p.daysLeft < 0 ? 'done' : '',
        '有意向的投标人须在此时间前按公告载明的方式获取招标文件（网上下载或现场领取）；逾期未获取的，将无法参与后续投标。',
        '建议动作：尽快完成获取/报名登记，确认招标文件中的获取方式、报名要求与是否需提交资料。') +
      tl(p.deadline, '投标文件递交截止 / 开标', p.daysLeft <= 3 && p.daysLeft >= 0 ? 'now' : (p.daysLeft < 0 ? 'done' : ''),
        '投标文件须在开标时间前按招标文件要求送达或上传；同一时间公开开标，由采购人/采购代理机构主持。逾期送达、未按规定密封或未按要求解密的投标文件将被拒收。',
        '建议动作：提前 1 天完成签章、加密上传，并预留足够的递交 / 解密时间。') +
      tl('', '中标候选人公示（预计开标后 5 个工作日）', '',
        '开标、评标结束后，采购人/采购代理机构会在公共资源交易平台公示中标候选人名单、投标报价与得分，公示期以公告载明为准（依法必须招标的项目一般不少于 3 日）。',
        '建议动作：对照公示复核各家报价与排名；如有异议，按公告载明的期限和方式提出。') +
      tl('', '合同签订与履约（预计 30 日内）', '',
        '中标通知书发出后，采购人与中标人应在 30 日内按招标文件和中标人的投标文件签订书面合同；之后按合同约定完成交付 / 施工、验收、开票与付款。',
        '建议动作：中标后跟进合同签订、履约保证金与交付节点；未中标可关注废标或重新招标公告。') +
      '</div></div></div>' +

      '<div class="card" style="margin-top:14px">' + bidSection(p) + '</div>';
  }

  function bidSection(p) {
    if (p.daysLeft >= 0) {
      var preds = A.predictBidders(p, S.companyId);
      return '<div class="card-head" style="border-bottom:1px solid #EDF0F2"><h3>推演投标阵容</h3><span class="hint">本项目尚未开标 · 报价与中标结果不予公示</span></div>' +
        '<div style="padding:0 0 6px"><table class="table"><thead><tr><th>推演对手</th><th style="width:170px">参投概率</th><th>历史下浮率中枢</th><th class="num">与我同场</th><th class="num">该采购方中标</th></tr></thead><tbody>' +
        preds.map(function (x) {
          return '<tr><td>' + coLink(x.company.id, x.company.name) + '</td>' +
            '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (x.prob * 100) + '%;background:#2A527A"></i></div><span class="num" style="font-size:11.5px">' + pct(x.prob) + '</span></div></td>' +
            '<td class="num">' + x.predDisc + '% <span style="color:#93A1AE;font-size:11px">(' + x.discRange[0] + '~' + x.discRange[1] + ')</span></td>' +
            '<td class="num">' + x.overlap + ' 次</td><td class="num">' + x.buyerWins + ' 次</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div style="padding:10px 16px;font-size:11.5px;color:#93A1AE;line-height:1.7;border-top:1px solid #F2F4F5">投标人名单与报价仅在开标后由官方公示，平台不做提前泄露；上表为基于历史同场数据与采购人关系的概率推演，不构成事实陈述。</div></div>';
    }
    var bidsRows = DB.bidsOf(p.id).slice().sort(function (a, b) { return a.price - b.price; });
    if (!bidsRows.length) {
      return '<div class="card-head" style="border-bottom:1px solid #EDF0F2"><h3>投标人名单与报价</h3><span class="hint">外部导入标讯 · 暂无投标公示数据</span></div>' +
        '<div style="padding:18px;font-size:12.5px;color:var(--muted);line-height:1.9">该标段由外部表格导入，未包含投标名单与报价明细。<br>' +
        '资格自测、胜率推演与报价建议仍可正常使用；竞争画像与复盘数据会在补齐投标明细后自动更新。</div>';
    }
    var maxD = Math.max.apply(null, bidsRows.map(function (b) { return b.discount; }).concat([1]));
    return '<div class="card-head"><h3>投标人名单与报价</h3><span class="hint">开标后官方公示 · 共 ' + bidsRows.length + ' 家 · 综合评分法</span></div>' +
      '<div style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>投标人</th><th class="num">投标报价（万元）</th><th style="width:150px">下浮率</th><th class="num">较预算</th><th>结果</th></tr></thead><tbody>' +
      bidsRows.map(function (b) {
        var cmp = DB.companyById[b.companyId];
        var tag = b.result === '中标' ? '<span class="tag tag-green">中标</span>' :
          b.result === '废标' ? '<span class="tag tag-red">废标</span>' :
            b.result === '弃标' ? '<span class="tag tag-amber">弃标</span>' : '<span class="tag">未中标</span>';
        return '<tr><td>' + coLink(b.companyId, cmp.name) + (b.consortium ? ' <span class="tag tag-blue">联合体</span>' : '') + (b.note ? '<div style="font-size:11px;color:#93A1AE">' + esc(b.note) + '</div>' : '') + '</td>' +
          '<td class="num' + (b.result === '中标' ? ' win' : '') + '">' + n(b.price) + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (b.discount / maxD * 100) + '%"></i></div><span class="num" style="font-size:11.5px">' + b.discount.toFixed(1) + '%</span></div></td>' +
          '<td class="num" style="color:var(--muted)">-' + n(Math.round(p.budget - b.price)) + '</td>' +
          '<td>' + tag + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function kv(k, v) { return '<div class="k">' + k + '</div><div class="v">' + v + '</div>'; }

  function bondText(p) {
    var c = p.clauses.filter(function (x) { return x.id === 'c8'; })[0];
    var m = c ? c.text.match(/投标保证金金额\s*([\d.]+\s*万元)/) : null;
    return m ? m[1] + '（电子保函或转账）' : '详见招标文件';
  }
  function tl(date, text, cls, desc, tip) {
    return '<div class="tl-item ' + cls + '">' +
      '<div class="tl-t">' + text + '</div>' +
      (date ? '<div class="tl-d">' + date + '</div>' : '') +
      (desc ? '<div class="tl-desc">' + desc + '</div>' : '') +
      (tip ? '<div class="tl-tip">' + tip + '</div>' : '') +
      '</div>';
  }

  function abstainBlock(p, r) {
    return '<div class="card"><div class="card-head"><h3>胜率推演</h3><span class="hint">阶段 0 · 数据不足拒判</span></div>' +
      '<div class="card-pad"><div style="font-family:var(--serif);font-size:24px;font-weight:700;color:' + LIGHT.unknown.color + ';margin-bottom:8px">数据不足，暂不判断</div>' +
      '<div style="font-size:13px;color:var(--ink-3);line-height:1.9">' + esc(r.abstainReason) + '</div>' +
      '<div style="margin-top:14px;padding:12px 14px;background:var(--bg-2);border:1px solid var(--line);border-radius:9px;font-size:12.5px;color:var(--ink-3);line-height:2">' +
      '本标段缺少：<b>历史投标明细</b>（无法计算同场重叠与报价指纹）· <b>采购方历史合同与供应商数据</b>（无法评估偏好与回款）· <b>结构化招标文件条款</b>（无法核对资格）。<br>' +
      '按「缺失即禁用」原则，系统不输出胜率分、竞对预测与三档报价，也不做随机补值。接入真实数据后本页会自动恢复计算。</div>' +
      '<div style="margin-top:12px;font-size:11.5px;color:#93A1AE;line-height:1.8">字段状态：项目编号 ' + (p.code ? '有' : '缺失') + ' · 预算 ' + (p.budget > 0 ? '有' : '缺失') + ' · 开标时间 ' + (p.deadline ? '有' : '缺失') + ' · 来源链接 ' + (p.url ? '有' : '缺失') + '</div>' +
      '</div></div>';
  }

  function decisionTab(p, r) {
    if (r.abstain) return abstainBlock(p, r);
    var L = LIGHT[r.light];
    var preds = A.predictBidders(p, S.companyId);
    var quotes = A.quoteTiers(p);
    return '<div class="card"><div class="card-head"><h3>Go / No-Go 胜率灯</h3><span class="hint">可解释因子加权 · 满分 100</span></div>' +
      (p.imported ? '<div style="margin:14px 18px 0;padding:9px 12px;background:var(--amber-soft);border:1px solid var(--line);border-radius:8px;font-size:11.5px;color:var(--amber);line-height:1.6">该标段为外部' + (p.real ? '采集' : '导入') + '数据：采购方历史画像与投标明细缺失，下列对手为行业企业池推算，仅供参考。</div>' : '') +
      '<div class="card-pad"><div class="gauge-wrap">' +
      '<div class="gauge">' + gaugeSVG(r.score, L.color) + '<div class="gv"><b style="color:' + L.color + '">' + r.score + '</b><span>推演得分</span></div></div>' +
      '<div><div class="light-title" style="color:' + L.color + '">' + r.label + '</div>' +
      '<div class="light-desc">' + decisionText(r, p) + '</div></div></div>' +
      '<div style="margin-top:14px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      r.factors.map(function (f) {
        var cls = f.d < 0 ? 'neg' : 'zero';
        return '<div class="factor"><span class="fd ' + cls + '">' + (f.d > 0 ? '+' : '') + f.d + '</span>' +
          '<span><span class="ft">' + esc(f.t) + '</span><div class="fv">' + esc(f.v) + '</div></span></div>';
      }).join('') + '</div></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>潜在入局者推演</h3><span class="hint">依据投标重叠 × 采购人历史 × 区域活跃度</span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>企业</th><th style="width:120px">参投概率</th><th>历史下浮率</th><th class="num">与我同场</th><th class="num">该甲方中标</th></tr></thead><tbody>' +
      preds.map(function (x) {
        return '<tr><td>' + coLink(x.company.id, x.company.name) + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (x.prob * 100) + '%;background:#2A527A"></i></div><span class="num" style="font-size:11.5px">' + pct(x.prob) + '</span></div></td>' +
          '<td class="num">' + x.predDisc + '% <span style="color:#93A1AE;font-size:11px">(' + x.discRange[0] + '~' + x.discRange[1] + ')</span></td>' +
          '<td class="num">' + x.overlap + ' 次</td><td class="num">' + x.buyerWins + ' 次</td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>三档报价建议</h3><span class="hint">采购方历史均价 ' + (p.buyer ? p.buyer.avgDiscount : '—') + '% · 对手指纹中枢已计入</span></div>' +
      '<div class="card-pad"><div class="quote-grid">' + quotes.map(function (qt, i) {
        return '<div class="quote ' + (i === 1 ? 'rec' : '') + '"><span class="quote-name">' + qt.name + '</span>' +
          '<div><div class="quote-price">' + n(Math.round(qt.price)) + ' 万元</div><div class="quote-sub">下浮 ' + qt.discount.toFixed(1) + '% · ' + qt.note + '</div></div>' +
          (i === 1 ? '<span class="tag tag-green quote-badge">推荐</span>' : '') + '</div>';
      }).join('') + '</div>' +
      '<div style="margin-top:10px;font-size:11.5px;color:#93A1AE;line-height:1.7">测算口径：以采购方近 3 年同类项目平均下浮率 ' + (p.buyer ? p.buyer.avgDiscount : '—') + '% 与主要对手下浮率中枢加权，结合本项目预计参投 ' + (p.bidderIds.length || 5) + ' 家测算综合评分最优区间。</div>' +
      '</div></div>';
  }

  function decisionText(r, p) {
    if (r.light === 'red') return '本项目存在结构性障碍：' + r.factors.filter(function (f) { return f.d < 0; }).slice(0, 2).map(function (f) { return f.t; }).join('、') + '。投入标注成本前建议先争取技术参数澄清或寻求联合体。';
    if (r.light === 'amber') return '机会与风险并存：资格条件全部满足，但同场对手密集，价格竞争激烈，建议以平衡型报价切入。';
    return '采购方无长期占位供应商，你的资质与业绩完整匹配，属于典型的“新拓客户”机会，建议优先投入。';
  }

  function competeTab(p, r) {
    if (r.abstain) return '<div class="card"><div class="card-head"><h3>竞争画像</h3><span class="hint">阶段 0 · 数据不足拒判</span></div>' +
      '<div class="card-pad" style="font-size:12.5px;color:var(--muted);line-height:1.9">该标段来自公开公告采集或外部导入：没有历史投标名单、报价与中标明细，系统无法计算同场重叠、行为指纹与竞争关系网络，<b>不展示推演对手</b>。<br>数据补齐后（导入含投标明细的数据）本页会自动恢复。</div></div>';
    var top = r.comps.filter(function (c) { return c.overlap > 0; }).slice(0, 7);
    return '<div class="card"><div class="card-head"><h3>竞争关系网络</h3><span class="hint">线宽 = 同场次数</span></div>' +
      '<div class="card-pad net-wrap">' + networkSVG(S.companyId, top) +
      '<div class="net-legend"><span><i style="background:#A83229"></i>高异常指数</span><span><i style="background:#A9761F"></i>行为可疑</span><span><i style="background:var(--ink-3)"></i>正常</span><span><i style="background:var(--green)"></i>与本企业同场</span></div>' +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>对手行为指纹</h3><span class="hint">重叠率 = 同场次数 / 本企业参投次数</span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>企业</th><th class="num">同场</th><th class="num">重叠率</th><th>下浮率区间</th><th class="num">胜率</th><th class="num">异常</th><th></th></tr></thead><tbody>' +
      r.comps.slice(0, 8).map(function (c) {
        var fp = A.fingerprint(c.id);
        return '<tr><td>' + coLink(c.id, c.company.name) + '</td>' +
          '<td class="num">' + c.overlap + '</td>' +
          '<td class="num">' + pct(c.overlap / Math.max(1, A.fingerprint(S.companyId).n)) + '</td>' +
          '<td class="num">' + fp.minDisc + '% – ' + fp.maxDisc + '% <span style="color:#93A1AE;font-size:11px">均 ' + fp.avgDisc + '%</span></td>' +
          '<td class="num">' + pct(c.winRate) + '</td>' +
          '<td class="num" style="color:' + (c.abnormal >= 55 ? '#A83229' : c.abnormal >= 35 ? '#A9761F' : 'var(--muted)') + '">' + c.abnormal + '</td>' +
          '<td><a class="check-src" href="#/company/' + c.id + '">画像</a></td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>算法说明</h3></div><div class="card-pad" style="font-size:12.5px;color:var(--ink-3);line-height:1.9">' +
      '竞对不从“行业里还有谁”主观列举，而是从历史投标大名单中计算：同一标段、同一采购人、相邻时间段内，反复与本企业同时出现在投标人名单中的企业即为真实竞争对手。同场频次越高，竞争关系越紧密。' +
      '本页所有数字均由投标明细实时汇总，点击企业可查看其完整行为指纹。</div></div>';
  }

  function qualifyTab(p, q) {
    var gaps = q.items.filter(function (i) { return !i.pass; });
    var pctv = Math.round(q.passed / q.total * 100);
    return '<div class="card"><div class="card-head"><h3>' + (p.imported ? '资格审查 · 行业模板参考（非原文结论）' : '资格自测（按结构化条件逐项比对）') + '</h3><span class="hint">比对对象：' + esc(DB.companyById[S.companyId].name) + '</span></div>' +
      '<div class="card-pad">' +
      (p.imported ? '<div style="margin-bottom:12px;padding:10px 13px;background:var(--amber-soft);border:1px solid var(--line);border-radius:8px;font-size:12px;color:var(--amber);line-height:1.7">' +
        '<b>注意：</b>该标段为外部' + (p.real ? '采集' : '导入') + '标讯，系统只拿到了公告标题与基础字段，下面的资格条件是按「' + esc(p.industry) + '」行业通用模板推断的，<b>不是该公告的真实条款</b>。请以原文与招标文件为准。</div>' : '') +
      '<div class="score-strip">' +
      '<div><div class="lbl">资格匹配度</div><div class="big">' + pctv + '%</div></div>' +
      '<div style="flex:1"><div class="bar-track" style="height:8px"><div class="bar-fill" style="width:' + pctv + '%;background:' + (gaps.length ? '#A9761F' : 'var(--green)') + '"></div></div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:7px">已比对 <b>' + q.total + '</b> 项硬性条件，通过 <b style="color:var(--green)">' + q.passed + '</b> 项' + (gaps.length ? '，缺口 <b style="color:#A83229">' + gaps.length + '</b> 项' : '') + '</div></div></div>' +
      q.items.map(function (it) {
        return '<div class="check-item ' + (it.pass ? 'ok' : 'ng') + '">' +
          '<span class="ck-ico ' + (it.pass ? 'ok' : 'ng') + '">' + (it.pass ? '✓' : '!') + '</span>' +
          '<div class="check-body"><div class="check-need">' + esc(it.need) + '</div>' +
          '<div class="check-note">' + esc(it.note) + '</div></div>' +
          '<button class="check-src" data-act="doc" data-id="' + p.id + '" data-clause="' + it.clause + '">原文 P' + ((p.clauses.filter(function (c) { return c.id === it.clause; })[0] || {}).page || 2) + '</button>' +
          '</div>';
      }).join('') +
      (!p.imported && gaps.length ? '<div style="margin-top:12px;padding:12px 14px;background:var(--red-soft);border:1px solid var(--line);border-radius:9px;font-size:12.5px;color:#7A2A22;line-height:1.8">' +
        '<b>结论：</b>存在 ' + gaps.length + ' 项资格缺口，若直接投标将触发废标条款（第五章 5.4 第 3 项）。建议：' +
        (gaps.some(function (g) { return g.k === '人员'; }) ? '与具备一级建造师的企业组建联合体；' : '') +
        (gaps.some(function (g) { return g.k === '财务'; }) ? '以母公司财务报表或银行授信补充证明；' : '') +
        (gaps.some(function (g) { return g.k === '资质'; }) ? '补充生产厂家授权或专业分包资质；' : '') + '或在澄清期内就相关条款提出书面质疑。</div>' : '') +
      '</div></div>';
  }

  function sourceTab(p) {
    return '<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>信息源与去重</h3><span class="hint">同一标段多平台同步时按项目编号归一</span></div>' +
      '<div class="card-pad"><div class="chips">' + p.sources.map(function (n) {
        return '<span class="tag tag-blue">' + esc(n) + '</span>';
      }).join('') + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:10px">该标段共被 <b>' + p.sourceCount + '</b> 个平台收录，经项目编号与采购人、预算金额比对后去重为 1 条标讯。</div></div></div>' +
      '<div class="card"><div class="card-head"><h3>招标文件原文锚点</h3><span class="hint">AI 结论均可双向跳转回原文</span></div>' +
      '<div class="card-pad">' +
      '<div style="font-size:12.5px;color:var(--muted);margin-bottom:12px;line-height:1.8">下列条目为系统从 PDF 招标文件中结构化抽取的条款锚点，点击任意条款可打开原文并自动定位高亮。资格审查、报价测算中的每一个指标都绑定到具体条款，杜绝大模型自由发挥。</div>' +
      p.clauses.map(function (c) {
        return '<div class="clause" data-act="doc" data-id="' + p.id + '" data-clause="' + c.id + '">' +
          '<span class="cn">' + c.no + '</span>' +
          '<div><div class="ct"><b>' + esc(c.title) + '</b> · ' + esc(c.text.slice(0, 62)) + '…</div>' +
          '<div class="cp">原文第 ' + c.page + ' 页</div></div></div>';
      }).join('') +
      '</div></div>';
  }

  function riskTab(p, buyer, r) {
    if (!buyer || buyer.unknown) {
      return '<div class="card"><div class="card-head"><h3>采购方回款与履约画像</h3><span class="hint">' + esc(p.buyerName || '采购人未载明') + '</span></div>' +
        '<div class="card-pad" style="font-size:12.5px;color:var(--muted);line-height:1.9">该采购方暂无历史合同、付款与涉诉数据，系统不生成资金集中度、付款周期、验收周期等指标，也不做补值。<br>数据接入后本页会自动补全。</div></div>';
    }
    var bAwards = A.buyerAwards(p.buyerName);
    var suppliers = {};
    bAwards.forEach(function (x) { suppliers[x.bid.companyId] = (suppliers[x.bid.companyId] || 0) + x.bid.price; });
    var sup = Object.keys(suppliers).map(function (k) { return { id: k, v: suppliers[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var totalAmt = sup.reduce(function (s, x) { return s + x.v; }, 0) || 1;

    return '<div class="card"><div class="card-head"><h3>采购方回款与履约画像</h3><span class="hint">' + esc(buyer ? buyer.name : p.buyerName) + '</span></div>' +
      '<div class="card-pad">' +
      '<div class="risk-row"><span class="rk">资金集中度</span><span class="rv" style="color:' + (buyer.topShare >= 0.7 ? '#A83229' : buyer.topShare >= 0.5 ? '#A9761F' : 'var(--green)') + '">近 3 年 ' + Math.round(buyer.topShare * 100) + '% 合同额流向 ' + esc(coName(buyer.topSupplier)) + '</span><div class="risk-meter"><i style="width:' + (buyer.topShare * 100) + '%;background:' + LIGHT[buyer.topShare >= 0.7 ? 'red' : buyer.topShare >= 0.5 ? 'amber' : 'green'].color + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">平均付款周期</span><span class="rv">' + buyer.payDelay + ' 天 <span style="color:#93A1AE">（合同约定 30 天）</span></span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.payDelay / 2.2) + '%;background:' + (buyer.payDelay > 120 ? '#A83229' : '#A9761F') + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">验收结算周期</span><span class="rv">' + buyer.acceptDays + ' 天 <span style="color:#93A1AE">（中标公告→履约验收公告）</span></span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.acceptDays / 1.9) + '%;background:#A9761F"></i></div></div>' +
      '<div class="risk-row"><span class="rk">司法纠纷</span><span class="rv">涉买卖合同/建设工程施工合同纠纷被诉 ' + buyer.disputes + ' 件，标的合计 ' + n(buyer.disputeAmount) + ' 万元</span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.disputes * 8) + '%;background:' + (buyer.disputes > 6 ? '#A83229' : 'var(--green)') + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">历史招标</span><span class="rv">近 3 年共 ' + buyer.histAwards + ' 个标段，累计合同额约 ' + money(buyer.contract3y) + '</span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.histAwards) + '%;background:#2A527A"></i></div></div>' +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>供应商集中度</h3><span class="hint">按累计中标金额</span></div><div class="card-pad">' +
      (sup.length ? barRows(sup.slice(0, 4).map(function (x) {
        return { label: coName(x.id), value: x.v, text: pct(x.v / totalAmt) };
      }), '#A9761F', totalAmt) : '<div class="empty" style="padding:20px">该采购方无已公示的中标记录</div>') +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>匿名同行履约评价</h3><span class="hint">实名供应商脱敏后开放</span></div><div class="card-pad">' +
      buyer.reviews.map(function (rv) {
        return '<div class="review"><div class="rh"><span class="stars">' + '★'.repeat(rv.stars) + '☆'.repeat(5 - rv.stars) + '</span><span>' + esc(rv.by) + '</span></div>' +
          '<div class="rt">' + esc(rv.text) + '</div></div>';
      }).join('') + '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>该采购方近期中标记录</h3></div><div class="card-pad" style="padding:0 0 6px">' +
      (bAwards.length ? '<table class="table"><thead><tr><th>标段</th><th>中标人</th><th class="num">金额</th><th>日期</th></tr></thead><tbody>' +
        bAwards.slice(0, 5).map(function (x) {
          return '<tr><td style="max-width:280px">' + esc(x.project.title) + '</td><td>' + coLink(x.bid.companyId, coName(x.bid.companyId)) + '</td>' +
            '<td class="num">' + n(x.bid.price) + ' 万</td><td class="num" style="color:#93A1AE">' + x.project.deadline + '</td></tr>';
        }).join('') + '</tbody></table>' : '<div class="empty" style="padding:24px">暂无记录</div>') +
      '</div></div>';
  }

  function buyerMini(b) {
    if (!b) return '';
    function row(k, v, color) {
      return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0"><span style="color:var(--muted)">' + k + '</span>' +
        '<span class="num" style="font-weight:600;color:' + (color || 'var(--ink-2)') + '">' + v + '</span></div>';
    }
    return row('资金集中度', Math.round(b.topShare * 100) + '%', b.topShare >= 0.7 ? '#A83229' : b.topShare >= 0.5 ? '#A9761F' : 'var(--green)') +
      row('历史招标', b.histAwards + ' 个标段') +
      row('平均付款周期', b.payDelay + ' 天', b.payDelay > 120 ? '#A83229' : 'var(--ink-2)') +
      row('司法纠纷', b.disputes + ' 件', b.disputes > 6 ? '#A83229' : 'var(--ink-2)');
  }

  function sidePanel(p, r, q) {
    var L = LIGHT[r.light];
    if (r.abstain) {
      return '<div class="card"><div class="card-head"><h3>决策速览</h3><span class="hint">数据不足</span></div>' +
        '<div class="card-pad">' +
        '<div style="font-family:var(--serif);font-size:17px;font-weight:700;color:' + LIGHT.unknown.color + '">数据不足，暂不判断</div>' +
        '<div style="font-size:12px;color:var(--muted);line-height:1.9;margin-top:8px">' + esc(r.abstainReason) + '</div>' +
        '<button class="btn btn-green" style="width:100%;margin-top:14px" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '★ 已加入关注' : '☆ 加入关注并推送开标提醒') + '</button>' +
        '</div></div>';
    }
    var pctv = Math.round(q.passed / q.total * 100);
    return '<div class="card"><div class="card-head"><h3>决策速览</h3><span class="hint">' + L.label + '</span></div>' +
      '<div class="card-pad">' +
      '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">' +
      '<div class="gauge" style="width:78px;height:78px">' + gaugeSVG(r.score, L.color).replace('viewBox="0 0 106 106"', 'viewBox="0 0 106 106"') +
      '<div class="gv"><b style="font-size:19px;color:' + L.color + '">' + r.score + '</b></div></div>' +
      '<div><div style="font-family:var(--serif);font-size:17px;font-weight:700;color:' + L.color + '">' + r.label + '</div>' +
      '<div style="font-size:11.5px;color:var(--muted)">胜率灯 · 满分 100</div></div></div>' +
      r.factors.slice(0, 3).map(function (f) {
        return '<div style="display:flex;gap:8px;font-size:12px;padding:5px 0;color:var(--ink-3)"><span class="num" style="width:34px;text-align:right;color:' + (f.d < 0 ? '#A83229' : 'var(--green)') + '">' + (f.d > 0 ? '+' : '') + f.d + '</span><span>' + esc(f.t) + '</span></div>';
      }).join('') +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      '<div class="fg-title" style="font-size:11px;color:#93A1AE;letter-spacing:.1em;margin-bottom:8px">采购方画像</div>' +
      buyerMini(p.buyer) +
      '<a class="check-src" data-act="tab" data-v="risk" style="display:inline-block;margin-top:8px">查看履约与回款风险 →</a>' +
      '</div>' +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      '<div class="fg-title" style="font-size:11px;color:#93A1AE;letter-spacing:.1em;margin-bottom:6px">资格自测</div>' +
      '<div style="display:flex;align-items:center;gap:8px"><div class="bar-track" style="flex:1"><div class="bar-fill" style="width:' + pctv + '%;background:' + (q.passed === q.total ? 'var(--green)' : '#A9761F') + '"></div></div>' +
      '<span class="num" style="font-size:12px">' + q.passed + '/' + q.total + '</span></div>' +
      '<a class="check-src" data-act="tab" data-v="qualify" style="display:inline-block;margin-top:8px">查看逐项比对 →</a>' +
      '</div>' +
      '<button class="btn btn-green" style="width:100%;margin-top:14px" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '★ 已加入关注' : '☆ 加入关注并推送开标提醒') + '</button>' +
      '</div></div>';
  }

  /* ---------------------------------------------------------- 企业画像 */
  function halfYearPoints(cid) {
    var awards = A.awardsOf(cid);
    var myProjects = awards.map(function (a) { return DB.projectById(a.projectId); }).filter(Boolean);
    setPageSources(myProjects.length ? myProjects : DB.projects);
    var bins = [];
    for (var y = 2024; y <= 2026; y++) {
      bins.push({ label: y + ' H1', from: y + '-01-01', to: y + '-06-30' });
      bins.push({ label: y + ' H2', from: y + '-07-01', to: y + '-12-31' });
    }
    return bins.map(function (b) {
      var v = awards.filter(function (a) { return a.date >= b.from && a.date <= b.to; })
        .reduce(function (s, a) { return s + a.amount; }, 0);
      return { label: b.label, value: v };
    });
  }

  function regionBreakdown(cid) {
    var awards = A.awardsOf(cid);
    var map = {};
    awards.forEach(function (a) {
      var prov = a.region.slice(0, 3);
      map[prov] = (map[prov] || 0) + a.amount;
    });
    var arr = Object.keys(map).map(function (k) { return { label: k, value: map[k] }; })
      .sort(function (a, b) { return b.value - a.value; });
    return arr.map(function (x) { return { label: x.label, value: x.value, text: money(x.value) }; });
  }

  function renderCompany(id) {
    var cid = id || S.companyId;
    var c = DB.companyById[cid];
    if (!c) { location.hash = '#/company/' + S.companyId; return; }
    var isMe = cid === S.companyId;
    var awards = A.awardsOf(cid);
    var fp = A.fingerprint(cid);
    var abn = A.abnormalScore(cid);
    var fin = A.finOf(cid);
    var totalAmt = awards.reduce(function (s, a) { return s + a.amount; }, 0);
    var king = awards.slice().sort(function (a, b) { return b.amount - a.amount; })[0];
    var others = DB.companies.filter(function (x) { return x.id !== cid; })
      .map(function (x) {
        return { company: x, overlap: A.overlap(x.id, cid).count, winRate: A.fingerprint(x.id).winRate, abnormal: A.abnormalScore(x.id) };
      }).filter(function (x) { return x.overlap > 0; })
      .sort(function (a, b) { return b.overlap - a.overlap; });
    var discVals = A.bidHistory(cid).map(function (b) { return b.discount; });

    var buyerMap = {};
    awards.forEach(function (a) {
      var p = DB.projectById(a.projectId);
      if (!p) return;
      buyerMap[p.buyerName] = (buyerMap[p.buyerName] || 0) + a.amount;
    });
    var buyersTop = Object.keys(buyerMap).map(function (k) { return { label: k, value: buyerMap[k], text: money(buyerMap[k]) }; })
      .sort(function (a, b) { return b.value - a.value; }).slice(0, 4);

    html(
      '<div class="crumbs"><a href="#/board">情报看板</a><span class="sep">/</span><span>竞争画像</span></div>' +
      '<div class="page-head"><div>' +
      '<h1 class="page-title">' + esc(c.name) + (isMe ? '<span class="tag tag-green" style="margin-left:10px;vertical-align:6px">当前身份</span>' : '') + '</h1>' +
      '<p class="page-desc">' + esc(c.city) + ' · 成立 ' + c.founded + ' · 统一社会信用代码 9133' + ('000' + cid.slice(1)).slice(-4) + 'MA' + ('0000' + cid.slice(1)).slice(-4) + 'X · ' + esc(c.contact) + '</p>' +
      '</div><div class="page-head-right">' +
      (isMe ? '' : '<button class="btn btn-ghost btn-sm" data-act="setCo" data-id="' + cid + '">切换为该企业视角</button>') +
      '<button class="btn btn-sm" data-act="switch-co">选择企业</button>' +
      '</div></div>' +

      '<div class="grid g-4">' +
      kpi('k-green', '近 3 年中标', awards.length + '<small>项</small>', '中标总额 ' + money(totalAmt)) +
      kpi('k-blue', '综合胜率', pct(fp.winRate), '共参投 ' + fp.n + ' 个标段') +
      kpi('k-amber', '报价指纹中枢', fp.avgDisc + '<small>%</small>', '区间 ' + fp.minDisc + '% – ' + fp.maxDisc + '%') +
      kpi('k-red', '行为异常指数', abn + '<small>/100</small>', abn >= 55 ? '疑似专业陪跑特征' : abn >= 35 ? '存在部分异常信号' : '行为特征正常') +
      '</div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>真实履约实力 · 中标金额走势</h3><span class="hint">用合同代替注册资本</span></div>' +
      '<div class="card-pad">' + (totalAmt > 0 ? trendSVG(halfYearPoints(cid)) : '<div class="empty" style="padding:40px 20px">该企业在近 3 年内无中标记录<br><span style="font-size:12px">资格齐全但从不中标 —— 这正是需要警惕的陪跑信号</span></div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>中标区域分布</h3><span class="hint">按累计中标金额</span></div><div class="card-pad">' +
      (regionBreakdown(cid).length ? barRows(regionBreakdown(cid).slice(0, 5), '#2A527A') : '<div class="empty" style="padding:24px">暂无中标记录</div>') +
      '<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #EDF0F2">' +
      '<div class="kpi-label" style="margin-bottom:6px">标王项目</div>' +
      (king ? '<div style="font-size:13px;line-height:1.6">' + esc(DB.projectById(king.projectId).title) + '</div>' +
        '<div style="display:flex;align-items:baseline;gap:8px;margin-top:6px"><span class="num" style="font-family:var(--serif);font-size:20px;font-weight:700">' + n(king.amount) + '</span><span style="font-size:11.5px;color:var(--muted)">万元 · ' + king.date + '</span></div>' : '<div style="font-size:12.5px;color:#93A1AE">暂无中标记录</div>') +
      '</div></div></div>' +
      '</div></div>' +

      '<div class="section"><div class="card"><div class="card-head"><h3>投标行为指纹</h3><span class="hint">挖掘“怎么投”的习惯，工商信息无法提供</span></div>' +
      '<div class="card-pad"><div class="grid g-2" style="gap:26px"><div>' +
      histogramSVG(discVals) + '</div>' +
      '<div><div class="kv" style="grid-template-columns:104px minmax(0,1fr)">' +
      kv('下浮率均值', '<b>' + fp.avgDisc + '%</b>（标准差 ' + fp.sd + ' 个百分点）') +
      kv('常见区间', fp.minDisc + '% – ' + fp.maxDisc + '%') +
      kv('联合体偏好', pct(fp.consortiumRate) + ' 的标段以联合体形式投标') +
      kv('弃标 / 废标率', '<b style="color:' + (fp.abortRate > 0.15 ? '#A83229' : 'var(--ink-2)') + '">' + pct(fp.abortRate) + '</b>') +
      kv('复投胜率', '对同一采购人复投 ' + Math.max(1, Math.round(fp.n / 12)) + ' 次，胜率 ' + pct(fp.winRate) + '') +
      '</div></div></div></div></div></div>' +

      '<div class="section"><div class="card"><div class="card-head"><h3>近 5 年财报 · 财务健康度 ' + (fin ? fin.score : '—') + ' 分</h3>' +
      '<span class="hint">营收增速 / 净利率 / 负债率 / 现金流 / 应收周转 五项加权</span></div>' +
      '<div class="card-pad" style="padding:0 0 10px"><table class="table"><thead><tr><th>年度</th><th class="num">营业收入</th><th class="num">净利润</th><th class="num">净利率</th><th class="num">资产负债率</th><th class="num">经营现金流</th><th class="num">应收账款</th></tr></thead><tbody>' +
      (fin ? fin.rows.map(function (r2) {
        return '<tr><td>' + r2.year + '</td><td class="num">' + n(r2.rev) + ' 万</td><td class="num">' + n(r2.np) + ' 万</td>' +
          '<td class="num">' + (r2.np / r2.rev * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (r2.liab / r2.assets * 100).toFixed(0) + '%</td>' +
          '<td class="num">' + n(r2.ocf) + ' 万</td><td class="num">' + n(r2.ar) + ' 万</td></tr>';
      }).join('') : '') + '</tbody></table></div>' +
      '<div class="card-pad" style="padding-top:0"><div style="padding:12px 14px;background:var(--bg-2);border:1px solid var(--line);border-radius:9px;font-size:12.5px;color:var(--ink-3);line-height:1.85">' +
      '<b style="color:var(--green)">AI 财务摘要</b>　' + esc(A.finSummary(cid)) + '</div></div></div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>竞争关系网络</h3><span class="hint">同场次数越多，线越粗</span></div>' +
      '<div class="card-pad">' + (others.length ? networkSVG(cid, others.slice(0, 7)) : '<div class="empty" style="padding:30px">暂无同场记录</div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>核心竞争圈</h3><span class="hint">按重叠率排序</span></div><div class="card-pad" style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>企业</th><th class="num">同场</th><th class="num">重叠率</th><th class="num">胜率</th><th class="num">均价</th></tr></thead><tbody>' +
      others.slice(0, 6).map(function (o) {
        return '<tr><td>' + coLink(o.company.id, o.company.name) + '</td><td class="num">' + o.overlap + '</td>' +
          '<td class="num">' + pct(o.overlap / Math.max(1, fp.n)) + '</td><td class="num">' + pct(o.winRate) + '</td>' +
          '<td class="num">' + A.fingerprint(o.company.id).avgDisc + '%</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '</div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>客户（采购方）生态</h3><span class="hint">真实合同关系，非工商关联</span></div><div class="card-pad">' +
      (buyersTop.length ? barRows(buyersTop, 'var(--green)') : '<div class="empty" style="padding:24px">暂无中标记录</div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>中标明细</h3><span class="hint">近 3 年</span></div><div class="card-pad" style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>标段</th><th class="num">金额</th><th>日期</th></tr></thead><tbody>' +
      awards.slice(0, 7).map(function (a) {
        var p = DB.projectById(a.projectId);
        return '<tr><td style="max-width:300px"><a href="#/project/' + a.projectId + '">' + esc(p ? p.title : a.projectId) + '</a></td>' +
          '<td class="num">' + n(a.amount) + ' 万</td><td class="num" style="color:#93A1AE">' + a.date + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '</div></div>'
    );
  }

  /* ---------------------------------------------------------- 文档原文 */
  function openDoc(projectId, clauseId) {
    var p = DB.projectById(projectId);
    if (!p) return;
    var target = clauseId || 'c1';
    var body = p.clauses.map(function (c) {
      var hit = c.id === target;
      return '<div class="doc-sec">' + esc(c.no + ' ' + c.title) + (hit ? '<span class="doc-flag">已定位</span>' : '') + '</div>' +
        '<p class="' + (hit ? 'hl' : '') + '">' + esc(c.text) + '</p>';
    }).join('');
    var page = (p.clauses.filter(function (c) { return c.id === target; })[0] || { page: 1 }).page;

    openModal(
      '<div class="modal-head"><h3>招标文件原文 · ' + esc(p.title.slice(0, 22)) + '</h3>' +
      '<button class="modal-close" data-act="close-modal">✕</button></div>' +
      '<div class="modal-body"><div class="doc-paper">' +
      '<h4>' + esc(p.title) + '</h4>' +
      '<div class="doc-sub">项目编号 ' + p.code + ' · 招标人 ' + esc(p.buyerName) + ' · 原文第 ' + page + ' 页</div>' +
      body + '</div></div>' +
      '<div class="modal-foot"><span style="margin-right:auto;font-size:11.5px;color:#93A1AE">演示数据：原文段落由招标文件结构化抽取生成</span>' +
      '<button class="btn btn-ghost" data-act="close-modal">关闭</button>' +
      '<a class="btn btn-green" href="#/project/' + p.id + '" data-act="close-modal">返回项目</a></div>'
    );
    setTimeout(function () {
      var hl = $('.doc-paper .hl');
      if (hl) hl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
  }

  function openModal(inner) {
    var root = $('#modalRoot');
    root.innerHTML = '<div class="modal-mask" data-act="close-modal"></div><div class="modal">' + inner + '</div>';
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    var root = $('#modalRoot');
    root.classList.remove('on');
    root.innerHTML = '';
    document.body.style.overflow = '';
  }

  function coPickListHTML(q) {
    var list = DB.companies.slice().sort(function (a, b) { return b.awards.length - a.awards.length; });
    if (q && q.trim()) {
      var k = q.trim().toLowerCase();
      list = list.filter(function (c) { return (c.name + c.short + (c.city || '') + (c.id || '')).toLowerCase().indexOf(k) >= 0; });
    }
    if (!list.length) return '<div class="empty" style="padding:24px">没有匹配的企业，换个关键词试试</div>';
    return list.map(function (c) {
      return '<div class="co-pick ' + (c.id === S.companyId ? 'on' : '') + '" data-act="setCo" data-id="' + c.id + '">' +
        '<span class="av">' + esc(c.short.slice(0, 2)) + '</span>' +
        '<div style="flex:1;min-width:0"><div class="nm">' + esc(c.name) + '</div><div class="sb">' + esc(c.city) + ' · 中标 ' + c.awards.length + ' 项 · 胜率 ' + pct(A.fingerprint(c.id).winRate) + '</div></div>' +
        (c.id === S.companyId ? '<span class="tag tag-green">当前</span>' : '') + '</div>';
    }).join('');
  }

  function openCompanyPicker() {
    openModal(
      '<div class="modal-head"><h3>切换演示身份</h3><button class="modal-close" data-act="close-modal">✕</button></div>' +
      '<div class="modal-body" style="max-height:66vh"><div style="font-size:12.5px;color:var(--muted);margin-bottom:12px;line-height:1.8">切换后，全站标讯的胜率灯、资格自测、竞争圈都会以该企业视角重新计算——这正是本平台“场景嵌入式背调”的核心。</div>' +
      '<input class="input" id="coSearch" placeholder="搜索企业：名称 / 简称 / 城市" autocomplete="off" style="margin-bottom:12px" />' +
      '<div id="coPickList">' + coPickListHTML('') + '</div></div>'
    );
  }

  /* ---------------------------------------------------------- 标讯导入 */
  var IMP_COLS = [
    { key: 'title', words: ['项目名称', '标讯标题', '公告标题', '标题', '名称'] },
    { key: 'code', words: ['项目编号', '招标编号', '标段编号', '编号'] },
    { key: 'buyer', words: ['采购人', '招标人', '采购单位', '招标单位', '建设单位', '采购方'] },
    { key: 'budget', words: ['预算', '控制价', '限价', '投资额', '金额'] },
    { key: 'publishDate', words: ['发布', '公告时间'] },
    { key: 'deadline', words: ['开标', '截止'] },
    { key: 'region', words: ['地区', '区域', '行政区', '地点'] },
    { key: 'province', words: ['省份', '省'] },
    { key: 'city', words: ['城市', '市'] },
    { key: 'county', words: ['区县', '县区', '区', '县'] },
    { key: 'town', words: ['乡镇', '街道', '镇', '乡'] },
    { key: 'industry', words: ['行业', '类别'] },
    { key: 'agent', words: ['代理'] },
    { key: 'source', words: ['来源', '平台', '网站'] }
  ];

  var IMP_SAMPLE = '项目名称,项目编号,采购人,预算,开标时间,省,市,区县,乡镇,行业,来源\n' +
    '桐庐县分水镇卫生院医疗设备采购项目,RT-2026-001,桐庐县分水镇卫生院,860,2026-12-18,浙江省,杭州市,桐庐县,分水镇,医疗器械,中国政府采购网\n' +
    '杭州市临安区於潜镇农村生活污水治理工程,RT-2026-002,杭州市临安区於潜镇人民政府,2360,2026-12-25,浙江省,杭州市,临安区,於潜镇,环保水务,全国公共资源交易平台';

  function parseTable(text) {
    text = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!text) return [];
    var delim = text.indexOf('\t') >= 0 ? '\t' : ',';
    var rows = [], cur = [], field = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i++; } else q = false;
        } else field += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { cur.push(field); field = ''; }
      else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
      else field += ch;
    }
    cur.push(field); rows.push(cur);
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function mapRows(table) {
    if (!table.length) return { rows: [], mapped: 0 };
    var header = table[0], colMap = {}, hits = 0;
    header.forEach(function (h, i) {
      var cell = String(h).replace(/\s/g, '');
      for (var k = 0; k < IMP_COLS.length; k++) {
        var col = IMP_COLS[k];
        if (colMap[col.key] != null) continue;
        for (var w = 0; w < col.words.length; w++) {
          if (cell.indexOf(col.words[w]) >= 0) { colMap[col.key] = i; hits++; return; }
        }
      }
    });
    var hasHeader = hits >= 2;
    if (!hasHeader) colMap = { title: 0, buyer: 1, budget: 2, deadline: 3, region: 4 };
    var out = [];
    for (var r = hasHeader ? 1 : 0; r < table.length; r++) {
      var cells = table[r], row = {};
      Object.keys(colMap).forEach(function (k) { row[k] = String(cells[colMap[k]] == null ? '' : cells[colMap[k]]).trim(); });
      if (row.title) out.push(row);
    }
    return { rows: out, mapped: hits };
  }

  var impTextCache = '';

  function openImport() {
    openModal(
      '<div class="modal-head"><h3>导入真实标讯</h3><button class="modal-close" data-act="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<div style="font-size:12.5px;color:var(--ink-3);line-height:1.9;margin-bottom:12px">' +
      '<b>用法</b>：把从招标平台导出的表格<b>整块复制粘贴</b>进来（Excel 直接复制即可，支持制表符），或上传 <code>.csv</code> / <code>.txt</code>。' +
      '第一行保留表头，至少需要「项目名称」，建议包含：项目编号、采购人、预算（万元）、开标时间、省 / 市 / 区县 / 乡镇、行业、来源平台。' +
      '缺少的地区会自动在行政树中创建分支；重复项目按「项目编号 + 名称」自动去重。</div>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">' +
      '<input type="file" id="impFile" accept=".csv,.txt" style="font-size:12px;color:var(--ink-3)">' +
      '<button class="btn btn-ghost btn-sm" data-act="impSample">填入示例数据</button>' +
      '<span style="font-size:11.5px;color:#93A1AE">.xlsx 请先另存为 CSV，或直接在 Excel 里选中区域复制</span>' +
      '</div>' +
      '<textarea id="impText" class="input" style="height:230px;font-family:var(--mono);font-size:12px;padding:10px;line-height:1.7;resize:vertical" placeholder="项目名称,项目编号,采购人,预算,开标时间,省,市,区县,乡镇,行业,来源"></textarea>' +
      '<div id="impMsg" style="font-size:12px;margin-top:8px;color:var(--muted)"></div>' +
      '</div>' +
      '<div class="modal-foot"><span style="margin-right:auto;font-size:11.5px;color:#93A1AE">导入后立即并入检索、资格审查与胜率推演</span>' +
      '<button class="btn btn-ghost" data-act="close-modal">取消</button>' +
      '<button class="btn btn-green" data-act="doImport">开始导入</button></div>'
    );
  }

  function doImport() {
    var ta = $('#impText');
    var text = ta ? ta.value : '';
    var table = parseTable(text);
    if (!table.length) {
      $('#impMsg').textContent = '没有解析到任何数据，请先粘贴表格内容';
      return;
    }
    var mapped = mapRows(table);
    if (!mapped.rows.length) {
      $('#impMsg').textContent = '未识别到「项目名称」列，请检查表头（第一行需要列名）';
      return;
    }
    var res = DB.api.importProjects(mapped.rows);

    buildRegionCount();
    gngCache = {}; qualCache = {}; compCache = {}; fpCache = {};
    A.fingerprint = function (id) { return fpCache[id] || (fpCache[id] = rawFp(id)); };

    DB.projects.filter(function (p) { return p.imported; }).slice(-res.added).forEach(function (p) {
      var r = DB.regionById[p.regionId];
      while (r) { S.openRegions[r.id] = true; r = r.parentId ? DB.regionById[r.parentId] : null; }
    });

    closeModal();
    toast('已导入 ' + res.added + ' 条' + (res.dup ? '，去重跳过 ' + res.dup + ' 条' : '') + (res.bad ? '，' + res.bad + ' 条无效' : ''), 'ok');
    S.q = ''; S.excl = ''; S.regionId = null; S.limit = 60;
    if (parseHash().path === 'search') renderSearch();
    else location.hash = '#/search';
  }

  function openImportFromFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var ta = $('#impText');
      if (ta) ta.value = String(reader.result || '');
      var msg = $('#impMsg');
      if (msg) msg.textContent = '已读取文件：' + file.name + '，点击「开始导入」';
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------------------------------------------------- 路由 */
  function html(s) {
    var srcLine = '';
    if (pageSources && pageSources.length) {
      var total = pageSources.reduce(function (a, b) { return a + b.count; }, 0);
      srcLine = '　|　数据来源（' + pageSources.length + ' 个平台 · ' + n(total) + ' 条）：' +
        pageSources.map(function (x) { return x.name + '(' + x.count + ')'; }).join('、');
    }
    $('#app').innerHTML = s +
      '<div class="app-foot">标局 · 演示原型　|　构建 ' + BUILD + srcLine +
      '　|　带「真实抓取」标签的标讯来自中国政府采购网与湖北省公共资源交易平台公开页面（' + (realCount || 0) + ' 条' + (realLatest ? '，最新 ' + realLatest : '') + '），其余为合成样例数据。</div>';
  }

  /* 当前页面展示的数据所涉及的来源，用于页脚汇总 */
  var pageSources = [];
  function setPageSources(projects) {
    var map = {};
    projects.forEach(function (p) {
      (p.sources || [p.source]).forEach(function (s) { map[s] = (map[s] || 0) + 1; });
    });
    pageSources = Object.keys(map).map(function (k) { return { name: k, count: map[k] }; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  var REC_SEED = (Date.now() % 100000) + 1;
  function tieKey(p) {
    var h = 2166136261, str = p.id + '|' + REC_SEED;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }


  /* ---------------------------------------------------------- 条款审查（阶段 2） */
  function renderClauses() {
    var D = window.CLAUSE_DATA;
    if (!D) { html('<div class="empty">条款审查数据未加载</div>'); return; }
    var m = D.meta;
    var order = ['资质', '业绩', '财务', '人员', '联合体', '否决项'];
    var maxT = Math.max.apply(null, order.map(function (t) { return D.byType[t] || 0; }));
    var evalRows = (D.eval || []).map(function (e) {
      return '<tr><td>' + e.scheme + '</td><td class="num">' + e.type_accuracy + '</td><td class="num">' + e.macro_f1 + '</td><td class="num">' + e.veto_recall + '</td><td class="num">' + e.evidence_substring_rate + '</td><td class="num">' + e.no_evidence_rate + '</td><td class="num">' + e.rule_valid_rate + '</td></tr>';
    }).join('');
    var scRows = order.length ? ['A', 'B', 'C'].map(function (k) {
      var x = D.scenario[k] || {};
      return '<tr><td>' + k + '</td><td class="num">' + (x.scenario_evals || '-') + '</td><td class="num">' + (x.agree == null ? '-' : x.agree) + '</td><td class="num">' + (x.fp_pass_rate == null ? '-' : x.fp_pass_rate) + '</td><td class="num">' + (x.fn_rate == null ? '-' : x.fn_rate) + '</td></tr>';
    }).join('') : '';
    var samples = (D.samples || []).map(function (s, i) {
      return '<div class="card" style="margin-top:12px"><div class="card-head"><h3>' + esc((s.doc || '').slice(0, 44) || ('条款 ' + s.clause_id)) + '</h3>' +
        '<span class="hint">第 ' + s.page + ' 页 · ' + esc(s.type) + ' · 置信 ' + s.confidence + '</span></div>' +
        '<div class="card-pad"><div style="font-size:12.5px;line-height:1.8;color:var(--ink-2)">' + esc(s.quote) + '</div>' +
        '<pre style="margin-top:8px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:11.5px;overflow:auto">' + esc(JSON.stringify(s.rule)) + '</pre>' +
        '<div style="font-size:11px;color:#93A1AE">证据：第 ' + s.page + ' 页 · ' + esc(s.clause_id) + '</div></div></div>';
    }).join('');

    html(
      '<div class="page-head"><div><h1 class="page-title">条款审查<span class="accent"> · </span>招标文件 → 可执行规则</h1>' +
      '<p class="page-desc">阶段 2 · 中国政府采购网公开附件 ' + m.files + ' 个 → 解析 ' + m.parsed + ' 份文档、' + m.pages + ' 页、' + n(m.chars) + ' 字 · 规则版预标注，未经人工双轮标注</p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">阶段 2 · 证据链</span></div></div>' +

      '<div class="grid g-4">' +
      kpi('k-blue', '解析文档', m.parsed + '<small>份</small>', m.files + ' 个附件 · ' + m.pages + ' 页') +
      kpi('k-amber', '候选条款', n(m.clauses) + '<small>条</small>', '六类：资质/业绩/财务/人员/联合体/否决项') +
      kpi('k-green', '抽取规则', m.rules + '<small>条</small>', '带页码+原文片段证据') +
      kpi('k-red', 'AI 复核金标', m.gold + '<small>条</small>', 'deepseek 预标注 + 规则校验复核') +
      '</div>' +

      '<div class="grid g-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>条款类型分布</h3><span class="hint">规则版切分 · ' + n(m.clauses) + ' 条</span></div><div class="card-pad">' +
      order.map(function (t) {
        var v = D.byType[t] || 0;
        return '<div style="display:flex;align-items:center;gap:10px;padding:5px 0"><span style="width:52px;font-size:12px">' + t + '</span>' +
          '<div class="bar-track" style="flex:1"><div class="bar-fill" style="width:' + (v / maxT * 100) + '%;background:#2A527A"></div></div><span class="num" style="width:48px;text-align:right;font-size:12px">' + v + '</span></div>';
      }).join('') + '</div></div>' +

      '<div class="card"><div class="card-head"><h3>三方案对照（qwen-plus）</h3><span class="hint">金标 223 条 · AI 预标注+规则复核（非人工）</span></div><div class="card-pad">' +
      '<table class="table"><thead><tr><th>方案</th><th class="num">类型准确率</th><th class="num">宏 F1</th><th class="num">否决召回</th><th class="num">证据子串率</th><th class="num">无证据率</th><th class="num">规则合法率</th></tr></thead><tbody>' + evalRows + '</tbody></table>' +
      '<div style="font-size:11.5px;color:#93A1AE;margin-top:8px;line-height:1.8">A 纯 LLM · B 检索增强(RAG) · C RAG+规则校验。准确率与宏 F1 对 AI 复核金标；三方案类型准确率差异不显著（McNemar p=1.0）。</div></div></div>' +
      '</div>' +

      '<div class="card" style="margin-top:16px"><div class="card-head"><h3>资格场景模拟 · 误判为通过率（近似）</h3><span class="hint">46 条金标规则 · 合成资格上下文</span></div><div class="card-pad">' +
      '<table class="table"><thead><tr><th>方案</th><th class="num">场景数</th><th class="num">一致率</th><th class="num">误判为通过率</th><th class="num">误判为不通过率</th></tr></thead><tbody>' + scRows + '</tbody></table>' +
      '<div style="font-size:11.5px;color:#93A1AE;margin-top:8px;line-height:1.8">误判为通过率：金标判"不满足"的场景中，方案却判"通过"的比例。场景由 gold DSL 规则生成，非真实企业资质档案。</div></div></div>' +

      '<div class="section" style="margin-top:18px"><div class="section-head"><h2>规则与证据示例</h2><span class="hint" style="font-size:12px;color:#93A1AE">摘自 data/clauses/rules_v1.json · 共 ' + m.rules + ' 条</span></div>' +
      samples +
      '</div>' +
      '<div class="app-foot" style="margin-top:20px">说明：本页数据来自阶段 2 的规则版抽取（pdfplumber 解析 → 关键词切分 → DSL 规则），不是人工金标结论；"AI 复核金标" 为 deepseek 预标注加规则校验的结果。</div>'
    );
  }


  /* ---------------------------------------------------------- 中标结果（阶段 3 数据） */
  function renderAwards() {
    var D = window.AWARD_DATA;
    if (!D) { html('<div class="empty">中标结果数据未加载</div>'); return; }
    var m = D.meta, rs = D.results || [];
    var list = rs.map(function (r) {
      var bs = r.bidders || [];
      var rows = bs.map(function (b) {
        return '<tr><td>' + (b.rank == null ? '—' : b.rank) + '</td><td>' + esc(b.name) + '</td><td class="num">' + esc(b.price || '—') + '</td><td class="num">' + esc(b.score || '—') + '</td></tr>';
      }).join('');
      return '<div class="card" style="margin-top:12px"><div class="card-head"><h3>' + esc(r.title) + '</h3>' +
        '<span class="hint">' + esc(r.publishTime || '') + ' · ' + esc(r.provinceText || '') + ' · ' + esc(r.industryTypeText || '') + '</span></div>' +
        '<div class="card-pad">' + (bs.length ?
          '<table class="table"><thead><tr><th style="width:48px">排名</th><th>中标候选人 / 投标人</th><th class="num">投标报价</th><th class="num">得分</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div style="font-size:12.5px;color:#93A1AE">该条公示未抽出候选人名单</div>') +
        '<div style="margin-top:10px;font-size:11.5px;color:#93A1AE;line-height:1.9">' +
        (r.sourceUrl ? '原始公告：<a class="check-src" href="' + esc(r.sourceUrl) + '" target="_blank" rel="noopener">' + esc(r.platform || '原文链接') + '</a>' : '') +
        (r.platformUrl ? '　·　平台公示页：<a class="check-src" href="' + esc(r.platformUrl) + '" target="_blank" rel="noopener">ggzy.gov.cn</a>' : '') +
        (r.buyer ? '　·　招标人：' + esc(r.buyer) : '') + (r.code ? '　·　项目编号：' + esc(r.code) : '') +
        '</div></div></div>';
    }).join('');
    html(
      '<div class="page-head"><div><h1 class="page-title">中标结果<span class="accent"> · </span>中标候选人公示</h1>' +
      '<p class="page-desc">阶段 3 数据回流 · 全国公共资源交易平台「中标候选人公示」' + rs.length + ' 条 → 早期 qwen-plus 抽取 + 2026-12-22 规则解析 · 未经人工复核</p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">真实公开数据</span></div></div>' +
      '<div class="grid g-4">' +
      kpi('k-blue', '中标候选人公示', rs.length + '<small>条</small>', '来自全国公共资源交易平台') +
      kpi('k-amber', '抽出候选人名单', (m.with_bidders || 0) + '<small>条</small>', '每条的候选人 / 投标人') +
      kpi('k-green', '投标人记录', (m.total_bidders || 0) + '<small>条</small>', '含报价 / 得分 / 排名') +
      kpi('k-red', '不同投标人', (m.unique_names || 0) + '<small>家</small>', '按名称去重（未做实体对齐）') +
      '</div>' +
      '<div class="card" style="margin-top:16px"><div class="card-pad" style="font-size:12.5px;color:var(--ink-3);line-height:1.9">' +
      '这是目前平台里<b>唯一的真实「投标人名单 + 中标结果」数据</b>：每条公示包含全部候选人的名字、报价、综合得分与排名。' +
      '数据经大模型从网页快照中抽取，尚未人工复核；用于训练前须抽样确认。' +
      '</div></div>' +
      '<div class="section" style="margin-top:14px"><div class="section-head"><h2>候选人名单</h2><span class="hint" style="font-size:12px;color:#93A1AE">按公告发布时间倒序 · 共 ' + rs.length + ' 条</span></div>' +
      list + '</div>' +
      '<div class="app-foot" style="margin-top:20px">数据来源：全国公共资源交易平台（ggzy.gov.cn）中标候选人公示页面快照；抽取模型 qwen-plus；阶段 3 数据回流 v1。</div>'
    );
  }



  /* ---------------------------------------------------------- 登录态（演示） */
  var AUTH_KEY = 'biaoju_auth_v1';
  var RECENT_KEY = 'biaoju_recent_v1';
  var pendingTarget = null;
  var pendingLabel = '';
  var PATH_LABELS = { board: '情报看板', search: '标讯检索', company: '竞争画像', clauses: '条款审查', awards: '中标结果', project: '项目详情', import: '导入标讯' };
  var MODULE_PATHS = ['board', 'search', 'company', 'clauses', 'awards'];
  function isAuthed() { try { return localStorage.getItem(AUTH_KEY) === '1'; } catch (e) { return false; } }
  function setAuthed(v) { try { v ? localStorage.setItem(AUTH_KEY, '1') : localStorage.removeItem(AUTH_KEY); } catch (e) {} }
  function syncAuthUI() { document.body.classList.toggle('guest', !isAuthed()); }
  function getRecent() { try { var a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function pushRecent(path) {
    if (MODULE_PATHS.indexOf(path) < 0) return;
    var a = getRecent().filter(function (x) { return x.path !== path; });
    a.unshift({ path: path, label: PATH_LABELS[path] });
    if (a.length > 4) a = a.slice(0, 4);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(a)); } catch (e) {}
  }
  var lgCaptchaCode = '';
  function makeCaptchaCode() {
    var cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    var o = '';
    for (var i = 0; i < 4; i++) o += cs.charAt(Math.floor(Math.random() * cs.length));
    return o;
  }
  function drawLoginCaptcha() {
    var cv = document.getElementById('lgCaptcha'); if (!cv || !cv.getContext) return;
    lgCaptchaCode = makeCaptchaCode();
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#f7fbff'); g.addColorStop(1, '#fffaf2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var palette = ['#1d5fa8', '#a1462b', '#6a4b9c', '#0f766e', '#97670f', '#b03758', '#2d6c3a'];
    for (var i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * W, Math.random() * H, 1 + Math.random() * 3.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(60,90,120,' + (0.16 + Math.random() * 0.22) + ')';
      ctx.fill();
    }
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * W * 0.4, Math.random() * H);
      ctx.bezierCurveTo(W * 0.3, Math.random() * H, W * 0.7, Math.random() * H, W - Math.random() * W * 0.3, Math.random() * H);
      ctx.strokeStyle = 'rgba(' + (60 + Math.floor(Math.random() * 80)) + ',' + (90 + Math.floor(Math.random() * 80)) + ',' + (110 + Math.floor(Math.random() * 80)) + ',.32)';
      ctx.lineWidth = 2.2; ctx.stroke();
    }
    for (var i = 0; i < 4; i++) {
      ctx.save();
      var cx = W * (0.16 + i * 0.225), cy = H * 0.5;
      ctx.translate(cx, cy); ctx.rotate((Math.random() - 0.5) * 0.32);
      ctx.font = 'bold ' + (44 + Math.floor(Math.random() * 9)) + 'px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillText(lgCaptchaCode.charAt(i), 0, 0);
      ctx.restore();
    }
    for (var i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(W * 0.1 + Math.random() * W * 0.8, H * 0.15 + Math.random() * H * 0.7, 1.8 + Math.random() * 3.2, 0, Math.PI * 2);
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.2 + Math.random() * H * 0.2); ctx.lineTo(W * 0.92, H * 0.68 + Math.random() * H * 0.2); ctx.strokeStyle = 'rgba(80,100,130,.28)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function lgErr(t) { var m = document.getElementById('lgMsg'); if (m) m.textContent = t || ''; }
  function openLoginModal(label, theme) {
    openModal(
      '<div class="lg-wrap">' +
      '<button class="lg-x" type="button" data-act="close-modal" aria-label="关闭">✕</button>' +
      '<div class="lg-title">登录标局</div>' +
      '<div class="lg-sub">' + ((label && label !== '标局') ? '登录后继续使用【' + esc(label) + '】' : '招投标情报检索与竞争推演平台') + '</div>' +
      '<div class="lg-field"><span class="lg-ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3.2-6 7-6s7 2 7 6"/></svg></span><input class="lg-input" id="lgName" autocomplete="name" placeholder="请输入您的姓名" maxlength="20"></div>' +
      '<div class="lg-field"><span class="lg-ico"><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/></svg></span><input class="lg-input" id="lgPhone" inputmode="numeric" autocomplete="tel" placeholder="请输入您的手机号" maxlength="11"></div>' +
      '<div class="lg-field"><span class="lg-ico"><svg viewBox="0 0 24 24"><rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M9 7V5.5h6V7"/></svg></span><input class="lg-input" id="lgJob" autocomplete="organization-title" placeholder="请输入您的职务" maxlength="20"></div>' +
      '<div class="lg-field"><span class="lg-ico"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg></span><input class="lg-input" id="lgCode" autocomplete="off" placeholder="请输入验证码" maxlength="4"><canvas class="lg-captcha" id="lgCaptcha" width="244" height="88" data-act="refreshCaptcha" title="点击刷新验证码" aria-label="验证码"></canvas></div>' +
      '<div class="lg-msg" id="lgMsg"></div>' +
      '<button class="lg-submit" type="button" data-act="loginSubmit">立即登录</button>' +
      '<div class="lg-bottom"><span>登录即表示同意《标局演示服务声明》</span><button class="lg-demo" type="button" data-act="demoLogin">演示登录</button></div>' +
      '</div>'
    );
    var mm = document.querySelector('#modalRoot .modal'); if (mm) mm.classList.add('lg-modal-box');
    var lw = document.querySelector('#modalRoot .lg-wrap'); if (lw && theme === 'teal') lw.classList.add('lg-teal');
    drawLoginCaptcha();
  }

  /* ---------------------------------------------------------- 首页：五棱柱扑克牌旋转 */
  var HM_CARDS = [
    { key: 'board', name: '情报看板', desc: '今日摘要与高潜标段', href: '#/board',
      intro: '把在库标讯、未来开标与风险预警汇成一屏，先看哪里有机会、哪里有坑。',
      points: ['今日决策摘要与高潜标段推荐', '未来开标与高危标段提醒', '风险预警、竞争格局与报价空间同屏', '机会 / 竞争 / 风险三盏灯，结论可解释'],
      adv: '不止告诉你“有这条标”，还把竞争与风险放进同一张看板，由因子逐项推演、可回溯依据。相比知了标讯、剑鱼标讯以标讯聚合推送为主，我们多做了一步：这条标为什么值得投。' },
    { key: 'search', name: '标讯检索', desc: '四级区划 · 行业 · 金额筛选', href: '#/search',
      intro: '按省—市—区县—乡镇街道四级穿透检索，叠加行业、金额、关键词与排除词，快速缩小范围。',
      points: ['四级行政区划穿透，直达乡镇街道', '行业矩阵 × 预算金额分档筛选', '关键词与排除词组合，支持只看真实数据', '每条结果标注数据来源与筛选条件'],
      adv: '相比通用的关键词搜标，我们按区划层级和预算档位做结构化下钻，县级、乡镇的小标也不漏；筛选条件公开可复现，数据来源可查。' },
    { key: 'company', name: '竞争画像', desc: '历史投标行为看对手', href: '#/company',
      intro: '用历史投标与中标行为识别潜在对手，而不是只盯着企业注册资本。',
      points: ['同场重叠与对手网络', '报价习惯与中标走势', '多维行为画像：地区、行业、频次、中标', '异常投标信号提示'],
      adv: '启信宝类工商征信看的是注册资本和股权，我们看的是“在这个标场上它怎么出牌”。竞争分析嵌入项目详情，基于公开投标 / 中标行为生成可解释画像，不依赖注册资本，不贴黑箱标签。' },
    { key: 'clauses', name: '条款审查', desc: '规则化审查 + 原文证据', href: '#/clauses',
      intro: '把招标文件解析成可执行规则，提前看清资质、业绩、财务、人员、联合体与否决项。',
      points: ['招标文件 → 条款 → 规则 DSL', '抽取资质、业绩、财务、人员、联合体、否决项', '每条结论绑定页码与原文片段', '可逐条复核，不做黑箱判断'],
      adv: '不是简单的关键词高亮，而是把条款变成可执行规则并保留证据链：哪里不合格、缺什么，一眼可查。对没有专职法务的中小投标企业，这是投标前最实用的一道自查。' },
    { key: 'awards', name: '中标结果', desc: '候选人 · 报价 · 得分排名', href: '#/awards',
      intro: '汇总中标候选人名单、投标报价、得分与排名，用公开结果反哺对手识别与胜率推演。',
      points: ['中标候选人名单与投标报价', '得分与排名完整呈现', '区域 / 行业分布观察', '结果回流，校准对手画像与胜率推演'],
      adv: '招标平台只公示结果，我们把结果用到下一场推演：谁常来、怎么报价、赢在哪里。与知了标讯、剑鱼标讯等以标讯推送为主的平台相比，更强调结果数据对竞争决策的反哺。' }
  ];

  HM_CARDS[0].tag = '今日摘要与高潜标段一屏看清，先判断哪里值得投。';
  HM_CARDS[0].spot3 = ['今日决策摘要与高潜标段', '未来开标 · 高危标段提醒', '风险预警 · 竞争格局 · 报价空间'];
  HM_CARDS[0].sAdv = '竞争与风险放进同一张看板，因子可追溯，不只看“有这条标”。';
  HM_CARDS[1].tag = '省—市—区县—乡镇街道四级穿透，快速收窄范围。';
  HM_CARDS[1].spot3 = ['四级行政区划穿透', '行业矩阵 × 金额分档', '关键词 + 排除词，支持只看真实数据'];
  HM_CARDS[1].sAdv = '结构化下钻，县级乡镇的小标也不漏，筛选条件公开可复现。';
  HM_CARDS[2].tag = '用历史投标 / 中标行为识别对手，而不是只看注册资本。';
  HM_CARDS[2].spot3 = ['同场重叠与对手网络', '报价习惯与中标走势', '多维行为画像 · 异常信号'];
  HM_CARDS[2].sAdv = '竞争分析直接嵌在项目详情，看的是“在这个标场上它怎么出牌”。';
  HM_CARDS[3].tag = '把招标文件解析成可执行规则，提前看清门槛与否决项。';
  HM_CARDS[3].spot3 = ['资质 / 业绩 / 财务 / 人员 / 联合体抽取', '每条结论绑定页码与原文', '规则 DSL，可逐条复核'];
  HM_CARDS[3].sAdv = '原文证据链可查：哪里不合格、缺什么，一眼就能复核。';
  HM_CARDS[4].tag = '中标候选人名单、投标报价、得分排名，结果回流推演。';
  HM_CARDS[4].spot3 = ['中标候选人名单', '投标报价与得分排名', '区域 / 行业分布观察'];
  HM_CARDS[4].sAdv = '把中标结果用来推演下一场：谁常来、怎么报价、赢在哪里。';

  function hmIntroHTML(c) {
    return '<div class="hm-intro-h"><span class="hm-intro-n">' + esc(c.name) + '</span><span class="hm-intro-i">' + esc(c.tag) + '</span></div>' +
      '<div class="hm-intro-p"><span>看点</span>' + c.spot3.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join('') + '</div>' +
      '<div class="hm-intro-a"><span>优势</span><em>' + esc(c.sAdv) + '</em></div>' +
      '<div class="hm-intro-prog"><i id="hmProg"></i></div>';
  }

  function hmPatSvg(i, inner) {
    return '<svg viewBox="0 0 200 200" aria-hidden="true"><defs>' +
      '<linearGradient id="hpg' + i + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A8865A"/><stop offset="1" stop-color="#965040"/></linearGradient>' +
      '<g id="hpp' + i + '">' + inner + '</g>' +
      '<mask id="hpm' + i + '"><rect width="200" height="200" fill="#fff"/><use href="#hpp' + i + '" fill="none" stroke="#000" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/></mask>' +
      '</defs><use href="#hpp' + i + '" fill="none" stroke="url(#hpg' + i + ')" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" mask="url(#hpm' + i + ')"/></svg>';
  }
  var hmFish = '';
  (function () {
    for (var r = 0; r < 4; r++) {
      var y = 34 + r * 46, off = (r % 2 ? 26 : 0);
      for (var x = -52 + off; x < 210; x += 52) {
        hmFish += '<path d="M' + x + ' ' + y + ' Q' + (x + 26) + ' ' + (y - 46) + ' ' + (x + 52) + ' ' + y + '"/>';
      }
    }
  })();
  var HM_PATTERNS = [
    hmPatSvg(0, '<path d="M28 118 C20 108 26 92 42 90 C44 68 70 56 90 66 C102 44 138 44 150 64 C172 58 190 74 184 94 C194 102 190 118 176 122 C170 136 148 140 136 130 C124 144 100 144 88 132 C72 142 48 138 40 128 C34 126 30 122 28 118 Z"/><path d="M84 112 C82 100 96 92 106 100 C114 108 106 120 97 114"/><path d="M128 110 C126 98 140 90 150 98 C158 106 150 118 141 112"/>'),
    hmPatSvg(1, hmFish),
    hmPatSvg(2, '<circle cx="100" cy="100" r="46"/><rect x="78" y="78" width="44" height="44"/>'),
    hmPatSvg(3, '<path d="M100 48 C84 60 78 78 86 94 C64 92 46 106 50 126 C54 146 78 150 92 136 C92 158 100 172 100 172 C100 172 108 158 108 136 C122 150 146 146 150 126 C154 106 136 92 114 94 C122 78 116 60 100 48 Z"/><path d="M100 74 C94 82 92 92 98 100"/>'),
    hmPatSvg(4, '<path d="M34 104 C48 100 68 98 84 100 C84 82 92 70 100 70 C108 70 116 82 116 100 C132 98 152 100 166 104 C174 114 154 142 100 142 C46 142 26 114 34 104 Z"/>')
  ];

  /* ---------------------------------------------------------- 商机推荐（按当前身份个性化） */
  var HM_REC_FILTERS = ['全部', '高潜机会', '竞争激烈', '高危标段'];
  function hmRecos() {
    var me = DB.companyById[S.companyId] || {};
    var myInds = {};
    A.bidHistory(S.companyId).forEach(function (b) { var pp = DB.projectById(b.projectId); if (pp) myInds[pp.industry] = 1; });
    var pool = DB.projects.filter(function (p) { return p.daysLeft >= 0 && !p.imported; });
    var mine = pool.filter(function (p) { return myInds[p.industry]; });
    var base = mine.length >= 4 ? mine : pool;
    return base.map(function (p) {
      var r = risk(p);
      return { p: p, r: r, sc: (r.score || 0) + (p.province === me.prov ? 8 : 0) };
    }).filter(function (x) { return !x.r.abstain && x.r.score != null; })
      .sort(function (x, y) { return y.sc - x.sc; });
  }
  function hmNewsListHTML() {
    var f = S.hmNewsFilter || '全部';
    var me = DB.companyById[S.companyId] || {};
    var myInds = {};
    A.bidHistory(S.companyId).forEach(function (b) { var pp = DB.projectById(b.projectId); if (pp) myInds[pp.industry] = 1; });
    var list = hmRecos().filter(function (x) { return f === '全部' || (LIGHT[x.r.light] && LIGHT[x.r.light].label === f); }).slice(0, 8);
    if (!list.length) return '<li class="hm-nw-empty">当前分类暂无符合条件的推荐标段</li>';
    return list.map(function (x, i) {
      var p = x.p, r = x.r;
      var light = LIGHT[r.light] || { cls: 'tag-ink', label: '—' };
      var why = [];
      if (myInds[p.industry]) why.push('行业匹配：' + p.industry);
      if (p.province === me.prov) why.push('同省：' + p.province);
      (r.factors || []).filter(function (f2) { return f2.d >= 0; }).slice(0, 2).forEach(function (f2) { why.push(f2.t); });
      var compsN = 0; try { compsN = A.competitorsOf(p, S.companyId).length; } catch (e) {}
      var meta = [p.province + (p.city ? '·' + p.city : ''), '预算 ' + (p.budget > 0 ? money(p.budget) : '未载明'), (p.daysLeft === 0 ? '今日开标' : '剩 ' + p.daysLeft + ' 天开标'), '同场对手 ' + compsN + ' 家'];
      return '<li class="hm-nw hm-rec" data-act="open" data-id="' + esc(p.id) + '" tabindex="0">' +
        '<span class="hm-nw-time">' + ('0' + (i + 1)).slice(-2) + '</span><span class="hm-nw-dot"></span>' +
        '<div class="hm-nw-body"><div class="hm-nw-top"><span class="hm-nw-type ' + light.cls + '">' + light.label + '</span><span class="hm-nw-title">' + esc(p.title) + '</span></div>' +
        '<p class="hm-nw-sum">' + esc(why.slice(0, 3).join(' · ') || '按当前身份推演排序') + '</p>' +
        '<div class="hm-nw-meta">' + meta.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '<span class="hm-rec-score">匹配度 ' + Math.round(x.sc) + '</span><em>进入推演 →</em></div></div></li>';
    }).join('');
  }
  function hmNewsHTML() {
    var cur = S.hmNewsFilter || '全部';
    var me = DB.companyById[S.companyId] || {};
    return '<section class="hm-news" id="hmNews">' +
      '<div class="hm-news-head"><div class="hm-news-ht"><h2 class="hm-news-title">商机推荐</h2>' +
      '<span class="hm-news-tag">按当前身份「' + esc(me.short || '') + '」个性化</span><span class="hm-news-tag">演示数据集 · 原型演示口径</span></div>' +
      '<div class="hm-news-tools">' + HM_REC_FILTERS.map(function (f) { return '<button type="button" class="hm-news-filter' + (f === cur ? ' on' : '') + '" data-act="newsFilter" data-v="' + f + '">' + f + '</button>'; }).join('') +
      '<button type="button" class="hm-news-refresh" data-act="newsRefresh">刷新推荐</button></div></div>' +
      '<div class="hm-news-panel"><ul class="hm-news-list" id="hmNewsList">' + hmNewsListHTML() + '</ul></div>' +
      '<div class="hm-news-note">推荐依据：您历史参投标段的行业、所在省份与资格匹配条件，结合推演分排序 · 演示数据，辅助决策参考，不构成投标建议。</div></section>';
  }

  function hmDetailHTML(c) {
    return '<button class="hm-d-x" type="button" data-act="hmDetailBack" aria-label="返回">✕</button>' +
      '<h2 class="hm-d-name">' + esc(c.name) + '</h2>' +
      '<div class="hm-d-sec"><div class="hm-d-k">介绍</div><p class="hm-d-p">' + esc(c.intro) + '</p></div>' +
      '<div class="hm-d-sec"><div class="hm-d-k">看点</div><ul class="hm-d-ul">' + c.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="hm-d-sec"><div class="hm-d-k">优势</div><p class="hm-d-p">' + esc(c.adv) + '</p></div>' +
      '<div class="hm-d-actions"><button class="hm-go" type="button" data-act="hmDetailGo">进入功能</button><button class="hm-d-back" type="button" data-act="hmDetailBack">返回</button></div>' +
      '<div class="hm-d-note">实验室原型 · 模拟数据逻辑验证 · 辅助决策参考</div>';
  }

  function initGuestHome() {
    var root = document.getElementById('hmRoot');
    if (!root) return;
    var ring = document.getElementById('hmRing');
    var detail = document.getElementById('hmDetail');
    if (!ring || !detail) return;
    var cards = [];
    HM_CARDS.forEach(function (c, i) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'hm-card'; btn.setAttribute('data-act', 'hmCard'); btn.setAttribute('data-idx', String(i));
      btn.innerHTML = '<span class="hm-card-no">0' + (i + 1) + '</span><span class="hm-card-pat">' + HM_PATTERNS[i] + '</span><span class="hm-card-nm">' + esc(c.name) + '</span><span class="hm-card-ds">' + esc(c.desc) + '</span>';
      ring.appendChild(btn); cards.push(btn);
    });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var state = { rot: 0, spd: 1, hover: false, idx: -1, raf: 0, last: performance.now(), closing: 0, closingActive: false, phase: 'dwell', dwellElapsed: 0, progEl: null, fx: 0 };
    function rxNow() { return Math.min(345, Math.max(150, window.innerWidth * 0.5)); }
    var DWELL_MS = 20000;
    state.mode = 'ring';
    function layout() {
      for (var i = 0; i < cards.length; i++) {
        var a2 = (state.rot + i * 72) * Math.PI / 180;
        var depth = (Math.cos(a2) + 1) / 2;
        var x = Math.sin(a2) * rxNow(), y = (1 - depth) * 20;
        var sc = 0.8 + 0.2 * depth, op = 0.28 + 0.72 * depth, bl = (1 - depth) * 1.8;
        cards[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ')';
        cards[i].style.opacity = op.toFixed(2);
        cards[i].style.filter = 'blur(' + bl.toFixed(2) + 'px)';
        cards[i].style.zIndex = String(Math.round(depth * 50));
        cards[i].style.pointerEvents = depth < 0.22 ? 'none' : 'auto';
      }
    }
    function spreadPositions() {
      var stageEl = document.getElementById('hmStage') || root;
      var W = stageEl.clientWidth || window.innerWidth || 1200;
      var cw = 210, gap = 18, out = [];
      if (W >= 820) {
        var total = 5 * cw + 4 * gap;
        var sc = Math.min(1, (W - 40) / total);
        var step = (cw + gap) * sc;
        for (var i = 0; i < 5; i++) out.push({ x: (i - 2) * step, y: 0, s: sc });
      } else {
        var sc2 = Math.min(1, (W - 24) / (3 * cw + 2 * gap));
        var step2 = (cw + gap) * sc2;
        for (var i2 = 0; i2 < 5; i2++) {
          var row = i2 < 3 ? 0 : 1, col = i2 < 3 ? i2 : i2 - 3, cnt = row === 0 ? 3 : 2;
          out.push({ x: (col - (cnt - 1) / 2) * step2, y: row === 0 ? -(147 * sc2 + 10) : (147 * sc2 + 10), s: sc2 });
        }
      }
      return out;
    }
    function setLamp(on) { root.classList.toggle('lamp-off', !on); }
    function enterSpread() {
      if (state.idx >= 0) return;
      state.mode = 'spread'; state.hover = false; setLamp(false);
      root.classList.add('is-spread');
      var pos = spreadPositions();
      cards.forEach(function (c, i) {
        c.style.transition = 'transform .62s cubic-bezier(.22,1,.36,1) ' + (i * 50) + 'ms, opacity .45s ease ' + (i * 50) + 'ms, filter .45s ease ' + (i * 50) + 'ms';
        c.style.transform = 'translate3d(' + pos[i].x.toFixed(1) + 'px,' + pos[i].y.toFixed(1) + 'px,0) rotate(0deg) scale(' + pos[i].s.toFixed(3) + ')';
        c.style.opacity = '1'; c.style.filter = 'none'; c.style.zIndex = String(10 + i); c.style.pointerEvents = 'auto';
      });
    }
    function startShuffle() {
      if (state.idx >= 0) return;
      state.mode = 'shuffle'; state.hover = false; setLamp(true);
      root.classList.remove('is-spread');
      var T = state.shuffleTimers = [];
      cards.forEach(function (c, i) {
        c.style.transition = 'transform .30s cubic-bezier(.22,1,.36,1) ' + (i * 16) + 'ms, filter .3s ease, opacity .3s ease';
        c.style.transform = 'translate3d(' + ((i - 2) * 62) + 'px,' + ((i % 2 ? 1 : -1) * 46) + 'px,0) rotate(' + ((i % 2 ? 1 : -1) * 6) + 'deg) scale(.9)';
        c.style.filter = 'blur(.5px)'; c.style.zIndex = String(10 + i); c.style.opacity = '1';
      });
      T.push(setTimeout(function () {
        cards.forEach(function (c, i) {
          var j = (i * 2 + 1) % 5;
          c.style.transition = 'transform .28s cubic-bezier(.3,.7,.3,1)';
          c.style.transform = 'translate3d(' + ((j - 2) * 62) + 'px,' + ((i % 2 ? -1 : 1) * 40) + 'px,0) rotate(' + ((i % 2 ? 1 : -1) * 5) + 'deg) scale(.88)';
        });
      }, 280));
      T.push(setTimeout(function () {
        cards.forEach(function (c, i) {
          c.style.transition = 'transform .30s cubic-bezier(.22,1,.36,1), opacity .2s ease';
          c.style.transform = 'translate3d(' + ((i - 2) * 7) + 'px,' + ((2 - i) * 5) + 'px,0) rotate(' + ((i - 2) * 1.8) + 'deg) scale(.92)';
          c.style.filter = 'none'; c.style.opacity = '1';
        });
      }, 580));
      T.push(setTimeout(function () {
        state.rot = 0;
        cards.forEach(function (c, i) {
          var a = (i * 72) * Math.PI / 180, depth = (Math.cos(a) + 1) / 2;
          c.style.transition = 'transform .55s cubic-bezier(.22,1,.36,1) ' + (i * 70) + 'ms, opacity .4s ease ' + (i * 70) + 'ms, filter .4s ease ' + (i * 70) + 'ms';
          c.style.transform = 'translate3d(' + (Math.sin(a) * rxNow()).toFixed(1) + 'px,0px,0) scale(' + (0.8 + 0.2 * depth).toFixed(3) + ')';
          c.style.opacity = (0.28 + 0.72 * depth).toFixed(2);
          c.style.filter = 'blur(' + ((1 - depth) * 1.8).toFixed(2) + 'px)';
          c.style.zIndex = String(Math.round(depth * 50));
          c.style.pointerEvents = depth < 0.22 ? 'none' : 'auto';
        });
      }, 900));
      T.push(setTimeout(function () {
        cards.forEach(function (c) { c.style.transition = ''; c.style.transitionDelay = ''; });
        state.mode = 'ring'; state.spd = 0.5; state.last = performance.now();
        root.classList.remove('is-spread');
        layout();
      }, 900 + 4 * 70 + 560));
    }
    function lamp() {
      if (state.idx >= 0) return;
      if (state.mode === 'ring') enterSpread();
      else if (state.mode === 'spread') startShuffle();
      /* shuffle 进行中：忽略点击，结束后回到 ring，可继续切换 */
    }
    function tick(now) {
      if (!document.body.contains(root)) return;
      var dt = Math.min(64, now - state.last); state.last = now;
      state.raf = requestAnimationFrame(tick);
      if (state.mode !== 'ring' || state.idx >= 0 || state.closingActive || state.hover || reduce) return;
      state.spd += (1 - state.spd) * 0.04;
      state.rot = (state.rot + dt * 0.008 * state.spd) % 360;
      layout();
    }
    function openDetail(i) {
      if (state.idx >= 0 || !HM_CARDS[i]) return;
      state.idx = i;
      root.classList.remove('is-closing');
      root.classList.add('is-detail');
      cards[i].classList.add('is-active');
      detail.innerHTML = hmDetailHTML(HM_CARDS[i]);
      var szEl = root.querySelector('.hm-searchzone');
      if (szEl) { var rr = root.getBoundingClientRect(), sr = szEl.getBoundingClientRect(); detail.style.bottom = Math.max(60, rr.bottom - sr.top + 14) + 'px'; detail.style.maxHeight = Math.max(200, sr.top - rr.top - 20) + 'px'; }
      detail.setAttribute('aria-hidden', 'false');
      detail.scrollTop = 0;
    }
    function closeDetail() {
      if (state.idx < 0) return;
      var i = state.idx; state.idx = -1;
      root.classList.remove('is-detail');
      root.classList.add('is-closing');
      cards[i].classList.remove('is-active');
      detail.setAttribute('aria-hidden', 'true');
      if (state.mode === 'ring') layout();
      state.closingActive = true;
      window.clearTimeout(state.closing);
      state.closing = window.setTimeout(function () { root.classList.remove('is-closing'); state.closingActive = false; state.last = performance.now(); }, 820);
    }
    window.__hm = {
      open: openDetail,
      close: closeDetail,
      isDetail: function () { return state.idx >= 0; },
      go: function () { var c = HM_CARDS[state.idx]; if (c) quickLogin(c.href); },
      lamp: lamp,
      turn: function (dir) {
        if (state.idx >= 0) return;
        state.rot = ((state.rot + dir * 72) % 360 + 360) % 360;
        layout();
      }
    };
    root.addEventListener('click', function (e) {
      if (state.idx >= 0 && !e.target.closest('.hm-detail')) closeDetail();
    });
    root.addEventListener('pointermove', function (e) {
      if (state.idx >= 0) return;
      if (e.pointerType === 'touch') return;
      state.hover = !!(e.target.closest && e.target.closest('.hm-card'));
    });
    root.addEventListener('pointerleave', function () { state.hover = false; });

    /* 手机端：手指左右拖动旋转牌环 + 左右箭头切牌 */
    var stageEl = root.querySelector('.hm-stage');
    var drag = null;
    if (stageEl) {
      stageEl.addEventListener('pointerdown', function (e) {
        if (state.idx >= 0 || state.mode !== 'ring' || e.pointerType !== 'touch') return;
        drag = { x: e.clientX, rot0: state.rot, moved: false };
        state.hover = true;
      });
      stageEl.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerType !== 'touch') return;
        var dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6) drag.moved = true;
        if (drag.moved) {
          if (e.cancelable) e.preventDefault();
          state.rot = ((drag.rot0 + dx * 0.35) % 360 + 360) % 360;
          layout();
        }
      });
      var endDrag = function () {
        if (!drag) return;
        var moved = drag.moved;
        drag = null;
        state.hover = false;
        state.last = performance.now();
        if (moved) {
          state.suppressClick = true;
          setTimeout(function () { state.suppressClick = false; }, 250);
        }
      };
      stageEl.addEventListener('pointerup', endDrag);
      stageEl.addEventListener('pointercancel', endDrag);
      root.addEventListener('click', function (e) {
        if (state.suppressClick) { e.stopPropagation(); e.preventDefault(); }
      }, true);
    }

    layout();
    requestAnimationFrame(tick);
  }

  function quickLogin(hash) {
    setAuthed(true); syncAuthUI(); closeModal();
    toast('已登录 · 演示身份「鼎新建设」', 'ok');
    if (hash && location.hash !== hash) location.hash = hash; else route();
  }

  /* ---------------------------------------------------------- 首页：搜索入口 + 五大模块 */
  function renderHome() {
    if (isAuthed()) {
      var rec = getRecent();
      var after = rec.length ? '<div class="hm-recent"><span>最近访问</span>' + rec.map(function (x) { return '<a href="#/' + x.path + '">' + esc(x.label) + '</a>'; }).join('') + '</div>' : '';
      html(
        '<div class="hm hm-authed">' +
        '<div class="hm-glow g1"></div><div class="hm-glow g2"></div>' +
        '<div class="hm-inner">' +
        '<h1 class="hm-title">标局 · 智能招投标决策与竞争情报推演平台</h1>' +
        '<p class="hm-sub">招投标情报检索与竞争推演，让每一次投标有据可依</p>' +
        '<div class="hm-search"><input id="homeSearch" class="hm-input" autocomplete="off" placeholder="输入项目名称、采购人、行业或关键词" /><button class="hm-btn" data-act="homeSearch">搜索</button></div>' +
        
        after +
        hmNewsHTML() +
        '</div>' +
        '<div class="hm-foot">实验室原型 · 模拟数据逻辑验证 · 辅助决策参考</div>' +
        '</div>'
      );
      window.__hm = null;
      return;
    }
    html(
      '<div class="hm" id="hmRoot">' +
      '<div class="hm-glow g1"></div><div class="hm-glow g2"></div><div class="hm-spot" aria-hidden="true"></div>' +
      '<div class="hm-head">' +
      '<h1 class="hm-title">标局 · 智能招投标决策与竞争情报推演平台</h1>' +
      '<p class="hm-sub">招投标情报检索与竞争推演，让每一次投标有据可依</p>' +
      '</div>' +
      '<div class="hm-stage" id="hmStage"><button class="hm-lamp" id="hmLamp" type="button" data-act="lampToggle" title="切换牌阵 / 洗牌" aria-label="切换牌阵 / 洗牌"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.6.5 1 1.3 1 2.5h6c0-1.2.4-2 1-2.5A6 6 0 0 0 12 3z"/><path d="M12 7v3"/></svg></button><div class="hm-focus-pool" aria-hidden="true"></div><button class="hm-arrow l" type="button" data-act="hmTurn" data-d="-1" aria-label="上一张">‹</button><button class="hm-arrow r" type="button" data-act="hmTurn" data-d="1" aria-label="下一张">›</button><div class="hm-ring" id="hmRing"></div></div>' +
      '<div class="hm-searchzone" id="hmSearchZone">' +
      '<div class="hm-search"><input id="homeSearch" class="hm-input" autocomplete="off" placeholder="输入项目名称、采购人、行业或关键词" /><button class="hm-btn" data-act="homeSearch">搜索</button></div>' +
      
      '</div>' +
      '<div class="hm-bar"><span class="hm-bar-l">智能个性化定制-镖局</span><button class="hm-dart" type="button" data-act="dartLogin">飞镖（登录）</button></div>' +
      '<div class="hm-foot">实验室原型 · 模拟数据逻辑验证 · 辅助决策参考</div>' +
      '<div class="hm-detail" id="hmDetail" aria-hidden="true"></div>' +
      '</div>'
    );
    initGuestHome();
  }

  function doHomeSearch() {
    var el = document.getElementById('homeSearch');
    S.q = el ? el.value.trim() : (S.q || '');
    location.hash = '#/search';
  }

  /* ---------------------------------------------------------- AI 分析（各板块下放） */
  function aiSec(k, text) { return '<div class="ai-sec"><div class="ai-k">' + k + '</div><div class="ai-t">' + text + '</div></div>'; }
  function aiAnalyze() {
    var path = parseHash().path, title = '', body = '';
    if (path === 'board') {
      var st = A.stats(), greens = 0;
      DB.projects.forEach(function (p) { if (p.daysLeft >= 0 && !p.imported) { var rr = risk(p); if (!rr.abstain && rr.light === 'green') greens++; } });
      body = aiSec('概览', '在库标讯 <b>' + n(st.total) + '</b> 条，未来 7 天开标 <b>' + n(st.upcoming7) + '</b> 条，高危标段 <b>' + n(st.highRisk) + '</b> 条；按当前身份可推演的高潜标段约 <b>' + greens + '</b> 条。') +
        aiSec('AI 建议', '1）先看「三盏灯 · 今日重点标的」中的高潜机会，核对资格条件与开标时间。<br>2）高危标段多为采购方高度绑定单一供应商，除非有差异化方案，否则不建议投入。<br>3）结合「我的履约实力」调整主攻行业与报价策略。');
      title = '情报看板';
    } else if (path === 'search') {
      var list = filtered(), byInd = {}, greens2 = 0, reds2 = 0, abst = 0;
      list.forEach(function (p) { byInd[p.industry] = (byInd[p.industry] || 0) + 1; if (p.imported) abst++; else { var rr = risk(p); if (!rr.abstain) { if (rr.light === 'green') greens2++; else if (rr.light === 'red') reds2++; } } });
      var topInd = Object.keys(byInd).sort(function (x, y) { return byInd[y] - byInd[x]; }).slice(0, 3).map(function (k) { return k + ' ' + byInd[k] + ' 条'; }).join('、');
      var fs = '关键词「' + (S.q || '不限') + '」' + (S.excl ? '，排除「' + S.excl + '」' : '') + (S.inds.length ? '，行业：' + S.inds.join('、') : '');
      body = aiSec('当前检索', fs + '，命中 <b>' + n(list.length) + '</b> 条。') +
        aiSec('结构洞察', '结果主要分布在：' + (topInd || '—') + '。其中可推演标段中 高潜 ' + greens2 + ' 条、高危 ' + reds2 + ' 条，公开采集数据不足未推演 ' + abst + ' 条。') +
        aiSec('AI 建议', '优先查看高潜标段并进入「资格自查」；若条目过多，可按金额分类或区县继续下钻；对高危标段先看采购方集中度。');
      title = '标讯检索';
    } else if (path === 'company') {
      var fp = A.fingerprint(S.companyId), me2 = DB.companyById[S.companyId];
      var rivals = DB.companies.filter(function (c) { return c.id !== S.companyId; }).map(function (c) { return { c: c, o: A.overlap(c.id, S.companyId).count }; }).filter(function (x) { return x.o >= 3; }).sort(function (x, y) { return y.o - x.o; }).slice(0, 3);
      body = aiSec('企业指纹', esc(me2.short) + '：参投 ' + fp.n + ' 个标段，综合胜率 ' + pct(fp.winRate) + '，平均下浮率 ' + fp.avgDisc + '%，联合体占比 ' + pct(fp.consortiumRate) + '。') +
        aiSec('主要对手', rivals.length ? rivals.map(function (x) { return x.c.short + '（同场 ' + x.o + ' 次）'; }).join('、') : '暂无同场 ≥3 次的对手。') +
        aiSec('AI 建议', '面对高重叠对手，报价可参考历史下浮率中枢并避开其优势行业；胜率偏低时先补齐资格短板或改打联合体。');
      title = '竞争画像';
    } else if (path === 'clauses') {
      var m2 = (window.CLAUSE_DATA && window.CLAUSE_DATA.meta) || {};
      body = aiSec('解析概览', '已解析 ' + (m2.parsed || 0) + ' 份文档 / ' + (m2.pages || 0) + ' 页，抽取 ' + (m2.clauses || 0) + ' 条条款，生成 ' + (m2.rules || 0) + ' 条可执行规则（' + (m2.gold || 0) + ' 条金标，' + (m2.goldWithRule || 0) + ' 条含规则）。') +
        aiSec('风险提示', '高频关注：资质、联合体、财务、人员、否决项。优先核查「否决项」与「资质」类条款，缺一项即可能废标。') +
        aiSec('AI 建议', '进入规则示例，查看每条结论的页码与原文证据后逐条复核；AI 预标未经人工双复核的，以原文为准。');
      title = '条款审查';
    } else if (path === 'awards') {
      var am = (window.AWARD_DATA && window.AWARD_DATA.meta) || {};
      body = aiSec('数据概览', '已收录 ' + (am.records || 0) + ' 条中标候选人公示，' + (am.with_bidders || 0) + ' 条含候选人名单，共 ' + (am.total_bidders || 0) + ' 条投标人记录、' + (am.unique_names || 0) + ' 个去重企业名称。') +
        aiSec('AI 建议', '查看同一标段全部候选人的报价与得分，识别常见中标企业与报价习惯；用结果回流校准对手画像和胜率推演。') +
        aiSec('提醒', '候选人公示不等同最终中标结果，数据来自公开页面抽取，使用前请抽样复核原文。');
      title = '中标结果';
    } else if (path === 'project') {
      var pid = parseHash().arg, pp = DB.projectById(pid);
      if (pp) {
        var pr = risk(pp);
        body = aiSec('标的概况', esc(pp.title) + '<br>' + esc(pp.province) + ' · ' + esc(pp.city || '') + ' · 预算 ' + (pp.budget > 0 ? money(pp.budget) : '未载明') + ' · ' + (pp.deadline ? '开标 ' + pp.deadline : '开标时间未载明')) +
          aiSec('AI 判断', pr.abstain ? esc(pr.abstainReason) : ('推演分 <b>' + pr.score + '</b> · ' + LIGHT[pr.light].label + '；' + (pr.factors || []).filter(function (f) { return f.d >= 0; }).slice(0, 2).map(function (f) { return f.t; }).join('；'))) +
          aiSec('AI 建议', '进入「胜率推演」「资格审查」与「竞争画像」逐项核对：先看资格缺口，再看同场对手与报价区间。');
        title = '项目详情';
      }
    }
    if (!title) return;
    var aiMe = DB.companyById[S.companyId] || { short: '' };
    var sugs = ['今天适合投什么标？', '哪些标段要避开？', '我的报价怎么定？', '我最大的对手是谁？'];
    var chatHtml = '<div class="ai-chat" id="aiChat">' +
      '<div class="ai-chat-k">向 AI 咨询 · 基于当前身份与「' + esc(title) + '」页面</div>' +
      '<div class="ai-chat-log" id="aiChatLog"><div class="ai-msg ai-msg-ai">你好，我是标局 AI 助手（DeepSeek-V4.1-Flash 模拟）。已加载当前身份「' + esc(aiMe.short) + '」与页面数据，可以问我推荐、风险、对手、报价等问题。</div></div>' +
      '<div class="ai-chat-sugs">' + sugs.map(function (q) { return '<button type="button" class="ai-sug" data-act="aiSug" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
      '<div class="ai-chat-form"><input id="aiInput" class="ai-input" autocomplete="off" placeholder="输入你的问题，例如：这周先看哪个标？" /><button type="button" class="ai-send" data-act="aiSend">发送</button></div>' +
      '</div>';
    openModal('<div class="modal-head"><h3>✦ AI 分析 · ' + title + '</h3><button class="modal-close" data-act="close-modal">✕</button></div>' +
      '<div class="modal-body ai-modal"><div class="ai-model"><span>DeepSeek-V4.1-Flash · 模拟模式（本地演示，无真实 API 调用）</span></div>' + body + chatHtml +
      '<div class="ai-note">DeepSeek-V4.1-Flash（模拟）· 演示数据集 · 辅助决策参考</div></div>');
    var chatLog = document.getElementById('aiChatLog'); if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
  }


  /* ---------------------------------------------------------- AI 咨询（本地模拟 DeepSeek-V4.1-Flash） */
  function aiPushMsg(who, text) {
    var log = document.getElementById('aiChatLog'); if (!log) return;
    var d = document.createElement('div'); d.className = 'ai-msg ai-msg-' + who;
    d.innerHTML = esc(text).replace(/\n/g, '<br>'); log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function aiChat(q) {
    if (!q || !String(q).trim()) return;
    aiPushMsg('me', String(q).trim());
    var inp = document.getElementById('aiInput'); if (inp) inp.value = '';
    aiPushMsg('ai', aiReply(q));
  }
  function aiReply(q) {
    var t = String(q).replace(/\s+/g, '');
    var me = DB.companyById[S.companyId] || { short: '' };
    if (/^(你好|hi|hello|在吗)/i.test(t)) return '你好，我是标局 AI 助手（DeepSeek-V4.1-Flash 模拟）。当前身份「' + me.short + '」。可以问我：今天先看哪个标？哪些要避开？我的报价怎么定？我最大的对手是谁？';
    if (/推荐|适合|先看|投什么|值得|机会|高潜/.test(t)) {
      var rs = hmRecos().slice(0, 3);
      if (!rs.length) return '当前暂无可推演的商机，可以放宽筛选或切换演示身份再看。';
      return '按「' + me.short + '」的历史行业与同省偏好，建议优先看：\n' + rs.map(function (x, i) { return (i + 1) + '. ' + x.p.title + '（' + LIGHT[x.r.light].label + ' · 推演分 ' + x.r.score + ' · ' + (x.p.daysLeft === 0 ? '今日开标' : '剩 ' + x.p.daysLeft + ' 天') + '）'; }).join('\n') + '\n以上为演示数据推演，仅供辅助决策参考。';
    }
    if (/风险|避开|高危|坑|放弃/.test(t)) {
      var reds = DB.projects.filter(function (p) { return p.daysLeft >= 0 && !p.imported; }).map(function (p) { return { p: p, r: risk(p) }; }).filter(function (x) { return !x.r.abstain && x.r.light === 'red'; }).sort(function (a, b) { return a.r.score - b.r.score; }).slice(0, 2);
      return '全库高危标段约 ' + A.stats().highRisk + ' 条，常见原因是采购方高度绑定单一供应商。\n' + reds.map(function (x) { return '· ' + x.p.title + '（推演分 ' + x.r.score + '）'; }).join('\n') + '\n建议：先核实采购方历史中标供应商，除非有差异化方案，否则谨慎投入。';
    }
    if (/对手|竞争|同行/.test(t)) {
      var rivals = DB.companies.filter(function (c) { return c.id !== S.companyId; }).map(function (c) { return { c: c, o: A.overlap(c.id, S.companyId).count, w: A.fingerprint(c.id).winRate }; }).filter(function (x) { return x.o >= 3; }).sort(function (a, b) { return b.o - a.o; }).slice(0, 3);
      if (!rivals.length) return '当前身份暂无同场 ≥3 次的对手。';
      return '与你同场最多的对手：\n' + rivals.map(function (x) { return '· ' + x.c.short + ' — 同场 ' + x.o + ' 次 · 胜率 ' + pct(x.w); }).join('\n') + '\n建议：先看他们的历史下浮率与优势行业，再决定是否避开或差异化报价。';
    }
    if (/报价|下浮|价格|怎么定/.test(t)) {
      var fp = A.fingerprint(S.companyId);
      var strong = DB.companies.filter(function (c) { return c.id !== S.companyId && A.overlap(c.id, S.companyId).count >= 8; });
      var avg = strong.length ? strong.reduce(function (a, c) { return a + (A.fingerprint(c.id).avgDisc || 0); }, 0) / strong.length : fp.avgDisc;
      return '你的历史下浮率中枢为 ' + fp.avgDisc + '%，高重叠对手均值为 ' + avg.toFixed(1) + '%。\n平衡型策略可参考下浮 ' + (avg * 0.6 + fp.avgDisc * 0.4).toFixed(1) + '% 附近；激进型可再低 1–2 个点，但先确认利润空间。\n（演示数据推演，不保证中标）';
    }
    if (/资格|条件|缺|资质|能不能投/.test(t)) {
      var gaps = 0, ok = 0, ex = null;
      DB.projects.forEach(function (p) { if (p.daysLeft < 0 || p.imported) return; var r = risk(p); if (r.abstain) return; var q2 = qual(p); if (q2.passed >= q2.total) ok++; else { gaps++; if (!ex) ex = p; } });
      return '当前未开标标段中：资格全部满足 ' + ok + ' 条，存在缺口 ' + gaps + ' 条。' + (ex ? '\n例如：' + ex.title + ' 未通过项详见「资格审查」。' : '') + '\n建议先补资质/业绩短板，或寻找联合体伙伴。';
    }
    if (/截止|时间|开标|还剩|几天/.test(t)) {
      var us = DB.projects.filter(function (p) { return p.daysLeft >= 0 && p.daysLeft <= 3; }).sort(function (a, b) { return a.daysLeft - b.daysLeft; }).slice(0, 3);
      return '3 天内开标的标段约 ' + DB.projects.filter(function (p) { return p.daysLeft >= 0 && p.daysLeft <= 3; }).length + ' 条，临近的如：\n' + us.map(function (p) { return '· ' + p.title + '（' + (p.daysLeft === 0 ? '今日开标' : '剩 ' + p.daysLeft + ' 天') + '）'; }).join('\n') + '\n建议先确认是否参投并安排资格材料。';
    }
    if (/中标|结果|候选人/.test(t)) {
      var am = (window.AWARD_DATA && window.AWARD_DATA.meta) || {};
      return '平台已收录 ' + (am.records || 0) + ' 条中标候选人公示，' + (am.with_bidders || 0) + ' 条含候选人名单，共 ' + (am.total_bidders || 0) + ' 条投标人记录。\n建议到「中标结果」查看同标段全部候选人的报价与得分，反哺对手画像。';
    }
    if (/条款|规则|否决/.test(t)) {
      var cm = (window.CLAUSE_DATA && window.CLAUSE_DATA.meta) || {};
      return '已解析 ' + (cm.parsed || 0) + ' 份招标文件、' + (cm.clauses || 0) + ' 条条款、' + (cm.rules || 0) + ' 条可执行规则。\n优先核查「否决项」与「资质」类条款，点开每条可看页码与原文证据。';
    }
    return '这是 DeepSeek-V4.1-Flash 模拟回答（本地演示，无真实 API 调用）。当前身份「' + me.short + '」。你可以试着问：「今天适合投什么标？」「哪些标段要避开？」「我的报价怎么定？」「我最大的对手是谁？」';
  }

  /* ---------------------------------------------------------- 手机端菜单 */
  function initMobileMenu() {
    var btn = document.getElementById('menuBtn'), menu = document.getElementById('mobileMenu');
    if (!btn || !menu) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!isAuthed()) return;
      var links = Array.prototype.map.call(document.querySelectorAll('#nav a'), function (a) {
        return '<a href="' + a.getAttribute('href') + '">' + a.textContent + '</a>';
      }).join('');
      menu.innerHTML = '<div class="mm-nav">' + links + '</div><button type="button" data-act="switch-co">切换企业身份</button><button type="button" data-act="logout">退出登录</button>';
      document.body.classList.toggle('menu-open');
    });
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('menu-open')) return;
      if (e.target.closest && (e.target.closest('#mobileMenu') || e.target.closest('#menuBtn'))) return;
      document.body.classList.remove('menu-open');
    });
    window.addEventListener('hashchange', function () { document.body.classList.remove('menu-open'); });
  }

  /* 手机端首页：缩短搜索提示词，避免单行被截断 */
  function syncHomePlaceholder() {
    var hi = document.getElementById('homeSearch');
    if (hi) hi.placeholder = window.innerWidth <= 760 ? '搜项目 / 采购人 / 关键词' : '输入项目名称、采购人、行业或关键词';
  }
  window.addEventListener('resize', syncHomePlaceholder);

  /* 回到顶部悬浮按钮：页面下滑后出现 */
  function syncTopFab() {
    var b = document.getElementById('topFab');
    if (b) b.classList.toggle('show', window.scrollY > 220);
  }
  window.addEventListener('scroll', syncTopFab, { passive: true });

  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/board';
    var parts = h.split('/').filter(Boolean);
    return { path: parts[0] || 'board', arg: parts[1] || null, tab: parts[2] || null };
  }

  function route() {
    var r = parseHash();
    if (!isAuthed() && r.path !== 'home') {
      pendingTarget = location.hash || '#/home';
      pendingLabel = PATH_LABELS[r.path] || '该功能';
      location.hash = '#/home';
      openLoginModal(pendingLabel, 'teal');
      return;
    }
    document.body.classList.toggle('home-page', r.path === 'home');
    document.body.classList.toggle('ai-page', isAuthed() && ['board', 'search', 'company', 'clauses', 'awards', 'project'].indexOf(r.path) >= 0);
    if (isAuthed()) pushRecent(r.path);
    var h = location.hash || '#/board';
    var wasBack = pendingBack;
    pendingBack = false;
    if (curHash === null) curHash = h;
    else if (h !== curHash) {
      if (!wasBack) { navStack.push(curHash); if (navStack.length > 60) navStack.shift(); }
      curHash = h;
    }
    if (r.path === 'import') {
      renderSearch();
      syncNav('search');
      syncIdentity();
      syncBack();
      openImport();
      return;
    }
    if (r.path === 'project') { if (r.tab) S.tab = r.tab; renderProject(r.arg); }
    else if (r.path === 'company') { S.coPick = r.arg; renderCompany(r.arg || S.companyId); }
    else if (r.path === 'search') renderSearch();
    else if (r.path === 'clauses') renderClauses();
    else if (r.path === 'awards') renderAwards();
    else if (r.path === 'home') renderHome();
    else renderBoard();
    window.scrollTo(0, 0);
    syncNav(r.path);
    syncIdentity();
    syncBack();
    syncHomePlaceholder();
    syncTopFab();
  }

  function syncBack() {
    var b = $('#backBtn');
    if (!b) return;
    var on = navStack.length > 0;
    b.disabled = !on;
    b.style.visibility = on ? 'visible' : 'hidden';   // 首页（无上一页）完全不显示
  }

  function goBack() {
    if (!navStack.length) return;
    var prev = navStack.pop();
    pendingBack = true;
    if (location.hash === prev) { route(); pendingBack = false; }
    else location.hash = prev;
  }

  function syncNav(path) {
    var nav = $('#nav');
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === path || (path === 'project' && a.getAttribute('data-nav') === 'search'));
    });
    nav.querySelector('[data-nav="company"]').setAttribute('href', '#/company/' + S.companyId);
  }

  function syncIdentity() {
    var c = DB.companyById[S.companyId];
    $('#identityBtn').innerHTML = '<span class="dot"></span>' + esc(c.short);
  }

  /* ---------------------------------------------------------- 事件 */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var rid = el.getAttribute('data-rid');
    var id = el.getAttribute('data-id');

    if (act === 'open' && id) {
      e.preventDefault();
      S.tab = 'overview';
      location.hash = '#/project/' + id;
      return;
    }
    if (act === 'noop') return;
    if (act === 'homeSearch') { doHomeSearch(); return; }
    if (act === 'homeEx') { var exi = document.getElementById('homeSearch'); if (exi) exi.value = el.getAttribute('data-w') || ''; doHomeSearch(); return; }
    if (act === 'hmCard') { if (window.__hm) window.__hm.open(parseInt(el.getAttribute('data-idx'), 10)); return; }
    if (act === 'hmDetailBack') { if (window.__hm) window.__hm.close(); return; }
    if (act === 'hmDetailGo') { if (window.__hm) window.__hm.go(); return; }
    if (act === 'hmTurn') { if (window.__hm && window.__hm.turn) window.__hm.turn(parseInt(el.getAttribute('data-d'), 10)); return; }
    if (act === 'dartLogin') { pendingTarget = null; pendingLabel = '标局'; openLoginModal('标局', 'teal'); return; }
    if (act === 'lampToggle') { if (window.__hm && window.__hm.lamp) window.__hm.lamp(); return; }
    if (act === 'aiAnalyze') { aiAnalyze(); return; }
    if (act === 'scrollTop') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (act === 'aiSend') { var aiInp = document.getElementById('aiInput'); aiChat(aiInp ? aiInp.value : ''); return; }
    if (act === 'aiSug') { aiChat(el.getAttribute('data-q') || ''); return; }
    if (act === 'boardInd') {
      S.inds = el.getAttribute('data-ind') ? [el.getAttribute('data-ind')] : [];
      S.q = ''; S.excl = ''; S.time = 'all'; S.amt = 'all'; S.status = 'all'; S.regionId = null; S.sort = 'rec';
      location.hash = '#/search'; return;
    }
    if (act === 'boardAct') {
      var bv = el.getAttribute('data-v');
      S.q = ''; S.excl = ''; S.inds = []; S.regionId = null; S.time = 'all'; S.amt = 'all'; S.status = 'all';
      if (bv === 'urgent') { S.status = 'open'; S.sort = 'deadline'; location.hash = '#/search'; }
      else if (bv === 'qual') { S.status = 'open'; S.sort = 'rec'; location.hash = '#/search'; }
      else if (bv === 'fresh') { S.time = '7'; S.sort = 'new'; location.hash = '#/search'; }
      else if (bv === 'rival') { location.hash = '#/company'; }
      return;
    }
    if (act === 'newsFilter') {
      S.hmNewsFilter = el.getAttribute('data-v') || '全部';
      var nlist = document.getElementById('hmNewsList'); if (nlist) nlist.innerHTML = hmNewsListHTML();
      Array.prototype.forEach.call(document.querySelectorAll('.hm-news-filter'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === S.hmNewsFilter); });
      return;
    }
    if (act === 'newsRefresh') {
      var npanel = document.querySelector('.hm-news-panel');
      if (npanel) { npanel.classList.add('refreshing'); setTimeout(function () { npanel.classList.remove('refreshing'); }, 420); }
      return;
    }
    if (act === 'login') { pendingTarget = null; pendingLabel = '标局'; openLoginModal('标局', 'teal'); return; }
    if (act === 'refreshCaptcha') { drawLoginCaptcha(); var lgc = document.getElementById('lgCode'); if (lgc) lgc.value = ''; lgErr(''); return; }
    if (act === 'loginSubmit') {
      var lv = function (id) { var x = document.getElementById(id); return x ? String(x.value || '').trim() : ''; };
      var vName = lv('lgName'), vPhone = lv('lgPhone'), vJob = lv('lgJob'), vCode = lv('lgCode');
      if (!vName) { lgErr('请输入您的姓名'); var f1 = document.getElementById('lgName'); if (f1) f1.focus(); return; }
      if (!/^1\d{10}$/.test(vPhone)) { lgErr('请输入正确的 11 位手机号'); var f2 = document.getElementById('lgPhone'); if (f2) f2.focus(); return; }
      if (!vJob) { lgErr('请输入您的职务'); var f3 = document.getElementById('lgJob'); if (f3) f3.focus(); return; }
      if (!vCode) { lgErr('请输入验证码'); var f4 = document.getElementById('lgCode'); if (f4) f4.focus(); return; }
      if (vCode.toUpperCase() !== lgCaptchaCode.toUpperCase()) { lgErr('验证码不正确，已刷新，请重新输入'); drawLoginCaptcha(); var f5 = document.getElementById('lgCode'); if (f5) { f5.value = ''; f5.focus(); } return; }
      try { localStorage.setItem('biaoju_login_profile_v1', JSON.stringify({ name: vName, phone: vPhone, job: vJob })); } catch (e999) {}
      setAuthed(true); syncAuthUI(); closeModal();
      toast('欢迎，' + vName + ' · 已登录', 'ok');
      var loginTgt = pendingTarget; pendingTarget = null;
      if (loginTgt && location.hash !== loginTgt) location.hash = loginTgt; else route();
      return;
    }
    if (act === 'demoLogin') {
      setAuthed(true); closeModal(); syncAuthUI();
      var loginTgt = pendingTarget; pendingTarget = null;
      toast('已登录 · 演示身份「鼎新建设」', 'ok');
      if (loginTgt && location.hash !== loginTgt) location.hash = loginTgt; else route();
      return;
    }
    if (act === 'logout') {
      setAuthed(false); syncAuthUI(); pendingTarget = null;
      try { localStorage.removeItem(RECENT_KEY); } catch (e) {}
      toast('已退出登录');
      if (location.hash === '#/home') route(); else location.hash = '#/home';
      return;
    }
    if (act === 'clearRegionQ') { regionQ = ''; var rqi = document.getElementById('regionSearch'); if (rqi) { rqi.value = ''; rqi.focus(); } updateRegionMatches(); return; }
    if (act === 'toggleRegion') {
      e.stopPropagation();
      S.openRegions[rid] = !S.openRegions[rid];
      rebuildRegionTree();
      return;
    }
    if (act === 'region') {
      if (rid === 'R0') {
        S.regionId = null;
        S.openRegions = { R0: true };            // 回到只显示省/直辖市
      } else if (S.regionId === rid) {
        // 再点一次：取消该区域筛选，并收起它的下级
        S.regionId = null;
        S.openRegions[rid] = false;
      } else {
        // 首次点击：选中该区域并展开下级（省 -> 市 -> 县 -> 乡镇），并从根打开祖先路径
        S.regionId = rid;
        var rp = DB.regionById[rid];
        while (rp) { S.openRegions[rp.id] = true; rp = rp.parentId ? DB.regionById[rp.parentId] : null; }
      }
      regionQ = '';
      renderSearch();
      return;
    }
    if (act === 'ind') {
      var ind = el.getAttribute('data-ind');
      var i = S.inds.indexOf(ind);
      if (i >= 0) S.inds.splice(i, 1); else S.inds.push(ind);
      renderSearch();
      return;
    }
    if (act === 'moreInd') { S.moreOpen = !S.moreOpen; renderSearch(); return; }
    if (act === 'srcToggle') { S.srcOpen = !S.srcOpen; renderBoard(); return; }
    if (act === 'resetInd') { S.inds = []; renderSearch(); return; }
    if (act === 'source') {
      var sn = el.getAttribute('data-src');
      var si = S.sources.indexOf(sn);
      if (si >= 0) S.sources.splice(si, 1); else S.sources.push(sn);
      renderSearch();
      return;
    }
    if (act === 'more') {
      S.limit += 60;
      rerenderResults();
      return;
    }
    if (act === 'amt') {
      S.amt = el.getAttribute('data-v');
      if (parseHash().path === 'search') renderSearch();
      else location.hash = '#/search';
      return;
    }
    if (act === 'time' || act === 'status') {
      S[act] = el.getAttribute('data-v');
      renderSearch();
      return;
    }
    if (act === 'sort') {
      S.sort = el.getAttribute('data-v');
      renderSearch();
      return;
    }
    if (act === 'clearQ') { S.q = ''; renderSearch(); return; }
    if (act === 'clearExcl') { S.excl = ''; renderSearch(); return; }
    if (act === 'clearRegion') { S.regionId = null; renderSearch(); return; }
    if (act === 'clearFilters') {
      S.regionId = null; S.inds = []; S.sources = []; S.q = ''; S.excl = ''; S.time = 'all'; S.amt = 'all'; S.status = 'all'; regionQ = '';
      renderSearch();
      return;
    }
    if (act === 'tab') {
      S.tab = el.getAttribute('data-v');
      var r = parseHash();
      if (r.path === 'project') { renderProject(r.arg); window.scrollTo(0, 0); }
      return;
    }
    if (act === 'watch') {
      if (!id) return;
      S.watched[id] = !S.watched[id];
      toast(S.watched[id] ? '已加入关注，开标前 48 小时推送提醒' : '已取消关注', S.watched[id] ? 'ok' : '');
      var rp = parseHash();
      if (rp.path === 'project') renderProject(rp.arg);
      else rerenderResults();
      return;
    }
    if (act === 'doc') {
      e.preventDefault();
      openDoc(id, el.getAttribute('data-clause'));
      return;
    }
    if (act === 'close-modal') { closeModal(); return; }
    if (act === 'back') { goBack(); return; }
    if (act === 'import') { openImport(); return; }
    if (act === 'doImport') { doImport(); return; }
    if (act === 'impSample') {
      var ta = $('#impText');
      if (ta) { ta.value = IMP_SAMPLE; ta.focus(); }
      return;
    }
    if (act === 'switch-co') { openCompanyPicker(); return; }
    if (act === 'setCo') {
      S.companyId = id;
      gngCache = {}; qualCache = {}; compCache = {};
      var rp2 = parseHash();
      if (rp2.path === 'company') { closeModal(); location.hash = '#/company/' + id; }
      else { closeModal(); route(); }
      toast('已切换为 ' + DB.companyById[id].short + ' 视角', 'ok');
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'regionSearch') { regionQ = e.target.value; updateRegionMatches(); }
    if (e.target.id === 'qInput') { S.q = e.target.value; rerenderResults(); }
    if (e.target.id === 'exclInput') { S.excl = e.target.value; rerenderResults(); }
    if (e.target.id === 'coSearch') { var box = document.getElementById('coPickList'); if (box) box.innerHTML = coPickListHTML(e.target.value); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'regionSearch') { e.preventDefault(); var fm = document.querySelector('#regionMatches .tree-match'); if (fm) fm.click(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'homeSearch') { e.preventDefault(); doHomeSearch(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'aiInput') { e.preventDefault(); aiChat(e.target.value); return; }
    if (e.key === 'Enter' && e.target && /^lg(Name|Phone|Job|Code)$/.test(e.target.id || '')) { e.preventDefault(); var lgs = document.querySelector('[data-act="loginSubmit"]'); if (lgs) lgs.click(); return; }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) {
      var hs = document.getElementById('homeSearch');
      if (hs) { e.preventDefault(); hs.focus(); return; }
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && window.__hm && window.__hm.turn) { window.__hm.turn(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key === 'Escape') { if (window.__hm && window.__hm.isDetail && window.__hm.isDetail()) { window.__hm.close(); return; } closeModal(); }
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'impFile' && e.target.files && e.target.files[0]) {
      openImportFromFile(e.target.files[0]);
    }
  });

  /* ---------------------------------------------------------- 启动 */
  window.addEventListener('hashchange', route);

  /* 预热：后台分批计算近 14 天标讯的推演评分，保证「推荐」排序秒开 */
  (function warmRecommend() {
    var list = DB.projects.slice().sort(function (x, y) { return x.publishDate < y.publishDate ? 1 : -1; });
    var i = 0;
    function step() {
      var end = Math.min(i + 120, list.length);
      for (; i < end; i++) risk(list[i]);
      if (i < list.length) setTimeout(step, 16);
    }
    setTimeout(step, 800);
  })();

  var realCount = 0, realLatest = '';
  (function loadRealData() {
    if (!window.REAL_TENDERS || !window.REAL_TENDERS.length) return;
    try {
      var res = DB.api.importProjects(window.REAL_TENDERS);
      realCount = res.added;
      window.REAL_TENDERS.forEach(function (t) {
        var d = t.publishDate || (t.deadline || '').slice(0, 10);
        if (d && d > realLatest) realLatest = d;
      });
      // 数据日期跟随最新真实标讯：同步基准日并重算每条标讯的距开标天数
      if (realLatest && realLatest > DB.today) {
        DB.today = realLatest;
        DB.projects.forEach(function (p) {
          if (p.deadline) p.daysLeft = daysBetween(DB.today, p.deadline);
        });
      }
      buildRegionCount();
    } catch (e) {
      console.warn('真实数据装载失败', e);
    }
  })();

  function clock() {
    var d = new Date(DB.today + 'T09:00:00');
    var wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    $('#clock').textContent = DB.today + ' ' + wd;
  }

  clock();
  syncIdentity();
  syncAuthUI();
  initMobileMenu();
  if (!location.hash) { location.hash = '#/home'; }
  route();
})();
