(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : Promise.reject(); }); }
  function watch(el, fn) { if (!el) return; var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(fn, 60); }).observe(el, { childList: true }); }

  function count(el) {
    if (reduce) return;
    var m = el.textContent.match(/^(\D*)([\d,]+)(.*)$/);
    if (!m) return;
    var to = +m[2].replace(/,/g, ''); if (to < 1) return;
    var s = null;
    (function f(ts) {
      s = s || ts;
      var p = Math.min((ts - s) / 900, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = m[1] + Math.round(to * e).toLocaleString('en-IN') + m[3];
      if (p < 1) requestAnimationFrame(f);
    })(performance.now());
  }
  function stats(id) {
    var c = $(id); if (!c) return;
    var run = function () { $$('b', c).forEach(count); };
    run(); watch(c, run);
  }

  /* ---------- Login pages ---------- */
  var form = $('.auth form');
  if (form) {
    var back = document.createElement('a');
    back.className = 'back'; back.href = 'index.html'; back.textContent = '← Back to home';
    form.insertBefore(back, form.firstChild);
    var p = $('#p');
    if (p) {
      var w = document.createElement('div'); w.className = 'pw';
      p.parentNode.insertBefore(w, p); w.appendChild(p);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'eye'; b.textContent = 'Show';
      b.onclick = function () { var s = p.type === 'password'; p.type = s ? 'text' : 'password'; b.textContent = s ? 'Hide' : 'Show'; };
      w.appendChild(b);
    }
  }

  /* ---------- Home page ---------- */
  var hero = $('.hero');
  if (hero) {
    hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
    if (!reduce && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            var t = e.target; t.classList.add('in'); io.unobserve(t);
            setTimeout(function () { t.style.transitionDelay = ''; }, 1200);
          }
        });
      }, { threshold: 0.15 });
      $$('.feat, .steps li, .cta, .strip').forEach(function (el, i) {
        el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 80 + 'ms'; io.observe(el);
      });
    }
  }

  /* ---------- Dashboards ---------- */
  var main = $('main[data-role]');
  if (!main) return;
  var role = main.dataset.role;

  var IC = { dashboard: '🏠', properties: '🏘️', pay: '💳', receipts: '🧾', notifications: '🔔', profile: '👤', overview: '📊', rates: '🏷️', payments: '💰', reminders: '⏰', reports: '📈' };
  $$('.side [data-tab]').forEach(function (btn) {
    var i = document.createElement('span'); i.className = 'ic'; i.textContent = IC[btn.dataset.tab] || '•';
    btn.insertBefore(i, btn.firstChild);
  });
  var lo = $('#logout');
  if (lo) { var li = document.createElement('span'); li.className = 'ic'; li.textContent = '🚪'; lo.insertBefore(li, lo.firstChild); }

  get('/api/me').then(function (me) {
    var d = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var bar = document.createElement('div'); bar.className = 'topbar';
    bar.innerHTML = '<span>' + d + '</span><span class="who"><span>' + esc(me.name) + '</span><span class="avatar">' + esc(me.name.charAt(0)) + '</span></span>';
    main.insertBefore(bar, main.firstChild);
  }).catch(function () {});

  function addTools(id, csvName) {
    var c = $('#' + id); if (!c) return;
    var bar = document.createElement('div'); bar.className = 'tools';
    bar.innerHTML = '<input type="search" placeholder="Search…" aria-label="Search">' + (csvName ? '<button class="btn ghost" type="button">Export CSV</button>' : '');
    c.parentNode.insertBefore(bar, c);
    var inp = $('input', bar);
    function apply() {
      var q = inp.value.toLowerCase();
      $$('tr', c).forEach(function (tr) { if ($('td', tr)) tr.style.display = tr.textContent.toLowerCase().indexOf(q) > -1 ? '' : 'none'; });
    }
    inp.oninput = apply; watch(c, apply);
    if (csvName) $('button', bar).onclick = function () {
      var rows = $$('tr', c).filter(function (tr) { return tr.style.display !== 'none'; }).map(function (tr) {
        return $$('th,td', tr).filter(function (x) { return !$('button', x) && !(x.tagName === 'TH' && !x.textContent.trim()); })
          .map(function (x) { return '"' + x.textContent.trim().replace(/"/g, '""') + '"'; }).join(',');
      });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv' }));
      a.download = csvName; a.click();
    };
  }

  if (role === 'citizen') {
    stats('#dash-stats');
    addTools('prop-table'); addTools('rec-table');
    var hero1 = function () {
      Promise.all([get('/api/citizen/properties'), get('/api/me')]).then(function (r) {
        var ps = r[0], me = r[1], tot = 0, paid = 0, due = 0;
        ps.forEach(function (p) { tot += p.tax; if (p.status === 'Paid') paid += p.tax; else due += p.tax; });
        var pct = tot ? Math.round(paid / tot * 100) : 0, C = 314.16;
        var h = new Date().getHours(), g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
        var box = $('#hero-card');
        if (!box) { box = document.createElement('div'); box.id = 'hero-card'; box.className = 'hero-card'; $('#dash-stats').parentNode.insertBefore(box, $('#dash-stats')); }
        var wl = $('#welcome'); if (wl) wl.style.display = 'none';
        box.innerHTML = '<div class="ring"><svg width="120" height="120" viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '"/></svg><b>' + pct + '%</b></div>' +
          '<div class="hc-text"><h3>' + g + ', ' + esc(me.name.split(' ')[0]) + '</h3><p>' + (due > 0 ? inr(due) + ' is due on your properties.' : 'All your house tax is paid. Thank you!') + '</p>' +
          (due > 0 ? '<button class="btn alt" type="button" id="hcPay">Pay now</button>' : '') + '</div>';
        setTimeout(function () { var fg = $('.fg', box); if (fg) fg.style.strokeDashoffset = C * (1 - pct / 100); }, 60);
        var pb = $('#hcPay'); if (pb) pb.onclick = function () { var t = $('.side [data-tab="pay"]'); if (t) t.click(); };
      }).catch(function () {});
    };
    hero1(); watch($('#dash-stats'), hero1);
  } else {
    stats('#ov-stats');
    addTools('prop-table', 'properties.csv'); addTools('pay-table', 'payments.csv');
    var charts = function () {
      Promise.all([get('/api/admin/properties'), get('/api/admin/payments')]).then(function (r) {
        var ps = r[0], pays = r[1], tot = 0, col = 0, types = {};
        ps.forEach(function (p) {
          tot += p.tax; var t = types[p.type] = types[p.type] || { c: 0, t: 0 };
          t.t += p.tax; if (p.status === 'Paid') { col += p.tax; t.c += p.tax; }
        });
        var C = 251.33, cp = tot ? col / tot : 0;
        var box = $('#charts');
        if (!box) { box = document.createElement('div'); box.id = 'charts'; box.className = 'charts'; $('#ov-stats').insertAdjacentElement('afterend', box); }
        var bars = Object.keys(types).map(function (k) {
          var t = types[k], w = t.t ? Math.round(t.c / t.t * 100) : 0;
          return '<div class="row"><div class="top"><span>' + esc(k) + '</span><span>' + inr(t.c) + ' / ' + inr(t.t) + '</span></div><div class="track"><i data-w="' + w + '"></i></div></div>';
        }).join('') || '<p>No properties yet.</p>';
        var recent = pays.slice(0, 5).map(function (x) {
          return '<div class="item"><span>' + esc(x.owner) + ' · ' + esc(x.pid) + '</span><b>' + inr(x.amt) + '</b></div>';
        }).join('') || '<p>No payments yet.</p>';
        box.innerHTML =
          '<div class="card"><h3>Collection status</h3><div class="donut"><svg width="130" height="130" viewBox="0 0 100 100">' +
          '<circle cx="50" cy="50" r="40" style="stroke:var(--line)"/>' +
          '<circle cx="50" cy="50" r="40" style="stroke:#f2a516" stroke-dasharray="' + (C * (1 - cp)) + ' ' + C + '" stroke-dashoffset="' + (-C * cp) + '"/>' +
          '<circle cx="50" cy="50" r="40" style="stroke:var(--green)" stroke-dasharray="' + (C * cp) + ' ' + C + '"/></svg>' +
          '<div class="legend"><div><i style="background:var(--green)"></i>Collected · ' + inr(col) + '</div><div><i style="background:#f2a516"></i>Outstanding · ' + inr(tot - col) + '</div><div><b>' + Math.round(cp * 100) + '%</b>&nbsp;collected</div></div></div></div>' +
          '<div class="card bars"><h3>By property type</h3>' + bars + '</div>' +
          '<div class="card recent"><h3>Latest payments</h3>' + recent + '</div>';
        setTimeout(function () { $$('.track i', box).forEach(function (i) { i.style.width = i.dataset.w + '%'; }); }, 60);
      }).catch(function () {});
    };
    charts(); watch($('#ov-stats'), charts);
  }
})();