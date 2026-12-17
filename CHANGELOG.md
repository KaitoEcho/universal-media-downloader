# CHANGELOG

## 0.2.1 — 2026-12-17

### 修复
- **X / Twitter 原生视频无法识别或下载**：旧适配器只读取 `<video>.src`，而 X 使用 MSE，返回的是 `blob:` 地址；在首页时间线还会给没有路径 ID 的视频生成 `x_时间戳`，无法解析。
- 当前可见视频优先从所属推文的 `/status/<id>` 链接取得真实推文 ID；图片采集限定到当前推文，避免首页时间线串图。
- 下载阶段通过 X 嵌入数据接口取得 `video_info.variants`，仅接受 `video.twimg.com` 的 HTTPS `video/mp4` 并选择最高码率，不再把 `blob:`、HLS 清单或缺省空值交给下载层。
- 修复后 MV3 扩展在真实 X 页面完成下载，落盘文件经 `ffprobe` 验证为 590×1280、H.264 + AAC、13.168 秒 MP4。
- **项目更名**：产品名从「Video Downloader（抖音及全网视频下载器）」统一为「通用媒体下载器 / Universal Media Downloader」；扩展 manifest/popup、Userscript 显示名、npm 包名、GitHub 仓库与文档同步更新。Userscript 新文件名为 `universal-media-downloader.user.js`，同时保留字节相同的旧文件名副本以保证已安装用户仍可更新。

### 测试与维护
- 新增 X 首页 DOM 归属、详情页、变体白名单与码率选择、错误 ID/无 MP4、HTTP 失败缓存、下载流水线等回归测试；总计 32 项。
- 版本同步到 `package.json`、MV3 manifest、popup、Userscript header 与构建内容。
- 修正仓库/安装文档中已过期的旧用户名链接。

## 0.2.0 — 2026-12-07

- 从仅抖音的 Userscript 升级为 MV3 浏览器扩展 + Userscript 双构建。
- 新增 Bilibili、小红书、快手、微博、X / Twitter、TikTok、YouTube 适配器及通用媒体嗅探。
- 新增扩展 popup、后台跨域请求、网络媒体嗅探、原生下载与临时 Referer 规则。

## 0.1.0 — 2026-11-25

从 `douyin-web-desktop` 的 `16-save-video.js` v3.3 独立拆分。

### 保留的行为
- 六类资源勾选、默认只勾视频/图文、默认值可保存与恢复
- 跨页面作品识别与任务级冻结
- v3.3 的两处串号修复：推荐流容器残留 `data-e2e-vid`、点击上下文跨路由存活

### 解耦改动
- 移除对 `window.__DY_PREFS` / `__dySetPrefs` / `__dySave` 的依赖，改为内置 storage + downloader
- 裁决逻辑抽成 `src/core/arbiter.js` 纯函数，可单元测试
- DOM 采集收敛到 `src/adapters/douyin.js`，改版只改这一层
- 保存走 `GM_download`，回退 blob 下载（不再依赖 Playwright 绑定）

### 已知差异
- 无法指定绝对下载目录（浏览器限制），文件进浏览器下载目录
