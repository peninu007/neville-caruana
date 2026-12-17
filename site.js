(function () {
'use strict';
var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var lerp = function (a, b, t) { return a + (b - a) * t; };
var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
var io3 = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
var out4 = function (t) { return 1 - Math.pow(1 - t, 4); };
var DT = 1 / 60, lastT = 0, ez = function (k) { return 1 - Math.pow(1 - k, DT * 60); };
var VW = innerWidth, VH = innerHeight, mouse = { x: VW * .5, y: VH * .4, on: false };
$('#yr').textContent = new Date().getFullYear();

/* every scene draws only while it is on screen */
var scenes = [];
function scene(el, draw) {
  var s = { el: el, draw: draw, vis: false };
  scenes.push(s);
  new IntersectionObserver(function (e) { s.vis = e[0].isIntersecting; }, { rootMargin: '80px' }).observe(el);
  return s;
}
function progress(el) { var r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - VH), 0, 1); }
function tick(t) { DT = clamp((t - lastT) / 1000, .001, .12); lastT = t; for (var i = 0; i < scenes.length; i++) if (scenes[i].vis) scenes[i].draw(t / 1000); requestAnimationFrame(tick); }
addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }, { passive: true });
addEventListener('resize', function () { VW = innerWidth; VH = innerHeight; });

/* ---------- liquid photo: ripples trail behind the pointer ---------- */
$$('canvas[data-liquid]').forEach(function (cv) {
  if (RM) { cv.remove(); return; }
  var gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { cv.remove(); return; }
  var N = 10, amp = +cv.dataset.amp, fy = +(cv.dataset.fy || .5), ready = false, ratio = 1, trail = [], head = 0, lx = -1, ly = -1;
  for (var i = 0; i < N; i++) trail.push([0, 0, -9]);
  var fs = 'precision mediump float;uniform sampler2D u;uniform vec2 r;uniform float t,ir,a,fy;uniform vec3 p[' + N + '];' +
    'void main(){vec2 s=gl_FragCoord.xy/r;s.y=1.-s.y;float ar=r.x/r.y;vec2 o=vec2(0.);' +
    'for(int i=0;i<' + N + ';i++){float g=t-p[i].z;if(g>0.&&g<2.2){vec2 d=(s-p[i].xy)*vec2(ar,1.);float l=length(d)+.0001;float w=sin(l*44.-g*11.)*exp(-l*7.)*exp(-g*2.3)*smoothstep(0.,.12,g);o+=d/l*w;}}' +
    'o*=.016*a;o+=vec2(sin(s.y*9.+t*.7),cos(s.x*7.+t*.6))*.0022*a;' +
    'vec2 c=s;if(ar>ir)c.y=(s.y-fy)*(ir/ar)+fy;else c.x=(s.x-.5)*(ar/ir)+.5;' +
    'gl_FragColor=vec4(texture2D(u,c+o*1.5).r,texture2D(u,c+o).g,texture2D(u,c+o*.5).b,1.);}';
  function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); }
  var pr = gl.createProgram();
  sh(gl.VERTEX_SHADER, 'attribute vec2 q;void main(){gl_Position=vec4(q,0.,1.);}'); sh(gl.FRAGMENT_SHADER, fs);
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'q'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'q'), 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['r', 't', 'ir', 'a', 'fy', 'p'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  cv.style.opacity = 0;
  function load() {
    if (ready === null) return; ready = null;
    var im = new Image(); im.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
      ratio = im.width / im.height; ready = true; cv.style.opacity = 1;
    }; im.src = cv.dataset.liquid;
  }
  var flat = new Float32Array(N * 3);
  scene(cv, function (t) {
    if (ready === false) load();
    if (scrollY > VH * 1.1 && cv.closest('.hero')) return;
    if (!ready) return;
    var b = cv.getBoundingClientRect(), k = cv.id ? 1 : Math.min(1, 1300 / b.width), w = Math.round(b.width * k), h = Math.round(b.height * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    var x = (mouse.x - b.left) / b.width, y = (mouse.y - b.top) / b.height;
    if (mouse.on && Math.hypot(x - lx, y - ly) > .035) { trail[head] = [x, y, t]; head = (head + 1) % N; lx = x; ly = y; }
    if (!mouse.on && Math.random() < .012) { trail[head] = [Math.random(), Math.random(), t]; head = (head + 1) % N; }
    for (var i = 0; i < N; i++) { flat[i * 3] = trail[i][0]; flat[i * 3 + 1] = trail[i][1]; flat[i * 3 + 2] = trail[i][2]; }
    gl.uniform2f(U.r, w, h); gl.uniform1f(U.t, t); gl.uniform1f(U.ir, ratio); gl.uniform1f(U.a, amp); gl.uniform1f(U.fy, fy); gl.uniform3fv(U.p, flat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
});

/* ---------- hero: stretchy name behind and in front of Neville ---------- */
(function () {
  var hero = $('#top'), me = $('#me'), meImg = $('img', me);
  var B = $('#nmBack'), F = $('#nmFront'), cb = B.getContext('2d'), cf = F.getContext('2d');
  var lines = ['NEVILLE', 'CARUANA'], font = '900 200px Anybody, Arial Black, sans-serif', box = {}, t0 = 0;
  var gx = VW * .5, gy = VH * .4, mx = 0, my = 0;
  function measure() {
    cb.setTransform(1, 0, 0, 1, 0, 0); cb.font = font;
    'NEVILCARU'.split('').forEach(function (c) { var m = cb.measureText(c); box[c] = { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent }; });
  }
  measure();
  if (document.fonts && document.fonts.load) document.fonts.load(font, 'NEVILCARU').then(measure);
  function draw(t) {
    if (!t0) t0 = t;
    if (scrollY > VH * 1.1) return;
    var p = 0, dpr = Math.min(devicePixelRatio || 1, 1.75), W = B.clientWidth, H = B.clientHeight, small = W < 820;
    if (B.width !== Math.round(W * dpr) || B.height !== Math.round(H * dpr)) { [B, F].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }); }
    var a = seg(p, 0, .36), e = io3(a), tx, ty;
    if (mouse.on) { tx = mouse.x; ty = mouse.y; } else { tx = W * (.5 + .42 * Math.sin(t * .7)); ty = H * (.42 + .25 * Math.sin(t * .9)); }
    if (RM) { tx = W / 2; ty = H * .4; }
    gx = lerp(gx, tx, ez(.07)); gy = lerp(gy, ty, ez(.07));
    mx = lerp(mx, (tx / W - .5), ez(.06)); my = lerp(my, (ty / H - .5), ez(.06));
    if (a < 1) {
      var pad = small ? 14 : 30, top = small ? 66 : 74, bot = small ? H * .2 : 46, gap = small ? 5 : 9, full = H - top - bot - gap;
      var split = clamp(.5 + (.42 - gy / H) * .42, .3, .7), hs = [full * split, full * (1 - split)], y = top;
      [cb, cf].forEach(function (c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, B.width, B.height); c.font = font; });
      cb.fillStyle = '#f0281e'; cf.strokeStyle = '#fff';
      lines.forEach(function (ln, li) {
        var n = ln.length, tot = W - pad * 2 - gap * (n - 1), wt = [], sum = 0, i;
        for (i = 0; i < n; i++) {
          var cx = pad + (W - pad * 2) * (i + .5) / n, d = (cx - gx) / (W * .17);
          var v = (box[ln[i]].w / box.N.w) * (.62 + 1.5 * Math.exp(-d * d)); wt.push(v); sum += v;
        }
        var x = pad, yy = y + (li ? 1 : -1) * e * H * .75;
        for (i = 0; i < n; i++) {
          var b = box[ln[i]], w = tot * wt[i] / sum, k = RM ? 1 : out4(seg(t - t0, .08 * i + li * .18, .08 * i + li * .18 + 1.1));
          var h = hs[li] * k, sx = w / b.w, sy = Math.max(.001, h / b.h), oy = li ? yy + (hs[li] - h) : yy;
          [cb, cf].forEach(function (c) { c.setTransform(dpr * sx, 0, 0, dpr * sy, dpr * (x + b.l * sx), dpr * (oy + b.a * sy)); });
          cb.fillText(ln[i], 0, 0);
          cf.lineWidth = 2.6 / Math.sqrt(sx * sy); cf.globalAlpha = k * .95; cf.strokeText(ln[i], 0, 0);
          x += w + gap;
        }
        y += hs[li] + gap;
      });
    }
    if (a < 1) {
      var mr = meImg.getBoundingClientRect(), hr = B.getBoundingClientRect(), fx = mr.left - hr.left + mr.width * .42, fyy = mr.top - hr.top + mr.height * .23, R = mr.width * .36;
      cf.setTransform(dpr, 0, 0, dpr * 1.12, 0, -fyy * dpr * .12); cf.globalAlpha = 1; cf.globalCompositeOperation = 'destination-out';
      var gr = cf.createRadialGradient(fx, fyy, R * .62, fx, fyy, R); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'transparent'); cf.fillStyle = gr;
      cf.fillRect(fx - R, fyy - R, R * 2, R * 2); cf.globalCompositeOperation = 'source-over';
    }
    B.style.visibility = a < 1 ? '' : 'hidden';
    F.style.opacity = 1 - seg(p, 0, .2);
    var rise = RM ? 1 : out4(seg(t - t0, .5, 1.7));
    me.style.transform = 'translate3d(' + (-mx * 34) + 'px,' + ((1 - rise) * H * .9 - my * 10 + (small ? e * 200 : 0)) + 'px,0) scale(' + (1 + e * .5) + ')';
  }
  scene(hero, draw).vis = true;
})();

/* ---------- money meter: $1,000,000 / 30 days ---------- */
(function () {
  var out = $('#cash'), t0 = performance.now(), last = '';
  scene($('#meter'), function () {
    var s = '$' + ((performance.now() - t0) / 1000 * (1e6 / 2592000)).toFixed(2);
    if (s !== last) out.textContent = last = s;
  });
})();

/* ---------- loose photos: drift, lean with scroll speed, wipe in ---------- */
(function () {
  var sn = $$('.snap'), py = scrollY, lean = 0;
  if (RM) return;
  sn.forEach(function (el, i) {
    var par = +el.dataset.par || 0, sec = el.closest('section'), im = $('img', el), k = 0, seen = false;
    var kind = el.dataset.in || 'wipe';
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { seen = true; o.disconnect(); } }, { threshold: .12 }).observe(el);
    /* every photo arrives in its own way, so no two feel copied */
    scene(sec, function (t) {
      if (seen) k = Math.min(1, k + DT * 1.1);
      var r = sec.getBoundingClientRect(), c = clamp((r.top + r.height / 2 - VH / 2) / VH, -1.2, 1.2), e = out4(k), small = VW <= 820 ? .45 : 1, rot = 0, tf = '', cp = '';
      if (kind === 'wipe') { rot = lean; cp = e < 1 ? 'inset(0 ' + (1 - e) * 100 + '% 0 0)' : ''; }
      if (kind === 'jaw') cp = e < 1 ? 'inset(' + (1 - e) * 50 + '% 0)' : '';
      if (kind === 'boat') { rot = Math.sin(t * .9) * 1.5; tf = 'translateY(' + Math.sin(t * 1.3) * 6 + 'px)'; }
      if (kind === 'peek') { tf = 'translateX(' + (1 - e) * -115 + '%) rotate(' + (1 - e) * -14 + 'deg)'; }
      if (kind === 'stomp') { var f = Math.min(1, k * 2.4), q = k > .42 ? Math.exp(-(k - .42) * 9) : 0; tf = 'translate(' + Math.sin(t * 70) * q * 7 + 'px,' + (-(1 - f * f) * 130 + Math.abs(Math.sin((k - .42) * 16)) * q * -4) + '%)'; }
      el.style.transform = 'translate3d(0,' + c * par * small + 'px,0) rotate(' + rot + 'deg)';
      im.style.transform = tf; im.style.clipPath = cp;
    });
  });
  (function sp() { var d = scrollY - py; py = scrollY; lean = lerp(lean, clamp(d * .06, -5, 5), .1); requestAnimationFrame(sp); })();
})();

/* ---------- one line that fills in as you read it ---------- */
(function () {
  var el = $('#fill'), w = el.textContent.split(' '); el.textContent = '';
  w = w.map(function (x, i) { if (i) el.appendChild(document.createTextNode(' ')); var s = document.createElement('span'); s.textContent = x; el.appendChild(s); return s; });
  scene(el, function () { if (RM) return; var r = el.getBoundingClientRect(), p = clamp((VH * .86 - r.top) / (VH * .5 + r.height * .5), 0, 1) * (w.length + 1); w.forEach(function (s, i) { s.style.opacity = lerp(.2, 1, clamp(p - i, 0, 1)); }); });
})();

/* ---------- the letter slides out of the envelope ---------- */
(function () {
  var env = $('#env'), open = function () { env.classList.add('open'); };
  if (RM || !window.IntersectionObserver) return open(); env.classList.add('shut');
  new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { open(); o.disconnect(); } }, { threshold: .3 }).observe(env);
  env.addEventListener('focusin', open);
})();

