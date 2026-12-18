/* Full-page flowing silk (raw WebGL, one fragment shader).
   Domain-warped noise gives slow folds of plum, rose, teal and gold;
   the pointer adds a soft light, scrolling warms the colours toward dawn. */
(() => {
  const cv = document.getElementById("silk");
  const gl = cv && cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const vs = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
  const fs = `precision highp float;
    uniform vec2 uR; uniform float uT; uniform vec2 uM; uniform float uS;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
    void main(){
      vec2 uv = gl_FragCoord.xy / uR;
      vec2 p = (gl_FragCoord.xy - 0.5 * uR) / uR.y;
      vec2 m = (uM - 0.5) * vec2(uR.x / uR.y, 1.0);
      p += (p - m) * 0.06 * exp(-dot(p - m, p - m) * 3.0);             // the silk bends around the pointer
      float t = uT * 0.035;
      vec2 q = vec2(fbm(p * 1.3 + t), fbm(p * 1.3 + vec2(5.2, 1.3) - t));
      vec2 w = vec2(fbm(p * 1.5 + 2.2 * q + vec2(1.7, 9.2) + t * 1.4), fbm(p * 1.5 + 2.2 * q + vec2(8.3, 2.8) - t));
      float f = fbm(p * 1.1 + 2.6 * w);
      float fold = pow(0.5 + 0.5 * sin(f * 10.0 + w.x * 5.0 + uT * 0.15), 3.0);
      vec3 night = vec3(0.965, 0.933, 0.91), plum = vec3(0.937, 0.851, 0.835), rose = vec3(1.0, 0.99, 0.97),
           teal = vec3(0.75, 0.79, 0.70), gold = vec3(0.91, 0.863, 0.796);   // cream, blush, light, eucalyptus, ivory
      vec3 col = mix(night, plum, smoothstep(0.25, 0.85, f));
      col = mix(col, teal, smoothstep(0.45, 0.95, w.y) * 0.5);
      col = mix(col, rose, fold * 0.35 * smoothstep(0.3, 0.9, f));
      col *= 0.95 + 0.05 * fold;                                          // soft shade in the folds
      col = mix(col, gold, (1.0 - fold) * 0.18);
      col = mix(col, vec3(1.0), exp(-dot(p - m, p - m) * 6.0) * 0.18);  // pointer light
      col = mix(col, col * vec3(1.0, 0.985, 0.97), uS); // toward dawn as you scroll
      col *= 0.95 + 0.05 * smoothstep(0.0, 1.0, uv.y);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (k) => gl.getUniformLocation(pr, k), uR = U("uR"), uT = U("uT"), uM = U("uM"), uS = U("uS");
  document.documentElement.classList.add("has-silk");

  const SCALE = 0.45;                                                   // low-res render: cheap, and the upscale makes it softer
  function resize() { cv.width = Math.ceil(innerWidth * SCALE); cv.height = Math.ceil(innerHeight * SCALE); gl.viewport(0, 0, cv.width, cv.height); }
  addEventListener("resize", resize); resize();

  const m = { x: 0.5, y: 0.6, tx: 0.5, ty: 0.6 };
  addEventListener("pointermove", (e) => { m.tx = e.clientX / innerWidth; m.ty = 1 - e.clientY / innerHeight; }, { passive: true });
  const t0 = performance.now();
  (function frame(now) {
    requestAnimationFrame(frame);
    m.x += (m.tx - m.x) * 0.03; m.y += (m.ty - m.y) * 0.03;
    const s = Math.min(scrollY / Math.max(document.body.scrollHeight - innerHeight, 1), 1);
    gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, reduce ? 20 : (now - t0) / 1000);
    gl.uniform2f(uM, m.x, m.y); gl.uniform1f(uS, s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  })(t0);
})();
