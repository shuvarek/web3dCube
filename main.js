/* Pure WebGL rotating cube. Drag with finger or mouse to rotate. */
(function () {
  "use strict";

  var canvas = document.getElementById("cube-canvas");
  var gl = canvas.getContext("webgl", { antialias: true }) ||
           canvas.getContext("experimental-webgl", { antialias: true });
  if (!gl) {
    document.body.innerHTML = "<p style='color:#fff;padding:2em'>Twoja przeglądarka nie obsługuje WebGL.</p>";
    return;
  }

  /* ---------- Shaders ---------- */
  var vsSource =
    "attribute vec3 aPosition;" +
    "attribute vec3 aColor;" +
    "uniform mat4 uModel;" +
    "uniform mat4 uView;" +
    "uniform mat4 uProjection;" +
    "varying vec3 vColor;" +
    "varying vec3 vNormal;" +
    "void main() {" +
    "  vec4 world = uModel * vec4(aPosition, 1.0);" +
    "  gl_Position = uProjection * uView * world;" +
    "  vColor = aColor;" +
    "  vNormal = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * vec3(0.0, 0.0, 1.0);" +
    "}";

  var fsSource =
    "precision mediump float;" +
    "varying vec3 vColor;" +
    "void main() {" +
    "  gl_FragColor = vec4(vColor, 1.0);" +
    "}";

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  var program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  /* ---------- Cube geometry: 36 vertices, colored faces ---------- */
  var faceColors = [
    [1.00, 0.35, 0.35], // front  - red
    [0.35, 1.00, 0.45], // back   - green
    [0.40, 0.60, 1.00], // top    - blue
    [1.00, 0.85, 0.30], // bottom - yellow
    [1.00, 0.60, 0.25], // right  - orange
    [0.75, 0.45, 1.00]  // left   - purple
  ];

  var positions = [];
  var colors = [];
  var faces = [
    { normal: [0, 0, 1],  corners: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { normal: [0, 0, -1], corners: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
    { normal: [0, 1, 0],  corners: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { normal: [0, -1, 0], corners: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
    { normal: [1, 0, 0],  corners: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { normal: [-1, 0, 0], corners: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] }
  ];

  faces.forEach(function (face, i) {
    var c = face.corners;
    var idx = [0, 1, 2, 0, 2, 3];
    idx.forEach(function (k) {
      var p = c[k];
      positions.push(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5);
      colors.push(faceColors[i][0], faceColors[i][1], faceColors[i][2]);
    });
  });

  function buffer(data) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  }

  var posBuf = buffer(positions);
  var colBuf = buffer(colors);

  var aPosition = gl.getAttribLocation(program, "aPosition");
  var aColor = gl.getAttribLocation(program, "aColor");
  gl.enableVertexAttribArray(aPosition);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(aColor);
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
  gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);

  var uModel = gl.getUniformLocation(program, "uModel");
  var uView = gl.getUniformLocation(program, "uView");
  var uProjection = gl.getUniformLocation(program, "uProjection");

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.063, 0.063, 0.094, 1.0);

  /* ---------- Matrix helpers (column-major) ---------- */
  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2);
    var nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function rotationXY(rx, ry) {
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    // R = Ry * Rx
    return new Float32Array([
      cy, 0, -sy, 0,
      sy * sx, cx, cy * sx, 0,
      sy * cx, -sx, cy * cx, 0,
      0, 0, 0, 1
    ]);
  }

  /* ---------- Interaction: pointer drag with inertia ---------- */
  var rotX = -0.5;  // initial tilt
  var rotY = 0.7;
  var velX = 0;
  var velY = 0;
  var dragging = false;
  var lastX = 0;
  var lastY = 0;

  function pointerDown(x, y) {
    dragging = true;
    lastX = x;
    lastY = y;
    velX = 0;
    velY = 0;
    canvas.classList.add("dragging");
  }

  function pointerMove(x, y) {
    if (!dragging) return;
    var dx = x - lastX;
    var dy = y - lastY;
    lastX = x;
    lastY = y;
    rotY += dx * 0.01;
    rotX += dy * 0.01;
    velY = dx * 0.01;
    velX = dy * 0.01;
  }

  function pointerUp() {
    dragging = false;
    canvas.classList.remove("dragging");
  }

  canvas.addEventListener("mousedown", function (e) { pointerDown(e.clientX, e.clientY); });
  window.addEventListener("mousemove", function (e) { pointerMove(e.clientX, e.clientY); });
  window.addEventListener("mouseup", pointerUp);

  canvas.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) pointerDown(e.touches[0].clientX, e.touches[0].clientY);
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (e) {
    if (e.touches.length === 1) pointerMove(e.touches[0].clientX, e.touches[0].clientY);
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchend", pointerUp);
  canvas.addEventListener("touchcancel", pointerUp);

  /* ---------- Resize ---------- */
  function resize() {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth * dpr;
    var h = canvas.clientHeight * dpr;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  /* ---------- Render loop ---------- */
  var view = new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, -4, 1
  ]);

  function frame() {
    resize();

    if (!dragging) {
      rotX += velX;
      rotY += velY;
      velX *= 0.95;  // inertia damping
      velY *= 0.95;
      if (Math.abs(velX) < 1e-5) velX = 0;
      if (Math.abs(velY) < 1e-5) velY = 0;
    }

    var proj = perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
    var model = rotationXY(rotX, rotY);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uProjection, false, proj);
    gl.uniformMatrix4fv(uView, false, view);
    gl.uniformMatrix4fv(uModel, false, model);
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
