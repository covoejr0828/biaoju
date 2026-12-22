#!/usr/bin/env node
/**
 * 一键发布到 GitHub：创建仓库 → 上传源码 → 开启 GitHub Pages → 打印公网地址
 *
 * 需要：GitHub 个人访问令牌（Fine-grained token，勾选：
 *   Repository access: All repositories（或先手动建好仓库再选仅该仓库）
 *   Permissions: Contents = Read and write, Pages = Read and write, Administration = Read and write）
 *
 * 用法：
 *   set GITHUB_TOKEN=github_pat_xxxx
 *   node collectors/deploy-github.js --repo biaoju --desc "招投标决策与竞争情报推演平台（前端原型）"
 *
 * 也可以：node collectors/deploy-github.js --token github_pat_xxxx --repo biaoju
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

const TOKEN = args.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const REPO = args.repo || 'biaoju';
const DESC = args.desc || '标局 · 智能招投标决策与竞争情报推演平台（网页原型）';
const BRANCH = 'main';
const ROOT = path.resolve(__dirname, '..');

if (!TOKEN) {
  console.error('缺少令牌：请先设置环境变量 GITHUB_TOKEN，或用 --token 传入');
  process.exit(1);
}

const API = 'https://api.github.com';
const HEADERS = {
  'Authorization': 'Bearer ' + TOKEN,
  'Accept': 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'biaoju-deploy'
};

async function api(method, urlPath, body) {
  const res = await fetch(API + urlPath, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, HEADERS),
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) {}
  if (!res.ok) {
    const err = new Error(`${method} ${urlPath} -> ${res.status} ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

/* 需要上传的文件（相对路径），跳过体积大且无关的截图与原始 CSV */
const INCLUDE = [
  'index.html', 'README.md', 'LICENSE',
  'manifest.webmanifest', 'assets/style.css', 'assets/app.js', 'assets/data.js', 'assets/regions-full.js',
  'assets/sources.js', 'assets/real-data.js', 'assets/back-arrow.png',
  'assets/logo-gold.png', 'assets/favicon.ico', 'assets/favicon.png', 'assets/logo.svg', 'assets/logo-dark.svg', 'assets/logo-target.svg', 'assets/logo-letter.svg', 'assets/logo-v4.svg', 'assets/logo-v5.svg', 'assets/logo-v6.svg', 'assets/logo-v7.svg', 'assets/logo-v8.svg', 'assets/logo-v9.svg', 'assets/logo-512.png', 'assets/clause-data.js', 'assets/award-data.js', 'assets/amount-class.js', 'assets/qinglv-hero.webp', 'collectors/build-award-data.js', 'collectors/ggzy_bidders.js', 'collectors/ggzy_extract_llm.js', 'data/linked/ggzy_bidders_llm_v1.json', 'data/linked/ggzy_bidders_v1.json', 'collectors/build-clause-data.js', 'docs/CLAUSE_EVAL.md', 'docs/BRAND_ICON.md',
  'collectors/README.md', 'collectors/merge-real.js', 'collectors/deploy-github.js', 'collectors/deploy-gitee.js',
  '.github/workflows/update-tenders.yml', '实时更新.md', '发布到公网.md', '发布到码云.md',
  'collectors/ccgp.js', 'collectors/ccgp-city.js', 'collectors/hubei-xy.js',
  'collectors/to-js.js', 'collectors/build-regions.py', 'collectors/build-sources.py',
  'collectors/build-single.js', 'collectors/deploy-github.js', 'collectors/make-back-icon.py',
  'docs/STAGE0_REPORT.md', 'docs/STAGE_ROADMAP.md', 'docs/CLAIMS.md', 'docs/ASSET_INVENTORY.md',
  'docs/COMPLIANCE_CHECK.md', 'docs/DATA_DICT.md', 'docs/DATA_QUALITY.md', 'docs/ROUTE_DECISION.md',
  'tests/test_no_fabrication.js', 'tests/test_no_leakage.py', 'collectors/fetch_docs.js', 'docs/DOCS_COLLECTION.md', 'data/raw/docs_manifest.json',
  'docs/STAGE1_REPORT.md', 'docs/DATA_SCOPE.md', 'collectors/link_notices.js', 'algorithms/graph/build_graph.py',
  'algorithms/features/make_asof_snapshot.py',
  'docs/STAGE2_REPORT.md', 'experiments/clause/metrics.csv', 'algorithms/doc/parse_pdf.py', 'algorithms/doc/split_clauses.py',
  'algorithms/rules/dsl.py', 'algorithms/rules/extract_rules.py', 'tests/test_rule_dsl.py', 'experiments/clause/run_compare_full.py', 'docs/STAGE3_REPORT.md', 'experiments/split.py', 'experiments/split.json', 'algorithms/graph/features.py', 'experiments/features/graph_features_v1.json', 'collectors/parse_awards.js', 'data/linked/award_results_v1.json', 'experiments/clause/aggregate_full.py', 'experiments/clause/full_metrics.csv', 'experiments/clause/full_summary.json', 'docs/CLAUSE_EVAL_PLAN.md', 'docs/CLAUSE_EVAL.md', 'experiments/clause/make_gold.py', 'experiments/clause/evaluate_gold.py', 'experiments/clause/gold_metrics.csv', 'experiments/clause/gold_eval.json', 'experiments/clause/evaluate_scenarios.py', 'experiments/clause/scenario_metrics.json', 'data/gold/clauses_v1.json', 'experiments/clause/run_compare.py', 'experiments/clause/pilot_metrics.csv',
  'dist/标局.html'
];

