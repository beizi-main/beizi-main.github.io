---
title: 示例文章：Markdown + LaTeX + 代码段
date: 2026-12-28
tags: 写作、模板
---

# 示例文章：Markdown + LaTeX + 代码段

这是一篇用 **Markdown** 写的示例文章，展示本站文章页的三种核心能力：Markdown 排版、LaTeX 数学公式、以及带语法高亮的代码片段。

## Markdown 基础排版

支持 CommonMark/GFM 常见语法：**加粗**、*斜体*、`行内代码`、[链接](https://example.com)、列表、引用、表格、图片等。

> 写新文章只需两步：把 Markdown 发到 `articles/` 目录，再在文章列表页加一张卡片（链接 `article.html?p=文件名`）。

- 标题、列表、引用、表格都走同一套排版样式
- 代码块自动高亮（支持 js / ts / bash / python / java / json / glsl 等）
- 数学公式行内、块级都支持

## 代码片段

```js
// 一段 JS：带语法高亮，支持滚动
function fib(n) {
  let a = 0, b = 1;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}
console.log(fib(10)); // 55
```

```glsl
// GLSL 片段（本站 demo 已迁移到 WebGPU + WGSL）
precision highp float;
uniform float t;
void main() {
  vec2 uv = gl_FragCoord.xy / 400.0;
  float d = length(uv - 0.5);
  gl_FragColor = vec4(0.2, 0.5, 1.0, 0.4 + 0.6 * sin(d * 8.0 - t));
}
```

```bash
# 本地预览
python -m http.server 8000 --directory my-website
```

```python
def quicksort(xs):
    if len(xs) <= 1:
        return xs
    pivot = xs[len(xs) // 2]
    return quicksort([x for x in xs if x < pivot]) \
         + [x for x in xs if x == pivot] \
         + quicksort([x for x in xs if x > pivot])
```

## 数学公式

行内公式：质能方程 $E = mc^2$，复杂度 $O(n\log n)$，求和 $\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$。

块级公式（独立居中）：

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

矩阵与行列式：

$$
A = \begin{pmatrix} a & b \\ c & d \end{pmatrix}, \qquad \det(A) = ad - bc
$$

多行对齐公式：

$$
\begin{aligned}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
\nabla \cdot \mathbf{B} &= 0 \\
\nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t}
\end{aligned}
$$

## 一个小表格

| 语法 | 写法 | 效果 |
|---|---|---|
| 行内公式 | `$...$` | 行内渲染 |
| 块级公式 | `$$...$$` | 居中块级 |
| 代码块 | 三个反引号 + 语言名 | 语法高亮 |

写新文章：复制 `articles/template.md`，改好内容后在 `articles.html` 加卡片；首页 `index.html` 里对应的卡片也照葫芦画瓢。
