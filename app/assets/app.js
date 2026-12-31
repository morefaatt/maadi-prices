(function () {
  var D = null;
  var LABEL = { spinneys: 'سبينس', seoudi: 'سعودي', hyperone: 'هايبر وان', gourmet: 'جورميه', metro: 'مترو', carrefour: 'كارفور' };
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

  function load(raw) {
    try { D = JSON.parse(raw); } catch (e) { D = null; }
    if (!D) { document.getElementById('status').textContent = 'تعذّر تحميل البيانات.'; return; }
    idx.g = D.g.map(function (g) { return norm(g[0] + ' ' + (g[2] || '')); });
    idx.o = D.o.map(function (o) { return norm(o[0] + ' ' + (o[8] || '')); });
    idx.s = D.s.map(function (s) { return norm(s[0] + ' ' + (s[5] || '') + ' ' + (LABEL[s[1]] || '')); });
    if (D.domains) { for (var k in D.domains) { if (D.domains[k]) DOMAIN[k] = D.domains[k]; } }
    var stores = Object.keys(LABEL).filter(function (k) { return k !== 'carrefour' && D.counts && D.counts[k]; });
    document.getElementById('fact').textContent = 'أسعار القاهرة · ' + stores.length + ' متاجر · قراءة ' + friendly(D.read);
    document.getElementById('foot').innerHTML = 'الأسعار أسعار القاهرة، مقروءة آليًا من صفحات المتاجر العلنية في ' + esc(friendly(D.read)) + '. '
      + 'سبينس وسعودي وهايبر وان وجورميه ومترو أسعار كتالوجاتهم؛ ' + (D.counts && D.counts.metro ? 'ومترو يُقرأ من صفحة بحثه الكاملة. ' : '')
      + 'وهي غير مرتبطة بعنوان توصيل، فقد يختلف السعر عند الباب. صفوف كارفور أسعار عروض من الكتالوج المطبوع، كل صف ساري حتى التاريخ المذكور عليه وحسب توفر الفرع، وليست سعر الرف. '
      + 'وتظهر تحت «نفس المنتج في أكثر من متجر» المطابقات الدقيقة فقط في الماركة والاسم وحجم العبوة.';
    document.getElementById('status').innerHTML = '<div class="note">المتاجر تُقرأ من صفحات كتالوجاتها كل ليلة، وكلها أسعار القاهرة. كارفور مضاف من كتالوجاته المطبوعة، فصفوفه أسعار عروض لها تاريخ انتهاء وليست أسعار الرف. الأسماء العربية من كتالوج سعودي ومن كتالوجات كارفور؛ سبينس وهايبر وان وجورميه ومترو ينشرون الإنجليزية فقط.</div>';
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
    if (!terms.length) { status.innerHTML = '<div class="note">اكتب اسم منتج للبحث. البحث يعمل بالعربية والإنجليزية.</div>'; out.innerHTML = ''; return; }
    status.innerHTML = '';
    function hit(t) { return terms.every(function (x) { return t.indexOf(x) !== -1; }); }
    var g = D.g.filter(function (_, i) { return hit(idx.g[i]); });
    var o = D.o.filter(function (_, i) { return hit(idx.o[i]); });
    var s = D.s.filter(function (_, i) { return hit(idx.s[i]); });
    var h = '<div class="count">' + g.length + ' متطابق في أكثر من متجر، ' + o.length + ' عرض في كتالوج كارفور، ' + s.length + ' متوفر في متجر واحد.</div>';
    if (!g.length && !o.length && !s.length) { out.innerHTML = '<div class="empty">لا يوجد منتج يطابق «' + esc(q.trim()) + '». جرّب كلمة أقصر أو كما يكتبها المتجر.</div>'; return; }

    if (g.length) {
      h += '<h2>نفس المنتج في أكثر من متجر</h2>';
      g.slice(0, 25).forEach(function (grp) {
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
    if (o.length) {
      h += '<h2>عروض كتالوج كارفور</h2>';
      o.slice(0, 25).forEach(function (of) {
        h += '<div class="item">' + nameBlock(of[8], of[0]) +
             '<div class="row"><span class="store">كارفور</span><span class="price best">' + money(of[1]) + '</span></div>' +
             '<div class="detail">' + esc(of[3]) + ' · صفحة ' + of[4] + ' من الكتالوج · العرض ساري حتى ' + shortDate(of[6]) +
             (of[2] ? ' · كان ' + of[2].toFixed(2) : '') + (of[5] ? ' · خصم ' + of[5] + '%' : '') + '</div>' +
             '<div class="links"><a href="https://eg.ilofo.com/en/carrefour/catalogs/' + of[7] + '">افتح كتالوج كارفور</a></div></div>';
      });
    }
    if (s.length) {
      h += '<h2>متوفر في متجر واحد</h2>';
      s.slice(0, 40).forEach(function (sg) {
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
    timer = setTimeout(function () { render(v); }, 130);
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
