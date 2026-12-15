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
    emptyDay: 'დღეს საგანძური ვერ მოიძებნა — ხვალ ხელახლა ვცდით.',
    emptyWeek: 'ამ კვირაში რჩეული ჯერ არ არის.',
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
    bandAll: 'ყველა დიაპაზონი',
    bandPrefix: 'დიაპაზონი: ',
    bandFilterLabel: 'ნახვების დიაპაზონი',
    datePrefix: 'გამოქვეყნდა: ',
    pubPrefix: 'გამოქვეყნებულია: ',
    polTag: 'პოლიტიკა',
    polHide: 'პოლიტიკის დამალვა',
    polShow: 'პოლიტიკის ჩვენება',
    polHidden: 'დამალულია პოლიტიკური ვიდეო: ',
  };

  var BANDS = { s: '10 ათასამდე', m: '10–50 ათასი', l: '50–200 ათასი', xl: '200 ათასზე მეტი' };
  function bandOf(views) {
    var n = Number(views) || 0;
    if (n < 10000) return 's';
    if (n < 50000) return 'm';
    if (n <= 200000) return 'l';
    return 'xl';
  }
  function bandLabel(views) { return BANDS[bandOf(views)]; }
  function fmtAgo(iso) {
    var days = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86400000));
    if (days < 1) return 'დღეს';
    if (days < 30) return days + ' დღის წინ';
    if (days < 365) return Math.max(1, Math.round(days / 30)) + ' თვის წინ';
    return Math.max(1, Math.round(days / 365)) + ' წლის წინ';
  }

  var state = {
    snapshot: null,
    index: new Map(),
    channels: new Map(),
    cats: new Map(),
    archive: { cat: 'all', band: 'all', q: '' },
    politics: false
  };
  try { state.politics = localStorage.getItem('sg.nopolitics') === '1'; } catch (e) {}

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

  function whyPair(v, prefix) {
    var whyId = 'why-' + prefix + '-' + v.id;
    var why = h('div', { className: 'card-why', id: whyId, hidden: true }, [
      h('p', { text: 'ხარისხის ქულა: ' + v.score + ' / 100' }),
      h('p', { text: 'პროპორციის ქულა: ' + Math.round((v.ratioScore || 0) * 100) + ' / 100 (წონა 80%)' }),
      h('p', { text: 'სანდოობის ქულა: ' + Math.round((v.confidenceScore || 0) * 100) + ' / 100 (წონა 20%)' }),
      h('p', { text: COPY.bandPrefix + bandLabel(v.views) }),
      h('p', { text: COPY.pubPrefix + fmtDate(tbilisiDay(v.published)) + ' (' + fmtAgo(v.published) + ')' }),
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

  var lastFocus = null;

  function openPlayer(v) {
    var dlg = document.getElementById('player-dialog');
    if (!dlg) { window.open(watchUrl(v), '_blank', 'noopener'); return; }
    lastFocus = document.activeElement;
    document.getElementById('player-title').textContent = v.title;
    document.getElementById('player-meta').textContent = channelTitle(v) + ' \u00b7 ' + COPY.score + ' ' + v.score + ' \u00b7 ' + bandLabel(v.views);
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
    if (lastFocus && typeof lastFocus.focus === 'function' && lastFocus.isConnected) {
      lastFocus.focus();
    }
    lastFocus = null;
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

  function heroCard(v, prefix) {
    var pair = whyPair(v, prefix);
    return h('article', { className: 'card-hero' }, [
      h('div', { className: 'hero-media' }, [
        h('img', { className: 'hero-img', src: 'img/thumbs/' + encodeURIComponent(v.id) + '.jpg', alt: '', width: '480', height: '360', loading: 'eager', decoding: 'async' }),
        h('span', { className: 'hero-no', text: '\u2116' + '1' }),
        playButton(v)
      ]),
      h('div', { className: 'hero-body' }, [
        h('p', { className: 'hero-kicker', text: categoryLabel(v.category) + ' \u00b7 ' + channelTitle(v) }),
        h('p', { className: 'card-date', text: COPY.datePrefix + fmtAgo(v.published) }),
        h('h2', { className: 'hero-title' }, [
          h('a', { href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: v.title, onclick: playOnClick(v) })
        ]),
        h('div', { className: 'hero-meta' }, [
          h('span', { className: 'score-badge', text: COPY.score + ' ' + v.score }),
          h('span', { className: 'band-tag', text: bandLabel(v.views) }),
          v.isPolitics ? h('span', { className: 'band-tag politics-tag', text: COPY.polTag }) : null,
          pair.btn,
          h('a', { className: 'btn-primary', href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: COPY.watch, onclick: playOnClick(v) })
        ]),
        pair.why
      ])
    ]);
  }

  function miniCard(v, rank, prefix) {
    var pair = whyPair(v, prefix);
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
        h('p', { className: 'card-date', text: COPY.datePrefix + fmtAgo(v.published) }),
        h('div', { className: 'mini-row' }, [
          h('span', { className: 'score-badge', text: COPY.score + ' ' + v.score }),
          h('span', { className: 'band-tag', text: bandLabel(v.views) }),
          v.isPolitics ? h('span', { className: 'band-tag politics-tag', text: COPY.polTag }) : null,
          pair.btn
        ]),
        pair.why,
        h('a', { className: 'btn-primary', href: watchUrl(v), target: '_blank', rel: 'noopener noreferrer', text: COPY.watch, onclick: playOnClick(v) })
      ])
    ]);
  }

  function politicsBar(hiddenCount) {
    var bar = h('div', { className: 'politics-bar' });
    bar.appendChild(h('button', {
      type: 'button', className: 'chip-btn politics-toggle', 'aria-pressed': String(state.politics),
      text: state.politics ? COPY.polShow : COPY.polHide,
      onclick: function () { setPolitics(!state.politics); }
    }));
    if (state.politics) bar.appendChild(h('span', { className: 'politics-note', text: COPY.polHidden + hiddenCount }));
    return bar;
  }

  function setPolitics(on) {
    state.politics = !!on;
    try { localStorage.setItem('sg.nopolitics', state.politics ? '1' : '0'); } catch (e) {}
    if (currentRoute() === 'archive') renderArchive();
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
    root.appendChild(heroCard(vids[0], key));
    if (vids.length > 1) {
      root.appendChild(h('h2', { className: 'section-title', text: key === 'home' ? COPY.rest : COPY.restWeek }));
      var grid = h('div', { className: 'grid' });
      vids.slice(1).forEach(function (v, i) { grid.appendChild(miniCard(v, i + 2, key)); });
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
    var band = state.archive.band;
    var hidePol = state.politics;
    return (state.snapshot.videos || [])
      .filter(function (v) {
        if (!v.isGem) return false;
        if (hidePol && v.isPolitics) return false;
        if (cat !== 'all' && v.category !== cat) return false;
        if (band !== 'all' && bandOf(v.views) !== band) return false;
        if (q && (v.title + ' ' + channelTitle(v)).toLowerCase().indexOf(q) === -1) return false;
        return true;
      })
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
          h('span', { className: 'catalog-meta', text: channelTitle(v) + ' · ' + categoryLabel(v.category) + ' · ' + bandLabel(v.views) + ' · ' + fmtAgo(v.published) + (v.isPolitics ? ' · ' + COPY.polTag : '') })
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
        var dayVids = (d.videoIds || []).map(function (id) { return state.index.get(id); }).filter(Boolean);
        if (state.politics) dayVids = dayVids.filter(function (v) { return !v.isPolitics; });
        var det = h('details', { className: 'day' }, [
          h('summary', { text: fmtDate(d.date) + ' · ' + dayVids.length })
        ]);
        var ol = h('ol', { className: 'day-list' });
        dayVids.forEach(function (v) {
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
    var polGems = (state.snapshot.videos || []).filter(function (v) { return v.isGem && v.isPolitics; }).length;
    root.appendChild(politicsBar(polGems));
    var search = h('input', {
      type: 'search', className: 'search-input', placeholder: COPY.searchPlaceholder,
      'aria-label': COPY.searchPlaceholder, value: state.archive.q,
      oninput: function () { state.archive.q = this.value; renderCatalogList(listBox); }
    });
    root.appendChild(search);
    var listBox = h('div', { className: 'catalog-box' });
    var chips = h('div', { className: 'chips', role: 'group', 'aria-label': 'თემა' });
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
    var bandChips = h('div', { className: 'chips', role: 'group', 'aria-label': COPY.bandFilterLabel });
    var bandDefs = [['all', COPY.bandAll], ['s', BANDS.s], ['m', BANDS.m], ['l', BANDS.l], ['xl', BANDS.xl]];
    bandDefs.forEach(function (pair) {
      bandChips.appendChild(h('button', {
        type: 'button', className: 'chip-btn', 'aria-pressed': String(state.archive.band === pair[0]), text: pair[1],
        onclick: function () {
          state.archive.band = pair[0];
          Array.prototype.forEach.call(bandChips.querySelectorAll('.chip-btn'), function (b) {
            b.setAttribute('aria-pressed', String(b === this));
          }, this);
          renderCatalogList(listBox);
        }
      }));
    });
    root.appendChild(h('p', { className: 'facet-label', text: 'თემა' }));
    root.appendChild(chips);
    root.appendChild(h('p', { className: 'facet-label', text: COPY.bandFilterLabel }));
    root.appendChild(bandChips);
    root.appendChild(listBox);
    renderCatalogList(listBox);
  }

  function p(text, cls) { return h('p', { className: cls || '', text: text }); }
  function li(text) { return h('li', { text: text }); }

  function renderHow() {
    var root = document.getElementById('view-how');
    root.replaceChildren();
    root.appendChild(h('h1', { className: 'view-title', text: TITLES.how }));
    root.appendChild(h('h2', { className: 'section-title', text: 'პროექტის შესახებ' }));
    root.appendChild(p('საგანძური ქართული იუთუბის კურირებულ არხებს თვალს ადევნებს და ყოველდღე იმ ვიდეოებს ირჩევს, რომლებიც მაყურებელმა ნამდვილად დააფასა — ნახვების რაოდენობის მიუხედავად. საიტზე არც რეკლამაა, არც რეგისტრაცია და არც ტრეკერი.', 'lead'));
    root.appendChild(p('იუთუბის ალგორითმი პოპულარობას მისდევს: პატარა არხის კარგი ვიდეო ადვილად იკარგება დიდი არხებისა და მასობრივი თემების ჩრდილში. საგანძურის მიზანია ეს დამალული ვიდეოები გამოაჩინოს — პატარა და დიდი არხების საუკეთესო ნამუშევრები ერთ სიაში მოაქციოს, რათა მაყურებელმა ღირსეული ვიდეო ადვილად იპოვოს.', 'how-block'));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('დღეს — დილის 6 საათზე (თბილისის დროით) ხელახლა შერჩეული ათი საუკეთესო ვიდეო.'),
      li('კვირა — ორშაბათობით შერჩეული ოცი რჩეული, განსხვავებული ვიდეოებისგან შემდგარი.'),
      li('არქივი — ყველა წინა დღისა და კვირის სია (ბოლო ათი წლის განმავლობაში).'),
      li('საგანძურის კატალოგი — მცირე და საშუალო არხების ვიდეოები თემისა და ნახვების დიაპაზონის ფილტრებითა და ძებნით.'),
      li('პოლიტიკის ფილტრი — არქივში პოლიტიკური ვიდეოების დამალვა ან ჩვენება.'),
      li('ჩაშენებული პლეერი — ვიდეო იხსნება ამავე გვერდზე; YouTube-ის პლეერი იტვირთება მხოლოდ დაჭერის შემდეგ.'),
      li('აპლიკაცია და RSS — საიტის აპლიკაციად დაყენება და ოფლაინ რეჟიმში წაკითხვაც შეგიძლიათ; დღის ათეული RSS-ითაც ვრცელდება.')
    ]));
    root.appendChild(h('h2', { className: 'section-title', text: 'ხარისხის ქულა' }));
    root.appendChild(p('ქულა არ ითვალისწინებს არც გამომწერების რაოდენობას, არც რეკლამას და არც თქვენს ისტორიას. მხოლოდ ერთი კითხვა გვაინტერესებს: რამდენად დააფასა მაყურებელმა ეს ვიდეო?', 'lead'));
    root.appendChild(p('ქულა 0-დან 100-მდეა და ორი ნაწილისგან შედგება.', 'how-block'));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('მოწონების წილი (წონა 80%) — დაგლუვებული პროპორცია: (მოწონება + 10) ÷ (ნახვა + 500). 8% და მეტი დაგლუვებული პროპორცია მაქსიმალურ ქულას იღებს.'),
      li('სანდოობა (წონა 20%) — რაც მეტი ადამიანი მოიწონებს ვიდეოს, მით ნაკლებად შემთხვევითია მისი პროპორცია. 500 მოწონება მაქსიმუმს იძლევა.')
    ]));
    root.appendChild(p('მცირე რიცხვები არ გვატყუებს: ფორმულას პირობითად ემატება 10 მოწონება და 500 ნახვა (2%-იანი საწყისი ვარაუდი), ამიტომ 500 ნახვამდე ქულა ნელა იზრდება.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'რა ხვდება საგანძურში' }));
    root.appendChild(p('ეს არის არქივის კატალოგის — „საგანძურის“ — პირობები. დღის ათეული და კვირის ოცეული უფრო ფართო წრიდან ირჩევა (იხ. ქვემოთ).', 'how-block'));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('ვიდეოს 50 000 ან ნაკლები ნახვა აქვს, ან არხს — 50 000 ან ნაკლები გამომწერი'),
      li('ვიდეოს სულ მცირე 20 მოწონება და 300 ნახვა აქვს'),
      li('გამოქვეყნებულია სულ მცირე 3 დღის წინ'),
      li('არ არის Shorts-ფორმატის')
    ]));
    root.appendChild(h('h2', { className: 'section-title', text: 'რა ხვდება ათეულსა და ოცეულში' }));
    root.appendChild(h('ul', { className: 'how-list' }, [
      li('ვიდეოს სულ მცირე 50 მოწონება და 2 000 ნახვა აქვს'),
      li('გამოქვეყნებულია სულ მცირე 3 დღის წინ'),
      li('არ არის Shorts-ფორმატის'),
      li('არც პოლიტიკურია და არც აზარტული თამაშების თემატიკის'),
      li('ერთი არხიდან მაქსიმუმ ერთი ვიდეო — დღის ათეულშიც და კვირის ოცეულშიც')
    ]));
    root.appendChild(h('h2', { className: 'section-title', text: 'როგორ ნაწილდება' }));
    root.appendChild(p('ყოველდღე ირჩევა ათი საუკეთესო ვიდეო. ვიდეოები ერთმანეთს მხოლოდ თავისი ნახვების დიაპაზონში ეჯიბრება: 5 ადგილი — 10 ათასამდე ნახვის ვიდეოებს, 3 — 10–50 ათასს, 2 — 50–200 ათასს; 200 ათასზე მეტი ნახვის ვიდეოები დღის ათეულში არ ხვდება. თუ რომელიმე დიაპაზონში ვიდეოები არ ჰყოფნის, თავისუფალი ადგილი სხვა დიაპაზონების საუკეთესო ვიდეოს გადაეცემა.', 'how-block'));
    root.appendChild(p('ნაჩვენები ვიდეო ათეულში აღარ ბრუნდება: 10–50 ათასი ნახვის დიაპაზონში — 60 დღით, დანარჩენებში — 30 დღით.', 'how-block'));
    root.appendChild(p('ნუმერაცია დიაპაზონების მიხედვით მიდის: ჯერ მცირენახვიანი ვიდეოები (10 ათასამდე), შემდეგ 10–50 ათასი, ბოლოს 50–200 ათასი; დიაპაზონის შიგნით ვიდეოები ხარისხის ქულით ლაგდება.', 'how-block'));
    root.appendChild(p('ორშაბათს ირჩევა კვირის ოცი რჩეული: 8 — 10 ათასამდე, 6 — 10–50 ათასი, 4 — 50–200 ათასი და 2 — 200 ათასზე მეტი ნახვის ვიდეო. კვირის ოცეულში ვიდეო 14 დღის განმავლობაში აღარ მეორდება (არც იმავე პერიოდის დღის ათეულიდან).', 'how-block'));
    root.appendChild(p('თითოეულ დიაპაზონში უპირატესობა ახალ ვიდეოებს ენიჭება: ჯერ ბოლო 30 დღის ვიდეოებიდან ირჩევა, თუ არ ჰყოფნის — 90 დღის, შემდეგ 180 დღის, და მხოლოდ ამის მერე უფრო ძველებიდან. დარჩენილ ადგილებში ქულა წყვეტს.', 'how-block'));
    root.appendChild(p('არქივი ინახავს ყველა დღის ათეულსა და კვირის ოცეულს (ბოლო ათი წლის ჭრილში; ძველი ვერსიები გიტის ისტორიაში რჩება).', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'რატომ დიაპაზონებად?' }));
    root.appendChild(p('მასობრივ ვიდეოს ნაკლებად უწონებენ, ამიტომ ერთ საერთო სიაში პატარა ვიდეო ყოველთვის გაიმარჯვებდა. დიაპაზონებად შედარება ორივეს თანაბარ შანსს აძლევს: დამალულ საგანძურსაც და დიდი არხის საუკეთესო ვიდეოსაც.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'რატომ არის ძველი ვიდეოებიც?' }));
    root.appendChild(p('დღის ათეული ნიშნავს დღეს შერჩეულს და არა დღეს გამოქვეყნებულს. არხების უმეტესობა იშვიათად აქვეყნებს და RSS-ში ბოლო 15 ვიდეო ჩანს — ხშირად რამდენიმე თვის ან წლის. ამიტომ ჯერ ახლები ირჩევა, ხოლო როცა ახლები აღარ ჰყოფნის — ძველი საუკეთესოები.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'სად ვუყუროთ' }));
    root.appendChild(p('ვიდეო იხსნება აქ, ჩაშენებული YouTube-ის პლეერით — ის იტვირთება მხოლოდ თქვენი დაჭერის შემდეგ.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'პოლიტიკა და აზარტული თამაშები' }));
    root.appendChild(p('პოლიტიკური თემატიკის ვიდეოები ავტომატურად მოინიშნება „პოლიტიკა“ ნიშნით — სათაურისა და არხის სახელის სიტყვებით (მაგ., „არჩევნები“, „პარლამენტი“, „პოლიტიკა“) და რამდენიმე არხის სიით. წესები ღიად წერია რეპოში; შეცდომა შესაძლებელია, ამიტომ ეს ნიშანი მხოლოდ დამხმარეა.', 'how-block'));
    root.appendChild(p('პოლიტიკური ვიდეოები დღის ათეულსა და კვირის ოცეულში საერთოდ არ ხვდება — ამიტომ ფილტრის ღილაკი მხოლოდ არქივშია, კატალოგის თავში („პოლიტიკის დამალვა“ / „პოლიტიკის ჩვენება“). ღილაკი მალავს ან აბრუნებს მათ კატალოგის სიასა და ძებნაში; დამალვისას ჩანს დამალული ვიდეოების რაოდენობა. არჩევანი ბრაუზერშივე ინახება.', 'how-block'));
    root.appendChild(p('აზარტული თამაშებიც (კაზინო, სლოტები, ფსონები და მსგავსი) ავტომატურად გამოირიცხება დღის ათეულიდან და კვირის ოცეულიდან; წესები ღიად წერია რეპოში (data/gambling.json). არქივის კატალოგში ისინი რჩება.', 'how-block'));
    root.appendChild(h('h2', { className: 'section-title', text: 'რატომ არა ნახვები?' }));
    root.appendChild(p('ნახვების რაოდენობა არ ნიშნავს ხარისხს — ის მხოლოდ იმას ნიშნავს, რომ ბევრმა ნახა. ჩვენ ვაფასებთ იმას, რამდენად დააფასეს ვიდეო მაყურებლებმა, და თითოეულ დიაპაზონში საუკეთესოს ვარჩევთ.', 'how-block'));
    root.appendChild(p('განახლდა: ' + fmtDate(state.snapshot.generatedAt ? tbilisiDay(state.snapshot.generatedAt) : todayStr()), 'muted'));
    var nCh = (state.snapshot.channels || []).length || state.snapshot.channelCount || 0;
    root.appendChild(p('კატალოგი დღეში ერთხელ ახლდება (დილის 6 საათზე, თბილისის დროით). მონაცემები — ' + nCh + ' კურირებული ქართული არხის საჯარო RSS-დან.', 'muted'));
  }

  function currentRoute() {
    var r = location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
    return ROUTES.indexOf(r) === -1 ? 'home' : r;
  }

  function showRoute() {
    var route = currentRoute();
    ROUTES.forEach(function (r) { document.getElementById('view-' + r).hidden = r !== route; });
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar a, .nav-links a'), function (a) {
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

  function skeleton() {
    var box = h('div', { className: 'skel-wrap', role: 'status', 'aria-busy': 'true', 'aria-label': COPY.loading });
    box.appendChild(h('div', { className: 'skeleton skel-hero' }));
    var grid = h('div', { className: 'skel-grid' });
    for (var i = 0; i < 4; i++) grid.appendChild(h('div', { className: 'skeleton skel-card' }));
    box.appendChild(grid);
    return box;
  }

  async function load() {
    var offline = false;
    var snap = null;
    var homeView = document.getElementById('view-home');
    if (homeView && !homeView.childNodes.length) homeView.appendChild(skeleton());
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
