'use strict';

(function () {
  var KEY = 'sg.theme';
  var ORDER = ['system', 'dark', 'light'];
  var LABELS = { system: 'თემა: სისტემური', dark: 'თემა: ბნელი', light: 'თემა: ნათელი' };
  var mq = window.matchMedia('(prefers-color-scheme: dark)');

  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      return ORDER.indexOf(v) === -1 ? 'system' : v;
    } catch (e) { return 'system'; }
  }

  var mode = saved();

  function apply() {
    var resolved = mode === 'system' ? (mq.matches ? 'dark' : 'light') : mode;
    document.documentElement.setAttribute('data-theme', resolved);
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.textContent = LABELS[mode];
      btn.setAttribute('aria-label', LABELS[mode]);
    }
  }

  function init() {
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
        try { localStorage.setItem(KEY, mode); } catch (e) {}
        apply();
      });
    }
    apply();
  }

  if (mq.addEventListener) mq.addEventListener('change', function () { if (mode === 'system') apply(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
