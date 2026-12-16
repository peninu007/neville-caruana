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

/* ---------- hero poster: letters rise, then lean towards the pointer ---------- */
(function () {
  var hero = $('#top'), fig = $('#fig'), t0 = 0, L = [], mx = 0, my = 0, gx = VW * .7, gy = VH * .3;
  $$('.l1, .l2 span', hero).forEach(function (el) {
    var t = el.textContent; el.textContent = '';
    t.split(' ').forEach(function (w, wi, all) {
      var s = document.createElement('span'); s.style.display = 'inline-block';
      w.split('').forEach(function (c) { var i = document.createElement('i'); i.textContent = c; s.appendChild(i); L.push({ el: i, w: 106, row: L.length < 11 ? 0 : 1 }); });
      el.appendChild(s); if (wi < all.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });
  var base = null;
  function place() { base = L.map(function (o) { var r = o.el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + scrollY]; }); }
  addEventListener('resize', function () { base = null; });
  if (document.fonts) document.fonts.ready.then(function () { base = null; });
  scene(hero, function (t) {
    if (!t0) t0 = t;
    var y = scrollY; if (y > VH) return;
    var a = RM ? 9 : t - t0;
    if (!base && a > 1.9) place();
    var tx = mouse.on ? mouse.x : VW * (.5 + .45 * Math.sin(t * .8)), ty = mouse.on ? mouse.y : VH * .3;
    gx = lerp(gx, tx, ez(.08)); gy = lerp(gy, ty, ez(.08)); mx = lerp(mx, tx / VW - .5, ez(.06)); my = lerp(my, ty / VH - .5, ez(.06));
    L.forEach(function (o, i) {
      var k = out4(seg(a, .15 + i * .05, 1.05 + i * .05));
      if (a < 2.4) o.el.style.transform = 'translateY(' + (1 - k) * 130 + 'vh) rotate(' + (1 - k) * (i % 2 ? 24 : -24) + 'deg)';
    });
    if (base && !RM) {
      var g = L.map(function (o, i) { return Math.exp(-Math.pow((base[i][0] - gx) / (VW * .15), 2) - Math.pow((base[i][1] - gy) / (VH * .5), 2)); });
      [0, 1].forEach(function (r) {
        var n = 0, m = 0; L.forEach(function (o, i) { if (o.row === r) { n++; m += g[i]; } }); m /= n;
        L.forEach(function (o, i) { if (o.row !== r) return; o.w = lerp(o.w, clamp(106 + (g[i] - m) * 46, 62, 150), ez(.16)); o.el.style.fontVariationSettings = '"wdth" ' + o.w.toFixed(1) + ',"wght" 900'; });
      });
    }
    var f = RM ? 1 : out4(seg(a, .1, 1.5)), small = VW <= 820;
    fig.style.transform = 'translate3d(calc(' + (small ? -33 : -39) + '% + ' + (-mx * 26) + 'px),' + ((1 - f) * 70 + y * .0) + '%,0) translateY(' + (-my * 8 - y * .12) + 'px)';
    $('#h1').style.transform = 'translateY(' + y * .3 + 'px)';
  }).vis = true;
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

/* ---------- alerts landing while he's on the boat ---------- */
(function () {
  var el = $('#pings'); if (RM) return; $$('p', el).forEach(function (p, i) { p.style.setProperty('--n', i + .4); }); el.classList.add('wait');
  new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { el.classList.add('run'); requestAnimationFrame(function () { el.classList.remove('wait'); }); o.disconnect(); } }, { threshold: .4 }).observe(el);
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
    function (t) { /* scale finds its balance */
      var a = (1 - g) * .34 + Math.sin(t * 1.5) * .018; c.lineWidth = 6; line(0, -130, 0, 130); box(-58, 126, 116, 20, 4, INK); c.save(); c.translate(0, -122); c.rotate(a); line(-118, 0, 118, 0); c.restore(); c.beginPath(); c.arc(0, -122, 11, 0, 7); c.fillStyle = RED; c.fill(); c.stroke();
      [-1, 1].forEach(function (s) { var x = Math.cos(a) * 118 * s, y = -122 + Math.sin(a) * 118 * s; c.lineWidth = 4; line(x, y, x - 46, y + 92); line(x, y, x + 46, y + 92); box(x - 58, y + 90, 116, 14, 4, '#fff');
        if (s < 0) { for (var i = 0; i < 3; i++) box(x - 40 + (i % 2) * 5, y + 66 - i * 22, 72, 20, 3, i === 1 ? '#f2a900' : '#ffbf1f'); }
        else { box(x - 38, y + 22, 76, 66, 3, '#fff'); c.strokeStyle = RED; c.lineWidth = 6; line(x - 28, y + 36, x - 10, y + 50, x + 4, y + 44, x + 28, y + 76); c.strokeStyle = INK; } });
    },
    function (t) { /* pipe stops leaking */
      var leak = 1 - clamp(g * 1.6, 0, 1); if (leak > .1 && drops.length < 70) for (var k = 0; k < 2; k++) drops.push([4, -10, (Math.random() - .35) * 230, -90 - Math.random() * 150]);
      c.fillStyle = '#2477c9'; drops = drops.filter(function (d) { d[3] += 620 * DT; d[0] += d[2] * DT; d[1] += d[3] * DT; c.beginPath(); c.arc(d[0], d[1], 6, 0, 7); c.fill(); return d[1] < 128; });
      c.fillStyle = '#2477c9'; c.beginPath(); c.ellipse(0, 134, 40 + 100 * leak, 7 + 8 * leak, 0, 0, 7); if (leak > .02) c.fill();
      c.lineWidth = 6; box(-170, -38, 340, 56, 4, '#e8eef2'); box(-128, -48, 26, 76, 4, '#fff'); box(102, -48, 26, 76, 4, '#fff'); if (leak > .05) { c.lineWidth = 5; line(-8, -38, 4, -22, -6, -10, 10, 6); }
      var y = lerp(-240, -10, clamp(g, 0, 1.1)); box(-34, y - 42, 68, 84, 6, RED); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, y, 13, 0, 7); c.fill(); c.stroke(); line(-7, y + 7, 7, y - 7);
    },
    function (t) { /* two fall, one survives */
      c.lineWidth = 6; line(-160, 112, 160, 112);
      [-1, 1, 0].forEach(function (i) { var bad = i !== 0, q = clamp(g, 0, 1.2), y = bad ? q * q * 330 : -Math.max(0, Math.sin(q * Math.PI)) * 46, r = bad ? i * q * 1.5 : 0; c.save(); c.translate(i * 104 + (bad ? i * q * 40 : 0), 60 + y); c.rotate(r); if (!bad) c.scale(1 + .16 * q, 1 + .16 * q); box(-42, -52, 84, 102, 4, bad ? '#fff' : lerp(0, 1, q) > .5 ? '#ffc93c' : '#fff'); c.lineWidth = 5; line(-24, -18, 24, -18); line(-18, -18, -18, 18); line(18, -18, 18, 18); c.lineWidth = 6; c.restore(); });
      if (g > .55) { var z = clamp((g - .55) * 4, 0, 1); c.save(); c.translate(54, -38); c.scale(2 - z, 2 - z); c.globalAlpha = z; c.rotate(-.16); c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fillStyle = RED; c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 8; line(-13, 1, -3, 12, 15, -11); c.restore(); c.strokeStyle = INK; }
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
  var S = { 1: $('.s2', sec), 2: $('.s3', sec), 3: $('.s4', sec), 5: $('.s6', sec) }, mil = $('#mil'), street = $('#street'), vid = $('#nv'), nvB = $('.s2 b', sec);
  /* land as dots on a ball */
  var bin = atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////44AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//n/////gAAA+AAQAAAAPAAAAAAAAAAAAAAAAAO3/8/////+AAAfgAAAAAAAB8AAAAAAAAAAAAAADAAMfwf////+AAADAAAAAAAAAOAAAAAAAAAAAAAAA/jr/AAP///+AAAAAAAAPwAA//8AAPAAAAAAAAAAfAAOaAAD///+AAAAAAAA4AAH//wAAAAAAAAAAAAA/+zs/4AB///4AAAAAAABwDA/////wHAAAAgAGAAAZ/48//gB///4AAAADgABwH/////////8AAAB//wP8/8+Hv4B///wAAAAf4AAAP/////////+BAf////////////////////+AAP8gAQAAAAAAAAAAAF////////////////////4AAHQAAgAAAAAAAAAAAh////////////////////wGB4AAAAAAAAAAAAAAAAA////////PA+Af4ADgAA/3////////////////+AD///////8COIAHwAAAAD/P////////////////8AH///////4APwADgAAAAH/P//////////////w/gAA/QH////4APzAAAAAAAD/D/////////////5hgAAAHAA////8AP/gAAAAAMAOD////////////8AHgAAAYAAP////wH/gAAAAAOBuP////////////wAPgAAAAAAH////+f/8AAAAA2Ah/////////////gAPAAAAAAAT////+f/+AAAAA3H///////////////AOAAAAAAAB/////f/+AAAAAnv///////////////AIAAAAAAAB///////2AAAAAE///////////////9AAAAAAAAAA//////+HgAAAAH///////////////5AAAAAAAAAAf/////+BgAAAAD///////////////7AAAAAAAAAAf//////wAAAAAB///zfx/////////wAAAAAAAAAAf/////6AAAAAAB/7/gPj/////////jgAAAAAAAAAf/////gAAAAAA/wc/gHx////////8HAAAAAAAAAAf/////AAAAAAA/wGf/n4////////4EAAAAAAAAAAf////+AAAAAAA/Bic//5///////3gGAAAAAAAAAAP////8AAAAAAA/ACM//4///////hwEAAAAAAAAAAP////4AAAAAAAefgA//////////4wcAAAAAAAAAAH////4AAAAAAAP/gAA/////////wz8AAAAAAAAAAB////wAAAAAAAf/gAA/////////4HgAAAAAAAAAAA////AAAAAAAA//8cB/////////4EAAAAAAAAAAAA////AAAAAAAB///f//////////4AAAAAAAAAAAAAX/5DAAAAAAAB//////z///////4AAAAAAAAAAAAAL/gBgAAAAAAH//////7///////4AAAAAAAAAAAAAF/gBgAAAAAAP////+/8P//////wAAAAAAAAAAAAAE/gAAAAAAAAP////+f+wH/////gAAAAAAAAAAAAACfgBAAAAAAAf/////P/4D/////IAAAAAAAAAAAAAAPgAYAAAAAAf/////v/8D//f/4AAAAAAAAAAAAAAAPwwMAAAAAAf/////n/4A/8P+QAAAAAAAAAAAAAAAP5wBwAAAAAf/////n/wA/wH+wAAAAAAAAAAAAAAAB/gAAAAAAAf/////z/gAfgH+AMAAAAAAAAAAAAAAAT8AAAAAAAf/////7+AAfAF/AIAAAAAAAAAAAAAAAB+AAAAAAA//////94AAPAB/gMAAAAAAAAAAAAAAAAMAAAAAAAf//////AAAPAB/gIAAAAAAAAAAAAAAAAEDwAAAAAP/////+MAAOAAngFAAAAAAAAAAAAAAAAGH/gAAAAH//////8AAGAACAAAAAAAAAAAAAAAAAABv/wAAAAH//////8AAFAAgADAAAAAAAAAAAAAAAAAP/8AAAAD//////4AABgAwABAAAAAAAAAAAAAAAAAP//gAAAB/H////wAAAACYBgAAAAAAAAAAAAAAAAAP//wAAAAAA////wAAAADYDgAAAAAAAAAAAAAAAAAf//wAAAAAA////gAAAAB4PgAAAAAAAAAAAAAAAAAf//4AAAAAA///+AAAAAA4foQAAAAAAAAAAAAAAAA///+AAAAAA///8AAAAAAYfAGAAAAAAAAAAAAAAAA////gAAAAA///4AAAAAAcfYDcAAAAAAAAAAAAAAA////8AAAAAf//4AAAAAAOCcB/BAAAAAAAAAAAAAA/////AAAAAP//wAAAAAAGAEAPiAAAAAAAAAAAAAA/////gAAAAP//wAAAAAAD4AAPwAAAAAAAAAAAAAAf////gAAAAH//wAAAAAAAOAAPYAAAAAAAAAAAAAAP////AAAAAH//4AAAAAAAACAAMAAAAAAAAAAAAAAP///+AAAAAH//4AAAAAAAAAAAAAAAAAAAAAAAAAAH///+AAAAAH//4IAAAAAAAAHjAAAAAAAAAAAAAAAH///8AAAAAP//4MAAAAAAAAvjAAAAAAAAAAAAAAAD///8AAAAAP//4cAAAAAAAB/jgAEAAAAAAAAAAAAA///8AAAAAP//x4AAAAAAAH//wAACAAAAAAAAAAAAf//8AAAAAP//B4AAAAAAAH//wAAAAAAAAAAAAAAAf//4AAAAAH/+B4AAAAAAAf//4AAAAAAAAAAAAAAAf//4AAAAAH//BwAAAAAAD///8AIAAAAAAAAAAAAAf//gAAAAAH//BwAAAAAAD///+AAAAAAAAAAAAAAAf/+AAAAAAD/+BwAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//4AAAAAAB/4AAAAAAAAD////AAAAAAAAAAAAAAA//wAAAAAAA/wAAAAAAAAB////AAAAAAAAAAAAAAA//gAAAAAAA/gAAAAAAAAB/h//AAAAAAAAAAAAAAA//gAAAAAAA/AAAAAAAAAB+A/+AAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAP+AAQAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAH8AAIAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAADwAAOAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAA4AAYAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAYAAwAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAH4AACAefH/vgAAAAAAAAAAAAAAAGAAAAAAAAAAAB//8B///////4AAAAAAAAAAAAAAA/AAAAAAAABgP///8f////////8AAAAAAAAAAAAAB/gAAAABbf//////8///////////AAAAAAAAAHggAvgAAAAH////////////////////AAAAAAjv4D////gAAAAf///////////////////4AAAAB////////8AAAAD////////////////////gAAAHf///////8AAAAH/////////////////////gAABj////////wAAHg//////////////////////4AAAAD///////+Bw/gD////////////////////+AAAAB//////////APf//////////////////////AAAAA///////////////////////////////////8AAA8fgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), P = [], GW = 240, GH = 120, rad = Math.PI / 180;
  function vec(la, lo) { la *= rad; lo *= rad; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; }
  for (var y = 0; y < GH; y++) { var la = 90 - (y + .5) * 180 / GH, skip = 1 / Math.max(.08, Math.cos(la * rad)), acc = 0; for (var x = 0; x < GW; x++) { acc += 1; if (acc < skip) continue; acc -= skip; var i = y * GW + x; if (bin.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1) P.push(vec(la, (x + .5) * 360 / GW - 180)); } }
  var MT = vec(35.9, 14.4), US = vec(39.5, -98), arc = [], om = Math.acos(MT[0] * US[0] + MT[1] * US[1] + MT[2] * US[2]);
  for (var k = 0; k <= 60; k++) { var u = k / 60, a1 = Math.sin((1 - u) * om) / Math.sin(om), b1 = Math.sin(u * om) / Math.sin(om), h = 1 + Math.sin(u * Math.PI) * .22; arc.push([(MT[0] * a1 + US[0] * b1) * h, (MT[1] * a1 + US[1] * b1) * h, (MT[2] * a1 + US[2] * b1) * h]); }
  /* a street of maltese shops */
  var col = ['#1f6b4a', '#a3231b', '#1d4f8c', '#c98a1b', '#5a2348', '#1f6b4a', '#a3231b'], doors = [];
  function build() { street.innerHTML = ''; doors = []; var n = VW > 820 ? 7 : 4; for (var i = 0; i < n; i++) { var e = document.createElement('div'); e.className = 'shop'; e.style.cssText = 'left:' + i * 100 / n + '%;width:' + (100 / n + .2) + '%;height:' + [40, 48, 36, 45, 50, 38, 43][i] + '%;bottom:' + (VW > 820 ? 49 : 47) + '%;--c:' + col[i]; e.innerHTML = '<div class="bal"></div><div class="dr"><em>OPEN</em><s></s></div>'; street.appendChild(e); doors.push($('s', e)); } }
  build(); var bw = VW; addEventListener('resize', function () { if ((bw > 820) !== (VW > 820)) { bw = VW; build(); } });
  function globe(f, t) {
    var dpr = Math.min(devicePixelRatio || 1, 1.5), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * dpr)) { cv.width = W * dpr; cv.height = H * dpr; } if (cv.height !== Math.round(H * dpr)) cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var two = f > 3, wide = W > 820, q = two ? seg(f, 3.9, 4.85) : io3(seg(f, .05, .85)), m = Math.min(W, H);
    var RR = two ? m * (wide ? .56 : .48) : lerp(m * (wide ? 5.5 : 4.5), m * (wide ? .44 : .42), q), cx = W * (wide ? .69 : .5), cy = H * (wide ? .5 : .36);
    if (!two) { cx = lerp(W * (wide ? .69 : .5), cx, q); }
    var la = (two ? lerp(36, 40, io3(q)) : lerp(35.9, 24, q)) * rad, lo = (two ? lerp(14, -96, io3(q)) : lerp(14.4, 14.4 - 18 * q, q)) * rad, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo);
    function pr(v) { var x = v[0] * co - v[2] * so, z = v[0] * so + v[2] * co, yy = v[1] * cl - z * sl; return [cx + x * RR, cy - yy * RR, v[1] * sl + z * cl]; }
    c.fillStyle = '#0f1526'; c.beginPath(); c.arc(cx, cy, RR, 0, 7); c.fill();
    var d = clamp(RR * .0085, 1.3, 26); c.fillStyle = '#8fa3cf';
    for (var i = 0; i < P.length; i++) { var p = pr(P[i]); if (p[2] < .04 || p[0] < -d || p[0] > W + d || p[1] < -d || p[1] > H + d) continue; var r = d * (.45 + .55 * p[2]); c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
    var M = pr(MT), pu = (t * .8) % 1;
    if (two) { var n = Math.floor(io3(q) * 60); c.strokeStyle = '#f0281e'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (i = 0; i <= n; i++) { p = pr(arc[i]); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke(); p = pr(arc[n]); c.fillStyle = '#fff'; c.beginPath(); c.arc(p[0], p[1], 9, 0, 7); c.fill(); if (q >= 1) ring(p); }
    if (M[2] > 0) { if (!two) ring(M); c.fillStyle = '#f0281e'; c.beginPath(); c.arc(M[0], M[1], two ? 7 : lerp(17, 8, q), 0, 7); c.fill(); if (!two || q < .5) { c.fillStyle = '#fff'; c.font = '800 ' + (wide ? 30 : 22) + 'px Anybody, sans-serif'; c.fillText('Malta', M[0] + 26, M[1] + 9); } }
    function ring(v) { c.strokeStyle = '#f0281e'; c.globalAlpha = 1 - pu; c.lineWidth = 3; c.beginPath(); c.arc(v[0], v[1], 10 + pu * 46, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
  /* gold medal: 2 flips to 1, then the light goes out of it */
  var md = $('#medal'), g2 = md.getContext('2d'), sparks = [];
  for (k = 0; k < 90; k++) sparks.push([Math.random() * 6.28, .35 + Math.random(), Math.random() * 6.28, Math.random()]);
  function fit(el, cx) { var r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(el.clientWidth * r), h = Math.round(el.clientHeight * r); if (el.width !== w || el.height !== h) { el.width = w; el.height = h; } cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, el.clientWidth, el.clientHeight); return [el.clientWidth, el.clientHeight]; }
  function medal(f, t) {
    var d = fit(md, g2), W = d[0], H = d[1], wide = W > 820, inn = out4(seg(f, 1, 1.3)), fl = seg(f, 1.32, 1.56), low = io3(seg(f, 1.98, 2.35)), out = 1 - seg(f, 2.9, 3.05);
    var x = lerp(W * (wide ? .885 : .82), W * (wide ? .74 : .5), low), y = lerp(H * (wide ? .7 : .17), H * (wide ? .46 : .34), low) + Math.sin(t * 1.4) * 5 * (1 - low), R = Math.min(W * .25, H * .26) * lerp(wide ? .78 : .52, wide ? 1 : .95, low) * inn;
    var turn = fl * Math.PI * 3, sx = Math.cos(turn), num = turn > Math.PI * 1.5 ? '1' : '2', boom = seg(f, 1.48, 1.9);
    if (R < 1) return; g2.globalAlpha = out;
    if (boom > 0 && low < 1) sparks.forEach(function (s, i) { var r = out4(boom) * s[1] * Math.max(W, H) * .5, a = (1 - boom) * (1 - low); g2.globalAlpha = a * out; g2.fillStyle = i % 3 ? '#ffc93c' : '#fff'; g2.save(); g2.translate(x + Math.cos(s[0]) * r, y + Math.sin(s[0]) * r + boom * boom * 90); g2.rotate(s[2] + t * 4); g2.fillRect(-7, -3, 14, 6); g2.restore(); });
    g2.globalAlpha = out; g2.save(); g2.translate(x, y); g2.rotate(low * -.13); g2.scale(Math.abs(sx) < .04 ? .04 : Math.abs(sx), 1);
    var A = [[255, 214, 92], [255, 190, 44], [214, 132, 16], [166, 92, 8], [204, 122, 14], [246, 172, 34]];
    function hex(r, i) { var a = -Math.PI / 2 + i * Math.PI / 3; return [Math.cos(a) * r, Math.sin(a) * r]; }
    function mix(c) { var v = (c[0] * .3 + c[1] * .55 + c[2] * .15) * .34; return 'rgb(' + c.map(function (q) { return Math.round(lerp(q, v, low)); }).join() + ')'; }
    g2.fillStyle = mix([70, 36, 4]); g2.beginPath(); for (i = 0; i < 6; i++) { var v = hex(R * 1.09, i); g2[i ? 'lineTo' : 'moveTo'](v[0], v[1]); } g2.closePath(); g2.fill();
    for (var i = 0; i < 6; i++) { var p = hex(R, i), q = hex(R, i + 1); g2.fillStyle = mix(A[i]); g2.beginPath(); g2.moveTo(0, 0); g2.lineTo(p[0], p[1]); g2.lineTo(q[0], q[1]); g2.closePath(); g2.fill(); }
    g2.font = '900 ' + R * 1.05 + 'px Anybody, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillStyle = mix([70, 36, 4]); g2.fillText(num, 0, R * .1); g2.fillStyle = mix([255, 250, 235]); g2.fillText(num, 0, R * .04);
    g2.restore(); g2.globalAlpha = 1;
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
    var p = progress(sec); s = RM ? p : lerp(s, p, ez(.13)); var f = s * (N - .001);
    cap.forEach(function (el, i) { var a = i ? seg(f, i + .02, i + .2) : 1, b = i < N - 1 ? 1 - seg(f, i + .86, i + 1) : 1, o = a * b; el.style.opacity = o; el.style.visibility = o > .01 ? 'visible' : 'hidden'; el.style.transform = RM ? '' : 'translateY(' + ((1 - out4(a)) * 60 - (1 - b) * 50) + 'px)'; });
    bars.forEach(function (el, i) { el.style.setProperty('--f', seg(f, i, i + 1) * 100 + '%'); });
    for (var k in S) { k = +k; var o = seg(f, k - .04, k + .16) * (k < N - 1 ? 1 - seg(f, k + .9, k + 1.04) : 1); S[k].style.opacity = o; S[k].style.visibility = o > .005 ? 'visible' : 'hidden'; }
    var gl = f < 1.2 || (f > 3.85 && f < 5.2); cv.style.visibility = gl ? 'visible' : 'hidden'; if (gl) globe(f, t);
    var on = f > .92 && f < 2.02;
    if (on && !vid.src) vid.src = vid.dataset.src;
    if (on && vid.paused && !RM) { vid.currentTime = 0; var pl = vid.play(); if (pl && pl.catch) pl.catch(function () {}); } else if (!on && !vid.paused) vid.pause();
    if (on) nvB.style.transform = 'translateX(' + (1 - out4(seg(f, .95, 1.4))) * -110 + '%)';
    var mo = f > .95 && f < 3.1; md.style.visibility = mo ? 'visible' : 'hidden'; if (mo) medal(f, t);
    if (f > 2.9 && f < 4.1) doors.forEach(function (d, i) { d.style.transform = 'translateY(' + -97 * out4(seg(f, 3.12 + i * .07, 3.36 + i * .07)) + '%)'; });
    if (f > 4.9) money(f, t);
  });
})();

/* ---------- contact: builds the email for them ---------- */
(function () {
  var ch = $$('.chips button'), cp = $('#copy'), to = 'nevilleco11@gmail.com';
  ch.forEach(function (b) { b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); }); });
  $('#form').addEventListener('submit', function (e) {
    e.preventDefault();
    var w = ch.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.textContent.toLowerCase(); }), m = $('#msg').value.trim();
    var body = 'Hi Neville,\n\n' + (w.length ? 'I need help with: ' + w.join(', ') + '.\n\n' : '') + 'What I sell: ' + (m || '') + '\n\nWhat\'s happening right now: \n\n';
    location.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Help me sell more') + '&body=' + encodeURIComponent(body);
  });
  cp.addEventListener('click', function () {
    var b = $('b', cp), ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1800); };
    if (navigator.clipboard) navigator.clipboard.writeText(to).then(ok, function () {});
  });
})();

