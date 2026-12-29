# my-website — 个人技术网站

展示技术文章、WebGPU 在线 Demo、图片、视频与简历的纯静态个人网站。
**零依赖**：不用 npm 包、不引 CDN，原生 HTML/CSS/JS + 原生 WebGPU。

> **v2 设计**（参考编辑部/杂志风）：米白纸感背景、衬线大标题、编号导航（01 文章 / 02 Demo / 03 画廊 / 04 简历）、
> 首屏双卡片（左个人名片 + 右 WebGPU 3D 展示卡：参数化圆环面，Phong 光照，材质/线框切换，可拖拽旋转）、
> 「当前」状态条、文章筛选胶囊 + 本地搜索、画廊长条入口、深色大圆角联系区。右上角可切换深色模式。

## 文章写法（Markdown + LaTeX + 代码高亮）

文章是纯 `.md` 文件，**不用改 HTML**：

1. 把 `articles/template.md` 复制为 `articles/你的文章.md`
2. 开头可写 frontmatter（`title` / `date` / `tags`），正文第一个 `# 标题` 会自动去掉
3. 在 `articles.html`（以及 `index.html` 的 01 文章区）加一张卡片，链接到 `article.html?p=你的文章`
4. 打开 `article.html?p=你的文章` 即可看到渲染结果

> 若改完 `.md` 后是**直接双击 `article.html`（file:// 协议）**打开：浏览器禁止页面 fetch 本地文件，
> 页面会回退读取 `assets/articles-data.js` 的内嵌快照。改完文章后在 `my-website` 目录运行
> `node tools/build-articles.js` 刷新快照即可（用本地 http 服务打开则无需此步，实时读 `.md`）。

支持的语法：

- **Markdown**：标题、列表、引用、表格、图片、链接（GFM）
- **LaTeX**：行内 `$...$`、单行块 `$$...$$`、多行块（上下各一行 `$$`）、`\begin{aligned}` 等环境
- **代码块**：三个反引号 + 语言名，自动高亮 js / ts / bash / python / java / json / glsl；行内代码 `` `...` `` 不会误触发公式解析

依赖库已全部**本地化**到 `assets/vendor/`（marked、KaTeX、Prism 及语言包），运行时零 CDN。

## 目录结构

```
my-website/
├── index.html          # 首页（一页式：hero 3D 卡 + 文章筛选搜索 + demo + 画廊入口 + 联系区）
├── articles.html       # 文章列表
├── article.html        # 文章渲染页（?p=<slug> 读取 articles/<slug>.md，file:// 下回退内嵌快照）
├── tools/
│   └── build-articles.js  # node 运行：把 articles/*.md 打包进 assets/articles-data.js
├── articles/
│   ├── hello-world.md  # 示例文章（Markdown + 公式 + 代码）
│   └── template.md     # 干净模板（复制后改内容）
├── demos.html          # WebGPU demo 集合
├── gallery.html        # 图片 / 视频画廊
├── resume.html         # 简历
├── favicon.svg         # 站点图标
├── media/              # 图片与视频素材放这里
└── assets/
    ├── css/main.css    # 设计系统 + Prism 样式 + KaTeX 样式（字体内联，单文件）
    ├── js/
    │   ├── main.js         # 主题 / 导航 / 菜单
    │   ├── demo-shaders.js # 片元着色器 demo（流动噪声/光晕波纹/万花筒）
    │   ├── demo-3d.js      # 首屏 3D 圆环面（Phong 光照 + 线框切换 + 拖拽）
    │   └── article.js      # Markdown + LaTeX(KaTeX) + 代码高亮（Prism）渲染器
    └── vendor/
        └── vendor.min.js  # 本地化第三方库合并单文件（marked + Prism 全语言 + KaTeX）
```

## 本地预览

```bash
cd my-website
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

（也可以 `npx serve` 或任何静态服务器；直接双击 index.html 也能看。）

## 如何扩展

- **加文章**：复制 `articles/template.md` → 写好 Markdown（可带 LaTeX 与代码块）→ 在 `articles.html` 加一张卡片，链接 `article.html?p=你的文件名` →（可选）在 `index.html` 的 01 文章区加卡片。
- **加 WebGPU demo**：在 `assets/js/demo-shaders.js` 里仿照 `demoRipple()` 写一个工厂函数（WGSL 片元着色器 + uniform 更新），在 `demos.html` 加一个 `<canvas>` + 调用 `attach()`。
- **加图片/视频**：文件放 `media/`，把 `gallery.html` 里的占位 `<figure>` 换成 `<img>` / `<video>`。
- **改主题色**：只动 `assets/css/main.css` 顶部的 `:root` 变量（`--accent` 等）。
- **换域名文案**：全局搜索 `Your Name` / `you@example.com` / `github.com/yourname` 替换。

## 部署到 GitHub Pages

前置：本目录已 `git init` 并完成首次提交（分支 `main`），并带 `.nojekyll`（跳过 Jekyll 处理，原样发布）。

### 第 1 步：在 GitHub 建一个空仓库

登录 github.com → 右上角 **+ → New repository**，仓库名二选一：

| 仓库名 | 发布后的地址 | 说明 |
|---|---|---|
| `<你的用户名>.github.io` | `https://<你的用户名>.github.io` | 个人主页（根域名），推荐 |
| 任意名字，如 `my-site` | `https://<你的用户名>.github.io/my-site/` | 项目页，也完全可用（站内全是相对路径） |

创建时**不要**勾选 Add README / .gitignore / license（保持空仓库）。

### 第 2 步：本地关联远程并推送

```bash
cd my-website
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

首次推送会要求登录：用浏览器弹出的 GitHub 登录（Git Credential Manager），或输入
GitHub → Settings → Developer settings → **Personal access token (classic)**（勾 `repo`）作为密码。

### 第 3 步：开启 Pages

仓库页面 → **Settings → Pages** → Build and deployment：

- **Source**：`Deploy from a branch`
- **Branch**：`main`，目录选 **`/ (root)`** → Save

等 1–3 分钟（Actions 里能看到 `pages build and deployment` 跑完），打开上表对应地址即可。
之后每次改完本地：

```bash
git add -A && git commit -m "update" && git push
```

约 1 分钟自动重新发布。

### 可选：自定义域名

Settings → Pages → Custom domain 填域名 → 按提示在域名服务商配 CNAME 记录指向
`<你的用户名>.github.io`，再勾 Enforce HTTPS。同时可在仓库根目录加 `CNAME` 文件（一行域名）。

### 额外提醒

- 推之前记得把占位文案（`Your Name` / `you@example.com` / `github.com/yourname`）换成真实信息；
- 改了 `articles/*.md` 如果希望 `file://` 双击方式也同步，本地先 `node tools/build-articles.js` 再提交（走 Pages 访问则不需要，线上实时读 `.md`）；
- 想用 Vercel / Netlify：直接导入这个仓库、框架选 Static/Other 即可，无需任何构建命令。

## 性能与规范

- `main.css` 单文件 < 9KB；着色器按需初始化，页面没有可见 canvas 就不会请求 WebGPU 设备与上下文。
- 所有资源本地化，无第三方追踪；图片建议先压缩（如 squoosh）再放 `media/`，并加 `loading="lazy"`。
