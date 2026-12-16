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
  var hero = $('#top'), me = $('#me'), meImg = $('img', me), shade = $('#shade'), intro = $('#intro'), say = $('#say');
  var B = $('#nmBack'), F = $('#nmFront'), cb = B.getContext('2d'), cf = F.getContext('2d');
  var lines = ['NEVILLE', 'CARUANA'], font = '900 200px Anybody, Arial Black, sans-serif', box = {}, t0 = 0;
  var gx = VW * .5, gy = VH * .4, mx = 0, my = 0;
  function measure() {
    cb.setTransform(1, 0, 0, 1, 0, 0); cb.font = font;
    'NEVILCARU'.split('').forEach(function (c) { var m = cb.measureText(c); box[c] = { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent }; });
  }
  measure();
  if (document.fonts && document.fonts.load) document.fonts.load(font, 'NEVILCARU').then(measure);
  var sp = $('p', say), ws = sp.textContent.split(' '); sp.innerHTML = ws.map(function (w) { return '<span>' + w + '</span>'; }).join(' ');
  var spans = $$('span', say);
  function draw(t) {
    if (!t0) t0 = t;
    var p = progress(hero), dpr = Math.min(devicePixelRatio || 1, 1.75), W = B.clientWidth, H = B.clientHeight, small = W < 820;
    if (B.width !== Math.round(W * dpr) || B.height !== Math.round(H * dpr)) { [B, F].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }); }
    var a = seg(p, 0, .36), e = io3(a), tx, ty;
    if (mouse.on) { tx = mouse.x; ty = mouse.y; } else { tx = W * (.5 + .42 * Math.sin(t * .7)); ty = H * (.42 + .25 * Math.sin(t * .9)); }
    if (RM) { tx = W / 2; ty = H * .4; }
    gx = lerp(gx, tx, ez(.07)); gy = lerp(gy, ty, ez(.07));
    mx = lerp(mx, (tx / W - .5), ez(.06)); my = lerp(my, (ty / H - .5), ez(.06));
    if (a < 1) {
      var pad = small ? 14 : 30, top = small ? 66 : 74, bot = small ? H * .33 : 46, gap = small ? 5 : 9, full = H - top - bot - gap;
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
    shade.style.opacity = seg(p, .1, .4) * .86;
    intro.style.opacity = 1 - seg(p, 0, .1); intro.style.visibility = p > .12 ? 'hidden' : '';
    var q = seg(p, .36, .84) * (spans.length + 3);
    spans.forEach(function (s, i) { var o = RM ? +(p > .3) : seg(q, i, i + 3); s.style.opacity = o; s.style.transform = 'translateY(' + (1 - out4(o)) * .55 + 'em)'; });
  }
  scene(hero, draw).vis = true;
})();

