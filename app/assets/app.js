(function () {
  var D = null;
  var LABEL = { spinneys: 'سبينس', seoudi: 'سعودي', hyperone: 'هايبر وان', gourmet: 'جورميه', metro: 'مترو', bim: 'بيم' };
  var ORDER = ['spinneys', 'seoudi', 'hyperone', 'gourmet', 'metro', 'bim'];
  var DOMAIN = { spinneys: 'https://spinneys-egypt.com/en/', seoudi: 'https://seoudisupermarket.com/en/',
    hyperone: 'https://www.hyperone.com.eg/en/product/', gourmet: 'https://gourmetegypt.com/',
    metro: 'https://egypt.metro-markets.com/product/' };
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(v) { return v.toFixed(2) + ' EGP'; }
  function friendly(raw) {
    var m = /^(\d{1,2}) (\w{3}) (\d{4}), (\d{2}):(\d{2})$/.exec(raw || '');
    if (!m) return raw || '';
    var i = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(m[2]);
    if (i < 0) return raw;
    var h = +m[4], suf = h >= 12 ? 'م' : 'ص', hh = h % 12 === 0 ? 12 : h % 12;
    return (+m[1]) + ' ' + MONTHS[i] + ' ' + m[3] + '، ' + hh + ':' + m[5] + ' ' + suf;
  }
  function norm(s) {
    s = String(s).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
    s = s.replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A');
    s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(AR.indexOf(d)); });
    s = s.replace(/[\u06F0-\u06F9]/g, function (d) { return String(FA.indexOf(d)); });
    return s.replace(/\s+/g, ' ').trim();
  }

  var idx = { g: [], o: [], s: [] };
  var CATS = [];
  var STORES = [];
  var cat = -1;
  var store = '';
  var limit = 30;

  function $(id) { return document.getElementById(id); }

  function load(raw) {
    try { D = JSON.parse(raw); } catch (e) { D = null; }
    if (!D) { $('status').textContent = 'تعذّر تحميل البيانات.'; return; }
    idx.g = D.g.map(function (g) { return norm(g[0] + ' ' + (g[2] || '')); });
    idx.o = (D.o || []).map(function (o) { return norm(o[0] + ' ' + (o[8] || '')); });
    idx.s = D.s.map(function (s) { return norm(s[0] + ' ' + (s[5] || '') + ' ' + (LABEL[s[1]] || '')); });
    if (D.domains) { for (var k in D.domains) { if (D.domains[k]) DOMAIN[k] = D.domains[k]; } }
    // Every store the data actually has, in a fixed order, never a silent subset.
    var have = D.counts || {};
    STORES = ORDER.filter(function (k) { return have[k]; });
    Object.keys(have).forEach(function (k) {
      if (have[k] && LABEL[k] && STORES.indexOf(k) < 0) STORES.push(k);
    });
    $('fact').textContent = 'أسعار القاهرة · ' + STORES.length + ' متاجر · قراءة ' + friendly(D.read);
    var names = STORES.map(function (k) { return LABEL[k] || k; }).join('، ');
    $('foot').innerHTML = 'الأسعار أسعار القاهرة، مقروءة آليًا من كتالوجات المتاجر العلنية في ' + esc(friendly(D.read)) + '. '
      + esc(names) + '. وهي غير مرتبطة بعنوان توصيل، فقد يختلف السعر عند الباب. '
      + 'وتظهر تحت «نفس المنتج في أكثر من متجر» المطابقات الدقيقة فقط في الماركة والاسم وحجم العبوة.';
    CATS = D.cats || [];
    $('status').innerHTML = '';
    paint();
  }

  function catName(i) { return (CATS[i] && CATS[i][1]) || 'غير مصنف'; }

  /* ---------- the store strip: all stores, always, draggable by a real handle ---------- */

  function renderStrip(counts, total) {
    var h = '<button class="chip' + (store === '' ? ' on' : '') + '" data-store="">الكل <span class="n">' + total + '</span></button>';
    STORES.forEach(function (k) {
      var n = counts[k] || 0;
      h += '<button class="chip' + (store === k ? ' on' : '') + (n ? '' : ' dim') + '" data-store="' + k + '">' +
           esc(LABEL[k] || k) + ' <span class="n">' + n + '</span></button>';
    });
    $('strip').innerHTML = h;
    syncThumb();
  }

  var strip = $('strip'), track = $('track'), thumb = $('thumb');
  var rtl = true;

  function slMin() { return strip.scrollLeft < 0 ? -(strip.scrollWidth - strip.clientWidth) : 0; }
  function slSpan() { return Math.max(1, strip.scrollWidth - strip.clientWidth); }

  function syncThumb() {
    if (!strip || !track || !thumb) return;
    var sw = strip.scrollWidth, cw = strip.clientWidth;
    if (sw <= cw + 2) { track.style.display = 'none'; return; }
    track.style.display = '';
    try { rtl = getComputedStyle(strip).direction === 'rtl'; } catch (e) {}
    var tw = Math.max(34, Math.round(track.clientWidth * cw / sw));
    var span = slSpan(), min = slMin();
    var r = Math.min(1, Math.max(0, (strip.scrollLeft - min) / span));
    var room = Math.max(0, track.clientWidth - tw);
    var left = rtl ? (1 - r) * room : r * room;
    thumb.style.width = tw + 'px';
    thumb.style.right = 'auto';
    thumb.style.left = Math.round(left) + 'px';
  }

  if (strip) {
    strip.addEventListener('scroll', syncThumb, { passive: true });
    window.addEventListener('resize', syncThumb);

    var drag = null;
    function pointX(e) { return e.touches ? e.touches[0].clientX : e.clientX; }
    function startDrag(e) {
      if (track.style.display === 'none') return;
      var room = track.clientWidth - thumb.offsetWidth;
      if (room <= 0) return;
      drag = { x: pointX(e), from: strip.scrollLeft, span: slSpan(), min: slMin(), room: room };
      thumb.style.background = '#0b6b4f';
      e.preventDefault();
    }
    function moveDrag(e) {
      if (!drag) return;
      // Drag the handle itself: the content follows the finger, both directions.
      var dx = pointX(e) - drag.x;
      var dr = (rtl ? -dx : dx) / drag.room;
      var r = Math.min(1, Math.max(0, (drag.from - drag.min) / drag.span + dr));
      strip.scrollLeft = drag.min + r * drag.span;
      e.preventDefault();
    }
    function endDrag() { if (drag) { drag = null; try { thumb.style.background = ''; } catch (e) {} } }
    thumb.addEventListener('mousedown', startDrag);
    thumb.addEventListener('touchstart', startDrag, { passive: false });
    document.addEventListener('mousemove', moveDrag);
    document.addEventListener('touchmove', moveDrag, { passive: false });
    document.addEventListener('mouseup', endDrag);
    document.addEventListener('touchend', endDrag);
    track.addEventListener('click', function (e) {
      if (e.target === thumb || thumb.contains(e.target)) return;
      var rect = track.getBoundingClientRect();
      var rel = (rect.right - pointX(e)) / track.clientWidth;
      strip.scrollLeft = slMin() + Math.min(1, Math.max(0, rel)) * slSpan();
    });
  }

  /* ---------- back handling: the page tells the phone when it has something to close ---------- */

  function syncBack() {
    var open = cat >= 0 || store !== '' || ($('q').value || '').trim().length > 0;
    try { if (window.MPAndroid && window.MPAndroid.setPageBack) window.MPAndroid.setPageBack(open); } catch (e) {}
  }

  window.MP_back = function () {
    if (cat >= 0) { cat = -1; limit = 30; render($('q').value); window.scrollTo(0, 0); return; }
    if (store !== '') { store = ''; render($('q').value); return; }
    var q = $('q');
    if ((q.value || '').trim()) { q.value = ''; render(''); }
  };

  /* ---------- rendering ---------- */

  function renderCats() {
    var h = '<div class="count">اختر قسمًا لترى كل ما فيه، أو اكتب اسم منتج في البحث.</div><div class="cats">';
    CATS.forEach(function (c, i) {
      if (!c[2]) return;
      h += '<button class="cat" data-cat="' + i + '"><span class="cat-n">' + esc(c[1]) + '</span>' +
           '<span class="cat-c">' + c[2] + '</span></button>';
    });
    h += '</div>';
    $('out').innerHTML = h;
    renderStrip({}, 0);
    syncBack();
  }

  function nameBlock(ar, en, img) {
    var t = img ? '<img class="thumbimg" src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '';
    return '<div class="head">' + t + '<div class="names">' +
      '<div class="name">' + esc(ar || en) + '</div>' +
      (ar ? '<div class="en">' + esc(en) + '</div>' : '') + '</div></div>';
  }

  function render(q) {
    var out = $('out'), status = $('status');
    var terms = norm(q).split(' ').filter(Boolean);
    if (!D) return;
    if (!terms.length && cat < 0) { status.innerHTML = ''; renderCats(); return; }
    status.innerHTML = '';
    function hit(t) { return terms.every(function (x) { return t.indexOf(x) !== -1; }); }
    var inCat = function (id) { return cat < 0 || id === cat; };
    var g = D.g.filter(function (r, i) { return inCat(r[4]) && hit(idx.g[i]); });
    var o = (D.o || []).filter(function (_, i) { return hit(idx.o[i]); });
    var s = D.s.filter(function (r, i) { return inCat(r[7]) && hit(idx.s[i]); });

    // Counts per store for what is actually showing, so every store is visible even
    // when the current list has nothing from it.
    var counts = {};
    g.forEach(function (r) { r[1].forEach(function (it) { counts[it[0]] = (counts[it[0]] || 0) + 1; }); });
    s.forEach(function (r) { counts[r[1]] = (counts[r[1]] || 0) + 1; });
    var totalRows = s.length + g.reduce(function (n, r) { return n + r[1].length; }, 0);

    var gv = store ? g.filter(function (r) { return r[1].some(function (it) { return it[0] === store; }); }) : g;
    var sv = store ? s.filter(function (r) { return r[1] === store; }) : s;

    var h = '';
    if (cat >= 0) {
      h += '<div class="catbar"><button class="back" id="backcats">كل الأقسام</button>' +
           '<span class="cat-title">' + esc(catName(cat)) + '</span></div>';
    }
    h += '<div class="count">' + gv.length + ' متطابق في أكثر من متجر، ' + sv.length + ' متوفر في متجر واحد' +
         (store ? ' · ' + esc(LABEL[store] || store) : '') + '</div>';
    if (!gv.length && !o.length && !sv.length) {
      out.innerHTML = h + '<div class="empty">لا يوجد منتج يطابق «' + esc(q.trim()) + '»' +
        (store ? ' في ' + esc(LABEL[store] || store) : '') + '. جرّب كلمة أقصر أو كما يكتبها المتجر.</div>';
      renderStrip(counts, totalRows);
      syncBack();
      return;
    }

    var shown = 0;
    if (gv.length) {
      h += '<h2>نفس المنتج في أكثر من متجر</h2>';
      mixGroups(gv, limit).forEach(function (grp) {
        var items = grp[1].slice().sort(function (a, b) { return a[1] - b[1]; });
        var best = items[0][1];
        h += '<div class="card">' + nameBlock(grp[2], grp[0], grp[3]);
        items.forEach(function (it) {
          h += '<div class="row"><span class="store"><b>' + esc(LABEL[it[0]] || it[0]) + '</b>' + (it[2] ? ' · ' + esc(it[2]) : '') + '</span>' +
               '<span class="price' + (it[1] === best ? ' best' : '') + '">' + money(it[1]) + '</span></div>';
        });
        h += '<div class="links">';
        items.forEach(function (it) { h += '<a href="' + DOMAIN[it[0]] + it[3] + '">افتح عند ' + esc(LABEL[it[0]] || it[0]) + '</a>'; });
        h += '</div></div>';
        shown++;
      });
    }
    if (sv.length) {
      h += '<h2>متوفر في متجر واحد</h2>';
      mixByStore(sv, limit).forEach(function (sg) {
        h += '<div class="card">' + nameBlock(sg[5], sg[0], sg[6]) +
             '<div class="row"><span class="store"><b>' + esc(LABEL[sg[1]] || sg[1]) + '</b>' + (sg[3] ? ' · ' + esc(sg[3]) : '') + '</span><span class="price">' + money(sg[2]) + '</span></div>' +
             '<div class="links"><a href="' + DOMAIN[sg[1]] + sg[4] + '">افتح عند ' + esc(LABEL[sg[1]] || sg[1]) + '</a></div></div>';
        shown++;
      });
    }
    if (gv.length > limit || sv.length > limit || o.length) {
      h += '<button class="more" id="more">عرض المزيد</button>';
    }
    out.innerHTML = h;
    renderStrip(counts, totalRows);
    syncBack();
  }

  function mixByStore(rows, lim) {
    var buckets = {}, order = [], out = [], k;
    rows.forEach(function (r) {
      var st = r[1];
      if (!buckets[st]) { buckets[st] = []; order.push(st); }
      buckets[st].push(r);
    });
    var i = 0, added = true;
    while (added && out.length < lim) {
      added = false;
      for (k = 0; k < order.length && out.length < lim; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  function mixGroups(groups, lim) {
    var buckets = {}, order = [], out = [], k;
    groups.forEach(function (g) {
      var key = g[1] && g[1][0] ? g[1][0][0] : '?';
      if (!buckets[key]) { buckets[key] = []; order.push(key); }
      buckets[key].push(g);
    });
    var i = 0, added = true;
    while (added && out.length < lim) {
      added = false;
      for (k = 0; k < order.length && out.length < lim; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  /* ---------- events ---------- */

  var timer = null;
  $('q').addEventListener('input', function (e) {
    clearTimeout(timer);
    var v = e.target.value;
    timer = setTimeout(function () { cat = -1; limit = 30; render(v); }, 130);
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var chip = t.closest('[data-store]');
    if (chip) {
      var v = chip.getAttribute('data-store');
      store = store === v ? '' : v;
      limit = 30;
      render($('q').value);
      window.scrollTo(0, 0);
      return;
    }
    var b = t.closest('[data-cat]');
    if (b) {
      cat = parseInt(b.getAttribute('data-cat'), 10);
      store = '';
      limit = 30;
      $('q').value = '';
      render('');
      window.scrollTo(0, 0);
      return;
    }
    if (t.id === 'backcats') { cat = -1; limit = 30; render($('q').value); window.scrollTo(0, 0); return; }
    if (t.id === 'more') { limit += 40; render($('q').value); return; }
  });

  /* ---------- boot ---------- */

  function boot() {
    $('status').textContent = 'جارٍ التحميل…';
    var req = new XMLHttpRequest();
    req.open('GET', 'data.json', true);
    req.onreadystatechange = function () {
      if (req.readyState !== 4) return;
      if (req.status === 200 || req.status === 0) {
        var source = req.getResponseHeader('X-Data-Source');
        var age = parseInt(req.getResponseHeader('X-Data-Age') || '-1', 10);
        load(req.responseText);
        var note = '';
        if (source === 'bundle') {
          note = 'هذه النسخة المرفقة مع التطبيق. افتحه مع اتصال بالإنترنت لتحديث الأسعار.';
        } else if (source === 'cache' && age > 36 * 3600) {
          var days = Math.round(age / 86400);
          note = 'هذه نسخة محفوظة من البيانات منذ ' + days + ' يوم. افتح التطبيق مع اتصال بالإنترنت لتحديثها.';
        }
        if (note) $('stale').innerHTML = '<div class="stale">' + esc(note) + '</div>';
      } else {
        $('status').textContent = 'تعذّر تحميل البيانات.';
      }
    };
    req.send();
  }

  window.MP_load = function (raw, staleNote) {
    load(raw);
    if (staleNote) { $('stale').innerHTML = '<div class="stale">' + esc(staleNote) + '</div>'; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
