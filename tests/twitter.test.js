const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./helper');

const MODS = [
  'src/platform/browser.js', 'src/storage/preferences.js', 'src/core/arbiter.js',
  'src/core/resolver.js', 'src/core/downloader.js', 'src/adapters/registry.js',
  'src/adapters/twitter.js'
];
const X_LOCATION = { pathname: '/home', search: '', href: 'https://x.com/home', origin: 'https://x.com', hostname: 'x.com' };
const TWEET_ID = '2133257239809200507';
const BEST_MP4 = 'https://video.twimg.com/amplify_video/2133257202442051585/vid/avc1/590x1280/A9yAAN0VIEnaPYH0.mp4';
const TWEET_FIXTURE = {
  __typename: 'Tweet', id_str: TWEET_ID, text: '一条带原生视频的帖子',
  user: { profile_image_url_https: 'https://pbs.twimg.com/profile_images/1/a_normal.jpg' },
  mediaDetails: [{
    type: 'video', media_url_https: 'https://pbs.twimg.com/amplify_video_thumb/1/poster.jpg',
    video_info: { variants: [
      { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/amplify_video/1/pl/master.m3u8' },
      { bitrate: 2176000, content_type: 'video/mp4', url: BEST_MP4 },
      { bitrate: 632000, content_type: 'video/mp4', url: 'https://video.twimg.com/amplify_video/1/vid/low.mp4' },
      { bitrate: 99999999, content_type: 'video/mp4', url: 'https://evil.example/hijack.mp4' },
      { bitrate: 88888888, content_type: 'video/mp4', url: 'http://video.twimg.com/insecure.mp4' }
    ] }
  }]
};

function visibleTweetVideo() {
  const avatar = { getAttribute: (k) => k === 'src' ? 'https://pbs.twimg.com/profile_images/1/a_normal.jpg' : null };
  const text = { textContent: '当前推文标题' };
  const article = {
    querySelector(sel) {
      if (sel === '[data-testid="tweetText"]') return text;
      if (sel === '[data-testid="Tweet-User-Avatar"] img') return avatar;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === 'a[href*="/status/"]') return [
        { getAttribute: () => '/alice/status/2133257239809200507/analytics' },
        { getAttribute: () => '/alice/status/2133257239809200507' }
      ];
      if (sel === 'img[src*="pbs.twimg.com/media/"]') return [];
      return [];
    }
  };
  const video = {
    currentSrc: 'blob:https://x.com/abc', src: 'blob:https://x.com/abc', paused: false, ended: false, currentTime: 7,
    getAttribute(k) { return k === 'poster' ? 'https://pbs.twimg.com/amplify_video_thumb/1/poster.jpg?name=medium' : null; },
    closest(sel) { return sel === 'article' ? article : null; },
    querySelector() { return null; }
  };
  return { video, article };
}

test('X 首页时间线：从当前可见视频所属 article 取得推文 ID，而不是返回 x_时间戳 或全页乱配图', () => {
  const m = visibleTweetVideo();
  const DVD = load(MODS, {
    location: X_LOCATION,
    document: {
      querySelectorAll: () => [], querySelector: () => null, addEventListener() {},
      querySelector(sel) { return sel === '[data-testid="tweetText"]' ? m.article.querySelector(sel) : null; }
    }
  });
  DVD.dom.visibleVideo = () => m.video;
  const r = DVD.registry.get('twitter').resolveCurrent();
  assert.ok(r && r.chosen, '应识别到当前视频');
  assert.equal(r.platform, 'twitter');
  assert.equal(r.chosen.id, TWEET_ID, '首页 /home 没有路径 ID，必须从视频所在推文取 ID');
  assert.equal(r.chosen.via, 'video-tweet');
  assert.equal(r.title, '当前推文标题');
  assert.equal(r.resolved.video, '', 'blob: 不能冒充可下载直链');
  assert.equal(r.resolved.tweetId, TWEET_ID);
  assert.equal(r.resolved.type, 'video');
  assert.equal(r.resolved.cover, 'https://pbs.twimg.com/amplify_video_thumb/1/poster.jpg?name=medium');
  assert.match(r.resolved.author.avatar, /profile_images/);
});

