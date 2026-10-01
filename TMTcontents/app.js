/* TMT 目录逻辑 · 无外部依赖 · 分批渲染降低低配设备长任务阻塞 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 工具 ---------- */
  function url(path, repo) {
    return repo ? "https://github.com/" + path : "https://" + path;
  }
  function linkHtml(href, label, ext) {
    if (!href) return "";
    return '<a href="' + href + '" target="_blank" rel="noopener">' + label + ' <span class="arrow">' + ext + '</span></a>';
  }

  /* ---------- 分帧渲染：每帧只插入一批行，避免长任务 ---------- */
  var idle = window.requestIdleCallback || function (cb) { setTimeout(cb, 0); };
  function chunk(container, items, rowFn, size, done) {
    var i = 0;
    function step() {
      var html = "";
      var end = i + size;
      if (end > items.length) end = items.length;
      for (; i < end; i++) html += rowFn(items[i]);
      if (html) container.insertAdjacentHTML('beforeend', html);
      if (i < items.length) idle(step, { timeout: 80 });
      else if (done) done();
    }
    step();
  }

  /* ---------- Featured（首屏，一次性渲染） ---------- */
  function renderFeatured() {
    var rows = RAW.filter(function (r) { return FEATURED.indexOf(r[0]) !== -1; });
    var html = "";
    rows.forEach(function (r, i) {
      var play = r[4] ? url(r[4], false) : "";
      var gh = r[5] ? url(r[5], true) : "";
      var stars = r[7] ? '<span class="stars">★ ' + r[7] + '</span>' : "";
      var status = r[6]
        ? '<span class="status-tag live"><i></i>在线</span>'
        : '<span class="status-tag dead"><i></i>失效</span>';
      html += '<div class="bento-card col-' + SPANS[i] + '" style="transition-delay:' + (i * 40) + 'ms">'
        + '<div class="feat-top">'
        +   '<span class="card-icon ' + COLORS[i % 4] + '">' + GLYPHS[i] + '</span>'
        +   '<span class="rating-big">' + r[3] + stars + '</span>'
        + '</div>'
        + '<h3>' + r[1] + '</h3>'
        + '<div class="feat-en">' + r[2] + '</div>'
        + '<div class="card-links">'
        +   (play ? linkHtml(play, "在线试玩", "↗") : "")
        +   (gh ? linkHtml(gh, "源码", "↗") : "")
        +   status
        + '</div>'
        + '</div>';
    });
    $('featuredGrid').innerHTML = html;
  }

  /* ---------- Catalog ---------- */
  var entries = RAW.slice().sort(function (a, b) {
    var ra = typeof a[3] === "number" ? a[3] : -1;
    var rb = typeof b[3] === "number" ? b[3] : -1;
    if (ra !== rb) return rb - ra;
    return a[0] - b[0];
  });

  function rowHtml(r) {
    var play = r[4] ? url(r[4], false) : "";
    var gh = r[5] ? url(r[5], true) : "";
    var rating = typeof r[3] === "number"
      ? '<span class="cat-rating' + (r[3] >= 7 ? ' high' : '') + '">' + r[3] + '</span>'
      : '<span class="cat-rating none">—</span>';
    var status = r[6]
      ? '<span class="status-tag live"><i></i>在线</span>'
      : '<span class="status-tag dead"><i></i>失效</span>';
    var en = r[2] ? '<span class="cat-en">' + r[2] + '</span>' : "";
    return '<div class="cat-row" data-live="' + r[6] + '" data-rating="' + (typeof r[3] === "number" ? r[3] : "") + '" data-q="' + (r[1] + " " + r[2] + " " + r[0]).toLowerCase() + '">'
      + '<span class="cat-id">#' + r[0] + '</span>'
      + '<div class="cat-main">'
      +   '<div class="cat-name">' + r[1] + ' ' + en + '</div>'
      +   '<div class="cat-links">'
      +     (play ? linkHtml(play, "试玩", "↗") : "")
      +     (gh ? linkHtml(gh, "源码", "↗") : "")
      +   '</div>'
      + '</div>'
      + rating
      + '<div class="cat-status">' + status + '</div>'
      + '</div>';
  }

  var filter = "all";
  var query = "";
  var search = $('catSearch');
  search.disabled = true; /* 数据分批渲染完成前禁用搜索 */

  function applyFilter() {
    var list = $('catList');
    var rows = list.querySelectorAll('.cat-row');
    var shown = 0;
    rows.forEach(function (row) {
      var okFilter = filter === "all" ||
        (filter === "live" && row.dataset.live === "1") ||
        (filter === "dead" && row.dataset.live === "0") ||
        (filter === "high" && parseFloat(row.dataset.rating) >= 7);
      var okQuery = !query || row.dataset.q.indexOf(query) !== -1;
      var show = okFilter && okQuery;
      row.classList.toggle('hide', !show);
      if (show) shown++;
    });
    $('catCount').textContent = "共 96 款 · 显示 " + shown;
    $('catEmpty').classList.toggle('show', shown === 0);
  }

  function renderCatalog() {
    chunk($('catList'), entries, rowHtml, 12, function () {
      applyFilter();
      search.disabled = false;
    });
  }

  /* ---------- Forks ---------- */
  function forkRowHtml(f) {
    return '<div class="fork-row">'
      + '<div class="fork-main">'
      +   '<div class="fork-name">' + f[0] + (f[1] ? ' <span class="fork-en">' + f[1] + '</span>' : '') + '</div>'
      +   '<div class="fork-links">'
      +     linkHtml(url(f[3], false), "在线试玩", "↗")
      +     linkHtml(url(f[4], true), "源码", "↗")
      +   '</div>'
      + '</div>'
      + '<div class="fork-meta"><span class="fork-stars">★ ' + f[2] + '</span></div>'
      + '</div>';
  }

  function renderForks() {
    chunk($('forkList'), FORKS, forkRowHtml, 11, function () {
      $('forkCount').textContent = '共 ' + FORKS.length + ' 款';
    });
  }

  /* ---------- Historical ---------- */
  function histRowHtml(h) {
    var st = HIST_STATUS[h[2]];
    var play = h[4]
      ? linkHtml(url(h[3], false), "试玩", "↗")
      : (h[3] ? '<span class="fork-sub">试玩 · 已失效</span>' : "");
    var gh = h[5]
      ? linkHtml(url(h[5], true), "源码", "↗")
      : (h[7] ? linkHtml(h[7], "自定义域名", "↗") : "");
    return '<div class="hist-row">'
      + '<div class="fork-main">'
      +   '<div class="fork-name">' + h[0] + '</div>'
      +   '<div class="fork-sub">' + h[1] + ' · ' + st[0] + '</div>'
      +   (play || gh ? '<div class="fork-links">' + play + gh + '</div>' : "")
      + '</div>'
      + '<div class="fork-meta"><span class="hist-status ' + st[1] + '">' + st[0] + '</span></div>'
      + '</div>';
  }

  function renderHist() {
    var html = "";
    HIST.forEach(function (h) { html += histRowHtml(h); });
    $('histList').innerHTML = html;
    $('histCount').textContent = '共 ' + HIST.length + ' 条';
  }

  /* ---------- Source-only forks ---------- */
  function srcRowHtml(s) {
    return '<div class="src-row">'
      + '<a class="src-repo" href="https://github.com/' + s[0] + '" target="_blank" rel="noopener">' + s[0] + ' <span class="arrow">↗</span></a>'
      + '<span class="src-name">' + s[2] + '</span>'
      + '<span class="src-stars">★ ' + s[1] + '</span>'
      + '</div>';
  }

  function renderSrc() {
    chunk($('srcList'), SRC, srcRowHtml, 13);
  }

  /* ---------- Notes ---------- */
  function renderNotes() {
    $('notesList').innerHTML = NOTES.map(function (n, i) {
      return '<div class="note-item">'
        + '<span class="note-idx">0' + (i + 1) + '</span>'
        + '<div><h4>' + n[0] + '</h4><p>' + n[1] + '</p></div>'
        + '</div>';
    }).join('');
  }

  /* ---------- Theme ---------- */
  (function () {
    var html = document.documentElement;
    var toggle = $('themeToggle');
    var ripple = $('themeRipple');
    var sun = $('sunIcon');
    var moon = $('moonIcon');

    function syncIcons(t) {
      sun.style.display = t === 'dark' ? 'none' : 'block';
      moon.style.display = t === 'dark' ? 'block' : 'none';
    }
    syncIcons(html.getAttribute('data-theme'));

    function startRipple(e, next) {
      var rect = toggle.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height) * 2.4;
      ripple.style.cssText = 'left:' + (rect.left + rect.width / 2 - size / 2) + 'px;top:' + (rect.top + rect.height / 2 - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px;background:' + (next === 'dark' ? '#fff' : '#000') + ';display:block;opacity:0.07;';
      ripple.classList.remove('show');
      void ripple.offsetWidth;
      ripple.classList.add('show');
    }
    toggle.addEventListener('click', function (e) {
      var next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      startRipple(e, next);
      html.setAttribute('data-theme', next);
      syncIcons(next);
      try { localStorage.setItem('site-theme-chenfeng', next); } catch (err) {}
    });
  })();

  /* ---------- Reveal ---------- */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function initReveal() {
    var targets = document.querySelectorAll('.hero-reveal, .reveal, .bento-card');
    if (reduce) {
      targets.forEach(function (t) { t.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---------- Nav scrolled shadow ---------- */
  var header = $('siteHeader');
  var onScroll = function () {
    header.classList.toggle('scrolled', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Catalog interactions ---------- */
  search.addEventListener('input', function () {
    query = search.value.trim().toLowerCase();
    applyFilter();
  });
  var chips = document.querySelectorAll('.cat-chip');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('active'); });
      chip.classList.add('active');
      filter = chip.dataset.filter;
      applyFilter();
    });
  });

  /* ---------- Boot ---------- */
  if (typeof RAW === 'undefined') {
    var msg = '<div class="cat-empty show">数据文件加载失败，请检查网络后刷新重试。</div>';
    $('featuredGrid').innerHTML = msg;
    ['catList', 'forkList', 'histList', 'srcList'].forEach(function (id) { $(id).innerHTML = msg; });
  } else {
    renderFeatured();
    renderCatalog();
    renderForks();
    renderHist();
    renderSrc();
    renderNotes();
  }
  initReveal();
})();
