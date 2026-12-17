/* X / Twitter 适配器
 * X 的原生视频通过 MSE 播放，DOM 中只有 blob: 地址。先从当前可见视频所属
 * article/status URL 取作品 ID，再用 X 自己的嵌入界面数据接口换取合法的渐进式 MP4。
 */
(function (global) {
  'use strict';
  var DVD = global.DVD = global.DVD || {};
  var SYNDICATION = 'https://cdn.syndication.twimg.com/tweet-result';
  var cache = Object.create(null);

  function extractRouteId(pathname) {
    var m = String(pathname || '').match(/\/status\/(\d+)/);
    return m ? m[1] : '';
  }

  function extractIdFromHref(href) {
    var m = String(href || '').match(/(?:^|\/)status\/(\d+)(?:[/?#]|$)/);
    return m ? m[1] : '';
  }

  function articleOf(el) {
    if (!el || !el.closest) return null;
    return el.closest('article') || el.closest('[data-testid="cellInnerDiv"]');
  }

  function idFromArticle(article) {
    if (!article || !article.querySelectorAll) return '';
    var links = article.querySelectorAll('a[href*="/status/"]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (/\/(analytics|quotes|likes|retweets|photo|video)(\/|$)/.test(href)) continue;
      var id = extractIdFromHref(href);
      if (id) return id;
    }
    return '';
  }

  function tweetIdFor(el) {
    var fromArticle = idFromArticle(articleOf(el));
    if (fromArticle) return fromArticle;
    return extractRouteId(location.pathname);
  }

  function descOf(el) {
    var scope = articleOf(el);
    var t = (scope && scope.querySelector('[data-testid="tweetText"]')) ||
      document.querySelector('[data-testid="tweetText"]');
    if (t && t.textContent) return t.textContent.trim();
    return (DVD.dom && DVD.dom.meta('og:description')) || document.title || '';
  }

  function collectImages(scope) {
    var root = scope || document;
    var seen = Object.create(null);
    var imgs = [];
    var els = root.querySelectorAll('img[src*="pbs.twimg.com/media/"]');
    for (var i = 0; i < els.length; i++) {
      var u = els[i].getAttribute('src') || '';
      if (!u) continue;
      var hi = u.replace(/([?&])name=[^&]+/, '$1name=orig');
      if (seen[hi]) continue;
      seen[hi] = 1;
      imgs.push({ type: 'image', url: hi, index: imgs.length });
    }
    return imgs;
  }

  function resolveCurrent() {
    var bestEl = DVD.dom ? DVD.dom.visibleVideo() : null;
    var article = articleOf(bestEl);
    var articleId = idFromArticle(article);
    var routeId = extractRouteId(location.pathname);
    var id = articleId || routeId;
    /* 首页时间线可能有多个视频和图片；只采集当前视频所属的推文，不能扫全页串到别条。 */
    var imgs = collectImages(article);
    if (!id && !bestEl && !imgs.length) return { chosen: null, platform: 'twitter', platformLabel: 'X / Twitter' };
    var vSrc = DVD.dom ? DVD.dom.directVideoSrc(bestEl) : '';
    var cover = (bestEl && bestEl.getAttribute && bestEl.getAttribute('poster')) ||
      (bestEl && bestEl.getAttribute && bestEl.getAttribute('data-poster')) || '';
    var avEl = article ? article.querySelector('[data-testid="Tweet-User-Avatar"] img') : null;
    if (!avEl) avEl = document.querySelector('[data-testid="Tweet-User-Avatar"] img');
    return {
      platform: 'twitter',
      platformLabel: 'X / Twitter',
      chosen: { id: id || ('x_' + Date.now()), via: articleId ? 'video-tweet' : (routeId ? 'url:status' : 'dom-media') },
      bestEl: bestEl,
      page: location.pathname,
      pageUrl: location.href,
      referer: location.origin + '/',
      title: descOf(bestEl),
      resolved: {
        type: (bestEl || vSrc) ? 'video' : 'image',
        video: vSrc,
        medias: (bestEl || vSrc) ? [] : imgs,
        cover: cover,
        author: { avatar: avEl ? (avEl.getAttribute('src') || '') : '' },
        referer: location.origin + '/',
        tweetId: id
      }
    };
  }

  function pickBestMp4(media) {
    if (!media) return '';
    var info = media.video_info || media.videoInfo || {};
    var variants = info.variants || media.variants || [];
    var best = '', bestBitrate = -1;
    for (var i = 0; i < variants.length; i++) {
      var v = variants[i] || {};
      var type = String(v.content_type || v.contentType || v.type || '');
      var url = String(v.url || v.src || '');
      var bitrate = Number(v.bitrate) || 0;
      if (!/^video\/mp4\b/i.test(type)) continue;
      if (!/^https:\/\/video\.twimg\.com\//i.test(url)) continue;
      if (bitrate > bestBitrate) { best = url; bestBitrate = bitrate; }
    }
    return best;
  }

  function parseTweetResult(j, expectedId) {
    if (!j || (j.__typename && j.__typename !== 'Tweet')) return null;
    if (expectedId && j.id_str && String(j.id_str) !== String(expectedId)) return null;
    var details = Array.isArray(j.mediaDetails) ? j.mediaDetails : [];
    var videos = [], photos = [];
    for (var i = 0; i < details.length; i++) {
      var m = details[i] || {};
      if (/^(video|animated_gif)$/i.test(String(m.type || ''))) videos.push(m);
      else if (/^photo$/i.test(String(m.type || '')) && m.media_url_https) {
        photos.push({ type: 'image', url: m.media_url_https + (/[?]/.test(m.media_url_https) ? '' : '?name=orig'), index: photos.length });
      }
    }
    var video = '';
    var cover = '';
    for (var k = 0; k < videos.length; k++) {
      var candidate = pickBestMp4(videos[k]);
      if (candidate) { video = candidate; cover = videos[k].media_url_https || ''; break; }
    }
    if (!video && !photos.length) return null;
    var avatar = j.user && j.user.profile_image_url_https ? String(j.user.profile_image_url_https).replace(/_normal(?=\.)/, '_400x400') : '';
    return {
      type: video ? 'video' : 'image',
      video: video,
      medias: video ? [] : photos,
      cover: cover || (photos[0] && photos[0].url) || '',
      author: { avatar: avatar },
      title: String(j.text || j.full_text || '').trim(),
      referer: location.origin + '/'
    };
  }

  /* 写进下载任务快照之后，再由 downloader 异步调用；避免在打开面板时发网络请求。 */
  function fetchDetails(task) {
    var id = String((task && (task.itemId || task.awemeId)) || '');
    if (!/^\d{5,}$/.test(id)) return Promise.resolve({});
    if (cache[id]) return cache[id];
    var url = SYNDICATION + '?id=' + encodeURIComponent(id) + '&lang=en&token=a';
    cache[id] = DVD.platform.request({
      method: 'GET', url: url,
      headers: { 'Accept': 'application/json' },
      timeout: 15000
    }).then(function (r) {
      if (!r || !r.ok) throw new Error('X media resolve failed: HTTP ' + ((r && r.status) || 0));
      var j = JSON.parse(r.text);
      var data = parseTweetResult(j, id);
      if (!data) throw new Error('X media resolve failed: no downloadable media');
      return data;
    });
    cache[id].catch(function () { try { delete cache[id]; } catch (e) {} });
    return cache[id];
  }

  if (DVD.registry) {
    DVD.registry.register({
      name: 'twitter',
      label: 'X / Twitter',
      match: function (loc) { return /(^|\.)(x|twitter)\.com$/i.test((loc && loc.hostname) || ''); },
      resolveCurrent: resolveCurrent,
      descOf: descOf,
      fetchDetails: fetchDetails,
      parseTweetResult: parseTweetResult,
      pickBestMp4: pickBestMp4
    });
  }
})(window);