/* ---------- marble machine: real falling, rolling, bumping ---------- */
(function () {
  var cv = $('#mach'), c = cv.getContext('2d'), W = 0, H = 0, dpr = 1, balls = [], R = 11, ramps = [], booked = 0, next = 0, bEl = $('#booked'), bT = $('#bookedt'), box;
  var txt = ['A form lands at 2:14am', 'Is this a real buyer?', 'Reply written in your voice', 'Sent while they still care', 'Call booked'];
  var hit = [-9, -9, -9, -9, -9], now = 0, spin = 0, RED = '#f0281e', YEL = '#ffc93c';
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    R = clamp(H * .019, 9, 14);
    var n = 4, top = H * .16, gap = (H * .83 - top) / n, hole = Math.max(R * 4.4, W * .12), drop = gap * .2;
    ramps = []; for (var i = 0; i < n; i++) { var l = i % 2 === 0; ramps.push(l ? { x1: 0, y1: top + gap * i, x2: W - hole, y2: top + gap * i + drop, d: 1 } : { x1: hole, y1: top + gap * i + drop, x2: W, y2: top + gap * i, d: -1 }); }
    box = { x: 0, w: Math.max(hole * 1.75, 120), y: H * .875 }; box.gap = gap;
    balls = [];
  }
  function drop() { if (balls.length > 26) balls.shift(); balls.push({ x: W * .13 + Math.random() * 14, y: -R, vx: 30 * (Math.random() - .5), vy: 60, a: 0, done: [0, 0, 0, 0, 0], hue: Math.random() }); hit[0] = now; next = now + 7; }
  function step(dt) {
    balls.forEach(function (b) {
      b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * .4; } if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * .4; }
      ramps.forEach(function (r) {
        var dx = r.x2 - r.x1, dy = r.y2 - r.y1, u = clamp(((b.x - r.x1) * dx + (b.y - r.y1) * dy) / (dx * dx + dy * dy), 0, 1);
        var px = r.x1 + dx * u, py = r.y1 + dy * u, nx = b.x - px, ny = b.y - py, d = Math.hypot(nx, ny);
        if (d < R + 4 && d > 0) {
          nx /= d; ny /= d; b.x = px + nx * (R + 4); b.y = py + ny * (R + 4);
          var v = b.vx * nx + b.vy * ny; if (v < 0) { var e = v < -260 ? 1.34 : 1; b.vx -= e * v * nx; b.vy -= e * v * ny; }
          if (ny < -.5) { var want = r.d * W * .42; if (b.vx * r.d < want * r.d) b.vx += r.d * 900 * dt; b.vx *= 1 - .35 * dt; }
        }
      });
      b.a += b.vx * dt / R;
    });
    for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
      var p = balls[i], q = balls[j], x = q.x - p.x, y = q.y - p.y, d = Math.hypot(x, y);
      if (d < 2 * R && d > 0) { x /= d; y /= d; var o = (2 * R - d) / 2; p.x -= x * o; p.y -= y * o; q.x += x * o; q.y += y * o; var v = (q.vx - p.vx) * x + (q.vy - p.vy) * y; if (v < 0) { v *= .62; p.vx += v * x; p.vy += v * y; q.vx -= v * x; q.vy -= v * y; } }
    }
  }
  function rr(x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function anchor(i) { var r = ramps[i], x = [.8, .76, .2, .8][i] * W; return [x, lerp(r.y1, r.y2, (x - r.x1) / (r.x2 - r.x1))]; }
  function device(i, g) {
    var m = anchor(i), k = clamp(now - hit[i + 1], 0, 9), p = k < 9 ? Math.exp(-k * 2.2) : 0, s = Math.min(1, g / 100), x = m[0], y = m[1];
    c.save(); c.translate(x, y); c.scale(s, s);
    if (i === 0) { /* turnstile */
      c.translate(0, -62); c.rotate(spin); c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round';
      for (var a = 0; a < 3; a++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-32, 0); c.lineTo(32, 0); c.stroke(); } c.fillStyle = p > .1 ? YEL : RED; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill();
    } else if (i === 1) { /* paper being typed */
      var w = k < 2.6 ? clamp(k / 1.2, 0, 1) : clamp((3.2 - k) / .6, 0, 1), up = w * 48; c.fillStyle = '#fff'; c.fillRect(-28, -34 - up, 56, up + 4);
      c.fillStyle = '#0c0e12'; for (var q = 0; q < 4; q++) { var ln = clamp(w * 5 - q, 0, 1) * (q === 3 ? 22 : 40); if (up > 12 + q * 9) c.fillRect(-20, -28 - up + q * 10 + 2, ln, 4); }
      c.fillStyle = RED; rr(-44, -42 + p * 3, 88, 20, 6); c.fill(); c.fillStyle = '#fff'; for (q = -3; q < 4; q++) c.fillRect(q * 11 - 3, -35 + p * 3 + (((q + 9) * 7 + (k * 18 | 0)) % 3 === 0 && k < 1.2 ? 3 : 0), 6, 6);
    } else if (i === 2) { /* letter flies off */
      var f = k < 1.5 ? k / 1.5 : 1, ex = -f * f * 260, ey = -56 - Math.sin(f * 2.4) * 40, al = k > 8.9 ? 1 : k < 1.5 ? 1 - f * f : clamp((k - 2) * 2, 0, 1);
      if (k >= 1.5) { ex = 0; ey = -56; } c.globalAlpha = al; c.translate(ex, ey); c.rotate(k < 1.5 ? -f * .5 : 0); c.fillStyle = '#fff'; rr(-33, -21, 66, 42, 5); c.fill(); c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); c.moveTo(-30, -17); c.lineTo(0, 5); c.lineTo(30, -17); c.stroke();
    } else { /* calendar tick */
      c.translate(0, -58); c.rotate(Math.sin(k * 20) * p * .2); c.fillStyle = '#fff'; rr(-29, -27, 58, 56, 7); c.fill(); c.fillStyle = RED; rr(-29, -27, 58, 16, 7); c.fill();
      var z = k < 8 ? clamp(k / .35, 0, 1) : 0; c.strokeStyle = '#0c0e12'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; if (z) { c.beginPath(); c.moveTo(-13, 9); c.lineTo(-3, 18); if (z > .4) c.lineTo(-3 + 18 * (z - .4) / .6, 18 - 22 * (z - .4) / .6); c.stroke(); }
    }
    c.restore();
  }
  size(); addEventListener('resize', function () { if (cv.clientWidth !== W || cv.clientHeight !== H) size(); });
  cv.addEventListener('click', drop); $('#drop').addEventListener('click', drop);
  scene(cv, function () {
    var dt = Math.min(DT, .04); now += dt; if (now > next && !RM) drop();
    for (var i = 0; i < 6; i++) step(dt / 6);
    var g = box.gap; spin += dt * (.25 + 9 * Math.exp(-(now - hit[1]) * 2));
    balls = balls.filter(function (b) {
      ramps.forEach(function (r, i) { var m = anchor(i); if (!b.done[i + 1] && b.y < m[1] + 8 && b.y > m[1] - g * .5 && (b.x - m[0]) * r.d > 0) { b.done[i + 1] = 1; hit[i + 1] = now; } });
      if (b.y > box.y + 26 && b.x < box.w) { booked++; bEl.textContent = booked; bT.textContent = booked === 1 ? 'call booked while you watched' : 'calls booked while you watched'; if (bEl.animate) bEl.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.2,1.6,.4,1)' }); box.k = now; return false; }
      return b.y < H + 40;
    });
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var fs = clamp(W * .03, 14, 18); c.font = '600 ' + fs + 'px Geist, sans-serif'; c.textBaseline = 'top';
    ramps.forEach(function (r, i) {
      device(i, g); c.strokeStyle = '#46558a'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(r.x1, r.y1); c.lineTo(r.x2, r.y2); c.stroke();
      var lit = now - hit[i + 1] < 1.6; c.fillStyle = lit ? YEL : '#c3cbe0'; c.textAlign = r.d > 0 ? 'left' : 'right';
      c.fillText(txt[i + 1], r.d > 0 ? 4 : W - 4, (r.d > 0 ? r.y1 : r.y2 - (r.y2 - r.y1) ) + 14 + (r.d > 0 ? 6 : 6));
    });
    /* hopper */
    c.textAlign = 'left'; c.fillStyle = now - hit[0] < 1.4 ? YEL : '#c3cbe0'; c.fillText(txt[0], W * .13 + R * 4.6, 10);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(W * .13 - R * 3 + 7, 4); c.lineTo(W * .13 - R * 1.5 + 7, R * 2.6); c.moveTo(W * .13 + R * 3 + 7, 4); c.lineTo(W * .13 + R * 1.5 + 7, R * 2.6); c.stroke();
    balls.forEach(function (b) { c.fillStyle = RED; c.beginPath(); c.arc(b.x, b.y, R, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x + Math.cos(b.a) * R * .48, b.y + Math.sin(b.a) * R * .48, R * .26, 0, 7); c.fill(); });
    /* phone by the bed catches them */
    var q = box.k ? Math.exp(-(now - box.k) * 4) : 0; c.save(); c.translate(box.w / 2 + Math.sin(now * 60) * q * 5, box.y + 14); c.fillStyle = '#fff'; rr(-box.w / 2 + 6, 8, box.w - 12, H - box.y - 24, 12); c.fill(); c.fillStyle = '#0c0e12'; c.textAlign = 'center'; c.font = '600 ' + (fs - 1) + 'px Geist, sans-serif'; c.fillText('Your phone', 0, Math.max(14, (H - box.y - 24) / 2)); c.restore();
  });
})();

/* ---------- boat: one day on the water while the leads get answered ---------- */
(function () {
  var sec = $('#away'), pin = $('.pin', sec), cv = $('#sea'), fig = $('#boat'), tint = $('i', fig), w1 = $('#o1'), w2 = $('#o2'), day = $('#day');
  var clk = $('#clk'), ap = $('#ap'), th = $$('.th', sec), slots = $$('#cal li'), end = $('#dayend'), sub = $('#daysub'), AT = [.07, .36, .65], s = 0, last = -1;
  var gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }), U = {}, pr;
  if (gl) {
    var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), P = hp && hp.precision ? 'highp' : 'mediump';
    var fs = 'precision ' + P + ' float;uniform vec2 r;uniform float t,q,hz;' +
      'float H(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.35);return fract(p.x*p.y);}' +
      'float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}' +
      'vec3 M(vec3 a,vec3 b,vec3 c,float u,float v){return mix(mix(a,b,u),c,v);}' +
      'void main(){vec2 uv=gl_FragCoord.xy/r;float y=uv.y,h=1.-hz,ar=r.x/r.y,x=uv.x*ar;' +
      'float u=smoothstep(.38,.68,q),v=smoothstep(.74,.98,q);' +
      'vec3 top=M(vec3(.10,.36,.40),vec3(.20,.13,.33),vec3(.015,.03,.085),u,v),hor=M(vec3(.74,.87,.80),vec3(1.,.55,.27),vec3(.09,.16,.29),u,v);' +
      'vec3 sun=mix(vec3(1.,.96,.84),vec3(1.,.50,.20),u);vec2 S=vec2(mix(.93,.66,q)*ar,h+.46*(1.-pow(clamp(q/.8,0.,1.3),2.2)));' +
      'vec3 c;if(y>h){float k=(y-h)/(1.-h);c=mix(hor,top,pow(k,.5));' +
      'float cl=N(vec2(x*1.6+t*.012,y*7.))*.6+N(vec2(x*4.+t*.02,y*18.))*.4;c=mix(c,mix(hor,vec3(1),.25*(1.-u)),smoothstep(.5,.85,cl)*.42*(1.-v*.75)*(1.-k*.5));' +
      'float d=distance(vec2(x,y),S);c+=sun*(exp(-d*5.)*.42+smoothstep(.052,.047,d)*.9)*(1.-v);' +
      'vec2 gp=vec2(x,y)*26.,g=floor(gp);float st=fract(sin(dot(g,vec2(12.99,78.23)))*4375.85),s2=fract(st*57.3),s3=fract(st*331.7);float sd=distance(fract(gp),vec2(.15+.7*s2,.15+.7*s3));c+=step(.62,st)*smoothstep(.07,.02,sd)*v*smoothstep(.1,.5,k)*(.3+.7*s3)*(.7+.3*sin(t*1.7+st*90.));' +
      'for(int i=0;i<2;i++){float f=float(i),X=x*(2.1+f*1.3)+f*7.3+q*(.25+f*.25);float a=N(vec2(X,f*3.))*.8+N(vec2(X*5.,9.))*.2;float m=h+(.20-.07*f)*smoothstep(.46,.72,a)*(.75+.25*N(vec2(X*11.,2.)));' +
      'vec3 ic=mix(M(vec3(.20,.38,.30),vec3(.26,.14,.22),vec3(.02,.05,.08),u,v)*(.8+.4*N(vec2(x*40.,y*40.))),hor,.42-.3*f);c=mix(c,ic,smoothstep(m+.004,m,y));}' +
      '}else{float d=h-y,z=.16/(d+.02);vec3 deep=M(vec3(.07,.33,.32),vec3(.13,.12,.23),vec3(.01,.035,.07),u,v);c=mix(mix(hor,deep,.35),deep,smoothstep(0.,.5,d/h));' +
      'float n=N(vec2((x-ar*.5)*z*5.+t*.2,z*11.+t*.9))*.6+N(vec2((x-ar*.5)*z*12.-t*.35,z*26.+t*1.4))*.4;float am=smoothstep(0.,.06,d);c+=(n-.5)*am*.26*mix(hor,vec3(.6),.3);' +
      'float gx=(x-S.x)/(.045+d*.42);c+=sun*exp(-gx*gx)*smoothstep(.5,.78,n)*(.95-.35*d/h)*(1.-v);c+=vec3(.35,.45,.6)*exp(-gx*gx*2.)*smoothstep(.58,.8,n)*.5*v;' +
      'c+=hor*.18*smoothstep(.012,0.,d);}gl_FragColor=vec4(c,1.);}';
    var sh = function (k, src) { var o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(pr, o); };
    pr = gl.createProgram(); gl.bindAttribLocation(pr, 0, 'p'); sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'); sh(gl.FRAGMENT_SHADER, fs); gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); ['r', 't', 'q', 'hz'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    } else gl = null;
  }
  if (!gl) cv.style.display = 'none';
  if (RM) sec.classList.add('still');
  function draw(t) {
    var p = RM ? .97 : progress(sec); if (RM) t = 1;
    s = s ? lerp(s, p, ez(.16)) : p; p = s;
    var W = pin.clientWidth, H = pin.clientHeight, small = W < 820, o = io3(seg(p, .015, .15)), q = seg(p, .13, .95);
    var fw = fig.offsetWidth, fh = fig.offsetHeight, fx = fig.offsetLeft, fy = fig.offsetTop, k0 = small ? H * .56 / fh : .74;
    var bob = RM ? 0 : 1, cx = (W / 2 - fx - fw / 2) * (1 - o), cy = ((small ? H * .53 : H * .52) - fy - fh / 2) * (1 - o);
    fig.style.transform = 'translate3d(' + cx + 'px,' + (cy + Math.sin(t * 1.15) * 5 * bob) + 'px,0) rotate(' + Math.sin(t * .8) * .9 * bob + 'deg) scale(' + lerp(k0, 1, o) + ')';
    var off = o * (small ? H * .6 : W * .62);
    w1.style.transform = small ? 'translate3d(0,' + -off + 'px,0)' : 'translate3d(' + -off + 'px,0,0)'; w2.style.transform = small ? 'translate3d(0,' + off + 'px,0)' : 'translate3d(' + off + 'px,0,0)';
    var dn = out4(seg(p, .12, .19)); day.style.opacity = dn; day.style.transform = 'translate3d(0,' + (1 - dn) * 50 + 'px,0)';
    tint.style.background = q < .78 ? 'rgba(255,132,60,' + seg(q, .42, .7) * .34 + ')' : 'rgb(' + [lerp(255, 46, seg(q, .78, .97)), lerp(176, 62, seg(q, .78, .97)), lerp(130, 108, seg(q, .78, .97))].map(Math.round).join() + ')';
    tint.style.opacity = q < .78 ? 1 : lerp(.34, .62, seg(q, .78, .97));
    var m = Math.round((540 + q * 720) / 3) * 3;
    if (m !== last) { last = m; var hh = Math.floor(m / 60); clk.textContent = ((hh + 11) % 12 + 1) + ':' + ('0' + m % 60).slice(-2); ap.textContent = hh < 12 ? 'am' : 'pm'; }
    for (var i = 0; i < 3; i++) {
      var d = q - AT[i], on = d > 0 && (i === 2 || q < AT[i + 1]);
      th[i].className = 'th' + (d > 0 ? ' a' : '') + (d > .05 ? ' b' : '') + (d > .1 ? ' c' : '') + (d > 0 && !on ? ' gone' : '');
      slots[i].classList.toggle('on', d > .16);
    }
    var fin = q > .89; end.classList.toggle('on', fin); sub.classList.toggle('off', fin);
    if (!gl) return;
    var dp = Math.min(1, (small ? 700 : 1150) / W) , w = Math.round(W * dp), h = Math.round(H * dp);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.r, w, h); gl.uniform1f(U.t, t); gl.uniform1f(U.q, q); gl.uniform1f(U.hz, small ? lerp(.5, (fy + fh * .455) / H, o) : (fy + fh * .455) / H); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  scene(sec, draw);
})();

