/* ===== main.js ===== */
/* =========================================================
   main.js — 主题切换 / 导航高亮 / 移动端汉堡菜单
   ========================================================= */
(function () {
  // ---- 主题切换（v2 默认米白浅色，可切深色；记忆到 localStorage）----
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");

  var btn = document.getElementById("themeToggle");
  if (btn) btn.addEventListener("click", function () {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "dark");
    try { localStorage.setItem("theme", isDark ? "light" : "dark"); } catch (e) {}
    btn.textContent = isDark ? "🌙" : "☀️";
  });
  if (btn) btn.textContent = document.documentElement.getAttribute("data-theme") === "dark" ? "☀️" : "🌙";

  // ---- 当前页导航高亮 ----
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav .links a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (href === path || (path === "" && href === "index.html")) a.classList.add("active");
  });

  // ---- 移动端汉堡菜单 ----
  var navToggle = document.getElementById("navToggle");
  if (navToggle) navToggle.addEventListener("click", function () {
    document.querySelector(".nav .links").classList.toggle("open");
  });

  // ---- 年份 ----
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();

/* ===== demo-shaders.js ===== */
/* =========================================================
   demo-shaders.js — 原生 WebGL 着色器 demo（零依赖，不引 Three.js）
   每个工厂函数返回 { attach(canvas), detach() }
   ========================================================= */

/** 通用：创建 WebGL 上下文与 program */
function createGL(canvas, fragSrc) {
  var gl = canvas.getContext("webgl", { antialias: true });
  if (!gl) return null;

  var vsrc = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s)); return null;
    }
    return s;
  }
  var vs = sh(gl.VERTEX_SHADER, vsrc), fs = sh(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  return { gl: gl, prog: prog };
}

