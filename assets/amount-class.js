/* ============================================================================
   标局 · 金额分类（预算口径，单位：万元）
   ----------------------------------------------------------------------------
   输入是 project.budget（采购预算 / 最高限价，单位：万元）。
   统一按「含下限、不含上限」划为 A–G 七档；预算缺失（0 / 空 / 非正数 / 非数字）
   单列「未载明」，不补值、不参与分档。

   断点只借用公开规则的金额门槛作锚点，不代表对具体项目采购方式的认定：
     · 100 万元：《必须招标的工程项目规定》（发改委令第 16 号）第五条（三）
                 勘察、设计、监理等服务采购的规模标准；
     · 200 万元：同条（二）重要设备、材料等货物采购的规模标准；
                 《政府采购促进中小企业发展管理办法》（财库〔2020〕46 号）
                 第七条「200 万元以下货物和服务」专门面向中小企业的门槛；
     · 400 万元：同条（一）施工的规模标准；财库〔2020〕46 号第七条
                 「400 万元以下工程」专门面向中小企业的门槛；
     · 1000 / 5000 / 10000 万元：千万、五千万、亿元三个规模台阶。
   是否属于必须招标的项目，还须同时满足《必须招标的工程项目规定》第二条至
   第四条的适用范围和资金来源条件；地方预算项目的政府采购公开招标数额标准
   由省级人民政府规定。本分类仅用于检索分层与统计，不是法律意见。
   ========================================================================== */
(function (global) {
  'use strict';

  var CLASSES = [
    { key: 'a', code: 'A', name: '微额', min: 0,     max: 100,   range: '< 100 万' },
    { key: 'b', code: 'B', name: '小额', min: 100,   max: 200,   range: '100–200 万' },
    { key: 'c', code: 'C', name: '小型', min: 200,   max: 400,   range: '200–400 万' },
    { key: 'd', code: 'D', name: '中型', min: 400,   max: 1000,  range: '400–1000 万' },
    { key: 'e', code: 'E', name: '大型', min: 1000,  max: 5000,  range: '1000–5000 万' },
    { key: 'f', code: 'F', name: '特大', min: 5000,  max: 10000, range: '5000 万–1 亿' },
    { key: 'g', code: 'G', name: '超大', min: 10000, max: null,  range: '≥ 1 亿' }
  ];

  var MISSING = { key: 'na', code: '—', name: '未载明', min: null, max: null, range: '预算未载明' };

  function classify(budget) {
    var v;
    if (typeof budget === 'number') v = budget;
    else if (typeof budget === 'string' && budget.trim() !== '') v = Number(budget);
    else return MISSING;
    if (!isFinite(v) || v <= 0) return MISSING;
    for (var i = 0; i < CLASSES.length; i++) {
      var c = CLASSES[i];
      if (v >= c.min && (c.max == null || v < c.max)) return c;
    }
    return MISSING;
  }

  /**
   * 统计一组项目在各档的条数。返回 { total, a, b, ..., g, na }，
   * 所有键都会初始化为 0，方便直接取用。
   */
  function counts(projects) {
    var out = { total: 0 };
    CLASSES.concat([MISSING]).forEach(function (c) { out[c.key] = 0; });
    (projects || []).forEach(function (p) {
      var c = classify(p && p.budget);
      out[c.key]++;
      out.total++;
    });
    return out;
  }

  global.AmountClass = {
    classes: CLASSES,
    missing: MISSING,
    classify: classify,
    counts: counts
  };
})(typeof window !== 'undefined' ? window : globalThis);
