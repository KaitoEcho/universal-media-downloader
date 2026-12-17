const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', 'dist', 'universal-media-downloader.user.js');
const LEGACY_DIST = path.join(__dirname, '..', 'dist', 'douyin-video-downloader.user.js');
const EXT_DIR = path.join(__dirname, '..', 'dist', 'extension');

test('构建产物存在（Userscript 与独立扩展）', () => {
  assert.ok(fs.existsSync(DIST), '缺少 userscript 产物，请先运行 npm run build');
  assert.ok(fs.existsSync(LEGACY_DIST), '缺少旧文件名兼容副本');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'manifest.json')), '缺少 extension/manifest.json');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'background.js')), '缺少 extension/background.js');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'popup.html')), '缺少 extension/popup.html');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'popup.js')), '缺少 extension/popup.js');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'content.js')), '缺少 extension/content.js');
  assert.ok(fs.existsSync(path.join(EXT_DIR, 'icons', 'icon128.png')), '缺少 extension/icons/icon128.png');
});

test('独立扩展 manifest.json 为合法 MV3 且无外部依赖', () => {
  const m = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.equal(m.manifest_version, 3);
  assert.equal(m.version, pkg.version, 'manifest 版本必须由 package.json 构建同步');
  assert.equal(m.name, '通用媒体下载器');
  assert.ok(m.permissions.includes('downloads'));
  assert.ok(m.permissions.includes('storage'));
  assert.ok(m.permissions.includes('webRequest'));
  assert.ok(m.host_permissions.includes('<all_urls>'));
  assert.equal(m.background.service_worker, 'background.js');
  assert.equal(m.action.default_popup, 'popup.html');
});

test('userscript header 合法', () => {
  const s = fs.readFileSync(DIST, 'utf8');
  assert.match(s, /^\/\/ ==UserScript==/);
  assert.match(s, /@name\s+Universal Media Downloader/);
  assert.match(s, /@name:zh-CN\s+通用媒体下载器/);
  assert.match(s, /@match\s+https:\/\/www\.douyin\.com\/\*/);
  assert.match(s, /@grant\s+GM_download/);
  assert.match(s, /\/\/ ==\/UserScript==/);
});

test('模块按依赖顺序拼接', () => {
  const s = fs.readFileSync(DIST, 'utf8');
  const order = [
    'src/platform/browser.js',
    'src/storage/preferences.js',
    'src/core/arbiter.js',
    'src/core/resolver.js',
    'src/core/downloader.js',
    'src/adapters/registry.js',
    'src/adapters/douyin.js',
    'src/adapters/generic.js',
    'src/ui/panel.js',
    'src/userscript.js'
  ];
  let last = -1;
  for (const m of order) {
    const i = s.indexOf('/* ---- ' + m + ' ---- */');
    assert.ok(i > last, m + ' 顺序错误或缺失');
    last = i;
  }
});

test('产物中不含宿主私有依赖', () => {
  const s = fs.readFileSync(DIST, 'utf8');
  assert.equal(s.includes('__dySave'), false);
  assert.equal(s.includes('__dySetPrefs'), false);
  assert.equal(s.includes('__DY_PREFS'), false);
});

test('构建产物版本同步，并包含 X/Twitter 的 blob 修复路径', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  const user = fs.readFileSync(DIST, 'utf8');
  const content = fs.readFileSync(path.join(EXT_DIR, 'content.js'), 'utf8');
  assert.equal(fs.readFileSync(LEGACY_DIST, 'utf8'), user, '旧文件名副本必须与新 Userscript 字节一致');
  assert.match(user, new RegExp('// @version\\s+' + pkg.version.replace(/\./g, '\\.')));
  assert.match(content, new RegExp('window\\.DVD\\.VERSION\\s*=\\s*"' + pkg.version.replace(/\./g, '\\.') + '"'));
  assert.ok(fs.readFileSync(path.join(EXT_DIR, 'popup.html'), 'utf8').includes('>v' + pkg.version + '<'), 'popup 版本必须同步');
  for (const bundle of [user, content]) {
    assert.ok(bundle.includes('cdn.syndication.twimg.com/tweet-result'), '缺少 X 媒体解析入口');
    assert.ok(bundle.includes("closest('article')"), '缺少首页推文上下文定位');
    assert.ok(bundle.includes('video\\.twimg\\.com'), '缺少 X 视频 CDN 白名单');
    assert.ok(bundle.includes('adapter.fetchDetails'), '缺少异步媒体解析调用');
  }
});
