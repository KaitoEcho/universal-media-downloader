# 功能清单

| 功能 | 状态 | 位置 |
|---|---|---|
| MV3 独立扩展 + Userscript 双构建 | 已实现；MV3 本机真实下载验证 | build.js、src/extension/ |
| 页面悬浮 ⬇ 与扩展 popup 双入口 | 已实现 | src/ui/panel.js、src/extension/popup.* |
| 抖音六类资源勾选、默认值保存、任务冻结 | 已实现；旧版单元/真实页面证据，v0.2.1 未重新逐项下载 | src/adapters/douyin.js、src/core/ |
| 抖音解析接口补充 | 依赖第三方 parse.rcuts.com | src/core/downloader.js |
| B 站／小红书／快手／微博／TikTok／YouTube 适配 | 已实现；本轮未逐一真站复验 | src/adapters/ |
| 网络媒体嗅探与原生下载 | 已实现；依赖页面实际请求可观察的媒体 | src/extension/background.js |
| X / Twitter 首页、详情页原生视频识别 | 已修复；首页归属规则有基于真实 DOM 的单测，详情页真站验证 | src/adapters/twitter.js |
| X / Twitter 渐进式 MP4 解析 | 已实现并真站验证 | src/adapters/twitter.js、tests/twitter.test.js |
| X / Twitter 真实下载 | **已实测**：MV3 扩展下载 2,403,607 B，`ffprobe` 识别 H.264+AAC/13.168s | dist/extension/ |
| X Userscript 路径 | 同一解析/下载引擎过 VM 流水线；未在 Tampermonkey 中单独复验 | dist/universal-media-downloader.user.js（旧文件名副本兼容） |

## 明确边界

- X 只解析嵌入数据接口返回的公开可用、带渐进式 MP4 的推文；受保护、年龄/地区限制、被删除、仅 HLS/DRM 或接口限流的情况不保证成功。
- HLS 分片不会冒充完整视频；现有嗅探列表对分片/纯 MSE 仍不等同于下载可播放成片。
- 扩展沙箱只写浏览器默认下载目录。
