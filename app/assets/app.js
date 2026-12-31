(function () {
  var D = null;
  var LABEL = { spinneys: 'سبينس', seoudi: 'سعودي', hyperone: 'هايبر وان', gourmet: 'جورميه', metro: 'مترو' };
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
  function shortDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? (+m[3]) + ' ' + MONTHS[(+m[2]) - 1] + ' ' + m[1] : iso;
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
  var cat = -1;

  function load(raw) {
    try { D = JSON.parse(raw); } catch (e) { D = null; }
    if (!D) { document.getElementById('status').textContent = 'تعذّر تحميل البيانات.'; return; }
    idx.g = D.g.map(function (g) { return norm(g[0] + ' ' + (g[2] || '')); });
    idx.o = (D.o || []).map(function (o) { return norm(o[0] + ' ' + (o[8] || '')); });
    idx.s = D.s.map(function (s) { return norm(s[0] + ' ' + (s[5] || '') + ' ' + (LABEL[s[1]] || '')); });
    if (D.domains) { for (var k in D.domains) { if (D.domains[k]) DOMAIN[k] = D.domains[k]; } }
    var stores = Object.keys(LABEL).filter(function (k) { return D.counts && D.counts[k]; });
    document.getElementById('fact').textContent = 'أسعار القاهرة · ' + stores.length + ' متاجر · قراءة ' + friendly(D.read);
    document.getElementById('foot').innerHTML = 'الأسعار أسعار القاهرة، مقروءة آليًا من كتالوجات المتاجر العلنية في ' + esc(friendly(D.read)) + '. '
      + 'خمسة متاجر: سبينس وسعودي وهايبر وان وجورميه ومترو. '
      + 'وهي غير مرتبطة بعنوان توصيل، فقد يختلف السعر عند الباب. '
      + 'وتظهر تحت «نفس المنتج في أكثر من متجر» المطابقات الدقيقة فقط في الماركة والاسم وحجم العبوة.';
    CATS = D.cats || [];
    document.getElementById('status').innerHTML = '';
    paint();
  }

  function catName(i) { return (CATS[i] && CATS[i][1]) || 'غير مصنف'; }

  function renderCats() {
    var out = document.getElementById('out');
    var h = '<div class="count">اختر قسمًا لترى كل ما فيه، أو اكتب اسم منتج في البحث.</div><div class="cats">';
    CATS.forEach(function (c, i) {
      if (!c[2]) return;
      h += '<button class="cat" data-cat="' + i + '"><span class="cat-n">' + esc(c[1]) + '</span>' +
           '<span class="cat-c">' + c[2] + '</span></button>';
    });
    h += '</div>';
    out.innerHTML = h;
  }

  function paint() {
    var q = document.getElementById('q').value;
    render(q);
  }

  // Round-robin the rows by store before cutting the list, so a category shows every
  // store that has something in it instead of the first store's whole run.
  function mixByStore(rows, limit) {
    var buckets = {}, order = [], out = [], k;
    rows.forEach(function (r) {
      var st = r[1];
      if (!buckets[st]) { buckets[st] = []; order.push(st); }
      buckets[st].push(r);
    });
    var i = 0, added = true;
    while (added && out.length < limit) {
      added = false;
      for (k = 0; k < order.length && out.length < limit; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  // The same idea for matched pairs: group them by the store that is cheapest in each
  // pair, so the top of the list is not one store pair repeated.
  function mixGroups(groups, limit) {
    var buckets = {}, order = [], out = [], k;
    groups.forEach(function (g) {
      var key = g[1] && g[1][0] ? g[1][0][0] : '?';
      if (!buckets[key]) { buckets[key] = []; order.push(key); }
      buckets[key].push(g);
    });
    var i = 0, added = true;
    while (added && out.length < limit) {
      added = false;
      for (k = 0; k < order.length && out.length < limit; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  function nameBlock(ar, en, img) {
    var thumb = img ? '<img class="thumb" src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '';
    return '<div class="head">' + thumb + '<div class="names">' +
      '<div class="name">' + esc(ar || en) + '</div>' +
      (ar ? '<div class="en">' + esc(en) + '</div>' : '') + '</div></div>';
  }

  function render(q) {
    var out = document.getElementById('out'), status = document.getElementById('status');
    var terms = norm(q).split(' ').filter(Boolean);
    if (!D) return;
    if (!terms.length && cat < 0) { status.innerHTML = ''; renderCats(); return; }
    status.innerHTML = '';
    function hit(t) { return terms.every(function (x) { return t.indexOf(x) !== -1; }); }
    var inCat = function (id) { return cat < 0 || id === cat; };
    var g = D.g.filter(function (r, i) { return inCat(r[4]) && hit(idx.g[i]); });
    var o = (D.o || []).filter(function (_, i) { return hit(idx.o[i]); });
    var s = D.s.filter(function (r, i) { return inCat(r[7]) && hit(idx.s[i]); });
    var h = '';
    if (cat >= 0) {
      h += '<div class="catbar"><button class="back" id="backcats">كل الأقسام</button>' +
           '<span class="cat-title">' + esc(catName(cat)) + '</span></div>';
    }
    h += '<div class="count">' + (terms.length ? '' : '') + g.length + ' متطابق في أكثر من متجر، ' + s.length + ' متوفر في متجر واحد.' +
         (cat >= 0 && (g.length > 400 || s.length > 400) ? ' يُعرض أول ٤٠٠ من كل نوع؛ استخدم البحث لتحصيل ما تريد.' : '') + '</div>';
    if (!g.length && !o.length && !s.length) { out.innerHTML = '<div class="empty">لا يوجد منتج يطابق «' + esc(q.trim()) + '». جرّب كلمة أقصر أو كما يكتبها المتجر.</div>'; return; }

    if (g.length) {
      h += '<h2>نفس المنتج في أكثر من متجر</h2>';
      mixGroups(g, cat >= 0 ? 400 : 25).forEach(function (grp) {
        var items = grp[1].slice().sort(function (a, b) { return a[1] - b[1]; });
        var best = items[0][1];
        h += '<div class="item">' + nameBlock(grp[2], grp[0], grp[3]);
        items.forEach(function (it) {
          h += '<div class="row"><span class="store">' + esc(LABEL[it[0]]) + (it[2] ? ' · ' + esc(it[2]) : '') + '</span>' +
               '<span class="price' + (it[1] === best ? ' best' : '') + '">' + money(it[1]) + '</span></div>';
        });
        h += '<div class="links">';
        items.forEach(function (it) { h += '<a href="' + DOMAIN[it[0]] + it[3] + '">افتح عند ' + esc(LABEL[it[0]]) + '</a>'; });
        h += '</div></div>';
      });
    }
    if (s.length) {
      h += '<h2>متوفر في متجر واحد</h2>';
      mixByStore(s, cat >= 0 ? 400 : 40).forEach(function (sg) {
        h += '<div class="item">' + nameBlock(sg[5], sg[0], sg[6]) +
             '<div class="row"><span class="store">' + esc(LABEL[sg[1]]) + (sg[3] ? ' · ' + esc(sg[3]) : '') + '</span><span class="price">' + money(sg[2]) + '</span></div>' +
             '<div class="links"><a href="' + DOMAIN[sg[1]] + sg[4] + '">افتح عند ' + esc(LABEL[sg[1]]) + '</a></div></div>';
      });
    }
    out.innerHTML = h;
  }

  var timer = null;
  document.getElementById('q').addEventListener('input', function (e) {
    clearTimeout(timer);
    var v = e.target.value;
    timer = setTimeout(function () { cat = -1; render(v); }, 130);
  });

  document.getElementById('out').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-cat]') : null;
    if (b) {
      cat = parseInt(b.getAttribute('data-cat'), 10);
      document.getElementById('q').value = '';
      try { history.pushState({ cat: cat }, '', '#' + cat); } catch (err) {}
      render('');
      window.scrollTo(0, 0);
      return;
    }
    if (e.target && e.target.id === 'backcats') {
      // go back through the same history entry, so the phone's back button and this
      // button do the same thing
      if (history.state && typeof history.state.cat === 'number') { history.back(); }
      else { cat = -1; render(''); window.scrollTo(0, 0); }
    }
  });

  window.addEventListener('popstate', function (ev) {
    var st = ev.state;
    cat = st && typeof st.cat === 'number' ? st.cat : -1;
    if (cat < 0) { document.getElementById('q').value = ''; }
    render(document.getElementById('q').value);
    window.scrollTo(0, 0);
  });

  function boot() {
    document.getElementById('status').textContent = 'جارٍ التحميل…';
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
        if (note) document.getElementById('stale').innerHTML = '<div class="stale">' + esc(note) + '</div>';
      } else {
        document.getElementById('status').textContent = 'تعذّر تحميل البيانات.';
      }
    };
    req.send();
  }

  window.MP_load = function (raw, staleNote) {
    load(raw);
    if (staleNote) { document.getElementById('stale').innerHTML = '<div class="stale">' + esc(staleNote) + '</div>'; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
