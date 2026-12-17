# 测试

## 自动化（本仓库自带）

```bash
npm test
```

| 测试文件 | 覆盖 |
|---|---|
| `tests/arbiter.test.js` | 单候选、多候选、URL 权威、浮层权威、冲突拒绝、空候选 |
| `tests/preferences.test.js` | 默认值、部分字段、非法值回退、保存后读回 |
| `tests/downloader.test.js` | 命名清洗、扩展名推断、多图序号、最高画质解析 |
| `tests/adapters.test.js` | 多平台域名路由、嗅探媒体合并、X/Twitter 路由 |
| `tests/twitter.test.js` | X 首页 article/status ID、详情页 ID、blob 不当直链、MP4 变体白名单与最高码率、ID 校验、HTTP 缓存、下载流水线 |
| `tests/build.test.js` | 构建产物存在、header/版本同步、模块顺序、X 修复路径存在 |

## v0.2.1 真实验证记录（2026-12-17）

- **MV3 扩展实际加载**：用独立浏览器配置加载 `dist/extension`，后台 Service Worker 报告版本 `0.2.1`；最终统一品牌名为「通用媒体下载器」，重新加载构建产物核对 manifest 与 Service Worker 名称。
- **真实 X 页面**：公开视频详情页的 `<video>` 的 `src/currentSrc` 是 `blob:https://x.com/…`；v0.2.1 悬浮面板显示 X / Twitter，点击开始下载后页面返回「已开始下载 1 个文件」。
- **实际落盘校验**：浏览器下载文件 2,403,607 B；`ffprobe` 识别 MP4、H.264 视频 590×1280、AAC 音频、13.168333 秒。测试文件属于本次验证产生的下载，校验后已删除。
- **公开解析接口**：实际推文的 `mediaDetails[].video_info.variants` 同时含 HLS 和 3 个 MP4；修复选取最高码率 2,176,000 的渐进式 MP4。直接获取该 URL 的 bytes 0–255 返回 HTTP 206/video/mp4，无 Cookie、无 Referer 也成功。

## 仍未逐项复验

- 抖音六类资源的逐项真实下载与 v0.2.1 回归。
- Tampermonkey / Violentmonkey 对 v0.2.1 成品的实际安装下载；其 `GM_xmlhttpRequest`/`GM_download` 路径与 MV3 共用适配器及下载引擎，并有 VM 流水线测试，但不等于双环境真站验收。
- X 受保护、年龄限制、仅 HLS、接口限流、引用推文内嵌视频等边界；不保证全部可下载。
- B 站、小红书、快手、微博、TikTok、YouTube 的真站逐站复验。
