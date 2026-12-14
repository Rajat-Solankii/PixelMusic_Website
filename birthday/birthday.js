// Birthday banner. Show one birthday using the visitor’s local date.
(function () {
  'use strict';
  var API = '/api/wishes';
  var ACCENTS = ['a-purple', 'a-pink', 'a-blue', 'a-green', 'a-yellow', 'a-orange', 'a-teal', 'a-red'];
  var forced = /[?&]birthday\b/.test(location.search);

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var member, archive = byId('bd-archive');
  var params = new URLSearchParams(location.search);
  function byId(id) { return document.getElementById(id); }
  function isBirthdayToday(mmdd) {
    var p = String(mmdd || '12-14').split('-'), d = new Date();
    return d.getMonth() + 1 === +p[0] && d.getDate() === +p[1];
  }
  function dateLabel(mmdd) { var p = mmdd.split('-'); return MONTHS[+p[0] - 1] + ' ' + (+p[1]); }

  if (archive) {
    byId('bd-cake').innerHTML = birthdayBadge();
    confetti(byId('bd-confetti'));
    if (window.PM) {
      var shapes = ['sunny', 'cookie9', 'flower', 'clover', 'burst', 'gem'];
      var blobs = Array.from(document.querySelectorAll('.bd-scenery path'), function(path, i){
        var blob = new PM.Morph(path, shapes[i]);
        blob.to(shapes[i], 0);
        return blob;
      });
      var stage = 0;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.addEventListener('scroll', function(){
          var next = Math.floor(window.scrollY / Math.max(innerHeight * 0.8, 400));
          if (next === stage) return;
          stage = next;
          blobs.forEach(function(blob,i){ blob.to(shapes[(stage + i) % shapes.length], 700); });
        }, {passive:true});
      }
    }
  }

  fetch(API + '?config=1', { cache: 'no-cache', headers: { Accept: 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : { mode: 'auto' }; })
    .catch(function () { return { mode: 'auto' }; })
    .then(function (c) {
      var primary = { id: 'anshul', name: 'Anshul Yadav', bannerMessage: c.bannerMessage, date: c.date || '12-14' };
      var members = [primary].concat(c.members || []);
      member = members.find(function(m){ return isBirthdayToday(m.date); });
      if (archive) {
        var id = params.get('member');
        if (id) member = members.find(function(m){ return m.id === id; });
        else if (!member) member = primary;
        if (!member) {
          byId('bd-summary').textContent = 'This wishes wall is unavailable.';
          return;
        }
        showArchive();
        return;
      }
      if (!forced && c.mode === 'off') return;
      if (!member && (forced || c.mode === 'on')) member = primary;
      if (!member) return;
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
      else start();
    });

  function start() {
    var main = document.getElementById('main');
    if (!main || document.getElementById('wishes')) return;

    // Build the section only once its stylesheet is ready, so it never flashes unstyled.
    var built = false;
    function once() { if (!built) { built = true; build(main); } }
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/birthday/birthday.css';
    css.onload = once;
    css.onerror = once;
    document.head.appendChild(css);
    setTimeout(once, 2500);
  }

  function birthdayBadge(){
    return '<div class="bd-badge" aria-hidden="true"><svg viewBox="0 0 200 200"><defs><linearGradient id="bd-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7aa8"/><stop offset=".5" stop-color="#ffc94d"/><stop offset="1" stop-color="#b388ff"/></linearGradient></defs><path fill="url(#bd-g)" d="M100 6c12 0 20 13 32 16s26-3 34 6 3 24 8 35 18 19 18 37-13 24-18 36-1 26-8 34-23 4-34 8-19 18-32 18-21-13-32-17-27 0-34-9-3-23-8-34S6 115 6 100s13-25 18-36 1-27 8-35 23-3 34-7S88 6 100 6Z"/></svg><span>🎂</span></div>';
  }

  function build(main) {
    document.documentElement.classList.add('bd-on');

    // Static markup only; user-written text is added later with textContent.
    var section = document.createElement('section');
    section.id = 'wishes';
    section.className = 'bd';
    section.setAttribute('aria-labelledby', 'bd-title');
    section.innerHTML =
      '<div class="wrap bd-hero">' +
        '<canvas aria-hidden="true"></canvas>' +
        birthdayBadge() +
        '<span class="bd-eyebrow"><span id="bd-date"></span> · A little surprise</span>' +
        '<h2 class="bd-title" id="bd-title">Celebrating the birthday of <span class="hl" id="bd-person"></span>! 🎉</h2>' +
        '<p class="bd-lead" id="bd-lead"></p>' +
        '<div class="bd-actions">' +
          '<span class="bd-count a-pink" aria-live="polite"><b id="bd-count">–</b><span id="bd-count-label">wishes so far</span></span>' +
          '<a class="btn filled" href="#bd-form">Send a wish</a>' +
          '<button class="btn ter" type="button" id="bd-gift-top">Give a gift</button>' +
        '</div>' +
      '</div>' +
      '<div class="wrap bd-layout" id="bd-layout">' +
        '<aside class="bd-side">' +
          '<form class="bd-panel a-purple" id="bd-form" novalidate>' +
            '<h3><span class="bd-dot" aria-hidden="true">💌</span>Send a wish</h3>' +
            '<p class="bd-sub">Your wish shows up on the wall for everyone, including <span id="bd-recipient"></span>.</p>' +
            '<div class="bd-field"><label for="bd-name">Your name <span style="font-weight:500;color:var(--on-sv)">(optional)</span></label>' +
              '<input type="text" id="bd-name" maxlength="40" autocomplete="nickname" placeholder="A PixelMusic listener"></div>' +
            '<div class="bd-field"><label for="bd-msg">Your wish</label>' +
              '<textarea id="bd-msg" maxlength="280" required placeholder="Happy birthday!"></textarea>' +
              '<div class="bd-meta"><span>Be kind · no links</span><span id="bd-counter">0 / 280</span></div></div>' +
            '<div class="bd-hp" aria-hidden="true"><label for="bd-website">Website</label><input type="text" id="bd-website" tabindex="-1" autocomplete="off"></div>' +
            '<button class="btn filled bd-wide" id="bd-submit" type="submit" disabled>Send wish</button>' +
            '<p class="bd-status" id="bd-status" role="status"></p>' +
          '</form>' +
        '</aside>' +
        '<div>' +
          '<div class="bd-wall-head"><h3>The wishes wall</h3><span class="bd-live"><i aria-hidden="true"></i>Live</span></div>' +
          '<div class="bd-wall" id="bd-wall" aria-live="polite"></div>' +
          '<div class="bd-more"><a class="btn tonal" id="bd-all" href="/wishes/">View all wishes</a></div>' +
        '</div>' +
      '</div>';
    main.insertBefore(section, main.firstChild);

    var nav = document.getElementById('menu');
    if (nav) {
      var link = document.createElement('a');
      link.href = '#wishes'; link.className = 'bd-nav'; link.textContent = '🎂 Wishes';
      nav.insertBefore(link, nav.firstChild);
    }

    wall = byId('bd-wall');
    byId('bd-person').textContent = member.name;
    byId('bd-recipient').textContent = member.name.split(' ')[0];
    byId('bd-lead').textContent = member.bannerMessage || (member.id === 'anshul'
      ? 'He has been working tirelessly on PixelMusic for the past 12 months. To appreciate his dedication and motivate the team, we’ve planned a little surprise. Leave him a wish!'
      : 'Join the PixelMusic community in celebrating ' + member.name + '. Leave a birthday wish below!');
    byId('bd-date').textContent = dateLabel(member.date);
    byId('bd-msg').placeholder = 'Happy birthday, ' + member.name + '!';
    var linkParams = new URLSearchParams({member: member.id});
    if (forced) linkParams.set('birthday', '1');
    byId('bd-all').href = '/wishes/?' + linkParams;
    started = Date.now();
    load();
    if (location.hash === '#wishes') section.scrollIntoView();
    byId('bd-gift-top').onclick = function(){ byId('support-btn').click(); };
    setInterval(function(){
      if (!document.hidden && Date.now() - started < 1200000) load();
    }, 30000);
    wireForm();
    confetti(section.querySelector('canvas'));
  }

  var wall, revision = '', request = 0, started = 0;
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  var rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;
  function ago(ts) {
    var s = Math.round((ts - Date.now()) / 1000), a = Math.abs(s);
    if (!rtf) return new Date(ts).toLocaleString();
    if (a < 45) return 'just now';
    if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
    if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
    return rtf.format(Math.round(s / 86400), 'day');
  }
  function card(w) {
    var el = document.createElement('article');
    el.className = 'bd-wish ' + ACCENTS[hash(w.id) % ACCENTS.length];
    el.dataset.id = w.id;
    var p = document.createElement('p'); p.textContent = w.message;
    var who = document.createElement('div'); who.className = 'bd-who';
    var av = document.createElement('span'); av.className = 'bd-av'; av.setAttribute('aria-hidden', 'true');
    av.textContent = (Array.from(w.name || '?')[0] || '?').toUpperCase();
    var t = document.createElement('span'); t.className = 'bd-who-t';
    var b = document.createElement('b'); b.textContent = w.name;
    var small = document.createElement('small');
    small.dataset.ts = w.createdAt;
    small.dataset.src = w.platform === 'android' ? 'from the app' : 'from the web';
    small.textContent = small.dataset.src + ' · ' + ago(w.createdAt);
    t.appendChild(b); t.appendChild(small);
    who.appendChild(av); who.appendChild(t);
    el.appendChild(p); el.appendChild(who);
    return el;
  }
  function fetchWishes(limit, offset){
    var url = API + '?member=' + encodeURIComponent(member.id) + '&limit=' + limit + '&offset=' + offset + revision;
    return fetch(url).then(function(r){
      if (!r.ok) throw new Error('Wishes unavailable');
      return r.json();
    });
  }

  function load(){
    var seq = ++request;
    if (!wall.children.length) wall.textContent = 'Loading wishes…';
    fetchWishes(6, 0).then(function(d){
      if (seq !== request) return;
      byId('bd-count').textContent = d.count;
      byId('bd-count-label').textContent = d.count === 1 ? 'wish so far' : 'wishes so far';
      wall.textContent = d.count ? '' : 'Be the first to send a wish!';
      d.wishes.forEach(function(w){ wall.appendChild(card(w)); });
    }).catch(function(){
      if (seq !== request || wall.querySelector('.bd-wish')) return;
      wall.textContent = 'Could not load wishes. ';
      var retry = document.createElement('button');
      retry.className = 'btn tonal'; retry.textContent = 'Retry'; retry.onclick = load;
      wall.appendChild(retry);
    });
  }

  // Match each grid span to its card, including after font loading or a resize.
  var cardSizes;
  function packArchive(){
    if (!window.ResizeObserver) return;
    cardSizes = new ResizeObserver(function(entries){
      entries.forEach(function(entry){
        var height = entry.borderBoxSize?.[0]?.blockSize || entry.target.offsetHeight;
        entry.target.style.gridRowEnd = 'span ' + Math.ceil((height + 14) / 4);
      });
    });
    archive.classList.add('packed');
  }

  async function showArchive(){
    var summary = byId('bd-summary'), retry = byId('bd-retry');
    byId('bd-title').textContent = 'All wishes for ' + member.name;
    document.title = byId('bd-title').textContent + ' · PixelMusic';
    byId('bd-back').href = (forced ? '/?birthday' : '/') + '#wishes';
    retry.hidden = true;
    if (cardSizes) cardSizes.disconnect();
    archive.textContent = '';
    packArchive();
    summary.textContent = 'Loading wishes…';
    var offset = 0, seen = new Set();
    try {
      // The API caps each response at 300. Keep the entire wall on this page.
      do {
        var batch = await fetchWishes(300, offset);
        batch.wishes.forEach(function(w){
          if (seen.has(w.id)) return;
          seen.add(w.id);
          var item = card(w);
          archive.appendChild(item);
          if (cardSizes) cardSizes.observe(item);
        });
        offset += batch.wishes.length;
      } while (batch.wishes.length && offset < batch.count);
      summary.textContent = seen.size ? seen.size + (seen.size === 1 ? ' wish' : ' wishes') + ' · Newest first' : 'No wishes yet. Be the first to send one!';
    } catch (err) {
      summary.textContent = 'Could not load all wishes.';
      retry.hidden = false;
      retry.onclick = showArchive;
    }
  }

  // ---- form
  var ERRORS = {
    message_required: 'Please write a short wish first.',
    not_kind: 'Please keep it kind. 💜',
    no_links: 'Links aren’t allowed in wishes.',
    slow_down: 'You’ve sent a few wishes already. Please try again later.',
    not_configured: 'Wishes aren’t open yet. Please try again a little later.'
  };
  function wireForm() {
    var form = document.getElementById('bd-form'), msg = document.getElementById('bd-msg'),
        nameEl = document.getElementById('bd-name'), submit = document.getElementById('bd-submit'),
        statusEl = document.getElementById('bd-status'), counter = document.getElementById('bd-counter');
    var sending = false;
    function update() { counter.textContent = msg.value.length + ' / 280'; submit.disabled = sending || msg.value.trim().length < 2; }
    msg.addEventListener('input', update); update();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (submit.disabled) return;
      sending = true; submit.disabled = true; statusEl.className = 'bd-status'; statusEl.textContent = 'Sending…';
      fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ member: member.id, name: nameEl.value, message: msg.value, platform: 'web', website: document.getElementById('bd-website').value })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
      }).then(function (res) {
        if (!res.ok) throw new Error((res.d && res.d.error) || 'server_error');
        if (res.d.wish) {
          revision = '&after=' + encodeURIComponent(res.d.wish.id);
          load();
        }
        msg.value = ''; update();
        statusEl.className = 'bd-status ok'; statusEl.textContent = 'Wish sent! Thank you for being part of the surprise. 💌';
        burst();
      }).catch(function (err) {
        statusEl.className = 'bd-status err';
        statusEl.textContent = ERRORS[err.message] || 'Couldn’t send your wish. Please check your connection and try again.';
        update();
      }).finally(function(){ sending = false; update(); });
    });
  }

  // ---- confetti over the celebration banner (off for reduced motion)
  var burst = function () {};
  function confetti(cv) {
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!ctx || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var colors = ['#ff7aa8', '#ffc94d', '#b388ff', '#6ee7c8', '#78527c', '#fdaca7'], pieces = [];
    function size() { var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
    function spawn(n, fromTop) {
      var w = cv.clientWidth, h = cv.clientHeight;
      for (var i = 0; i < n; i++) pieces.push({
        x: Math.random() * w, y: fromTop ? -10 - Math.random() * h * 0.5 : Math.random() * h,
        vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 1.2, s: 4 + Math.random() * 6,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.2, c: colors[i % colors.length], round: Math.random() < 0.35
      });
    }
    function tick() {
      var w = cv.clientWidth, h = cv.clientHeight;
      ctx.clearRect(0, 0, w, h);
      pieces.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if (p.y > h + 10 && pieces.length <= 60) { p.y = -10; p.x = Math.random() * w; }
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.y / h) * 0.9; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2.4, 0, 6.28); ctx.fill(); } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      pieces = pieces.filter(function (p) { return p.y <= h + 10; });
      requestAnimationFrame(tick);
    }
    size(); addEventListener('resize', size); spawn(45, false); tick();
    burst = function () { spawn(70, true); };
  }
})();
