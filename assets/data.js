/* ============================================================================
   标局 · 数据层（全部为演示用合成数据；算法部分为真实可运行实现）
   数据结构: DB.regions / DB.companies / DB.projects / DB.bids / DB.buyers
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------------------------------------------------------- 基础工具 */
  var _s = 20261204;
  function rnd() { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; }
  function ri(a, b) { return Math.floor(a + rnd() * (b - a + 1)); }
  function rf(a, b) { return a + rnd() * (b - a); }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  var DAY = 86400000;
  function ds(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function dp(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { return ds(new Date(dp(s) + n * DAY)); }
  function round1(v) { return Math.round(v * 10) / 10; }

  var TODAY = '2026-12-04';
  var TODAY_TS = dp(TODAY);

  /* ---------------------------------------------------------- 行政区划树 */
  /* 其余省级行政区（含直辖市、自治区、特别行政区及其他）：使"全国"层级覆盖中国全部行政区划 */
  var EXTRA_REGIONS = [
    { n: '北京市', c: [
      { n: '北京市', c: [
        { n: '朝阳区', c: ['望京街道', '王四营乡'] },
        { n: '通州区', c: ['宋庄镇', '潞城镇'] }
      ] }
    ] },
    { n: '天津市', c: [
      { n: '天津市', c: [
        { n: '滨海新区', c: ['塘沽街道', '汉沽街道'] },
        { n: '武清区', c: ['杨村镇', '汊沽港镇'] }
      ] }
    ] },
    { n: '河北省', c: [
      { n: '石家庄市', c: [
        { n: '正定县', c: ['正定镇', '新城铺镇'] },
        { n: '鹿泉区', c: ['获鹿镇', '铜冶镇'] }
      ] },
      { n: '保定市', c: [
        { n: '涞水县', c: ['涞水镇', '永阳镇'] }
      ] }
    ] },
    { n: '山西省', c: [
      { n: '太原市', c: [
        { n: '清徐县', c: ['清源镇', '徐沟镇'] }
      ] },
      { n: '晋中市', c: [
        { n: '平遥县', c: ['古陶镇', '洪善镇'] }
      ] }
    ] },
    { n: '内蒙古自治区', c: [
      { n: '呼和浩特市', c: [
        { n: '土默特左旗', c: ['察素齐镇', '毕克齐镇'] }
      ] },
      { n: '包头市', c: [
        { n: '九原区', c: ['麻池镇', '哈林格尔镇'] }
      ] }
    ] },
    { n: '辽宁省', c: [
      { n: '沈阳市', c: [
        { n: '于洪区', c: ['造化街道', '马三家街道'] }
      ] },
      { n: '大连市', c: [
        { n: '普兰店区', c: ['皮口街道', '安波街道'] }
      ] }
    ] },
    { n: '吉林省', c: [
      { n: '长春市', c: [
        { n: '农安县', c: ['农安镇', '合隆镇'] }
      ] },
      { n: '吉林市', c: [
        { n: '永吉县', c: ['口前镇', '岔路河镇'] }
      ] }
    ] },
    { n: '黑龙江省', c: [
      { n: '哈尔滨市', c: [
        { n: '双城区', c: ['双城镇', '周家镇'] }
      ] },
      { n: '大庆市', c: [
        { n: '肇州县', c: ['肇州镇', '朝阳沟镇'] }
      ] }
    ] },
    { n: '上海市', c: [
      { n: '上海市', c: [
        { n: '浦东新区', c: ['川沙新镇', '祝桥镇'] },
        { n: '崇明区', c: ['城桥镇', '堡镇'] }
      ] }
    ] },
    { n: '安徽省', c: [
      { n: '合肥市', c: [
        { n: '肥东县', c: ['店埠镇', '撮镇镇'] }
      ] },
      { n: '芜湖市', c: [
        { n: '无为市', c: ['无城镇', '高沟镇'] }
      ] }
    ] },
    { n: '福建省', c: [
      { n: '福州市', c: [
        { n: '闽侯县', c: ['甘蔗街道', '上街镇'] }
      ] },
      { n: '泉州市', c: [
        { n: '晋江市', c: ['陈埭镇', '安海镇'] }
      ] }
    ] },
    { n: '江西省', c: [
      { n: '南昌市', c: [
        { n: '南昌县', c: ['莲塘镇', '向塘镇'] }
      ] },
      { n: '赣州市', c: [
        { n: '南康区', c: ['蓉江街道', '唐江镇'] }
      ] }
    ] },
    { n: '湖北省', c: [
      { n: '武汉市', c: [
        { n: '黄陂区', c: ['前川街道', '滠口街道'] }
      ] },
      { n: '襄阳市', c: [
        { n: '枣阳市', c: ['吴店镇', '兴隆镇'] }
      ] }
    ] },
    { n: '湖南省', c: [
      { n: '长沙市', c: [
        { n: '长沙县', c: ['星沙街道', '榔梨街道'] }
      ] },
      { n: '常德市', c: [
        { n: '桃源县', c: ['漳江街道', '陬市镇'] }
      ] }
    ] },
    { n: '广西壮族自治区', c: [
      { n: '南宁市', c: [
        { n: '武鸣区', c: ['城厢镇', '双桥镇'] }
      ] },
      { n: '桂林市', c: [
        { n: '全州县', c: ['全州镇', '绍水镇'] }
      ] }
    ] },
    { n: '海南省', c: [
      { n: '海口市', c: [
        { n: '琼山区', c: ['府城街道', '云龙镇'] }
      ] },
      { n: '三亚市', c: [
        { n: '崖州区', c: ['崖城镇', '保港镇'] }
      ] }
    ] },
    { n: '重庆市', c: [
      { n: '重庆市', c: [
        { n: '渝北区', c: ['龙兴镇', '统景镇'] },
        { n: '江津区', c: ['几江街道', '白沙镇'] }
      ] }
    ] },
    { n: '贵州省', c: [
      { n: '贵阳市', c: [
        { n: '修文县', c: ['龙场街道', '扎佐街道'] }
      ] },
      { n: '遵义市', c: [
        { n: '仁怀市', c: ['中枢街道', '茅台镇'] }
      ] }
    ] },
    { n: '云南省', c: [
      { n: '昆明市', c: [
        { n: '呈贡区', c: ['龙城街道', '斗南街道'] }
      ] },
      { n: '大理白族自治州', c: [
        { n: '大理市', c: ['下关街道', '喜洲镇'] }
      ] }
    ] },
    { n: '西藏自治区', c: [
      { n: '拉萨市', c: [
        { n: '堆龙德庆区', c: ['东嘎镇', '乃琼镇'] }
      ] },
      { n: '日喀则市', c: [
        { n: '桑珠孜区', c: ['城南街道', '曲布雄乡'] }
      ] }
    ] },
    { n: '陕西省', c: [
      { n: '西安市', c: [
        { n: '长安区', c: ['韦曲街道', '郭杜街道'] }
      ] },
      { n: '咸阳市', c: [
        { n: '兴平市', c: ['东城街道', '西吴街道'] }
      ] }
    ] },
    { n: '甘肃省', c: [
      { n: '兰州市', c: [
        { n: '榆中县', c: ['城关镇', '和平镇'] }
      ] },
      { n: '天水市', c: [
        { n: '麦积区', c: ['马跑泉镇', '甘泉镇'] }
      ] }
    ] },
    { n: '青海省', c: [
      { n: '西宁市', c: [
        { n: '湟中区', c: ['鲁沙尔镇', '多巴镇'] }
      ] },
      { n: '海东市', c: [
        { n: '乐都区', c: ['碾伯镇', '高庙镇'] }
      ] }
    ] },
    { n: '宁夏回族自治区', c: [
      { n: '银川市', c: [
        { n: '贺兰县', c: ['习岗镇', '立岗镇'] }
      ] },
      { n: '吴忠市', c: [
        { n: '青铜峡市', c: ['小坝镇', '青铜峡镇'] }
      ] }
    ] },
    { n: '新疆维吾尔自治区', c: [
      { n: '乌鲁木齐市', c: [
        { n: '米东区', c: ['古牧地镇', '铁厂沟镇'] }
      ] },
      { n: '伊犁哈萨克自治州', c: [
        { n: '伊宁县', c: ['吉里于孜镇', '墩麻扎镇'] }
      ] }
    ] },
    { n: '其他', c: [
      { n: '海外项目', c: [] },
      { n: '未标注地区', c: [] }
    ] }
  ];

  var REGION_TREE = [
    { n: '浙江省', c: [
      { n: '杭州市', c: [
        { n: '余杭区', c: ['良渚街道', '瓶窑镇', '仁和街道', '闲林街道'] },
        { n: '临安区', c: ['锦城街道', '於潜镇', '昌化镇'] },
        { n: '建德市', c: ['乾潭镇', '梅城镇', '寿昌镇'] },
        { n: '富阳区', c: ['新登镇', '场口镇', '春江街道'] }
      ] },
      { n: '宁波市', c: [
        { n: '鄞州区', c: ['姜山镇', '云龙镇', '横溪镇'] },
        { n: '慈溪市', c: ['周巷镇', '观海卫镇', '逍林镇'] },
        { n: '宁海县', c: ['西店镇', '岔路镇'] }
      ] },
      { n: '绍兴市', c: [
        { n: '诸暨市', c: ['店口镇', '大唐街道', '枫桥镇'] },
        { n: '嵊州市', c: ['甘霖镇', '三界镇'] }
      ] },
      { n: '温州市', c: [
        { n: '瑞安市', c: ['塘下镇', '陶山镇', '马屿镇'] },
        { n: '苍南县', c: ['灵溪镇', '矾山镇'] }
      ] },
      { n: '嘉兴市', c: ['南湖区', '海宁市', '桐乡市'] },
      { n: '金华市', c: ['婺城区', '义乌市', '东阳市'] },
      { n: '台州市', c: ['椒江区', '温岭市', '临海市'] }
    ] },
    { n: '江苏省', c: [
      { n: '南京市', c: [
        { n: '江宁区', c: ['禄口街道', '谷里街道', '横溪街道'] },
        { n: '溧水区', c: ['白马镇', '石湫街道'] }
      ] },
      { n: '苏州市', c: [
        { n: '昆山市', c: ['周市镇', '张浦镇', '千灯镇'] },
        { n: '常熟市', c: ['梅李镇', '海虞镇', '辛庄镇'] }
      ] },
      { n: '徐州市', c: [
        { n: '铜山区', c: ['汉王镇', '大彭镇'] },
        { n: '邳州市', c: ['碾庄镇', '铁富镇'] }
      ] },
      { n: '无锡市', c: ['梁溪区', '江阴市', '宜兴市'] },
      { n: '常州市', c: ['武进区', '溧阳市', '金坛区'] },
      { n: '南通市', c: ['崇川区', '海安市', '如东县'] }
    ] },
    { n: '广东省', c: [
      { n: '广州市', c: [
        { n: '白云区', c: ['人和镇', '钟落潭镇', '太和镇'] },
        { n: '增城区', c: ['新塘镇', '派潭镇'] }
      ] },
      { n: '佛山市', c: [
        { n: '顺德区', c: ['北滘镇', '乐从镇', '杏坛镇'] }
      ] },
      { n: '湛江市', c: [
        { n: '雷州市', c: ['龙门镇', '英利镇'] },
        { n: '遂溪县', c: ['黄略镇', '北坡镇'] }
      ] },
      { n: '深圳市', c: ['宝安区', '龙岗区', '光明区'] },
      { n: '东莞市', c: ['长安镇', '虎门镇', '厚街镇'] },
      { n: '珠海市', c: ['金湾区', '斗门区'] }
    ] },
    { n: '四川省', c: [
      { n: '成都市', c: [
        { n: '新都区', c: ['斑竹园街道', '石板滩街道'] },
        { n: '简阳市', c: ['石桥街道', '平泉街道'] }
      ] },
      { n: '绵阳市', c: [
        { n: '三台县', c: ['潼川镇', '芦溪镇'] },
        { n: '江油市', c: ['青莲镇', '武都镇'] }
      ] },
      { n: '德阳市', c: ['旌阳区', '广汉市', '中江县'] },
      { n: '宜宾市', c: ['翠屏区', '长宁县', '兴文县'] },
      { n: '南充市', c: ['顺庆区', '阆中市', '南部县'] }
    ] },
    { n: '河南省', c: [
      { n: '郑州市', c: [
        { n: '中牟县', c: ['白沙镇', '雁鸣湖镇'] },
        { n: '新郑市', c: ['龙湖镇', '薛店镇'] }
      ] },
      { n: '南阳市', c: [
        { n: '唐河县', c: ['城郊乡', '黑龙镇'] },
        { n: '方城县', c: ['券桥镇', '博望镇'] }
      ] },
      { n: '洛阳市', c: ['洛龙区', '偃师区', '伊川县'] },
      { n: '开封市', c: ['鼓楼区', '尉氏县', '杞县'] },
      { n: '新乡市', c: ['红旗区', '长垣市', '原阳县'] }
    ] },
    { n: '山东省', c: [
      { n: '潍坊市', c: [
        { n: '寿光市', c: ['洛城街道', '孙家集街道'] },
        { n: '诸城市', c: ['枳沟镇', '昌城镇'] }
      ] },
      { n: '临沂市', c: [
        { n: '兰陵县', c: ['卞庄街道', '尚岩镇'] },
        { n: '沂水县', c: ['许家湖镇', '马站镇'] }
      ] },
      { n: '济南市', c: ['历城区', '章丘区', '商河县'] },
      { n: '青岛市', c: ['黄岛区', '即墨区', '平度市'] },
      { n: '烟台市', c: ['芝罘区', '龙口市', '招远市'] }
    ] }
  ].concat(EXTRA_REGIONS);

  // 补充地级市与区县：让每个省份覆盖到更多地级市及其下辖区县（区县为末端节点时直接承载标讯）
  var MORE_CITIES = {
    '北京市': { districts: ['海淀区', '顺义区', '大兴区'] },
    '天津市': { districts: ['西青区', '静海区', '北辰区'] },
    '上海市': { districts: ['嘉定区', '松江区', '青浦区'] },
    '重庆市': { districts: ['永川区', '涪陵区', '万州区'] },
    '河北省': { cities: [['唐山市', ['路北区', '丰润区', '滦州市']], ['邯郸市', ['邯山区', '武安市', '磁县']], ['沧州市', ['运河区', '任丘市', '青县']]] },
    '山西省': { cities: [['大同市', ['平城区', '云冈区']], ['临汾市', ['尧都区', '侯马市']]] },
    '内蒙古自治区': { cities: [['赤峰市', ['红山区', '宁城县']], ['鄂尔多斯市', ['东胜区', '准格尔旗']]] },
    '辽宁省': { cities: [['鞍山市', ['铁东区', '海城市']], ['锦州市', ['古塔区', '凌海市']]] },
    '吉林省': { cities: [['四平市', ['铁西区', '梨树县']], ['延边朝鲜族自治州', ['延吉市', '珲春市']]] },
    '黑龙江省': { cities: [['齐齐哈尔市', ['龙沙区', '讷河市']], ['佳木斯市', ['向阳区', '富锦市']]] },
    '安徽省': { cities: [['蚌埠市', ['蚌山区', '怀远县']], ['阜阳市', ['颍州区', '界首市']], ['安庆市', ['迎江区', '桐城市']]] },
    '福建省': { cities: [['厦门市', ['思明区', '集美区']], ['漳州市', ['芗城区', '龙海区']]] },
    '江西省': { cities: [['九江市', ['浔阳区', '共青城市']], ['上饶市', ['信州区', '婺源县']]] },
    '湖北省': { cities: [['宜昌市', ['西陵区', '宜都市']], ['荆州市', ['沙市区', '监利市']]] },
    '湖南省': { cities: [['衡阳市', ['蒸湘区', '耒阳市']], ['岳阳市', ['岳阳楼区', '汨罗市']]] },
    '广西壮族自治区': { cities: [['柳州市', ['城中区', '柳江区']], ['玉林市', ['玉州区', '北流市']]] },
    '海南省': { cities: [['儋州市', ['那大镇', '白马井镇']], ['文昌市', ['文城镇', '龙楼镇']]] },
    '贵州省': { cities: [['毕节市', ['七星关区', '黔西市']], ['黔东南苗族侗族自治州', ['凯里市', '镇远县']]] },
    '云南省': { cities: [['曲靖市', ['麒麟区', '宣威市']], ['红河哈尼族彝族自治州', ['蒙自市', '建水县']]] },
    '西藏自治区': { cities: [['林芝市', ['巴宜区', '工布江达县']]] },
    '陕西省': { cities: [['宝鸡市', ['渭滨区', '岐山县']], ['榆林市', ['榆阳区', '神木市']]] },
    '甘肃省': { cities: [['酒泉市', ['肃州区', '敦煌市']], ['庆阳市', ['西峰区', '庆城县']]] },
    '青海省': { cities: [['海西蒙古族藏族自治州', ['德令哈市', '格尔木市']]] },
    '宁夏回族自治区': { cities: [['中卫市', ['沙坡头区', '中宁县']]] },
    '新疆维吾尔自治区': { cities: [['昌吉回族自治州', ['昌吉市', '阜康市']], ['喀什地区', ['喀什市', '莎车县']]] }
  };

  (function densify(list) {
    list.forEach(function (raw) {
      var node = typeof raw === 'string' ? null : raw;
      if (!node) return;
      var extra = MORE_CITIES[node.n];
      if (extra) {
        var kids = node.c || (node.c = []);
        if (extra.districts) {
          var first = kids.filter(function (k) { return typeof k !== 'string'; })[0];
          if (first) { first.c = first.c || []; extra.districts.forEach(function (d) { if (first.c.indexOf(d) < 0) first.c.push(d); }); }
        }
        if (extra.cities) {
          extra.cities.forEach(function (pair) {
            var dup = kids.some(function (k) { return k && k.n === pair[0]; });
            if (!dup) kids.push({ n: pair[0], c: pair[1] });
          });
        }
      }
      if (node.c) densify(node.c);
    });
  })(REGION_TREE);

  var PROV_ABBR = { '浙江省': 'ZJ', '江苏省': 'JS', '广东省': 'GD', '四川省': 'SC', '河南省': 'HA', '山东省': 'SD' };

  // 若加载了《中国行政区划四级名录》，以它为准（31 省 / 2849 县 / 38738 乡）
  if (typeof window !== 'undefined' && window.FULL_REGIONS && window.FULL_REGIONS.length) {
    REGION_TREE = window.FULL_REGIONS.map(function (p) {
      return {
        n: p[0],
        c: p[1].map(function (c) {
          return {
            n: c[0],
            c: c[1].map(function (t) { return { n: t[0], c: t[1] || [] }; })
          };
        })
      };
    });
  }

  var REGIONS = [];
  var regionById = {};
  (function buildRegion(list, parent) {
    list.forEach(function (raw) {
      var node = typeof raw === 'string' ? { n: raw } : raw;
      var path = parent ? parent.path.concat(node.n) : [node.n];
      var r = {
        id: 'R' + (REGIONS.length + 1),
        name: node.n,
        level: path.length,
        path: path,
        fullName: path.join(''),
        parentId: parent ? parent.id : null,
        children: []
      };
      REGIONS.push(r); regionById[r.id] = r;
      if (parent) regionById[parent.id].children.push(r.id);
      if (node.c) buildRegion(node.c, r);
    });
  })(REGION_TREE, null);

  var root = { id: 'R0', name: '全国', level: 0, path: [], fullName: '全国', parentId: null, children: REGIONS.filter(function (r) { return r.level === 1; }).map(function (r) { return r.id; }) };
  regionById.R0 = root;

  var LEAVES = REGIONS.filter(function (r) { return r.children.length === 0 && r.level >= 3; });
  var CORE_PROVINCES = ['浙江省', '江苏省', '广东省', '四川省', '河南省', '山东省'];
  var CORE_LEAVES = LEAVES.filter(function (r) { return CORE_PROVINCES.indexOf(r.path[0]) >= 0; });
  var NEW_LEAVES = LEAVES.filter(function (r) { return CORE_PROVINCES.indexOf(r.path[0]) < 0; });

  /* ---------------------------------------------------------- 行业 */
  var INDUSTRIES = ['工程建设', '交通市政', '乡村振兴', '环保水务', '政府采购', '医疗器械', '信息化软件', '教育装备'];

  /* 扩展行业分类：当前可能还没有对应标讯，先预留词条，后续数据接入后自动生效 */
  var EXTRA_INDUSTRIES = [
    '建筑工程', '交通运输', '水利水务', '电力能源', '石油化工与燃气',
    '煤炭与矿山', '环保与生态', '医疗卫生', '教育', '信息通信与IT',
    '机械设备与工业品', '冶金建材', '轻工纺织与消费品', '农林牧渔', '政府购买服务',
    '土地与产权', '文化体育旅游', '公共安全与应急', '烟草与专卖', '军队采购'
  ];

  var ORG_BY_IND = {
    '工程建设': ['城市建设投资集团有限公司', '保障性住房建设有限公司', '镇人民政府', '街道办事处', '卫生健康委员会'],
    '交通市政': ['交通运输局', '城市建设投资集团有限公司', '公路与运输管理中心', '镇人民政府'],
    '乡村振兴': ['农业农村局', '镇人民政府', '乡村振兴服务中心', '水利局'],
    '环保水务': ['水务集团有限公司', '生态环境局', '镇人民政府', '污水处理有限公司'],
    '政府采购': ['机关事务管理中心', '公安局', '市场监督管理局', '镇人民政府'],
    '医疗器械': ['人民医院', '妇幼保健院', '中心卫生院', '中医院'],
    '信息化软件': ['大数据发展管理局', '教育局', '卫生健康委员会', '公安局'],
    '教育装备': ['教育局', '实验小学', '职业技术学院', '镇人民政府']
  };

  var TITLE_PHRASE = {
    '工程建设': ['老旧小区改造提升工程（二期）', '安置房建设项目施工总承包', '便民服务中心建设工程', '农村人居环境整治提升工程', '卫生院改扩建工程', '工业园区标准厂房建设项目'],
    '交通市政': ['市政道路提升改造工程', '农村公路提档升级工程（三标段）', '集镇雨污管网改造工程', '桥梁维修改造工程', '智慧停车场建设工程'],
    '乡村振兴': ['高标准农田建设项目', '乡村振兴示范带基础设施工程', '现代农业产业园配套设施工程', '农村饮水安全巩固提升工程'],
    '环保水务': ['污水处理厂提标改造工程', '河道水环境综合治理工程（EPC）', '供水管网延伸工程', '农村黑臭水体治理项目'],
    '政府采购': ['办公家具及设备采购项目', '公务用车租赁服务采购项目', '物业管理服务采购项目', '食堂食材配送服务采购项目'],
    '医疗器械': ['医疗设备采购项目（第二包）', '彩超及DR设备采购项目', '检验科设备更新采购项目', '移动体检车采购项目'],
    '信息化软件': ['智慧城市运行管理平台建设项目', '政务数据中台及运维服务采购', '智慧医院信息系统建设项目', '教育数字化平台建设项目'],
    '教育装备': ['中小学功能教室设备采购项目', '智慧黑板及录播教室采购项目', '学生课桌椅及实验设备采购', '职业学校实训设备采购项目']
  };

  var BUDGET_RANGE = {
    '工程建设': [600, 6800], '交通市政': [800, 9600], '乡村振兴': [260, 3800], '环保水务': [1200, 16000],
    '政府采购': [40, 600], '医疗器械': [80, 1600], '信息化软件': [90, 2400], '教育装备': [35, 520]
  };

  var AGENTS = ['浙江天成工程咨询有限公司', '中招国际招标有限公司', '江苏建科工程咨询有限公司', '国信招标集团股份有限公司', '华杰工程咨询有限公司', '四川中源招标代理有限公司'];

  /* ---------------------------------------------------------- 企业库 */
  var COMPANIES = [
    { id: 'C01', name: '浙江华建工程集团有限公司', short: '华建集团', pool: 'A', city: '杭州', regCapital: 32000, revenue: 68000, staff: 860, founded: '2004-06', disc: 8.6, sd: 2.2,
      quals: ['建筑工程施工总承包一级', '市政公用工程施工总承包一级', '安全生产许可证', '一级建造师（建筑工程）', '一级建造师（市政公用工程）', 'ISO9001质量管理体系'] },
    { id: 'C02', name: '中天路桥建设有限公司', short: '中天路桥', pool: 'A', city: '杭州', regCapital: 21000, revenue: 42000, staff: 520, founded: '2007-03', disc: 10.9, sd: 2.8,
      quals: ['市政公用工程施工总承包一级', '公路工程施工总承包二级', '安全生产许可证', '一级建造师（市政公用工程）', 'ISO9001质量管理体系'] },
    { id: 'C03', name: '宏远建工集团有限公司', short: '宏远建工', pool: 'A', city: '宁波', regCapital: 26000, revenue: 51000, staff: 640, founded: '2002-11', disc: 9.4, sd: 1.9,
      quals: ['建筑工程施工总承包一级', '市政公用工程施工总承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C04', name: '恒基建设工程有限公司', short: '恒基建设', pool: 'A', city: '杭州', regCapital: 12000, revenue: 26000, staff: 310, founded: '2010-08', disc: 11.8, sd: 3.4,
      quals: ['建筑工程施工总承包二级', '市政公用工程施工总承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C05', name: '杭州鼎新建设工程有限公司', short: '鼎新建设', pool: 'A', city: '杭州', regCapital: 5000, revenue: 5200, staff: 118, founded: '2014-05', disc: 7.2, sd: 2.6,
      quals: ['建筑工程施工总承包二级', '市政公用工程施工总承包三级', '安全生产许可证', '二级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C06', name: '广厦建筑安装工程有限公司', short: '广厦建安', pool: 'A', city: '绍兴', regCapital: 9800, revenue: 18000, staff: 240, founded: '2011-09', disc: 12.6, sd: 3.1,
      quals: ['建筑工程施工总承包二级', '建筑机电安装工程专业承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C07', name: '江苏苏南建设集团有限公司', short: '苏南建设', pool: 'A', city: '南京', regCapital: 38000, revenue: 56000, staff: 700, founded: '2001-04', disc: 7.9, sd: 2.0,
      quals: ['建筑工程施工总承包一级', '市政公用工程施工总承包一级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C08', name: '川渝建工集团有限公司', short: '川渝建工', pool: 'A', city: '成都', regCapital: 22000, revenue: 33000, staff: 430, founded: '2006-12', disc: 9.8, sd: 2.5,
      quals: ['建筑工程施工总承包一级', '市政公用工程施工总承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C09', name: '鲁班建设集团股份有限公司', short: '鲁班建设', pool: 'A', city: '济南', regCapital: 30000, revenue: 47000, staff: 590, founded: '2003-07', disc: 8.2, sd: 2.3,
      quals: ['建筑工程施工总承包一级', '市政公用工程施工总承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C10', name: '中原城建工程有限公司', short: '中原城建', pool: 'A', city: '郑州', regCapital: 15000, revenue: 21000, staff: 260, founded: '2009-02', disc: 10.2, sd: 2.9,
      quals: ['建筑工程施工总承包二级', '市政公用工程施工总承包二级', '安全生产许可证', '一级建造师（建筑工程）', 'ISO9001质量管理体系'] },
    { id: 'C11', name: '碧水环境科技有限公司', short: '碧水环境', pool: 'E', city: '杭州', regCapital: 16000, revenue: 28000, staff: 380, founded: '2008-05', disc: 9.1, sd: 2.4,
      quals: ['环保工程专业承包一级', '污染治理设施运营服务能力评价', '安全生产许可证', '一级建造师（市政公用工程）', 'ISO9001质量管理体系'] },
    { id: 'C12', name: '中环水务工程有限公司', short: '中环水务', pool: 'E', city: '南京', regCapital: 19000, revenue: 31000, staff: 410, founded: '2005-10', disc: 8.4, sd: 2.1,
      quals: ['环保工程专业承包二级', '污染治理设施运营服务能力评价', '安全生产许可证', '一级建造师（市政公用工程）', 'ISO9001质量管理体系'] },
    { id: 'C13', name: '绿源环保工程有限公司', short: '绿源环保', pool: 'E', city: '成都', regCapital: 8000, revenue: 12000, staff: 180, founded: '2012-03', disc: 12.1, sd: 3.6,
      quals: ['环保工程专业承包二级', '污染治理设施运营服务能力评价', '安全生产许可证', 'ISO9001质量管理体系'] },
    { id: 'C14', name: '万隆商贸有限公司', short: '万隆商贸', pool: 'B', city: '杭州', regCapital: 2000, revenue: 7600, staff: 62, founded: '2013-06', disc: 11.4, sd: 3.8,
      quals: ['ISO9001质量管理体系', '营业执照（一般纳税人）', '食品经营许可证'] },
    { id: 'C15', name: '佳诚供应链管理有限公司', short: '佳诚供应链', pool: 'B', city: '苏州', regCapital: 3000, revenue: 9800, staff: 88, founded: '2011-04', disc: 9.6, sd: 3.0,
      quals: ['ISO9001质量管理体系', '营业执照（一般纳税人）', '道路运输经营许可证'] },
    { id: 'C16', name: '博文教育装备有限公司', short: '博文教育', pool: 'B', city: '杭州', regCapital: 1500, revenue: 4200, staff: 45, founded: '2015-07', disc: 10.8, sd: 3.3,
      quals: ['ISO9001质量管理体系', '中小学教学仪器设备供应备案', '营业执照（一般纳税人）'] },
    { id: 'C17', name: '育才科教设备有限公司', short: '育才科教', pool: 'B', city: '南京', regCapital: 2400, revenue: 6100, staff: 58, founded: '2010-09', disc: 8.9, sd: 2.7,
      quals: ['ISO9001质量管理体系', '中小学教学仪器设备供应备案', '营业执照（一般纳税人）'] },
    { id: 'C18', name: '康泰医疗器械有限公司', short: '康泰医疗', pool: 'C', city: '杭州', regCapital: 1800, revenue: 5600, staff: 54, founded: '2012-01', disc: 10.4, sd: 3.2,
      quals: ['医疗器械经营许可证（第三类）', '第二类医疗器械经营备案凭证', '生产厂家授权书', 'ISO9001质量管理体系'] },
    { id: 'C19', name: '迈瑞康医疗科技有限公司', short: '迈瑞康', pool: 'C', city: '深圳', regCapital: 4200, revenue: 12800, staff: 96, founded: '2009-05', disc: 7.8, sd: 2.2,
      quals: ['医疗器械经营许可证（第三类）', '第二类医疗器械经营备案凭证', '生产厂家授权书', 'ISO9001质量管理体系'] },
    { id: 'C20', name: '华康医械集团股份有限公司', short: '华康医械', pool: 'C', city: '苏州', regCapital: 9000, revenue: 24000, staff: 210, founded: '2006-08', disc: 8.6, sd: 2.0,
      quals: ['医疗器械经营许可证（第三类）', '医疗器械生产许可证', '生产厂家授权书', 'ISO9001质量管理体系'] },
    { id: 'C21', name: '新锐医疗科技有限公司', short: '新锐医疗', pool: 'C', city: '成都', regCapital: 1200, revenue: 3100, staff: 38, founded: '2017-02', disc: 13.2, sd: 4.1,
      quals: ['医疗器械经营许可证（第三类）', '第二类医疗器械经营备案凭证', '生产厂家授权书'] },
    { id: 'C22', name: '云启数字科技有限公司', short: '云启科技', pool: 'D', city: '杭州', regCapital: 2600, revenue: 7400, staff: 132, founded: '2014-11', disc: 11.2, sd: 3.4,
      quals: ['ISO27001信息安全管理体系', 'CMMI3级认证', '软件企业认定证书', '计算机信息系统集成资质'] },
    { id: 'C23', name: '智联信息技术有限公司', short: '智联信息', pool: 'D', city: '南京', regCapital: 5000, revenue: 13600, staff: 260, founded: '2010-03', disc: 8.8, sd: 2.5,
      quals: ['ISO27001信息安全管理体系', 'CMMI3级认证', '软件企业认定证书', '计算机信息系统集成资质'] },
    { id: 'C24', name: '中科软数（杭州）有限公司', short: '中科软数', pool: 'D', city: '杭州', regCapital: 8000, revenue: 22000, staff: 420, founded: '2008-06', disc: 7.4, sd: 2.1,
      quals: ['ISO27001信息安全管理体系', 'CMMI5级认证', '软件企业认定证书', '计算机信息系统集成资质'] },
    { id: 'C25', name: '天穹数据服务有限公司', short: '天穹数据', pool: 'D', city: '成都', regCapital: 1600, revenue: 4300, staff: 84, founded: '2016-04', disc: 12.8, sd: 3.9,
      quals: ['ISO27001信息安全管理体系', '软件企业认定证书'] },
    { id: 'C26', name: '杭州鑫和建筑劳务有限公司', short: '鑫和劳务', pool: 'A', city: '杭州', regCapital: 600, revenue: 900, staff: 46, founded: '2018-05', disc: 16.4, sd: 4.8,
      quals: ['建筑工程施工总承包三级', '安全生产许可证'] },
    { id: 'C27', name: '江南建设有限公司', short: '江南建设', pool: 'A', city: '绍兴', regCapital: 3600, revenue: 3600, staff: 92, founded: '2013-10', disc: 14.2, sd: 4.2,
      quals: ['建筑工程施工总承包三级', '市政公用工程施工总承包三级', '安全生产许可证', '二级建造师（建筑工程）'] },
    { id: 'C28', name: '恒信商贸有限公司', short: '恒信商贸', pool: 'B', city: '郑州', regCapital: 1800, revenue: 5200, staff: 51, founded: '2012-07', disc: 12.6, sd: 4.0,
      quals: ['ISO9001质量管理体系', '营业执照（一般纳税人）'] },
    { id: 'C29', name: '众合供应链有限公司', short: '众合供应链', pool: 'B', city: '广州', regCapital: 2200, revenue: 6900, staff: 70, founded: '2011-12', disc: 10.1, sd: 3.1,
      quals: ['ISO9001质量管理体系', '营业执照（一般纳税人）', '食品经营许可证'] },
    { id: 'C30', name: '华文教学设备有限公司', short: '华文教设', pool: 'B', city: '成都', regCapital: 1100, revenue: 2800, staff: 34, founded: '2016-08', disc: 13.5, sd: 4.3,
      quals: ['ISO9001质量管理体系', '中小学教学仪器设备供应备案'] },
    { id: 'C31', name: '天工仪器设备有限公司', short: '天工仪器', pool: 'B', city: '济南', regCapital: 2900, revenue: 8200, staff: 76, founded: '2009-02', disc: 9.2, sd: 2.8,
      quals: ['ISO9001质量管理体系', '中小学教学仪器设备供应备案', '营业执照（一般纳税人）'] },
    { id: 'C32', name: '绿洲环保工程有限公司', short: '绿洲环保', pool: 'E', city: '广州', regCapital: 6800, revenue: 11400, staff: 168, founded: '2011-06', disc: 10.6, sd: 3.0,
      quals: ['环保工程专业承包二级', '污染治理设施运营服务能力评价', '安全生产许可证', 'ISO9001质量管理体系'] }
  ];

  var CITY_PROV = {
    '杭州': '浙江省', '宁波': '浙江省', '绍兴': '浙江省', '温州': '浙江省',
    '南京': '江苏省', '苏州': '江苏省', '成都': '四川省', '济南': '山东省',
    '郑州': '河南省', '深圳': '广东省', '广州': '广东省'
  };
  COMPANIES.forEach(function (c) {
    c.awards = [];
    c.prov = CITY_PROV[c.city] || '';
    c.creditOk = c.id !== 'C26';
    c.contact = '联系人 ' + '张李王刘陈赵孙周吴郑'[ri(0, 9)] + '经理 · 0' + ri(571, 579) + ' ' + ri(1000, 9999) + ' ' + ri(1000, 9999);
  });

  var companyById = {};
  COMPANIES.forEach(function (c) { companyById[c.id] = c; });

  var POOLS = {
    A: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10', 'C26', 'C27'],
    E: ['C11', 'C12', 'C13', 'C32', 'C01', 'C03'],
    B: ['C14', 'C15', 'C28', 'C29'],
    EDU: ['C16', 'C17', 'C30', 'C31'],
    C: ['C18', 'C19', 'C20', 'C21'],
    D: ['C22', 'C23', 'C24', 'C25']
  };
  var POOL_BY_IND = {
    '工程建设': POOLS.A, '交通市政': POOLS.A, '乡村振兴': POOLS.A,
    '环保水务': POOLS.E, '政府采购': POOLS.B, '医疗器械': POOLS.C,
    '信息化软件': POOLS.D, '教育装备': POOLS.EDU
  };

  /* ---------------------------------------------------------- 采购方画像 */
  var buyers = {};

  function weightedPick(pool) {
    var items = pool.map(function (id) { return { id: id, w: Math.pow(companyById[id].revenue, 0.6) }; });
    var total = items.reduce(function (s, i) { return s + i.w; }, 0);
    var r = rnd() * total;
    for (var i = 0; i < items.length; i++) { r -= items[i].w; if (r <= 0) return items[i].id; }
    return items[items.length - 1].id;
  }

  function makeBuyer(name, county, industry, override) {
    if (buyers[name]) return buyers[name];
    var pool = POOL_BY_IND[industry];
    var share;
    if (override && override.topShare != null) share = override.topShare;
    else share = rnd() < 0.34 ? rf(0.58, 0.87) : rf(0.21, 0.53);
    var top = (override && override.topSupplier) || weightedPick(pool);
    var histAwards = (override && override.histAwards) || ri(7, 62);
    var avgDiscount = (override && override.avgDiscount) || round1(rf(4.2, 12.8));
    var payDelay = (override && override.payDelay) || ri(22, 215);
    var disputes = (override && override.disputes != null) ? override.disputes : ri(0, 12);
    var acceptDays = (override && override.acceptDays) || ri(18, 185);
    var b = {
      id: 'B' + (Object.keys(buyers).length + 1),
      name: name, county: county, industry: industry,
      topSupplier: top, topShare: round1(share * 100) / 100,
      histAwards: histAwards,
      contract3y: Math.round(histAwards * rf(600, 3200) / 10) * 10,
      avgDiscount: avgDiscount,
      payDelay: payDelay,
      disputes: disputes,
      disputeAmount: Math.round(disputes * rf(30, 420)),
      acceptDays: acceptDays,
      reviews: [
        { by: '某中标供应商 · 实名认证', stars: Math.max(1, Math.min(5, Math.round(5 - payDelay / 60))), text: payDelay > 120 ? '结算流程长，验收单据归档慢，回款周期普遍超过合同约定 2 个月以上，需预留资金成本。' : '对账清晰、按期付款，项目对接人响应较快。' },
        { by: '某落标供应商 · 实名认证', stars: Math.max(1, Math.min(5, Math.round(5 - share * 3))), text: share > 0.55 ? '同类项目多次参与，评审结果高度集中于同一家单位，建议谨慎投入标书成本。' : '竞争相对充分，评审过程规范，未发现明显排他条款。' }
      ]
    };
    buyers[name] = b;
    return b;
  }

  /* ---------------------------------------------------------- 需求模板 */
  function fmtWan(v) {
    if (v >= 10000) return round1(v / 10000) + ' 亿元';
    return Math.round(v) + ' 万元';
  }

  function buildReqs(industry, p) {
    var exp = p.budget > 3000 ? 3 : 2;
    if (industry === '工程建设') {
      return [
        { k: '资质', need: '具备建筑工程施工总承包二级及以上资质', match: ['建筑工程施工总承包特级', '建筑工程施工总承包一级', '建筑工程施工总承包二级'], c: 'c2' },
        { k: '资质', need: '持有有效的安全生产许可证', match: ['安全生产许可证'], c: 'c2' },
        { k: '业绩', need: '近 3 年承担同类工程业绩不少于 ' + exp + ' 项（单项合同额不低于 ' + Math.round(p.budget * 0.35) + ' 万元）', type: 'experience', min: exp, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 8000 万元', type: 'finance', min: 8000, c: 'c4' },
        { k: '人员', need: '拟派项目经理具备一级建造师（建筑工程）执业资格及安全生产考核 B 证', match: ['一级建造师（建筑工程）'], c: 'c5' },
        { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 15 人', type: 'staff', min: 15, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '交通市政') {
      return [
        { k: '资质', need: '具备市政公用工程施工总承包二级及以上资质', match: ['市政公用工程施工总承包一级', '市政公用工程施工总承包二级'], c: 'c2' },
        { k: '资质', need: '持有有效的安全生产许可证', match: ['安全生产许可证'], c: 'c2' },
        { k: '业绩', need: '近 3 年承担同类市政工程业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 6000 万元', type: 'finance', min: 6000, c: 'c4' },
        { k: '人员', need: '拟派项目经理具备一级建造师（市政公用工程）执业资格', match: ['一级建造师（市政公用工程）'], c: 'c5' },
        { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 20 人', type: 'staff', min: 20, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '乡村振兴') {
      return [
        { k: '资质', need: '具备建筑工程或市政公用工程施工总承包二级及以上资质', match: ['建筑工程施工总承包二级', '建筑工程施工总承包一级', '市政公用工程施工总承包二级', '市政公用工程施工总承包一级'], c: 'c2' },
        { k: '资质', need: '持有有效的安全生产许可证', match: ['安全生产许可证'], c: 'c2' },
        { k: '业绩', need: '近 3 年承担农业农村基础设施类业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 4000 万元', type: 'finance', min: 4000, c: 'c4' },
        { k: '人员', need: '拟派项目经理具备二级建造师及以上执业资格', match: ['二级建造师（建筑工程）', '一级建造师（建筑工程）'], c: 'c5' },
        { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 10 人', type: 'staff', min: 10, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '环保水务') {
      return [
        { k: '资质', need: '具备环保工程专业承包二级及以上资质', match: ['环保工程专业承包一级', '环保工程专业承包二级'], c: 'c2' },
        { k: '资质', need: '持有污染治理设施运营服务能力评价证书', match: ['污染治理设施运营服务能力评价'], c: 'c2' },
        { k: '业绩', need: '近 3 年承担污水处理或水环境治理业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 6000 万元', type: 'finance', min: 6000, c: 'c4' },
        { k: '人员', need: '拟派项目经理具备一级建造师（市政公用工程）执业资格', match: ['一级建造师（市政公用工程）'], c: 'c5' },
        { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 20 人', type: 'staff', min: 20, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '医疗器械') {
      return [
        { k: '资质', need: '具备第三类医疗器械经营许可证', match: ['医疗器械经营许可证（第三类）'], c: 'c2' },
        { k: '资质', need: '提供所投产品生产厂家针对本项目的授权书', match: ['生产厂家授权书'], c: 'c2' },
        { k: '业绩', need: '近 3 年同类医疗设备供货业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 1200 万元', type: 'finance', min: 1200, c: 'c4' },
        { k: '人员', need: '配备不少于 2 名经厂家培训认证的售后工程师', type: 'staff', min: 20, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '信息化软件') {
      return [
        { k: '资质', need: '具备 ISO27001 信息安全管理体系认证', match: ['ISO27001信息安全管理体系'], c: 'c2' },
        { k: '资质', need: '具备 CMMI3 级及以上软件能力成熟度认证', match: ['CMMI3级认证', 'CMMI5级认证'], c: 'c2' },
        { k: '业绩', need: '近 3 年同类平台建设业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 1800 万元', type: 'finance', min: 1800, c: 'c4' },
        { k: '人员', need: '拟投入项目团队不少于 12 人，含 1 名高级项目经理', type: 'staff', min: 12, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    if (industry === '教育装备') {
      return [
        { k: '资质', need: '具备 ISO9001 质量管理体系认证', match: ['ISO9001质量管理体系'], c: 'c2' },
        { k: '资质', need: '完成中小学教学仪器设备供应备案', match: ['中小学教学仪器设备供应备案'], c: 'c2' },
        { k: '业绩', need: '近 3 年同类教育装备供货业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
        { k: '财务', need: '近 3 年营业收入平均值不低于 800 万元', type: 'finance', min: 800, c: 'c4' },
        { k: '人员', need: '配备不少于 6 人的安装与售后团队', type: 'staff', min: 6, c: 'c5' },
        { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
      ];
    }
    // 政府采购
    return [
      { k: '资质', need: '具备 ISO9001 质量管理体系认证', match: ['ISO9001质量管理体系'], c: 'c2' },
      { k: '资质', need: '持有有效的行业经营许可证', match: ['食品经营许可证', '道路运输经营许可证'], c: 'c2' },
      { k: '业绩', need: '近 3 年同类政府采购项目业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
      { k: '财务', need: '近 3 年营业收入平均值不低于 1500 万元', type: 'finance', min: 1500, c: 'c4' },
      { k: '人员', need: '配备不少于 8 人的项目服务团队', type: 'staff', min: 8, c: 'c5' },
      { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
    ];
  }

  function buildClauses(p, reqs) {
    var qual = reqs.filter(function (r) { return r.k === '资质'; });
    var perf = reqs.filter(function (r) { return r.k === '业绩'; })[0];
    var fin = reqs.filter(function (r) { return r.k === '财务'; })[0];
    var ppl = reqs.filter(function (r) { return r.k === '人员' || r.k === '社保'; });
    var bond = Math.max(1, Math.round(p.budget * 0.02 / 10) * 10);
    return [
      { id: 'c1', no: '1.1', title: '招标公告 · 项目概况', page: 1,
        text: '项目名称：' + p.title + '；项目编号：' + p.code + '；采购预算：' + p.budget + ' 万元；招标人：' + p.buyerName + '；招标代理机构：' + p.agent + '。本项目资金来源已落实，已具备招标条件，现对该项目进行公开招标，欢迎符合条件的潜在投标人参加投标。' },
      { id: 'c2', no: '3.1', title: '投标人资格要求 · 资质条件', page: 2,
        text: '投标人须满足下列资格条件：' + qual.map(function (q, i) { return '（' + (i + 1) + '）' + q.need + '；'; }).join('') + '以上证书均须在有效期内，并提供加盖公章的扫描件。' },
      { id: 'c3', no: '3.2', title: '投标人资格要求 · 业绩条件', page: 2,
        text: '业绩要求：' + (perf ? perf.need : '近 3 年同类业绩不少于 2 项') + '。业绩证明材料须提供合同关键页（含合同金额、签订时间、双方盖章页）及对应的中标通知书或验收证明，否则不予认可。' },
      { id: 'c4', no: '3.3', title: '投标人资格要求 · 财务条件', page: 3,
        text: '财务要求：' + (fin ? fin.need : '财务状况良好') + '，须提供经审计的近 3 年度财务报表（含资产负债表、利润表、现金流量表）。成立不足 3 年的，提供自成立之日起的财务报表。' },
      { id: 'c5', no: '3.4', title: '投标人资格要求 · 人员及社保', page: 3,
        text: ppl.map(function (q) { return q.need + '。'; }).join('') + '上述人员须为投标人本单位在职员工，提供近 3 个月社保缴纳明细，且不得同时在其他在建项目任职。' },
      { id: 'c6', no: '5.2', title: '评标办法 · 价格分计算', page: 5,
        text: '本项目采用综合评分法，总分 100 分，其中价格分 40 分、技术分 45 分、商务分 15 分。评标基准价为所有通过初步评审投标人报价的算术平均值；投标报价每高于基准价 1% 扣 0.4 分，每低于基准价 1% 加 0.2 分，最多加 4 分。' },
      { id: 'c7', no: '5.4', title: '废标条款', page: 6,
        text: '投标文件有下列情形之一的，作废标处理：（1）未按招标文件要求提交投标保证金；（2）投标报价高于最高投标限价 ' + p.budget + ' 万元；（3）不满足第三章投标人资格要求中任一条款；（4）投标文件未按招标文件规定签字盖章；（5）经查实存在提供虚假材料谋取中标的情形。' },
      { id: 'c8', no: '12', title: '投标人须知前附表 · 投标保证金', page: 1,
        text: '投标保证金金额 ' + bond + ' 万元，形式为电子保函或银行转账，须于 ' + addDays(p.deadline, -2) + ' 17:00 前到账，逾期视为未提交投标保证金。未中标人的保证金将在中标通知书发出后 5 个工作日内退还。' }
    ];
  }

  function buildDoc(p, reqs) {
    var d = p.reqs;
    return [
      '招标编号：' + p.code,
      '一、招标条件',
      '本招标项目 ' + p.title + ' 已由 ' + p.regionPath.split('').slice(0, 6).join('') + '发展和改革部门以相关文号批准建设，项目业主为 ' + p.buyerName + '，建设资金来自' + (p.budget > 2000 ? '财政资金' : '单位自筹') + '，出资比例 100%，招标人为 ' + p.buyerName + '。项目已具备招标条件，现对该项目进行公开招标。',
      '二、项目概况与招标范围',
      '项目位于' + p.regionPath + '，采购预算 ' + p.budget + ' 万元，本次招标范围包括本项目的' + (p.category === '工程' ? '施工、设备安装及缺陷责任期内的缺陷修复' : '货物供货、运输、安装调试及质保期服务') + '。计划工期/服务期 ' + (p.category === '工程' ? ri(120, 360) : ri(30, 120)) + ' 日历天。',
      '三、投标人资格要求',
      d.map(function (r) { return '（' + r.k + '）' + r.need + '。'; }).join(''),
      '四、招标文件的获取',
      '凡有意参加投标者，请于 ' + p.publishDate + ' 至 ' + addDays(p.publishDate, 5) + ' 登录本省公共资源交易平台下载电子招标文件，逾期不再受理。',
      '五、投标文件的递交',
      '投标文件递交截止时间为 ' + p.deadline + ' 09:30，地点为' + p.regionPath.split('')[0] + '公共资源交易中心开标室。逾期送达或者未送达指定地点的投标文件，招标人不予受理。',
      '六、发布公告的媒介',
      '本次招标公告同时在' + p.province + '公共资源交易服务平台、中国招标投标公共服务平台发布。'
    ];
  }

  /* ---------------------------------------------------------- 项目生成 */
  var projects = [];
  var bids = [];
  var seqByProvYear = {};

  function nextCode(p) {
    var y = p.publishDate.slice(0, 4);
    var key = p.province + y;
    seqByProvYear[key] = (seqByProvYear[key] || 0) + 1;
    return (PROV_ABBR[p.province] || 'CN') + '-' + p.publishDate.slice(5, 7) + y.slice(2) + '-' + ('000' + seqByProvYear[key]).slice(-4);
  }

  function makeProject(cfg) {
    var region = regionById[cfg.regionId];
    var p = {
      id: cfg.id,
      title: cfg.title,
      industry: cfg.industry,
      regionId: region.id,
      province: region.path[0],
      city: region.path[1],
      county: region.path[2],
      town: region.path[3] || '',
      regionPath: region.fullName,
      budget: cfg.budget,
      category: cfg.category || '工程',
      buyerName: cfg.buyerName,
      agent: cfg.agent || pick(AGENTS),
      publishDate: cfg.publishDate,
      deadline: cfg.deadline,
      source: cfg.source || '省公共资源交易服务平台',
      tags: cfg.tags || [],
      views: ri(60, 4200),
      isHero: !!cfg.isHero,
      is_synthetic: true,
      source_url: '',
      collected_at: '',
      confidence: null
    };
    p.code = nextCode(p);
    p.reqs = buildReqs(p.industry, p);
    p.clauses = buildClauses(p, p.reqs);
    p.doc = buildDoc(p, p.reqs);
    p.buyer = buyers[p.buyerName];
    p.bidderIds = [];
    var left = Math.round((dp(p.deadline) - TODAY_TS) / DAY);
    p.daysLeft = left;
    projects.push(p);
    return p;
  }

  function newBuyerFor(p) {
    return makeBuyer(p.buyerName, p.county, p.industry);
  }

  /* ---------- 三个"样板标"：红 / 黄 / 绿 ---------- */
  var HERO1 = {
    id: 'P2026-0001', isHero: true, industry: '工程建设',
    title: '余杭区良渚街道社区卫生服务中心改扩建工程施工总承包',
    regionId: (LEAVES.filter(function (r) { return r.name === '良渚街道'; })[0] || {}).id,
    budget: 4200, category: '工程',
    buyerName: '余杭区良渚街道社区卫生服务中心',
    agent: '浙江天成工程咨询有限公司',
    publishDate: '2026-11-05', deadline: '2026-11-26',
    source: '浙江政府采购网 · 区县分站',
    tags: ['重点关注', '基层医疗', '四级下沉']
  };
  var HERO2 = {
    id: 'P2026-0002', isHero: true, industry: '工程建设',
    title: '余杭区瓶窑镇 2026 年老旧小区改造提升工程（二期）',
    regionId: (LEAVES.filter(function (r) { return r.name === '瓶窑镇'; })[0] || {}).id,
    budget: 2860, category: '工程',
    buyerName: '余杭区瓶窑镇人民政府',
    agent: '中招国际招标有限公司',
    publishDate: '2026-11-10', deadline: '2026-11-30',
    source: '浙江政府采购网 · 区县分站',
    tags: ['竞争激烈', '城镇更新']
  };
  var HERO3 = {
    id: 'P2026-0003', isHero: true, industry: '工程建设',
    title: '建德市乾潭镇便民服务中心装修改造及配套设施工程',
    regionId: (LEAVES.filter(function (r) { return r.name === '乾潭镇'; })[0] || {}).id,
    budget: 680, category: '工程',
    buyerName: '建德市乾潭镇人民政府',
    agent: '江苏建科工程咨询有限公司',
    publishDate: '2026-11-30', deadline: '2026-12-22',
    source: '浙江政府采购网 · 区县分站',
    tags: ['高潜机会', '新拓采购方']
  };

  // 采购方画像（与样板标一一对应）
  makeBuyer(HERO1.buyerName, '余杭区', '工程建设', { topShare: 0.86, topSupplier: 'C01', histAwards: 41, avgDiscount: 6.4, payDelay: 186, disputes: 9, acceptDays: 154 });
  makeBuyer(HERO2.buyerName, '余杭区', '工程建设', { topShare: 0.31, topSupplier: 'C04', histAwards: 27, avgDiscount: 9.8, payDelay: 74, disputes: 2, acceptDays: 62 });
  makeBuyer(HERO3.buyerName, '建德市', '工程建设', { topShare: 0.18, topSupplier: 'C07', histAwards: 6, avgDiscount: 8.2, payDelay: 41, disputes: 0, acceptDays: 33 });

  var p1 = makeProject(HERO1);
  var p2 = makeProject(HERO2);
  var p3 = makeProject(HERO3);

  // 样板标资格条件微调（用于演示 AI 自测表标红）
  p1.reqs = p1.reqs.filter(function (r) { return r.k !== '社保'; });
  p1.clauses = buildClauses(p1, p1.reqs);
  p1.doc = buildDoc(p1, p1.reqs);

  p3.reqs = [
    { k: '资质', need: '具备建筑工程施工总承包二级及以上资质', match: ['建筑工程施工总承包特级', '建筑工程施工总承包一级', '建筑工程施工总承包二级'], c: 'c2' },
    { k: '资质', need: '持有有效的安全生产许可证', match: ['安全生产许可证'], c: 'c2' },
    { k: '业绩', need: '近 3 年承担同类装修改造业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
    { k: '财务', need: '近 3 年营业收入平均值不低于 3000 万元', type: 'finance', min: 3000, c: 'c4' },
    { k: '人员', need: '拟派项目经理具备二级建造师及以上执业资格', match: ['二级建造师（建筑工程）', '一级建造师（建筑工程）'], c: 'c5' },
    { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 10 人', type: 'staff', min: 10, c: 'c5' },
    { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
  ];
  p3.clauses = buildClauses(p3, p3.reqs);
  p3.doc = buildDoc(p3, p3.reqs);

  p2.reqs = [
    { k: '资质', need: '具备建筑工程施工总承包二级及以上资质', match: ['建筑工程施工总承包特级', '建筑工程施工总承包一级', '建筑工程施工总承包二级'], c: 'c2' },
    { k: '资质', need: '持有有效的安全生产许可证', match: ['安全生产许可证'], c: 'c2' },
    { k: '业绩', need: '近 3 年承担老旧小区改造或同类工程业绩不少于 2 项', type: 'experience', min: 2, c: 'c3' },
    { k: '财务', need: '近 3 年营业收入平均值不低于 5000 万元', type: 'finance', min: 5000, c: 'c4' },
    { k: '人员', need: '拟派项目经理具备二级建造师及以上执业资格', match: ['二级建造师（建筑工程）', '一级建造师（建筑工程）'], c: 'c5' },
    { k: '社保', need: '拟投入项目班子近 3 个月社保缴纳人数不少于 10 人', type: 'staff', min: 10, c: 'c5' },
    { k: '信用', need: '未被列入失信被执行人、重大税收违法失信主体名单', type: 'credit', c: 'c7' }
  ];
  p2.clauses = buildClauses(p2, p2.reqs);
  p2.doc = buildDoc(p2, p2.reqs);

  /* ---------- 批量历史标讯 ---------- */
  var INDUSTRY_PLAN = [['工程建设', 33], ['交通市政', 16], ['乡村振兴', 16], ['环保水务', 18], ['政府采购', 18], ['医疗器械', 20], ['信息化软件', 18], ['教育装备', 14]];
  var queue = [];
  INDUSTRY_PLAN.forEach(function (pair) { for (var i = 0; i < pair[1]; i++) queue.push(pair[0]); });
  queue = shuffle(queue);

  var TARGET_INDS = ['工程建设', '交通市政', '乡村振兴'];

  queue.forEach(function (ind, i) {
    var leaf = pick(CORE_LEAVES);
    var range = BUDGET_RANGE[ind];
    var raw = rf(range[0], range[1]);
    var budget = raw >= 500 ? Math.round(raw / 10) * 10 : Math.round(raw);
    var org = pick(ORG_BY_IND[ind]);
    var county = leaf.path[2];
    var buyerName = county + org;
    var pub;
    if (i < 42) {
      pub = ds(new Date(dp('2026-10-01') + Math.floor(rnd() * 64) * DAY));
    } else {
      pub = ds(new Date(dp('2023-01-05') + Math.floor(rnd() * (dp('2026-09-25') - dp('2023-01-05')) / DAY) * DAY));
    }
    var dl = addDays(pub, ri(15, 28));
    var phrase = pick(TITLE_PHRASE[ind]);
    var title = (ind === '医疗器械' || ind === '政府采购' || ind === '教育装备' || ind === '信息化软件')
      ? county + org + phrase
      : (leaf.level >= 4 ? county + leaf.name : county) + phrase;
    var p = makeProject({
      id: 'P2026-' + ('000' + (projects.length + 1)).slice(-4),
      industry: ind,
      title: title,
      regionId: leaf.id,
      budget: budget,
      category: (ind === '政府采购' || ind === '医疗器械' || ind === '教育装备') ? '货物' : (ind === '信息化软件' ? '服务' : '工程'),
      buyerName: buyerName,
      publishDate: pub,
      deadline: dl,
      tags: []
    });
    if (!p.buyer) p.buyer = newBuyerFor(p);
    bidFor(p, ri(3, 6));
  });

  /* ---------- 投标名单 ---------- */
  function bidFor(p, bidders, noTarget) {
    // 未开标项目不产生投标名单：报价与结果只有在开标后才会公示
    if (p.daysLeft >= 0) { p.bidderIds = []; return; }
    var pool = POOL_BY_IND[p.industry].filter(function (id) { return !(noTarget && id === 'C05'); });
    var n = Math.min(bidders, pool.length);
    // 本地企业优先入场（同省企业占多数，符合真实投标结构）
    var local = shuffle(pool.filter(function (id) { return companyById[id].prov === p.province; }));
    var other = shuffle(pool.filter(function (id) { return companyById[id].prov !== p.province; }));
    var list = [];
    while (list.length < n) {
      var wantLocal = list.length < Math.ceil(n * 0.65) && local.length;
      var src = wantLocal ? local : (other.length ? other : local);
      if (!src.length) break;
      list.push(src.pop());
    }

    // 采购方偏好供应商必须入场
    var pref = p.buyer && p.buyer.topSupplier;
    if (noTarget && pref === 'C05') pref = pick(pool.filter(function (id) { return id !== 'C05'; }) || ['C01']);
    if (pref && pool.indexOf(pref) >= 0 && list.indexOf(pref) < 0) list[ri(0, list.length - 1)] = pref;

    // 目标企业（演示身份）按概率参投本地工程类项目
    var includeTarget = false;
    if (!noTarget && TARGET_INDS.indexOf(p.industry) >= 0 && list.indexOf('C05') < 0) {
      if (rnd() < 0.8) { list[ri(0, list.length - 1)] = 'C05'; includeTarget = true; }
    } else if (list.indexOf('C05') >= 0) includeTarget = true;

    var rows = list.map(function (cid) {
      var c = companyById[cid];
      var disc = Math.max(1.5, c.disc + rf(-c.sd, c.sd));
      return {
        projectId: p.id, companyId: cid,
        discount: round1(disc),
        price: round1(p.budget * (1 - disc / 100)),
        consortium: rnd() < (c.revenue > 20000 ? 0.16 : 0.05),
        result: '未中标'
      };
    });

    rows.sort(function (a, b) { return a.price - b.price; });

    // 综合评分法：价格分 40 + 能力/技术分 60（体现"最低价未必中标"）
    var minP = rows[0].price, maxP = rows[rows.length - 1].price;
    rows.forEach(function (r) {
      var c = companyById[r.companyId];
      var priceScore = 40 * (1 - (r.price - minP) / ((maxP - minP) || 1) * 0.55);
      var cap = Math.min(1, c.revenue / 45000);
      var qualBonus = c.quals.join('|').indexOf('一级') >= 0 ? 1 : 0.15;
      r._score = priceScore + 60 * (cap * 0.55 + qualBonus * 0.45) + rf(-4, 4);
      // 本地小企业不在外省中标（保证画像与履约逻辑自洽）
      if (c.id === 'C05' && p.province !== '浙江省') r._score = -999;
    });
    var ranked = rows.slice().sort(function (a, b) { return b._score - a._score; });

    var winner = ranked[0];
    var prefRow = rows.filter(function (r) { return r.companyId === pref; })[0];
    var prefChance = p.buyer ? Math.min(0.93, p.buyer.topShare * 1.02) : 0.5;
    if (prefRow && rnd() < prefChance) winner = prefRow;
    else if (includeTarget && p.province === '浙江省' && rnd() < (p.industry === '工程建设' ? 0.5 : 0.3)) {
      var tRow = rows.filter(function (r) { return r.companyId === 'C05'; })[0];
      if (tRow) winner = tRow;
    }
    if (!winner) winner = ranked[0];
    if (winner.companyId === 'C05' && p.province !== '浙江省') winner = ranked[0];
    winner.result = '中标';

    // 陪跑 / 异常行为
    rows.forEach(function (r) {
      if (r === winner) return;
      var c = companyById[r.companyId];
      if (c.id === 'C26' && rnd() < 0.5) { r.result = '废标'; r.note = '资格文件未响应'; }
      else if (rnd() < 0.045) { r.result = '弃标'; r.note = '开标前书面放弃'; }
      else if (rnd() < 0.035) { r.result = '废标'; r.note = '未按格式签章'; }
    });

    p.bidderIds = rows.map(function (r) { return r.companyId; });
    rows.forEach(function (r) {
      bids.push(r);
      var c = companyById[r.companyId];
      if (r.result === '中标') c.awards.push({ projectId: p.id, amount: r.price, date: p.deadline, region: p.regionPath, industry: p.industry });
    });
  }

  // 三个样板标手工编排投标名单（保证红/黄/绿三种结论可解释）
  function setBids(project, rows, winnerId) {
    project.bidderIds = rows.map(function (r) { return r.companyId; });
    rows.forEach(function (r) {
      bids.push({
        projectId: project.id,
        companyId: r.companyId,
        price: r.price,
        discount: round1((1 - r.price / project.budget) * 100),
        consortium: !!r.consortium,
        result: r.companyId === winnerId ? '中标' : (r.result || '未中标'),
        note: r.note || ''
      });
    });
  }

  setBids(p1, [
    { companyId: 'C01', price: 3863.0 },
    { companyId: 'C02', price: 4051.4, consortium: true },
    { companyId: 'C04', price: 4123.6 },
    { companyId: 'C05', price: 4180.2 },
    { companyId: 'C26', price: 4190.0, result: '废标', note: '资格文件未响应，缺少安全生产许可证' }
  ], 'C01');

  setBids(p2, [
    { companyId: 'C01', price: 2632.8 },
    { companyId: 'C03', price: 2668.9 },
    { companyId: 'C05', price: 2701.4 },
    { companyId: 'C04', price: 2723.6 },
    { companyId: 'C09', price: 2610.4 },
    { companyId: 'C27', price: 2789.2, consortium: true }
  ], 'C09');

  setBids(p3, [], null);

  /* ---------- 全国扩展标讯：让"全国"树下每个省级行政区都有可查询的标讯 ---------- */
  var NEW_PROVINCES = [];
  NEW_LEAVES.forEach(function (r) { if (NEW_PROVINCES.indexOf(r.path[0]) < 0) NEW_PROVINCES.push(r.path[0]); });
  var EXTRA_PLAN = [['工程建设', 72], ['交通市政', 34], ['乡村振兴', 42], ['环保水务', 38], ['政府采购', 32], ['医疗器械', 32], ['信息化软件', 32], ['教育装备', 18]];
  var q2 = [];
  EXTRA_PLAN.forEach(function (pair) { for (var i = 0; i < pair[1]; i++) q2.push(pair[0]); });
  q2 = shuffle(q2);

  var k2 = 0;
  NEW_PROVINCES.forEach(function (prov) {
    var leaves = NEW_LEAVES.filter(function (r) { return r.path[0] === prov; });
    for (var j = 0; j < 12 && k2 < q2.length; j++, k2++) {
      var ind = q2[k2];
      var leaf = pick(leaves);
      var range = BUDGET_RANGE[ind];
      var raw = rf(range[0], range[1]);
      var budget = raw >= 500 ? Math.round(raw / 10) * 10 : Math.round(raw);
      var org = pick(ORG_BY_IND[ind]);
      var county = leaf.path[2];
      var buyerName = county + org;
      var pub;
      if (k2 < 90) pub = ds(new Date(dp('2026-11-05') + Math.floor(rnd() * 30) * DAY));
      else pub = ds(new Date(dp('2023-03-01') + Math.floor(rnd() * (dp('2026-09-20') - dp('2023-03-01')) / DAY) * DAY));
      var dl = addDays(pub, ri(15, 28));
      var phrase = pick(TITLE_PHRASE[ind]);
      var title = (ind === '医疗器械' || ind === '政府采购' || ind === '教育装备' || ind === '信息化软件')
        ? county + org + phrase
        : (leaf.level >= 4 ? county + leaf.name : county) + phrase;
      var pe = makeProject({
        id: 'P2026-' + ('000' + (projects.length + 1)).slice(-4),
        industry: ind,
        title: title,
        regionId: leaf.id,
        budget: budget,
        category: (ind === '政府采购' || ind === '医疗器械' || ind === '教育装备') ? '货物' : (ind === '信息化软件' ? '服务' : '工程'),
        buyerName: buyerName,
        publishDate: pub,
        deadline: dl,
        tags: []
      });
      if (!pe.buyer) pe.buyer = newBuyerFor(pe);
      bidFor(pe, ri(3, 6), true);
    }
  });

  /* ---------- 覆盖补齐：让每个地级市、每个区县都有可检索的标讯 ---------- */
  (function coveragePass() {
    var countyOf = {};
    REGIONS.forEach(function (r) { if (r.level === 3) countyOf[r.id] = r; });
    var counts = {};
    projects.forEach(function (p) {
      var r = regionById[p.regionId];
      while (r && r.level > 3) r = regionById[r.parentId] || null;
      if (r) counts[r.id] = (counts[r.id] || 0) + 1;
    });
    var missing = Object.keys(countyOf).filter(function (id) { return !counts[id]; });

    var WEIGHTED = [];
    [['工程建设', 32], ['交通市政', 14], ['乡村振兴', 16], ['环保水务', 14], ['政府采购', 12], ['医疗器械', 6], ['信息化软件', 4], ['教育装备', 2]].forEach(function (pr) {
      for (var i = 0; i < pr[1]; i++) WEIGHTED.push(pr[0]);
    });

    missing.forEach(function (cid) {
      var node = countyOf[cid];
      var ind = pick(WEIGHTED);
      var range = BUDGET_RANGE[ind];
      var raw = rf(range[0], range[1]);
      var budget = raw >= 500 ? Math.round(raw / 10) * 10 : Math.round(raw);
      var org = pick(ORG_BY_IND[ind]);
      var county = node.path[2];
      var buyerName = county + org;
      var pub = rnd() < 0.22
        ? ds(new Date(dp('2026-10-20') + Math.floor(rnd() * 45) * DAY))
        : ds(new Date(dp('2023-02-01') + Math.floor(rnd() * (dp('2026-09-20') - dp('2023-02-01')) / DAY) * DAY));
      var dl = addDays(pub, ri(15, 28));
      var phrase = pick(TITLE_PHRASE[ind]);
      var title = (ind === '医疗器械' || ind === '政府采购' || ind === '教育装备' || ind === '信息化软件')
        ? county + org + phrase
        : county + phrase;
      var pc = makeProject({
        id: 'P2026-' + ('000' + (projects.length + 1)).slice(-4),
        industry: ind, title: title, regionId: node.id, budget: budget,
        category: (ind === '政府采购' || ind === '医疗器械' || ind === '教育装备') ? '货物' : (ind === '信息化软件' ? '服务' : '工程'),
        buyerName: buyerName, publishDate: pub, deadline: dl, tags: []
      });
      if (!pc.buyer) pc.buyer = newBuyerFor(pc);
      bidFor(pc, ri(3, 6), true);
    });
  })();

  // 保证演示身份在各年度都有可解释的中标记录（浙江本地）
  (function ensureTargetHistory() {
    ['2024', '2025', '2026'].forEach(function (y) {
      var wins = bids.filter(function (b) { return b.companyId === 'C05' && b.result === '中标' && projectById(b.projectId).deadline.slice(0, 4) === y; }).length;
      var losses = bids.filter(function (b) {
        var pp = projectById(b.projectId);
        return b.companyId === 'C05' && b.result !== '中标' && pp.province === '浙江省' && pp.deadline.slice(0, 4) === y;
      });
      while (wins < 3 && losses.length) {
        var b = losses.shift();
        var prev = bids.filter(function (x) { return x.projectId === b.projectId && x.result === '中标'; })[0];
        if (prev) prev.result = '未中标';
        b.result = '中标';
        wins++;
      }
    });
  })();

  // 重算中标记录
  COMPANIES.forEach(function (c) { c.awards = []; });
  bids.forEach(function (b) {
    if (b.result !== '中标') return;
    var p = projects.filter(function (x) { return x.id === b.projectId; })[0];
    var c = companyById[b.companyId];
    if (!p || !c) return;
    c.awards.push({ projectId: p.id, amount: b.price, date: p.deadline, region: p.regionPath, industry: p.industry });
  });
  COMPANIES.forEach(function (c) {
    c.awards.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  });

  /* ---------------------------------------------------------- 数据源：11 个招标平台聚合 + 多源去重 */
  var SOURCES = [
    { name: '全国公共资源交易平台', short: '公共资源', type: '官方' },
    { name: '中国政府采购网', short: '政采网', type: '官方' },
    { name: '中国招标投标公共服务平台', short: '公共服务', type: '官方' },
    { name: '中国招标投标网', short: '招投标网', type: '官方' },
    { name: '千里马招标网', short: '千里马', type: '聚合' },
    { name: '剑鱼标讯', short: '剑鱼', type: '聚合' },
    { name: '寻标宝（百度）', short: '寻标宝', type: '聚合' },
    { name: '乙方宝招标', short: '乙方宝', type: '聚合' },
    { name: '立达标讯', short: '立达', type: '聚合' },
    { name: '比地标讯网', short: '比地', type: '聚合' },
    { name: '采购与招标网', short: '采招网', type: '聚合' }
  ];

  var OFFICIAL_BY_IND = {
    '工程建设': '全国公共资源交易平台', '交通市政': '全国公共资源交易平台',
    '乡村振兴': '全国公共资源交易平台', '环保水务': '全国公共资源交易平台',
    '政府采购': '中国政府采购网', '教育装备': '中国政府采购网',
    '医疗器械': '中国招标投标公共服务平台', '信息化软件': '中国招标投标网'
  };
  var AGG_SOURCES = ['千里马招标网', '剑鱼标讯', '寻标宝（百度）', '乙方宝招标', '立达标讯', '比地标讯网', '采购与招标网'];

  // 若加载了《主流招标平台清单》，以清单为完整来源注册表
  if (typeof window !== 'undefined' && window.PLATFORMS && window.PLATFORMS.length) {
    var seenSrc = {};
    SOURCES = [];
    window.PLATFORMS.forEach(function (p) {
      if (seenSrc[p.name]) return;
      seenSrc[p.name] = 1;
      var s = p.name.replace(/官网$/, '').replace(/股份有限公司$/, '');
      SOURCES.push({ name: p.name, short: s.length > 10 ? s.slice(0, 10) : s, type: p.cat, url: p.url, org: p.org });
    });
    AGG_SOURCES = SOURCES.filter(function (s) {
      return s.name !== '全国公共资源交易平台' && s.name !== '中国政府采购网' &&
        s.name !== '中国招标投标公共服务平台' && s.name !== '中国招标投标网';
    }).map(function (s) { return s.name; });
  }

  function hash32(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  // 同一标段在多个平台重复发布时按"项目编号 + 标题"归一化去重，保留全部来源
  projects.forEach(function (p) {
    var seed = hash32(p.id + '|' + p.title + '|' + p.code);
    var primary = OFFICIAL_BY_IND[p.industry] || '全国公共资源交易平台';
    var extra = seed % 4;
    var picked = [primary];
    var pool = AGG_SOURCES.slice();
    for (var i = 0; i < extra && pool.length; i++) {
      var idx = hash32(seed + '#' + i) % pool.length;
      picked.push(pool[idx]);
      pool.splice(idx, 1);
    }
    p.sources = picked;
    p.source = primary;
    p.sourceCount = picked.length;
  });

  var sourceStats = SOURCES.map(function (s) {
    return {
      name: s.name, short: s.short, type: s.type,
      count: projects.filter(function (p) { return p.sources.indexOf(s.name) >= 0; }).length
    };
  });

  /* ---------------------------------------------------------- 财务与付款画像（近 5 年） */
  function h2(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  var finCache = {};
  function finOf(companyId) {
    if (finCache[companyId]) return finCache[companyId];
    var c = companyById[companyId];
    if (!c) return null;
    var base = c.revenue || 1200;
    var years = [2021, 2022, 2023, 2024, 2025];
    var big = base > 20000;
    var rows = years.map(function (y, i) {
      var h = h2(companyId + '|' + y);
      var growth = 0.76 + i * 0.06 + ((h % 1000) / 1000 - 0.5) * 0.1;
      var rev = i === 4 ? base : Math.round(base * growth);
      var margin = (big ? 0.052 : 0.03) + ((h >> 3) % 100) / 100 * 0.022;
      var np = Math.round(rev * margin);
      var assets = Math.round(rev * (0.92 + ((h >> 5) % 40) / 100));
      var liab = Math.round(assets * (0.46 + ((h >> 7) % 24) / 100));
      var ocf = Math.round(np * (0.45 + ((h >> 9) % 95) / 100));
      var ar = Math.round(rev * (0.11 + ((h >> 11) % 13) / 100));
      return { year: y, rev: rev, np: np, assets: assets, liab: liab, ocf: ocf, ar: ar };
    });
    var first = rows[0].rev, last = rows[rows.length - 1].rev;
    var cagr = Math.pow(last / first, 1 / 4) - 1;
    var avgMargin = rows.reduce(function (s, r) { return s + r.np / r.rev; }, 0) / rows.length;
    var lastRow = rows[rows.length - 1];
    var debtRatio = lastRow.liab / lastRow.assets;
    var cashRatio = lastRow.ocf / (lastRow.np || 1);
    var arDays = Math.round(lastRow.ar / lastRow.rev * 365);
    var npDown = rows.filter(function (r) { return r.np <= 0; }).length;
    var score = 50
      + Math.max(-25, Math.min(20, cagr * 150))
      + Math.max(-20, Math.min(20, (avgMargin - 0.03) * 400))
      + Math.max(-20, Math.min(15, (0.65 - debtRatio) * 80))
      + Math.max(-22, Math.min(15, (cashRatio - 0.8) * 25))
      + Math.max(-12, Math.min(10, (150 - arDays) / 10))
      - npDown * 5;
    score = Math.max(5, Math.min(98, Math.round(score)));
    if (cashRatio < 0) score = Math.min(score, 62);      // 经营现金流为负：评级封顶
    if (debtRatio > 0.8) score = Math.min(score, 55);    // 高杠杆：评级封顶
    var res = {
      rows: rows, cagr: cagr, avgMargin: avgMargin, debtRatio: debtRatio,
      cashRatio: cashRatio, arDays: arDays, score: score,
      risk: score >= 70 ? 'low' : score >= 45 ? 'mid' : 'high'
    };
    finCache[companyId] = res;
    return res;
  }

  var payCache = {};
  function payOf(buyerName) {
    if (payCache[buyerName]) return payCache[buyerName];
    var b = buyers[buyerName];
    if (!b) return null;
    if (b.unknown) return { unknown: true, score: 60, rows: [] };
    var years = [2021, 2022, 2023, 2024, 2025];
    var rows = years.map(function (y, i) {
      var h = h2(buyerName + '|' + y);
      var delay = Math.round(Math.max(10, b.payDelay * (0.75 + i * 0.07) + ((h % 60) - 30)));
      var timely = Math.max(5, Math.min(97, Math.round(100 - delay / 2.4 - ((h >> 4) % 12))));
      var disputes = Math.max(0, Math.round(b.disputes * (0.25 + i * 0.18) + ((h >> 6) % 3) - 1));
      return { year: y, delay: delay, timely: timely, disputes: disputes };
    });
    var avgDelay = rows.reduce(function (s, r) { return s + r.delay; }, 0) / rows.length;
    var trend = rows[4].delay - rows[0].delay;
    var score = 70 - (avgDelay - 45) / 2.4 - b.disputes * 1.6 + (trend < 0 ? 8 : -6);
    score = Math.max(5, Math.min(96, Math.round(score)));
    var res = {
      rows: rows, avgDelay: Math.round(avgDelay), trend: Math.round(trend), score: score,
      risk: score >= 65 ? 'low' : score >= 40 ? 'mid' : 'high'
    };
    payCache[buyerName] = res;
    return res;
  }

  function finSummary(companyId) {
    var f = finOf(companyId);
    if (!f) return '';
    var r0 = f.rows[0], r4 = f.rows[4];
    var trend = f.cagr > 0.08 ? '稳步增长' : f.cagr > 0 ? '低速增长' : '收缩';
    var out = '近 5 年营收由 ' + r0.rev + ' 万元变化到 ' + r4.rev + ' 万元，年复合增速 ' + (f.cagr * 100).toFixed(1) + '%（' + trend + '）；' +
      '平均净利率 ' + (f.avgMargin * 100).toFixed(1) + '%，最新资产负债率 ' + (f.debtRatio * 100).toFixed(0) + '%，' +
      '经营现金流/净利润 ' + f.cashRatio.toFixed(2) + '，应收账款周转约 ' + f.arDays + ' 天。';
    var flags = [];
    if (f.debtRatio > 0.7) flags.push('负债率偏高，垫资能力受限');
    if (f.cashRatio < 0) flags.push('经营现金流为负，利润未转化为现金');
    else if (f.cashRatio < 0.7) flags.push('利润的现金含量不足，回款压力可能传导到履约');
    if (f.arDays > 180) flags.push('应收周转偏慢，存在被甲方占款风险');
    if (f.cagr < 0) flags.push('营收连续收缩，需关注持续经营能力');
    out += flags.length ? '风险点：' + flags.join('；') + '。' : '整体财务结构稳健，未见明显风险信号。';
    return out;
  }

  function paySummary(buyerName) {
    var p = payOf(buyerName);
    if (!p) return '';
    if (p.unknown) return '该采购方为外部导入，暂无历史付款记录与财报数据。';
    var b = buyers[buyerName];
    var r0 = p.rows[0], r4 = p.rows[4];
    var out = '近 5 年平均付款周期 ' + p.avgDelay + ' 天（' + r0.year + ' 年 ' + r0.delay + ' 天 → ' + r4.year + ' 年 ' + r4.delay + ' 天，' +
      (p.trend > 5 ? '明显变慢' : p.trend < -5 ? '有所改善' : '基本持平') + '），准时付款率约 ' + r4.timely + '%；' +
      '涉买卖合同/建设工程施工合同纠纷被诉 ' + b.disputes + ' 件，标的合计 ' + b.disputeAmount + ' 万元。';
    if (p.score < 40) out += '结论：回款风险高，投标前应按垫资 6 个月以上测算资金成本。';
    else if (p.score < 65) out += '结论：回款存在拖期，报价中应计入资金占用成本。';
    else out += '结论：付款记录良好，回款风险可控。';
    return out;
  }

  /* ---------------------------------------------------------- 计算 API */
  var coBidCache = {};
  function key2(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

  function projectById(id) {
    for (var i = 0; i < projects.length; i++) if (projects[i].id === id) return projects[i];
    return null;
  }
  var pIndex = {};
  projects.forEach(function (p) { pIndex[p.id] = p; });

  function bidsOf(projectId) {
    return bids.filter(function (b) { return b.projectId === projectId; });
  }
  var bidHistCache = {};
  function bidHistory(companyId) {
    if (bidHistCache[companyId]) return bidHistCache[companyId];
    var r = bids.filter(function (b) { return b.companyId === companyId; });
    bidHistCache[companyId] = r;
    return r;
  }
  function awardsOf(companyId) {
    return companyById[companyId].awards.slice();
  }
  function awardCountIn(companyId, industry) {
    return companyById[companyId].awards.filter(function (a) { return a.industry === industry; }).length;
  }

  function overlap(a, b) {
    if (a === b) return { count: 0, projects: [], rate: 0 };
    var k = key2(a, b);
    if (coBidCache[k]) return coBidCache[k];
    var common = bids.filter(function (bid) {
      var p = pIndex[bid.projectId];
      return p && p.bidderIds.indexOf(a) >= 0 && p.bidderIds.indexOf(b) >= 0;
    }).map(function (b) { return pIndex[b.projectId]; });
    var seen = {}, uniq = [];
    common.forEach(function (p) { if (!seen[p.id]) { seen[p.id] = 1; uniq.push(p); } });
    var mine = bidHistory(a).length || 1;
    var res = {
      count: uniq.length,
      projects: uniq.sort(function (x, y) { return x.deadline < y.deadline ? 1 : -1; }),
      rate: uniq.length / mine
    };
    coBidCache[k] = res;
    return res;
  }

  var fpCacheInner = {};
  function fingerprint(companyId) {
    if (fpCacheInner[companyId]) return fpCacheInner[companyId];
    var _r = computeFingerprint(companyId);
    fpCacheInner[companyId] = _r;
    return _r;
  }

  function computeFingerprint(companyId) {
    var hist = bidHistory(companyId);
    if (!hist.length) return { n: 0, avgDisc: 0, minDisc: 0, maxDisc: 0, sd: 0, winRate: 0, consortiumRate: 0, abortRate: 0 };
    var n = hist.length;
    var ds_ = hist.map(function (b) { return b.discount; });
    var avg = ds_.reduce(function (s, v) { return s + v; }, 0) / n;
    var sd = Math.sqrt(ds_.reduce(function (s, v) { return s + (v - avg) * (v - avg); }, 0) / n);
    var wins = hist.filter(function (b) { return b.result === '中标'; }).length;
    var cons = hist.filter(function (b) { return b.consortium; }).length;
    var abort = hist.filter(function (b) { return b.result === '废标' || b.result === '弃标'; }).length;
    return {
      n: n,
      avgDisc: round1(avg),
      minDisc: round1(Math.min.apply(null, ds_)),
      maxDisc: round1(Math.max.apply(null, ds_)),
      sd: round1(sd),
      winRate: Math.round(wins / n * 100) / 100,
      consortiumRate: Math.round(cons / n * 100) / 100,
      abortRate: Math.round(abort / n * 100) / 100
    };
  }

  // 异常指数：频繁陪跑、废标弃标、零业绩却频繁投标
  function abnormalScore(companyId) {
    var fp = fingerprint(companyId);
    var awards = awardsOf(companyId).length;
    var s = 0;
    s += Math.min(45, fp.abortRate * 220);
    if (awards === 0 && fp.n >= 4) s += 35;
    else if (awards > 0 && fp.n / awards > 9) s += 18;
    s += Math.min(20, Math.max(0, fp.n - 12) * 0.8);
    return Math.max(6, Math.min(96, Math.round(s + 8)));
  }

  function checkQualification(project, companyId) {
    var c = companyById[companyId];
    var items = project.reqs.map(function (r) {
      var pass = false, note = '', actual = '';
      if (r.type === 'finance') {
        actual = '本企业近 3 年营业收入均值 ' + c.revenue + ' 万元';
        pass = c.revenue >= r.min;
        note = pass ? actual + '，满足 ≥ ' + r.min + ' 万元' : actual + '，低于门槛 ' + r.min + ' 万元';
      } else if (r.type === 'staff') {
        actual = '现有在职参保人员 ' + c.staff + ' 人';
        pass = c.staff >= r.min;
        note = pass ? actual + '，满足 ≥ ' + r.min + ' 人' : actual + '，低于门槛 ' + r.min + ' 人';
      } else if (r.type === 'experience') {
        var cnt = awardCountIn(companyId, project.industry);
        actual = '近 3 年' + project.industry + '类中标业绩 ' + cnt + ' 项';
        pass = cnt >= r.min;
        note = pass ? actual + '，满足 ≥ ' + r.min + ' 项' : actual + '，低于门槛 ' + r.min + ' 项';
      } else if (r.type === 'credit') {
        pass = c.creditOk;
        note = pass ? '未检索到失信被执行人、重大税收违法记录' : '存在失信被执行记录（1 条）';
      } else {
        var hit = (r.match || []).filter(function (m) { return c.quals.indexOf(m) >= 0; });
        pass = hit.length > 0;
        note = pass ? '已具备：' + hit[0] : '资质库中缺少该项证书，需联合体或补充授权';
      }
      return { k: r.k, need: r.need, pass: pass, note: note, clause: r.c };
    });
    return {
      items: items,
      passed: items.filter(function (i) { return i.pass; }).length,
      total: items.length
    };
  }

  function competitorsOf(project, companyId) {
    if (project.imported) return [];
    var pool = POOL_BY_IND[project.industry];
    return pool.filter(function (id) { return id !== companyId; }).map(function (id) {
      var c = companyById[id];
      var ov = overlap(id, companyId);
      var fp = fingerprint(id);
      var awardsInd = c.awards.filter(function (a) { return a.industry === project.industry; }).length;
      var awardByBuyer = c.awards.filter(function (a) { return a.projectId && pIndex[a.projectId] && pIndex[a.projectId].buyerName === project.buyerName; }).length;
      var score = ov.count * 3 + awardsInd * 0.8 + awardByBuyer * 6 + (fp.winRate || 0) * 12;
      return {
        id: id, company: c, overlap: ov.count, overlapProjects: ov.projects,
        winRate: fp.winRate, avgDisc: fp.avgDisc, discRange: [fp.minDisc, fp.maxDisc],
        awardsInd: awardsInd, awardByBuyer: awardByBuyer, score: score,
        abnormal: abnormalScore(id)
      };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  function goNoGo(project, companyId) {
    // —— 数据不足拒判（阶段 0）：真实公告缺少历史投标明细、采购方合同与供应商数据，不做胜率推演
    if (project.imported) {
      return {
        score: null, light: 'unknown', label: '数据不足，暂不判断', abstain: true,
        abstainReason: '该标段来自公开公告采集或用户导入：缺少历史投标明细、采购方合同与供应商数据，系统不输出胜率分、竞对预测与报价建议。',
        factors: [], comps: [], strongCount: 0,
        qual: checkQualification(project, companyId)
      };
    }
    var buyer = project.buyer;
    var factors = [];
    var score = 100;

    var share = buyer ? buyer.topShare : 0.3;
    if (share >= 0.7) {
      score -= 42;
      factors.push({ t: '采购方高度绑定单一供应商', d: -42, v: '近 3 年 ' + Math.round(share * 100) + '% 的合同额流向 ' + (companyById[buyer.topSupplier] || {}).short + '，本项目技术参数与其历史方案高度相似' });
    } else if (share >= 0.55) {
      score -= 26;
      factors.push({ t: '采购方存在明显偏好供应商', d: -26, v: 'Top1 供应商占近 3 年合同额 ' + Math.round(share * 100) + '%' });
    } else if (share >= 0.4) {
      score -= 12;
      factors.push({ t: '采购方供应商略有集中', d: -12, v: 'Top1 供应商占近 3 年合同额 ' + Math.round(share * 100) + '%' });
    } else {
      factors.push({ t: '采购方供应商结构分散', d: 0, v: 'Top1 供应商仅占 ' + Math.round(share * 100) + '%，无长期占位者' });
    }

    var comps = competitorsOf(project, companyId);
    var strong = comps.filter(function (c) { return c.overlap >= 8 && c.winRate >= 0.22; }).slice(0, 6);
    var bidderCount = project.bidderIds.length || 5;
    if (strong.length) {
      var pen = Math.min(28, strong.length * 7);
      score -= pen;
      factors.push({ t: '强关联竞争对手 ' + strong.length + ' 家', d: -pen, v: strong.slice(0, 3).map(function (c) { return c.company.short + '(重叠 ' + c.overlap + ' 次)'; }).join('、') });
    } else {
      factors.push({ t: '未识别到高重叠对手', d: 0, v: '历史投标名单中无反复同场企业' });
    }

    var q = checkQualification(project, companyId);
    var gaps = q.items.filter(function (i) { return !i.pass; });
    if (gaps.length) {
      var gpen = Math.min(33, gaps.length * 11);
      score -= gpen;
      factors.push({ t: '资格条件缺口 ' + gaps.length + ' 项', d: -gpen, v: gaps.map(function (g) { return g.k; }).join('、') + '（详见资格审查页）' });
    } else {
      factors.push({ t: '资格条件全部满足', d: 0, v: q.passed + '/' + q.total + ' 项通过，无需联合体补位' });
    }
    var pay = payOf(project.buyerName);
    if (pay && !pay.unknown) {
      var pd = Math.round((pay.score - 60) * 0.15);
      score += pd;
      factors.push({
        t: '采购方付款表现 ' + pay.score + ' 分', d: pd,
        v: '近 5 年平均付款周期 ' + pay.avgDelay + ' 天' + (pay.trend > 5 ? '，且逐年变慢' : pay.trend < -5 ? '，逐年改善' : '') + (pay.risk === 'high' ? '；回款风险高' : '')
      });
    }

    if (bidderCount >= 6) {
      score -= 5;
      factors.push({ t: '预计参投家数偏多', d: -5, v: '同区域同类标段平均 ' + bidderCount + ' 家参投，价格战概率高' });
    }

    var localAwards = awardsOf(companyId).filter(function (a) { return a.region.indexOf(project.province) === 0; }).length;
    if (localAwards === 0) {
      score -= 6;
      factors.push({ t: '本省履约记录空白', d: -6, v: '采购方评审时可能质疑本地化服务能力' });
    } else {
      factors.push({ t: '本省履约记录 ' + localAwards + ' 项', d: 0, v: '具备本地业绩支撑，履约可信度较好' });
    }

    var rounded = Math.round(score);
    var clamped = Math.max(8, Math.min(98, rounded));
    if (clamped !== rounded) {
      factors.push({ t: clamped > rounded ? '评分上限截断' : '评分下限保底', d: clamped - rounded, v: '胜负判定分数区间限定在 8–98 分' });
    }
    score = clamped;
    if (gaps.length && score >= 70) {
      // 存在资格缺口时不得直接给出"建议投标"，并把封顶动作显式记入因子，保证各项加减与总分可对账
      factors.push({ t: '资格缺口触发评级封顶', d: 68 - score, v: '存在资格缺口时最高只给"谨慎评估"，需联合体或补证' });
      score = 68;
    }
    var light = score >= 70 ? 'green' : (score >= 45 ? 'amber' : 'red');
    var label = light === 'green' ? '建议投标' : (light === 'amber' ? '谨慎评估' : '建议放弃');
    return { score: score, light: light, label: label, factors: factors, comps: comps, qual: q, strongCount: strong.length };
  }

  function quoteTiers(project) {
    if (project.imported) return null;
    var buyer = project.buyer;
    var base = buyer ? buyer.avgDiscount : 8;
    var comps = competitorsOf(project, 'C05').slice(0, 4);
    var compAvg = comps.length ? comps.reduce(function (s, c) { return s + (c.avgDisc || base); }, 0) / comps.length : base;
    var mid = round1((base * 0.6 + compAvg * 0.4));
    function mk(name, disc, note) {
      return { name: name, discount: round1(disc), price: round1(project.budget * (1 - disc / 100)), note: note };
    }
    return [
      mk('保守型', mid - 1.6, '贴近采购方历史均价，利润优先，胜率偏低'),
      mk('平衡型', mid, '与主要对手下浮率中枢持平，性价比最优'),
      mk('激进型', mid + 3.4, '压制价格型对手，需评估履约成本与低价风险')
    ];
  }

  function predictBidders(project, companyId) {
    if (project.imported) return [];
    var pool = POOL_BY_IND[project.industry];
    var buyerName = project.buyerName;
    var rows = pool.filter(function (id) { return id !== companyId; }).map(function (id) {
      var c = companyById[id];
      var ov = overlap(id, companyId);
      var buyerWins = c.awards.filter(function (a) { return pIndex[a.projectId] && pIndex[a.projectId].buyerName === buyerName; }).length;
      var indWins = c.awards.filter(function (a) { return a.industry === project.industry; }).length;
      var fp = fingerprint(id);
      var cap = Math.min(1, c.revenue / 45000);
      var localBonus = c.prov === project.province ? 0.12 : 0;
      var raw = 0.04 + ov.count * 0.014 + buyerWins * 0.16 + indWins * 0.01 + (fp.winRate || 0) * 0.85 + cap * 0.26 + localBonus;
      return {
        company: c, overlap: ov.count, buyerWins: buyerWins, indWins: indWins, raw: raw,
        predDisc: fp.avgDisc || c.disc,
        discRange: [fp.minDisc || c.disc - c.sd, fp.maxDisc || c.disc + c.sd]
      };
    }).sort(function (a, b) { return b.raw - a.raw; }).slice(0, 5);
    var maxRaw = rows.length ? rows[0].raw : 1;
    rows.forEach(function (r) { r.prob = Math.min(0.88, Math.max(0.06, r.raw / maxRaw * 0.88)); });
    return rows;
  }

  function buyerAwards(buyerName) {
    return bids.filter(function (b) {
      var p = pIndex[b.projectId];
      return p && p.buyerName === buyerName && b.result === '中标';
    }).map(function (b) { return { bid: b, project: pIndex[b.projectId] }; })
      .sort(function (x, y) { return x.project.deadline < y.project.deadline ? 1 : -1; });
  }

  function stats() {
    var covered = {};
    projects.forEach(function (p) { covered[p.regionId] = 1; });
    return {
      total: projects.length,
      recent30: projects.filter(function (p) { return dp(p.publishDate) >= TODAY_TS - 30 * DAY; }).length,
      upcoming7: projects.filter(function (p) { return p.daysLeft >= 0 && p.daysLeft <= 7; }).length,
      counties: Object.keys(covered).length,
      regions: LEAVES.length,
      provinces: LEAVES.reduce(function (a, r) { if (a.indexOf(r.path[0]) < 0) a.push(r.path[0]); return a; }, []).length,
      sources: SOURCES.length,
      multiSource: projects.filter(function (p) { return p.sourceCount > 1; }).length,
      highRisk: projects.filter(function (p) { return p.buyer && p.buyer.topShare >= 0.7; }).length
    };
  }

  /* ---------------------------------------------------------- 外部标讯导入（真实数据接入通道） */
  var importSeq = 0;

  function normDate(v) {
    if (!v) return '';
    var s = String(v).trim().replace(/[年月]/g, '-').replace(/日/g, '').replace(/[\/.]/g, '-');
    var m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return '';
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  }

  function parseBudget(v) {
    if (v == null || v === '') return 0;
    var s = String(v).replace(/[,，\s]/g, '');
    var num = parseFloat(s.replace(/[^\d.]/g, ''));
    if (isNaN(num)) return 0;
    if (s.indexOf('亿') >= 0) return Math.round(num * 10000);
    if (s.indexOf('万') < 0 && s.indexOf('元') >= 0) return Math.max(1, Math.round(num / 10000));
    return Math.round(num);
  }

  var IND_KEYWORDS = [
    ['交通市政', ['道路', '市政', '公路', '桥梁', '管网', '交通', '停车']],
    ['乡村振兴', ['农田', '乡村', '农村', '饮水', '水利', '农业', '示范带']],
    ['环保水务', ['污水', '环保', '河道', '水环境', '供水', '垃圾', '黑臭']],
    ['医疗器械', ['医疗', '医院', '卫生', '设备', '彩超', '检验', '体检']],
    ['信息化软件', ['平台', '系统', '信息化', '数据', '智慧', '软件', '网络']],
    ['教育装备', ['教学', '教室', '课桌', '实训', '校园', '黑板']],
    ['工程建设', ['工程', '施工', '建设', '改造', '装修', '安装', '厂房']]
  ];

  function guessIndustry(text) {
    for (var i = 0; i < IND_KEYWORDS.length; i++) {
      var kws = IND_KEYWORDS[i][1];
      for (var j = 0; j < kws.length; j++) if (text.indexOf(kws[j]) >= 0) return IND_KEYWORDS[i][0];
    }
    return '政府采购';
  }

  function guessCategory(ind) {
    if (ind === '政府采购' || ind === '医疗器械' || ind === '教育装备') return '货物';
    if (ind === '信息化软件') return '服务';
    return '工程';
  }

  function ensureRegion(names) {
    var parent = regionById.R0;
    names.forEach(function (nm) {
      nm = String(nm || '').trim();
      if (!nm) return;
      var found = null;
      for (var j = 0; j < parent.children.length; j++) {
        var c = regionById[parent.children[j]];
        if (c.name === nm) { found = c; break; }
      }
      if (!found) {
        var path = parent.path.concat(nm);
        var r = {
          id: 'R' + (REGIONS.length + 1), name: nm, level: parent.level + 1,
          path: path, fullName: path.join(''), parentId: parent.id, children: []
        };
        REGIONS.push(r); regionById[r.id] = r; parent.children.push(r.id);
        found = r;
      }
      parent = found;
    });
    return parent;
  }

  /* 地区名归一：真实数据里常见「浙江省杭州市」「青年路504号」这类脏值，导入前先清洗 */
  var PROV_NODES = REGIONS.filter(function (r) { return r.level === 1; }).map(function (r) {
    return { full: r.name, short: r.name.replace(/(维吾尔|壮族|回族|特别行政区|自治区|省|市)/g, '') };
  }).filter(function (p) { return p.short.length >= 2; });

  var CITY_PROV = {};
  REGIONS.forEach(function (r) { if (r.level === 2) CITY_PROV[r.name] = r.path[0]; });
  var MUNI = { '北京市': 1, '天津市': 1, '上海市': 1, '重庆市': 1 };
  var CITY_RE = /^[\u4e00-\u9fa5]{2,9}(市|自治州|地区|盟)$/;
  var COUNTY_RE = /^[\u4e00-\u9fa5]{2,8}(区|县|市|旗)$/;

  function normalizeParts(parts) {
    var arr = parts.map(function (x) { return String(x == null ? '' : x).trim(); }).filter(Boolean);
    var prov = '';

    arr = arr.map(function (s) {
      if (!prov) {
        for (var i = 0; i < PROV_NODES.length; i++) {
          if (s.indexOf(PROV_NODES[i].full) === 0) { prov = PROV_NODES[i].full; return s.slice(prov.length).trim(); }
        }
        for (var j = 0; j < PROV_NODES.length; j++) {
          var q = PROV_NODES[j];
          if (q.short.length >= 2 && s.indexOf(q.short) === 0) { prov = q.full; return s.slice(q.short.length).trim(); }
        }
      }
      return s;
    }).filter(Boolean);

    // 二次清洗：已经在上级出现的省名，从后续每一段里剥掉（常见脏值「浙江省杭州市」）
    arr = arr.map(function (s) {
      PROV_NODES.forEach(function (p) {
        if (s.indexOf(p.full) === 0) s = s.slice(p.full.length).trim();
        else if (p.short.length >= 2 && s.indexOf(p.short) === 0) s = s.slice(p.short.length).trim();
      });
      return s;
    }).filter(Boolean);

    if (!prov) prov = (arr.length && CITY_PROV[arr[0]]) || '其他';

    var out = [prov];
    if (MUNI[prov]) out.push(prov);

    arr.forEach(function (s) {
      if (!s) return;
      if (out.length <= 1 && CITY_RE.test(s)) out.push(s);
      else if (out.length === 2 && COUNTY_RE.test(s)) out.push(s);
    });
    return out;
  }

  /**
   * 导入真实标讯
   * row: {title, code, buyer, budget, publishDate, deadline, province, city, county, town, region, industry, source}
   * 返回 {added, dup, bad}
   */
  function importProjects(rows) {
    var added = 0, dup = 0, bad = 0;
    var seen = {};
    projects.forEach(function (p) { seen[p.code ? (p.code + '|' + p.title) : ('T|' + p.title + '|' + (p.source || '') + '|' + (p.publishDate || ''))] = 1; });

    rows.forEach(function (row) {
      var title = String(row.title || '').trim();
      if (!title) { bad++; return; }
      var code = String(row.code || '').trim();
      // 无编号不编造编号：按「来源 + 标题 + 发布日期」生成去重键，并标记低置信度
      var key = code ? (code + '|' + title) : ('T|' + title + '|' + (row.source || '') + '|' + (row.publishDate || ''));
      if (seen[key]) { dup++; return; }
      seen[key] = 1;

      // 地区：优先 省/市/区县/乡镇 四列，其次"地区"整串拆分，最后做脏值归一
      var parts = [];
      if (row.province || row.city || row.county || row.town) {
        parts = [row.province, row.city, row.county, row.town];
      } else if (row.region) {
        parts = String(row.region).split(/[\/>，,、\s]+/);
      }
      parts = normalizeParts(parts);

      var region = ensureRegion(parts.length ? parts : ['其他', '未标注地区']);
      var province = region.path[0] || '其他';

      var industry = String(row.industry || '').trim();
      if (INDUSTRIES.indexOf(industry) < 0) industry = guessIndustry(title + (row.buyer || ''));

      // 缺失即置空：不随机补预算、不编发布日期、不推算开标时间
      var budget = parseBudget(row.budget);
      var pub = normDate(row.publishDate) || '';
      var dl = normDate(row.deadline) || '';

      var buyerName = String(row.buyer || '').trim();
      if (buyerName && !buyers[buyerName]) {
        buyers[buyerName] = {
          id: 'BX' + (Object.keys(buyers).length + 1), name: buyerName,
          county: region.path[2] || '', industry: industry,
          topSupplier: null, topShare: 0.34, histAwards: 0, contract3y: 0,
          avgDiscount: 8, payDelay: 60, disputes: 0, disputeAmount: 0,
          acceptDays: 45, reviews: [], unknown: true
        };
      }

      var p = {
        id: 'IMP-' + ('0000' + (++importSeq)).slice(-4),
        title: title, code: code, industry: industry,
        regionId: region.id, province: province,
        city: region.path[1] || '', county: region.path[2] || '', town: region.path[3] || '',
        regionPath: region.fullName,
        budget: budget, category: guessCategory(industry),
        buyerName: buyerName, agent: String(row.agent || '—'),
        buyer: buyerName ? buyers[buyerName] : null,
        publishDate: pub, deadline: dl,
        source: String(row.source || '用户导入'), sources: [String(row.source || '用户导入')], sourceCount: 1,
        tags: row.real ? ['真实抓取'] : ['外部导入'], views: 0, imported: true, real: !!row.real, bidderIds: [],
        url: row.url || '',
        is_synthetic: false,
        source_url: row.url || '',
        collected_at: row.collectedAt || row.collected_at || new Date().toISOString(),
        confidence: (code && pub && dl && budget) ? 'high' : (code && pub ? 'medium' : 'low'),
        code_missing: !code,
        budget_missing: !budget,
        deadline_missing: !dl,
        buyer_missing: !buyerName
      };
      p.daysLeft = dl ? Math.round((dp(p.deadline) - TODAY_TS) / DAY) : null;
      p.reqs = buildReqs(p.industry, p);
      p.clauses = buildClauses(p, p.reqs);

      projects.push(p);
      pIndex[p.id] = p;
      added++;
    });

    return { added: added, dup: dup, bad: bad };
  }

  /* ---------------------------------------------------------- 导出 */
  global.DB = {
    today: TODAY,
    regions: REGIONS,
    regionRoot: root,
    regionById: regionById,
    leaves: LEAVES,
    industries: INDUSTRIES,
    extraIndustries: EXTRA_INDUSTRIES,
    companies: COMPANIES,
    companyById: companyById,
    sources: SOURCES,
    sourceStats: sourceStats,
    projects: projects,
    projectById: projectById,
    bids: bids,
    bidsOf: bidsOf,
    buyers: buyers,
    pools: POOL_BY_IND,
    api: {
      awardsOf: awardsOf,
      awardCountIn: awardCountIn,
      bidHistory: bidHistory,
      overlap: overlap,
      fingerprint: fingerprint,
      abnormalScore: abnormalScore,
      checkQualification: checkQualification,
      competitorsOf: competitorsOf,
      goNoGo: goNoGo,
      quoteTiers: quoteTiers,
      predictBidders: predictBidders,
      buyerAwards: buyerAwards,
      finOf: finOf,
      payOf: payOf,
      finSummary: finSummary,
      paySummary: paySummary,
      stats: stats,
      importProjects: importProjects,
      ensureRegion: ensureRegion,
      guessIndustry: guessIndustry
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