/* ---------- each business has a picture that gets fixed with the ad ---------- */
(function () {
  var sec = $('#words'), cv = $('#toy'), c = cv.getContext('2d'), g = 0, v = 0, cur = 0, sw = 1, drops = [], INK = '#0c0e12', RED = '#f0281e';
  function box(x, y, w, h, r, f) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fillStyle = f; c.fill(); c.stroke(); }
  function line() { c.beginPath(); for (var i = 0; i < arguments.length; i += 2) c[i ? 'lineTo' : 'moveTo'](arguments[i], arguments[i + 1]); c.stroke(); }
  var art = [
    function (t) { /* spine snaps straight */
      var n = 11, b = 1 - g, px = 0, py = -158, hurt = clamp(b, 0, 1);
      function X(i) { return Math.sin(i * .72 + .4) * 46 * b + Math.sin(t * 2 + i * .5) * 2; }
      for (var i = n - 1; i >= 0; i--) { var y = -112 + i * 25, x = X(i), a = Math.atan2(X(i + .5) - X(i - .5), 25) * -1; c.save(); c.translate(x, y); c.rotate(a); var ow = i === 6 && hurt > .3; c.lineWidth = 5; line(-46 - i, 0, 46 + i, 0); box(-25 - i * .8, -10, 50 + i * 1.6, 20, 7, ow ? RED : '#fff'); c.restore(); if (i === 6 && hurt > .3) for (var k = 0; k < 3; k++) { var q = 62 + k * 15 + Math.sin(t * 9) * 4; c.strokeStyle = RED; c.lineWidth = 6; line(x + q, y - 14 - k * 5, x + q + 9, y, x + q, y + 14 + k * 5); c.strokeStyle = INK; } }
      c.save(); c.translate(X(-1.4), py); c.rotate(-.28 * b); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 33, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(-11, -2, 4.5, 0, 7); c.arc(11, -2, 4.5, 0, 7); c.fill(); c.beginPath(); c.moveTo(-12, 14 + 4 * b); c.quadraticCurveTo(0, 14 + (g * 12 - b * 8), 12, 14 + 4 * b); c.stroke(); c.restore();
    },
    function (t) { /* the bar goes up */
      var sh = Math.sin(t * 24) * 2 * (1 - clamp(g, 0, 1)), by = lerp(88, -120, g), hy = lerp(58, 36, g), sy = lerp(10, -34, g), kx = lerp(54, 32, g);
      c.lineWidth = 6; line(-165, 130, 165, 130); c.lineWidth = 11;
      [-1, 1].forEach(function (s) { line(s * 30, 125, s * kx, 84, s * 10, hy); line(s * 18, sy, s * lerp(56, 62, g), (sy + by) / 2 + 8 * (1 - g), s * 50, by + sh); });
      c.lineWidth = 6; box(-26, sy - 8, 52, hy - sy + 18, 12, RED); c.beginPath(); c.arc(0, sy - 44, 31, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(-10, sy - 48, 4.5, 0, 7); c.arc(10, sy - 48, 4.5, 0, 7); c.fill(); c.lineWidth = 5; c.beginPath(); c.moveTo(-11, sy - 32); c.quadraticCurveTo(0, sy - 32 + g * 12 - (1 - g) * 8, 11, sy - 32); c.stroke();
      c.lineWidth = 7; line(-150, by + sh, 150, by - sh); c.lineWidth = 5; [-1, 1].forEach(function (s) { var y = by - s * sh; box(s * 122 - 11, y - 44, 22, 88, 5, INK); box(s * 143 - 8, y - 30, 16, 60, 5, '#fff'); });
    },
    function (t) { /* pipe stops leaking */
      var leak = 1 - clamp(g * 1.6, 0, 1); if (leak > .1 && drops.length < 70) for (var k = 0; k < 2; k++) drops.push([4, -10, (Math.random() - .35) * 230, -90 - Math.random() * 150]);
      c.fillStyle = '#2477c9'; drops = drops.filter(function (d) { d[3] += 620 * DT; d[0] += d[2] * DT; d[1] += d[3] * DT; c.beginPath(); c.arc(d[0], d[1], 6, 0, 7); c.fill(); return d[1] < 128; });
      c.fillStyle = '#2477c9'; c.beginPath(); c.ellipse(0, 134, 40 + 100 * leak, 7 + 8 * leak, 0, 0, 7); if (leak > .02) c.fill();
      c.lineWidth = 6; box(-170, -38, 340, 56, 4, '#e8eef2'); box(-128, -48, 26, 76, 4, '#fff'); box(102, -48, 26, 76, 4, '#fff'); if (leak > .05) { c.lineWidth = 5; line(-8, -38, 4, -22, -6, -10, 10, 6); }
      var y = lerp(-240, -10, clamp(g, 0, 1.1)); box(-34, y - 42, 68, 84, 6, RED); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, y, 13, 0, 7); c.fill(); c.stroke(); line(-7, y + 7, 7, y - 7);
    },
    function (t) { /* lumpy mattress goes flat, he falls asleep */
      var bad = 1 - clamp(g, 0, 1.1), k, x, bob = Math.sin(t * 1.6) * 3 * clamp(g, 0, 1); c.lineWidth = 6;
      line(-150, 92, -150, 128); line(150, 92, 150, 128); box(-166, 78, 332, 20, 4, INK);
      c.beginPath(); c.moveTo(-158, 78); for (x = -158; x <= 158; x += 4) c.lineTo(x, 22 - Math.max(0, Math.sin(x * .075 + 1)) * 30 * bad); c.lineTo(158, 78); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.stroke();
      c.strokeStyle = RED; c.lineWidth = 5; if (bad > .08) [-58, 26, 108].forEach(function (q, j) { c.beginPath(); for (k = 0; k <= 12; k++) c[k ? 'lineTo' : 'moveTo'](q + (k % 2 ? 11 : -11), 10 - k * 5.200 * bad + Math.sin(t * 12 + j) * 2 * bad); c.stroke(); }); c.strokeStyle = INK;
      c.lineWidth = 6; var ly = -14 - 34 * bad; c.beginPath(); c.moveTo(-56, 22 - 26 * bad); c.quadraticCurveTo(-20, ly - 34 + bob, 40, ly - 10 + bob); c.quadraticCurveTo(130, ly - 4, 146, 22 - 10 * bad); c.closePath(); c.fillStyle = '#f2a900'; c.fill(); c.stroke();
      c.save(); c.translate(-100, -12 - 22 * bad); c.rotate(-.12 * bad); c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.lineWidth = 5;
      if (bad > .5) { c.fillStyle = INK; c.beginPath(); c.arc(-11, -5, 5, 0, 7); c.arc(11, -5, 5, 0, 7); c.fill(); line(-19, -18, -5, -14); line(19, -18, 5, -14); } else [-11, 11].forEach(function (q) { c.beginPath(); c.arc(q, -6, 6, .3, 2.850); c.stroke(); });
      c.beginPath(); c.moveTo(-9, 15); c.quadraticCurveTo(0, 15 + (1 - bad) * 8 - bad * 9, 9, 15); c.stroke(); c.restore();
      if (g > .6) for (k = 0; k < 3; k++) { var u = (t * .4 + k / 3) % 1; c.globalAlpha = (1 - u) * clamp((g - .6) * 4, 0, 1); c.fillStyle = INK; c.font = '900 ' + (24 + u * 30) + 'px Anybody, sans-serif'; c.fillText('Z', -76 + u * 60 + Math.sin(u * 7) * 8, -52 - u * 100); c.globalAlpha = 1; }
    }
  ];
  scene(cv, function (t) {
    var dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight, i = +sec.dataset.i, want = sec.dataset.good ? 1 : 0;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    if (i !== cur) { sw -= DT * 5; if (sw <= 0) { cur = i; g = 0; v = 0; drops = []; sw = 0; } } else sw = Math.min(1, sw + DT * 4);
    if (RM) g = want; else for (var k = 0; k < 4; k++) { v += ((want - g) * 130 - v * 9) * DT / 4; g += v * DT / 4; }
    var s = Math.min(W / 350, H / 400) * out4(sw); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (s < .01) return;
    c.save(); c.translate(W / 2, H / 2 + 14 * s); c.scale(s, s); c.strokeStyle = INK; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.rect(-W / s, -H / s, 2 * W / s, 2 * H / s); art[cur](t); c.restore();
  });
})();

/* ---------- snow over kyoto ---------- */
(function () {
  var sec = $('#story'), im = $('#kyo'), cv = $('#snow'), c = cv.getContext('2d'), f = [];
  for (var i = 0; i < 130; i++) f.push([Math.random(), Math.random(), .3 + Math.random(), Math.random() * 7]);
  scene(sec, function (t) {
    var w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var r = sec.getBoundingClientRect(); im.style.transform = RM ? '' : 'translateY(' + clamp(r.top / VH, -1, 1) * -7 - 0 + '%)';
    c.clearRect(0, 0, w, h); c.fillStyle = '#fff';
    f.forEach(function (p) { if (!RM) { p[1] += DT * .085 * p[2]; p[0] += DT * .014 * Math.sin(t * .8 + p[3]); } if (p[1] > 1.02) { p[1] = -.02; p[0] = Math.random(); } c.globalAlpha = .35 + p[2] * .45; c.beginPath(); c.arc(p[0] * w, p[1] * h, p[2] * 3.1, 0, 7); c.fill(); });
  });
})();

