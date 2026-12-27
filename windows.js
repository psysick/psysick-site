// ☿ Hermes: the windows at the top of the page. Each is a film frame in two layers that shift with the
// pointer, the phone's tilt or, only if asked, the visitor's head. The camera picture never leaves the device.
(() => {
  const panes = [...document.querySelectorAll('.window')], ui = document.getElementById('look');
  if (!panes.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const say = t => ui.querySelector('small').textContent = t;
  const lim = (q, m = 1) => Math.max(-m, Math.min(m, q));
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D img,dep,bg;uniform vec2 view,scale;uniform float zoom;
    void main(){vec2 base=(vec2(v.x,1.-v.y)-.5)*scale/zoom+.5;vec2 f=base,b=base;
    for(int i=0;i<18;i++){f=mix(f,base+view*(texture2D(dep,f).r-.35),.35);b=mix(b,base+view*(texture2D(dep,b).b-.35),.35);}
    float a=smoothstep(.35,.65,texture2D(dep,f).g);
    float edge=smoothstep(0.,.05,base.y)*smoothstep(0.,.05,1.-base.y);
    gl_FragColor=vec4(mix(texture2D(bg,clamp(b,0.,1.)),texture2D(img,clamp(f,0.,1.)),a).rgb*edge,1.);}`;

  let tx = 0, ty = 0, x = 0, y = 0, tz = 1.22, z = 1.22, head = false, last = 0, frame = 0;

  function build(pane) {                       // one WebGL picture; the CSS background shows if this fails
    const c = pane.querySelector('canvas'), gl = c.getContext('webgl');
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n);
    const load = (kind, unit, name) => new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
        gl.uniform1i(u(name), unit); ok();
      };
      i.onerror = no; i.src = `win/${pane.dataset.scene}-${kind}.${kind === 'depth' ? 'png' : 'jpg'}`;
    });
    const p = { pane, ready: false };
    Promise.all([load('scene', 0, 'img'), load('depth', 1, 'dep'), load('back', 2, 'bg')]).then(() => { p.ready = true; pane.classList.add('live'); }).catch(() => {});
    const us = u('scale'), uv = u('view'), uz = u('zoom');
    p.draw = () => {
      const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); }
      const A = w / h, B = 16 / 9;              // narrow screens: never less than 45% of the picture's width
      const sx = A < B ? Math.max(A / B, .45) : 1, sy = A < B ? sx * B / A : B / A;
      gl.uniform2f(us, sx, sy); const k = +pane.dataset.depth || 1;    // how far this scene can move before its edges show
      gl.uniform2f(uv, x * .11 * k * Math.max(sx, .55), y * .06 * k); gl.uniform1f(uz, z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return p;
  }

  const built = new Map(), seen = new Set();
  function tick(t) {
    if (!head && t - last > 4000 && !still.matches) { tx = Math.sin(t / 2600) * .6; ty = Math.cos(t / 3900) * .3; }
    x += (tx - x) * .08; y += (ty - y) * .08; z += (tz - z) * .05;
    for (const pane of seen) { const p = built.get(pane); if (p && p.ready) p.draw(); }
    frame = seen.size ? requestAnimationFrame(tick) : 0;
  }
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      if (e.isIntersecting) { if (!built.has(e.target)) built.set(e.target, build(e.target)); seen.add(e.target); }
      else seen.delete(e.target);
    }
    ui.hidden = !seen.size;
    if (seen.size && !frame) frame = requestAnimationFrame(tick);
    if (wanted) (seen.size ? startCamera : stopCamera)();      // the camera only runs while a window is on screen
  }, { threshold: .15 });

  addEventListener('pointermove', e => { if (head) return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; last = performance.now(); });

  let rest = null;                              // the first tilt reading is the resting position
  const onTilt = e => { if (head || e.gamma == null) return; rest = rest || [e.gamma, e.beta]; tx = lim((e.gamma - rest[0]) / 18); ty = lim((e.beta - rest[1]) / 18); last = performance.now(); };
  const byId = id => document.getElementById(id);
  const tag = byId('tag'), menu = byId('menu'), tiltButton = byId('tilt'), plainButton = byId('plain'), camButton = byId('cam');
  const asks = !!(matchMedia('(pointer: coarse)').matches && window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission);
  if (matchMedia('(pointer: coarse)').matches && window.DeviceOrientationEvent && !asks) addEventListener('deviceorientation', onTilt);
  let mode = '';                                // '', 'camera' or 'tilt': what the visitor chose
  function show(open) {                         // once something is chosen, the menu folds into a tag
    tag.hidden = !mode; menu.hidden = !!mode && !open;
    tag.textContent = mode === 'camera' ? 'Camera on' : 'Tilt on'; tag.setAttribute('aria-expanded', String(!!mode && open));
    camButton.hidden = mode === 'camera'; tiltButton.hidden = !asks || mode === 'tilt'; plainButton.hidden = !mode;
  }
  tag.onclick = () => show(menu.hidden);
  addEventListener('scroll', () => { if (mode && !menu.hidden) show(false); }, { passive: true });
  addEventListener('pointerdown', e => { if (mode && !menu.hidden && !ui.contains(e.target)) show(false); });
  function reset() {                            // back to how the page opened
    wanted = false; stopCamera(); if (asks) removeEventListener('deviceorientation', onTilt);
    mode = ''; rest = null; tx = ty = 0; say(''); show(false);
  }
  tiltButton.onclick = async () => {
    try {
      if (await DeviceOrientationEvent.requestPermission() !== 'granted') return say('Tilt not allowed');
      wanted = false; stopCamera(); rest = null; addEventListener('deviceorientation', onTilt); mode = 'tilt'; say('Tilt your phone'); show(false);
    } catch (err) { say('Tilt not available'); }
  };
  plainButton.onclick = reset;

  let wanted = false, stream = null, detector = null, starting = false;
  const video = byId('eye');
  function stopCamera() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; head = false; tz = 1.22; }
  async function startCamera() {
    if (stream || starting) return;
    starting = true;
    try {
      if (!detector) {
        const lib = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
        const { FaceDetector, FilesetResolver } = await import(lib + '/vision_bundle.mjs');
        detector = await FaceDetector.createFromOptions(await FilesetResolver.forVisionTasks(lib + '/wasm'), { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite' }, runningMode: 'VIDEO' });
      }
      if (!wanted) { starting = false; return; }
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } });
      video.srcObject = stream; await video.play();
      if (!wanted) { starting = false; return stopCamera(); }
      head = true; wanted = true; mode = 'camera'; say('The video stays on your device'); show(false);
      let base = 0;
      const mine = stream;
      const track = () => {
        if (stream !== mine) return;
        const r = detector.detectForVideo(video, performance.now()).detections[0];
        if (r) {
          const [a, b] = r.keypoints, ex = (a.x + b.x) / 2, ey = (a.y + b.y) / 2, gap = Math.hypot(a.x - b.x, a.y - b.y);
          base = base || gap;
          tx = lim((.5 - ex) * 4, 1.3); ty = lim((ey - .5) * 4, 1.3); tz = Math.max(1.18, Math.min(1.45, 1.22 + (gap / base - 1) * .25));
        }
        requestAnimationFrame(track);
      };
      track();
      if (!seen.size) stopCamera();
    } catch (err) { reset(); say('Camera not available here'); }
    starting = false;
  }
  camButton.onclick = () => { say('Starting the camera…'); wanted = true; startCamera(); };
  show(false);

  panes.forEach(p => io.observe(p));
})();
