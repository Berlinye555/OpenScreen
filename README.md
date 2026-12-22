# OpenScreen

一个免费的影视发现与观看导航项目。前端部署在 GitHub Pages，使用 TMDB 获取电影、剧集资料与海报；Cloudflare Worker 负责安全代理 TMDB API。项目正在验证多来源播放能力，目标是不由 OpenScreen 托管影视媒体文件。

**线上地址：** https://berlinye555.github.io/OpenScreen/

## 当前功能

- 发现每周热门电影与剧集
- 按电影、剧集分类浏览
- 搜索电影和剧集
- 查看简介、年份、评分、演职员与剧照
- 按地区查看正版流媒体观看平台
- 影片独立详情子页面、通用播放器及 TVBox type 0/1 来源适配

## 播放能力实验

影片卡片进入独立详情子页面，不使用弹框。通用播放器支持浏览器可直连的 MP4/WebM 与 HLS；TVBox type 0/1 CMS API 适配器会并行搜索已配置的数据源。

浏览器端 WebTorrent 实验页：

**https://berlinye555.github.io/OpenScreen/lab/webtorrent/**

实验使用 WebTorrent 3.0.21 和官方 Sintel 公共测试种子，验证浏览器 WebRTC Peer 发现、视频文件识别、Service Worker 流式传输及 HTML5 播放。详细说明见 [浏览器实验说明](lab/webtorrent/README.md)。

Node 端桥接代码仅保留为可选实验，不是网站部署前提，也不属于当前主线，见 [可选 Node 实验](lab/webtorrent-node/README.md)。

**关键限制：** 浏览器 WebTorrent 只能连接 WebRTC-capable peers，不能直接连接传统 BT TCP/UDP peers。即使某个普通 BT 种子有大量节点，浏览器也可能没有可连接的 Peer。WebTorrent 默认会在下载时向其他节点上传数据。

## 当前实施主线

1. 验证纯浏览器 WebTorrent 实际播放能力。
2. 建立统一的浏览器播放器，优先支持 MP4/WebM 与 HLS。
3. 接入可直接从浏览器请求的 TVBox type 0 / type 1 数据源，先搜索、取详情、提取播放线路，再验证真正的媒体地址。
4. 将多来源检索结果接入影片详情页，自动去重和匹配。
5. 不把 Spider 运行时、媒体代理或自建媒体服务器作为默认前提。

完整架构、限制与验收标准见 [播放架构说明](docs/PLAYBACK_ARCHITECTURE.md)。

## 技术结构

- `index.html`：页面结构
- `styles.css`：页面样式与响应式布局
- `app.js`：TMDB 搜索、详情、地区观看平台及播放区域逻辑
- `lab/webtorrent/`：独立的浏览器端 P2P 播放实验
- `lab/webtorrent-node/`：可选的 Node.js WebTorrent 桥接实验，不是部署依赖
- `docs/PLAYBACK_ARCHITECTURE.md`：播放架构与实施顺序
- Cloudflare Workers：TMDB 元数据代理（Token 通过 Secret 管理）与受限 CMS 检索代理（只转发白名单 CMS API，不代理媒体流）

## 本地运行

建议通过本地静态 HTTP 服务运行：

```bash
python -m http.server 8080
```

然后访问 http://localhost:8080。WebTorrent 实验需要 HTTPS 或 localhost 环境，并允许注册 Service Worker。

## 部署

- 前端：GitHub Pages，分支 `main`，目录 `/(root)`
- API 代理：Cloudflare Worker 分别代理 TMDB 与白名单 CMS 检索 API；CMS Worker 不转发视频媒体内容
- 媒体：本项目不托管视频文件；播放实验由浏览器直接连接来源或 P2P 网络

## 数据与归属说明

- 影视元数据、海报及评分来自 [The Movie Database (TMDB)](https://www.themoviedb.org/)。
- 本产品使用 TMDB API，但未获得 TMDB 背书或认证。
- 流媒体可用性数据由 [JustWatch](https://www.justwatch.com/) 提供；平台可用性会随地区和时间变化。
- 请在公开部署前核对并遵循 TMDB API 当前的使用政策、署名要求以及 JustWatch 对 Watch Providers 数据的署名要求。
- 本项目不提供盗版资源索引，不协助绕过 DRM、登录验证或访问控制。

## License

项目代码采用 MIT License。第三方数据与素材遵循各自权利方的条款。


## TVBox 数据源导入

详情子页面提供一键导入，读取两个公开开源配置项目，并只导入浏览器适配范围内的 CMS Type 0/1：
- TVboxorg 聚合配置：`https://raw.githubusercontent.com/TVboxorg/TVbox/main/dist/official.json`
- jiusanzhou 聚合配置：`https://raw.githubusercontent.com/jiusanzhou/tvbox/main/tvbox.json`

Type 3 Spider、JAR 运行时及解析器不导入。上游配置的“可用”只代表上游探测或配置状态，不等于 OpenScreen 浏览器端已成功播放；还需要逐源验证 CORS、搜索、详情和媒体播放。


## CMS 检索代理

浏览器请求第三方 CMS 时常遇到 CORS 限制。当前增加独立 Cloudflare Worker：`https://openscreen-cms-proxy.berlinye163.workers.dev`。它只允许指定的 HTTPS CMS 域名、`/api.php/provide/vod` 路径和 `videolist/detail` 操作，限制响应体 2 MB；不接受任意 URL，不转发视频流。未列入白名单的自定义来源暂不可通过该代理。即使 CMS 检索成功，来源返回的媒体地址仍需浏览器直接访问，可能受 Referer、媒体 CORS、地区限制或失效影响。
