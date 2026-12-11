(function () {
  var KEY = 'gramtax-theme', root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(t) { try { localStorage.setItem(KEY, t); } catch (e) {} }

  var start = saved() || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.setAttribute('data-theme', start);

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'css/extras.css';
  document.head.appendChild(css);

  document.addEventListener('DOMContentLoaded', function () {
    var s = document.createElement('script');
    s.src = 'js/extras.js';
    document.body.appendChild(s);

    var b = document.createElement('button');
    b.id = 'themeBtn';
    b.type = 'button';
    function paint() {
      var dark = root.getAttribute('data-theme') === 'dark';
      b.textContent = dark ? '☀ Light mode' : '☾ Dark mode';
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }
    b.onclick = function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      store(next);
      paint();
    };
    paint();
    document.body.appendChild(b);
  });
})();