/* ---------- how I got here: a six scene film driven by scroll ---------- */
(function () {
  var sec = $('#film'), cap = $$('#cap li'), bars = $$('#bar i'), cv = $('#globe'), c = cv.getContext('2d'), s = 0, N = 6;
  var S = { 1: $('.s2', sec), 2: $('.s3', sec), 3: $('.s4', sec), 5: $('.s6', sec) }, mil = $('#mil'), street = $('#street');
  /* land as dots on a ball */
  var bin = atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////44AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//n/////gAAA+AAQAAAAPAAAAAAAAAAAAAAAAAO3/8/////+AAAfgAAAAAAAB8AAAAAAAAAAAAAADAAMfwf////+AAADAAAAAAAAAOAAAAAAAAAAAAAAA/jr/AAP///+AAAAAAAAPwAA//8AAPAAAAAAAAAAfAAOaAAD///+AAAAAAAA4AAH//wAAAAAAAAAAAAA/+zs/4AB///4AAAAAAABwDA/////wHAAAAgAGAAAZ/48//gB///4AAAADgABwH/////////8AAAB//wP8/8+Hv4B///wAAAAf4AAAP/////////+BAf////////////////////+AAP8gAQAAAAAAAAAAAF////////////////////4AAHQAAgAAAAAAAAAAAh////////////////////wGB4AAAAAAAAAAAAAAAAA////////PA+Af4ADgAA/3////////////////+AD///////8COIAHwAAAAD/P////////////////8AH///////4APwADgAAAAH/P//////////////w/gAA/QH////4APzAAAAAAAD/D/////////////5hgAAAHAA////8AP/gAAAAAMAOD////////////8AHgAAAYAAP////wH/gAAAAAOBuP////////////wAPgAAAAAAH////+f/8AAAAA2Ah/////////////gAPAAAAAAAT////+f/+AAAAA3H///////////////AOAAAAAAAB/////f/+AAAAAnv///////////////AIAAAAAAAB///////2AAAAAE///////////////9AAAAAAAAAA//////+HgAAAAH///////////////5AAAAAAAAAAf/////+BgAAAAD///////////////7AAAAAAAAAAf//////wAAAAAB///zfx/////////wAAAAAAAAAAf/////6AAAAAAB/7/gPj/////////jgAAAAAAAAAf/////gAAAAAA/wc/gHx////////8HAAAAAAAAAAf/////AAAAAAA/wGf/n4////////4EAAAAAAAAAAf////+AAAAAAA/Bic//5///////3gGAAAAAAAAAAP////8AAAAAAA/ACM//4///////hwEAAAAAAAAAAP////4AAAAAAAefgA//////////4wcAAAAAAAAAAH////4AAAAAAAP/gAA/////////wz8AAAAAAAAAAB////wAAAAAAAf/gAA/////////4HgAAAAAAAAAAA////AAAAAAAA//8cB/////////4EAAAAAAAAAAAA////AAAAAAAB///f//////////4AAAAAAAAAAAAAX/5DAAAAAAAB//////z///////4AAAAAAAAAAAAAL/gBgAAAAAAH//////7///////4AAAAAAAAAAAAAF/gBgAAAAAAP////+/8P//////wAAAAAAAAAAAAAE/gAAAAAAAAP////+f+wH/////gAAAAAAAAAAAAACfgBAAAAAAAf/////P/4D/////IAAAAAAAAAAAAAAPgAYAAAAAAf/////v/8D//f/4AAAAAAAAAAAAAAAPwwMAAAAAAf/////n/4A/8P+QAAAAAAAAAAAAAAAP5wBwAAAAAf/////n/wA/wH+wAAAAAAAAAAAAAAAB/gAAAAAAAf/////z/gAfgH+AMAAAAAAAAAAAAAAAT8AAAAAAAf/////7+AAfAF/AIAAAAAAAAAAAAAAAB+AAAAAAA//////94AAPAB/gMAAAAAAAAAAAAAAAAMAAAAAAAf//////AAAPAB/gIAAAAAAAAAAAAAAAAEDwAAAAAP/////+MAAOAAngFAAAAAAAAAAAAAAAAGH/gAAAAH//////8AAGAACAAAAAAAAAAAAAAAAAABv/wAAAAH//////8AAFAAgADAAAAAAAAAAAAAAAAAP/8AAAAD//////4AABgAwABAAAAAAAAAAAAAAAAAP//gAAAB/H////wAAAACYBgAAAAAAAAAAAAAAAAAP//wAAAAAA////wAAAADYDgAAAAAAAAAAAAAAAAAf//wAAAAAA////gAAAAB4PgAAAAAAAAAAAAAAAAAf//4AAAAAA///+AAAAAA4foQAAAAAAAAAAAAAAAA///+AAAAAA///8AAAAAAYfAGAAAAAAAAAAAAAAAA////gAAAAA///4AAAAAAcfYDcAAAAAAAAAAAAAAA////8AAAAAf//4AAAAAAOCcB/BAAAAAAAAAAAAAA/////AAAAAP//wAAAAAAGAEAPiAAAAAAAAAAAAAA/////gAAAAP//wAAAAAAD4AAPwAAAAAAAAAAAAAAf////gAAAAH//wAAAAAAAOAAPYAAAAAAAAAAAAAAP////AAAAAH//4AAAAAAAACAAMAAAAAAAAAAAAAAP///+AAAAAH//4AAAAAAAAAAAAAAAAAAAAAAAAAAH///+AAAAAH//4IAAAAAAAAHjAAAAAAAAAAAAAAAH///8AAAAAP//4MAAAAAAAAvjAAAAAAAAAAAAAAAD///8AAAAAP//4cAAAAAAAB/jgAEAAAAAAAAAAAAA///8AAAAAP//x4AAAAAAAH//wAACAAAAAAAAAAAAf//8AAAAAP//B4AAAAAAAH//wAAAAAAAAAAAAAAAf//4AAAAAH/+B4AAAAAAAf//4AAAAAAAAAAAAAAAf//4AAAAAH//BwAAAAAAD///8AIAAAAAAAAAAAAAf//gAAAAAH//BwAAAAAAD///+AAAAAAAAAAAAAAAf/+AAAAAAD/+BwAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//4AAAAAAB/4AAAAAAAAD////AAAAAAAAAAAAAAA//wAAAAAAA/wAAAAAAAAB////AAAAAAAAAAAAAAA//gAAAAAAA/gAAAAAAAAB/h//AAAAAAAAAAAAAAA//gAAAAAAA/AAAAAAAAAB+A/+AAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAP+AAQAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAH8AAIAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAADwAAOAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAA4AAYAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAYAAwAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAH4AACAefH/vgAAAAAAAAAAAAAAAGAAAAAAAAAAAB//8B///////4AAAAAAAAAAAAAAA/AAAAAAAABgP///8f////////8AAAAAAAAAAAAAB/gAAAABbf//////8///////////AAAAAAAAAHggAvgAAAAH////////////////////AAAAAAjv4D////gAAAAf///////////////////4AAAAB////////8AAAAD////////////////////gAAAHf///////8AAAAH/////////////////////gAABj////////wAAHg//////////////////////4AAAAD///////+Bw/gD////////////////////+AAAAB//////////APf//////////////////////AAAAA///////////////////////////////////8AAA8fgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), P = [], GW = 240, GH = 120, rad = Math.PI / 180;
  function vec(la, lo) { la *= rad; lo *= rad; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; }
  for (var y = 0; y < GH; y++) { var la = 90 - (y + .5) * 180 / GH, skip = 1 / Math.max(.08, Math.cos(la * rad)), acc = 0; for (var x = 0; x < GW; x++) { acc += 1; if (acc < skip) continue; acc -= skip; var i = y * GW + x; if (bin.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1) P.push(vec(la, (x + .5) * 360 / GW - 180)); } }
  var MT = vec(35.9, 14.4), US = vec(39.5, -98), arc = [], om = Math.acos(MT[0] * US[0] + MT[1] * US[1] + MT[2] * US[2]);
  for (var k = 0; k <= 60; k++) { var u = k / 60, a1 = Math.sin((1 - u) * om) / Math.sin(om), b1 = Math.sin(u * om) / Math.sin(om), h = 1 + Math.sin(u * Math.PI) * .22; arc.push([(MT[0] * a1 + US[0] * b1) * h, (MT[1] * a1 + US[1] * b1) * h, (MT[2] * a1 + US[2] * b1) * h]); }
  /* the real coastline: 1/10000 degree steps from 14.38, 35.94 */
  var ISL = [[-151,562,-178,575,-153,528,-170,515,-221,504,-270,522,-284,462,-322,488,-338,466,-483,475,-511,509,-529,467,-492,466,-451,433,-490,434,-519,402,-555,393,-584,337,-586,306,-530,285,-483,314,-439,307,-427,218,-403,208,-423,160,-386,146,-393,129,-420,125,-427,56,-501,47,-523,7,-479,-18,-427,-15,-410,-55,-354,-59,-378,-79,-350,-109,-396,-106,-415,-120,-401,-140,-385,-123,-368,-127,-377,-203,-400,-194,-402,-167,-468,-171,-463,-205,-482,-216,-469,-271,-421,-278,-420,-343,-511,-334,-488,-384,-526,-445,-470,-468,-430,-555,-440,-609,-401,-642,-391,-674,-355,-674,-326,-695,-252,-696,-296,-728,-235,-745,-116,-847,-76,-859,0,-915,35,-906,63,-934,160,-971,158,-1011,188,-1014,223,-1044,366,-1060,350,-1088,373,-1114,497,-1122,667,-1199,754,-1209,775,-1179,787,-1196,849,-1205,948,-1259,976,-1248,1172,-1267,1194,-1288,1357,-1333,1505,-1329,1613,-1300,1679,-1235,1625,-1259,1635,-1234,1680,-1209,1675,-1196,1628,-1187,1593,-1202,1509,-1186,1505,-1150,1485,-1137,1551,-1124,1542,-1100,1502,-1091,1515,-1063,1548,-1071,1590,-1060,1611,-1087,1659,-1097,1674,-1059,1641,-985,1666,-973,1675,-993,1712,-996,1732,-1047,1750,-1057,1744,-1078,1770,-1091,1766,-1155,1797,-1162,1807,-1196,1825,-1188,1838,-1168,1815,-1147,1837,-1144,1856,-1095,1830,-1070,1857,-1039,1806,-1001,1845,-996,1849,-981,1827,-971,1856,-948,1915,-983,1945,-955,1884,-928,1938,-870,1857,-873,1843,-843,1917,-810,1935,-771,1974,-759,1925,-721,1878,-739,1826,-736,1836,-724,1873,-728,1890,-706,1969,-704,1887,-603,1770,-553,1714,-499,1676,-498,1657,-463,1610,-435,1511,-428,1453,-400,1437,-418,1474,-435,1472,-456,1444,-448,1424,-461,1475,-502,1466,-516,1419,-495,1405,-462,1380,-463,1370,-472,1407,-507,1402,-521,1356,-477,1336,-476,1327,-492,1379,-546,1375,-562,1351,-564,1327,-532,1298,-530,1234,-559,1242,-598,1220,-608,1187,-598,1177,-585,1211,-581,1181,-562,1182,-545,1282,-509,1301,-466,1404,-398,1404,-369,1319,-360,1310,-381,1247,-401,1218,-431,1107,-453,1103,-435,1193,-417,1187,-394,1144,-382,1168,-320,1232,-315,1332,-342,1352,-323,1312,-309,1315,-291,1275,-271,1275,-248,1234,-222,1177,-213,1164,-245,1140,-240,1125,-213,1151,-208,1160,-179,1122,-156,1158,-131,1084,-141,1083,-126,1126,-105,1084,-102,1012,-67,997,-30,930,-17,867,-38,773,10,751,-6,741,73,708,71,715,43,690,25,676,71,648,77,650,103,535,147,462,89,435,89,437,150,459,161,453,196,358,171,339,119,282,126,250,90,235,112,215,103,178,115,167,93,104,87,91,64,36,56,38,83,84,108,111,155,110,180,86,183,98,202,143,184,174,188,152,212,180,238,151,282,122,273,60,299,26,281,-14,321,-82,292,-252,264,-306,313,-291,340,-168,410,-155,444,-73,443,-34,471,-109,570,-151,562],[-1459,1409,-1480,1430,-1512,1409,-1561,1424,-1700,1411,-1731,1403,-1811,1337,-1904,1335,-1960,1318,-1964,1274,-1938,1250,-1966,1224,-1873,1202,-1891,1175,-1874,1143,-1930,1109,-1902,1077,-1914,1054,-1862,1047,-1916,1026,-1911,959,-1946,918,-1898,891,-1788,914,-1726,907,-1660,881,-1654,861,-1681,838,-1625,819,-1624,794,-1595,777,-1549,782,-1533,808,-1507,800,-1488,810,-1429,772,-1282,782,-1250,743,-1200,738,-1187,712,-1147,741,-1111,744,-1087,771,-1006,762,-916,795,-868,784,-858,811,-830,816,-811,846,-753,867,-589,858,-558,881,-523,872,-506,894,-429,918,-460,946,-454,969,-514,998,-520,1026,-545,1032,-596,1086,-664,1102,-683,1122,-690,1174,-803,1166,-904,1250,-961,1217,-983,1220,-1070,1258,-1091,1305,-1118,1304,-1131,1328,-1176,1346,-1212,1311,-1222,1372,-1288,1379,-1281,1410,-1399,1413,-1437,1428,-1459,1409],[-393,773,-416,795,-431,772,-476,794,-491,768,-513,792,-571,781,-556,756,-564,710,-498,685,-553,647,-318,658,-299,701,-335,749,-393,773],[1231,-340,1188,-336,1176,-365,1234,-386,1277,-365,1259,-338,1231,-340]].map(function (r) { var o = []; for (var i = 0; i < r.length; i += 2) o.push(vec(35.94 + r[i + 1] / 1e4, 14.38 + r[i] / 1e4)); return o; });
  /* a street of maltese shops */
  var col = ['#1f6b4a', '#a3231b', '#1d4f8c', '#c98a1b', '#5a2348', '#1f6b4a', '#a3231b'], doors = [];
  var no = VW > 820 ? ['NO', 'NOT NOW', 'NO', 'NO BUDGET', 'NOPE', 'NO', 'YES'] : 0, guy, shops = [];
  function build() {
    street.innerHTML = ''; doors = []; shops = []; var n = VW > 820 ? 7 : 4; no = n === 7 ? ['NO', 'NOT NOW', 'NO', 'NO BUDGET', 'NOPE', 'NO', 'YES'] : ['NO', 'NOT NOW', 'NO', 'YES'];
    for (var i = 0; i < n; i++) { var e = document.createElement('div'); e.className = 'shop'; e.style.cssText = 'left:' + i * 100 / n + '%;width:' + (100 / n + .2) + '%;height:' + [40, 48, 36, 45, 50, 38, 43][i] + '%;bottom:' + (VW > 820 ? 49 : 47) + '%;--c:' + col[i]; e.innerHTML = '<div class="bal"></div><div class="dr"><em>OPEN</em><s></s></div><b class="say">' + no[i] + '</b>'; street.appendChild(e); doors.push($('s', e)); shops.push([$('.say', e), $('em', e), $('.dr', e)]); }
    guy = document.createElement('img'); guy.className = 'guy'; guy.src = 'img/nev-arms.webp'; guy.alt = ''; street.appendChild(guy);
  }
  /* he walks, knocks, gets a shutter in the face, tries the next one */
  function knock(f, t) {
    var n = doors.length, u = seg(f, 3.04, 3.32) * (n - 1), i = Math.min(n - 1, Math.floor(u)), r = u - i, x = i + io3(seg(r, .5, 1)), up = io3(seg(f, 3.36, 3.45)), won = seg(f, 3.44, 3.47), all = seg(f, 3.5, 3.86);
    doors.forEach(function (d, k) {
      var hit = seg(u - k, .08, .2), back = seg(all, (n - 2 - k) / n, (n - 2 - k) / n + .3), shut = k === n - 1 ? 1 - up : hit * hit * (1 - io3(back)), tag = k === n - 1 ? won : back > .5 ? back : seg(u - k, .16, .28) * (1 - back * 2);
      d.style.transform = 'translateY(' + -97 * (1 - shut) + '%)';
      var s = shops[k], yes = k === n - 1 || back > .5, w = yes ? 'YES' : no[k]; if (s[0].textContent !== w) s[0].textContent = w;
      s[0].className = yes ? 'say y' : 'say'; s[0].style.opacity = tag > .02 ? 1 : 0; s[0].style.transform = 'translate(-50%,0) rotate(' + (k % 2 ? 5 : -6) + 'deg) scale(' + (tag > 0 ? 1 + (1 - out4(tag)) * 1.4 : 0) + ')';
      s[1].style.opacity = tag > 0 ? 0 : 1;
    });
    var walk = seg(r, .5, 1), jolt = i === n - 1 && f > 3.335 && !won ? Math.exp(-(f - 3.335) * 90) : i < n - 1 && r > .14 && r < .5 ? Math.exp(-(r - .14) * 16) : 0, hop = won > 0 ? Math.abs(Math.sin(t * 5)) * 12 : 0, half = 50 / n;
    guy.style.left = half + x * 100 / n + '%'; guy.style.transform = 'translate(-50%,' + (-Math.abs(Math.sin(walk * Math.PI * 3)) * 9 - hop + jolt * 10) + 'px) rotate(' + (Math.sin(walk * Math.PI * 3) * 4 - jolt * 12) + 'deg)';
  }
  build(); var bw = VW; addEventListener('resize', function () { if ((bw > 820) !== (VW > 820)) { bw = VW; build(); } });
  function globe(f, t) {
    var dpr = Math.min(devicePixelRatio || 1, 1.5), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * dpr)) { cv.width = W * dpr; cv.height = H * dpr; } if (cv.height !== Math.round(H * dpr)) cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var two = f > 3, wide = W > 820, q = two ? seg(f, 3.9, 4.85) : io3(seg(f, .05, .85)), m = Math.min(W, H);
    var end = m * (two ? (wide ? .56 : .48) : (wide ? .44 : .42)), st = wide ? Math.min(H * .7 / .0049, W * .4 / .0057) : W * .84 / .0057;
    var RR = two ? end : Math.exp(lerp(Math.log(st), Math.log(end), q)), near = two ? 0 : seg(Math.log(RR / end), .9, 3), cx = W * (wide ? .69 : .5), cy = H * (wide ? .5 : .36), sl0 = end / RR - (two ? 0 : end / st);
    var la = (two ? lerp(36, 40, io3(q)) : 35.94 - 11.94 * sl0) * rad, lo = (two ? lerp(14, -96, io3(q)) : 14.38 - 18 * sl0) * rad, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo);
    function pr(v) { var x = v[0] * co - v[2] * so, z = v[0] * so + v[2] * co, yy = v[1] * cl - z * sl; return [cx + x * RR, cy - yy * RR, v[1] * sl + z * cl]; }
    c.fillStyle = '#0f1526'; if (RR > W * 3) c.fillRect(0, 0, W, H); else { c.beginPath(); c.arc(cx, cy, RR, 0, 7); c.fill(); }
    var d = clamp(RR * .0085, 1.3, 26); c.fillStyle = '#8fa3cf'; c.globalAlpha = 1 - near;
    if (near < 1) for (var i = 0; i < P.length; i++) { var p = pr(P[i]); if (p[2] < .04 || p[0] < -d || p[0] > W + d || p[1] < -d || p[1] > H + d) continue; var r = d * (.45 + .55 * p[2]); c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
    c.globalAlpha = 1;
    if (!two && RR > end * 5) {
      var sh = ISL.map(function (r) { var o = new Path2D(); r.forEach(function (v, k) { v = pr(v); o[k ? 'lineTo' : 'moveTo'](v[0], v[1]); }); o.closePath(); return o; }), z = RR / st;
      c.lineJoin = 'round'; c.strokeStyle = '#8fa3cf'; [[78, .07], [44, .1], [18, .16]].forEach(function (k) { c.lineWidth = (k[0] + Math.sin(t * 1.5 + k[0]) * 5) * z; c.globalAlpha = k[1]; sh.forEach(function (o) { c.stroke(o); }); });
      c.globalAlpha = 1; c.fillStyle = '#e3c88f'; c.strokeStyle = '#fff3d6'; c.lineWidth = 2.5 * z; sh.forEach(function (o) { c.fill(o); c.stroke(o); });
    }
    var M = pr(MT), pu = (t * .8) % 1;
    if (two) { var n = Math.floor(io3(q) * 60); c.strokeStyle = '#f0281e'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (i = 0; i <= n; i++) { p = pr(arc[i]); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke(); p = pr(arc[n]); c.fillStyle = '#fff'; c.beginPath(); c.arc(p[0], p[1], 9, 0, 7); c.fill(); if (q >= 1) ring(p); }
    if (M[2] > 0 && near < 1) { if (!two) ring(M); c.fillStyle = '#f0281e'; c.beginPath(); c.arc(M[0], M[1], two ? 7 : 8, 0, 7); c.fill(); if (!two || q < .5) { c.fillStyle = '#fff'; c.font = '800 ' + (wide ? 30 : 22) + 'px Anybody, sans-serif'; c.fillText('Malta', M[0] + 26, M[1] + 9); } }
    function ring(v) { c.strokeStyle = '#f0281e'; c.globalAlpha = 1 - pu; c.lineWidth = 3; c.beginPath(); c.arc(v[0], v[1], 10 + pu * 46, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
  function fit(el, cx) { var r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(el.clientWidth * r), h = Math.round(el.clientHeight * r); if (el.width !== w || el.height !== h) { el.width = w; el.height = h; } cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, el.clientWidth, el.clientHeight); return [el.clientWidth, el.clientHeight]; }
  /* he climbs a staircase that gets steeper, slips once, and reaches the trophy */
  var kc = $('#climb'), g4 = kc.getContext('2d'), me = new Image(), SW = 215, rise = [0, 44, 58, 74, 94, 118, 146], Y = [], way = [0, 1, 2, 3, 4, 3, 4, 5, 6]; me.src = 'img/nev-arms.webp';
  rise.reduce(function (a, v, i) { return Y[i] = a + v; }, 0);
  function cup(x, y, k, t) {
    var g = g4.createLinearGradient(-44, 0, 44, 0); g.addColorStop(0, '#d98a10'); g.addColorStop(.35, '#ffd65c'); g.addColorStop(.6, '#ffc93c'); g.addColorStop(1, '#b96a08');
    g4.save(); g4.translate(x, y); g4.scale(k, k); g4.strokeStyle = '#e09a1c'; g4.lineWidth = 9; [-1, 1].forEach(function (d) { g4.beginPath(); g4.moveTo(d * 38, -40); g4.bezierCurveTo(d * 78, -46, d * 70, 8, d * 22, 12); g4.stroke(); });
    g4.beginPath(); g4.moveTo(-44, -56); g4.lineTo(44, -56); g4.bezierCurveTo(44, 0, 26, 22, 9, 28); g4.lineTo(9, 44); g4.lineTo(26, 50); g4.lineTo(26, 58); g4.lineTo(-26, 58); g4.lineTo(-26, 50); g4.lineTo(-9, 44); g4.lineTo(-9, 28); g4.bezierCurveTo(-26, 22, -44, 0, -44, -56); g4.closePath(); g4.fillStyle = g; g4.fill();
    g4.save(); g4.clip(); var sh = ((t * .4) % 1) * 260 - 130; g4.fillStyle = 'rgba(255,255,255,.45)'; g4.beginPath(); g4.moveTo(sh, -60); g4.lineTo(sh + 16, -60); g4.lineTo(sh - 24, 60); g4.lineTo(sh - 40, 60); g4.fill(); g4.restore();
    g4.fillStyle = '#ffe596'; g4.fillRect(-48, -62, 96, 9); g4.fillStyle = '#f0281e'; g4.fillRect(-36, 58, 72, 20); g4.restore();
  }
  function climb(f, t) {
    var d = fit(kc, g4), W = d[0], H = d[1], wide = VW > 820, k = wide ? Math.min(H / 640, W / 1150) : Math.min(H / 500, W / 460), q = seg(f, 1.06, 1.74) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(q)), r = q - i, a = way[i], b = way[i + 1], slip = b < a;
    var u = slip ? r * r : io3(seg(r, .12, .88)), top = seg(f, 1.74, 1.84), wx = lerp(a, b, u) * SW, wy = lerp(Y[a], Y[b], u), jump = slip ? 0 : Math.sin(u * Math.PI) * 62, cx = wide ? W * .72 : W * .5, cy = H * (wide ? lerp(.62, .82, io3(top)) : lerp(.66, .84, io3(top)));
    function sx(x) { return cx + (x - wx) * k; } function sy(y) { return cy - (y - wy) * k; }
    var tx = sx(6 * SW), ty = sy(Y[6] + 278 + Math.sin(t * 1.6) * 6);
    if (!RM || top) { g4.save(); g4.translate(tx, ty); g4.rotate(RM ? 0 : t * .12); for (var j = 0; j < 12; j++) { g4.rotate(Math.PI / 6); g4.fillStyle = 'rgba(255,201,60,' + (.02 + .12 * top) + ')'; g4.beginPath(); g4.moveTo(0, 0); g4.lineTo(W, -W * .1); g4.lineTo(W, W * .1); g4.fill(); } g4.restore(); }
    for (j = 0; j < 7; j++) { var x = sx((j - .5) * SW), y = sy(Y[j]), w = (j === 6 ? SW * 6 : SW) * k + 1; g4.fillStyle = ['#1c2540', '#202a49', '#243052', '#28365c', '#2c3c66', '#314271', '#36497c'][j]; g4.fillRect(x, y, w, H - y + 40); g4.fillStyle = j === 6 ? '#ffc93c' : '#5f74ad'; g4.fillRect(x, y, w, 7 * k); }
    if (me.complete && me.naturalWidth) { var h = 150 * k, mw = h * me.naturalWidth / me.naturalHeight, land = slip ? 0 : Math.max(0, 1 - Math.abs(r - .92) * 12) * .08; g4.save(); g4.translate(cx, cy - jump * k); g4.rotate(slip ? -Math.sin(r * Math.PI) * .42 : Math.sin(u * Math.PI) * .09); g4.scale(1 + land, 1 - land); g4.drawImage(me, -mw / 2, -h, mw, h); g4.restore(); }
    cup(tx, ty, k * (1 + top * .25), t);
  }
  /* ten thousand $100 bills */
  var bc = $('#bills'), g3 = bc.getContext('2d'), ord = []; for (k = 0; k < 10000; k++) ord.push(Math.random());
  function money(f, t) {
    var d = fit(bc, g3), W = d[0], H = d[1], wide = W > 820, x0 = wide ? W * .5 : 0, y0 = wide ? 0 : H * .24, w = W - x0, h = (wide ? H : H * .6) - y0, cols = Math.ceil(Math.sqrt(10000 * w / h / 1.9)), rows = Math.ceil(10000 / cols), cw = w / cols, ch = h / rows, q = seg(f, 5.04, 5.72), n = 0;
    for (var i = 0; i < 10000; i++) {
      var r = rows - 1 - (i / cols | 0), st = (i / 10000) * .8 + ord[i] * .12, u = clamp((q - st) / .08, 0, 1); if (u <= 0) continue; if (u === 1) n++;
      var yy = y0 + r * ch; if (u < 1) yy -= (1 - u * u) * (yy + 30);
      g3.fillStyle = ord[i] > .66 ? '#49c77a' : ord[i] > .33 ? '#37a862' : '#6fe09a'; g3.fillRect(x0 + (i % cols) * cw + .5, yy, cw - 1, ch - 1);
    }
    mil.textContent = '$' + (n * 100).toLocaleString('en-US');
  }
  scene(sec, function (t) {
    var p = progress(sec); s = RM ? p : lerp(s, p, ez(.13)); var f = s * 8.5, WT = [1, 1.7, 1, 2.8, 1, 1]; for (var z = 0; z < 5 && f > WT[z]; z++) f -= WT[z]; f = Math.min(N - .001, z + f / WT[z]);
    cap.forEach(function (el, i) { var a = i ? seg(f, i + .02, i + .2) : 1, b = i < N - 1 ? 1 - seg(f, i + .86, i + 1) : 1, o = a * b; el.style.opacity = o; el.style.visibility = o > .01 ? 'visible' : 'hidden'; el.style.transform = RM ? '' : 'translateY(' + ((1 - out4(a)) * 60 - (1 - b) * 50) + 'px)'; });
    bars.forEach(function (el, i) { el.style.setProperty('--f', seg(f, i, i + 1) * 100 + '%'); });
    for (var k in S) { k = +k; var o = seg(f, k - .04, k + .16) * (k < N - 1 ? 1 - seg(f, k + .9, k + 1.04) : 1); S[k].style.opacity = o; S[k].style.visibility = o > .005 ? 'visible' : 'hidden'; }
    var gl = f < 1.2 || (f > 3.85 && f < 5.2); cv.style.visibility = gl ? 'visible' : 'hidden'; if (gl) globe(f, t);
    if (f > .92 && f < 2.08) climb(f, t);
    if (f > 2.9 && f < 4.1) knock(f, t);
    if (f > 4.9) money(f, t);
  });
})();

