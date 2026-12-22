/* ============================================================================
   鏍囧眬 路 搴旂敤灞傦紙瑙嗗浘娓叉煋 / 璺敱 / 浜や簰 / 鍥捐〃锛?   ========================================================================== */
(function () {
  'use strict';

  var DB = window.DB;
  var A = DB.api;
  var AMT = window.AmountClass;

  /* ---------------------------------------------------------- 鐘舵€?*/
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

  /* ---------------------------------------------------------- 杩斿洖鏍?*/
  var BUILD = '2026-12-22j';
  var navStack = [];
  var pendingBack = false;
  var curHash = null;

  var LIGHT = {    green: { label: '楂樻綔鏈轰細', short: '寤鸿鎶曟爣', color: '#1F6B4E', cls: 'tag-green', varName: 'green' },
    amber: { label: '绔炰簤婵€鐑?, short: '璋ㄦ厧璇勪及', color: '#A9761F', cls: 'tag-amber', varName: 'amber' },
    red: { label: '楂樺嵄鏍囨', short: '寤鸿鏀惧純', color: '#A83229', cls: 'tag-red', varName: 'red' },
    unknown: { label: '鏁版嵁涓嶈冻', short: '鏁版嵁涓嶈冻', color: '#6B7C8E', cls: 'tag-ink', varName: 'unknown' }
  };

  /* ---------------------------------------------------------- 缂撳瓨 */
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

  /* ---------------------------------------------------------- 宸ュ叿 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { return Number(v).toLocaleString('zh-CN'); }
  function wan(v) { return n(Math.round(v)) + ' 涓囧厓'; }
  function money(v) {
    if (v >= 10000) return (v / 10000).toFixed(2).replace(/\.?0+$/, '') + ' 浜垮厓';
    return n(Math.round(v)) + ' 涓囧厓';
  }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 0 : d) + '%'; }
  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
  function addDaysStr(d, k) { return new Date(Date.parse(d + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10); }
  function cd(p) {
    var d = p.daysLeft;
    if (d == null) return { t: '寮€鏍囨椂闂存湭杞芥槑', cls: 'cd-normal' };
    if (d < 0) return { t: '宸插紑鏍?' + (-d) + ' 澶?, cls: 'cd-normal' };
    if (d === 0) return { t: '浠婃棩寮€鏍?, cls: 'cd-hot' };
    if (d <= 3) return { t: '浠呭墿 ' + d + ' 澶?, cls: 'cd-hot' };
    if (d <= 7) return { t: '杩樺墿 ' + d + ' 澶?, cls: 'cd-soon' };
    return { t: '杩樺墿 ' + d + ' 澶?, cls: 'cd-normal' };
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

  /* ---------------------------------------------------------- 鍥捐〃 */
  function trendSVG(points, color) {
    color = color || '#1F6B4E';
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
    if (!values.length) return '<div class="hint" style="padding:20px;color:#93A1AE">鏆傛棤鎶ヤ环鏍锋湰</div>';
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
      '<div class="hint" style="font-size:11px;color:#93A1AE;margin-top:2px">妯酱锛氫笅娴巼鍖洪棿锛?锛夈€€绾佃酱锛氭姇鏍囨鏁?/div>';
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
        '" stroke="#1F6B4E" stroke-width="' + w.toFixed(1) + '" stroke-opacity="' + (0.12 + Math.min(0.5, it.overlap * 0.03)).toFixed(2) + '"/>';
      var r = 9 + Math.min(9, (it.winRate || 0) * 18);
      var col = it.abnormal >= 55 ? '#A83229' : (it.abnormal >= 35 ? '#A9761F' : '#4A5C6E');
      nodes += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#fff" stroke="' + col + '" stroke-width="1.6"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y + r + 12).toFixed(1) + '" text-anchor="middle" font-size="10" fill="#4A5C6E">' + esc(it.company.short) + '</text>' +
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
      return '<div class="bar-row"><span style="color:#4A5C6E">' + esc(it.label) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + w.toFixed(1) + '%;background:' + (color || '#1F6B4E') + '"></div></div>' +
        '<span class="bar-val">' + esc(it.text) + '</span></div>';
    }).join('');
  }

  /* ---------------------------------------------------------- 鍖哄煙鏍?*/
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
    // 鐩磋緰甯傦細鐪佷笅鍙湁涓€涓悓鍚嶃€屽競銆嶈妭鐐癸紝鐩存帴灞曞紑鎴愪笅杈栧尯鍘匡紝閬垮厤閲嶅涓€灞?    if (kids.length === 1) {
      var only = DB.regionById[kids[0]];
      if (only && only.name === r.name && only.children && only.children.length) kids = only.children;
    }
    var open = !!S.openRegions[rid];
    var hasKids = kids.length > 0;
    var isOn = (rid === 'R0' && !S.regionId) || S.regionId === rid;
    var html = '<div class="tree-node ' + (isOn ? 'on' : '') + ' lv-' + depth + '" data-act="region" data-rid="' + rid + '">' +
      '<span class="tree-caret ' + (open ? 'open' : '') + ' ' + (hasKids ? '' : 'leaf') + '" data-act="toggleRegion" data-rid="' + rid + '">鈻?/span>' +
      '<span class="tree-name">' + esc(r.name) + '</span>' +
      '<span class="tree-count">' + (regionCount[rid] || 0) + '</span></div>';
    if (hasKids) {
      if (!open) return html; // 鎳掓覆鏌擄細鎶樺彔鏃朵笉鐢熸垚瀛愯妭鐐癸紝閬垮厤 3.8 涓囦釜鑺傜偣涓€娆℃€ц繘 DOM
      html += '<div class="tree-children">';
      kids.forEach(function (kid) { html += treeHTML(kid, depth + 1); });
      html += '</div>';
    }
    return html;
  }

  /* ---------------------------------------------------------- 閲戦鍒嗙被 */
  function amtCell(c, count, total, activeKey) {
    var share = total ? count / total * 100 : 0;
    var missing = c.key === 'na';
    var tip = missing ? '棰勭畻鏈浇鏄庯細涓嶈ˉ鍊笺€佷笉鍙備笌鍒嗘。' :
      '閲戦鍒嗙被 ' + c.code + ' 绫?路 ' + c.name + '锛氶绠?' + c.range + '锛堝惈涓嬮檺銆佷笉鍚笂闄愶級';
    return '<button type="button" class="amt-cell' + (missing ? ' amt-na' : '') + (activeKey === c.key ? ' on' : '') +
      '" data-act="amt" data-v="' + c.key + '" title="' + esc(tip) + '">' +
      '<span class="amt-cell-top"><i class="amt-code">' + esc(c.code) + '</i><span class="amt-cell-name">' + esc(c.name) + '</span></span>' +
      '<span class="amt-cell-range">' + esc(c.range) + '</span>' +
      '<span class="amt-cell-count"><b class="num">' + n(count) + '</b> 鏉?em>' + share.toFixed(1) + '%</em></span>' +
      '<span class="amt-bar"><i style="width:' + share.toFixed(2) + '%"></i></span></button>';
  }

  function amountOverview(baseList, scopeLabel, activeKey) {
    if (activeKey == null) activeKey = S.amt;
    var c = AMT.counts(baseList);
    var total = c.total;
    var cells = AMT.classes.map(function (x) { return amtCell(x, c[x.key] || 0, total, activeKey); }).join('') +
      amtCell(AMT.missing, c[AMT.missing.key] || 0, total, activeKey);
    return '<div class="card amt-card">' +
      '<div class="amt-card-head"><div><b>閲戦鍒嗙被</b><span>鎸夐噰璐绠楋紙涓囧厓锛夊垎 7 妗?路 鍚笅闄愪笉鍚笂闄?/span></div>' +
      '<button type="button" class="amt-reset" data-act="amt" data-v="all"' + (activeKey === 'all' ? ' disabled' : '') + '>鏌ョ湅鍏ㄩ儴閲戦</button></div>' +
      '<div class="amt-grid">' + cells + '</div>' +
      '<div class="amt-note">' + esc(scopeLabel || '鎸夊綋鍓嶇瓫閫夎寖鍥达紙涓嶅惈閲戦鏉′欢锛?) + ' 路 鍏?' + n(total) +
      ' 鏉★紝鍏朵腑棰勭畻鏈浇鏄?' + n(c[AMT.missing.key] || 0) + ' 鏉°€傜己澶变笉琛ュ€硷紝鍗曞垪銆屾湭杞芥槑銆嶏紱鐐瑰嚮浠讳竴妗ｅ彲鎸夎閲戦鍒嗙被绛涢€夈€傞噾棰濆垎妗ｄ粎鐢ㄤ簬妫€绱㈠垎灞傦紝涓嶆瀯鎴愭硶瀹氬繀椤绘嫑鏍囪瀹氥€?/div>' +
      '</div>';
  }

  /* ---------------------------------------------------------- 绛涢€?*/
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
        if (ao !== bo) return bo - ao;            // 鏈紑鏍囦紭鍏堬紝宸叉埅姝㈢殑娌夊簳
        var sa = risk(a).score, sb = risk(b).score;
        if (sa == null && sb != null) return 1;   // 鎷掑垽锛堟棤璇勫垎锛夐」娌夊簳
        if (sb == null && sa != null) return -1;
        var d = (sb == null ? 0 : sb) - (sa == null ? 0 : sa);   // 鍏跺唴鎸夋帹婕旇瘎鍒?        if (d !== 0) return d;
        return tieKey(a) - tieKey(b);            // 鍚屽垎闅忔満杞崲锛屾瘡娆℃墦寮€鐪嬪埌鐨勪笉瀹屽叏涓€鏍?      });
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

  /* ---------------------------------------------------------- 缁勪欢鐗囨 */
  function lightTag(r, big) {
    var L = LIGHT[r.light];
    return '<span class="tag ' + L.cls + ' tag-dot">' + (r.score == null ? '鏁版嵁涓嶈冻 路 涓嶅弬涓庤瘎鍒嗘帓搴? : L.short + ' 路 ' + r.score + ' 鍒?) + '</span>';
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
      '<span class="m"><span class="lbl">閲囪喘浜?/span><b>' + esc(p.buyerName) + '</b></span>' +
      '<span class="m"><span class="lbl">鍦板尯</span><b>' + esc(p.county || p.city || p.province || '鏈爣娉?) + '</b></span>' +
      '<span class="m"><span class="lbl">寮€鏍?/span><b>' + p.deadline + '</b><span class="countdown ' + c.cls + '">' + c.t + '</span></span>' +
      '</div></div>' +
      '<div class="tender-budget"><div class="v num">' + (acMissing ? '鏈浇鏄? : n(Math.round(p.budget))) + '</div>' +
      '<div class="u">' + (acMissing ? '棰勭畻缂哄け涓嶈ˉ鍊? : '涓囧厓 路 ' + esc(p.category)) + '</div>' +
      '<div class="amt-badge' + (acMissing ? ' amt-na' : '') + '" title="' + esc(acMissing ? '棰勭畻鏈浇鏄庯細涓嶅弬涓庨噾棰濆垎妗? : '閲戦鍒嗙被锛氶绠?' + ac.range + '锛堝惈涓嬮檺銆佷笉鍚笂闄愶級') + '">' +
      (acMissing ? '閲戦鏈浇鏄? : esc(ac.code + ' 绫?路 ' + ac.name)) + '</div></div>' +
      '</div>' +
      '<div class="tender-bottom">' +
      '<div class="tender-tags">' +
      '<span class="tag ' + L.cls + ' tag-dot">' + L.short + '</span>' +
      '<span class="tag tag-blue" title="' + esc(p.sources.join('銆?)) + '">' + esc(srcShort(p.source)) + (p.sourceCount > 1 ? ' +' + (p.sourceCount - 1) : '') + '</span>' +
      (p.real ? '<span class="tag tag-green">鐪熷疄鎶撳彇</span>' : (p.imported ? '<span class="tag tag-amber">澶栭儴瀵煎叆</span>' : '')) +
      '<span class="tag">' + esc(p.industry) + '</span>' +
      (p.imported ? '<span class="tag tag-ink">鏃犲師鏂囨潯娆?路 涓嶅仛璧勬牸鍒ゅ畾</span>' : '<span class="tag ' + (q.passed === q.total ? 'tag-green' : 'tag-red') + '">璧勬牸 ' + q.passed + '/' + q.total + '</span>' +
      '<span class="tag">閲嶅彔瀵规墜 ' + r.strongCount + ' 瀹?/span>') +
      (p.buyer && p.buyer.topShare >= 0.7 ? '<span class="tag tag-red">鐢叉柟缁戝畾 ' + Math.round(p.buyer.topShare * 100) + '%</span>' : '') +
      '</div>' +
      '<div class="tender-actions">' +
      '<button class="mini-btn" data-act="watch" data-id="' + p.id + '">' + (watches ? '鈽?宸插叧娉? : '鈽?鍏虫敞') + '</button>' +
      '<button class="mini-btn" data-act="open" data-id="' + p.id + '">璁炬矙鐩樻帹婕?鈫?/button>' +
      '</div></div></article>';
  }

  /* ---------------------------------------------------------- 鐪嬫澘 */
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
      var won = DB.bidsOf(p.id).some(function (b) { return b.companyId === S.companyId && b.result === '涓爣'; });
      return (rr.light === 'green') === won;
    });
    var reviews = myPast.slice().sort(function (a, b) { return a.deadline < b.deadline ? 1 : -1; }).slice(0, 4);

    var trend = halfYearPoints(S.companyId);
    var regions = regionBreakdown(S.companyId).slice(0, 4);

    var hot = DB.projects.filter(function (p) { return p.daysLeft >= 0 && p.daysLeft <= 7; }).length;
    var recent = DB.projects.filter(function (p) { return daysBetween(p.publishDate, DB.today) <= 30; });
    var mx = recent.length ? recent.reduce(function (m, p) { return p.budget > m.budget ? p : m; }) : null;

    html(
      '<div class="page-head"><div>' +
      '<h1 class="page-title">鎯呮姤鐪嬫澘<span class="accent"> 路 </span>' + esc(co.short) + '</h1>' +
      '<p class="page-desc">鏁版嵁鎴嚦 ' + DB.today + ' 路 瑕嗙洊 ' + st.counties + ' 涓尯鍘?/ 涔￠晣琛楅亾 路 ' + st.sources + ' 涓嫑鏍囧钩鍙? + (realCount ? ' 路 鍏朵腑鐪熷疄鎶撳彇 ' + realCount + ' 鏉? : '') + ' 路 鍏ㄩ儴鎸囨爣鍩轰簬鎶曟爣鏄庣粏瀹炴椂璁＄畻</p>' +
      '</div><div class="page-head-right">' +
      '<button class="btn btn-ghost btn-sm" data-act="switch-co">鍒囨崲浼佷笟韬唤</button>' +
      '<a class="btn btn-green btn-sm" href="#/search">杩涘叆鏍囪妫€绱?/a>' +
      '</div></div>' +

      '<div class="grid g-4">' +
      kpi('k-blue', '鍦ㄥ簱鏍囪', n(st.total) + '<small>鏉?/small>', '杩?30 澶╂柊澧?' + recent.length + ' 鏉?) +
      kpi('k-amber', '鏈潵 7 澶╁紑鏍?, n(hot) + '<small>鏉?/small>', '闇€浼樺厛鍐崇瓥鐨勬爣娈?) +
      kpi('k-red', '楂樺嵄鏍囨', n(st.highRisk) + '<small>鏉?/small>', '閲囪喘鏂归珮搴︾粦瀹氬崟涓€渚涘簲鍟?) +
      kpi('k-green', '鎴戠殑绔炰簤鍦?, n(circle.length) + '<small>瀹?/small>', '杩?3 骞村悓鍦?鈮?3 娆?) +
      '</div>' +

      '<div style="margin-top:16px">' + amountOverview(DB.projects, '鍏ㄥ簱锛堝惈婕旂ず鏍蜂緥锛?, 'all') + '</div>' +

      '<div class="grid g-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>浠婃棩鍐崇瓥鎽樿</h3><span class="hint">鐢辩粨鏋勫寲鏁版嵁鐢熸垚 路 鍙函婧?/span></div>' +
      '<div class="card-pad" style="display:flex;flex-direction:column;gap:10px">' + digest(co, heroes, circle) + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>鎴戠殑灞ョ害瀹炲姏</h3><a class="hint" href="#/company/' + S.companyId + '">鏌ョ湅瀹屾暣鐢诲儚 鈫?/a></div>' +
      '<div class="card-pad">' +
      '<div style="display:flex;gap:26px;margin-bottom:6px">' +
      '<div><div class="kpi-label">杩?3 骞翠腑鏍?/div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + awards.length + ' <span style="font-size:12px;font-weight:400;color:#6E7E8E">椤?/span></div></div>' +
      '<div><div class="kpi-label">涓爣鎬婚</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + money(totalAmt) + '</div></div>' +
      '<div><div class="kpi-label">鑳滅巼</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + pct(A.fingerprint(S.companyId).winRate) + '</div></div>' +
      '</div>' + trendSVG(trend) + '</div></div>' +
      '</div>' +

      '<div class="section"><div class="section-head"><h2>涓夌洀鐏?路 浠婃棩閲嶇偣鏍囩殑</h2><span class="hint" style="font-size:12px;color:#93A1AE">浠?' + up.length + ' 涓湭寮€鏍囨爣娈典腑鍙栫孩 / 榛?/ 缁夸笁绉嶅吀鍨嬬粨璁?/span></div>' +
      '<div class="grid g-3">' + heroes.map(heroCard).join('') + '</div></div>' +

      '<div class="section"><div class="section-head"><h2>楂樻綔鏈轰細鎺ㄨ崘</h2><a class="more" href="#/search">鍏ㄩ儴鏍囪 鈫?/a></div>' +
      (recs.length ? recs.map(function (x) { return tenderCard(x.p); }).join('') : '<div class="empty">鏆傛棤绗﹀悎鏉′欢鐨勬満浼?/div>') +
      '</div>' +

      '<div class="section"><div class="section-head"><h2>寮€鏍囩粨鏋滃鐩?路 鎺ㄦ紨鏍￠獙<span style="font-size:11px;font-weight:400;color:#A9761F;margin-left:8px">婕旂ず鏍蜂緥鏁版嵁锛堝悎鎴愶級</span></h2>' +
      '<span class="hint" style="font-size:12px;color:#93A1AE">鍘嗗彶 ' + myPast.length + ' 涓悓鍦烘爣娈典腑锛屾帹婕旂粨璁轰笌瀹為檯缁撴灉涓€鑷?' + hits.length + ' 涓紙' + (myPast.length ? Math.round(hits.length / myPast.length * 100) : 0) + '%锛?/span></div>' +
      '<div class="card">' + reviews.map(reviewRow).join('') + '</div></div>' +

      '<div class="section"><div class="section-head"><h2>鏁版嵁婧愯鐩?路 ' + st.sources + ' 涓嫑鏍囧钩鍙?/h2>' +
      '<span class="hint" style="font-size:12px;color:#93A1AE">鍚屼竴鏍囨澶氬钩鍙板悓姝ユ椂鎸夐」鐩紪鍙峰綊涓€锛屾爣璁笉閲嶅璁℃暟</span></div>' +
      '<div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>鍚勫钩鍙版敹褰曢噺</h3><span class="hint">鍘婚噸鍚庢潯鏁?/span></div><div class="card-pad">' +
      (function () {
        var all = DB.sourceStats.slice().sort(function (a, b) { return b.count - a.count; });
        var rows = S.srcOpen ? all : all.slice(0, 10);
        var out = barRows(rows.map(function (x) { return { label: x.name, value: x.count, text: n(x.count) + ' 鏉? }; }), '#2A527A');
        if (all.length > 10) {
          out += '<div style="display:flex;justify-content:center;margin-top:12px">' +
            '<button class="btn btn-ghost btn-sm" data-act="srcToggle">' +
            (S.srcOpen ? '鏀惰捣 鈻? : '灞曞紑鍏ㄩ儴 ' + all.length + ' 涓钩鍙?鈻?) + '</button></div>';
        }
        return out;
      })() +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>鑱氬悎涓庡幓閲?/h3><span class="hint">瀹樻柟婧愪负涓伙紝鑱氬悎骞冲彴浜屾鍒嗗彂</span></div><div class="card-pad">' +
      '<div style="display:flex;gap:26px;margin-bottom:12px">' +
      '<div><div class="kpi-label">鍘婚噸鍚庢爣璁?/div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + n(st.total) + ' <span style="font-size:12px;font-weight:400;color:#6E7E8E">鏉?/span></div></div>' +
      '<div><div class="kpi-label">骞冲彴鍘熷鏀跺綍</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + n(sourceRaw) + ' <span style="font-size:12px;font-weight:400;color:#6E7E8E">鏉?/span></div></div>' +
      '<div><div class="kpi-label">鍗曟爣骞冲潎鏉ユ簮</div><div style="font-family:var(--serif);font-size:24px;font-weight:700">' + (st.total ? (sourceRaw / st.total).toFixed(1) : '0') + ' <span style="font-size:12px;font-weight:400;color:#6E7E8E">涓?/span></div></div>' +
      '</div>' +
      '<div style="font-size:12px;color:#6E7E8E;line-height:1.9">' +
      '<b>瀹樻柟婧?/b>锛氬叏鍥藉叕鍏辫祫婧愪氦鏄撳钩鍙般€佷腑鍥芥斂搴滈噰璐綉銆佷腑鍥芥嫑鏍囨姇鏍囧叕鍏辨湇鍔″钩鍙般€佷腑鍥芥嫑鏍囨姇鏍囩綉 鈥斺€?鎸夎涓氳嚜鍔ㄥ綊浣嶏紝浣滀负鏍囪涓绘潵婧愩€?br>' +
      '<b>鑱氬悎婧?/b>锛氬崈閲岄┈鎷涙爣缃戙€佸墤楸兼爣璁€佸鏍囧疂锛堢櫨搴︼級銆佷箼鏂瑰疂鎷涙爣銆佺珛杈炬爣璁€佹瘮鍦版爣璁綉銆侀噰璐笌鎷涙爣缃?鈥斺€?浣滀负浜屾鍒嗗彂婧愶紝' + n(st.multiSource) + ' 鏉℃爣璁 2 涓互涓婂钩鍙板悓鏃舵敹褰曪紝椤甸潰宸插悎骞跺睍绀哄苟淇濈暀鍏ㄩ儴鏉ユ簮銆? +
      '</div></div></div></div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>鏍稿績绔炰簤鍦?/h3><span class="hint">鎸夊悓鍦烘鏁版帓搴?/span></div><div class="card-pad">' +
      circle.slice(0, 5).map(function (c) {
        return '<div style="display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px dashed #EDF0F2">' +
          '<div style="flex:1;min-width:0">' + coLink(c.company.id, c.company.name) +
          '<div style="font-size:11.5px;color:#6E7E8E">鑳滅巼 ' + pct(c.winRate) + ' 路 寮傚父鎸囨暟 ' + c.abnormal + '</div></div>' +
          '<div style="width:110px"><div class="bar-track"><div class="bar-fill" style="width:' + (c.overlap / Math.max(1, circle[0].overlap) * 100) + '%"></div></div></div>' +
          '<div class="num" style="font-size:12px;color:#4A5C6E;width:52px;text-align:right">' + c.overlap + ' 娆?/div></div>';
      }).join('') +
      (circle.length ? '' : '<div class="empty" style="padding:24px">鏆傛棤鍚屽満璁板綍</div>') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>鎴戠殑涓爣鍖哄煙鍒嗗竷</h3><span class="hint">鎸変腑鏍囬噾棰?/span></div><div class="card-pad">' +
      barRows(regions, '#2A527A') + '</div></div>' +
      '</div></div>'
    );
  }

  function kpi(cls, label, value, foot) {
    return '<div class="kpi ' + cls + '"><div class="kpi-label">' + label + '</div>' +
      '<div class="kpi-value">' + value + '</div><div class="kpi-foot">' + foot + '</div></div>';
  }

  function digest(co, heroes, circle) {
    if (!heroes.length) return '<div class="empty" style="padding:20px">鏆傛棤鏈紑鏍囨爣娈?/div>';
    var h1 = heroes[0], h3 = heroes[2] || heroes[1] || heroes[0];
    var r1 = risk(h1), r3 = risk(h3);
    var fp = A.fingerprint(S.companyId);
    var strong = circle.filter(function (c) { return c.overlap >= 8; });
    var avgComp = strong.length ? strong.reduce(function (s, c) { return s + (A.fingerprint(c.company.id).avgDisc || 0); }, 0) / strong.length : 0;
    var topName = circle.length ? esc(coName(circle[0].company.id)) : '鈥?;
    var topOverlap = circle.length ? circle[0].overlap : 0;
    var items = [
      ['椋庨櫓棰勮', '<b>' + esc(h1.buyerName) + '</b>锛? + esc(r1.factors[0].t) + ' 鈥斺€?' + esc(r1.factors[0].v) + '銆傛帹婕旂粨璁猴細' + LIGHT[r1.light].short + '銆?],
      ['绔炰簤鏍煎眬', '涓庝綘鍚屽満 鈮?8 娆＄殑浼佷笟鍏?<b>' + strong.length + '</b> 瀹讹紝鍏朵腑 <b>' + topName + '</b> 鍚屽満 ' + topOverlap + ' 娆★紝鏄綘鍦ㄦ湰鍦版渶澶х殑闅愬舰瀵规墜銆?],
      ['鎶ヤ环绌洪棿', '浣犵殑鍘嗗彶涓嬫诞鐜囦腑鏋负 <b>' + fp.avgDisc + '%</b>锛岀珵浜夊湀鍧囧€间负 <b>' + (avgComp ? avgComp.toFixed(1) : '鈥?) + '%</b>锛岃嫢鎸夊钩琛″瀷绛栫暐搴旀姤涓嬫诞 ' + (avgComp ? (avgComp * 0.6 + fp.avgDisc * 0.4).toFixed(1) : fp.avgDisc) + '% 闄勮繎銆?],
      ['鏈轰細鎻愮ず', '<b>' + esc(h3.title.slice(0, 18)) + '鈥?/b> 璧勬牸鏉′欢 ' + qual(h3).passed + '/' + qual(h3).total + '锛岄噰璐柟鏂版嫇锛屾帹婕旂粨璁猴細' + LIGHT[r3.light].short + '銆?]
    ];
    return items.map(function (it) {
      return '<div style="display:flex;gap:10px;font-size:12.5px;line-height:1.7">' +
        '<span class="tag tag-ink" style="flex:0 0 auto;margin-top:2px">' + it[0] + '</span>' +
        '<span style="color:#28394A">' + it[1] + '</span></div>';
    }).join('');
  }

  function reviewRow(p) {
    var bids = DB.bidsOf(p.id);
    var win = bids.filter(function (b) { return b.result === '涓爣'; })[0];
    var mine = bids.filter(function (b) { return b.companyId === S.companyId; })[0];
    var r = risk(p);
    var L = LIGHT[r.light];
    var hit = (r.light === 'green') === !!(mine && mine.result === '涓爣');
    return '<div style="display:flex;align-items:center;gap:16px;padding:13px 18px;border-bottom:1px solid #EDF0F2">' +
      '<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600;line-height:1.5">' + esc(p.title) + '</div>' +
      '<div style="font-size:11.5px;color:#6E7E8E;margin-top:3px">寮€鏍?' + p.deadline + ' 路 ' + esc(p.county + p.town) + ' 路 棰勭畻 ' + n(Math.round(p.budget)) + ' 涓?/div></div>' +
      '<div style="text-align:right;min-width:150px">' +
      (win ? '<div style="font-size:12.5px">' + esc(coName(win.companyId)) + ' <span class="num">' + n(win.price) + ' 涓?/span></div>' +
        '<div style="font-size:11px;color:#93A1AE">涓爣涓嬫诞 ' + win.discount.toFixed(1) + '%</div>' : '') +
      '</div>' +
      '<div style="text-align:right;min-width:112px"><span class="tag ' + L.cls + ' tag-dot">鎺ㄦ紨 ' + L.short + '</span>' +
      '<div style="font-size:11px;color:' + (hit ? '#1F6B4E' : '#A83229') + ';margin-top:4px">' + (hit ? '缁撹鍛戒腑' : '涓庣粨鏋滀笉绗?) + '</div></div></div>';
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
      '<div style="display:flex;align-items:baseline;gap:6px"><span class="num" style="font-family:var(--serif);font-size:22px;font-weight:700">' + n(Math.round(p.budget)) + '</span><span style="font-size:11.5px;color:#6E7E8E">涓囧厓</span>' +
      '<span style="margin-left:auto;font-size:11.5px;color:#6E7E8E">' + esc(p.county + p.town) + '</span></div>' +
      '<div style="margin-top:10px;padding-top:9px;border-top:1px dashed #EDF0F2;font-size:12px;color:#6E7E8E;line-height:1.6">' +
      '<b style="color:' + L.color + '">' + r.label + '锛? + r.score + ' 鍒嗭級</b> 路 ' + esc(top.t) + '</div></div>';
  }

  /* ---------------------------------------------------------- 妫€绱㈤〉 */
  function renderSearch() {
    S.limit = 60;
    var baseInds = DB.industries;
    var list = filtered();
    var baseList = filtered(true);
    var amtChips = [['all', '涓嶉檺']].concat(AMT.classes.map(function (x) {
      return [x.key, x.code + ' ' + x.name + ' ' + x.range];
    }), [[AMT.missing.key, '鏈浇鏄?]]);
    setPageSources(list);
    html(
      '<div class="page-head"><div>' +
      '<h1 class="page-title">鏍囪妫€绱?span class="accent"> 路 </span>鍥涚骇涓嬫矇</h1>' +
      '<p class="page-desc">鐪?鈫?甯?鈫?鍖哄幙 鈫?涔￠晣琛楅亾閫愮骇閿佸畾锛岃鐩?31 涓渷绾ц鏀垮尯 路 鏀寔琛屼笟鐭╅樀銆佹暟鎹潵婧愪笌璐熷悜鎺掗櫎</p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">褰撳墠韬唤 ' + esc(DB.companyById[S.companyId].short) + '</span></div></div>' +

      '<div class="search-layout">' +
      '<aside class="filter-panel">' +
      '<div class="filter-head"><strong>绛涢€夋潯浠?/strong><button data-act="clearFilters">娓呯┖</button></div>' +
      '<div class="filter-body">' +
      '<div class="filter-group"><div class="fg-title">鎵€鍦ㄥ尯鍩?<span>鍙€愮骇涓嬮捇</span></div>' +
      '<div class="tree" id="tree">' + treeHTML('R0', 0) + '</div></div>' +
      '<div class="filter-group"><div class="fg-title">鎵€灞炶涓? +
      '<button class="fg-reset" data-act="resetInd">閲嶇疆</button></div>' +
      '<div class="chips">' + baseInds.map(function (ind) {
        return '<button class="chip ' + (S.inds.indexOf(ind) >= 0 ? 'on' : '') + '" data-act="ind" data-ind="' + ind + '">' + ind + '</button>';
      }).join('') +
      (S.moreOpen ? (DB.extraIndustries || []).map(function (ind) {
        return '<button class="chip ' + (S.inds.indexOf(ind) >= 0 ? 'on' : '') + '" data-act="ind" data-ind="' + ind + '">' + ind + '</button>';
      }).join('') : '') +
      '<button class="chip chip-more" data-act="moreInd">' + (S.moreOpen ? '鏀惰捣 鈻? : '灞曞紑 鈻?) + '</button>' +
      '</div></div>' +

      '<div class="filter-group"><div class="fg-title">鍏抽敭璇?/div>' +
      '<input class="input" id="qInput" placeholder="椤圭洰鍚嶇О / 閲囪喘浜?/ 缂栧彿" value="' + esc(S.q) + '">' +
      '<div class="fg-title" style="margin:10px 0 6px">鎺掗櫎璇?/div>' +
      '<input class="input" id="exclInput" placeholder="濡傦細鐗╀笟銆侀鍫傦紝鍛戒腑鍗冲墧闄? value="' + esc(S.excl) + '">' +
      '</div>' +
      '<div class="filter-group"><div class="fg-title">鍙戝竷鏃堕棿</div><div class="chips">' +
      [['all', '涓嶉檺'], ['7', '杩?7 澶?], ['30', '杩?30 澶?], ['90', '杩?90 澶?]].map(function (t) {
        return '<button class="chip ' + (S.time === t[0] ? 'on' : '') + '" data-act="time" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="filter-group"><div class="fg-title">閲戦鍒嗙被 <span>棰勭畻 路 鍚笅闄愪笉鍚笂闄?/span></div><div class="chips">' +
      amtChips.map(function (t) {
        return '<button class="chip ' + (S.amt === t[0] ? 'on' : '') + '" data-act="amt" data-v="' + t[0] + '">' + esc(t[1]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="filter-group"><div class="fg-title">鏍囨鐘舵€?/div><div class="chips">' +
      [['all', '鍏ㄩ儴'], ['open', '鏈紑鏍?], ['closed', '宸插紑鏍?]].map(function (t) {
        return '<button class="chip ' + (S.status === t[0] ? 'on' : '') + '" data-act="status" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div>' +
      '</div></aside>' +

      '<section>' +
      '<div class="result-bar">' +
      '<div class="result-count" id="resultCount"></div>' +
      '<div class="result-tools">' +
      '<div class="seg">' + [['rec', '鎺ㄨ崘'], ['new', '鏈€鏂板彂甯?], ['deadline', '寮€鏍囨椂闂?], ['budget', '棰勭畻']].map(function (t) {
        return '<button data-act="sort" data-v="' + t[0] + '" class="' + (S.sort === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '</div></div>' +
      '<div id="amtOverview">' + amountOverview(baseList) + '</div>' +
      '<div id="resultList">' + listHTML(list) + '</div>' +
      '</section></div>'
    );
    updateResultCount(list.length);
  }

  function listHTML(list) {
    var shown = list.slice(0, S.limit);
    var html_ = shown.length ? shown.map(tenderCard).join('') : '';
    if (!list.length) {
      var indHasData = S.inds.length ? DB.projects.some(function (p) { return S.inds.indexOf(p.industry) >= 0; }) : true;
      html_ = '<div class="empty card"><div class="big">娌℃湁鍖归厤鐨勬爣娈?/div>' +
        (!indHasData ? '鎵€閫夎涓氭殏鏃犳敹褰曟爣璁紙鍒嗙被宸查鐣欙紝鏁版嵁鎺ュ叆鍚庤嚜鍔ㄥ嚭鐜帮級' : '璇曡瘯鏀惧鍖哄煙銆佽涓氭垨鏃堕棿鏉′欢') + '</div>';
    } else if (list.length > shown.length) {
      html_ += '<button class="btn btn-ghost" style="width:100%;height:38px;margin-top:4px" data-act="more">鍔犺浇鏇村锛堣繕鏈?' + (list.length - shown.length) + ' 鏉★級</button>';
    }
    return html_;
  }

  function updateResultCount(count) {
    var el = $('#resultCount');
    if (el) el.innerHTML = '鍏?<b>' + count + '</b> 鏉℃爣璁?路 褰撳墠韬唤 <b>' + esc(DB.companyById[S.companyId].short) + '</b> 瑙嗚鎺ㄦ紨';
  }

  function rerenderResults() {
    var list = filtered();
    $('#resultList').innerHTML = listHTML(list);
    updateResultCount(list.length);
    var ov = $('#amtOverview');
    if (ov) ov.innerHTML = amountOverview(filtered(true));
  }

  /* ---------------------------------------------------------- 璇︽儏椤?*/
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
    var tabs = [['overview', '鏍囩殑姒傚喌'], ['decision', '鑳滅巼鎺ㄦ紨'], ['compete', '绔炰簤鐢诲儚'], ['qualify', '璧勬牸瀹℃煡'], ['source', '鍘熸枃婧簮'], ['risk', '灞ョ害椋庨櫓'], ['finance', '璐㈠姟涓庝粯娆?]];

    html(
      '<div class="crumbs"><a href="#/board">鎯呮姤鐪嬫澘</a><span class="sep">/</span><a href="#/search">鏍囪妫€绱?/a>' +
      '<span class="sep">/</span><span>' + esc(p.province) + ' 路 ' + esc(p.county + p.town) + '</span><span class="sep">/</span><span>' + esc(p.industry) + '</span></div>' +

      '<div class="detail-head risk-' + r.light + '">' +
      '<h1 class="detail-title">' + esc(p.title) + '</h1>' +
      '<div class="detail-meta">' +
      '<span class="item"><span class="lbl">椤圭洰缂栧彿</span><b class="num">' + (p.code || '鏈浇鏄?) + '</b></span>' +
      '<span class="item"><span class="lbl">閲囪喘浜?/span><b>' + esc(p.buyerName || '鏈浇鏄?) + '</b></span>' +
      '<span class="item"><span class="lbl">浠ｇ悊鏈烘瀯</span><b>' + esc(p.agent) + '</b></span>' +
      '<span class="item"><span class="lbl">寮€鏍?/span><b>' + (p.deadline ? p.deadline + ' 09:30' : '鏈浇鏄?) + '</b><span class="countdown ' + c.cls + '">' + c.t + '</span></span>' +
      '<span class="item"><span class="lbl">鏉ユ簮</span><b>' + esc(p.source) + '</b></span>' +
      '</div>' +
      '<div class="detail-toolbar">' +
      '<div class="budget-big"><span class="v num">' + (p.budget > 0 ? n(Math.round(p.budget)) : '鏈浇鏄?) + '</span><span class="u">' + (p.budget > 0 ? '涓囧厓 閲囪喘棰勭畻' : '棰勭畻锛堢己澶变笉琛ュ€硷級') + ' 路 ' + esc(p.category) + ' 路 ' + esc(ac.key === 'na' ? '閲戦鏈浇鏄庯紙涓嶅弬涓庡垎妗ｏ級' : '閲戦 ' + ac.code + ' 绫?路 ' + ac.name + '锛? + ac.range + '锛?) + '</span></div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<span class="tag ' + L.cls + ' tag-dot">' + (r.score == null ? '鏁版嵁涓嶈冻 路 鏆備笉鍒ゆ柇' : L.short + ' 路 ' + r.score + ' 鍒?) + '</span>' +
      (p.daysLeft == null ? '<span class="tag tag-ink">寮€鏍囨椂闂存湭杞芥槑</span>' : p.daysLeft < 0 ? '<span class="tag tag-ink">宸插紑鏍?路 澶嶇洏</span>' : '<span class="tag tag-ink">鏈紑鏍?/span>') +
      '<button class="btn btn-ghost btn-sm" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '鈽?宸插叧娉? : '鈽?鍔犲叆鍏虫敞') + '</button>' +
      '<button class="btn btn-sm" data-act="doc" data-id="' + p.id + '" data-clause="c2">鏌ョ湅鎷涙爣鍘熸枃</button>' +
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
    var riskColor = { low: '#1F6B4E', mid: '#A9761F', high: '#A83229' };

    var payCard;
    if (!pay || pay.unknown) {
      payCard = '<div class="card"><div class="card-head"><h3>閲囪喘鏂逛粯娆剧姸鍐?/h3><span class="hint">' + esc(p.buyerName) + '</span></div>' +
        '<div class="card-pad" style="font-size:12.5px;color:#6E7E8E;line-height:1.9">璇ラ噰璐柟涓哄閮ㄩ噰闆?瀵煎叆涓讳綋锛岀郴缁熶腑鏆傛棤鍘嗗彶浠樻璁板綍涓庤储鎶ユ暟鎹€?br>' +
        '涓嶈噯閫犱粯娆惧懆鏈熶笌娑夎瘔鎯呭喌锛涙帴鍏ュ伐鍟嗕笌鍙告硶鏁版嵁鍚庝細鑷姩琛ュ叏銆?/div></div>';
    } else {
      payCard = '<div class="card"><div class="card-head"><h3>閲囪喘鏂硅繎 5 骞翠粯娆捐〃鐜?/h3><span class="hint">' + esc(p.buyerName) + '</span></div>' +
        '<div class="card-pad"><div style="display:flex;gap:24px;align-items:center;margin-bottom:12px">' +
        '<div><div class="kpi-label">浠樻鑳藉姏璇勫垎</div><div style="font-family:var(--serif);font-size:28px;font-weight:700;color:' + riskColor[pay.risk] + '">' + pay.score + '<span style="font-size:12px;color:#6E7E8E"> /100</span></div></div>' +
        '<div><div class="kpi-label">骞冲潎浠樻鍛ㄦ湡</div><div style="font-family:var(--serif);font-size:22px;font-weight:700">' + pay.avgDelay + ' <span style="font-size:12px">澶?/span></div></div>' +
        '<div><div class="kpi-label">5 骞磋秼鍔?/div><div style="font-size:14px;font-weight:600;color:' + (pay.trend > 5 ? '#A83229' : pay.trend < -5 ? '#1F6B4E' : '#4A5C6E') + '">' + (pay.trend > 0 ? '+' : '') + pay.trend + ' 澶?/div></div>' +
        '</div>' +
        '<table class="table"><thead><tr><th>骞村害</th><th class="num">骞冲潎浠樻鍛ㄦ湡</th><th class="num">鍑嗘椂浠樻鐜?/th><th class="num">娑夎瘔浠舵暟</th></tr></thead><tbody>' +
        pay.rows.map(function (x) {
          return '<tr><td>' + x.year + '</td><td class="num">' + x.delay + ' 澶?/td><td class="num">' + x.timely + '%</td><td class="num">' + x.disputes + ' 浠?/td></tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:12px;padding:11px 13px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;font-size:12.5px;color:#4A5C6E;line-height:1.8">' +
        '<b style="color:#1F6B4E">AI 鎽樿</b>銆€' + esc(A.paySummary(p.buyerName)) + '</div></div></div>';
    }

    var peers = r.comps.slice(0, 3).map(function (c) {
      return { c: c.company, f: A.finOf(c.id) };
    }).filter(function (x) { return x.f; });

    var peerCard = '<div class="card" style="margin-top:14px"><div class="card-head"><h3>涓昏绔炰簤瀵规墜杩?5 骞磋储鎶?/h3><span class="hint">鎸夌珵浜夊叧鑱斿害鍙栧墠 3 瀹?/span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>浼佷笟</th><th class="num">2025 钀ユ敹</th><th class="num">5 骞?CAGR</th><th class="num">鍑€鍒╃巼</th><th class="num">璧勪骇璐熷€虹巼</th><th class="num">鐜伴噾娴?鍑€鍒?/th><th>璐㈠姟璇勭骇</th></tr></thead><tbody>' +
      peers.map(function (x) {
        var f = x.f;
        return '<tr><td>' + coLink(x.c.id, x.c.short) + '</td>' +
          '<td class="num">' + n(f.rows[4].rev) + ' 涓?/td>' +
          '<td class="num" style="color:' + (f.cagr >= 0 ? '#1F6B4E' : '#A83229') + '">' + (f.cagr * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (f.avgMargin * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (f.debtRatio * 100).toFixed(0) + '%</td>' +
          '<td class="num">' + f.cashRatio.toFixed(2) + '</td>' +
          '<td><span class="tag ' + (f.risk === 'low' ? 'tag-green' : f.risk === 'mid' ? 'tag-amber' : 'tag-red') + '">' + f.score + ' 鍒?/span></td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="card-pad" style="font-size:11.5px;color:#93A1AE;line-height:1.8">璐㈠姟璇勭骇鍙栬嚜钀ユ敹澧為€熴€佸噣鍒╃巼銆佽祫浜ц礋鍊虹巼銆佺粡钀ョ幇閲戞祦/鍑€鍒╂鼎銆佸簲鏀惰处娆惧懆杞簲椤瑰姞鏉冿紱瀵规墜璐㈡姤涓烘紨绀烘暟鎹紝鐪熷疄鎺ュ叆鍚庤嚜鍔ㄦ浛鎹€?/div>';

    var myFin = A.finOf(S.companyId);
    var myCard = '';
    if (myFin) {
      myCard = '<div class="card" style="margin-top:14px"><div class="card-head"><h3>鏈紒涓氳储鎶ュ鐓?/h3><span class="hint">' + esc(DB.companyById[S.companyId].short) + '</span></div>' +
        '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>骞村害</th><th class="num">钀ヤ笟鏀跺叆</th><th class="num">鍑€鍒╂鼎</th><th class="num">璧勪骇璐熷€虹巼</th><th class="num">缁忚惀鐜伴噾娴?/th></tr></thead><tbody>' +
        myFin.rows.map(function (r2) {
          return '<tr><td>' + r2.year + '</td><td class="num">' + n(r2.rev) + ' 涓?/td><td class="num">' + n(r2.np) + ' 涓?/td>' +
            '<td class="num">' + (r2.liab / r2.assets * 100).toFixed(0) + '%</td><td class="num">' + n(r2.ocf) + ' 涓?/td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="card-pad" style="padding-top:0"><div style="padding:11px 13px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;font-size:12.5px;color:#4A5C6E;line-height:1.8">' +
        '<b style="color:#1F6B4E">AI 鎽樿</b>銆€' + esc(A.finSummary(S.companyId)) + '</div></div></div>';
    }

    return payCard + peerCard + myCard;
  }

  function overviewTab(p, r, q) {
    var ac = AMT.classify(p.budget);
    var budgetCell = ac.key === 'na' ? '鏈浇鏄庯紙缂哄け涓嶈ˉ鍊硷紝涓嶅弬涓庨噾棰濆垎妗ｏ級' :
      '<b class="num">' + n(Math.round(p.budget)) + '</b> 涓囧厓锛堟渶楂橀檺浠凤級 <span class="amt-badge" title="' +
      esc('閲戦鍒嗙被锛氶绠?' + ac.range + '锛堝惈涓嬮檺銆佷笉鍚笂闄愶級') + '">' + esc(ac.code + ' 绫?路 ' + ac.name + '锛? + ac.range + '锛?) + '</span>';
    return '<div class="card"><div class="card-head"><h3>鏍囩殑姒傚喌</h3><span class="hint">鏁版嵁鏉ユ簮锛? + esc(p.source) + '</span></div>' +
      '<div class="card-pad"><div class="kv kv-2">' +
      kv('椤圭洰缂栧彿', '<span class="num">' + p.code + '</span>') +
      kv('閲囪喘棰勭畻', budgetCell) +
      kv('閲囪喘浜?, esc(p.buyerName)) +
      kv('鎷涙爣浠ｇ悊', esc(p.agent)) +
      kv('鎵€灞炶涓?, esc(p.industry)) +
      kv('椤圭洰绫诲瀷', esc(p.category) + '绫?) +
      kv('琛屾斂灞傜骇', esc(p.regionPath)) +
      kv('鍏憡鍙戝竷', p.publishDate) +
      kv('寮€鏍囨椂闂?, p.deadline + ' 09:30') +
      kv('淇℃伅鏉ユ簮', esc(p.source) + (p.sourceCount > 1 ? ' 绛?' + p.sourceCount + ' 涓钩鍙板悓姝ュ彂甯? : '') + ' <a class="check-src" data-act="tab" data-v="source">鏌ョ湅鍘熸枃閿氱偣</a>') +
      kv('鎶曟爣淇濊瘉閲?, bondText(p) + ' <a class="check-src" data-act="doc" data-id="' + p.id + '" data-clause="c8">鍘熸枃</a>') +
      kv('褰撳墠璧勬牸鍖归厤', q.passed + '/' + q.total + ' 椤?<a class="check-src" data-act="tab" data-v="qualify">鏌ョ湅宸窛</a>') +
      '</div></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>鍏抽敭鏃堕棿鑺傜偣</h3><span class="hint">鍊掕鏃朵互寮€鏍囨椂闂翠负鍑?/span></div>' +
      '<div class="card-pad"><div class="timeline">' +
      tl(p.publishDate, '鍙戝竷鎷涙爣鍏憡锛屾爣璁叆搴?, 'done') +
      tl(addDaysStr(p.publishDate, 5), '鎷涙爣鏂囦欢鑾峰彇鎴', p.daysLeft < 0 ? 'done' : '') +
      tl(p.deadline, '鎶曟爣鏂囦欢閫掍氦鎴 / 寮€鏍?, p.daysLeft <= 3 && p.daysLeft >= 0 ? 'now' : (p.daysLeft < 0 ? 'done' : '')) +
      tl('', '涓爣鍊欓€変汉鍏ず锛堥璁″紑鏍囧悗 5 涓伐浣滄棩锛?, '') +
      tl('', '鍚堝悓绛捐涓庡饱绾︼紙棰勮 30 鏃ュ唴锛?, '') +
      '</div></div></div>' +

      '<div class="card" style="margin-top:14px">' + bidSection(p) + '</div>';
  }

  function bidSection(p) {
    if (p.daysLeft >= 0) {
      var preds = A.predictBidders(p, S.companyId);
      return '<div class="card-head" style="border-bottom:1px solid #EDF0F2"><h3>鎺ㄦ紨鎶曟爣闃靛</h3><span class="hint">鏈」鐩皻鏈紑鏍?路 鎶ヤ环涓庝腑鏍囩粨鏋滀笉浜堝叕绀?/span></div>' +
        '<div style="padding:0 0 6px"><table class="table"><thead><tr><th>鎺ㄦ紨瀵规墜</th><th style="width:170px">鍙傛姇姒傜巼</th><th>鍘嗗彶涓嬫诞鐜囦腑鏋?/th><th class="num">涓庢垜鍚屽満</th><th class="num">璇ラ噰璐柟涓爣</th></tr></thead><tbody>' +
        preds.map(function (x) {
          return '<tr><td>' + coLink(x.company.id, x.company.name) + '</td>' +
            '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (x.prob * 100) + '%;background:#2A527A"></i></div><span class="num" style="font-size:11.5px">' + pct(x.prob) + '</span></div></td>' +
            '<td class="num">' + x.predDisc + '% <span style="color:#93A1AE;font-size:11px">(' + x.discRange[0] + '~' + x.discRange[1] + ')</span></td>' +
            '<td class="num">' + x.overlap + ' 娆?/td><td class="num">' + x.buyerWins + ' 娆?/td></tr>';
        }).join('') + '</tbody></table>' +
        '<div style="padding:10px 16px;font-size:11.5px;color:#93A1AE;line-height:1.7;border-top:1px solid #F2F4F5">鎶曟爣浜哄悕鍗曚笌鎶ヤ环浠呭湪寮€鏍囧悗鐢卞畼鏂瑰叕绀猴紝骞冲彴涓嶅仛鎻愬墠娉勯湶锛涗笂琛ㄤ负鍩轰簬鍘嗗彶鍚屽満鏁版嵁涓庨噰璐汉鍏崇郴鐨勬鐜囨帹婕旓紝涓嶆瀯鎴愪簨瀹為檲杩般€?/div></div>';
    }
    var bidsRows = DB.bidsOf(p.id).slice().sort(function (a, b) { return a.price - b.price; });
    if (!bidsRows.length) {
      return '<div class="card-head" style="border-bottom:1px solid #EDF0F2"><h3>鎶曟爣浜哄悕鍗曚笌鎶ヤ环</h3><span class="hint">澶栭儴瀵煎叆鏍囪 路 鏆傛棤鎶曟爣鍏ず鏁版嵁</span></div>' +
        '<div style="padding:18px;font-size:12.5px;color:#6E7E8E;line-height:1.9">璇ユ爣娈电敱澶栭儴琛ㄦ牸瀵煎叆锛屾湭鍖呭惈鎶曟爣鍚嶅崟涓庢姤浠锋槑缁嗐€?br>' +
        '璧勬牸鑷祴銆佽儨鐜囨帹婕斾笌鎶ヤ环寤鸿浠嶅彲姝ｅ父浣跨敤锛涚珵浜夌敾鍍忎笌澶嶇洏鏁版嵁浼氬湪琛ラ綈鎶曟爣鏄庣粏鍚庤嚜鍔ㄦ洿鏂般€?/div>';
    }
    var maxD = Math.max.apply(null, bidsRows.map(function (b) { return b.discount; }).concat([1]));
    return '<div class="card-head"><h3>鎶曟爣浜哄悕鍗曚笌鎶ヤ环</h3><span class="hint">寮€鏍囧悗瀹樻柟鍏ず 路 鍏?' + bidsRows.length + ' 瀹?路 缁煎悎璇勫垎娉?/span></div>' +
      '<div style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>鎶曟爣浜?/th><th class="num">鎶曟爣鎶ヤ环锛堜竾鍏冿級</th><th style="width:150px">涓嬫诞鐜?/th><th class="num">杈冮绠?/th><th>缁撴灉</th></tr></thead><tbody>' +
      bidsRows.map(function (b) {
        var cmp = DB.companyById[b.companyId];
        var tag = b.result === '涓爣' ? '<span class="tag tag-green">涓爣</span>' :
          b.result === '搴熸爣' ? '<span class="tag tag-red">搴熸爣</span>' :
            b.result === '寮冩爣' ? '<span class="tag tag-amber">寮冩爣</span>' : '<span class="tag">鏈腑鏍?/span>';
        return '<tr><td>' + coLink(b.companyId, cmp.name) + (b.consortium ? ' <span class="tag tag-blue">鑱斿悎浣?/span>' : '') + (b.note ? '<div style="font-size:11px;color:#93A1AE">' + esc(b.note) + '</div>' : '') + '</td>' +
          '<td class="num' + (b.result === '涓爣' ? ' win' : '') + '">' + n(b.price) + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (b.discount / maxD * 100) + '%"></i></div><span class="num" style="font-size:11.5px">' + b.discount.toFixed(1) + '%</span></div></td>' +
          '<td class="num" style="color:#6E7E8E">-' + n(Math.round(p.budget - b.price)) + '</td>' +
          '<td>' + tag + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function kv(k, v) { return '<div class="k">' + k + '</div><div class="v">' + v + '</div>'; }

  function bondText(p) {
    var c = p.clauses.filter(function (x) { return x.id === 'c8'; })[0];
    var m = c ? c.text.match(/鎶曟爣淇濊瘉閲戦噾棰漒s*([\d.]+\s*涓囧厓)/) : null;
    return m ? m[1] + '锛堢數瀛愪繚鍑芥垨杞处锛? : '璇﹁鎷涙爣鏂囦欢';
  }
  function tl(date, text, cls) {
    return '<div class="tl-item ' + cls + '"><div class="tl-t">' + text + '</div>' + (date ? '<div class="tl-d">' + date + '</div>' : '') + '</div>';
  }

  function abstainBlock(p, r) {
    return '<div class="card"><div class="card-head"><h3>鑳滅巼鎺ㄦ紨</h3><span class="hint">闃舵 0 路 鏁版嵁涓嶈冻鎷掑垽</span></div>' +
      '<div class="card-pad"><div style="font-family:var(--serif);font-size:24px;font-weight:700;color:' + LIGHT.unknown.color + ';margin-bottom:8px">鏁版嵁涓嶈冻锛屾殏涓嶅垽鏂?/div>' +
      '<div style="font-size:13px;color:#4A5C6E;line-height:1.9">' + esc(r.abstainReason) + '</div>' +
      '<div style="margin-top:14px;padding:12px 14px;background:var(--bg-2);border:1px solid var(--line);border-radius:9px;font-size:12.5px;color:#4A5C6E;line-height:2">' +
      '鏈爣娈电己灏戯細<b>鍘嗗彶鎶曟爣鏄庣粏</b>锛堟棤娉曡绠楀悓鍦洪噸鍙犱笌鎶ヤ环鎸囩汗锛壜?<b>閲囪喘鏂瑰巻鍙插悎鍚屼笌渚涘簲鍟嗘暟鎹?/b>锛堟棤娉曡瘎浼板亸濂戒笌鍥炴锛壜?<b>缁撴瀯鍖栨嫑鏍囨枃浠舵潯娆?/b>锛堟棤娉曟牳瀵硅祫鏍硷級銆?br>' +
      '鎸夈€岀己澶卞嵆绂佺敤銆嶅師鍒欙紝绯荤粺涓嶈緭鍑鸿儨鐜囧垎銆佺珵瀵归娴嬩笌涓夋。鎶ヤ环锛屼篃涓嶅仛闅忔満琛ュ€笺€傛帴鍏ョ湡瀹炴暟鎹悗鏈〉浼氳嚜鍔ㄦ仮澶嶈绠椼€?/div>' +
      '<div style="margin-top:12px;font-size:11.5px;color:#93A1AE;line-height:1.8">瀛楁鐘舵€侊細椤圭洰缂栧彿 ' + (p.code ? '鏈? : '缂哄け') + ' 路 棰勭畻 ' + (p.budget > 0 ? '鏈? : '缂哄け') + ' 路 寮€鏍囨椂闂?' + (p.deadline ? '鏈? : '缂哄け') + ' 路 鏉ユ簮閾炬帴 ' + (p.url ? '鏈? : '缂哄け') + '</div>' +
      '</div></div>';
  }

  function decisionTab(p, r) {
    if (r.abstain) return abstainBlock(p, r);
    var L = LIGHT[r.light];
    var preds = A.predictBidders(p, S.companyId);
    var quotes = A.quoteTiers(p);
    return '<div class="card"><div class="card-head"><h3>Go / No-Go 鑳滅巼鐏?/h3><span class="hint">鍙В閲婂洜瀛愬姞鏉?路 婊″垎 100</span></div>' +
      (p.imported ? '<div style="margin:14px 18px 0;padding:9px 12px;background:#FAF1E0;border:1px solid #F0DFC0;border-radius:8px;font-size:11.5px;color:#7A5310;line-height:1.6">璇ユ爣娈典负澶栭儴' + (p.real ? '閲囬泦' : '瀵煎叆') + '鏁版嵁锛氶噰璐柟鍘嗗彶鐢诲儚涓庢姇鏍囨槑缁嗙己澶憋紝涓嬪垪瀵规墜涓鸿涓氫紒涓氭睜鎺ㄧ畻锛屼粎渚涘弬鑰冦€?/div>' : '') +
      '<div class="card-pad"><div class="gauge-wrap">' +
      '<div class="gauge">' + gaugeSVG(r.score, L.color) + '<div class="gv"><b style="color:' + L.color + '">' + r.score + '</b><span>鎺ㄦ紨寰楀垎</span></div></div>' +
      '<div><div class="light-title" style="color:' + L.color + '">' + r.label + '</div>' +
      '<div class="light-desc">' + decisionText(r, p) + '</div></div></div>' +
      '<div style="margin-top:14px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      r.factors.map(function (f) {
        var cls = f.d < 0 ? 'neg' : 'zero';
        return '<div class="factor"><span class="fd ' + cls + '">' + (f.d > 0 ? '+' : '') + f.d + '</span>' +
          '<span><span class="ft">' + esc(f.t) + '</span><div class="fv">' + esc(f.v) + '</div></span></div>';
      }).join('') + '</div></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>娼滃湪鍏ュ眬鑰呮帹婕?/h3><span class="hint">渚濇嵁鎶曟爣閲嶅彔 脳 閲囪喘浜哄巻鍙?脳 鍖哄煙娲昏穬搴?/span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>浼佷笟</th><th style="width:120px">鍙傛姇姒傜巼</th><th>鍘嗗彶涓嬫诞鐜?/th><th class="num">涓庢垜鍚屽満</th><th class="num">璇ョ敳鏂逛腑鏍?/th></tr></thead><tbody>' +
      preds.map(function (x) {
        return '<tr><td>' + coLink(x.company.id, x.company.name) + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:7px"><div class="disc-bar" style="flex:1"><i style="width:' + (x.prob * 100) + '%;background:#2A527A"></i></div><span class="num" style="font-size:11.5px">' + pct(x.prob) + '</span></div></td>' +
          '<td class="num">' + x.predDisc + '% <span style="color:#93A1AE;font-size:11px">(' + x.discRange[0] + '~' + x.discRange[1] + ')</span></td>' +
          '<td class="num">' + x.overlap + ' 娆?/td><td class="num">' + x.buyerWins + ' 娆?/td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>涓夋。鎶ヤ环寤鸿</h3><span class="hint">閲囪喘鏂瑰巻鍙插潎浠?' + (p.buyer ? p.buyer.avgDiscount : '鈥?) + '% 路 瀵规墜鎸囩汗涓灑宸茶鍏?/span></div>' +
      '<div class="card-pad"><div class="quote-grid">' + quotes.map(function (qt, i) {
        return '<div class="quote ' + (i === 1 ? 'rec' : '') + '"><span class="quote-name">' + qt.name + '</span>' +
          '<div><div class="quote-price">' + n(Math.round(qt.price)) + ' 涓囧厓</div><div class="quote-sub">涓嬫诞 ' + qt.discount.toFixed(1) + '% 路 ' + qt.note + '</div></div>' +
          (i === 1 ? '<span class="tag tag-green quote-badge">鎺ㄨ崘</span>' : '') + '</div>';
      }).join('') + '</div>' +
      '<div style="margin-top:10px;font-size:11.5px;color:#93A1AE;line-height:1.7">娴嬬畻鍙ｅ緞锛氫互閲囪喘鏂硅繎 3 骞村悓绫婚」鐩钩鍧囦笅娴巼 ' + (p.buyer ? p.buyer.avgDiscount : '鈥?) + '% 涓庝富瑕佸鎵嬩笅娴巼涓灑鍔犳潈锛岀粨鍚堟湰椤圭洰棰勮鍙傛姇 ' + (p.bidderIds.length || 5) + ' 瀹舵祴绠楃患鍚堣瘎鍒嗘渶浼樺尯闂淬€?/div>' +
      '</div></div>';
  }

  function decisionText(r, p) {
    if (r.light === 'red') return '鏈」鐩瓨鍦ㄧ粨鏋勬€ч殰纰嶏細' + r.factors.filter(function (f) { return f.d < 0; }).slice(0, 2).map(function (f) { return f.t; }).join('銆?) + '銆傛姇鍏ユ爣娉ㄦ垚鏈墠寤鸿鍏堜簤鍙栨妧鏈弬鏁版緞娓呮垨瀵绘眰鑱斿悎浣撱€?;
    if (r.light === 'amber') return '鏈轰細涓庨闄╁苟瀛橈細璧勬牸鏉′欢鍏ㄩ儴婊¤冻锛屼絾鍚屽満瀵规墜瀵嗛泦锛屼环鏍肩珵浜夋縺鐑堬紝寤鸿浠ュ钩琛″瀷鎶ヤ环鍒囧叆銆?;
    return '閲囪喘鏂规棤闀挎湡鍗犱綅渚涘簲鍟嗭紝浣犵殑璧勮川涓庝笟缁╁畬鏁村尮閰嶏紝灞炰簬鍏稿瀷鐨勨€滄柊鎷撳鎴封€濇満浼氾紝寤鸿浼樺厛鎶曞叆銆?;
  }

  function competeTab(p, r) {
    if (r.abstain) return '<div class="card"><div class="card-head"><h3>绔炰簤鐢诲儚</h3><span class="hint">闃舵 0 路 鏁版嵁涓嶈冻鎷掑垽</span></div>' +
      '<div class="card-pad" style="font-size:12.5px;color:#6E7E8E;line-height:1.9">璇ユ爣娈垫潵鑷叕寮€鍏憡閲囬泦鎴栧閮ㄥ鍏ワ細娌℃湁鍘嗗彶鎶曟爣鍚嶅崟銆佹姤浠蜂笌涓爣鏄庣粏锛岀郴缁熸棤娉曡绠楀悓鍦洪噸鍙犮€佽涓烘寚绾逛笌绔炰簤鍏崇郴缃戠粶锛?b>涓嶅睍绀烘帹婕斿鎵?/b>銆?br>鏁版嵁琛ラ綈鍚庯紙瀵煎叆鍚姇鏍囨槑缁嗙殑鏁版嵁锛夋湰椤典細鑷姩鎭㈠銆?/div></div>';
    var top = r.comps.filter(function (c) { return c.overlap > 0; }).slice(0, 7);
    return '<div class="card"><div class="card-head"><h3>绔炰簤鍏崇郴缃戠粶</h3><span class="hint">绾垮 = 鍚屽満娆℃暟</span></div>' +
      '<div class="card-pad net-wrap">' + networkSVG(S.companyId, top) +
      '<div class="net-legend"><span><i style="background:#A83229"></i>楂樺紓甯告寚鏁?/span><span><i style="background:#A9761F"></i>琛屼负鍙枒</span><span><i style="background:#4A5C6E"></i>姝ｅ父</span><span><i style="background:#1F6B4E"></i>涓庢湰浼佷笟鍚屽満</span></div>' +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>瀵规墜琛屼负鎸囩汗</h3><span class="hint">閲嶅彔鐜?= 鍚屽満娆℃暟 / 鏈紒涓氬弬鎶曟鏁?/span></div>' +
      '<div class="card-pad" style="padding:0 0 6px"><table class="table"><thead><tr><th>浼佷笟</th><th class="num">鍚屽満</th><th class="num">閲嶅彔鐜?/th><th>涓嬫诞鐜囧尯闂?/th><th class="num">鑳滅巼</th><th class="num">寮傚父</th><th></th></tr></thead><tbody>' +
      r.comps.slice(0, 8).map(function (c) {
        var fp = A.fingerprint(c.id);
        return '<tr><td>' + coLink(c.id, c.company.name) + '</td>' +
          '<td class="num">' + c.overlap + '</td>' +
          '<td class="num">' + pct(c.overlap / Math.max(1, A.fingerprint(S.companyId).n)) + '</td>' +
          '<td class="num">' + fp.minDisc + '% 鈥?' + fp.maxDisc + '% <span style="color:#93A1AE;font-size:11px">鍧?' + fp.avgDisc + '%</span></td>' +
          '<td class="num">' + pct(c.winRate) + '</td>' +
          '<td class="num" style="color:' + (c.abnormal >= 55 ? '#A83229' : c.abnormal >= 35 ? '#A9761F' : '#6E7E8E') + '">' + c.abnormal + '</td>' +
          '<td><a class="check-src" href="#/company/' + c.id + '">鐢诲儚</a></td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>绠楁硶璇存槑</h3></div><div class="card-pad" style="font-size:12.5px;color:#4A5C6E;line-height:1.9">' +
      '绔炲涓嶄粠鈥滆涓氶噷杩樻湁璋佲€濅富瑙傚垪涓撅紝鑰屾槸浠庡巻鍙叉姇鏍囧ぇ鍚嶅崟涓绠楋細鍚屼竴鏍囨銆佸悓涓€閲囪喘浜恒€佺浉閭绘椂闂存鍐咃紝鍙嶅涓庢湰浼佷笟鍚屾椂鍑虹幇鍦ㄦ姇鏍囦汉鍚嶅崟涓殑浼佷笟鍗充负鐪熷疄绔炰簤瀵规墜銆傚悓鍦洪娆¤秺楂橈紝绔炰簤鍏崇郴瓒婄揣瀵嗐€? +
      '鏈〉鎵€鏈夋暟瀛楀潎鐢辨姇鏍囨槑缁嗗疄鏃舵眹鎬伙紝鐐瑰嚮浼佷笟鍙煡鐪嬪叾瀹屾暣琛屼负鎸囩汗銆?/div></div>';
  }

  function qualifyTab(p, q) {
    var gaps = q.items.filter(function (i) { return !i.pass; });
    var pctv = Math.round(q.passed / q.total * 100);
    return '<div class="card"><div class="card-head"><h3>' + (p.imported ? '璧勬牸瀹℃煡 路 琛屼笟妯℃澘鍙傝€冿紙闈炲師鏂囩粨璁猴級' : '璧勬牸鑷祴锛堟寜缁撴瀯鍖栨潯浠堕€愰」姣斿锛?) + '</h3><span class="hint">姣斿瀵硅薄锛? + esc(DB.companyById[S.companyId].name) + '</span></div>' +
      '<div class="card-pad">' +
      (p.imported ? '<div style="margin-bottom:12px;padding:10px 13px;background:#FAF1E0;border:1px solid #F0DFC0;border-radius:8px;font-size:12px;color:#7A5310;line-height:1.7">' +
        '<b>娉ㄦ剰锛?/b>璇ユ爣娈典负澶栭儴' + (p.real ? '閲囬泦' : '瀵煎叆') + '鏍囪锛岀郴缁熷彧鎷垮埌浜嗗叕鍛婃爣棰樹笌鍩虹瀛楁锛屼笅闈㈢殑璧勬牸鏉′欢鏄寜銆? + esc(p.industry) + '銆嶈涓氶€氱敤妯℃澘鎺ㄦ柇鐨勶紝<b>涓嶆槸璇ュ叕鍛婄殑鐪熷疄鏉℃</b>銆傝浠ュ師鏂囦笌鎷涙爣鏂囦欢涓哄噯銆?/div>' : '') +
      '<div class="score-strip">' +
      '<div><div class="lbl">璧勬牸鍖归厤搴?/div><div class="big">' + pctv + '%</div></div>' +
      '<div style="flex:1"><div class="bar-track" style="height:8px"><div class="bar-fill" style="width:' + pctv + '%;background:' + (gaps.length ? '#A9761F' : '#1F6B4E') + '"></div></div>' +
      '<div style="font-size:12px;color:#6E7E8E;margin-top:7px">宸叉瘮瀵?<b>' + q.total + '</b> 椤圭‖鎬ф潯浠讹紝閫氳繃 <b style="color:#1F6B4E">' + q.passed + '</b> 椤? + (gaps.length ? '锛岀己鍙?<b style="color:#A83229">' + gaps.length + '</b> 椤? : '') + '</div></div></div>' +
      q.items.map(function (it) {
        return '<div class="check-item ' + (it.pass ? 'ok' : 'ng') + '">' +
          '<span class="ck-ico ' + (it.pass ? 'ok' : 'ng') + '">' + (it.pass ? '鉁? : '!') + '</span>' +
          '<div class="check-body"><div class="check-need">' + esc(it.need) + '</div>' +
          '<div class="check-note">' + esc(it.note) + '</div></div>' +
          '<button class="check-src" data-act="doc" data-id="' + p.id + '" data-clause="' + it.clause + '">鍘熸枃 P' + ((p.clauses.filter(function (c) { return c.id === it.clause; })[0] || {}).page || 2) + '</button>' +
          '</div>';
      }).join('') +
      (!p.imported && gaps.length ? '<div style="margin-top:12px;padding:12px 14px;background:#FEF9F8;border:1px solid #F1D8D4;border-radius:9px;font-size:12.5px;color:#7A2A22;line-height:1.8">' +
        '<b>缁撹锛?/b>瀛樺湪 ' + gaps.length + ' 椤硅祫鏍肩己鍙ｏ紝鑻ョ洿鎺ユ姇鏍囧皢瑙﹀彂搴熸爣鏉℃锛堢浜旂珷 5.4 绗?3 椤癸級銆傚缓璁細' +
        (gaps.some(function (g) { return g.k === '浜哄憳'; }) ? '涓庡叿澶囦竴绾у缓閫犲笀鐨勪紒涓氱粍寤鸿仈鍚堜綋锛? : '') +
        (gaps.some(function (g) { return g.k === '璐㈠姟'; }) ? '浠ユ瘝鍏徃璐㈠姟鎶ヨ〃鎴栭摱琛屾巿淇¤ˉ鍏呰瘉鏄庯紱' : '') +
        (gaps.some(function (g) { return g.k === '璧勮川'; }) ? '琛ュ厖鐢熶骇鍘傚鎺堟潈鎴栦笓涓氬垎鍖呰祫璐紱' : '') + '鎴栧湪婢勬竻鏈熷唴灏辩浉鍏虫潯娆炬彁鍑轰功闈㈣川鐤戙€?/div>' : '') +
      '</div></div>';
  }

  function sourceTab(p) {
    return '<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>淇℃伅婧愪笌鍘婚噸</h3><span class="hint">鍚屼竴鏍囨澶氬钩鍙板悓姝ユ椂鎸夐」鐩紪鍙峰綊涓€</span></div>' +
      '<div class="card-pad"><div class="chips">' + p.sources.map(function (n) {
        return '<span class="tag tag-blue">' + esc(n) + '</span>';
      }).join('') + '</div>' +
      '<div style="font-size:12px;color:#6E7E8E;margin-top:10px">璇ユ爣娈靛叡琚?<b>' + p.sourceCount + '</b> 涓钩鍙版敹褰曪紝缁忛」鐩紪鍙蜂笌閲囪喘浜恒€侀绠楅噾棰濇瘮瀵瑰悗鍘婚噸涓?1 鏉℃爣璁€?/div></div></div>' +
      '<div class="card"><div class="card-head"><h3>鎷涙爣鏂囦欢鍘熸枃閿氱偣</h3><span class="hint">AI 缁撹鍧囧彲鍙屽悜璺宠浆鍥炲師鏂?/span></div>' +
      '<div class="card-pad">' +
      '<div style="font-size:12.5px;color:#6E7E8E;margin-bottom:12px;line-height:1.8">涓嬪垪鏉＄洰涓虹郴缁熶粠 PDF 鎷涙爣鏂囦欢涓粨鏋勫寲鎶藉彇鐨勬潯娆鹃敋鐐癸紝鐐瑰嚮浠绘剰鏉℃鍙墦寮€鍘熸枃骞惰嚜鍔ㄥ畾浣嶉珮浜€傝祫鏍煎鏌ャ€佹姤浠锋祴绠椾腑鐨勬瘡涓€涓寚鏍囬兘缁戝畾鍒板叿浣撴潯娆撅紝鏉滅粷澶фā鍨嬭嚜鐢卞彂鎸ャ€?/div>' +
      p.clauses.map(function (c) {
        return '<div class="clause" data-act="doc" data-id="' + p.id + '" data-clause="' + c.id + '">' +
          '<span class="cn">' + c.no + '</span>' +
          '<div><div class="ct"><b>' + esc(c.title) + '</b> 路 ' + esc(c.text.slice(0, 62)) + '鈥?/div>' +
          '<div class="cp">鍘熸枃绗?' + c.page + ' 椤?/div></div></div>';
      }).join('') +
      '</div></div>';
  }

  function riskTab(p, buyer, r) {
    if (!buyer || buyer.unknown) {
      return '<div class="card"><div class="card-head"><h3>閲囪喘鏂瑰洖娆句笌灞ョ害鐢诲儚</h3><span class="hint">' + esc(p.buyerName || '閲囪喘浜烘湭杞芥槑') + '</span></div>' +
        '<div class="card-pad" style="font-size:12.5px;color:#6E7E8E;line-height:1.9">璇ラ噰璐柟鏆傛棤鍘嗗彶鍚堝悓銆佷粯娆句笌娑夎瘔鏁版嵁锛岀郴缁熶笉鐢熸垚璧勯噾闆嗕腑搴︺€佷粯娆惧懆鏈熴€侀獙鏀跺懆鏈熺瓑鎸囨爣锛屼篃涓嶅仛琛ュ€笺€?br>鏁版嵁鎺ュ叆鍚庢湰椤典細鑷姩琛ュ叏銆?/div></div>';
    }
    var bAwards = A.buyerAwards(p.buyerName);
    var suppliers = {};
    bAwards.forEach(function (x) { suppliers[x.bid.companyId] = (suppliers[x.bid.companyId] || 0) + x.bid.price; });
    var sup = Object.keys(suppliers).map(function (k) { return { id: k, v: suppliers[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var totalAmt = sup.reduce(function (s, x) { return s + x.v; }, 0) || 1;

    return '<div class="card"><div class="card-head"><h3>閲囪喘鏂瑰洖娆句笌灞ョ害鐢诲儚</h3><span class="hint">' + esc(buyer ? buyer.name : p.buyerName) + '</span></div>' +
      '<div class="card-pad">' +
      '<div class="risk-row"><span class="rk">璧勯噾闆嗕腑搴?/span><span class="rv" style="color:' + (buyer.topShare >= 0.7 ? '#A83229' : buyer.topShare >= 0.5 ? '#A9761F' : '#1F6B4E') + '">杩?3 骞?' + Math.round(buyer.topShare * 100) + '% 鍚堝悓棰濇祦鍚?' + esc(coName(buyer.topSupplier)) + '</span><div class="risk-meter"><i style="width:' + (buyer.topShare * 100) + '%;background:' + LIGHT[buyer.topShare >= 0.7 ? 'red' : buyer.topShare >= 0.5 ? 'amber' : 'green'].color + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">骞冲潎浠樻鍛ㄦ湡</span><span class="rv">' + buyer.payDelay + ' 澶?<span style="color:#93A1AE">锛堝悎鍚岀害瀹?30 澶╋級</span></span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.payDelay / 2.2) + '%;background:' + (buyer.payDelay > 120 ? '#A83229' : '#A9761F') + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">楠屾敹缁撶畻鍛ㄦ湡</span><span class="rv">' + buyer.acceptDays + ' 澶?<span style="color:#93A1AE">锛堜腑鏍囧叕鍛娾啋灞ョ害楠屾敹鍏憡锛?/span></span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.acceptDays / 1.9) + '%;background:#A9761F"></i></div></div>' +
      '<div class="risk-row"><span class="rk">鍙告硶绾犵悍</span><span class="rv">娑変拱鍗栧悎鍚?寤鸿宸ョ▼鏂藉伐鍚堝悓绾犵悍琚瘔 ' + buyer.disputes + ' 浠讹紝鏍囩殑鍚堣 ' + n(buyer.disputeAmount) + ' 涓囧厓</span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.disputes * 8) + '%;background:' + (buyer.disputes > 6 ? '#A83229' : '#1F6B4E') + '"></i></div></div>' +
      '<div class="risk-row"><span class="rk">鍘嗗彶鎷涙爣</span><span class="rv">杩?3 骞村叡 ' + buyer.histAwards + ' 涓爣娈碉紝绱鍚堝悓棰濈害 ' + money(buyer.contract3y) + '</span><div class="risk-meter"><i style="width:' + Math.min(100, buyer.histAwards) + '%;background:#2A527A"></i></div></div>' +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>渚涘簲鍟嗛泦涓害</h3><span class="hint">鎸夌疮璁′腑鏍囬噾棰?/span></div><div class="card-pad">' +
      (sup.length ? barRows(sup.slice(0, 4).map(function (x) {
        return { label: coName(x.id), value: x.v, text: pct(x.v / totalAmt) };
      }), '#A9761F', totalAmt) : '<div class="empty" style="padding:20px">璇ラ噰璐柟鏃犲凡鍏ず鐨勪腑鏍囪褰?/div>') +
      '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>鍖垮悕鍚岃灞ョ害璇勪环</h3><span class="hint">瀹炲悕渚涘簲鍟嗚劚鏁忓悗寮€鏀?/span></div><div class="card-pad">' +
      buyer.reviews.map(function (rv) {
        return '<div class="review"><div class="rh"><span class="stars">' + '鈽?.repeat(rv.stars) + '鈽?.repeat(5 - rv.stars) + '</span><span>' + esc(rv.by) + '</span></div>' +
          '<div class="rt">' + esc(rv.text) + '</div></div>';
      }).join('') + '</div></div>' +

      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>璇ラ噰璐柟杩戞湡涓爣璁板綍</h3></div><div class="card-pad" style="padding:0 0 6px">' +
      (bAwards.length ? '<table class="table"><thead><tr><th>鏍囨</th><th>涓爣浜?/th><th class="num">閲戦</th><th>鏃ユ湡</th></tr></thead><tbody>' +
        bAwards.slice(0, 5).map(function (x) {
          return '<tr><td style="max-width:280px">' + esc(x.project.title) + '</td><td>' + coLink(x.bid.companyId, coName(x.bid.companyId)) + '</td>' +
            '<td class="num">' + n(x.bid.price) + ' 涓?/td><td class="num" style="color:#93A1AE">' + x.project.deadline + '</td></tr>';
        }).join('') + '</tbody></table>' : '<div class="empty" style="padding:24px">鏆傛棤璁板綍</div>') +
      '</div></div>';
  }

  function buyerMini(b) {
    if (!b) return '';
    function row(k, v, color) {
      return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0"><span style="color:#6E7E8E">' + k + '</span>' +
        '<span class="num" style="font-weight:600;color:' + (color || '#28394A') + '">' + v + '</span></div>';
    }
    return row('璧勯噾闆嗕腑搴?, Math.round(b.topShare * 100) + '%', b.topShare >= 0.7 ? '#A83229' : b.topShare >= 0.5 ? '#A9761F' : '#1F6B4E') +
      row('鍘嗗彶鎷涙爣', b.histAwards + ' 涓爣娈?) +
      row('骞冲潎浠樻鍛ㄦ湡', b.payDelay + ' 澶?, b.payDelay > 120 ? '#A83229' : '#28394A') +
      row('鍙告硶绾犵悍', b.disputes + ' 浠?, b.disputes > 6 ? '#A83229' : '#28394A');
  }

  function sidePanel(p, r, q) {
    var L = LIGHT[r.light];
    if (r.abstain) {
      return '<div class="card"><div class="card-head"><h3>鍐崇瓥閫熻</h3><span class="hint">鏁版嵁涓嶈冻</span></div>' +
        '<div class="card-pad">' +
        '<div style="font-family:var(--serif);font-size:17px;font-weight:700;color:' + LIGHT.unknown.color + '">鏁版嵁涓嶈冻锛屾殏涓嶅垽鏂?/div>' +
        '<div style="font-size:12px;color:#6E7E8E;line-height:1.9;margin-top:8px">' + esc(r.abstainReason) + '</div>' +
        '<button class="btn btn-green" style="width:100%;margin-top:14px" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '鈽?宸插姞鍏ュ叧娉? : '鈽?鍔犲叆鍏虫敞骞舵帹閫佸紑鏍囨彁閱?) + '</button>' +
        '</div></div>';
    }
    var pctv = Math.round(q.passed / q.total * 100);
    return '<div class="card"><div class="card-head"><h3>鍐崇瓥閫熻</h3><span class="hint">' + L.label + '</span></div>' +
      '<div class="card-pad">' +
      '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">' +
      '<div class="gauge" style="width:78px;height:78px">' + gaugeSVG(r.score, L.color).replace('viewBox="0 0 106 106"', 'viewBox="0 0 106 106"') +
      '<div class="gv"><b style="font-size:19px;color:' + L.color + '">' + r.score + '</b></div></div>' +
      '<div><div style="font-family:var(--serif);font-size:17px;font-weight:700;color:' + L.color + '">' + r.label + '</div>' +
      '<div style="font-size:11.5px;color:#6E7E8E">鑳滅巼鐏?路 婊″垎 100</div></div></div>' +
      r.factors.slice(0, 3).map(function (f) {
        return '<div style="display:flex;gap:8px;font-size:12px;padding:5px 0;color:#4A5C6E"><span class="num" style="width:34px;text-align:right;color:' + (f.d < 0 ? '#A83229' : '#1F6B4E') + '">' + (f.d > 0 ? '+' : '') + f.d + '</span><span>' + esc(f.t) + '</span></div>';
      }).join('') +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      '<div class="fg-title" style="font-size:11px;color:#93A1AE;letter-spacing:.1em;margin-bottom:8px">閲囪喘鏂圭敾鍍?/div>' +
      buyerMini(p.buyer) +
      '<a class="check-src" data-act="tab" data-v="risk" style="display:inline-block;margin-top:8px">鏌ョ湅灞ョ害涓庡洖娆鹃闄?鈫?/a>' +
      '</div>' +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #EDF0F2">' +
      '<div class="fg-title" style="font-size:11px;color:#93A1AE;letter-spacing:.1em;margin-bottom:6px">璧勬牸鑷祴</div>' +
      '<div style="display:flex;align-items:center;gap:8px"><div class="bar-track" style="flex:1"><div class="bar-fill" style="width:' + pctv + '%;background:' + (q.passed === q.total ? '#1F6B4E' : '#A9761F') + '"></div></div>' +
      '<span class="num" style="font-size:12px">' + q.passed + '/' + q.total + '</span></div>' +
      '<a class="check-src" data-act="tab" data-v="qualify" style="display:inline-block;margin-top:8px">鏌ョ湅閫愰」姣斿 鈫?/a>' +
      '</div>' +
      '<button class="btn btn-green" style="width:100%;margin-top:14px" data-act="watch" data-id="' + p.id + '">' + (S.watched[p.id] ? '鈽?宸插姞鍏ュ叧娉? : '鈽?鍔犲叆鍏虫敞骞舵帹閫佸紑鏍囨彁閱?) + '</button>' +
      '</div></div>';
  }

  /* ---------------------------------------------------------- 浼佷笟鐢诲儚 */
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
      '<div class="crumbs"><a href="#/board">鎯呮姤鐪嬫澘</a><span class="sep">/</span><span>绔炰簤鐢诲儚</span></div>' +
      '<div class="page-head"><div>' +
      '<h1 class="page-title">' + esc(c.name) + (isMe ? '<span class="tag tag-green" style="margin-left:10px;vertical-align:6px">褰撳墠韬唤</span>' : '') + '</h1>' +
      '<p class="page-desc">' + esc(c.city) + ' 路 鎴愮珛 ' + c.founded + ' 路 缁熶竴绀句細淇＄敤浠ｇ爜 9133' + ('000' + cid.slice(1)).slice(-4) + 'MA' + ('0000' + cid.slice(1)).slice(-4) + 'X 路 ' + esc(c.contact) + '</p>' +
      '</div><div class="page-head-right">' +
      (isMe ? '' : '<button class="btn btn-ghost btn-sm" data-act="setCo" data-id="' + cid + '">鍒囨崲涓鸿浼佷笟瑙嗚</button>') +
      '<button class="btn btn-sm" data-act="switch-co">閫夋嫨浼佷笟</button>' +
      '</div></div>' +

      '<div class="grid g-4">' +
      kpi('k-green', '杩?3 骞翠腑鏍?, awards.length + '<small>椤?/small>', '涓爣鎬婚 ' + money(totalAmt)) +
      kpi('k-blue', '缁煎悎鑳滅巼', pct(fp.winRate), '鍏卞弬鎶?' + fp.n + ' 涓爣娈?) +
      kpi('k-amber', '鎶ヤ环鎸囩汗涓灑', fp.avgDisc + '<small>%</small>', '鍖洪棿 ' + fp.minDisc + '% 鈥?' + fp.maxDisc + '%') +
      kpi('k-red', '琛屼负寮傚父鎸囨暟', abn + '<small>/100</small>', abn >= 55 ? '鐤戜技涓撲笟闄窇鐗瑰緛' : abn >= 35 ? '瀛樺湪閮ㄥ垎寮傚父淇″彿' : '琛屼负鐗瑰緛姝ｅ父') +
      '</div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>鐪熷疄灞ョ害瀹炲姏 路 涓爣閲戦璧板娍</h3><span class="hint">鐢ㄥ悎鍚屼唬鏇挎敞鍐岃祫鏈?/span></div>' +
      '<div class="card-pad">' + (totalAmt > 0 ? trendSVG(halfYearPoints(cid)) : '<div class="empty" style="padding:40px 20px">璇ヤ紒涓氬湪杩?3 骞村唴鏃犱腑鏍囪褰?br><span style="font-size:12px">璧勬牸榻愬叏浣嗕粠涓嶄腑鏍?鈥斺€?杩欐鏄渶瑕佽鎯曠殑闄窇淇″彿</span></div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>涓爣鍖哄煙鍒嗗竷</h3><span class="hint">鎸夌疮璁′腑鏍囬噾棰?/span></div><div class="card-pad">' +
      (regionBreakdown(cid).length ? barRows(regionBreakdown(cid).slice(0, 5), '#2A527A') : '<div class="empty" style="padding:24px">鏆傛棤涓爣璁板綍</div>') +
      '<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #EDF0F2">' +
      '<div class="kpi-label" style="margin-bottom:6px">鏍囩帇椤圭洰</div>' +
      (king ? '<div style="font-size:13px;line-height:1.6">' + esc(DB.projectById(king.projectId).title) + '</div>' +
        '<div style="display:flex;align-items:baseline;gap:8px;margin-top:6px"><span class="num" style="font-family:var(--serif);font-size:20px;font-weight:700">' + n(king.amount) + '</span><span style="font-size:11.5px;color:#6E7E8E">涓囧厓 路 ' + king.date + '</span></div>' : '<div style="font-size:12.5px;color:#93A1AE">鏆傛棤涓爣璁板綍</div>') +
      '</div></div></div>' +
      '</div></div>' +

      '<div class="section"><div class="card"><div class="card-head"><h3>鎶曟爣琛屼负鎸囩汗</h3><span class="hint">鎸栨帢鈥滄€庝箞鎶曗€濈殑涔犳儻锛屽伐鍟嗕俊鎭棤娉曟彁渚?/span></div>' +
      '<div class="card-pad"><div class="grid g-2" style="gap:26px"><div>' +
      histogramSVG(discVals) + '</div>' +
      '<div><div class="kv" style="grid-template-columns:104px minmax(0,1fr)">' +
      kv('涓嬫诞鐜囧潎鍊?, '<b>' + fp.avgDisc + '%</b>锛堟爣鍑嗗樊 ' + fp.sd + ' 涓櫨鍒嗙偣锛?) +
      kv('甯歌鍖洪棿', fp.minDisc + '% 鈥?' + fp.maxDisc + '%') +
      kv('鑱斿悎浣撳亸濂?, pct(fp.consortiumRate) + ' 鐨勬爣娈典互鑱斿悎浣撳舰寮忔姇鏍?) +
      kv('寮冩爣 / 搴熸爣鐜?, '<b style="color:' + (fp.abortRate > 0.15 ? '#A83229' : '#28394A') + '">' + pct(fp.abortRate) + '</b>') +
      kv('澶嶆姇鑳滅巼', '瀵瑰悓涓€閲囪喘浜哄鎶?' + Math.max(1, Math.round(fp.n / 12)) + ' 娆★紝鑳滅巼 ' + pct(fp.winRate) + '') +
      '</div></div></div></div></div></div>' +

      '<div class="section"><div class="card"><div class="card-head"><h3>杩?5 骞磋储鎶?路 璐㈠姟鍋ュ悍搴?' + (fin ? fin.score : '鈥?) + ' 鍒?/h3>' +
      '<span class="hint">钀ユ敹澧為€?/ 鍑€鍒╃巼 / 璐熷€虹巼 / 鐜伴噾娴?/ 搴旀敹鍛ㄨ浆 浜旈」鍔犳潈</span></div>' +
      '<div class="card-pad" style="padding:0 0 10px"><table class="table"><thead><tr><th>骞村害</th><th class="num">钀ヤ笟鏀跺叆</th><th class="num">鍑€鍒╂鼎</th><th class="num">鍑€鍒╃巼</th><th class="num">璧勪骇璐熷€虹巼</th><th class="num">缁忚惀鐜伴噾娴?/th><th class="num">搴旀敹璐︽</th></tr></thead><tbody>' +
      (fin ? fin.rows.map(function (r2) {
        return '<tr><td>' + r2.year + '</td><td class="num">' + n(r2.rev) + ' 涓?/td><td class="num">' + n(r2.np) + ' 涓?/td>' +
          '<td class="num">' + (r2.np / r2.rev * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (r2.liab / r2.assets * 100).toFixed(0) + '%</td>' +
          '<td class="num">' + n(r2.ocf) + ' 涓?/td><td class="num">' + n(r2.ar) + ' 涓?/td></tr>';
      }).join('') : '') + '</tbody></table></div>' +
      '<div class="card-pad" style="padding-top:0"><div style="padding:12px 14px;background:var(--bg-2);border:1px solid var(--line);border-radius:9px;font-size:12.5px;color:#4A5C6E;line-height:1.85">' +
      '<b style="color:#1F6B4E">AI 璐㈠姟鎽樿</b>銆€' + esc(A.finSummary(cid)) + '</div></div></div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>绔炰簤鍏崇郴缃戠粶</h3><span class="hint">鍚屽満娆℃暟瓒婂锛岀嚎瓒婄矖</span></div>' +
      '<div class="card-pad">' + (others.length ? networkSVG(cid, others.slice(0, 7)) : '<div class="empty" style="padding:30px">鏆傛棤鍚屽満璁板綍</div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>鏍稿績绔炰簤鍦?/h3><span class="hint">鎸夐噸鍙犵巼鎺掑簭</span></div><div class="card-pad" style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>浼佷笟</th><th class="num">鍚屽満</th><th class="num">閲嶅彔鐜?/th><th class="num">鑳滅巼</th><th class="num">鍧囦环</th></tr></thead><tbody>' +
      others.slice(0, 6).map(function (o) {
        return '<tr><td>' + coLink(o.company.id, o.company.name) + '</td><td class="num">' + o.overlap + '</td>' +
          '<td class="num">' + pct(o.overlap / Math.max(1, fp.n)) + '</td><td class="num">' + pct(o.winRate) + '</td>' +
          '<td class="num">' + A.fingerprint(o.company.id).avgDisc + '%</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '</div></div>' +

      '<div class="section"><div class="grid g-2">' +
      '<div class="card"><div class="card-head"><h3>瀹㈡埛锛堥噰璐柟锛夌敓鎬?/h3><span class="hint">鐪熷疄鍚堝悓鍏崇郴锛岄潪宸ュ晢鍏宠仈</span></div><div class="card-pad">' +
      (buyersTop.length ? barRows(buyersTop, '#1F6B4E') : '<div class="empty" style="padding:24px">鏆傛棤涓爣璁板綍</div>') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>涓爣鏄庣粏</h3><span class="hint">杩?3 骞?/span></div><div class="card-pad" style="padding:0 0 6px">' +
      '<table class="table"><thead><tr><th>鏍囨</th><th class="num">閲戦</th><th>鏃ユ湡</th></tr></thead><tbody>' +
      awards.slice(0, 7).map(function (a) {
        var p = DB.projectById(a.projectId);
        return '<tr><td style="max-width:300px"><a href="#/project/' + a.projectId + '">' + esc(p ? p.title : a.projectId) + '</a></td>' +
          '<td class="num">' + n(a.amount) + ' 涓?/td><td class="num" style="color:#93A1AE">' + a.date + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '</div></div>'
    );
  }

  /* ---------------------------------------------------------- 鏂囨。鍘熸枃 */
  function openDoc(projectId, clauseId) {
    var p = DB.projectById(projectId);
    if (!p) return;
    var target = clauseId || 'c1';
    var body = p.clauses.map(function (c) {
      var hit = c.id === target;
      return '<div class="doc-sec">' + esc(c.no + ' ' + c.title) + (hit ? '<span class="doc-flag">宸插畾浣?/span>' : '') + '</div>' +
        '<p class="' + (hit ? 'hl' : '') + '">' + esc(c.text) + '</p>';
    }).join('');
    var page = (p.clauses.filter(function (c) { return c.id === target; })[0] || { page: 1 }).page;

    openModal(
      '<div class="modal-head"><h3>鎷涙爣鏂囦欢鍘熸枃 路 ' + esc(p.title.slice(0, 22)) + '</h3>' +
      '<button class="modal-close" data-act="close-modal">鉁?/button></div>' +
      '<div class="modal-body"><div class="doc-paper">' +
      '<h4>' + esc(p.title) + '</h4>' +
      '<div class="doc-sub">椤圭洰缂栧彿 ' + p.code + ' 路 鎷涙爣浜?' + esc(p.buyerName) + ' 路 鍘熸枃绗?' + page + ' 椤?/div>' +
      body + '</div></div>' +
      '<div class="modal-foot"><span style="margin-right:auto;font-size:11.5px;color:#93A1AE">婕旂ず鏁版嵁锛氬師鏂囨钀界敱鎷涙爣鏂囦欢缁撴瀯鍖栨娊鍙栫敓鎴?/span>' +
      '<button class="btn btn-ghost" data-act="close-modal">鍏抽棴</button>' +
      '<a class="btn btn-green" href="#/project/' + p.id + '" data-act="close-modal">杩斿洖椤圭洰</a></div>'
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
    if (!list.length) return '<div class="empty" style="padding:24px">娌℃湁鍖归厤鐨勪紒涓氾紝鎹釜鍏抽敭璇嶈瘯璇?/div>';
    return list.map(function (c) {
      return '<div class="co-pick ' + (c.id === S.companyId ? 'on' : '') + '" data-act="setCo" data-id="' + c.id + '">' +
        '<span class="av">' + esc(c.short.slice(0, 2)) + '</span>' +
        '<div style="flex:1;min-width:0"><div class="nm">' + esc(c.name) + '</div><div class="sb">' + esc(c.city) + ' 路 涓爣 ' + c.awards.length + ' 椤?路 鑳滅巼 ' + pct(A.fingerprint(c.id).winRate) + '</div></div>' +
        (c.id === S.companyId ? '<span class="tag tag-green">褰撳墠</span>' : '') + '</div>';
    }).join('');
  }

  function openCompanyPicker() {
    openModal(
      '<div class="modal-head"><h3>鍒囨崲婕旂ず韬唤</h3><button class="modal-close" data-act="close-modal">鉁?/button></div>' +
      '<div class="modal-body" style="max-height:66vh"><div style="font-size:12.5px;color:#6E7E8E;margin-bottom:12px;line-height:1.8">鍒囨崲鍚庯紝鍏ㄧ珯鏍囪鐨勮儨鐜囩伅銆佽祫鏍艰嚜娴嬨€佺珵浜夊湀閮戒細浠ヨ浼佷笟瑙嗚閲嶆柊璁＄畻鈥斺€旇繖姝ｆ槸鏈钩鍙扳€滃満鏅祵鍏ュ紡鑳岃皟鈥濈殑鏍稿績銆?/div>' +
      '<input class="input" id="coSearch" placeholder="鎼滅储浼佷笟锛氬悕绉?/ 绠€绉?/ 鍩庡競" autocomplete="off" style="margin-bottom:12px" />' +
      '<div id="coPickList">' + coPickListHTML('') + '</div></div>'
    );
  }

  /* ---------------------------------------------------------- 鏍囪瀵煎叆 */
  var IMP_COLS = [
    { key: 'title', words: ['椤圭洰鍚嶇О', '鏍囪鏍囬', '鍏憡鏍囬', '鏍囬', '鍚嶇О'] },
    { key: 'code', words: ['椤圭洰缂栧彿', '鎷涙爣缂栧彿', '鏍囨缂栧彿', '缂栧彿'] },
    { key: 'buyer', words: ['閲囪喘浜?, '鎷涙爣浜?, '閲囪喘鍗曚綅', '鎷涙爣鍗曚綅', '寤鸿鍗曚綅', '閲囪喘鏂?] },
    { key: 'budget', words: ['棰勭畻', '鎺у埗浠?, '闄愪环', '鎶曡祫棰?, '閲戦'] },
    { key: 'publishDate', words: ['鍙戝竷', '鍏憡鏃堕棿'] },
    { key: 'deadline', words: ['寮€鏍?, '鎴'] },
    { key: 'region', words: ['鍦板尯', '鍖哄煙', '琛屾斂鍖?, '鍦扮偣'] },
    { key: 'province', words: ['鐪佷唤', '鐪?] },
    { key: 'city', words: ['鍩庡競', '甯?] },
    { key: 'county', words: ['鍖哄幙', '鍘垮尯', '鍖?, '鍘?] },
    { key: 'town', words: ['涔￠晣', '琛楅亾', '闀?, '涔?] },
    { key: 'industry', words: ['琛屼笟', '绫诲埆'] },
    { key: 'agent', words: ['浠ｇ悊'] },
    { key: 'source', words: ['鏉ユ簮', '骞冲彴', '缃戠珯'] }
  ];

  var IMP_SAMPLE = '椤圭洰鍚嶇О,椤圭洰缂栧彿,閲囪喘浜?棰勭畻,寮€鏍囨椂闂?鐪?甯?鍖哄幙,涔￠晣,琛屼笟,鏉ユ簮\n' +
    '妗愬簮鍘垮垎姘撮晣鍗敓闄㈠尰鐤楄澶囬噰璐」鐩?RT-2026-001,妗愬簮鍘垮垎姘撮晣鍗敓闄?860,2026-12-18,娴欐睙鐪?鏉窞甯?妗愬簮鍘?鍒嗘按闀?鍖荤枟鍣ㄦ,涓浗鏀垮簻閲囪喘缃慭n' +
    '鏉窞甯備复瀹夊尯鏂兼綔闀囧啘鏉戠敓娲绘薄姘存不鐞嗗伐绋?RT-2026-002,鏉窞甯備复瀹夊尯鏂兼綔闀囦汉姘戞斂搴?2360,2026-12-25,娴欐睙鐪?鏉窞甯?涓村畨鍖?鏂兼綔闀?鐜繚姘村姟,鍏ㄥ浗鍏叡璧勬簮浜ゆ槗骞冲彴';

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
      '<div class="modal-head"><h3>瀵煎叆鐪熷疄鏍囪</h3><button class="modal-close" data-act="close-modal">鉁?/button></div>' +
      '<div class="modal-body">' +
      '<div style="font-size:12.5px;color:#4A5C6E;line-height:1.9;margin-bottom:12px">' +
      '<b>鐢ㄦ硶</b>锛氭妸浠庢嫑鏍囧钩鍙板鍑虹殑琛ㄦ牸<b>鏁村潡澶嶅埗绮樿创</b>杩涙潵锛圗xcel 鐩存帴澶嶅埗鍗冲彲锛屾敮鎸佸埗琛ㄧ锛夛紝鎴栦笂浼?<code>.csv</code> / <code>.txt</code>銆? +
      '绗竴琛屼繚鐣欒〃澶达紝鑷冲皯闇€瑕併€岄」鐩悕绉般€嶏紝寤鸿鍖呭惈锛氶」鐩紪鍙枫€侀噰璐汉銆侀绠楋紙涓囧厓锛夈€佸紑鏍囨椂闂淬€佺渷 / 甯?/ 鍖哄幙 / 涔￠晣銆佽涓氥€佹潵婧愬钩鍙般€? +
      '缂哄皯鐨勫湴鍖轰細鑷姩鍦ㄨ鏀挎爲涓垱寤哄垎鏀紱閲嶅椤圭洰鎸夈€岄」鐩紪鍙?+ 鍚嶇О銆嶈嚜鍔ㄥ幓閲嶃€?/div>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">' +
      '<input type="file" id="impFile" accept=".csv,.txt" style="font-size:12px;color:#4A5C6E">' +
      '<button class="btn btn-ghost btn-sm" data-act="impSample">濉叆绀轰緥鏁版嵁</button>' +
      '<span style="font-size:11.5px;color:#93A1AE">.xlsx 璇峰厛鍙﹀瓨涓?CSV锛屾垨鐩存帴鍦?Excel 閲岄€変腑鍖哄煙澶嶅埗</span>' +
      '</div>' +
      '<textarea id="impText" class="input" style="height:230px;font-family:var(--mono);font-size:12px;padding:10px;line-height:1.7;resize:vertical" placeholder="椤圭洰鍚嶇О,椤圭洰缂栧彿,閲囪喘浜?棰勭畻,寮€鏍囨椂闂?鐪?甯?鍖哄幙,涔￠晣,琛屼笟,鏉ユ簮"></textarea>' +
      '<div id="impMsg" style="font-size:12px;margin-top:8px;color:#6E7E8E"></div>' +
      '</div>' +
      '<div class="modal-foot"><span style="margin-right:auto;font-size:11.5px;color:#93A1AE">瀵煎叆鍚庣珛鍗冲苟鍏ユ绱€佽祫鏍煎鏌ヤ笌鑳滅巼鎺ㄦ紨</span>' +
      '<button class="btn btn-ghost" data-act="close-modal">鍙栨秷</button>' +
      '<button class="btn btn-green" data-act="doImport">寮€濮嬪鍏?/button></div>'
    );
  }

  function doImport() {
    var ta = $('#impText');
    var text = ta ? ta.value : '';
    var table = parseTable(text);
    if (!table.length) {
      $('#impMsg').textContent = '娌℃湁瑙ｆ瀽鍒颁换浣曟暟鎹紝璇峰厛绮樿创琛ㄦ牸鍐呭';
      return;
    }
    var mapped = mapRows(table);
    if (!mapped.rows.length) {
      $('#impMsg').textContent = '鏈瘑鍒埌銆岄」鐩悕绉般€嶅垪锛岃妫€鏌ヨ〃澶达紙绗竴琛岄渶瑕佸垪鍚嶏級';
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
    toast('宸插鍏?' + res.added + ' 鏉? + (res.dup ? '锛屽幓閲嶈烦杩?' + res.dup + ' 鏉? : '') + (res.bad ? '锛? + res.bad + ' 鏉℃棤鏁? : ''), 'ok');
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
      if (msg) msg.textContent = '宸茶鍙栨枃浠讹細' + file.name + '锛岀偣鍑汇€屽紑濮嬪鍏ャ€?;
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------------------------------------------------- 璺敱 */
  function html(s) {
    var srcLine = '';
    if (pageSources && pageSources.length) {
      var total = pageSources.reduce(function (a, b) { return a + b.count; }, 0);
      srcLine = '銆€|銆€鏁版嵁鏉ユ簮锛? + pageSources.length + ' 涓钩鍙?路 ' + n(total) + ' 鏉★級锛? +
        pageSources.map(function (x) { return x.name + '(' + x.count + ')'; }).join('銆?);
    }
    $('#app').innerHTML = s +
      '<div class="app-foot">鏍囧眬 路 婕旂ず鍘熷瀷銆€|銆€鏋勫缓 ' + BUILD + srcLine +
      '銆€|銆€甯︺€岀湡瀹炴姄鍙栥€嶆爣绛剧殑鏍囪鏉ヨ嚜涓浗鏀垮簻閲囪喘缃戜笌婀栧寳鐪佸叕鍏辫祫婧愪氦鏄撳钩鍙板叕寮€椤甸潰锛? + (realCount || 0) + ' 鏉? + (realLatest ? '锛屾渶鏂?' + realLatest : '') + '锛夛紝鍏朵綑涓哄悎鎴愭牱渚嬫暟鎹€?/div>';
  }

  /* 褰撳墠椤甸潰灞曠ず鐨勬暟鎹墍娑夊強鐨勬潵婧愶紝鐢ㄤ簬椤佃剼姹囨€?*/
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


  /* ---------------------------------------------------------- 鏉℃瀹℃煡锛堥樁娈?2锛?*/
  function renderClauses() {
    var D = window.CLAUSE_DATA;
    if (!D) { html('<div class="empty">鏉℃瀹℃煡鏁版嵁鏈姞杞?/div>'); return; }
    var m = D.meta;
    var order = ['璧勮川', '涓氱哗', '璐㈠姟', '浜哄憳', '鑱斿悎浣?, '鍚﹀喅椤?];
    var maxT = Math.max.apply(null, order.map(function (t) { return D.byType[t] || 0; }));
    var evalRows = (D.eval || []).map(function (e) {
      return '<tr><td>' + e.scheme + '</td><td class="num">' + e.type_accuracy + '</td><td class="num">' + e.macro_f1 + '</td><td class="num">' + e.veto_recall + '</td><td class="num">' + e.evidence_substring_rate + '</td><td class="num">' + e.no_evidence_rate + '</td><td class="num">' + e.rule_valid_rate + '</td></tr>';
    }).join('');
    var scRows = order.length ? ['A', 'B', 'C'].map(function (k) {
      var x = D.scenario[k] || {};
      return '<tr><td>' + k + '</td><td class="num">' + (x.scenario_evals || '-') + '</td><td class="num">' + (x.agree == null ? '-' : x.agree) + '</td><td class="num">' + (x.fp_pass_rate == null ? '-' : x.fp_pass_rate) + '</td><td class="num">' + (x.fn_rate == null ? '-' : x.fn_rate) + '</td></tr>';
    }).join('') : '';
    var samples = (D.samples || []).map(function (s, i) {
      return '<div class="card" style="margin-top:12px"><div class="card-head"><h3>' + esc((s.doc || '').slice(0, 44) || ('鏉℃ ' + s.clause_id)) + '</h3>' +
        '<span class="hint">绗?' + s.page + ' 椤?路 ' + esc(s.type) + ' 路 缃俊 ' + s.confidence + '</span></div>' +
        '<div class="card-pad"><div style="font-size:12.5px;line-height:1.8;color:#28394A">' + esc(s.quote) + '</div>' +
        '<pre style="margin-top:8px;background:var(--bg-2);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:11.5px;overflow:auto">' + esc(JSON.stringify(s.rule)) + '</pre>' +
        '<div style="font-size:11px;color:#93A1AE">璇佹嵁锛氱 ' + s.page + ' 椤?路 ' + esc(s.clause_id) + '</div></div></div>';
    }).join('');

    html(
      '<div class="page-head"><div><h1 class="page-title">鏉℃瀹℃煡<span class="accent"> 路 </span>鎷涙爣鏂囦欢 鈫?鍙墽琛岃鍒?/h1>' +
      '<p class="page-desc">闃舵 2 路 涓浗鏀垮簻閲囪喘缃戝叕寮€闄勪欢 ' + m.files + ' 涓?鈫?瑙ｆ瀽 ' + m.parsed + ' 浠芥枃妗ｃ€? + m.pages + ' 椤点€? + n(m.chars) + ' 瀛?路 瑙勫垯鐗堥鏍囨敞锛屾湭缁忎汉宸ュ弻杞爣娉?/p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">闃舵 2 路 璇佹嵁閾?/span></div></div>' +

      '<div class="grid g-4">' +
      kpi('k-blue', '瑙ｆ瀽鏂囨。', m.parsed + '<small>浠?/small>', m.files + ' 涓檮浠?路 ' + m.pages + ' 椤?) +
      kpi('k-amber', '鍊欓€夋潯娆?, n(m.clauses) + '<small>鏉?/small>', '鍏被锛氳祫璐?涓氱哗/璐㈠姟/浜哄憳/鑱斿悎浣?鍚﹀喅椤?) +
      kpi('k-green', '鎶藉彇瑙勫垯', m.rules + '<small>鏉?/small>', '甯﹂〉鐮?鍘熸枃鐗囨璇佹嵁') +
      kpi('k-red', 'AI 澶嶆牳閲戞爣', m.gold + '<small>鏉?/small>', 'deepseek 棰勬爣娉?+ 瑙勫垯鏍￠獙澶嶆牳') +
      '</div>' +

      '<div class="grid g-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>鏉℃绫诲瀷鍒嗗竷</h3><span class="hint">瑙勫垯鐗堝垏鍒?路 ' + n(m.clauses) + ' 鏉?/span></div><div class="card-pad">' +
      order.map(function (t) {
        var v = D.byType[t] || 0;
        return '<div style="display:flex;align-items:center;gap:10px;padding:5px 0"><span style="width:52px;font-size:12px">' + t + '</span>' +
          '<div class="bar-track" style="flex:1"><div class="bar-fill" style="width:' + (v / maxT * 100) + '%;background:#2A527A"></div></div><span class="num" style="width:48px;text-align:right;font-size:12px">' + v + '</span></div>';
      }).join('') + '</div></div>' +

      '<div class="card"><div class="card-head"><h3>涓夋柟妗堝鐓э紙qwen-plus锛?/h3><span class="hint">閲戞爣 223 鏉?路 AI 棰勬爣娉?瑙勫垯澶嶆牳锛堥潪浜哄伐锛?/span></div><div class="card-pad">' +
      '<table class="table"><thead><tr><th>鏂规</th><th class="num">绫诲瀷鍑嗙‘鐜?/th><th class="num">瀹?F1</th><th class="num">鍚﹀喅鍙洖</th><th class="num">璇佹嵁瀛愪覆鐜?/th><th class="num">鏃犺瘉鎹巼</th><th class="num">瑙勫垯鍚堟硶鐜?/th></tr></thead><tbody>' + evalRows + '</tbody></table>' +
      '<div style="font-size:11.5px;color:#93A1AE;margin-top:8px;line-height:1.8">A 绾?LLM 路 B 妫€绱㈠寮?RAG) 路 C RAG+瑙勫垯鏍￠獙銆傚噯纭巼涓庡畯 F1 瀵?AI 澶嶆牳閲戞爣锛涗笁鏂规绫诲瀷鍑嗙‘鐜囧樊寮備笉鏄捐憲锛圡cNemar p=1.0锛夈€?/div></div></div>' +
      '</div>' +

      '<div class="card" style="margin-top:16px"><div class="card-head"><h3>璧勬牸鍦烘櫙妯℃嫙 路 璇垽涓洪€氳繃鐜囷紙杩戜技锛?/h3><span class="hint">46 鏉￠噾鏍囪鍒?路 鍚堟垚璧勬牸涓婁笅鏂?/span></div><div class="card-pad">' +
      '<table class="table"><thead><tr><th>鏂规</th><th class="num">鍦烘櫙鏁?/th><th class="num">涓€鑷寸巼</th><th class="num">璇垽涓洪€氳繃鐜?/th><th class="num">璇垽涓轰笉閫氳繃鐜?/th></tr></thead><tbody>' + scRows + '</tbody></table>' +
      '<div style="font-size:11.5px;color:#93A1AE;margin-top:8px;line-height:1.8">璇垽涓洪€氳繃鐜囷細閲戞爣鍒?涓嶆弧瓒?鐨勫満鏅腑锛屾柟妗堝嵈鍒?閫氳繃"鐨勬瘮渚嬨€傚満鏅敱 gold DSL 瑙勫垯鐢熸垚锛岄潪鐪熷疄浼佷笟璧勮川妗ｆ銆?/div></div></div>' +

      '<div class="section" style="margin-top:18px"><div class="section-head"><h2>瑙勫垯涓庤瘉鎹ず渚?/h2><span class="hint" style="font-size:12px;color:#93A1AE">鎽樿嚜 data/clauses/rules_v1.json 路 鍏?' + m.rules + ' 鏉?/span></div>' +
      samples +
      '</div>' +
      '<div class="app-foot" style="margin-top:20px">璇存槑锛氭湰椤垫暟鎹潵鑷樁娈?2 鐨勮鍒欑増鎶藉彇锛坧dfplumber 瑙ｆ瀽 鈫?鍏抽敭璇嶅垏鍒?鈫?DSL 瑙勫垯锛夛紝涓嶆槸浜哄伐閲戞爣缁撹锛?AI 澶嶆牳閲戞爣" 涓?deepseek 棰勬爣娉ㄥ姞瑙勫垯鏍￠獙鐨勭粨鏋溿€?/div>'
    );
  }


  /* ---------------------------------------------------------- 涓爣缁撴灉锛堥樁娈?3 鏁版嵁锛?*/
  function renderAwards() {
    var D = window.AWARD_DATA;
    if (!D) { html('<div class="empty">涓爣缁撴灉鏁版嵁鏈姞杞?/div>'); return; }
    var m = D.meta, rs = D.results || [];
    var list = rs.map(function (r) {
      var bs = r.bidders || [];
      var rows = bs.map(function (b) {
        return '<tr><td>' + (b.rank == null ? '鈥? : b.rank) + '</td><td>' + esc(b.name) + '</td><td class="num">' + esc(b.price || '鈥?) + '</td><td class="num">' + esc(b.score || '鈥?) + '</td></tr>';
      }).join('');
      return '<div class="card" style="margin-top:12px"><div class="card-head"><h3>' + esc(r.title) + '</h3>' +
        '<span class="hint">' + esc(r.publishTime || '') + ' 路 ' + esc(r.provinceText || '') + ' 路 ' + esc(r.industryTypeText || '') + '</span></div>' +
        '<div class="card-pad">' + (bs.length ?
          '<table class="table"><thead><tr><th style="width:48px">鎺掑悕</th><th>涓爣鍊欓€変汉 / 鎶曟爣浜?/th><th class="num">鎶曟爣鎶ヤ环</th><th class="num">寰楀垎</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div style="font-size:12.5px;color:#93A1AE">璇ユ潯鍏ず鏈娊鍑哄€欓€変汉鍚嶅崟</div>') +
        '<div style="margin-top:10px;font-size:11.5px;color:#93A1AE;line-height:1.9">' +
        (r.sourceUrl ? '鍘熷鍏憡锛?a class="check-src" href="' + esc(r.sourceUrl) + '" target="_blank" rel="noopener">' + esc(r.platform || '鍘熸枃閾炬帴') + '</a>' : '') +
        (r.platformUrl ? '銆€路銆€骞冲彴鍏ず椤碉細<a class="check-src" href="' + esc(r.platformUrl) + '" target="_blank" rel="noopener">ggzy.gov.cn</a>' : '') +
        (r.buyer ? '銆€路銆€鎷涙爣浜猴細' + esc(r.buyer) : '') + (r.code ? '銆€路銆€椤圭洰缂栧彿锛? + esc(r.code) : '') +
        '</div></div></div>';
    }).join('');
    html(
      '<div class="page-head"><div><h1 class="page-title">涓爣缁撴灉<span class="accent"> 路 </span>涓爣鍊欓€変汉鍏ず</h1>' +
      '<p class="page-desc">闃舵 3 鏁版嵁鍥炴祦 路 鍏ㄥ浗鍏叡璧勬簮浜ゆ槗骞冲彴銆屼腑鏍囧€欓€変汉鍏ず銆? + rs.length + ' 鏉?鈫?鏃╂湡 qwen-plus 鎶藉彇 + 2026-12-22 瑙勫垯瑙ｆ瀽 路 鏈粡浜哄伐澶嶆牳</p></div>' +
      '<div class="page-head-right"><span class="tag tag-ink">鐪熷疄鍏紑鏁版嵁</span></div></div>' +
      '<div class="grid g-4">' +
      kpi('k-blue', '涓爣鍊欓€変汉鍏ず', rs.length + '<small>鏉?/small>', '鏉ヨ嚜鍏ㄥ浗鍏叡璧勬簮浜ゆ槗骞冲彴') +
      kpi('k-amber', '鎶藉嚭鍊欓€変汉鍚嶅崟', (m.with_bidders || 0) + '<small>鏉?/small>', '姣忔潯鐨勫€欓€変汉 / 鎶曟爣浜?) +
      kpi('k-green', '鎶曟爣浜鸿褰?, (m.total_bidders || 0) + '<small>鏉?/small>', '鍚姤浠?/ 寰楀垎 / 鎺掑悕') +
      kpi('k-red', '涓嶅悓鎶曟爣浜?, (m.unique_names || 0) + '<small>瀹?/small>', '鎸夊悕绉板幓閲嶏紙鏈仛瀹炰綋瀵归綈锛?) +
      '</div>' +
      '<div class="card" style="margin-top:16px"><div class="card-pad" style="font-size:12.5px;color:#4A5C6E;line-height:1.9">' +
      '杩欐槸鐩墠骞冲彴閲?b>鍞竴鐨勭湡瀹炪€屾姇鏍囦汉鍚嶅崟 + 涓爣缁撴灉銆嶆暟鎹?/b>锛氭瘡鏉″叕绀哄寘鍚叏閮ㄥ€欓€変汉鐨勫悕瀛椼€佹姤浠枫€佺患鍚堝緱鍒嗕笌鎺掑悕銆? +
      '鏁版嵁缁忓ぇ妯″瀷浠庣綉椤靛揩鐓т腑鎶藉彇锛屽皻鏈汉宸ュ鏍革紱鐢ㄤ簬璁粌鍓嶉』鎶芥牱纭銆? +
      '</div></div>' +
      '<div class="section" style="margin-top:14px"><div class="section-head"><h2>鍊欓€変汉鍚嶅崟</h2><span class="hint" style="font-size:12px;color:#93A1AE">鎸夊叕鍛婂彂甯冩椂闂村€掑簭 路 鍏?' + rs.length + ' 鏉?/span></div>' +
      list + '</div>' +
      '<div class="app-foot" style="margin-top:20px">鏁版嵁鏉ユ簮锛氬叏鍥藉叕鍏辫祫婧愪氦鏄撳钩鍙帮紙ggzy.gov.cn锛変腑鏍囧€欓€変汉鍏ず椤甸潰蹇収锛涙娊鍙栨ā鍨?qwen-plus锛涢樁娈?3 鏁版嵁鍥炴祦 v1銆?/div>'
    );
  }



  /* ---------------------------------------------------------- 棣栭〉锛氱矑瀛愭枃瀛楋紙canvas锛?*/
  var hpRAF = 0;
  function initHomeParticles() {
    var canvas = document.getElementById('homeParticles');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var host = canvas.parentNode;
    var SLOGANS = ['鍏ュ眬涔嬪墠锛屽厛鐪嬫爣灞€', '鎶曟爣涓嶉潬鐚滐紝鍏堢湅鏍囧眬', '鍏堢湅灞€锛屽啀鍑烘爣', '鐪嬫噦杩欏眬锛屽啀鎶曚笉杩?];
    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    var particles = [], stars = [], idx = 0, lastSwitch = 0, mouse = { x: -9999, y: -9999 };
    var off = document.createElement('canvas'), octx = off.getContext('2d', { willReadFrequently: true });
    function samplePoints(text) {
      off.width = W; off.height = H;
      octx.clearRect(0, 0, W, H);
      octx.fillStyle = '#fff'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      function font(s) { return '900 ' + s + 'px "Noto Serif SC","Songti SC","STSong","SimSun",serif'; }
      var size = Math.min(W * 0.086, 150);
      octx.font = font(size);
      var w = octx.measureText(text).width; var maxW = W * 0.86;
      if (w > maxW) { size = Math.floor(size * maxW / w); octx.font = font(size); }
      octx.fillText(text, W / 2, Math.round(H * 0.40));
      var img = octx.getImageData(0, 0, W, H).data; var pts = [];
      for (var y = 0; y < H; y += 2) for (var x = 0; x < W; x += 2) { if (img[(y * W + x) * 4 + 3] > 140) pts.push([x, y]); }
      if (pts.length > 9000) { var step = pts.length / 9000, out = []; for (var i = 0; i < 9000; i++) out.push(pts[Math.floor(i * step)]); return out; }
      return pts;
    }
    function setText(i) {
      idx = ((i % SLOGANS.length) + SLOGANS.length) % SLOGANS.length;
      var pts = samplePoints(SLOGANS[idx]);
      for (var k = 0; k < pts.length; k++) {
        var p = particles[k];
        if (!p) p = particles[k] = { x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, s: Math.random() * 0.8 + 0.55, c: Math.random() < 0.25 ? '#ffffff' : '#e6c88a' };
        p.tx = pts[k][0]; p.ty = pts[k][1]; p.active = true;
        p.fx = p.x; p.fy = p.y; p.t0 = performance.now() + Math.random() * 250; p.dur = 4400 + Math.random() * 600; p.t1 = 700 + Math.random() * 350;
        var ang = Math.atan2(p.fy - H * 0.40, p.fx - W / 2) + (Math.random() - 0.5) * 1.2;
        var rad = 50 + Math.random() * 150;
        p.sx = p.fx + Math.cos(ang) * rad; p.sy = p.fy + Math.sin(ang) * rad;
      }
      for (var k2 = pts.length; k2 < particles.length; k2++) { particles[k2].active = false; }
      lastSwitch = performance.now();
    }
    function resize() {
      W = host.clientWidth; H = host.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = []; var ns = Math.round(W * H / 9000);
      for (var i = 0; i < ns; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.3, a: Math.random() * 0.6 + 0.15, p: Math.random() * 6.28, v: Math.random() * 0.4 + 0.05 });
      particles = []; setText(idx);
    }
    function frame(ts) {
      if (!document.body.contains(canvas)) return;
      if (ts - lastSwitch > 8000) setText(idx + 1);
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i]; st.p += 0.02; st.y += st.v * 0.15; if (st.y > H) st.y = 0;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fillStyle = 'rgba(210,225,240,' + (st.a * (0.6 + 0.4 * Math.sin(st.p))).toFixed(3) + ')'; ctx.fill();
      }
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j]; if (!p.active) continue;
        var el = Math.max(0, ts - p.t0);
        var bx, by;
        if (el < p.t1) {                                       // 绗竴闃舵锛氬厛鍚戝鍙戞暎
          var q = el / p.t1, eo = 1 - Math.pow(1 - q, 2);
          bx = p.fx + (p.sx - p.fx) * eo; by = p.fy + (p.sy - p.fy) * eo;
        } else {                                               // 绗簩闃舵锛氬啀鎱㈡參鏀舵嫝鎴愪笅涓€鍙?          var q2 = Math.min(1, (el - p.t1) / (p.dur - p.t1)), ee = q2 * q2 * (3 - 2 * q2);
          bx = p.sx + (p.tx - p.sx) * ee; by = p.sy + (p.ty - p.sy) * ee;
        }
        var mx = bx - mouse.x, my = by - mouse.y, md = Math.sqrt(mx * mx + my * my);
        if (md < 90 && md > 0.1) { bx += mx / md * (90 - md) * 0.5; by += my / md * (90 - md) * 0.5; }
        ctx.globalAlpha = 0.72 + 0.28 * Math.sin((ts || 0) * 0.003 + j);
        p.x = bx; p.y = by; ctx.fillStyle = p.c; ctx.fillRect(bx, by, p.s, p.s);
      }
      ctx.globalAlpha = 1;
      hpRAF = requestAnimationFrame(frame);
    }
    resize();
    host.addEventListener('mousemove', function (e) { var r = host.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    host.addEventListener('mouseleave', function () { mouse.x = -9999; mouse.y = -9999; });
    window.addEventListener('resize', function () { if (document.body.contains(canvas)) resize(); });
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------- 棣栭〉 */
  function renderHome() {
    var st = A.stats();
    var realN = (window.REAL_TENDERS || []).length;
    html(
      '<div class="hp">' +
      '<canvas id="homeParticles" class="hp-canvas" aria-hidden="true"></canvas>' +
      '<div class="hp-content">' +
      '<div class="hp-kicker">鏍囧眬 路 鏅鸿兘鎷涙姇鏍囧喅绛栦笌绔炰簤鎯呮姤鎺ㄦ紨骞冲彴</div>' +
      '<div class="hp-spacer"></div>' +
      '<div class="hp-sub">鍥涚骇鍖哄垝绌块€忔绱?路 178 涓钩鍙版潵婧愮櫥璁?路 鍙В閲婅儨鐜囨帹婕?路 鏉℃璇佹嵁閾?/div>' +
      '<div class="hp-search"><input id="homeSearch" class="hp-input" autocomplete="off" placeholder="杈撳叆椤圭洰鍚嶇О銆侀噰璐汉銆佽涓氭垨鍏抽敭璇嶏紝渚嬪锛氶鍫傘€佷俊鎭寲銆侀亾璺? /><button class="hp-btn" data-act="homeSearch">鎼滅储</button></div>' +
      '<div class="hp-links"><a href="#/board">鎯呮姤鐪嬫澘</a><a href="#/search">鏍囪妫€绱?/a><a href="#/company">绔炰簤鐢诲儚</a><a href="#/clauses">鏉℃瀹℃煡</a><a href="#/awards">涓爣缁撴灉</a></div>' +
      '<div class="hp-stats">鍦ㄥ簱鏍囪 ' + n(st.total) + ' 鏉°€€路銆€鐪熷疄鎶撳彇 ' + n(realN) + ' 鏉°€€路銆€骞冲彴鏉ユ簮 ' + st.sources + ' 涓€€路銆€鍖哄垝鑺傜偣 ' + n(st.regions) + ' 涓?/div>' +
      '</div></div>'
    );
    initHomeParticles();
  }

  function doHomeSearch() {
    var el = document.getElementById('homeSearch');
    S.q = el ? el.value.trim() : (S.q || '');
    location.hash = '#/search';
  }

  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/board';
    var parts = h.split('/').filter(Boolean);
    return { path: parts[0] || 'board', arg: parts[1] || null, tab: parts[2] || null };
  }

  function route() {
    var r = parseHash();
    document.body.classList.toggle('home-dark', r.path === 'home');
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
  }

  function syncBack() {
    var b = $('#backBtn');
    if (!b) return;
    var on = navStack.length > 0;
    b.disabled = !on;
    b.style.visibility = on ? 'visible' : 'hidden';   // 棣栭〉锛堟棤涓婁竴椤碉級瀹屽叏涓嶆樉绀?  }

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

  /* ---------------------------------------------------------- 浜嬩欢 */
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
    if (act === 'toggleRegion') {
      e.stopPropagation();
      S.openRegions[rid] = !S.openRegions[rid];
      $('#tree').innerHTML = treeHTML('R0', 0);
      return;
    }
    if (act === 'region') {
      if (rid === 'R0') {
        S.regionId = null;
        S.openRegions = { R0: true };            // 鍥炲埌鍙樉绀虹渷/鐩磋緰甯?      } else if (S.regionId === rid) {
        // 鍐嶇偣涓€娆★細鍙栨秷璇ュ尯鍩熺瓫閫夛紝骞舵敹璧峰畠鐨勪笅绾?        S.regionId = null;
        S.openRegions[rid] = false;
      } else {
        // 棣栨鐐瑰嚮锛氶€変腑璇ュ尯鍩熷苟灞曞紑涓嬬骇锛堢渷 -> 甯?-> 鍘?-> 涔￠晣锛?        S.regionId = rid;
        S.openRegions[rid] = true;
      }
      $('#tree').innerHTML = treeHTML('R0', 0);
      rerenderResults();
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
    if (act === 'clearFilters') {
      S.regionId = null; S.inds = []; S.sources = []; S.q = ''; S.excl = ''; S.time = 'all'; S.amt = 'all'; S.status = 'all';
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
      toast(S.watched[id] ? '宸插姞鍏ュ叧娉紝寮€鏍囧墠 48 灏忔椂鎺ㄩ€佹彁閱? : '宸插彇娑堝叧娉?, S.watched[id] ? 'ok' : '');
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
      toast('宸插垏鎹负 ' + DB.companyById[id].short + ' 瑙嗚', 'ok');
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'qInput') { S.q = e.target.value; rerenderResults(); }
    if (e.target.id === 'exclInput') { S.excl = e.target.value; rerenderResults(); }
    if (e.target.id === 'coSearch') { var box = document.getElementById('coPickList'); if (box) box.innerHTML = coPickListHTML(e.target.value); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'homeSearch') { e.preventDefault(); doHomeSearch(); return; }
    if (e.key === 'Escape') closeModal();
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'impFile' && e.target.files && e.target.files[0]) {
      openImportFromFile(e.target.files[0]);
    }
  });

  /* ---------------------------------------------------------- 鍚姩 */
  window.addEventListener('hashchange', route);

  /* 棰勭儹锛氬悗鍙板垎鎵硅绠楄繎 14 澶╂爣璁殑鎺ㄦ紨璇勫垎锛屼繚璇併€屾帹鑽愩€嶆帓搴忕寮€ */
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
      // 鏁版嵁鏃ユ湡璺熼殢鏈€鏂扮湡瀹炴爣璁細鍚屾鍩哄噯鏃ュ苟閲嶇畻姣忔潯鏍囪鐨勮窛寮€鏍囧ぉ鏁?      if (realLatest && realLatest > DB.today) {
        DB.today = realLatest;
        DB.projects.forEach(function (p) {
          if (p.deadline) p.daysLeft = daysBetween(DB.today, p.deadline);
        });
      }
      buildRegionCount();
    } catch (e) {
      console.warn('鐪熷疄鏁版嵁瑁呰浇澶辫触', e);
    }
  })();

  function clock() {
    var d = new Date(DB.today + 'T09:00:00');
    var wd = ['鍛ㄦ棩', '鍛ㄤ竴', '鍛ㄤ簩', '鍛ㄤ笁', '鍛ㄥ洓', '鍛ㄤ簲', '鍛ㄥ叚'][d.getDay()];
    $('#clock').textContent = DB.today + ' ' + wd;
  }

  clock();
  syncIdentity();
  if (!location.hash) { location.hash = '#/home'; }
  route();
})();

