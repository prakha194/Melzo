/* One short snowfall per visit: flakes drift down for a few seconds, then fade out. */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  var LIFE = 11000;   // how long it snows
  var FADE = 1800;    // fade-out length
  var start = performance.now();

  var c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
  document.body.appendChild(c);
  var ctx = c.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W, H;

  function size() {
    W = window.innerWidth; H = window.innerHeight;
    c.width = Math.floor(W * dpr); c.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener("resize", size);

  var flakes = [];
  var count = W < 600 ? 26 : 40;
  for (var i = 0; i < count; i++) {
    flakes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      size: 10 + Math.random() * 17,
      speed: 14 + Math.random() * 30,
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI,
      alpha: 0.35 + Math.random() * 0.55
    });
  }

  var last = performance.now();
  function tick(now) {
    var t = (now - start) / 1000;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    var elapsed = now - start;
    var opacity = 1;
    if (elapsed > LIFE) {
      opacity = 1 - (elapsed - LIFE) / FADE;
      if (opacity <= 0) { c.remove(); return; }
    }

    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.speed * dt;
      if (f.y > H + 30) { f.y = -30; f.x = Math.random() * W; }
      var x = f.x + Math.sin(f.phase + t * 0.8) * f.sway;
      ctx.save();
      ctx.translate(x, f.y);
      ctx.rotate(f.angle + t * 0.25);
      ctx.globalAlpha = f.alpha * opacity;
      ctx.fillStyle = "#ffffff";
      ctx.font = f.size + "px system-ui, 'Segoe UI Symbol', sans-serif";
      ctx.fillText("\u2744", 0, 0);
      ctx.restore();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