/* ---------- contact: four questions decide if it's a fit ---------- */
(function () {
  var form = $('#form'), qs = $$('.q', form), pr = $$('#qp i'), back = $('#qback'), intro = $('#qintro'), to = 'nevilleco11@gmail.com', at = 0, ans = [], OK = 2;
  function show(i, focus) {
    at = i; qs.forEach(function (q, k) { q.hidden = k !== i; });
    var end = i > 3; pr.forEach(function (p, k) { p.className = k < (end ? 4 : i) ? 'on' : ''; }); back.hidden = i === 0; intro.hidden = end;
    if (focus) { var t = $('input,h3', qs[i]); if (t) t.focus({ preventScroll: true }); }
  }
  function text() { return 'Hi Neville,\n\nWhat we sell: ' + ans[3] + '\nWe make: ' + ans[0] + ' a month\nAds right now: ' + ans[1] + '\nWhere we lose people: ' + ans[2] + '\n\nWhat would you fix first?\n'; }
  form.addEventListener('click', function (e) {
    var b = e.target.closest('.opts button'); if (!b) return;
    $$('button', b.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    ans[at] = b.textContent; var low = at === 0 && $$('button', b.parentNode).indexOf(b) < OK, n = at + 1;
    setTimeout(function () { show(low ? 5 : n, true); }, RM ? 0 : 260);
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (at !== 3) return; var m = $('#msg'), v = m.value.trim(); if (!v) { m.focus(); return; }
    ans[3] = v; $('#send').href = 'mailto:' + to + '?subject=' + encodeURIComponent('Can you fix this? ' + v.slice(0, 60)) + '&body=' + encodeURIComponent(text()); show(4, true);
  });
  back.addEventListener('click', function () { show(at === 5 ? 0 : at - 1, true); });
  $('#copy').addEventListener('click', function () {
    var b = this, o = b.textContent; if (navigator.clipboard) navigator.clipboard.writeText(text()).then(function () { b.textContent = 'Copied. Paste it in a message.'; setTimeout(function () { b.textContent = o; }, 2400); }, function () {});
  });
  show(0);
})();

/* ---------- one month inside an example ad account ---------- */
(function () {
  var sec = $('#results'), cv = $('#chart'), c = cv.getContext('2d'), sl = $('#spend'), rows = $$('#ads li'), note = $('#adnote'), k0 = 0, day = 0, go = false, D = 30;
  var R = [2.45, 2, .7, .3], sh = function (d) { return d < 6 ? [.25, .25, .25, .25] : d < 11 ? [.4, .35, .25, 0] : [.6, .4, 0, 0]; }, cum = [[0, 0, [0, 0, 0, 0], [0, 0, 0, 0]]], tot = 0;
  for (var d = 0; d < D; d++) { var p = cum[d], s = p[2].slice(), r = p[3].slice(), w = sh(d), ramp = .38 + .72 * Math.min(1, d / 11); for (var i = 0; i < 4; i++) { s[i] += w[i] / D; r[i] += w[i] / D * R[i] * ramp; } cum.push([(d + 1) / D, r[0] + r[1] + r[2] + r[3], s, r]); }
  tot = cum[D][1]; cum.forEach(function (x) { x[1] *= 2 / tot; x[3] = x[3].map(function (v) { return v * 2 / tot; }); });
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); }, k = function (v) { return '$' + (v >= 1e6 ? (v / 1e6) + 'M' : v / 1e3 + 'k'); };
  function at(x) { var a = Math.min(D - 1, Math.floor(x)), f = x - a, A = cum[a], B = cum[a + 1]; return [lerp(A[0], B[0], f), lerp(A[1], B[1], f), A[2].map(function (v, i) { return lerp(v, B[2][i], f); }), A[3].map(function (v, i) { return lerp(v, B[3][i], f); })]; }
  function paint() {
    var S = +sl.value * 1000, v = at(day), W = cv.clientWidth, H = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    $('#hs').textContent = k(S); $('#hr').textContent = k(S * 2); $('#k1').textContent = usd(v[0] * S); $('#k2').textContent = usd(v[1] * S); $('#k3').textContent = (v[0] ? v[1] / v[0] : 0).toFixed(2) + 'x'; $('#k4').textContent = Math.max(1, Math.ceil(day));
    rows.forEach(function (li, i) { var off = i === 3 ? day >= 6 : i === 2 ? day >= 11 : false; li.className = off ? 'off' : day >= 11 ? 'win' : ''; var e = $$('b', li); e[0].textContent = usd(v[2][i] * S); e[1].textContent = usd(v[3][i] * S); e[2].textContent = (v[2][i] ? v[3][i] / v[2][i] : 0).toFixed(2) + 'x'; });
    var n = day < 6 ? 'Week one. Four ads, same budget, nobody gets special treatment.' : day < 11 ? 'The logo ad is losing money, so I switch it off.' : day < 18 ? 'The discount ad goes too. Its budget moves to the two that sell.' : 'From here it\'s new versions of the winners, every week.'; if (note.textContent !== n) note.textContent = n;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); var L = 4, B = H - 26, T = 32, X = function (d) { return L + (W - L - 8) * d / D; }, Y = function (u) { return B - (B - T) * u / 2; };
    c.strokeStyle = '#d3dade'; c.lineWidth = 1; for (i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(L, Y(i / 2)); c.lineTo(W, Y(i / 2)); c.stroke(); }
    c.fillStyle = '#56616b'; c.font = '500 13px Geist,sans-serif'; c.textAlign = 'left'; c.fillText('Day 1', L, H - 6); c.textAlign = 'right'; c.fillText('Day 30', W - 4, H - 6);
    [6, 11].forEach(function (q) { if (day < q) return; c.strokeStyle = '#0c0e12'; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(X(q), T); c.lineTo(X(q), B); c.stroke(); c.setLineDash([]); });
    function line(j, col, wd) { c.beginPath(); c.moveTo(X(0), Y(0)); for (var d = 1; d <= Math.floor(day); d++) c.lineTo(X(d), Y(cum[d][j])); c.lineTo(X(day), Y(v[j])); c.strokeStyle = col; c.lineWidth = wd; c.lineJoin = 'round'; c.stroke(); }
    c.beginPath(); c.moveTo(X(0), Y(0)); for (d = 1; d <= Math.floor(day); d++) c.lineTo(X(d), Y(cum[d][1])); c.lineTo(X(day), Y(v[1])); c.lineTo(X(day), Y(0)); c.closePath(); c.fillStyle = 'rgba(23,135,74,.14)'; c.fill();
    line(0, '#7b8791', 3); line(1, '#17874a', 5);
    [[0, '#56616b', 'Ad spend'], [1, '#126b3a', 'Sales']].forEach(function (z) { c.fillStyle = z[1]; c.beginPath(); c.arc(X(day), Y(v[z[0]]), 6, 0, 7); c.fill(); if (day > 8) { c.textAlign = 'right'; c.font = '600 15px Geist,sans-serif'; c.fillText(z[2], X(day) - 14, Y(v[z[0]]) - 12); } });
  }
  function run() { day = 0; go = true; k0 = 0; }
  sl.addEventListener('input', function () { sl.style.setProperty('--v', (sl.value - sl.min) / (sl.max - sl.min) * 100 + '%'); paint(); });
  $('#replay').addEventListener('click', run);
  if (RM) day = D; else new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { run(); o.disconnect(); } }, { threshold: .4 }).observe($('.acct', sec));
  scene(sec, function () { if (go) { day = Math.min(D, day + DT * (day < 18 ? 2.5 : 5)); if (day >= D) go = false; } paint(); });
})();