/** demo1：流动渐变噪声 — 沉浸式背景动画 */
function demoFlow() {
  var frag = [
    "precision highp float;",
    "uniform float t; uniform vec2 res;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
    "float noise(vec2 p){",
    "  vec2 i = floor(p), f = fract(p);",
    "  vec2 u = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),",
    "             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);",
    "}",
    "float fbm(vec2 p){",
    "  float v = 0.0, a = 0.5;",
    "  for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.0; a *= 0.5; }",
    "  return v;",
    "}",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / res;",
    "  vec2 q = uv * 3.0;",
    "  q += vec2(fbm(q + t * 0.15), fbm(q + 5.2 + t * 0.12));",
    "  float f = fbm(q + t * 0.1);",
    "  vec3 c1 = vec3(0.05, 0.12, 0.28);",
    "  vec3 c2 = vec3(0.25, 0.45, 0.85);",
    "  vec3 c3 = vec3(0.65, 0.50, 0.95);",
    "  vec3 col = mix(c1, c2, smoothstep(0.2, 0.7, f));",
    "  col = mix(col, c3, smoothstep(0.65, 1.0, f) * 0.7);",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");
  return makeRunner(frag, ["t", "res"], function (u, gl, canvas, now) {
    gl.uniform1f(u.t, now * 0.001);
    gl.uniform2f(u.res, canvas.width, canvas.height);
  });
}

/** demo2：鼠标交互光晕 + 波纹（把 pointer 传进着色器） */
function demoRipple() {
  var frag = [
    "precision highp float;",
    "uniform float t; uniform vec2 res; uniform vec2 mouse;",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / res;",
    "  vec2 m = mouse / res;",
    "  float d = distance(uv, vec2(m.x, 1.0 - m.y));",
    "  float glow = 0.06 / (d * d + 0.015);",
    "  float ripple = sin(d * 60.0 - t * 3.0) * exp(-d * 5.0) * 0.5;",
    "  vec3 base = mix(vec3(0.03,0.05,0.10), vec3(0.10,0.16,0.30), uv.y);",
    "  vec3 glowC = mix(vec3(0.3,0.6,1.0), vec3(0.7,0.5,1.0), uv.x);",
    "  vec3 col = base + glowC * glow * 0.55 + glowC * ripple * 0.4;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");
  var runner = makeRunner(frag, ["t", "res", "mouse"], function (u, gl, canvas, now) {
    gl.uniform1f(u.t, now * 0.001);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform2f(u.mouse, runner._mx || canvas.width / 2, runner._my || canvas.height / 2);
  });
  runner.onPointer = function (e) {
    var r = e.target.getBoundingClientRect();
    runner._mx = (e.clientX - r.left) * (e.target.width / r.width);
    runner._my = (e.clientY - r.top) * (e.target.height / r.height);
  };
  return runner;
}

/** demo3：旋转的分形万花筒（点击切换形态） */
function demoKaleido() {
  var frag = [
    "precision highp float;",
    "uniform float t; uniform vec2 res; uniform float seed;",
    "void main(){",
    "  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);",
    "  float r = length(uv);",
    "  float ang = atan(uv.y, uv.x) + t * 0.15;",
    "  float k = 6.0 + floor(seed);",           // 镜像段数随点击变化
    "  ang = mod(ang, 6.2832 / k);",
    "  ang = abs(ang - 3.1416 / k);",
    "  vec2 m = vec2(cos(ang), sin(ang)) * r;",
    "  float s = sin(m.x * 24.0 + t * 1.2) * sin(m.y * 24.0 - t * 0.9);",
    "  float rings = sin(r * 30.0 - t * 2.0);",
    "  float v = s * rings;",                   // -1..1 镜像条纹 × 环形波
    "  vec3 col = mix(vec3(0.03, 0.06, 0.14), vec3(0.35, 0.60, 1.00), 0.5 + 0.5 * v);",
    "  col = mix(col, vec3(0.80, 0.50, 1.00), smoothstep(0.25, 0.9, r) * (0.5 + 0.5 * v) * 0.6);",
    "  col *= 1.0 - 0.55 * smoothstep(0.55, 1.15, r);",  // 暗角聚焦中心
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");
  var runner = makeRunner(frag, ["t", "res", "seed"], function (u, gl, canvas, now) {
    gl.uniform1f(u.t, now * 0.001);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.seed, runner._seed || 0);
  });
  runner.onPointer = function () {
    runner._seed = ((runner._seed || 0) + 1) % 6; // 点击切换对称段数
  };
  return runner;
}

/** 动画循环骨架：处理 DPR、resize、指针事件 */
function makeRunner(frag, uniformNames, setUniforms) {
  var state = { _runner: null, onPointer: null };
  var raf = null, ctx = null;

  function sizeCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
  }

  state.attach = function (canvas) {
    sizeCanvas(canvas);
    ctx = createGL(canvas, frag);
    if (!ctx) { canvas.replaceWith(Object.assign(document.createElement("p"), { textContent: "当前浏览器不支持 WebGL" })); return; }
    var u = {};
    uniformNames.forEach(function (n) { u[n] = ctx.gl.getUniformLocation(ctx.prog, n); });

    function frame(now) {
      setUniforms(u, ctx.gl, canvas, now);
      ctx.gl.drawArrays(ctx.gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    var onResize = function () { sizeCanvas(canvas); };
    window.addEventListener("resize", onResize);

    if (state.onPointer) {
      canvas.addEventListener("pointermove", function (e) { state.onPointer(e); });
      canvas.addEventListener("pointerdown", function (e) { state.onPointer(e); });
    }
    state._cleanup = function () {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  };
  state.detach = function () { if (state._cleanup) state._cleanup(); };
  return state;
}

/* ===== demo-3d.js ===== */
/* =========================================================
   demo-3d.js — 首屏 WebGL 3D 展示卡（原生 WebGL，零依赖）
   参数化圆环面 · Phong 光照 · 材质/线框切换 · 拖拽旋转 + 惯性
   ========================================================= */
var HeroTorus = (function () {

  // ---------- 极简 mat4 工具 ----------
  function mat4Identity() { return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
  function mat4Mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    }
    return o;
  }
  function mat4Perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  }
  function mat4RotXY(rx, ry) {          // 先绕 X 再绕 Y
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    var Rx = [1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1];
    var Ry = [cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1];
    return mat4Mul(Ry, Rx);
  }

  // ---------- 圆环面网格（解析法线） ----------
  function buildTorus(R, r, NU, NV) {
    var pos = [], nor = [], tri = [], line = [];
    for (var i = 0; i <= NU; i++) {
      var u = i / NU * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      for (var j = 0; j <= NV; j++) {
        var v = j / NV * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        pos.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
        nor.push(cv * cu, sv, cv * su);
      }
    }
    var at = function (i, j) { return i * (NV + 1) + j; };
    for (var i2 = 0; i2 < NU; i2++) for (var j2 = 0; j2 < NV; j2++) {
      var a = at(i2,j2), b = at(i2+1,j2), c = at(i2+1,j2+1), d = at(i2,j2+1);
      tri.push(a,b,c, a,c,d);
      if (i2 % 2 === 0) line.push(a,b);          // 沿 u 的经线
      if (j2 % 2 === 0) line.push(a,d);          // 沿 v 的纬线
    }
    return {
      pos: new Float32Array(pos), nor: new Float32Array(nor),
      tri: new Uint16Array(tri), line: new Uint16Array(line),
      triCount: tri.length, lineCount: line.length
    };
  }

  var VSH = [
    "attribute vec3 p; attribute vec3 n;",
    "uniform mat4 mvp; uniform mat4 model;",
    "varying vec3 vn;",
    "void main(){",
    "  gl_Position = mvp * vec4(p, 1.0);",
    "  vn = mat3(model[0].xyz, model[1].xyz, model[2].xyz) * n;",
    "}"
  ].join("\n");

  var FSH = [
    "precision highp float;",
    "varying vec3 vn;",
    "uniform float wire;",
    "void main(){",
    "  if (wire > 0.5) { gl_FragColor = vec4(0.92, 0.30, 0.22, 1.0); return; }", // 线框 = 红色
    "  vec3 N = normalize(vn);",
    "  vec3 L = normalize(vec3(0.45, 0.8, 0.6));",
    "  vec3 V = normalize(vec3(0.0, 0.35, 1.0));",
    "  float diff = max(dot(N, L), 0.0);",
    "  vec3 H = normalize(L + V);",
    "  float spec = pow(max(dot(N, H), 0.0), 42.0);",
    "  vec3 base = vec3(0.78, 0.80, 0.84);",                                    // 银灰金属
    "  vec3 amb = base * 0.30 * (0.7 + 0.3 * N.y);",
    "  vec3 col = amb + base * diff * 0.85 + vec3(1.0) * spec * 0.9;",
    "  col = pow(col, vec3(1.0 / 1.9));",                                       // gamma 提亮
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function attach(canvas) {
    var gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl) { canvas.replaceWith(Object.assign(document.createElement("p"), { textContent: "当前浏览器不支持 WebGL" })); return; }

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VSH));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FSH));
    gl.linkProgram(prog); gl.useProgram(prog);

    var mesh = buildTorus(1.0, 0.42, 64, 28);
    var pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, mesh.pos, gl.STATIC_DRAW);
    var nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, mesh.nor, gl.STATIC_DRAW);
    var tb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.tri, gl.STATIC_DRAW);
    var lb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.line, gl.STATIC_DRAW);

    var locP = gl.getAttribLocation(prog, "p"), locN = gl.getAttribLocation(prog, "n");
    var uMVP = gl.getUniformLocation(prog, "mvp");
    var uModel = gl.getUniformLocation(prog, "model");
    var uWire = gl.getUniformLocation(prog, "wire");

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    // 交互状态
    var rx = 0.42, ry = 0.6, vy = 0.006, dragging = false, lx = 0, ly = 0;
    var wire = false;

    canvas.addEventListener("pointerdown", function (e) { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      ry += (e.clientX - lx) * 0.011; rx += (e.clientY - ly) * 0.011;
      vy = (e.clientX - lx) * 0.0011;
      lx = e.clientX; ly = e.clientY;
    });
    canvas.addEventListener("pointerup", function () { dragging = false; });

    // 材质 / 线框 切换
    document.querySelectorAll("[data-torus-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        wire = b.getAttribute("data-torus-mode") === "wire";
        document.querySelectorAll("[data-torus-mode]").forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, rect.width * dpr);
      canvas.height = Math.max(1, rect.height * dpr);
    }
    window.addEventListener("resize", size);
    size();

    function frame() {
      if (!dragging) ry += vy;                 // 惯性自转
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      var model = mat4RotXY(rx, ry);
      var proj = mat4Perspective(0.7, canvas.width / canvas.height, 0.1, 10);
      var view = mat4Identity();
      view[14] = -3.1;                         // 平移相机
      var mvp = mat4Mul(proj, mat4Mul(view, model));

      gl.uniformMatrix4fv(uMVP, false, new Float32Array(mvp));
      gl.uniformMatrix4fv(uModel, false, new Float32Array(model));
      gl.uniform1f(uWire, wire ? 1 : 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.enableVertexAttribArray(locP); gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.enableVertexAttribArray(locN); gl.vertexAttribPointer(locN, 3, gl.FLOAT, false, 0, 0);

      if (wire) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lb);
        gl.drawElements(gl.LINES, mesh.lineCount, gl.UNSIGNED_SHORT, 0);
      } else {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tb);
        gl.drawElements(gl.TRIANGLES, mesh.triCount, gl.UNSIGNED_SHORT, 0);
      }
      requestAnimationFrame(frame);
    }
    frame();
  }

  return { attach: attach };
})();