/* ---------- copywriting: letters physically rearrange ---------- */
(function () {
  var box = $('#morph'), why = $('#why'), btn = $('#rewrite'), n = 0, good = false, busy = false;
  var sec = $('#words'), tabs = $$('#tabs button'), set = [
    ['Quality chiropractic care for the whole family', 'Woke up stiff again? Get seen today', '<b>Dull.</b> Nobody wakes up wanting quality chiropractic care.', '<b>Better.</b> Pain makes them click. A free slot today makes them book.'],
    ['Your trusted precious metals partner', 'What happens to your 401k if stocks drop 30%?', '<b>Dull.</b> Every gold company says "trusted". Say it too and you vanish.', '<b>Better.</b> It asks the question that already keeps them up. The page answers it. Then a real person calls.'],
    ['We offer plumbing services', 'Your leak, fixed before dinner', '<b>Dull.</b> Every plumber on earth could say this.', '<b>Better.</b> They\'re about to call three companies. This one gave them a time.'],
    ['Top 10 best standing desks', 'I tried the cheap desk. Don\'t.', '<b>Dull.</b> They\'ve opened nine of these today and believed none.', '<b>Better.</b> Say what\'s bad first. Then they believe you about what\'s good.']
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
    var on = s < .32 ? 0 : s < .68 ? 1 : 2; steps.forEach(function (l, i) { l.classList.toggle('on', i === on); });
  });
})();