/* ---------- copywriting: letters physically rearrange ---------- */
(function () {
  var box = $('#morph'), why = $('#why'), btn = $('#rewrite'), n = 0, good = false, busy = false;
  var sec = $('#words'), tabs = $$('#tabs button'), set = [
    ['Quality chiropractic care for the whole family', 'Woke up stiff again? Get seen today', '<b>Dull.</b> Nobody wakes up wanting quality chiropractic care.', '<b>Better.</b> Pain makes them click. A free slot today makes them book.'],
    ['State of the art fitness facility', 'Hate the gym? Start with 20 minutes', '<b>Dull.</b> Nobody joins a gym for the facility.', '<b>Better.</b> It talks to the person who keeps putting it off. Twenty minutes sounds doable.'],
    ['We offer plumbing services', 'Your leak, fixed before dinner', '<b>Dull.</b> Every plumber on earth could say this.', '<b>Better.</b> They\'re about to call three companies. This one gave them a time.'],
    ['Shop our new mattress collection', 'Sleep on it for 100 nights, then decide', '<b>Dull.</b> Every shop has a new collection. Nobody asked for one.', '<b>Better.</b> The risk is gone. Trying it is easier than thinking about it.']
  ];
  function build(t) {
    var d = document.createElement('div'); d.className = 'tx'; d.setAttribute('aria-label', t);
    d.innerHTML = t.split(' ').map(function (w) { return '<span class="w" aria-hidden="true">' + w.split('').map(function (c) { return '<span class="c">' + c + '</span>'; }).join('') + '</span>'; }).join(' ');
    return d;
  }
  function show(t, w) {
    var old = $('.tx', box), next = build(t), R = box.getBoundingClientRect();
    why.innerHTML = w;
    if (!old || RM || !box.animate) { box.innerHTML = ''; box.appendChild(next); return; }
    var from = $$('.c', old).map(function (c) { var r = c.getBoundingClientRect(); return { el: c, t: c.textContent.toLowerCase(), x: r.left - R.left, y: r.top - R.top, used: false }; });
    box.innerHTML = ''; box.appendChild(next); busy = true;
    var R2 = box.getBoundingClientRect();
    $$('.c', next).forEach(function (c, i) {
      var r = c.getBoundingClientRect(), x = r.left - R2.left, y = r.top - R2.top, ch = c.textContent.toLowerCase();
      var m = from.filter(function (f) { return !f.used && f.t === ch; }).sort(function (p, q) { return Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y); })[0];
      if (m) {
        m.used = true; var dx = m.x - x, dy = m.y - y;
        c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(' + dx * .45 + 'px,' + (dy * .45 - 70) + 'px) rotate(' + (dx > 0 ? -24 : 24) + 'deg)', offset: .5 }, { transform: 'none' }], { duration: 900, delay: i * 14, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'backwards' });
      } else {
        c.animate([{ transform: 'translateY(.7em) scale(0)', color: '#f0281e' }, { transform: 'none', color: '#f0281e', offset: .55 }, { transform: 'none', color: '#0c0e12' }], { duration: 1500, delay: 420 + i * 16, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
      }
    });
    from.forEach(function (f, i) {
      if (f.used) return;
      f.el.className = 'c gone'; box.appendChild(f.el);
      var s = 'translate(' + f.x + 'px,' + f.y + 'px)';
      f.el.animate([{ transform: s, opacity: 1 }, { transform: 'translate(' + (f.x + (Math.random() - .5) * 160) + 'px,' + (f.y + 420) + 'px) rotate(' + (Math.random() - .5) * 320 + 'deg)', opacity: 0 }], { duration: 850, delay: i * 12, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' }).onfinish = function () { f.el.remove(); };
    });
    setTimeout(function () { busy = false; }, 950);
  }
  function pick(i) {
    n = i; good = false; sec.dataset.i = i; sec.dataset.good = ''; tabs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
    show(set[n][0], set[n][2]); btn.textContent = 'Fix this ad';
  }
  btn.addEventListener('click', function () {
    if (busy) return; btn.classList.add('used');
    if (good) return pick((n + 1) % set.length);
    good = true; sec.dataset.good = '1'; show(set[n][1], set[n][3]); btn.textContent = 'Next business';
  });
  tabs.forEach(function (b, i) { b.addEventListener('click', function () { if (!busy && i !== n) pick(i); else if (!busy && good) pick(i); }); });
  show(set[0][0], set[0][2]);
})();

/* ---------- affiliate page assembles itself in 3D ---------- */
(function () {
  var sec = $('#sites'), pg = $('#pg'), steps = $$('#steps li'), cur = $('#cur'), hit = $('#hit'), cta = $('#cta'), s = 0;
  var pl = $$('.pl', pg).map(function (el) { return { el: el, k: el.dataset.k.split(',').map(Number) }; });
  scene(sec, function (t) {
    var p = RM ? 1 : progress(sec); s = RM ? 1 : lerp(s, p, ez(.14));
    var sc = parseFloat(getComputedStyle(pg).getPropertyValue('--s')) || 1; sc *= VW > 820 ? clamp(VH / 820, .6, 1.15) : clamp(VH / 780, .72, 1.1);
    var r = io3(seg(s, 0, .8)), fl = RM ? 0 : Math.sin(t * .8) * 3;
    pg.style.transform = 'scale(' + sc + ') rotateX(' + lerp(52, 6, r) + 'deg) rotateY(' + (lerp(-12, -14, r) + fl) + 'deg) rotateZ(' + lerp(34, 1, r) + 'deg)';
    pl.forEach(function (o, i) {
      var q = 1 - io3(seg(s, .02 + i * .045, .34 + i * .045)), k = o.k, b = i ? 14 + (i % 3) * 5 : 0;
      o.el.style.transform = 'translate3d(' + k[0] * q + 'px,' + k[1] * q + 'px,' + (k[2] * q + b) + 'px) rotateX(' + k[3] * q + 'deg) rotateY(' + k[4] * q + 'deg) rotateZ(' + k[5] * q + 'deg)';
    });
    var c = io3(seg(s, .78, .91)), press = s > .91 && s < .95 ? .86 : 1;
    cur.style.opacity = seg(s, .76, .8);
    cur.style.transform = 'translate3d(' + lerp(470, 270, c) + 'px,' + lerp(120, 474, c) + 'px,70px) scale(' + press + ')';
    cta.style.background = s > .91 ? '#0c0e12' : '#f0281e';
    var w = seg(s, .91, 1); hit.style.opacity = w > 0 ? (1 - w) : 0; hit.style.transform = 'translate3d(262px,466px,60px) scale(' + (1 + w * 22) + ')';
    var on = s < .22 ? 0 : s < .46 ? 1 : s < .7 ? 2 : 3; pg.classList.toggle('cold', s < .4); pg.classList.toggle('won', s > .93); steps.forEach(function (l, i) { l.classList.toggle('on', i === on); });
  });
})();

/* ---------- full-stack: six layers, one person climbing them ---------- */
(function () {
  var sec = $('#full'), cap = $$('#fcap li'), F = $('#stack'), c = F.getContext('2d'), s = 0, dpr = 1, INK = '#0c0e12', RED = '#f0281e', YEL = '#ffc93c', GREY = '#d4dde2';
  var names = ['', 'A stranger', 'Curious', 'Asking questions', 'Your client', 'Your client'], bits = [], act = [0, 0, 0, 0, 0, 0], W2 = 210, H2 = 150, rad = Math.PI / 180;
  for (var i = 0; i < 34; i++) bits.push([i / 34, Math.random() * .5 + .8, Math.random()]);
  function fit() { dpr = Math.min(devicePixelRatio || 1, 1.75); var w = Math.round(VW * dpr), h = Math.round(VH * dpr); if (F.width !== w || F.height !== h) { F.width = w; F.height = h; } c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH); }
  function rr(x, y, w, h, r, f) { if (w <= 0 || h <= 0) return; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); c.fillStyle = f; c.fill(); }
  function man(x, y, r, hot) {
    c.fillStyle = 'rgb(' + [lerp(134, 240, hot), lerp(150, 40, hot), lerp(162, 30, hot)].map(Math.round).join() + ')';
    c.beginPath(); c.arc(x, y - r * 1.75, r * .62, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - r * .95, y); c.quadraticCurveTo(x - r * .95, y - r * 1.12, x, y - r * 1.12); c.quadraticCurveTo(x + r * .95, y - r * 1.12, x + r * .95, y); c.closePath(); c.fill();
  }
  /* what is printed on each layer, drawn flat in a 420 x 300 box */
  var face = [
    function (k) { ['What they get', 'What it costs', 'What if it fails'].forEach(function (n, j) { var y = 92 + j * 62, u = out4(seg(k, .2 + j * .22, .5 + j * .22)); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(24, y, 372, 2); c.fillStyle = '#fff'; c.font = '600 24px Geist,sans-serif'; c.fillText(n, 24, y + 32); if (u > 0) { c.save(); c.translate(380, y + 32); c.scale(u, u); c.strokeStyle = YEL; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-11, 0); c.lineTo(-3, 8); c.lineTo(12, -9); c.stroke(); c.restore(); } }); },
    function (k, t) { var u = t * .42, n = Math.floor(u), off = io3(seg(u - n, .45, .95)) * 130; c.save(); c.beginPath(); c.rect(24, 88, 372, 188); c.clip(); for (var j = 0; j < 5; j++) { var x = 24 + j * 130 - off; rr(x, 88, 112, 188, 5, (n + j) % 3 === 1 ? RED : GREY); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 46, 166); c.lineTo(x + 72, 182); c.lineTo(x + 46, 198); c.fill(); } c.restore(); },
    function (k, t) { rr(24, 86, 372, 190, 5, '#fff'); rr(46, 106, 300 * k, 22, 3, INK); rr(46, 138, 210 * k, 22, 3, INK); rr(46, 172, 262 * k, 10, 3, '#c4ced5'); var b = 1 - Math.max(0, Math.sin(t * 3.4) - .8) * .35; c.save(); c.translate(210, 232); c.scale(b, b); rr(-164, -24, 328, 48, 5, RED); c.restore(); },
    function (k, t) { var u = (t * .26) % 1; [[24, 88, 230, GREY, 0], [136, 148, 260, RED, 1], [24, 208, 170, GREY, 0]].forEach(function (b, j) { var q = RM ? 1 : out4(seg(u, .04 + j * .16, .16 + j * .16)) * (1 - seg(u, .94, .99)) * k; if (q <= 0) return; c.save(); c.translate(b[0] + (b[4] ? b[2] : 0), b[1] + 48); c.scale(q, q); rr(b[4] ? -b[2] : 0, -48, b[2], 48, 13, b[3]); c.restore(); }); },
    function (k) { for (var j = 0; j < 12; j++) { var x = 24 + (j % 4) * 95, y = 88 + (j >> 2) * 65, o = [1, 4, 6, 11].indexOf(j), u = o < 0 ? 0 : out4(seg(k, .15 + o * .2, .4 + o * .2)); rr(x, y, 87, 57, 4, '#374152'); if (u > 0) { c.globalAlpha = u; rr(x, y, 87, 57, 4, YEL); c.globalAlpha = 1; } } },
    function (k) { [['A', '#7d8d99', lerp(.34, .46, k)], ['B', RED, lerp(.34, 1, io3(k))]].forEach(function (b, j) { var y = 88 + j * 101; rr(24, y, 372 * b[2], 87, 5, b[1]); c.fillStyle = '#fff'; c.font = '850 34px Anybody,sans-serif'; c.fillText(b[0], 42, y + 56); }); }
  ];
  var look = [['The offer', '#1b2230', '#0c0e12', '#05070a', '#fff'], ['Ads', '#fff', '#b9c6ce', '#93a4af', INK], ['Landing page', RED, '#b0160e', '#86100a', '#fff'], ['Follow-up', '#fff', '#b9c6ce', '#93a4af', INK], ['The sale', '#1b2230', '#0c0e12', '#05070a', '#fff'], ['Testing', '#fff', '#b9c6ce', '#93a4af', INK]];
  scene(sec, function (t) {
    var p = progress(sec); s = RM ? p : lerp(s, p, ez(.12)); if (Math.abs(s - p) < .0002) s = p;
    var f = s * 8.4, wide = VW > 820, end = io3(seg(f, 7, 7.7)), open = io3(seg(f, .55, 1.15)), on = Math.floor(f) - 1;
    var gap = lerp(lerp(30, 150, open), 104, end), a = lerp(lerp(60, 54, open), 60, end) * rad, b = (lerp(-34, -44, s) + (RM ? 0 : Math.sin(t * .5) * 1.5)) * rad, ca = Math.cos(a), sa = Math.sin(a);
    var far = Math.min((wide ? VH - 90 : VH * .56) / (gap * 5 * sa + 290), (wide ? VW * .5 : VW * .94) / 540), near = Math.min(wide ? VH / 590 : VH / 900, (wide ? VW * .5 : VW * .9) / 540);
    var mid = open * (1 - end), sc = lerp(far, near, mid), step = f < 2 ? 0 : f >= 7 ? 5 : Math.floor(f) - 2 + io3(seg(f % 1, 0, .36)), cam = lerp(gap * 2.5, gap * step, mid);
    var cx = wide ? VW * .7 : VW * .5, cy = VH * (wide ? lerp(.52, .59, mid) : lerp(.36, .4, mid)) + sc * cam * sa;
    function pr(x, y, z, q) { q = q === undefined ? b : q; return [cx + sc * (x * Math.cos(q) - y * Math.sin(q)), cy + sc * ((x * Math.sin(q) + y * Math.cos(q)) * ca - z * sa)]; }
    fit();
    function crowd(front) {
      if (end > .02) bits.forEach(function (o) {
        var u = RM ? o[0] : (o[0] + t * .075) % 1, an = u * Math.PI * 4.4 + o[2] * .5, r = 300 * o[1] + 20, x = Math.cos(an) * r, y = Math.sin(an) * r * .86;
        if ((x * Math.sin(b) + y * Math.cos(b) > 0) !== front) return;
        var P = pr(x, y, lerp(-110, gap * 5 + 130, u)); c.globalAlpha = end * Math.min(1, u * 8, (1 - u) * 8); man(P[0], P[1], 11 * sc * (front ? 1.1 : .85), u); c.globalAlpha = 1;
      });
    }
    crowd(false);
    for (var i = 0; i < 6; i++) {
      var up = i ? (1 - io3(seg(f, i + .98, i + 1.34))) * mid : 0; act[i] += ((f < 1 || f >= 7 || i <= on ? 1 : 0) - act[i]) * (RM ? 1 : ez(.045));
      if (up > .97) continue;
      var L = look[i], z = i * gap + up * (VH * .62 + 200 * sc) / (sc * sa), q = b + up * 22 * rad, dn = 20 * sc * sa, A = pr(-W2, -H2, z, q), B = pr(-W2, H2, z, q), C = pr(W2, H2, z, q), O = pr(0, 0, z, q), cq = Math.cos(q), sq = Math.sin(q);
      if (B[1] < -60 || A[1] > VH + 400) continue;
      c.fillStyle = L[3]; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(B[0], B[1] + dn); c.lineTo(A[0], A[1] + dn); c.fill();
      c.fillStyle = L[2]; c.beginPath(); c.moveTo(B[0] - .5, B[1]); c.lineTo(C[0], C[1]); c.lineTo(C[0], C[1] + dn); c.lineTo(B[0] - .5, B[1] + dn); c.fill();
      c.save(); c.transform(sc * cq, sc * sq * ca, -sc * sq, sc * cq * ca, O[0], O[1]); c.translate(-W2, -H2);
      c.fillStyle = L[1]; c.fillRect(0, 0, 420, 300); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = L[4]; c.font = '850 semi-expanded 42px Anybody,sans-serif'; c.fillText(L[0], 24, 60); face[i](act[i], t);
      var nx = i < 5 ? 1 - (1 - io3(seg(f, i + 1.98, i + 2.34))) * mid : 0; if (nx > .02) { c.beginPath(); c.rect(0, 0, 420, 300); c.clip(); c.fillStyle = 'rgba(12,14,18,' + .13 * nx * nx * nx + ')'; c.fillRect(-gap * .3, gap * .3, 420, 300); }
      c.restore();
    }
    cap.forEach(function (e, i) {
      var A = i ? seg(f, i + .04, i + .24) : 1, Z = i === 0 ? 1 - seg(f, .76, 1) : i < 7 ? 1 - seg(f, i + .86, i + 1) : 1, o = A * Z;
      e.style.opacity = o; e.style.visibility = o > .01 ? 'visible' : 'hidden'; e.style.transform = RM ? '' : 'translateY(' + ((1 - out4(A)) * 54 - (1 - Z) * 40) + 'px)';
    });
    /* the person hops up one layer at a time */
    if (f > 2 && f < 7.25) {
      var k = clamp(Math.floor(f) - 1, 1, 5), h = f < 7 ? io3(seg(f % 1, .3, .6)) : 1, jump = Math.sin(h * Math.PI), first = k === 1, R = 17 * sc;
      var xx = W2 - 34 + (first ? (1 - h) * 300 : 0), yy = -H2 + 44, P = pr(xx + (first ? 0 : jump * 70), yy - jump * 20, (first ? gap : (k - 1 + h) * gap) + 4 + jump * 110);
      c.globalAlpha = (1 - seg(f, 7, 7.25)) * (first ? seg(h, 0, .3) : 1); man(P[0], P[1], R, first ? 0 : Math.min(1, (k - 2 + h) / 3));
      var n = names[h > .5 || first ? k : k - 1]; c.font = '600 ' + (wide ? 18 : 15) + 'px Geist,sans-serif';
      var w = c.measureText(n).width, lx = clamp(P[0] - w / 2 - 11, 10, VW - w - 32), ly = Math.max(26, P[1] - R * 2.5 - 24);
      c.fillStyle = INK; c.fillRect(lx, ly - 17, w + 22, 34); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(n, lx + 11, ly + 1); c.globalAlpha = 1;
    }
    crowd(true);
  });
})();

