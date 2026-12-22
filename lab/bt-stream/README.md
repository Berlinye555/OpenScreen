# OpenScreen BT 边下边播实验

仅用于公有领域、本人拥有或明确获得授权的测试内容。本实验不提供影视资源搜索，也不托管或分发未经授权的作品。

## 目标

验证：BT 种子或 Magnet → qBittorrent 顺序下载 → 临时文件 → 支持 HTTP Range 的 Nginx → 浏览器 video。

第一阶段不接 OpenScreen 前端，不对公网开放播放端口。qBittorrent Web UI 和 Nginx 都只绑定服务器回环地址，通过 SSH 隧道访问。

## 服务器要求

- Ubuntu、Docker Engine、Docker Compose plugin
- 建议预留至少 8–10 GB 可用磁盘空间
- 4C4G 可做单任务实验；配置限制 qBittorrent 约 1.2 GB、Nginx 128 MB

## 部署

在服务器执行：

    mkdir -p ~/openscreen-bt-lab
    cd ~/openscreen-bt-lab
    # 将本目录中的 compose.yaml 和 nginx.conf 上传到这里
    docker compose up -d
    docker compose logs -f qbittorrent

首次启动后，从日志读取 qBittorrent 临时 Web UI 密码：

    docker logs openscreen-bt 2>&1 | grep -i -E 'temporary password|password'

在本地电脑建立 SSH 隧道：

    ssh -L 8080:127.0.0.1:8080 -L 8090:127.0.0.1:8090 USER@SERVER_IP

浏览器访问：
- qBittorrent： http://127.0.0.1:8080
- 文件流目录： http://127.0.0.1:8090/

登录后立即修改 Web UI 密码。不要把 8080 或 8090 直接开放到公网。

## 第一次测试

1. 只添加公有领域或明确授权的测试种子。
2. 在 qBittorrent 设置中启用顺序下载；如可用，同时启用优先下载首尾块。
3. 在 qBittorrent 的「下载」设置中，关闭“未完成的文件追加 .!qB 扩展名”。这是为了让本机 Nginx 能按 MP4/WebM 扩展名提供尚未完成的文件；实验服务仅绑定 127.0.0.1，不要把该目录公开到公网。
4. 确认测试文件是 MP4 或 WebM。MKV 等容器通常需要额外封装或转码，暂不纳入第一轮。
5. 检查 downloads 目录中是否出现可读取的媒体文件。
6. 通过本地 8090 端口打开媒体文件，观察下载尚未完成时能否开始播放、拖动是否可用。

## 重要限制

- BT 客户端必须先取得对应数据块；顺序下载只是优先级策略，不保证任意文件立即可播。
- MP4 的索引（moov atom）若位于文件尾部，未下载到索引前可能无法启动；优先选择 fast-start MP4 测试样本。
- 关闭 .!qB 后缀仅用于这个回环地址隔离的实验环境；不要把未完成文件目录开放给公网用户。
- 本实验仅验证原始 HTTP Range 播放。正式接入前还需要任务 API、播放鉴权、磁盘配额、自动清理、并发限制、上传策略和 HTTPS。
- 服务器 40 GB 系统盘不适合长期保存媒体；测试完成后删除任务和文件。
