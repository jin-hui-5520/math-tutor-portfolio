(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pages = $$('.page');

  /* ---------- hero ---------- */
  const hero = $('.hero'), wm = $('.wordmark'), word = $('.wordmark > span');
  word.innerHTML = [...word.textContent].map((c, i) =>
    `<span class="wm-clip"><span class="ch" style="transition-delay:${(0.1 + i * 0.065).toFixed(3)}s">${c}</span></span>`).join('');

  function fit() {
    wm.style.fontSize = '100px';
    const w = word.getBoundingClientRect().width || 1;
    const size = Math.floor(100 * wm.clientWidth / w * 0.998);
    wm.style.fontSize = size + 'px';
    hero.style.setProperty('--wm', size + 'px');
  }

  function counters() {
    $$('[data-count]').forEach((n) => {
      const to = +n.dataset.count, from = +(n.dataset.from || 0);
      if (reduce) { n.textContent = to; return; }
      const t0 = performance.now(), dur = 1600;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        n.textContent = Math.round(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    fit();
    requestAnimationFrame(() => setTimeout(() => {
      hero.classList.add('go');
      setTimeout(counters, reduce ? 0 : 1300);
    }, 60));
  });
  addEventListener('resize', fit);

  /* ---------- floating dust in the light ---------- */
  (function dust() {
    const cv = $('.dust'), ctx = cv.getContext('2d');
    let W = 0, H = 0, parts = [], running = true;
    const make = () => {
      const center = Math.random() < 0.7;
      return {
        x: center ? W / 2 + (Math.random() - 0.5) * W * 0.45 : Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.6 + 0.4,
        v: Math.random() * 0.25 + 0.06,
        a: Math.random() * 0.5 + 0.15,
        p: Math.random() * Math.PI * 2
      };
    };
    function size() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = Array.from({ length: Math.round(W / 14) }, make);
    }
    function frame(t) {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (const q of parts) {
        q.y -= q.v; q.x += Math.sin(t / 3000 + q.p) * 0.15;
        if (q.y < -4) { Object.assign(q, make()); q.y = H + 4; }
        const tw = 0.6 + 0.4 * Math.sin(t / 900 + q.p);
        ctx.globalAlpha = q.a * tw;
        ctx.fillStyle = '#d9d6ff';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    if (reduce) return;
    size();
    addEventListener('resize', size);
    const vis = new IntersectionObserver((en) => {
      const was = running; running = en[0].isIntersecting;
      if (running && !was) requestAnimationFrame(frame);
    });
    vis.observe(hero);
    requestAnimationFrame(frame);
  })();

  /* ---------- page-by-page: animate each page as it arrives ---------- */
  pages.forEach((pg) => $$('[data-a]', pg).forEach((el, i) => el.style.setProperty('--i', i)));
  $$('.steps li').forEach((li, i) => li.style.setProperty('--i', i + 1));

  const dots = $('.dots'), now = $('#pg-now');
  $('#pg-all').textContent = String(pages.length).padStart(2, '0');
  dots.innerHTML = pages.map((p, i) => `<button type="button" aria-label="${i + 1}. ${p.dataset.title}"></button>`).join('');
  const dotBtns = $$('button', dots);
  dotBtns.forEach((b, i) => b.addEventListener('click', () => pages[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })));
  $('.next').addEventListener('click', () => pages[1].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));

  const pageIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const i = pages.indexOf(en.target);
      if (en.isIntersecting && en.intersectionRatio >= 0.5) {
        en.target.classList.add('on');
        now.textContent = String(i + 1).padStart(2, '0');
        dotBtns.forEach((b, j) => b.setAttribute('aria-current', j === i ? 'true' : 'false'));
        document.body.classList.toggle('past-hero', i > 0);
      } else if (!en.isIntersecting && i > 0) {
        en.target.classList.remove('on'); // replay when the page comes back
      }
    });
  }, { threshold: [0, 0.5] });
  pages.forEach((p) => pageIO.observe(p));

  addEventListener('keydown', (e) => {
    const cur = pages.findIndex((p) => p.classList.contains('on') && Math.abs(p.getBoundingClientRect().top) < innerHeight / 2);
    if (cur < 0) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key) && pages[cur + 1]) { e.preventDefault(); pages[cur + 1].scrollIntoView({ behavior: 'smooth' }); }
    if (['ArrowUp', 'PageUp'].includes(e.key) && pages[cur - 1]) { e.preventDefault(); pages[cur - 1].scrollIntoView({ behavior: 'smooth' }); }
  });

  /* ---------- normal curve page ---------- */
  (function curve() {
    const svg = $('.curve'), bars = $('.bars', svg), bell = $('.bell', svg);
    const L = 20, R = 500, B = 300, T = 60, n = 24, p = 0.5;
    const pm = []; let c = 1;
    for (let k = 0; k <= n; k++) { if (k) c = c * (n - k + 1) / k; pm.push(c * Math.pow(p, n)); }
    const max = Math.max(...pm), bw = (R - L) / (n + 1);
    bars.innerHTML = pm.map((v, k) => {
      const h = (v / max) * (B - T);
      return `<rect x="${(L + k * bw + 2).toFixed(1)}" y="${(B - h).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" style="transition-delay:${(0.25 + k * 0.035).toFixed(2)}s"/>`;
    }).join('');
    const mu = n * p, sd = Math.sqrt(n * p * (1 - p)), peak = 1 / (sd * Math.sqrt(2 * Math.PI));
    let d = '';
    for (let i = 0; i <= 160; i++) {
      const x = -0.5 + (n + 1) * i / 160;
      const f = Math.exp(-((x - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
      d += (i ? 'L' : 'M') + (L + (x + 0.5) * bw).toFixed(1) + ' ' + (B - (f / peak) * (B - T) * (peak / max)).toFixed(1);
    }
    bell.setAttribute('d', d);
  })();
})();
