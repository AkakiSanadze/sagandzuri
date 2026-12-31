import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function cssBlocks(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [];
  for (const chunk of src.split('}')) {
    const i = chunk.indexOf('{');
    if (i === -1) continue;
    blocks.push({ selector: chunk.slice(0, i).trim(), body: chunk.slice(i + 1) });
  }
  return blocks;
}
function toPx(token) {
  const m = String(token).trim().match(/^([\d.]+)(px|rem)$/i);
  if (!m) return NaN;
  return m[2].toLowerCase() === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
}
function fontSizePx(value) {
  const v = String(value).trim().toLowerCase();
  const max = v.match(/^max\(([^,]+),([^)]+)\)$/);
  if (max) return Math.max(toPx(max[1]), toPx(max[2]));
  return toPx(v);
}
const FIELD_SELECTOR = /(^|[\s,>])(input|textarea|select)\b/;

test('no form field renders below 16px (iOS auto-zoom guard)', () => {
  const offenders = [];
  for (const { selector, body } of cssBlocks(read('css/style.css'))) {
    if (!FIELD_SELECTOR.test(selector)) continue;
    const m = body.match(/font-size:\s*([^;}]+)/);
    if (!m) continue;
    const px = fontSizePx(m[1]);
    assert.ok(Number.isFinite(px), `unparseable font-size "${m[1].trim()}" in "${selector}"`);
    if (px < 16) offenders.push(`${selector} -> ${m[1].trim()} (${px}px)`);
  }
  assert.deepEqual(offenders, []);
});

test('.search-input declares an explicit >=16px font-size', () => {
  const ok = cssBlocks(read('css/style.css')).some(({ selector, body }) => {
    if (!/\.search-input\b/.test(selector)) return false;
    const m = body.match(/font-size:\s*([^;}]+)/);
    return !!m && fontSizePx(m[1]) >= 16;
  });
  assert.ok(ok, 'no >=16px font-size rule for .search-input');
});

test('theme colors: manifest matches index theme-color metas', () => {
  const idx = read('index.html');
  const manifest = JSON.parse(read('manifest.json'));
  const light = (idx.match(/<meta name="theme-color" content="(#[0-9a-fA-F]{6})" media="\(prefers-color-scheme: light\)">/) || [])[1];
  const dark = (idx.match(/<meta name="theme-color" content="(#[0-9a-fA-F]{6})" media="\(prefers-color-scheme: dark\)">/) || [])[1];
  assert.ok(light && dark, 'theme-color metas missing in index.html');
  assert.equal(manifest.theme_color, light);
  assert.equal(manifest.background_color, dark);
});

test('player: CSP allows the youtube-nocookie frame and dialog markup exists', () => {
  const html = read('index.html');
  const vercel = JSON.stringify(JSON.parse(read('vercel.json')));
  assert.ok(vercel.includes('frame-src https://www.youtube-nocookie.com'), 'CSP frame-src for youtube-nocookie missing');
  assert.ok(html.includes('id="player-dialog"'), 'player dialog missing');
  assert.ok(html.includes('id="player-stage"'), 'player stage missing');
  const app = read('js/app.js');
  assert.ok(app.includes('https://www.youtube-nocookie.com/embed/'), 'embed URL missing in app.js');
  assert.ok(app.includes('showModal()'), 'dialog showModal missing in app.js');
});

test('how page: method copy matches current numbers', () => {
  const app = read('js/app.js');
  for (const s of ['2 000 ნახვა', '50 მოწონება', '5 ადგილი — 10 ათასამდე', '8 ადგილი ეთმობა 10 ათასამდე', 'მეორედ არ მეორდება', 'ყველაზე დიდი ხნის წინ', 'მიმდინარე კვირის ოცეულს არ იმეორებს', 'მინიმუმ 3 დღიანი შესვენებით', '30 დღის', '(მოწონება + 10)', '(ნახვა + 500)']) {
    assert.ok(app.includes(s), 'missing method copy: ' + s);
  }
});

test('politics filter: UI strings and isPolitics wiring present', () => {
  const app = read('js/app.js');
  for (const s of ['პოლიტიკის დამალვა', 'პოლიტიკის ჩვენება', 'v.isPolitics', 'sg.nopolitics']) assert.ok(app.includes(s), 'missing: ' + s);
  assert.ok(app.includes('დღის ათეულსა და კვირის ოცეულში საერთოდ არ ხვდება'), 'how copy must say politics videos are never picked');
  assert.ok(app.includes('მხოლოდ არქივის კატალოგშია განთავსებული'), 'how copy must say the filter toggle lives only in the archive');
  assert.equal(app.includes('მალავს არქივსა და ძებნას'), false, 'how copy must not imply the toggle is on every page');
});

test('how page: about section explains the project purpose and capabilities', () => {
  const app = read('js/app.js');
  for (const s of ['პროექტის შესახებ', '„საგანძურის“ მიზანი სწორედ ასეთი დაფარული მარგალიტების აღმოჩენაა',
    'დღეს —', 'კვირა —', 'არქივი —', 'საგანძურის კატალოგი —', 'პოლიტიკის ფილტრი —',
    'ჩაშენებული პლეერი —', 'აპლიკაცია და RSS —']) {
    assert.ok(app.includes(s), 'missing about copy: ' + s);
  }
  const how = app.slice(app.indexOf('function renderHow('));
  assert.ok(how.indexOf('პროექტის შესახებ') < how.indexOf('ხარისხის ქულა'), 'about section must come before the score section');
});

