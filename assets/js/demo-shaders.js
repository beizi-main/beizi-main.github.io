/* =========================================================
   demo-shaders.js — 原生 WebGPU 着色器 demo（零依赖，不引 Three.js）
   每个工厂函数返回 { attach(canvas), detach() }
   ========================================================= */

/** 共用 WGSL：uniform 布局 + 全屏三角形顶点着色器
 *  Uniforms 布局（32 字节）：t 0, seed 4, res 8..15, mouse 16..23, _pad 24..31 */
var WGSL_COMMON = [
  "struct Uniforms {",
  "  t: f32, seed: f32,",
  "  res: vec2<f32>,",
  "  mouse: vec2<f32>,",
  "  _pad: vec2<f32>,",
  "};",
  "@group(0) @binding(0) var<uniform> uni: Uniforms;",
  "",
  "@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4<f32> {",
  "  var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));",
  "  return vec4<f32>(p[vi], 0.0, 1.0);",
  "}",
  ""
].join("\n");

/** demo1：流动渐变噪声 — 沉浸式背景动画 */
function demoFlow() {
  var frag = [
    "fn hash(p: vec2<f32>) -> f32 { return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453); }",
    "fn noise(p: vec2<f32>) -> f32 {",
    "  let i = floor(p);",
    "  let f = fract(p);",
    "  let uu = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(hash(i), hash(i + vec2<f32>(1.0, 0.0)), uu.x),",
    "             mix(hash(i + vec2<f32>(0.0, 1.0)), hash(i + vec2<f32>(1.0, 1.0)), uu.x), uu.y);",
    "}",
    "fn fbm(p0: vec2<f32>) -> f32 {",
    "  var p = p0;",
    "  var v = 0.0;",
    "  var a = 0.5;",
    "  for (var i = 0; i < 5; i = i + 1) { v = v + a * noise(p); p = p * 2.0; a = a * 0.5; }",
    "  return v;",
    "}",
    "@fragment fn fs(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {",
    "  let uv = vec2<f32>(pos.x, uni.res.y - pos.y) / uni.res;",
    "  var q = uv * 3.0;",
    "  let q1 = q + vec2<f32>(uni.t * 0.15, uni.t * 0.15);",
    "  let q2 = q + vec2<f32>(5.2 + uni.t * 0.12, 5.2 + uni.t * 0.12);",
    "  q = q + vec2<f32>(fbm(q1), fbm(q2));",
    "  let f = fbm(q + vec2<f32>(uni.t * 0.1, uni.t * 0.1));",
    "  let c1 = vec3<f32>(0.05, 0.12, 0.28);",
    "  let c2 = vec3<f32>(0.25, 0.45, 0.85);",
    "  let c3 = vec3<f32>(0.65, 0.50, 0.95);",
    "  var col = mix(c1, c2, smoothstep(0.2, 0.7, f));",
    "  col = mix(col, c3, smoothstep(0.65, 1.0, f) * 0.7);",
    "  return vec4<f32>(col, 1.0);",
    "}"
  ].join("\n");
  return makeRunner(frag, function (d, canvas) {
    d[2] = canvas.width; d[3] = canvas.height;
  });
}

