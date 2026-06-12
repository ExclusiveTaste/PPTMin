# 文件压缩工具

纯前端的文件压缩工具，支持图片、视频、PPT 三种文件类型的压缩。所有处理均在浏览器本地完成，文件不会上传到任何服务器。

## 功能

- **图片压缩**: 支持 JPG/PNG/WebP，可调节质量、分辨率、输出格式，批量处理并打包下载
- **视频压缩**: 基于 FFmpeg.wasm，支持调整分辨率、帧率、码率
- **PPT 压缩**: 解析 PPTX 文件，提取并分析所有媒体资源，按大小排序，支持选择压缩或智能压缩到目标大小

## 使用

直接访问 GitHub Pages 或本地打开 `index.html` 即可使用。

## 部署到 GitHub Pages

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

然后在仓库 Settings → Pages → 选择 `main` 分支即可。
