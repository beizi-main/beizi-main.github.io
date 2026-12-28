此目录存放画廊（gallery.html）使用的图片与视频素材。
放好后把 gallery.html 中对应的占位 figure 换成：
  <img src="media/文件名" alt="描述" loading="lazy">
或
  <video controls preload="metadata" src="media/文件名"></video>
建议：图片先压缩（WebP 优先），单张 < 500KB；视频用 H.264/mp4 并提供封面帧。
