'use strict';

(function () {
  var DATA_URL = 'data/snapshot.json';
  var CACHE_KEY = 'sg.snapshot.v1';
  var ROUTES = ['home', 'week', 'archive', 'how'];
  var TITLES = { home: 'დღის ათეული', week: 'კვირის ოცეული', archive: 'არქივი', how: 'როგორ ითვლება ქულა' };
  var MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
  var COPY = {
    weekSub: 'ამ კვირის ოცი რჩეული',
    prevDays: 'წინა დღეები',
    catalog: 'საგანძურის კატალოგი',
    searchPlaceholder: 'ძებნა სათაურით ან არხით',
    emptyDay: 'დღეს საგანძური არ მოიძებნა — ხვალ ხელახლა ვცდილობთ.',
    emptyWeek: 'ამ კვირას რჩეული ჯერ არ არის.',
    emptySearch: 'ვერაფერი მოიძებნა.',
    why: 'რატომ ეს ვიდეო?',
    score: 'ხარისხის ქულა',
    watch: 'უყურე აქ',
    watchOut: 'YouTube-ზე გახსნა',
    closeLabel: 'დახურვა',
    playLabel: 'ვიდეოს ჩართვა',
    all: 'ყველა',
    offline: 'ინტერნეტი არ არის — ნაჩვენებია ბოლოს შენახული ვერსია',
    stale: 'დღევანდელი განახლება ჯერ არ მოსულა — ნაჩვენებია ბოლო ათეული.',
    rest: 'დღის კიდევ ცხრა ვიდეო',
    restWeek: 'კვირის კიდევ ცხრამეტი ვიდეო',
    loading: 'იტვირთება…',
  };

  var state = {
    snapshot: null,
    index: new Map(),
    channels: new Map(),
    cats: new Map(),
    archive: { cat: 'all', q: '' }
  };

  function h(tag, props, kids) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') node.textContent = v;
        else if (k === 'className') node.className = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  var numFmt = new Intl.NumberFormat('ka-GE');
  function fmtNum(n) { return numFmt.format(Number(n) || 0); }

  function fmtDate(day) {
    var p = String(day).split('-').map(Number);
    if (p.length !== 3) return String(day);
    return p[0] + ' წლის ' + p[2] + ' ' + MONTHS[p[1] - 1];
  }

  function todayStr() {
    return new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
  }

  function tbilisiDay(iso) {
    return new Date(Date.parse(iso) + 4 * 3600000).toISOString().slice(0, 10);
  }

  function watchUrl(v) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id);
  }

  function channelTitle(v) {
    var c = state.channels.get(v.channelId);
    return (c && c.title) || v.channelTitle || '';
  }

  function categoryLabel(id) {
    return state.cats.get(id) || '';
  }

  function whyPair(v) {
    var whyId = 'why-' + v.id;
    var why = h('div', { className: 'card-why', id: whyId, hidden: true }, [
      h('p', { text: 'ხარისხის ქულა: ' + v.score + ' / 100' }),
      h('p', { text: 'მოწონების პროპორცია: ' + Math.round((v.ratioScore || 0) * 100) + '% (წონა 80%)' }),
      h('p', { text: 'სანდოობა: ' + Math.round((v.confidenceScore || 0) * 100) + '% (წონა 20%)' }),
      h('p', { className: 'muted', text: fmtNum(v.likes) + ' მოწონება · ' + fmtNum(v.views) + ' ნახვა' })
    ]);
    var whyBtn = h('button', {
      type: 'button', className: 'btn-ghost', 'aria-expanded': 'false', 'aria-controls': whyId,
      onclick: function () {
        var willOpen = why.hidden;
        why.hidden = !willOpen;
        this.setAttribute('aria-expanded', String(willOpen));
      }
    }, [COPY.why]);
    return { why: why, btn: whyBtn };
  }

  function svgPlay() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M8 5v14l11-7z');
    path.setAttribute('fill', 'currentColor');
    svg.appendChild(path);
    return svg;
  }

  function playOnClick(v) {
    return function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openPlayer(v);
    };
  }

  function playButton(v) {
    return h('button', {
      type: 'button', className: 'play-hit', 'aria-label': COPY.playLabel + ': ' + v.title,
      onclick: function () { openPlayer(v); }
    }, [
      h('span', { className: 'play-badge' }, [svgPlay()])
    ]);
  }

  function openPlayer(v) {
    var dlg = document.getElementById('player-dialog');
    if (!dlg) { window.open(watchUrl(v), '_blank', 'noopener'); return; }
    document.getElementById('player-title').textContent = v.title;
    document.getElementById('player-meta').textContent = channelTitle(v) + ' \u00b7 ' + COPY.score + ' ' + v.score;
    var out = document.getElementById('player-out');
    out.href = watchUrl(v);
    out.textContent = COPY.watchOut;
    var stage = document.getElementById('player-stage');
    stage.replaceChildren();
    var iframe = document.createElement('iframe');
    iframe.className = 'player-frame';
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&rel=0&playsinline=1&modestbranding=1';
    iframe.title = v.title;
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    stage.appendChild(iframe);
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    var closeBtn = document.getElementById('player-close');
    if (closeBtn) closeBtn.focus();
  }

  function closePlayer() {
    var dlg = document.getElementById('player-dialog');
    if (!dlg) return;
    var stage = document.getElementById('player-stage');
    if (stage) stage.replaceChildren();
    if (dlg.open && typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  function initPlayer() {
    var dlg = document.getElementById('player-dialog');
    if (!dlg) return;
    var closeBtn = document.getElementById('player-close');
    if (closeBtn) {
      closeBtn.textContent = COPY.closeLabel;
      closeBtn.addEventListener('click', closePlayer);
    }
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closePlayer(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closePlayer(); });
    dlg.addEventListener('close', function () {
      var stage = document.getElementById('player-stage');
      if (stage) stage.replaceChildren();
    });
  }

  function heroCard(v) {
    var pair = whyPair(v);
    return h('article', { className: 'card-hero' }, [
      h('div', { className: 'hero-media' }, [
        h('img', { className: 'hero-img', src: 'img/thumbs/' + encodeURIComponent(v.id) + '.jpg', alt: '', width: '480', height: '360', loading: 'eager', decoding: 'async' }),
        h('span', { className: 'hero-no', text: '\u2116' + '1' }),
        playButton(v)
      ]),
      h('div', { className: 'hero-body' }, [
        h('p', { className: 'hero-kicker', text: categoryLabel(v.category) + ' \u00b7 ' + channelTitle(v) }),
        h('h2', { className: 'hero-title' }, [
          h('a', { href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: v.title, onclick: playOnClick(v) })
        ]),
        h('div', { className: 'hero-meta' }, [
          h('span', { className: 'score-badge', text: COPY.score + ' ' + v.score }),
          pair.btn,
          h('a', { className: 'btn-primary', href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: COPY.watch, onclick: playOnClick(v) })
        ]),
        pair.why
      ])
    ]);
  }

  function miniCard(v, rank) {
    var pair = whyPair(v);
    return h('article', { className: 'card-mini' }, [
      h('div', { className: 'mini-media' }, [
        h('span', { className: 'mini-no', text: '\u2116' + rank }),
        h('img', { className: 'mini-img', src: 'img/thumbs/' + encodeURIComponent(v.id) + '.jpg', alt: '', width: '480', height: '360', loading: 'lazy', decoding: 'async' }),
        playButton(v)
      ]),
      h('div', { className: 'mini-body' }, [
        h('p', { className: 'mini-kicker', text: categoryLabel(v.category) }),
        h('h3', { className: 'mini-title' }, [
          h('a', { href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: v.title, onclick: playOnClick(v) })
        ]),
        h('p', { className: 'card-channel', text: channelTitle(v) }),
        h('div', { className: 'mini-row' }, [
          h('span', { className: 'score-badge', text: COPY.score + ' ' + v.score }),
          pair.btn
        ]),
        pair.why,
        h('a', { className: 'btn-primary', href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: COPY.watch, onclick: playOnClick(v) })
      ])
    ]);
  }

  function renderPicks(root, key, subText, ids) {
    root.replaceChildren();
    root.appendChild(h('h1', { className: 'view-title', text: TITLES[key] }));
    root.appendChild(h('p', { className: 'view-sub', text: subText }));
    var vids = (ids || []).map(function (id) { return state.index.get(id); }).filter(Boolean);
    if (!vids.length) {
      root.appendChild(h('p', { className: 'empty', text: key === 'home' ? COPY.emptyDay : COPY.emptyWeek }));
      return;
    }
    root.appendChild(heroCard(vids[0]));
    if (vids.length > 1) {
      root.appendChild(h('h2', { className: 'section-title', text: key === 'home' ? COPY.rest : COPY.restWeek }));
      var grid = h('div', { className: 'grid' });
      vids.slice(1).forEach(function (v, i) { grid.appendChild(miniCard(v, i + 2)); });
      root.appendChild(grid);
    }
  }

  function renderHome() {
    var root = document.getElementById('view-home');
    var days = state.snapshot.days || [];
    var day = days.length ? days[days.length - 1] : null;
    if (!day) { renderPicks(root, 'home', '', []); return; }
    renderPicks(root, 'home', fmtDate(day.date), day.videoIds);
    if (day.date !== todayStr()) root.insertBefore(h('p', { className: 'notice', text: COPY.stale }), root.children[2]);
  }

  function renderWeek() {
    var root = document.getElementById('view-week');
    var weeks = state.snapshot.weeks || [];
    var week = weeks.length ? weeks[weeks.length - 1] : null;
    if (!week) { renderPicks(root, 'week', '', []); return; }
    renderPicks(root, 'week', COPY.weekSub + ' \u00b7 ' + fmtDate(week.weekStart), week.videoIds);
  }

  function catalogRows() {
    var q = state.archive.q.trim().toLowerCase();
    var cat = state.archive.cat;
    return (state.snapshot.videos || [])
      .filter(function (v) { return v.isGem; })
      .filter(function (v) { return cat === 'all' || v.category === cat; })
      .filter(function (v) { return !q || (v.title + ' ' + channelTitle(v)).toLowerCase().indexOf(q) !== -1; })
      .sort(function (a, b) { return (b.score - a.score) || (b.likes - a.likes); });
  }

  function renderCatalogList(box) {
    box.replaceChildren();
    var rows = catalogRows();
    if (!rows.length) { box.appendChild(h('p', { className: 'empty', text: COPY.emptySearch })); return; }
    var list = h('ol', { className: 'catalog-list' });
    rows.forEach(function (v) {
      list.appendChild(h('li', { className: 'catalog-row' }, [
        h('span', { className: 'score-badge', text: String(v.score), title: COPY.score + ' ' + v.score, 'aria-label': COPY.score + ' ' + v.score }),
        h('span', { className: 'catalog-main' }, [
          h('a', { className: 'catalog-title', href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: v.title, onclick: playOnClick(v) }),
          h('span', { className: 'catalog-meta', text: channelTitle(v) + ' · ' + categoryLabel(v.category) })
        ])
      ]));
    });
    box.appendChild(list);
  }

  function renderArchive() {
    var root = document.getElementById('view-archive');
    root.replaceChildren();
    root.appendChild(h('h1', { className: 'view-title', text: TITLES.archive }));

    var days = (state.snapshot.days || []).slice().reverse();
    if (days.length) {
      root.appendChild(h('h2', { className: 'section-title', text: COPY.prevDays }));
      var wrap = h('div', { className: 'days' });
      days.forEach(function (d) {
        var det = h('details', { className: 'day' }, [
          h('summary', { text: fmtDate(d.date) + ' · ' + (d.videoIds || []).length })
        ]);
        var ol = h('ol', { className: 'day-list' });
        (d.videoIds || []).map(function (id) { return state.index.get(id); }).filter(Boolean).forEach(function (v) {
          ol.appendChild(h('li', {}, [
            h('a', { href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: v.title, onclick: playOnClick(v) }),
            h('span', { className: 'muted', text: ' — ' + channelTitle(v) + ' · ' + v.score })
          ]));
        });
        det.appendChild(ol);
        wrap.appendChild(det);
      });
      root.appendChild(wrap);
    }

    root.appendChild(h('h2', { className: 'section-title', text: COPY.catalog }));
    var chips = h('div', { className: 'chips', role: 'group', 'aria-label': 'თემა' });
    var listBox = h('div', { className: 'catalog-box' });
    var defs = [['all', COPY.all]].concat(Array.from(state.cats.entries()));
    defs.forEach(function (pair) {
      chips.appendChild(h('button', {
        type: 'button', className: 'chip-btn', 'aria-pressed': String(state.archive.cat === pair[0]), text: pair[1],
        onclick: function () {
          state.archive.cat = pair[0];
          Array.prototype.forEach.call(chips.querySelectorAll('.chip-btn'), function (b) {
            b.setAttribute('aria-pressed', String(b === this));
          }, this);
          renderCatalogList(listBox);
        }
      }));
    });
    var search = h('input', {
      type: 'search', className: 'search-input', placeholder: COPY.searchPlaceholder,
      'aria-label': COPY.searchPlaceholder, value: state.archive.q,
      oninput: function () { state.archive.q = this.value; renderCatalogList(listBox); }
    });
    root.appendChild(chips);
    root.appendChild(search);
    root.appendChild(listBox);
    renderCatalogList(listBox);
  }

  function p(text, cls) { return h('p', { className: cls || '', text: text }); }
  function li(text) { return h('li', { text: text }); }

  function renderHow() {
    var root = document.getElementById('view-how');
    root.replaceChildren();
    root.appendChild(h('h1', { className: 'view-title', text: TITLES.how }));
    root.appendChild(p('საგანძური არ ითვალისწინებს არც გამომწერების რაოდენობას, არც რეკლამას და არც შენს ისტორიას. მხოლოდ ერთი კითხვა გვაინტერესებს: ამ ვიდეოს მაყურებელმა მართლა დააფასა ის?', 'lead'));
    root.appendChild(h('h2', { className: 'section-title', text: 'ხარისხის ქულა' }));
    root.appendChild(p('ქულა 0-დან 100-მდეა და ორი ნაწილისგან შედგება.', 'how-block'));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('მოწონების პროპორცია (80%) — მოწონებების რაოდენობა ნახვებთან შეფარდებით. 8% და მეტი უკვე მაქსიმალური ქულაა.'),
      li('სანდოობა (20%) — რაც მეტი ადამიანი მოიწონებს ვიდეოს, მით ნაკლებად შემთხვევითია მისი პროპორცია. 500 მოწონება მაქსიმუმს აძლევს.')
    ]));
    root.appendChild(p('პატარა ციფრები არ გვატყუებს: სანამ ვიდეო 500 ნახვას გადააჭარბებს, ქულა ნელა იზრდება — საწყისი 2%-იანი ვარაუდიდან.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'ვინ ხვდება საგანძურში' }));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('ვიდეოს 50 000-ზე ნაკლები ან ტოლი ნახვა აქვს, ან არხს — 50 000-ზე ნაკლები ან ტოლი გამომწერი'),
      li('ვიდეოს მინიმუმ 20 მოწონება და მინიმუმ 300 ნახვა აქვს'),
      li('გამოქვეყნებულია მინიმუმ 3 დღის წინ'),
      li('ეს არ არის Shorts')
    ]));
    root.appendChild(h('h2', { className: 'section-title', text: 'როგორ ნაწილდება' }));
    root.appendChild(p('ყოველ დღეს ირჩევა ათი საუკეთესო ვიდეო — ერთი არხიდან მაქსიმუმ ერთი. ნაჩვენები ვიდეო 60 დღის განმავლობაში აღარ ბრუნდება ათეულში. ორშაბათს ირჩევა კვირის ოცი რჩეული. კვირის ოცეულში ვიდეო 14 დღის განმავლობაში აღარ მეორდება.', 'how-block'));
    root.appendChild(p('არქივი ინახავს ყველა დღის ათეულსა და კვირის ოცეულს.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'სად ვუყუროთ' }));
    root.appendChild(p('ვიდეო იხსნება აქ, ჩაშენებული YouTube-ის პლეერით — ის იტვირთება მხოლოდ თქვენი დაჭერის შემდეგ.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'რატომ არა ნახვები?' }));
    root.appendChild(p('მილიონი ნახვა არ ნიშნავს, რომ ვიდეო კარგია — ის მხოლოდ იმას ნიშნავს, რომ ბევრმა ნახა. ჩვენ ვეძებთ მათ, ვინც ცოტამ იცის, მაგრამ ძალიან შეაფასა.', 'how-block'));
    root.appendChild(p('განახლდა: ' + fmtDate(state.snapshot.generatedAt ? tbilisiDay(state.snapshot.generatedAt) : todayStr()), 'muted'));
    root.appendChild(p('კატალოგი დღეში ერთხელ ახლდება. მონაცემები — საჯარო YouTube-ის არხების RSS-დან.', 'muted'));
  }

  function currentRoute() {
    var r = location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
    return ROUTES.indexOf(r) === -1 ? 'home' : r;
  }

  function showRoute() {
    var route = currentRoute();
    ROUTES.forEach(function (r) { document.getElementById('view-' + r).hidden = r !== route; });
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar a'), function (a) {
      if (a.getAttribute('data-route') === route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (route === 'home') renderHome();
    else if (route === 'week') renderWeek();
    else if (route === 'archive') renderArchive();
    else renderHow();
    document.title = TITLES[route] + ' — საგანძური';
    window.scrollTo(0, 0);
  }

  function hydrate(snap) {
    state.snapshot = snap;
    state.index = new Map((snap.videos || []).map(function (v) { return [v.id, v]; }));
    state.channels = new Map((snap.channels || []).map(function (c) { return [c.id, c]; }));
    state.cats = new Map((snap.categories || []).map(function (c) { return [c.id, c.label]; }));
  }

  function showToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () { t.classList.remove('show'); }, 6000);
  }

  async function load() {
    var offline = false;
    var snap = null;
    var homeView = document.getElementById('view-home');
    if (homeView && !homeView.childNodes.length) homeView.appendChild(h('p', { className: 'empty', text: COPY.loading }));
    try {
      var res = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      snap = await res.json();
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(snap)); } catch (e) {}
    } catch (err) {
      offline = true;
      try { snap = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { snap = null; }
    }
    if (!snap) snap = { videos: [], days: [], weeks: [], channels: [], categories: [] };
    initPlayer();
    hydrate(snap);
    showRoute();
    if (offline) showToast(COPY.offline);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  window.addEventListener('hashchange', function () {
    if (location.hash && location.hash.indexOf('#/') !== 0) return;
    showRoute();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
