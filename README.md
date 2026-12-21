# OpenScreen

一个免费的影视发现与正版观看导航网站。通过 TMDB 获取电影、剧集资料与海报，并展示不同地区的流媒体观看平台。

**在线部署目标：GitHub Pages。** 项目使用原生 HTML、CSS、JavaScript，无构建步骤、无后端、无数据库。

## 当前功能

- 发现每周热门电影与剧集
- 按电影、剧集分类浏览
- 搜索电影和剧集
- 查看简介、年份、评分
- 按地区查看订阅、免费、广告、租赁和购买平台
- 收藏作品，数据保存在当前浏览器
- 用户自行填写 TMDB API Read Access Token，Token 只保存在本地浏览器

## 本地运行

直接打开 `index.html` 也可以尝试使用；建议通过本地静态 HTTP 服务运行：

```bash
python -m http.server 8080
```

然后访问 http://localhost:8080。

## 配置 TMDB Token

1. 注册或登录 [TMDB](https://www.themoviedb.org/).
2. 打开 [API 设置](https://www.themoviedb.org/settings/api)。
3. 按 TMDB 要求申请 API 权限。
4. 复制 **API Read Access Token**。
5. 打开 OpenScreen，点击右上角设置图标，粘贴并保存。

Token 保存在浏览器的 `localStorage` 中，不会被提交到本仓库。不要把个人 Token 写进公开源代码，也不要在公共设备上保存 Token。

## GitHub Pages 部署

1. 在仓库 Settings → Pages 中，选择 **Deploy from a branch**。
2. Branch 选择 `main`，目录选择 `/(root)`。
3. 保存并等待 GitHub Pages 完成部署。
4. 网站地址通常为 `https://<你的 GitHub 用户名>.github.io/OpenScreen/`。

## 数据与归属说明

- 影视元数据、海报及评分来自 [The Movie Database (TMDB)](https://www.themoviedb.org/).
- 本产品使用 TMDB API，但未获得 TMDB 背书或认证。
- 流媒体可用性数据由 [JustWatch](https://www.justwatch.com/) 提供；平台可用性会随地区和时间变化。
- 点击平台链接将前往 JustWatch 对应地区的页面。请以服务商页面实际展示为准。
- 本项目不托管、播放、解析或分发任何影视视频文件，也不提供盗版资源链接。

请在公开部署前核对并遵循 TMDB API 当前的使用政策、署名要求以及 JustWatch 对 Watch Providers 数据的署名要求。代码仓库中的 MIT 许可证仅适用于本项目代码，不涵盖 TMDB/JustWatch 的数据、商标或图片素材。

## 技术结构

- `index.html`：页面结构
- `styles.css`：样式与响应式布局
- `app.js`：TMDB API 请求、搜索、详情、收藏与地区切换

## License

项目代码采用 MIT License。第三方数据与素材遵循各自权利方的条款。
