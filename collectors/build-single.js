#!/usr/bin/env node
/**
 * 打包成单文件网页：dist/标局.html（样式与脚本全部内联，双击即可打开，便于发送）
 *   node collectors/build-single.js
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

let html = read('index.html');

// 1) 内联 CSS
html = html.replace(/<link rel="stylesheet" href="([^"]+)" \/>/g, (m, href) => {
  const css = read(href.split('?')[0]);
  return '<style>\n' + css + '\n</style>';
});

// 1.5) 首页青绿山水背景图 → 内联为 data URI（单文件可离线查看）
if (html.indexOf('url(qinglv-hero.webp)') >= 0) {
  const heroB64 = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'assets/qinglv-hero.webp')).toString('base64');
  html = html.replace(/url\((['"]?)qinglv-hero\.webp\1\)/g, () => 'url(' + heroB64 + ')');
}

// 2) 内联 JS（保持顺序）
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const js = read(src.split('?')[0]);
  // 防止脚本里出现的 </script> 提前闭合
  return '<script>\n' + js.replace(/<\/script>/gi, '<\\/script>') + '\n</script>';
});

// 3) 返回图标改 base64 内联
const iconB64 = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets/back-arrow.png')).toString('base64');
html = html.replace(/src="assets\/back-arrow\.png"/g, 'src="' + iconB64 + '"');

// 3.5) 品牌图标改 data URI 内联
const logoB64 = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets/logo-gold.png')).toString('base64');
html = html.replace(/src="assets\/logo-gold\.png[^"]*"/g, () => 'src="' + logoB64 + '"');

// 4) 站点图标（favicon）改 base64 内联
const favPng = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets/favicon.png')).toString('base64');
const favIco = 'data:image/x-icon;base64,' + fs.readFileSync(path.join(root, 'assets/favicon.ico')).toString('base64');
html = html.replace(/href="assets\/favicon\.ico[^"]*"/g, 'href="' + favIco + '"');
html = html.replace(/href="assets\/favicon\.png[^"]*"/g, 'href="' + favPng + '"');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', '标局.html');
fs.writeFileSync(out, html, 'utf8');
console.log('单文件已生成：', out, round(fs.statSync(out).size));

function round(b) { return (b / 1024).toFixed(0) + ' KB'; }
