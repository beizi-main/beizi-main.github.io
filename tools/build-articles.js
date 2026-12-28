/* =========================================================
   tools/build-articles.js — 把 articles/*.md 打包为内嵌数据
   用途：file:// 直接打开 article.html 时浏览器禁止 fetch 本地文件，
        此时 article.js 回退读取 window.ARTICLES 快照。
   用法：node tools/build-articles.js（在 my-website 目录下运行）
   ========================================================= */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const articlesDir = path.join(root, "articles");
const outFile = path.join(root, "assets", "articles-data.js");

const data = {};
for (const name of fs.readdirSync(articlesDir)) {
  if (!name.endsWith(".md")) continue;
  const slug = name.replace(/\.md$/, "");
  data[slug] = fs.readFileSync(path.join(articlesDir, name), "utf8");
}

const out =
  "/* 自动生成：node tools/build-articles.js（改完 articles/*.md 后重新运行） */\n" +
  "window.ARTICLES = " + JSON.stringify(data, null, 2) + ";\n";

fs.writeFileSync(outFile, out, "utf8");
console.log("已生成 " + path.relative(root, outFile) + "，共 " + Object.keys(data).length + " 篇文章：" + Object.keys(data).join(", "));
