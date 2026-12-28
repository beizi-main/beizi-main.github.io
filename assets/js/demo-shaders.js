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
