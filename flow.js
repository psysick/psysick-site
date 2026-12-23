// ☿ Hermes: the neon strands, flowing and weaving inside the header band
(() => {
  const c = document.getElementById('flow'), x = c.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const AMBER = '224,160,62', ICE = '190,235,255';
  // ink, height in band, wave size, waves, phase, flow speed, bob speed
  const S = [
    [AMBER, .46, .22, 1.3, 0.0,  .55, .31],
    [ICE,   .50, .26, 1.0, 1.7, -.42, .23],
    [AMBER, .40, .17, 1.8, 3.1,  .68, .41],
    [ICE,   .56, .20, 1.4, 4.4,  .36, .29],
    [AMBER, .52, .24, 0.9, 5.6, -.60, .19],
  ];
  let w, h, t = 0, last = 0, frame = 0;
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = c.clientWidth; h = c.clientHeight;
    c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0);
    draw();
  }
  function draw() {
    x.clearRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    x.lineCap = 'round';
    for (const [ink, y, amp, waves, ph, flow, bob] of S) {
      const mid = h * (y + .1 * Math.sin(t * bob + ph));
      x.beginPath();
      for (let i = 0; i <= 100; i++) {
        const u = i / 100;
        const v = h * amp * Math.sin(u * Math.PI * 2 * waves + ph - t * flow) * Math.cos(u * 2.4 + t * bob);
        x[i ? 'lineTo' : 'moveTo'](u * (w + 40) - 20, mid + v);
      }
      for (const [width, alpha] of [[12, .045], [5, .11], [1.5, .7]]) {
        x.lineWidth = width; x.strokeStyle = `rgba(${ink},${alpha})`; x.stroke();
      }
    }
  }
  function tick(now) {
    t += last ? Math.min((now - last) / 1000, .05) : 0;
    last = now; draw(); frame = requestAnimationFrame(tick);
  }
  function run() {
    cancelAnimationFrame(frame); last = 0;
    if (!still.matches) frame = requestAnimationFrame(tick); else draw();
  }
  addEventListener('resize', size);
  still.addEventListener('change', run);
  size(); run();
})();
