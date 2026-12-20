const c = require('../collectors/ccgp.js');

const listHtml = `
<ul class="ulst">
  <li><span>2026-12-04</span><a href="/cggg/dfgg/gkzb/202612/t20261204_27822412.htm" title="北京理工大学SDWAN设备采购公开招标公告">北京理工大学SDWAN设备采购公开招标公告</a></li>
  <li><a href="t20261203_27821001.htm">永城市刘河镇人民政府2026年农村公益事业重点村项目公开招标公告</a><span>2026-12-03</span></li>
  <li><a href="/cggg/dfgg/gkzb/202612/t20261204_27822433.htm">包头市应急管理局防汛减灾救灾设备采购招标公告</a><time>2026-12-04</time></li>
</ul>`;

const detailHtml = `
<div class="vF_detail_content">
  <p>采购人：桐庐县分水镇卫生院</p>
  <p>项目编号：HZTC-2026-018</p>
  <p>预算金额：860 万元</p>
  <p>行政区域：浙江省杭州市桐庐县</p>
  <p>开标时间：2026-12-18 09:30</p>
</div>`;

const items = c.parseList(listHtml);
console.log('items =', items.length);
items.forEach(i => console.log('  ', i.title, '|', i.date, '|', i.url));

const d = c.parseDetail(detailHtml);
console.log('detail =', d);
console.log('split1 =', c.splitRegion(d.region));
console.log('split2 =', c.splitRegion('江苏省苏州市昆山市'));
console.log('ind =', c.guessIndustry('某某县人民医院医疗设备采购项目'), '/', c.guessIndustry('农村生活污水治理工程'), '/', c.guessIndustry('智慧城市运行管理平台建设项目'));
