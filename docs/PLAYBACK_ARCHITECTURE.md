# OpenScreen 播放架构与实施顺序

## 目标约束

- OpenScreen 前端保持静态部署，优先使用 GitHub Pages。
- 不自建媒体库，不把影视文件长期存放在 OpenScreen 控制的服务器。
- 不新增必须付费的后端、转码或存储服务。
- 用户打开影片详情后，自动检索多个可用来源；能在站内播放的直接播放，不能播放的明确标记原因，不伪装成“已匹配”。
- 只接入合法、公开或用户有权访问的资源；不绕过 DRM、登录或访问控制。

## 先把三类东西分开

| 层 | 输入 / 输出 | 负责什么 |
|---|---|---|
| 影片元数据 | TMDB ID、标题、年份、季/集 | 确定用户想看哪部作品 |
| 资源索引 | TVBox / CMS 等来源返回的搜索结果、详情、播放线路 | 找到候选资源及其播放地址 |
| 播放传输 | HTTP(S) MP4、HLS、WebTorrent | 把媒体数据送进浏览器播放器 |

资源索引不是播放引擎。搜索结果里的标题、详情页地址、播放页地址、真正的媒体 URL 是不同概念，适配器必须明确区分。

## 播放优先级

1. **直接媒体 URL**：优先识别可直接访问的 MP4/WebM 等文件地址，交给 HTML5 video。来源必须允许浏览器跨域访问；若服务端限制 Referer、Cookie、CORS 或地区访问，前端不能凭空解决。
2. **HLS (.m3u8)**：使用 hls.js + HTML5 video；在支持原生 HLS 的浏览器走原生播放。HLS 清单和分片都必须可由浏览器访问并满足 CORS。
3. **WebTorrent Magnet**：仅作为实验性来源。浏览器 WebTorrent 通过 WebRTC 连接 WebRTC-capable peers，不能直接连接普通 BT TCP/UDP peers。种子没有 WebRTC 做种者时，可能长期为 0 Peer；不能把普通 BT 热度等同于浏览器可播放性。
4. **站外播放页 / 需要专用解析器的来源**：暂不作为“站内直播放”承诺。若后续接入，必须单独评估来源条款、跨域、鉴权与安全风险。

## TVBox 数据源接入策略

- 先只研究结构简单、能从浏览器直接请求的 type 0 / type 1 数据源。
- 当前前端实现支持配置 type 0 XML 与 type 1 JSON CMS API，并行按片名搜索，解析 vod_play_from / vod_play_url，筛选 HTTP(S) 直链；不运行 Spider/JAR/Python 等服务端爬虫。
- 浏览器检索请求经独立 Cloudflare CMS Worker 转发，以解决部分 CMS 的浏览器 CORS 限制。Worker 仅允许明确列出的 HTTPS 域名、`/api.php/provide/vod` 路径及 `videolist/list/detail` 操作，响应体上限 2 MB；不代理媒体文件。自定义域名须先审核并加入白名单。
- 对每条线路保存来源名、原始播放项、解析状态、媒体类型、失败原因；不能把播放页 URL 当成媒体 URL。
- 优先选择公开、稳定、无需登录且允许跨域访问的测试源。不要把网上随意搜到的配置文件直接当成可信代码执行。
- type 3 / Spider 需要运行时、依赖和更高权限，先不纳入静态站主线。

## WebTorrent 实验的定位

lab/webtorrent/ 是单独的能力验证页，不代表主站已经具备 BT 影片自动播放能力。它用于验证：
- WebRTC Peer 是否可发现并连接；
- 浏览器是否能获取种子元数据；
- Service Worker 流式响应是否正常；
- 是否能边下载边播放、拖动进度；
- 实际上传/下载流量和浏览器兼容性。

Node WebTorrent bridge 仅保留为可选实验目录，不是 OpenScreen 的部署前提，也不是当前主线。若浏览器纯 WebRTC 路线无法覆盖普通 BT peers，不自动转向自建媒体服务器；先评估是否值得放弃“零后端”约束。