/* ---------- copywriting: letters physically rearrange ---------- */
(function () {
  var box = $('#morph'), why = $('#why'), btn = $('#rewrite'), n = 0, good = false, busy = false;
  var set = [
    ['We offer plumbing services', 'Your leak, fixed before dinner', '<b>Dull.</b> Every plumber on earth could say this.', '<b>Better.</b> It names the problem and tells you when it ends.'],
    ['Welcome to our online store', 'The chair your back will thank you for', '<b>Dull.</b> It talks about the shop. Nobody came for the shop.', '<b>Better.</b> One product, one reason to care.'],
    ['Subscribe to our newsletter', 'One money tip every Friday', '<b>Dull.</b> It asks for something and offers nothing back.', '<b>Better.</b> You know what you get and when it lands.'],
    ['Smart solutions for business', 'Send the invoice, get paid today', '<b>Dull.</b> Read it twice and you still can\'t say what they do.', '<b>Better.</b> It shows the moment the customer wants.']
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
  function go() {
    if (busy) return;
    if (!good) { good = true; show(set[n][1], set[n][3]); btn.textContent = 'Try another'; }
    else { good = false; n = (n + 1) % set.length; show(set[n][0], set[n][2]); btn.textContent = 'Rewrite it'; }
  }
  show(set[0][0], set[0][2]);
  btn.addEventListener('click', go);
  var once = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { once.disconnect(); setTimeout(function () { if (!good && n === 0) go(); }, 1100); } }, { threshold: .7 });
  once.observe(box);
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

/* ---------- automation: draggable boxes on springy wires ---------- */
(function () {
  var bd = $('#board'), svg = $('svg', bd), NS = 'http://www.w3.org/2000/svg', log = $('#log');
  var names = ['Someone fills in the form', 'Check where they came from', 'Draft a reply in my voice', 'Save them to the sheet', 'Send the email', 'Ping my phone'];
  var wide = [[.02, .36], [.27, .1], [.53, .02], [.4, .62], [.8, .2], [.74, .72]], slim = [[.02, 0], [.54, .16], [.02, .36], [.54, .5], [.02, .66], [.54, .84]];
  var lines = [[0, 1], [1, 2], [1, 3], [2, 4], [4, 5], [3, 5]], W = 0, H = 0, clock = -1, last = 0;
  var nodes = names.map(function (t, i) { var e = document.createElement('div'); e.className = 'nd'; e.textContent = t; bd.appendChild(e); return { e: e, x: 0, y: 0, vx: 0, vy: 0, i: i, hold: false, at: -1 }; });
  var wires = lines.map(function (l) {
    var p = document.createElementNS(NS, 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#3d4a74'); p.setAttribute('stroke-width', '3');
    var d = document.createElementNS(NS, 'circle'); d.setAttribute('r', '9'); d.setAttribute('fill', '#f0281e'); d.setAttribute('opacity', '0');
    svg.appendChild(p); svg.appendChild(d); return { a: nodes[l[0]], b: nodes[l[1]], p: p, d: d, x: 0, y: 0, vx: 0, vy: 0, t: 0 };
  });
  /* when each wire fires: one second after its first box lights up */
  nodes[0].at = .1; wires.forEach(function (w) { w.t = w.a.at + .35; w.b.at = Math.max(w.b.at, w.t + .75); });
  function place() {
    W = bd.clientWidth; H = bd.clientHeight; var m = W < 720 ? slim : wide;
    nodes.forEach(function (n, i) { n.w = n.e.offsetWidth; n.h = n.e.offsetHeight; n.x = m[i][0] * (W - 0) ; n.y = m[i][1] * (H - n.h); n.x = clamp(n.x, 0, W - n.w); n.vx = n.vy = 0; });
    wires.forEach(function (w) { w.x = (w.a.x + w.b.x) / 2 + w.a.w / 2; w.y = (w.a.y + w.b.y) / 2; });
  }
  place(); var ow = VW; addEventListener('resize', function () { if (innerWidth !== ow) { ow = innerWidth; place(); } });
  if (document.fonts) document.fonts.ready.then(place);
  nodes.forEach(function (n) {
    var ox, oy, px, py;
    n.e.addEventListener('pointerdown', function (e) { n.hold = true; ox = e.clientX - n.x; oy = e.clientY - n.y; px = e.clientX; py = e.clientY; n.e.setPointerCapture(e.pointerId); n.e.style.zIndex = 3; });
    n.e.addEventListener('pointermove', function (e) { if (!n.hold) return; n.x = e.clientX - ox; n.y = e.clientY - oy; n.vx = (e.clientX - px) * 60; n.vy = (e.clientY - py) * 60; px = e.clientX; py = e.clientY; });
    ['pointerup', 'pointercancel'].forEach(function (k) { n.e.addEventListener(k, function () { n.hold = false; n.e.style.zIndex = ''; }); });
  });
  $('#run').addEventListener('click', function () { clock = 0; });
  scene(bd, function (t) {
    var dt = Math.min(.033, t - last || .016); last = t;
    if (clock < 0) clock = 0; clock += dt; if (clock > 8.5) clock = 0;
    nodes.forEach(function (n) {
      if (!n.hold) {
        n.x += n.vx * dt; n.y += n.vy * dt; n.vx *= .955; n.vy *= .955;
        if (n.x < 0) { n.x = 0; n.vx *= -.7; } if (n.x > W - n.w) { n.x = W - n.w; n.vx *= -.7; }
        if (n.y < 0) { n.y = 0; n.vy *= -.7; } if (n.y > H - n.h) { n.y = H - n.h; n.vy *= -.7; }
      }
      var fl = RM || n.hold ? 0 : Math.sin(t * 1.1 + n.i * 1.7) * 5;
      n.cx = n.x + n.w / 2; n.cy = n.y + n.h / 2 + fl;
      n.e.style.transform = 'translate3d(' + n.x + 'px,' + (n.y + fl) + 'px,0) rotate(' + clamp(n.vx * .006, -14, 14) + 'deg)';
      n.e.classList.toggle('lit', RM || (clock > n.at && clock < 7.6));
    });
    wires.forEach(function (w) {
      var a = w.a, b = w.b, tx = (a.cx + b.cx) / 2, ty = (a.cy + b.cy) / 2 + 46;
      w.vx = (w.vx + (tx - w.x) * 150 * dt) * .93; w.vy = (w.vy + (ty - w.y) * 150 * dt) * .93; w.x += w.vx * dt; w.y += w.vy * dt;
      var qx = 2 * w.x - (a.cx + b.cx) / 2, qy = 2 * w.y - (a.cy + b.cy) / 2;
      w.p.setAttribute('d', 'M' + a.cx + ',' + a.cy + ' Q' + qx + ',' + qy + ' ' + b.cx + ',' + b.cy);
      var u = (clock - w.t) / .75, go = u > 0 && u < 1 && !RM; w.d.setAttribute('opacity', go ? 1 : 0);
      w.p.setAttribute('stroke', u >= 0 && clock < 7.6 ? '#f0281e' : '#3d4a74');
      if (go) { var v = 1 - u; w.d.setAttribute('cx', v * v * a.cx + 2 * v * u * qx + u * u * b.cx); w.d.setAttribute('cy', v * v * a.cy + 2 * v * u * qy + u * u * b.cy); w.vy += 30; }
    });
    var done = clock > nodes[5].at && clock < 7.6, m = done ? 'Done. They got a reply and I never opened a tab.' : 'A form comes in and the rest happens by itself.';
    if (log.textContent !== m) log.textContent = m;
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

/* ---------- photo strip: drag, throw, lean ---------- */
(function () {
  var el = $('#strip'), ph = $$('.ph', el), v = 0, hold = false, px = 0, lean = 0, prev = 0;
  el.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; hold = true; px = e.clientX; v = 0; el.classList.add('drag'); e.preventDefault(); el.focus({ preventScroll: true }); });
  addEventListener('pointermove', function (e) { if (!hold) return; var d = e.clientX - px; px = e.clientX; el.scrollLeft -= d; v = lerp(v, d, .5); });
  addEventListener('pointerup', function () { hold = false; el.classList.remove('drag'); });
  el.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') v = -34; if (e.key === 'ArrowLeft') v = 34; });
  scene(el, function () {
    if (!hold && Math.abs(v) > .3) { el.scrollLeft -= v; v *= .94; }
    var x = el.scrollLeft, sp = x - prev; prev = x;
    if (RM) return;
    lean = lerp(lean, clamp(sp * .35, -11, 11), ez(.13));
    ph.forEach(function (p) {
      var r = p.offsetLeft - x + p.offsetWidth / 2, k = clamp((r - VW / 2) / VW, -1, 1);
      p.style.transform = 'perspective(1100px) rotateY(' + (k * -16 + lean * .6) + 'deg) skewX(' + -lean * .55 + 'deg)';
      p.style.setProperty('--px', k * -6 + '%');
    });
  });
})();

/* top bar: dark text on light sections, white on dark ones */
var nav = $('nav'), secs = $$('main > section');
function tone() {
  var i = 0; secs.forEach(function (x, k) { if (x.getBoundingClientRect().top < 34) i = k; });
  var dark = secs[i].hasAttribute('data-dark') || (i === 0 && progress(secs[0]) > .2);
  nav.classList.toggle('on-dark', dark);
  nav.style.setProperty('--bar', i ? getComputedStyle(secs[i]).backgroundColor : 'transparent');
}
addEventListener('scroll', tone, { passive: true }); tone();
requestAnimationFrame(tick);
})();