/** demo2：鼠标交互光晕 + 波纹（把 pointer 传进着色器） */
function demoRipple() {
  var frag = [
    "@fragment fn fs(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {",
    "  let uv = vec2<f32>(pos.x, uni.res.y - pos.y) / uni.res;",
    "  let m = uni.mouse / uni.res;",
    "  let d = distance(uv, vec2<f32>(m.x, 1.0 - m.y));",
    "  let glow = 0.06 / (d * d + 0.015);",
    "  let ripple = sin(d * 60.0 - uni.t * 3.0) * exp(-d * 5.0) * 0.5;",
    "  let base = mix(vec3<f32>(0.03, 0.05, 0.10), vec3<f32>(0.10, 0.16, 0.30), uv.y);",
    "  let glowC = mix(vec3<f32>(0.3, 0.6, 1.0), vec3<f32>(0.7, 0.5, 1.0), uv.x);",
    "  let col = base + glowC * glow * 0.55 + glowC * ripple * 0.4;",
    "  return vec4<f32>(col, 1.0);",
    "}"
  ].join("\n");
  var runner = makeRunner(frag, function (d, canvas) {
    d[2] = canvas.width; d[3] = canvas.height;
    d[4] = runner._mx || canvas.width / 2;
    d[5] = runner._my || canvas.height / 2;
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
    "@fragment fn fs(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {",
    "  let uv = (pos.xy - 0.5 * uni.res) / min(uni.res.x, uni.res.y);",
    "  let r = length(uv);",
    "  var ang = atan2(uv.y, uv.x) + uni.t * 0.15;",
    "  let k = 6.0 + floor(uni.seed);",              // 镜像段数随点击变化
    "  let seg = 6.2832 / k;",
    "  ang = ang - seg * floor(ang / seg);",
    "  ang = abs(ang - 3.1416 / k);",
    "  let m = vec2<f32>(cos(ang), sin(ang)) * r;",
    "  let s = sin(m.x * 24.0 + uni.t * 1.2) * sin(m.y * 24.0 - uni.t * 0.9);",
    "  let rings = sin(r * 30.0 - uni.t * 2.0);",
    "  let v = s * rings;",                          // -1..1 镜像条纹 × 环形波
    "  var col = mix(vec3<f32>(0.03, 0.06, 0.14), vec3<f32>(0.35, 0.60, 1.00), 0.5 + 0.5 * v);",
    "  col = mix(col, vec3<f32>(0.80, 0.50, 1.00), smoothstep(0.25, 0.9, r) * (0.5 + 0.5 * v) * 0.6);",
    "  col = col * (1.0 - 0.55 * smoothstep(0.55, 1.15, r));",  // 暗角聚焦中心
    "  return vec4<f32>(col, 1.0);",
    "}"
  ].join("\n");
  var runner = makeRunner(frag, function (d, canvas) {
    d[1] = runner._seed || 0;
    d[2] = canvas.width; d[3] = canvas.height;
  });
  runner.onPointer = function () {
    runner._seed = ((runner._seed || 0) + 1) % 6; // 点击切换对称段数
  };
  return runner;
}

/** 动画循环骨架：处理 DPR、resize、指针事件（WebGPU 版） */
function makeRunner(frag, setUniforms) {
  var state = { _runner: null, onPointer: null };
  var raf = null, cleanup = null;

  function sizeCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
  }

  function fallback(canvas) {
    canvas.replaceWith(Object.assign(document.createElement("p"), { textContent: "当前浏览器不支持 WebGPU" }));
  }

  function start(canvas, device) {
    sizeCanvas(canvas);
    var context = canvas.getContext("webgpu");
    if (!context) { fallback(canvas); return; }
    var format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device: device, format: format, alphaMode: "opaque" });

    var module = device.createShaderModule({ code: WGSL_COMMON + frag });
    var pipeline = device.createRenderPipeline({
      layout: "auto",
      vertex: { module: module, entryPoint: "vs" },
      fragment: { module: module, entryPoint: "fs", targets: [{ format: format }] },
      primitive: { topology: "triangle-list" }
    });

    // uniform：8 个 float = 32 字节（t, seed, res, mouse）
    var uniBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    var uniData = new Float32Array(8);
    var bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: uniBuf } }]
    });

    function frame(now) {
      uniData[0] = now * 0.001;
      setUniforms(uniData, canvas);
      device.queue.writeBuffer(uniBuf, 0, uniData);

      var encoder = device.createCommandEncoder();
      var pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: "clear", storeOp: "store"
        }]
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    var onResize = function () { sizeCanvas(canvas); };
    window.addEventListener("resize", onResize);

    if (state.onPointer) {
      canvas.addEventListener("pointermove", function (e) { state.onPointer(e); });
      canvas.addEventListener("pointerdown", function (e) { state.onPointer(e); });
    }
    cleanup = function () {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }

  state.attach = function (canvas) {
    if (!navigator.gpu) { fallback(canvas); return; }
    navigator.gpu.requestAdapter().then(function (adapter) {
      if (!adapter) return null;
      return adapter.requestDevice();
    }).then(function (device) {
      if (!device) { fallback(canvas); return; }
      start(canvas, device);
    }).catch(function (err) {
      console.error("[demo-shaders] WebGPU 初始化失败：", err);
      fallback(canvas);
    });
  };
  state.detach = function () { if (cleanup) cleanup(); };
  return state;
}
