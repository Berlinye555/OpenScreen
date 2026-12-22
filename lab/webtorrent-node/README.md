# WebTorrent Node bridge lab

这是第二阶段的独立实验：用 Node.js 22 + WebTorrent 3.0.21 作为 Node-side peer，观察它能否连接传统 BT TCP/UDP peers，并通过 HTTP Range 将选中的 torrent 文件临时提供给浏览器。

它不修改 OpenScreen 正式前端，也不把媒体永久存储到项目或 GitHub。实验下载块会写入本机 `./data`，停止容器后数据仍在；确认实验完成后可删除该目录。请注意，这仍然会占用服务器磁盘和出口带宽。

## 服务器要求

- Docker Engine + Docker Compose plugin
- Node.js 不需要安装在宿主机，容器使用 Node 22
- 建议先留出至少 5 GB 可用磁盘空间
- Compose 限制容器为 2 CPU / 2 GB RAM
- 端口只绑定到 `127.0.0.1`，不直接暴露公网

## 启动

如果服务器还没有项目目录，先克隆仓库：

```bash
git clone https://github.com/Berlinye555/OpenScreen.git
```

然后进入实验目录：

```bash
cd OpenScreen/lab/webtorrent-node
cp .env.example .env
docker compose up -d --build
docker compose logs -f
```

默认使用 WebTorrent 官方文档中的 Sintel 测试种子。需要换种子时再编辑 `.env`，只使用自己拥有、公共领域或明确授权的 Magnet。

## 自动检查 HTTP Range 播放能力

等待 `/status` 中 `ready=true` 且文件列表出现后，在服务器执行：

```bash
docker compose exec webtorrent-node npm run check:range
```

脚本会自动挑选视频文件（没有视频扩展名时选最大文件），发起 `Range: bytes=0-1023` 请求，并检查是否返回 `206 Partial Content`。这只能证明 HTTP Range 通道可用，不等于浏览器已完成实际播放或拖动测试。

状态接口（本机）：

```bash
curl http://127.0.0.1:8096/health
curl http://127.0.0.1:8096/status
```

`/status` 返回 torrent metadata、Peer 数、上传/下载速度、进度及文件列表。媒体服务器支持 Range 请求，地址形如：

```
http://127.0.0.1:8095/media/<infoHash>/<torrent-file-path>
```

文件路径请从 `/status` 的 files 字段取得并进行 URL 编码。

## 从本地电脑安全访问

服务器端口没有公开监听。通过 SSH 隧道：

```bash
ssh -L 8095:127.0.0.1:8095 -L 8096:127.0.0.1:8096 USER@SERVER_IP
```

然后在本机浏览器打开状态 API，媒体 URL 使用 `http://127.0.0.1:8095/...`。

## 需要验证的结论

1. Node 端能否发现并连接普通 BT TCP/UDP peers。
2. `numPeers` 是否增长，下载速度是否持续大于 0。
3. HTTP Range 是否返回 206，浏览器能否拖动进度。
4. 服务器端是否仅临时缓存，不向 OpenScreen 上传或托管永久媒体文件。

## 安全和成本

- 仅使用自己拥有、公共领域或明确授权的 Magnet。
- Node WebTorrent 默认会向其他节点上传已下载数据；本实验将上传速度限制为 512 KiB/s，下载限制为 2 MiB/s。
- 端口仅绑定回环地址。不要直接改为公网监听，也不要把这个实验服务做成匿名开放的 Magnet 添加接口。
- `./data` 是临时实验缓存目录，不是媒体库；清理前先停止容器。
- 运行节点会消耗所在主机的磁盘空间和网络流量；该实验不是 OpenScreen 的部署要求。

## 停止与清理

```bash
docker compose down
# 确认不再需要实验缓存后再执行：
rm -rf ./data
```

Node 端普通 Peer 与 WebRTC Peer 的混合互通仍需以实际连接和传输测试为准，不能仅凭服务启动成功判定通过。