test('X 详情页：路径 /status/ID 能识别视频，不依赖推文是否有文本或头像', () => {
  const location = Object.assign({}, X_LOCATION, { pathname: '/alice/status/' + TWEET_ID, href: 'https://x.com/alice/status/' + TWEET_ID });
  const video = { currentSrc: 'blob:https://x.com/def', src: 'blob:https://x.com/def', getAttribute: () => null, closest: () => null };
  const DVD = load(MODS, { location, document: { querySelectorAll: () => [], querySelector: () => null, addEventListener() {} } });
  DVD.dom.visibleVideo = () => video;
  const r = DVD.registry.get('twitter').resolveCurrent();
  assert.equal(r.chosen.id, TWEET_ID);
  assert.equal(r.chosen.via, 'url:status');
  assert.equal(r.resolved.type, 'video');
});

test('X 媒体选择：只接受 video.twimg.com 的 HTTPS 渐进式 MP4，并按码率选最高档', () => {
  const DVD = load(MODS, { location: X_LOCATION });
  const adapter = DVD.registry.get('twitter');
  const parsed = adapter.parseTweetResult(TWEET_FIXTURE, TWEET_ID);
  assert.equal(parsed.type, 'video');
  assert.equal(parsed.video, BEST_MP4, '应排除 HLS、恶意域名、HTTP 与低码率档');
  assert.equal(parsed.title, '一条带原生视频的帖子');
  assert.equal(parsed.author.avatar, 'https://pbs.twimg.com/profile_images/1/a_400x400.jpg');
  assert.equal(parsed.cover, 'https://pbs.twimg.com/amplify_video_thumb/1/poster.jpg');
  assert.equal(parsed.referer, 'https://x.com/');
});

test('X 解析结果严格校验 tweet ID 与媒体类型', () => {
  const DVD = load(MODS, { location: X_LOCATION });
  const adapter = DVD.registry.get('twitter');
  assert.equal(adapter.parseTweetResult(TWEET_FIXTURE, '999'), null, '返回别的推文必须拒绝');
  assert.equal(adapter.parseTweetResult({ __typename: 'TweetTombstone' }, TWEET_ID), null);
  assert.equal(adapter.parseTweetResult({ __typename: 'Tweet', id_str: TWEET_ID, mediaDetails: [{ type: 'video', video_info: { variants: [{ content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/a.m3u8' }] } }] }, TWEET_ID), null);
  const photos = adapter.parseTweetResult({ __typename: 'Tweet', id_str: TWEET_ID, text: 'pics', mediaDetails: [{ type: 'photo', media_url_https: 'https://pbs.twimg.com/media/a.jpg' }, { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/b.jpg' }] }, TWEET_ID);
  assert.equal(photos.type, 'image');
  assert.equal(photos.medias.length, 2);
  assert.equal(photos.medias[0].url, 'https://pbs.twimg.com/media/a.jpg?name=orig');
});

test('X fetchDetails：请求嵌入数据接口、检查 HTTP、成功结果缓存', async () => {
  const DVD = load(MODS, { location: X_LOCATION });
  const calls = [];
  DVD.platform.request = (opt) => { calls.push(opt); return Promise.resolve({ ok: true, status: 200, text: JSON.stringify(TWEET_FIXTURE) }); };
  const adapter = DVD.registry.get('twitter');
  const a = await adapter.fetchDetails({ itemId: TWEET_ID });
  const b = await adapter.fetchDetails({ itemId: TWEET_ID });
  assert.equal(a.video, BEST_MP4);
  assert.equal(b.video, BEST_MP4);
  assert.equal(calls.length, 1, '同一条推文只请求一次');
  assert.match(calls[0].url, /^https:\/\/cdn\.syndication\.twimg\.com\/tweet-result\?id=2133257239809200507/);
  assert.equal(calls[0].method, 'GET');
});

test('X 下载端到端（VM）：适配器异步取到 MP4 后，downloader 将其作为 media 交给保存层', async () => {
  const DVD = load(MODS, { location: X_LOCATION });
  DVD.platform.request = () => Promise.resolve({ ok: true, status: 200, text: JSON.stringify(TWEET_FIXTURE) });
  const saves = [];
  DVD.platform.saveBlob = (url, fn, referer) => { saves.push({ url, fn, referer }); return Promise.resolve(fn); };
  const res = await DVD.downloader.start({
    taskId: 'tweet-test', platform: 'twitter', itemId: TWEET_ID, awemeId: TWEET_ID,
    title: 'fallback title', selected: ['media'], resolved: { type: 'video', video: '', medias: [], referer: 'https://x.com/' }
  });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(saves.length, 1);
  assert.equal(saves[0].url, BEST_MP4);
  assert.match(saves[0].fn, /一条带原生视频的帖子_\d{14}\.mp4$/);
  assert.equal(saves[0].referer, 'https://x.com/');
});
