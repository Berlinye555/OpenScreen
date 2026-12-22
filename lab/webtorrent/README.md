# WebTorrent browser lab

独立的浏览器端 P2P 播放验证页，不影响 OpenScreen 正式页面。

## 访问

GitHub Pages 发布后：

`https://berlinye555.github.io/OpenScreen/lab/webtorrent/`

## 验证内容

- 浏览器是否支持 WebRTC
- Service Worker 是否正常接管 WebTorrent 流媒体请求
- 是否能发现 WebTorrent/WebRTC peers
- 是否能获取 torrent metadata、识别视频文件
- 是否能把文件流接入 HTML5 video
- Peer 数、下载进度、下载速度、已下载字节数

## 使用

1. 用 HTTPS 打开上方页面。
2. 默认已填入 WebTorrent 官方文档中的 Sintel 公共测试 Magnet。
3. 点击“连接并播放”，等待元数据和 Peer。
4. 选择视频文件并播放，观察 Peer、进度、速度。
5. 用停止按钮清理客户端。

## 重要限制

浏览器 WebTorrent 只通过 WebRTC 连接 WebRTC-capable peers，不能直接连接传统 BT 客户端的 TCP/UDP peers。因此即使一个 Magnet 在 qBittorrent 中有很多 Peer，浏览器也可能显示 0 Peer。必须有 WebTorrent Desktop、支持 WebTorrent 的客户端或 WebTorrent Node 服务端作为 WebRTC 做种端。

本实验使用 WebTorrent 3.0.21 浏览器构建，Service Worker 文件取自 WebTorrent 官方仓库 `dist/sw.min.js`（上游 blob SHA: `50ea8f87cac6bf114bfbcf5267a4773f4bb5b724`）。页面从 esm.sh 加载 WebTorrent 模块。

## 合规与带宽

只测试自己拥有、公共领域或明确授权的内容。WebTorrent 默认下载后也会做种上传；用户实际使用前需要清晰告知。视频不经过 OpenScreen 媒体存储，但 P2P 上传下载仍消耗用户网络流量。

## 下一阶段

浏览器端确认后，再单独做 Ubuntu Node 端桥接实验。不要把 Node 端 WebRTC/TCP/UDP 混合能力当成已验证；需用真实 Peer 连接数和传输结果验收。
