/* =========================================================
   article.js — Markdown + LaTeX + 代码高亮 文章渲染器
   用法：article.html?p=<slug>  → 读取 articles/<slug>.md
   依赖（已本地化到 assets/vendor/）：marked、KaTeX、Prism
   ========================================================= */
(async function () {
  var params = new URLSearchParams(location.search);
  var slug = params.get("p") || "hello-world";
  var titleEl = document.getElementById("md-title");
  var metaEl = document.getElementById("md-meta");
  var bodyEl = document.getElementById("md-body");

  var res = null;
  try { res = await fetch("articles/" + encodeURIComponent(slug) + ".md"); } catch (e) { res = null; }
  var raw = null;
  if (res && res.ok) {
    raw = await res.text();                       // http(s)：实时读 .md
  } else if (window.ARTICLES && typeof window.ARTICLES[slug] === "string") {
    raw = window.ARTICLES[slug];                  // file://：用 build-articles.js 生成的内嵌快照
  } else {
    titleEl.textContent = "文章不存在";
    bodyEl.innerHTML =
      "<p>找不到 <code>articles/" + slug + ".md</code>。</p>" +
      "<ul>" +
      "<li>检查链接里的 <code>?p=</code> 参数是否和 <code>articles/</code> 下的文件名一致（不带 <code>.md</code>）；</li>" +
      "<li>如果你直接双击打开了本页（<code>file://</code> 协议），浏览器会拦截对本地文件的读取——" +
      "请在 <code>my-website</code> 目录运行 <code>node tools/build-articles.js</code> 刷新内嵌快照，" +
      "或用 <code>python -m http.server 8000</code> 起本地服务后访问 <code>http://localhost:8000/article.html?p=" + slug + "</code>。</li>" +
      "</ul>";
    return;
  }

  // ---- frontmatter（title / date / tags，可省略）----
  var fm = {};
  var m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (m) {
    m[1].split(/\r?\n/).forEach(function (line) {
      var kv = line.match(/^(\w+)\s*:\s*(.*)$/);
      if (kv) fm[kv[1].trim()] = kv[2].trim();
    });
    raw = raw.slice(m[0].length);
  }
  // 正文第一个 # 标题：有 frontmatter title 就删掉它避免重复；没有就拿它当标题
  var h = raw.match(/^#\s+(.+)$/m);
  if (h) {
    if (!fm.title) fm.title = h[1].trim();
    raw = raw.replace(h[0], "");
  }

  // ---- 数学公式保护：先于 marked 把 $...$ / $$...$$ 换成占位符 ----
  // 注意：跳过代码围栏，也跳过行内代码（否则 `$$...$$` 这种表格内写法会被误伤）
  var store = [];      // 数学公式
  var codeStore = [];  // 行内代码
  function pushDisplay(tex) {
    store.push({ display: true, tex: tex.trim() });
    return "\n\n@@MATH" + (store.length - 1) + "@@\n\n";
  }
  function inlineReplace(line) {
    // 先把行内代码 `...` 摘出来占位
    line = line.replace(/`([^`]+)`/g, function (_, c) {
      codeStore.push(c);
      return "@@CODE" + (codeStore.length - 1) + "@@";
    });
    // 单行块级 $$...$$
    line = line.replace(/\$\$([^$]+?)\$\$/g, function (_, t) { return pushDisplay(t); });
    // 行内 $...$
    line = line.replace(/(^|[^\\$])\$([^$\n]+?)\$/g, function (m0, pre, t) {
      store.push({ display: false, tex: t.trim() });
      return pre + "@@MATH" + (store.length - 1) + "@@";
    });
    return line;
  }
  function protectMath(src) {
    var lines = src.split(/\r?\n/), out = [], inFence = false, buf = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^\s*```/.test(line)) { inFence = !inFence; out.push(line); continue; }
      if (inFence) { out.push(line); continue; }

      if (buf !== null) {                      // 正在收集多行 $$ 块
        var endIdx = line.indexOf("$$");
        if (endIdx !== -1) {
          buf.push(line.slice(0, endIdx));
          out.push(pushDisplay(buf.join("\n")));
          buf = null;
          var tail = line.slice(endIdx + 2);
          if (tail.trim()) out.push(inlineReplace(tail));
        } else { buf.push(line); }
        continue;
      }
      var first = line.indexOf("$$");
      if (first !== -1 && line.indexOf("$$", first + 2) === -1) {
        // 多行块开始
        var head = line.slice(0, first);
        out.push(head.trim() ? inlineReplace(head) : "");
        buf = [line.slice(first + 2)];
        continue;
      }
      out.push(inlineReplace(line));
    }
    return out.join("\n");
  }

  // ---- 渲染 marked ----
  var md = protectMath(raw);
  var html = marked.parse(md, { gfm: true });
  bodyEl.innerHTML = html;

  // ---- 还原占位符：数学 → KaTeX 定界文本；行内代码 → <code> ----
  (function restoreTokens(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      if (text.indexOf("@@") === -1) return;
      var frag = document.createDocumentFragment();
      var re = /@@(MATH|CODE)(\d+)@@/g, last = 0, mm;
      while ((mm = re.exec(text))) {
        if (mm.index > last) frag.appendChild(document.createTextNode(text.slice(last, mm.index)));
        if (mm[1] === "MATH") {
          var item = store[+mm[2]];
          if (item) {
            var span = document.createElement("span");
            span.className = item.display ? "math math-display" : "math";
            span.textContent = item.display ? "\\[" + item.tex + "\\]" : "\\(" + item.tex + "\\)";
            frag.appendChild(span);
          }
        } else {
          var code = document.createElement("code");
          code.textContent = codeStore[+mm[2]] || "";
          frag.appendChild(code);
        }
        last = re.lastIndex;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  })(bodyEl);

  // ---- 标题 / meta ----
  document.title = (fm.title || slug) + " · 我的技术主页";
  titleEl.textContent = fm.title || slug;
  metaEl.textContent = [fm.date, fm.tags ? "标签：" + fm.tags : ""].filter(Boolean).join(" · ");

  // ---- 代码高亮 ----
  if (window.Prism) Prism.highlightAllUnder(bodyEl);

  // ---- 数学排版（KaTeX auto-render）----
  if (window.renderMathInElement) {
    renderMathInElement(bodyEl, {
      delimiters: [
        { left: "\\[", right: "\\]", display: true },
        { left: "\\(", right: "\\)", display: false }
      ],
      throwOnError: false,
      ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option"]
    });
  }
})();
