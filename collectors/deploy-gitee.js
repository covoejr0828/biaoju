#!/usr/bin/env node
/**
 * 一键发布到码云（Gitee）：创建公开仓库 → 逐个上传源码 → 提示去开启「码云页面」
 *
 * 需要：码云私人令牌（设置 → 安全设置 → 私人令牌 → 生成新令牌，权限勾选 projects）
 * 用法：
 *   node collectors/deploy-gitee.js --token 你的令牌 --repo biaoju
 *
 * 说明：码云的开放接口没有「开启页面」的接口，脚本上传完成后，
 *      需要你去仓库的「服务 → 码云页面」手动点一次「部署」。
 */

const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    args[k] = v;
  }
}

const TOKEN = args.token || process.env.GITEE_TOKEN;
const REPO = args.repo || 'biaoju';
const DESC = args.desc || '标局 · 智能招投标决策与竞争情报推演平台（网页原型）';
const BRANCH = args.branch || 'master';
const ROOT = path.resolve(__dirname, '..');
const API = 'https://gitee.com/api/v5';

if (!TOKEN) {
  console.error('缺少令牌：请用 --token 传入码云私人令牌');
  process.exit(1);
}

const INCLUDE = [
  'index.html', 'README.md', 'LICENSE',
  'assets/style.css', 'assets/app.js', 'assets/data.js', 'assets/regions-full.js',
  'assets/sources.js', 'assets/real-data.js', 'assets/back-arrow.png',
  'collectors/README.md', 'collectors/merge-real.js', 'collectors/deploy-github.js', 'collectors/deploy-gitee.js',
  '.github/workflows/update-tenders.yml', '实时更新.md', '发布到公网.md', '发布到码云.md',
  'collectors/ccgp.js', 'collectors/ccgp-city.js', 'collectors/hubei-xy.js',
  'collectors/to-js.js', 'collectors/build-regions.py', 'collectors/build-sources.py',
  'collectors/build-single.js', 'collectors/make-back-icon.py',
  'dist/标局.html'
];

function q(url) {
  return url + (url.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(TOKEN);
}

async function call(method, urlPath, body) {
  const res = await fetch(q(API + urlPath), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) {}
  if (!res.ok) {
    const err = new Error(`${method} ${urlPath} -> ${res.status} ${text.slice(0, 240)}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

(async () => {
  const me = await call('GET', '/user');
  const owner = me.login;
  console.log('已认证：', owner);

  // 1) 创建仓库（已存在则复用）
  let repo;
  try {
    repo = await call('POST', '/user/repos', {
      name: REPO, description: DESC, private: false, auto_init: true
    });
    console.log('仓库已创建：', repo.html_url);
    await new Promise(r => setTimeout(r, 1500));
  } catch (e) {
    repo = await call('GET', `/repos/${owner}/${REPO}`);
    console.log('仓库已存在，复用：', repo.html_url);
  }

  // 2) 逐个上传文件（码云接口一次只能提交一个文件）
  let ok = 0, fail = 0;
  for (const f of INCLUDE) {
    const abs = path.join(ROOT, f);
    if (!fs.existsSync(abs)) continue;
    const buf = fs.readFileSync(abs);
    const content = buf.toString('base64');
    const rel = f.replace(/\\/g, '/');
    const message = 'add ' + rel;
    try {
      let sha = null;
      try {
        const existing = await call('GET', `/repos/${owner}/${REPO}/contents/${encodeURI(rel)}?ref=${BRANCH}`);
        if (existing && existing.sha) sha = existing.sha;
      } catch (e) { /* 文件不存在 */ }

      if (sha) {
        await call('PUT', `/repos/${owner}/${REPO}/contents/${encodeURI(rel)}`, { content, sha, message, branch: BRANCH });
      } else {
        await call('POST', `/repos/${owner}/${REPO}/contents/${encodeURI(rel)}`, { content, message, branch: BRANCH });
      }
      ok++;
      console.log('  +', rel);
    } catch (e) {
      fail++;
      console.log('  ! 失败', rel, e.message.slice(0, 120));
    }
    await new Promise(r => setTimeout(r, 250));
  }

  console.log(`\n上传完成：成功 ${ok} 个，失败 ${fail} 个`);
  console.log('仓库地址：', repo.html_url);

  // 3) 简单探测页面地址（码云页面需要手动开启，这里只给答案）
  console.log('\n下一步（必须手动）：');
  console.log('  1. 打开仓库 → 顶部「服务」→「码云页面」');
  console.log('  2. 分支选 ' + BRANCH + '，部署目录留空（根目录），点「部署」');
  console.log('  3. 首次部署等待约 1 分钟后，访问：https://' + owner + '.gitee.io/' + REPO + '/');
  console.log('  注：码云页面要求账号完成实名认证，且仓库为公开。');
})();
