# 通用媒体下载器（Universal Media Downloader）

一个**完全独立**的 Manifest V3 浏览器扩展（同时保留 Userscript 构建），**无需 Tampermonkey、Node.js 或任何外部依赖**，装进 Chrome / Edge / Brave 等 Chromium 内核浏览器即可直接下载。

> 第三方工具，与各内容平台无任何隶属或合作关系。请遵守平台规则与内容权利人的授权范围。

### [⬇ 点此一键安装到油猴（Tampermonkey / Violentmonkey）](https://github.com/KaitoEcho/universal-media-downloader/raw/main/dist/universal-media-downloader.user.js)

> 已安装 Tampermonkey 或 Violentmonkey 的浏览器，直接点击上方链接即可弹出安装页一键安装；若希望零依赖独立运行，也可按下方方式加载扩展。

## 核心特性

- **零外部依赖，开箱即用**：原生 Manifest V3 扩展，后台 Service Worker 直接处理跨域请求、Referer 规则与原生浏览器下载。
- **多平台支持**：
  - 专用适配器：抖音、哔哩哔哩 (Bilibili)、小红书、快手、微博、X / Twitter、TikTok、YouTube
  - 通用网页嗅探：支持任意包含 HTML5 视频、音频或网络媒体流的网站
- **双重入口**：
  - 浏览器工具栏弹窗：查看当前作品与实时嗅探到的 `.mp4` / `.m4a` / `.mp3` / `.webm` / `.m3u8` 媒体流，一键下载
  - 页面悬浮按钮 `⬇`：六类资源可勾选（视频/图文、背景音乐、视频封面、音乐封面、作者头像、视频文案）
- **任务级冻结**：点击下载时锁定当前作品上下文，切换视频不串台。

## v0.2.1：修复 X / Twitter 原生视频无法下载

X 的视频播放器使用 MSE，页面 `<video>` 的 `src/currentSrc` 只有 `blob:https://x.com/…`，旧版把它当直链、拿不到 URL 后直接报「未获取到可下载资源」。现在：

- 首页时间线、个人页、搜索页从当前可见视频所属 `article` 的 `/status/<id>` 链接定位推文；详情页沿用路径 ID，不再生成无法解析的 `x_时间戳`。图片也只从当前推文取，不再扫全页串到其他帖子。
- 点击下载后，由适配器异步向 X 的嵌入界面数据接口 `cdn.syndication.twimg.com/tweet-result` 查询该公开推文，从 `video_info.variants` 中只挑选 **`video.twimg.com` 的 HTTPS `video/mp4`**，按码率取最高档；不会把 HLS 清单、音频流或分片当视频，也不会接受其他域名的 URL。
- MV3 扩展经后台 Service Worker 请求并走原生下载；Tampermonkey / Violentmonkey 经 `GM_xmlhttpRequest` / `GM_download`。两种构建同时更新到 **v0.2.1**。
- 已真实浏览器验证：在 X 详情页由 v0.2.1 MV3 扩展点击「开始下载」，成功落盘 **2,403,607 B、590×1280、H.264 + AAC、13.168 秒** 的 MP4；文件系统、扩展下载回调与 `ffprobe` 均确认可播放。
- 需要是当前页面可获得公开媒体数据的推文；受保护账号、年龄/地区限制、已删除或 API 限流时可能仍无直链，此时保留嗅探兜底并返回失败提示。X 的嵌入接口不是稳定公开 SDK，未来改版需同步更新适配器。

## 安装方法（独立浏览器扩展，推荐）

1. 打开 Chrome（或 Edge / Brave）扩展管理页：`chrome://extensions/`（Edge 为 `edge://extensions/`）
2. 开启右上角「开发者模式」
3. 点击「加载已解压的扩展程序」，选择本仓库中的 `dist/extension` 目录
4. 扩展即刻生效，无需任何脚本管理器或本地服务。

## 兼容模式（Userscript）

如果你仍希望通过 Tampermonkey / Violentmonkey 使用，新构建产物为 `dist/universal-media-downloader.user.js`。`dist/douyin-video-downloader.user.js` 是字节相同的旧文件名兼容副本，已安装旧脚本的用户仍可从原 raw 地址取得新版。

## 开发与构建

```bash
npm run build     # 零依赖构建 dist/extension/ 与 dist/universal-media-downloader.user.js（附旧名兼容副本）
npm test          # 运行 32 项核心逻辑、适配器、下载流水线与扩展结构单元测试
```

## 已知限制

- 抖音作品解析在页面直出与网络嗅探之外，仍保留第三方接口 `parse.rcuts.com` 作为补充。
- 采用 DRM 加密或纯分片 MSE（未提供直链）的流媒体受浏览器安全策略限制，仅能捕获浏览器实际请求的媒体分片或封面/文案。
- X / Twitter 的修复依赖其嵌入数据接口返回渐进式 MP4；仅提供 HLS/DRM、受保护或受限的推文不保证可下载。索引页/首页如 X 改版了视频与推文的 DOM 归属关系，需要更新 `src/adapters/twitter.js`。
- 扩展沙箱限制文件保存路径，所有文件均保存至浏览器默认下载目录。