/* ---------- the full system as a metro loop ---------- */
(function () {
  var sec = $('#system'), svg = $('#map'), NS = 'http://www.w3.org/2000/svg', s = 0, shown = -1, h2 = $('h2', sec);
  var st = [
    { x: 300, y: 800, n: 'Search', d: 'Someone types a question into Google.', lx: 60, a: 'start' },
    { x: 900, y: 200, n: 'Site', d: 'My page comes up and answers it.', ly: 100, a: 'middle' },
    { x: 1480, y: 380, n: 'Words', d: 'The copy makes the next step feel easy.', lx: 60, a: 'start' },
    { x: 2100, y: 720, n: 'Email', d: 'Automation sends the right follow-up at the right time.', lx: -60, a: 'end' },
    { x: 1400, y: 1200, n: 'Sale', d: 'They buy, because it all made sense.', ly: -70, a: 'middle' },
    { x: 620, y: 1100, n: 'Return', d: 'They come back, and the loop runs again.', ly: -70, a: 'middle' }
  ];
  function route(pts, close) {
    var d = '', n = pts.length, i, r = 70;
    for (i = 0; i < n; i++) {
      var c = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      if (!close && (i === 0 || i === n - 1)) { d += (i ? 'L' : 'M') + c; continue; }
      var la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]);
      var p1 = [c[0] + (a[0] - c[0]) * r / la, c[1] + (a[1] - c[1]) * r / la], p2 = [c[0] + (b[0] - c[0]) * r / lb, c[1] + (b[1] - c[1]) * r / lb];
      d += (d ? 'L' : 'M') + p1 + 'Q' + c + ' ' + p2;
    }
    return d + (close ? 'Z' : '');
  }
  function mk(t, o, par) { var e = document.createElementNS(NS, t); for (var k in o) e.setAttribute(k, o[k]); (par || g).appendChild(e); return e; }
  var g = document.createElementNS(NS, 'g'); svg.appendChild(g);
  [['#a9b8c2', [[-900, 420], [700, 420], [1250, 970], [3200, 970]]], ['#7d93a3', [[1150, -900], [1150, 500], [700, 950], [700, 2400]]], ['#b7c3cb', [[-900, 1450], [1500, 1450], [1900, 1050], [1900, -900]]], ['#93a6b3', [[2400, -900], [2400, 300], [1700, 1000], [1700, 2400]]], ['#a3b3bd', [[-900, -60], [1750, -60], [2500, 690], [3400, 690]]]]
    .forEach(function (l) { mk('path', { d: route(l[1]), fill: 'none', stroke: l[0], 'stroke-width': 15, opacity: .6 }); });
  var loop = route([[300, 1100], [300, 500], [600, 200], [1300, 200], [1600, 500], [2100, 500], [2100, 900], [1800, 1200], [1000, 1200], [900, 1100]], true);
  mk('path', { d: loop, fill: 'none', stroke: '#fff', 'stroke-width': 34 });
  var main = mk('path', { d: loop, fill: 'none', stroke: '#f0281e', 'stroke-width': 24, 'stroke-linecap': 'round' }), L = main.getTotalLength();
  main.setAttribute('stroke-dasharray', L + ' ' + L);
  var pts = []; for (var i = 0; i <= 600; i++) { var q = main.getPointAtLength(L * i / 600); pts.push(q); }
  st.forEach(function (o, k) {
    var best = 1e9; pts.forEach(function (p, j) { var d = Math.hypot(p.x - o.x, p.y - o.y); if (d < best) { best = d; o.f = j / 600; o.x2 = p.x; o.y2 = p.y; } });
    o.c = mk('circle', { cx: o.x2, cy: o.y2, r: 30, fill: '#fff', stroke: '#0c0e12', 'stroke-width': 11 });
    var tx = mk('text', { x: o.x2 + (o.lx || 0), y: o.y2 + (o.ly || 20), 'text-anchor': o.a, 'font-family': 'Anybody, sans-serif', 'font-weight': 850, 'font-size': 62, fill: '#0c0e12' }); tx.textContent = o.n;
  });
  var train = mk('g', {}); [-1, 0, 1].forEach(function (k) { mk('rect', { x: k * 62 - 29, y: -22, width: 58, height: 44, rx: 9, fill: '#0c0e12' }, train); mk('rect', { x: k * 62 - 19, y: -12, width: 38, height: 13, rx: 3, fill: '#dfe5e9' }, train); });
  scene(sec, function () {
    var p = RM ? 1 : progress(sec); s = RM ? 1 : lerp(s, p, ez(.1));
    var W = svg.clientWidth, H = svg.clientHeight, f = seg(s, 0, .8), z = io3(seg(s, .78, .96));
    var pt = main.getPointAtLength(L * f), pa = main.getPointAtLength(L * Math.max(0, f - .004)), pb = main.getPointAtLength(L * Math.min(1, f + .004));
    var near = W > 820 ? clamp(H / 700, .8, 1.5) : .62, big = W > 820, free = big ? W - 500 : W, far = big ? Math.min(free / 2150, (H - 130) / 1250) : Math.min(W / 2250, H / 1500);
    var sc = lerp(near, far, z), cx = lerp(pt.x, 1200, z), cy = lerp(pt.y, 700, z), ang = Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
    g.setAttribute('transform', 'translate(' + lerp(W * .5, free * .5 + (big ? 20 : 0), z) + ' ' + H * (big ? .52 : lerp(.46, .4, z)) + ') scale(' + sc + ') rotate(' + (1 - z) * -9 + ') translate(' + -cx + ' ' + -cy + ')');
    main.setAttribute('stroke-dashoffset', L * (1 - f));
    train.setAttribute('transform', 'translate(' + pt.x + ' ' + pt.y + ') rotate(' + ang + ')');
    var on = 0; st.forEach(function (o, k) { var hit = f >= o.f - .03; if (hit) on = k; o.c.setAttribute('fill', f >= o.f ? '#f0281e' : '#fff'); });
    h2.style.opacity = 1 - seg(s, .1, .2);
    var id = z > .5 ? 9 : on;
    if (id !== shown) {
      shown = id; var o = st[on];
      $('#sc').textContent = id === 9 ? 'NC' : '0' + (on + 1); $('#sn').textContent = id === 9 ? 'The whole system' : o.n;
      $('#sd').textContent = id === 9 ? 'Every part feeds the next one. That is what full stack means to me.' : o.d;
      $('#sx').textContent = id === 9 ? 'Next: round again' : 'Next: ' + st[(on + 1) % st.length].n;
    }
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