/* ---------- first call: three sentences that act themselves out ---------- */
(function () {
  var sec = $('#truth'), P = $$('.say3', sec), h2 = $('h2', sec), s = 0, INK = '#0c0e12', RED = '#f0281e', GREEN = '#17874a';
  P.forEach(function (p) {
    var b = $('.big', p); b.innerHTML = b.textContent.split(' ').map(function (x) { return '<span>' + x + '</span>'; }).join(' ');
    p.w = $$('span', b); p.b = b; p.cv = $('canvas', p); p.c = p.cv.getContext('2d'); p.o = $('.then', p);
  });
  function fit(p) { var r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(VW * r), h = Math.round(VH * r); if (p.cv.width !== w || p.cv.height !== h) { p.cv.width = w; p.cv.height = h; } p.c.setTransform(r, 0, 0, r, 0, 0); p.c.clearRect(0, 0, VW, VH); return p.c; }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function land(u, k) { return u < .6 ? (u / .6) * (u / .6) : 1 - Math.sin((u - .6) / .4 * Math.PI) * k; }
  function area() { return VW > 820 ? { x: VW * .58, y: VH * .13, w: VW * .36, h: VH * .7 } : { x: VW * .08, y: VH * .42, w: VW * .84, h: VH * .36 }; }
  function font(c, big) { c.font = '600 ' + (VW > 820 ? big : 15) + 'px Geist,sans-serif'; }
  var lean = [13, -9, 22, -16, 8, -24, 11, -7, 17, -12];
  var art = [
    /* the plank under the sentence snaps, then a better post goes in */
    function (p, c, g) {
      var x = p.b.offsetLeft, w = p.b.offsetWidth, y = p.b.offsetTop + p.b.offsetHeight + 12, fl = VH * .84, hh = fl - y, th = VW > 820 ? 16 : 12, px = x + w * .88;
      var fix = io3(seg(g, .56, .8)), tilt = out4(seg(g, .2, .34)) * (1 - fix), fall = out4(seg(g, .2, .36)), shake = g > .1 && g < .2 && !RM ? Math.sin(g * 900) * 2 : 0;
      c.fillStyle = INK; c.fillRect(0, fl, VW, 3); c.fillRect(x + w * .08, y, th * 1.3, hh);
      if (fix < 1) {
        c.globalAlpha = 1 - seg(g, .5, .62); c.strokeStyle = '#8b97a0'; c.lineWidth = 6; c.lineCap = 'round';
        if (g < .2) { c.beginPath(); c.moveTo(px + shake, y); c.lineTo(px - shake * 2, y + hh * .5); c.lineTo(px, fl); c.stroke(); }
        else { c.beginPath(); c.moveTo(px, fl); c.lineTo(px + 8, fl - hh * .42); c.lineTo(px + 14, fl - hh * .38); c.stroke(); c.save(); c.translate(px + 40 * fall, lerp(y + hh * .4, fl - 5, fall)); c.rotate(fall * 1.5); c.beginPath(); c.moveTo(0, -hh * .22); c.lineTo(0, hh * .22); c.stroke(); c.restore(); }
        c.globalAlpha = 1;
      }
      if (fix > 0) { c.fillStyle = RED; c.fillRect(px - th * 1.6, fl - hh * fix, th * 4.2, hh * fix); }
      c.save(); c.translate(x + w * .08, y); c.rotate(tilt * .2 + shake * .002); c.fillStyle = INK; c.fillRect(-w * .08, 0, w, th); c.restore();
      font(c, 19); c.fillStyle = INK; c.textAlign = VW > 820 ? 'left' : 'right'; var tx = VW > 820 ? px + th * 4 : px - th * 2.4, ty = lerp(y, fl, .55);
      if (g < .2) c.fillText('Weak offer', tx, ty); else if (fix > .6) c.fillText('Strong offer', tx, ty);
      p.w.forEach(function (e, i) {
        var st = .22 + (p.w.length - 1 - i) * .012, u = seg(g, st, st + .17), back = 1 - io3(seg(g, .62 + i * .012, .8 + i * .012)), k = u * back;
        var drop = fl - (p.b.offsetTop + e.offsetTop + e.offsetHeight) - 14 - (VW > 820 ? [0, 1, 0, 1.2, .1][i % 5] * .8 : i % 3 * 1.25) * e.offsetHeight, tw = lerp(x, VW - x - e.offsetWidth, i / (p.w.length - 1)) - x - e.offsetLeft;
        e.style.transform = k > 0 ? 'translate(' + tw * out4(u) * back + 'px,' + drop * land(u, .12) * back + 'px) rotate(' + lean[i % 10] * k + 'deg)' : '';
      });
    },
    /* a glass dome keeps busy hands off the ad */
    function (p, c, g) {
      var A = area(), gr = A.y + A.h, cx = A.x + A.w / 2, w = Math.min(A.w * .5, A.h * .58), h = Math.min(A.h * .66, w * 1.3), x = cx - w / 2, y = gr - h, grow = seg(g, .02, .95), dw = w * 1.36, dh = h * 1.24, i, q;
      c.fillStyle = '#2b3442'; rr(c, cx - dw * .62, gr, dw * 1.24, 22, 3); c.fill();
      c.fillStyle = '#fff'; rr(c, x, y, w, h, 8); c.fill(); c.fillStyle = RED; c.fillRect(x + 12, y + 12, w - 24, h * .42);
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - h * .05, y + 12 + h * .14); c.lineTo(cx + h * .07, y + 12 + h * .21); c.lineTo(cx - h * .05, y + 12 + h * .28); c.fill();
      c.fillStyle = INK; c.font = '600 ' + Math.max(13, w * .07) + 'px Geist,sans-serif'; c.textAlign = 'left'; c.fillText('Sales from this ad', x + 14, y + h * .56);
      c.strokeStyle = GREEN; c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.beginPath();
      for (i = 0; i <= 30; i++) { q = i / 30 * (.3 + .7 * grow); c.lineTo(x + 16 + (w - 32) * q, y + h * .93 - h * .3 * (q * q * .75 + q * .2 + Math.sin(q * 17) * .035)); } c.stroke();
      c.save(); c.translate(0, lerp(-gr - 60, 0, land(seg(g, .2, .36), .05))); c.beginPath(); c.moveTo(cx - dw / 2, gr); c.lineTo(cx - dw / 2, gr - dh + dw * .42); c.bezierCurveTo(cx - dw / 2, gr - dh - dw * .13, cx + dw / 2, gr - dh - dw * .13, cx + dw / 2, gr - dh + dw * .42); c.lineTo(cx + dw / 2, gr); c.closePath();
      c.fillStyle = 'rgba(190,215,235,.13)'; c.fill(); c.strokeStyle = '#dfe9f0'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 7; c.beginPath(); c.moveTo(cx - dw * .41, gr - dh * .2); c.lineTo(cx - dw * .41, gr - dh * .58); c.stroke();
      c.fillStyle = '#dfe9f0'; c.beginPath(); c.arc(cx, gr - dh - 10, 11, 0, 7); c.fill(); c.restore();
      var m = seg(g, .4, .92) * 3, n = Math.floor(m), r = m - n, go = r < .42 ? io3(r / .42) : 1 - out4((r - .42) / .58), side = n % 2 ? -1 : 1, ex = cx + side * (dw / 2 + 4), ey = gr - dh * [.5, .62, .3, .3][n];
      c.globalAlpha = seg(g, .36, .42) * (1 - seg(g, .9, .96));
      if (r > .4 && r < .62) { c.strokeStyle = '#ffc93c'; c.lineWidth = 5; [-.9, -.3, .3, .9].forEach(function (a) { var d = 16 + (r - .4) * 160, aa = side > 0 ? a : Math.PI - a; c.beginPath(); c.moveTo(ex + Math.cos(aa) * d, ey + Math.sin(aa) * d); c.lineTo(ex + Math.cos(aa) * (d + 14), ey + Math.sin(aa) * (d + 14)); c.stroke(); }); }
      c.save(); c.translate(lerp(cx + side * dw * 1.05, ex, go), lerp(ey + 90, ey, go)); c.scale(side * 1.25, 1.25); c.rotate((1 - go) * .25);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(27, 18); c.lineTo(15, 20); c.lineTo(22, 33); c.lineTo(16, 36); c.lineTo(9, 23); c.lineTo(0, 31); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.restore(); c.globalAlpha = 1;
    },
    /* the scale decides */
    function (p, c, g) {
      var A = area(), gr = A.y + A.h, cx = A.x + A.w / 2, L = A.w * .34, top = A.y + A.h * .12, n = 3, hit = 0, i, sz = Math.min(A.w, A.h) * .17;
      for (i = 0; i < n; i++) hit += seg(g, .16 + i * .11, .22 + i * .11);
      var an = -.3 * out4(seg(g, 0, .1)) + hit * .055, sl = seg(g, .56, .64), shk = sl >= 1 && g < .72 && !RM ? Math.sin(g * 700) * 7 * (1 - seg(g, .64, .72)) : 0;
      c.save(); c.translate(shk, shk * .6); c.fillStyle = INK; c.fillRect(cx - 7, top, 14, gr - top); rr(c, cx - A.w * .17, gr - 14, A.w * .34, 14, 3); c.fill();
      c.save(); c.translate(cx, top); c.rotate(an); c.fillRect(-L - 8, -7, L * 2 + 16, 14); c.restore(); c.beginPath(); c.arc(cx, top, 17, 0, 7); c.fillStyle = RED; c.fill();
      font(c, 19); c.textAlign = 'center';
      [-1, 1].forEach(function (d) {
        var ex = cx + Math.cos(an) * L * d, ey = top + Math.sin(an) * L * d, r = A.w * .145, py = ey + A.h * .42;
        c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(ex - r, py); c.lineTo(ex, ey); c.lineTo(ex + r, py); c.stroke();
        c.fillStyle = INK; c.beginPath(); c.moveTo(ex - r - 6, py); c.lineTo(ex + r + 6, py); c.quadraticCurveTo(ex, py + r * .62, ex - r - 6, py); c.fill();
        if (d < 0) { c.fillStyle = '#2b3442'; rr(c, ex - sz * .62, py - sz * 1.15, sz * 1.24, sz * 1.15, 4); c.fill(); }
        else for (i = 0; i < n; i++) { var u = seg(g, .1 + i * .11, .22 + i * .11); if (u <= 0) continue; var yy = lerp(A.y - 180, py - sz * .16 - i * sz * .27, u * u); c.fillStyle = GREEN; rr(c, ex - sz * .5, yy - sz * .12, sz, sz * .23, 5); c.fill(); c.fillStyle = '#7fd6a3'; c.fillRect(ex - sz * .34, yy - sz * .02, sz * .68, 3); }
        c.fillStyle = INK; c.fillText(d < 0 ? 'What I cost' : 'What I make you', ex, py + r * .34 + 30);
      });
      c.restore();
      if (sl > 0) { var z = lerp(3.4, 1, sl * sl), k = Math.min(A.w * .4, A.h * .5); c.save(); c.translate(cx + shk, A.y + A.h * .4); c.rotate(-.16); c.scale(z, z); c.globalAlpha = Math.min(1, sl * 1.6); c.fillStyle = 'rgba(223,229,233,.95)'; c.strokeStyle = RED; c.lineWidth = 12; rr(c, -k * .62, -k * .36, k * 1.24, k * .72, 8); c.fill(); c.stroke(); c.fillStyle = RED; c.font = '900 ' + k * .56 + 'px Anybody,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NO', 0, k * .03); c.restore(); }
    }
  ];
  scene(sec, function () {
    var pp = progress(sec); s = RM ? pp : lerp(s, pp, ez(.13)); var f = Math.min(2.999, s * 3.02);
    P.forEach(function (p, k) {
      var u = k ? io3(seg(f, k - .14, k + .04)) : 1, gone = k < 2 ? seg(f, k + .9, k + 1.05) : 0;
      p.style.transform = 'translate3d(0,' + (1 - u) * 100 + '%,0)'; p.style.visibility = u > 0 && gone < 1 ? 'visible' : 'hidden'; if (u <= 0 || gone >= 1) return;
      var g = RM ? .9 : clamp(f - k, 0, 1), o = seg(g, [.66, .4, .66][k], [.78, .52, .76][k]); art[k](p, fit(p), g);
      p.o.style.opacity = o; p.o.style.transform = 'translateY(' + (1 - out4(o)) * 24 + 'px)';
    });
    h2.style.color = f > 1 && f < 2 ? '#fff' : INK;
  });
})();

/* top bar: dark text on light sections, white on dark ones */
var nav = $('nav'), secs = $$('main > section');
var ly = scrollY;
function tone() {
  var y = scrollY, d = y - ly; if (Math.abs(d) < 6 && y > 10) return; ly = y;
  var top = y < VH * .55;
  nav.classList.toggle('solid', !top); nav.classList.toggle('away', !top && d > 0);
  document.body.classList.toggle('hero-on', top);
}
addEventListener('scroll', tone, { passive: true }); tone();
requestAnimationFrame(tick);
})();
