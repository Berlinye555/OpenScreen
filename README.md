# OpenScreen

一个免费的影视发现与观看导航项目。前端部署在 GitHub Pages，使用 TMDB 获取电影、剧集资料与海报；Cloudflare Worker 负责安全代理 TMDB API。项目正在验证多来源播放能力，目标是不由 OpenScreen 托管影视媒体文件。

**线上地址：** https://berlinye555.github.io/OpenScreen/

## 当前功能

- 发现每周热门电影与剧集
- 按电影、剧集分类浏览
- 搜索电影和剧集
- 查看简介、年份、评分、演职员与剧照
- 按地区查看正版流媒体观看平台
- 详情页预留自动匹配播放线路的播放器区域

## 播放能力实验

当前播放源适配仍在验证阶段，不能把资源搜索结果等同于可播放地址，也不把站外跳转或手动粘贴视频地址视为自动播放。

浏览器端 WebTorrent 实验页：

**https://berlinye555.github.io/OpenScreen/lab/webtorrent/**

实验使用 WebTorrent 3.0.21 和官方 Sintel 公共测试种子，验证浏览器 WebRTC Peer 发现、视频文件识别、Service Worker 流式传输及 HTML5 播放。详细说明见 [浏览器实验说明](lab/webtorrent/README.md)。Node 端桥接实验见 [lab/webtorrent-node/README.md](lab/webtorrent-node/README.md)。

注意：浏览器 WebTorrent 只能连接 WebRTC-capable peers，不能直接连接传统 BT TCP/UDP peers。测试请仅使用自己拥有、公共领域或明确授权的内容。WebTorrent 默认会在下载时向其他节点上传数据。

## 技术结构

- `index.html`：页面结构
- `styles.css`：样式与响应式布局
- `app.js`：TMDB 搜索、详情、地区观看平台及播放区域逻辑
- `lab/webtorrent/`：独立的浏览器端 P2P 播放实验
- `lab/webtorrent-node/`：独立的 Node.js 22 WebTorrent 节点与 HTTP Range 桥接实验（Docker Compose，默认仅回环地址监听）
- Cloudflare Worker：TMDB API 代理，Token 通过 Worker Secret 管理

## 本地运行

建议通过本地静态 HTTP 服务运行：

```bash
python -m http.server 8080
```

然后访问 http://localhost:8080。WebTorrent 实验需要 HTTPS 或 localhost 环境，并允许注册 Service Worker。

## 部署

- 前端：GitHub Pages，分支 `main`，目录 `/(root)`
- API 代理：Cloudflare Worker
- 媒体：本项目不托管视频文件；播放实验由浏览器直接连接 P2P 网络

## 数据与归属说明

- 影视元数据、海报及评分来自 [The Movie Database (TMDB)](https://www.themoviedb.org/).
- 本产品使用 TMDB API，但未获得 TMDB 背书或认证。
- 流媒体可用性数据由 [JustWatch](https://www.justwatch.com/) 提供；平台可用性会随地区和时间变化。
- 请在公开部署前核对并遵循 TMDB API 当前的使用政策、署名要求以及 JustWatch 对 Watch Providers 数据的署名要求。
- 本项目不提供盗版资源索引，不协助绕过 DRM、登录验证或访问控制。

## License

项目代码采用 MIT License。第三方数据与素材遵循各自权利方的条款。
