/* =========================================================
   demo-3d.js — 首屏 WebGPU 3D 展示卡（原生 WebGPU + WGSL，零依赖）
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

  // ---------- WGSL：Phong 光照 + 线框标记 ----------
  // Uniforms 布局（160 字节）：mvp 0..63，model 64..127，wire 128，_pad 144..159
  var WGSL = [
    "struct Uniforms {",
    "  mvp: mat4x4<f32>,",
    "  model: mat4x4<f32>,",
    "  wire: f32,",
    "  _pad: vec3<f32>,",
    "};",
    "@group(0) @binding(0) var<uniform> uni: Uniforms;",
    "",
    "struct VOut {",
    "  @builtin(position) position: vec4<f32>,",
    "  @location(0) vn: vec3<f32>,",
    "};",
    "",
    "@vertex fn vs(@location(0) p: vec3<f32>, @location(1) n: vec3<f32>) -> VOut {",
    "  var o: VOut;",
    "  o.position = uni.mvp * vec4<f32>(p, 1.0);",
    "  o.vn = mat3x3<f32>(uni.model[0].xyz, uni.model[1].xyz, uni.model[2].xyz) * n;",
    "  return o;",
    "}",
    "",
    "@fragment fn fs(inp: VOut) -> @location(0) vec4<f32> {",
    "  if (uni.wire > 0.5) { return vec4<f32>(0.92, 0.30, 0.22, 1.0); }",   // 线框 = 红色
    "  let N = normalize(inp.vn);",
    "  let L = normalize(vec3<f32>(0.45, 0.8, 0.6));",
    "  let V = normalize(vec3<f32>(0.0, 0.35, 1.0));",
    "  let diff = max(dot(N, L), 0.0);",
    "  let H = normalize(L + V);",
    "  let spec = pow(max(dot(N, H), 0.0), 42.0);",
    "  let base = vec3<f32>(0.78, 0.80, 0.84);",                              // 银灰金属
    "  let amb = base * 0.30 * (0.7 + 0.3 * N.y);",
    "  var col = amb + base * diff * 0.85 + vec3<f32>(1.0, 1.0, 1.0) * spec * 0.9;",
    "  col = pow(col, vec3<f32>(1.0 / 1.9));",                                // gamma 提亮
    "  return vec4<f32>(col, 1.0);",
    "}"
  ].join("\n");

  function fallback(canvas) {
    canvas.replaceWith(Object.assign(document.createElement("p"), { textContent: "当前浏览器不支持 WebGPU" }));
  }

  function attach(canvas) {
    if (!navigator.gpu) { fallback(canvas); return; }
    navigator.gpu.requestAdapter().then(function (adapter) {
      if (!adapter) return null;
      return adapter.requestDevice();
    }).then(function (device) {
      if (!device) { fallback(canvas); return; }
      start(canvas, device);
    }).catch(function (err) {
      console.error("[HeroTorus] WebGPU 初始化失败：", err);
      fallback(canvas);
    });
  }

  function start(canvas, device) {
    var context = canvas.getContext("webgpu");
    if (!context) { fallback(canvas); return; }
    var format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device: device, format: format, alphaMode: "premultiplied" });

    var mesh = buildTorus(1.0, 0.42, 64, 28);

    function vbuf(data) {
      var b = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(b, 0, data);
      return b;
    }
    function ibuf(data) {
      var b = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(b, 0, data);
      return b;
    }
    var posBuf = vbuf(mesh.pos), norBuf = vbuf(mesh.nor);
    var triBuf = ibuf(mesh.tri), lineBuf = ibuf(mesh.line);

    // uniform：40 个 float = 160 字节（mvp / model / wire）
    var uniBuf = device.createBuffer({ size: 160, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    var uniData = new Float32Array(40);

    var module = device.createShaderModule({ code: WGSL });
    var bgl = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } }]
    });
    var pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });

    var vertexBuffers = [
      { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }] },
      { arrayStride: 12, attributes: [{ shaderLocation: 1, offset: 0, format: "float32x3" }] }
    ];

    function makePipeline(topology) {
      return device.createRenderPipeline({
        layout: pipelineLayout,
        vertex: { module: module, entryPoint: "vs", buffers: vertexBuffers },
        fragment: { module: module, entryPoint: "fs", targets: [{ format: format }] },
        primitive: { topology: topology, cullMode: "none" },
        depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" }
      });
    }
    var triPipeline = makePipeline("triangle-list");
    var linePipeline = makePipeline("line-list");

    var bindGroup = device.createBindGroup({
      layout: bgl,
      entries: [{ binding: 0, resource: { buffer: uniBuf } }]
    });

    // 深度纹理（随画布尺寸重建）
    var depthTex = null, depthView = null;
    function ensureDepth(w, h) {
      if (depthTex && depthTex.width === w && depthTex.height === h) return;
      if (depthTex) depthTex.destroy();
      depthTex = device.createTexture({
        size: [w, h], format: "depth24plus",
        usage: GPUTextureUsage.RENDER_ATTACHMENT
      });
      depthView = depthTex.createView();
    }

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
      ensureDepth(canvas.width, canvas.height);
    }
    window.addEventListener("resize", size);
    size();

    function frame() {
      if (!dragging) ry += vy;                 // 惯性自转

      var model = mat4RotXY(rx, ry);
      var proj = mat4Perspective(0.7, canvas.width / canvas.height, 0.1, 10);
      var view = mat4Identity();
      view[14] = -3.1;                         // 平移相机
      var mvp = mat4Mul(proj, mat4Mul(view, model));

      uniData.set(mvp, 0);
      uniData.set(model, 16);
      uniData[32] = wire ? 1 : 0;
      device.queue.writeBuffer(uniBuf, 0, uniData);

      ensureDepth(canvas.width, canvas.height);

      var encoder = device.createCommandEncoder();
      var pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: "clear", storeOp: "store"
        }],
        depthStencilAttachment: {
          view: depthView, depthClearValue: 1.0,
          depthLoadOp: "clear", depthStoreOp: "store"
        }
      });
      pass.setPipeline(wire ? linePipeline : triPipeline);
      pass.setBindGroup(0, bindGroup);
      pass.setVertexBuffer(0, posBuf);
      pass.setVertexBuffer(1, norBuf);
      pass.setIndexBuffer(wire ? lineBuf : triBuf, "uint16");
      pass.drawIndexed(wire ? mesh.lineCount : mesh.triCount);
      pass.end();
      device.queue.submit([encoder.finish()]);

      requestAnimationFrame(frame);
    }
    frame();
  }

  return { attach: attach };
})();
