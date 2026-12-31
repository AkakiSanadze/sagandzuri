'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseFeed } = require('../lib/feed');
const { mergeSnapshot } = require('../lib/snapshot');
const { loadRules } = require('../lib/politics');
const { loadRules: loadGamblingRules } = require('../lib/gambling');
const { buildAgentExports } = require('../lib/export');

const ROOT = path.resolve(__dirname, '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const THUMBS_DIR = path.join(ROOT, 'img/thumbs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function fetchFeed(channelId) {
  const url = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + channelId;
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return parseFeed(await res.text());
    } catch (e) {
      lastErr = e;
      await sleep(attempt * 1500);
    }
  }
  return { failed: true, error: String(lastErr && lastErr.message) };
}

const THUMB_QUALITIES = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'];

async function downloadThumb(id) {
  const dest = path.join(THUMBS_DIR, id + '.jpg');
  if (fs.existsSync(dest)) return;
  let lastErr = null;
  for (const q of THUMB_QUALITIES) {
    try {
      const res = await fetch('https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/' + q + '.jpg', {
        headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) { lastErr = new Error(q + ' HTTP ' + res.status); continue; }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 6000) { lastErr = new Error(q + ' too small'); continue; }
      fs.writeFileSync(dest, buf);
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('no thumbnail');
}

function assertRefreshFeeds(total, failed) {
  if (total > 0 && failed >= total) {
    throw new Error('all feeds failed; refusing to update snapshot');
  }
}

function feedConcurrency(env) {
  const n = Number(env && env.FEED_CONCURRENCY);
  return Number.isInteger(n) && n >= 1 && n <= 32 ? n : 6;
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/channels.json'), 'utf8'));
  const prevPath = path.join(ROOT, 'data/snapshot.json');
  const prev = fs.existsSync(prevPath) ? JSON.parse(fs.readFileSync(prevPath, 'utf8')) : null;

  const feeds = new Map();
  let failed = 0;
  await mapLimit(cfg.channels, feedConcurrency(process.env), async (ch) => {
    const feed = await fetchFeed(ch.id);
    if (feed.failed) {
      failed++;
      console.warn('FEED_FAIL', ch.id, ch.title, feed.error);
      return;
    }
    feeds.set(ch.id, feed);
  });

  assertRefreshFeeds(cfg.channels.length, failed);

  const nowIso = new Date().toISOString();
  const snap = mergeSnapshot(prev, feeds, cfg, nowIso, loadRules(), loadGamblingRules());

  const referenced = new Set();
  snap.days.slice(-30).forEach((d) => d.videoIds.forEach((id) => referenced.add(id)));
  snap.weeks.slice(-1).forEach((w) => w.videoIds.forEach((id) => referenced.add(id)));
  if (!fs.existsSync(THUMBS_DIR)) fs.mkdirSync(THUMBS_DIR, { recursive: true });
  if (process.env.REFRESH_THUMBS === '1') {
    for (const id of referenced) {
      const f = path.join(THUMBS_DIR, id + '.jpg');
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
  await mapLimit([...referenced], 6, async (id) => {
    try { await downloadThumb(id); } catch (e) { console.warn('THUMB_FAIL', id, e.message); }
  });
  for (const f of fs.readdirSync(THUMBS_DIR)) {
    if (!f.endsWith('.jpg')) continue;
    if (!referenced.has(f.slice(0, -4))) fs.unlinkSync(path.join(THUMBS_DIR, f));
  }

  fs.writeFileSync(prevPath, JSON.stringify(snap, null, 1) + '\n');
  const exportsData = buildAgentExports(snap);
  fs.writeFileSync(path.join(ROOT, 'data', 'today.json'), JSON.stringify(exportsData.today, null, 1) + '\n');
  fs.writeFileSync(path.join(ROOT, 'data', 'week.json'), JSON.stringify(exportsData.week, null, 1) + '\n');
  fs.writeFileSync(path.join(ROOT, 'feed.xml'), exportsData.rss);
  const today = snap.days[snap.days.length - 1] || null;
  const week = snap.weeks[snap.weeks.length - 1] || null;
  console.log(JSON.stringify({
    generatedAt: snap.generatedAt,
    videos: snap.videos.length,
    gems: snap.videos.filter((v) => v.isGem).length,
    politics: snap.videos.filter((v) => v.isPolitics).length,
    gambling: snap.videos.filter((v) => v.isGambling).length,
    days: snap.days.length,
    today: today && today.date,
    todayIds: today && today.videoIds,
    week: week && week.weekStart,
    weekIds: week && week.videoIds,
    failedFeeds: failed,
    channels: cfg.channels.length
  }, null, 2));
}

module.exports = { assertRefreshFeeds, feedConcurrency };

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