## 实施顺序

1. **完成纯浏览器 WebTorrent 实测**：使用官方授权测试种子，记录浏览器、Peer 数、首帧、seek、上传下载数据。未实测前不宣称成功。
2. **建立通用浏览器播放器**：支持 MP4/WebM 与 HLS，统一处理加载、错误、切换线路和销毁播放器实例。
3. **TVBox 检索诊断与兼容**：逐源记录成功、无匹配、上游拒绝、代理错误；同时尝试 `ac=videolist` 与 `ac=list` 两种常见查询动作。
4. **详情页统一播放入口**：详情页同时提供 CMS 线路和 Magnet/Torrent 输入；HTTP(S)/HLS 由通用 video 播放器处理，Magnet 由浏览器 WebTorrent 处理。
5. **实测验收**：逐一记录 CMS 搜索、详情、播放 URL、浏览器媒体播放结果；WebTorrent 记录 WebRTC Peer、元数据、首帧和 seek。代码存在不等于播放成功。

## 验收口径

- 搜索匹配正确率：影片、年份、季、集不串片。
- 播放地址有效率：不能只统计搜索命中。
- 首帧时间、seek 成功率、播放错误率。
- 来源故障能单独隔离，不拖垮其他来源。
- 站点不代理、不缓存、不托管媒体内容；如某个来源必须经过代理或缓存，必须单独说明并重新评估成本与合规性。

## 官方技术依据

- [WebTorrent 文档](https://webtorrent.io/docs)：浏览器 createServer、Service Worker、file.streamTo。
- [WebTorrent FAQ](https://webtorrent.io/faq)：浏览器必须连接 WebRTC-capable peers。
- [hls.js 文档](https://github.com/video-dev/hls.js)：HLS 通过 HTML5 video + MSE/MMS 播放；Safari 可使用原生 HLS。


## 社区配置导入

OpenScreen 可从 TVboxorg 与 jiusanzhou 两个公开配置仓库读取 `sites`，只保留 Type 0/1 且允许搜索的 CMS API，按 API URL 去重保存到浏览器。Type 3 Spider、JAR、解析器和直播列表不参与点播搜索。上游状态不是浏览器可用性保证；来源 API 的 CORS、请求参数和媒体地址仍需独立验证。


## CMS 代理的边界

CMS Worker 地址：`https://openscreen-cms-proxy.berlinye163.workers.dev`。它只解决浏览器到 CMS 检索 API 的跨域问题，不保证上游 API 在线或返回正确结构。检索成功后，视频仍由浏览器直连来源媒体 URL；MP4/WebM 可否播放取决于来源是否允许媒体访问，HLS 还要求清单与分片满足浏览器 CORS。Referer、Cookie、地区限制、加密/DRM、失效链接均不会由该代理绕过。代理目前只支持白名单内的 HTTPS MacCMS 常见接口路径。


## 当前实现记录（2026-12-22）

- TVBox 搜索诊断已加入详情页：每个来源单独显示搜索命中、无匹配或失败原因。
- 搜索适配器先尝试 `ac=videolist`，无结果或被拒绝时回退 `ac=list`；CMS 成功 JSON 中的 `msg` 文本不再被误判为错误（先检查 list 数组和业务 code）。
- `openscreen-cms-proxy` 已更新为允许 `videolist`、`list`、`detail`，仍限制来源 HTTPS 域名、API 路径和 2 MB 响应体，不转发媒体文件。
- 详情页已加入 Magnet/Torrent 输入，使用 WebTorrent 3.0.21、WebRTC Peer 与根目录 Service Worker；选择种子内的视频文件后流入同一 HTML5 video 元素。浏览器回退按钮/页面关闭时的连接清理仍需实测。
- 上述改动已通过 `app.js` 语法检查并提交 GitHub。尚未完成线上浏览器验证；CMS 可用源数量、真实媒体首帧、WebTorrent Peer/seek 均未验收，不得标记为成功。
