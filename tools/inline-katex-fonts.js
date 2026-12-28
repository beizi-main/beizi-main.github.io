/* tools/inline-katex-fonts.js — 把 KaTeX 的 woff2 字体以 data URI 内联进 katex.min.css
   目的：减少上传文件数（20 个字体文件 → 0，全并进 1 个 CSS），绕开公司网关上传配额。 */
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "assets", "vendor", "katex");
const cssPath = path.join(dir, "katex.min.css");
let css = fs.readFileSync(cssPath, "utf8");

const re = /url\(fonts\/([\w-]+)\.woff2\) format\("woff2"\),url\(fonts\/[\w-]+\.woff\) format\("woff"\),url\(fonts\/[\w-]+\.ttf\) format\("truetype"\)/g;
let missing = 0, count = 0;
css = css.replace(re, function (m, name) {
  const fp = path.join(dir, "fonts", name + ".woff2");
  if (!fs.existsSync(fp)) { missing++; console.error("缺少字体文件:", name); return m; }
  count++;
  return "url(data:font/woff2;base64," + fs.readFileSync(fp).toString("base64") + ') format("woff2")';
});
fs.writeFileSync(cssPath, css);
console.log("内联字体数:", count, "缺失:", missing, "CSS 大小:", css.length);