(async () => {
  // 1) 我是谁
  const me = await api('GET', '/user');
  const owner = me.login;
  console.log('已认证：', owner);

  // 2) 创建仓库（已存在则复用）
  let repo;
  try {
    repo = await api('POST', '/user/repos', {
      name: REPO, description: DESC, private: false,
      has_issues: true, has_wiki: false, auto_init: false
    });
    console.log('仓库已创建：', repo.html_url);
  } catch (e) {
    if (e.status === 422) {
      repo = await api('GET', `/repos/${owner}/${REPO}`);
      console.log('仓库已存在，复用：', repo.html_url);
    } else throw e;
  }

  // 3) 收集文件并生成 blob
  const files = INCLUDE.filter(f => fs.existsSync(path.join(ROOT, f)));
  console.log('待上传文件：', files.length, '个');
  const tree = [];
  for (const f of files) {
    const buf = fs.readFileSync(path.join(ROOT, f));
    const blob = await api('POST', `/repos/${owner}/${REPO}/git/blobs`, {
      content: buf.toString('base64'), encoding: 'base64'
    });
    tree.push({ path: f.replace(/\\/g, '/'), mode: '100644', type: 'blob', sha: blob.sha });
    console.log('  +', f, (buf.length / 1024).toFixed(0) + 'KB');
  }

  // 4) 生成一次提交
  let baseTree = null, parent = null;
  try {
    const ref = await api('GET', `/repos/${owner}/${REPO}/git/ref/heads/${BRANCH}`);
    parent = ref.object.sha;
    const commit = await api('GET', `/repos/${owner}/${REPO}/git/commits/${parent}`);
    baseTree = commit.tree.sha;
  } catch (e) {
    if (e.status !== 409 && e.status !== 404) throw e;
    console.log('（空仓库，创建首次提交）');
  }

  let newTree;
  try {
    newTree = await api('POST', `/repos/${owner}/${REPO}/git/trees`, {
      tree,
      base_tree: baseTree || undefined
    });
  } catch (e) {
    // 令牌没有「Workflows（工作流程）」权限时，commit 里带 .github/workflows 会被拒。
    // 这里自动去掉工作流文件重试，并提示手动补。
    if (e.status === 403 && tree.some(t => t.path.indexOf('.github/workflows/') === 0)) {
      console.log('（令牌缺少「工作流程」权限，先跳过 .github/workflows 里的文件）');
      const filtered = tree.filter(t => t.path.indexOf('.github/workflows/') !== 0);
      newTree = await api('POST', `/repos/${owner}/${REPO}/git/trees`, {
        tree: filtered,
        base_tree: baseTree || undefined
      });
    } else {
      throw e;
    }
  }
  const newCommit = await api('POST', `/repos/${owner}/${REPO}/git/commits`, {
    message: args.message || 'init: 标局 · 智能招投标决策与竞争情报推演平台（网页原型）',
    tree: newTree.sha,
    parents: parent ? [parent] : []
  });
  if (parent) {
    await api('PATCH', `/repos/${owner}/${REPO}/git/refs/heads/${BRANCH}`, { sha: newCommit.sha, force: false });
  } else {
    await api('POST', `/repos/${owner}/${REPO}/git/refs`, { ref: `refs/heads/${BRANCH}`, sha: newCommit.sha });
  }
  console.log('已提交：', newCommit.html_url || newCommit.sha);

  // 5) 开启 GitHub Pages（从 main 根目录发布）
  try {
    await api('POST', `/repos/${owner}/${REPO}/pages`, {
      source: { branch: BRANCH, path: '/' },
      build_type: 'legacy'
    });
    console.log('GitHub Pages 已开启');
  } catch (e) {
    if (e.status === 409) {
      console.log('Pages 已开启过，跳过');
    } else {
      console.log('开启 Pages 失败（可能该账号需要网页端确认）：', e.message.slice(0, 160));
    }
  }

  // 6) 取公网地址
  let htmlUrl = `https://${owner}.github.io/${REPO}/`;
  try {
    await new Promise(r => setTimeout(r, 3000));
    const pages = await api('GET', `/repos/${owner}/${REPO}/pages`);
    htmlUrl = pages.html_url || htmlUrl;
  } catch (e) { /* 用兜底地址 */ }

  console.log('\n================ 发布完成 ================');
  console.log('仓库地址：', repo.html_url);
  console.log('公网访问：', htmlUrl);
  console.log('首次发布需要等 30-90 秒构建，之后刷新即可');
})();