test('how page: method copy says gambling videos are excluded from daily and weekly picks', () => {
  const app = read('js/app.js');
  assert.ok(app.includes('აზარტულ თამაშებთან'), 'how copy must say gambling videos are not picked');
});

test('css variables: every var(--*) in style.css is defined in tokens.css', () => {
  const tokens = read('css/tokens.css');
  const style = read('css/style.css');
  const defined = new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]));
  const used = [...new Set([...style.matchAll(/var\((--[a-z0-9-]+)/gi)].map((m) => m[1]))];
  const missing = used.filter((v) => !defined.has(v));
  assert.deepEqual(missing, []);
});

test('app.js: whyPair scopes id by view key and player restores focus on close', () => {
  const app = read('js/app.js');
  assert.ok(app.includes("'why-' + prefix + '-' + v.id"), 'whyId must include view prefix');
  assert.ok(app.includes('lastFocus'), 'openPlayer/closePlayer must track and restore focus');
});

test('app.js: politicsBar is rendered only in archive, not in renderPicks', () => {
  const app = read('js/app.js');
  const m = app.match(/function renderPicks\([\s\S]*?\n  \}/);
  assert.ok(m, 'renderPicks not found');
  assert.equal(m[0].includes('politicsBar('), false, 'renderPicks should not render politicsBar');
});

test('keyboard: themed focus-visible ring and reduced-motion guard exist', () => {
  const style = read('css/style.css');
  assert.ok(style.includes(':focus-visible'), 'style.css must theme :focus-visible');
  assert.ok(style.includes('prefers-reduced-motion'), 'style.css must guard prefers-reduced-motion');
});

test('desktop header nav: .nav-links exists with the same data-routes as the tabbar', () => {
  const idx = read('index.html');
  const app = read('js/app.js');
  assert.ok(idx.includes('class="nav-links"'), 'header nav missing');
  for (const r of ['home', 'week', 'archive', 'how']) {
    assert.ok((idx.match(new RegExp(`data-route="${r}"`, 'g')) || []).length >= 2, 'route missing in a nav: ' + r);
  }
  assert.ok(app.includes("'.tabbar a, .nav-links a'"), 'showRoute must mark aria-current in both navs');
});

test('archive: search input renders above the filter chips and day summaries keep a chevron', () => {
  const app = read('js/app.js');
  const style = read('css/style.css');
  const iSearch = app.indexOf('root.appendChild(search)');
  const iChips = app.indexOf('root.appendChild(chips)');
  assert.ok(iSearch !== -1 && iChips !== -1 && iSearch < iChips, 'search must be appended before chips');
  assert.equal((app.match(/var search = h\('input'/g) || []).length, 1, 'archive search input must be created once');
  assert.ok(style.includes('.day summary::after'), 'day summary needs a custom disclosure chevron');
});

test('loading state renders a skeleton, not a bare text paragraph', () => {
  const app = read('js/app.js');
  assert.ok(app.includes('function skeleton()'), 'skeleton builder missing');
  assert.ok(app.includes("className: 'skeleton skel-hero'"), 'skeleton hero missing');
});

test('offline: sw.js caches page.css, limits offline.html to navigations, and offline/404 sync tokens version', () => {
  const sw = read('sw.js');
  const off = read('offline.html');
  const p404 = read('404.html');
  const idx = read('index.html');
  assert.ok(sw.includes("'./css/page.css'"), 'sw.js SHELL must include ./css/page.css');
  assert.ok(sw.includes("req.mode === 'navigate'"), 'sw.js must only fall back to offline.html on navigate requests');
  assert.equal(off.includes('გახსოვს'), false, 'offline.html must not contain typo "გახსოვს"');
  const tokV = (idx.match(/css\/tokens\.css\?v=(\d+)/) || [])[1];
  assert.ok(off.includes('css/tokens.css?v=' + tokV), 'offline.html tokens.css version mismatch');
  assert.ok(p404.includes('css/tokens.css?v=' + tokV), '404.html tokens.css version mismatch');
});

test('app.js: hashchange before snapshot load is guarded', () => {
  const app = read('js/app.js');
  assert.match(app, /function showRoute\(\) \{\s*if \(!state\.snapshot\) return;/, 'showRoute must wait for snapshot before rendering');
});

test('app.js: snapshot shape is validated before caching and hydrating', () => {
  const app = read('js/app.js');
  assert.ok(app.includes('function validSnapshot('), 'validSnapshot guard is missing');
  assert.ok(app.includes('validSnapshot(fresh)'), 'fresh snapshot is not validated');
  assert.ok(app.includes('validSnapshot(cached)'), 'cached snapshot is not validated');
});

test('copy: no exact 06:00 refresh promise and offline page does not claim cached content', () => {
  const app = read('js/app.js');
  const off = read('offline.html');
  const llms = read('llms.txt');
  assert.equal(app.includes('დილის 6 საათზე'), false, 'app.js still promises 06:00 refresh');
  assert.equal(off.includes('ნაჩვენებია ბოლოს შენახული ვერსია'), false, 'offline.html claims cached content');
  assert.equal(llms.includes('06:00-06:45'), false, 'llms.txt still claims fixed 06:00-06:45 update');
});
