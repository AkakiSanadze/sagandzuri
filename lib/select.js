'use strict';

const GEM_VIEWS_MAX = 50000;
const GEM_SUBS_MAX = 50000;
const GEM_MIN_LIKES = 20;
const GEM_MIN_VIEWS = 300;
const GEM_MIN_AGE_HOURS = 72;
const DAILY_SIZE = 10;
const WEEKLY_SIZE = 20;
const DAILY_COOLDOWN_DAYS = 60;
const WEEKLY_COOLDOWN_DAYS = 14;
const LIKE_FALLBACKS = [20, 10, 5];

// View bands: videos compete only against others in the same band.
const VIEW_BANDS = [
  { id: 's', min: 0, max: 10000 },
  { id: 'm', min: 10000, max: 50000 },
  { id: 'l', min: 50000, max: 200000 },
  { id: 'xl', min: 200000, max: Infinity }
];
const DAILY_QUOTAS = { s: 5, m: 3, l: 2, xl: 0 };
const WEEKLY_QUOTAS = { s: 8, m: 6, l: 4, xl: 2 };
const DAILY_BAND_COOLDOWN_DAYS = { s: 60, m: 60, l: 30, xl: 30 };

function bandOf(views) {
  const n = Number(views) || 0;
  if (n < 10000) return 's';
  if (n < 50000) return 'm';
  if (n < 200000) return 'l';
  return 'xl';
}

function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function tbilisiDay(iso) {
  return new Date(Date.parse(iso) + 4 * 3600000).toISOString().slice(0, 10);
}

function tbilisiMonday(date) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay();
  return addDays(date, -((dow + 6) % 7));
}

function isGem(video, subs, nowIso, minLikes) {
  if (!video || video.isShort) return false;
  const views = video.views || 0;
  const likes = video.likes || 0;
  const floor = minLikes === undefined ? GEM_MIN_LIKES : minLikes;
  if (views < GEM_MIN_VIEWS || likes < floor) return false;
  const smallVideo = views <= GEM_VIEWS_MAX;
  const smallChannel = Number.isFinite(subs) && subs <= GEM_SUBS_MAX;
  if (!smallVideo && !smallChannel) return false;
  const ageH = (Date.parse(nowIso) - Date.parse(video.published)) / 3600000;
  return ageH >= GEM_MIN_AGE_HOURS;
}

function isEligible(video, nowIso, minLikes) {
  if (!video || video.isShort) return false;
  const views = video.views || 0;
  const likes = video.likes || 0;
  const floor = minLikes === undefined ? GEM_MIN_LIKES : minLikes;
  if (views < GEM_MIN_VIEWS || likes < floor) return false;
  const ageH = (Date.parse(nowIso) - Date.parse(video.published)) / 3600000;
  return ageH >= GEM_MIN_AGE_HOURS;
}

function byQuality(a, b) {
  return (b.score - a.score)
    || (b.likes - a.likes)
    || String(a.published).localeCompare(String(b.published))
    || String(a.id).localeCompare(String(b.id));
}

function takeUnique(sorted, size, used) {
  const out = [];
  for (const v of sorted) {
    if (out.length >= size) break;
    if (used.has(v.channelId)) continue;
    used.add(v.channelId);
    out.push(v);
  }
  return out;
}

function fillBand(pool, quota, used) {
  if (quota <= 0) return [];
  let got = [];
  for (let i = 0; i < LIKE_FALLBACKS.length; i++) {
    const floor = LIKE_FALLBACKS[i];
    const cands = pool.filter((v) => (v.likes || 0) >= floor).sort(byQuality);
    got = takeUnique(cands, quota, new Set(used));
    if (got.length >= quota || i === LIKE_FALLBACKS.length - 1) break;
  }
  got.forEach((v) => used.add(v.channelId));
  return got;
}

function featuredBetween(days, from, beforeDate) {
  const set = new Set();
  for (const d of days || []) {
    if (d.date >= from && (!beforeDate || d.date < beforeDate)) {
      d.videoIds.forEach((id) => set.add(id));
    }
  }
  return set;
}

function pickDaily({ videos, subs, days, date, nowIso }) {
  const minFloor = LIKE_FALLBACKS[LIKE_FALLBACKS.length - 1];
  const exclude = {};
  for (const b of VIEW_BANDS) {
    const back = DAILY_BAND_COOLDOWN_DAYS[b.id] || DAILY_COOLDOWN_DAYS;
    exclude[b.id] = featuredBetween(days, addDays(date, -back), date);
  }
  const used = new Set();
  const out = [];
  for (const b of VIEW_BANDS) {
    const quota = DAILY_QUOTAS[b.id];
    if (!quota) continue;
    const pool = videos.filter((v) => !exclude[b.id].has(v.id)
      && bandOf(v.views) === b.id
      && isEligible(v, nowIso, minFloor));
    fillBand(pool, quota, used).forEach((v) => out.push(v.id));
  }
  if (out.length < DAILY_SIZE) {
    const pool = videos.filter((v) => !exclude[bandOf(v.views)].has(v.id)
      && isEligible(v, nowIso, minFloor));
    fillBand(pool, DAILY_SIZE - out.length, used).forEach((v) => out.push(v.id));
  }
  return out;
}

function pickWeekly({ videos, subs, days, weeks, monday, nowIso }) {
  const minFloor = LIKE_FALLBACKS[LIKE_FALLBACKS.length - 1];
  const from = addDays(monday, -WEEKLY_COOLDOWN_DAYS);
  const featured = featuredBetween(days, from);
  for (const w of weeks || []) if (w.weekStart >= from) w.videoIds.forEach((id) => featured.add(id));
  const used = new Set();
  const out = [];
  for (const b of VIEW_BANDS) {
    const quota = WEEKLY_QUOTAS[b.id];
    if (!quota) continue;
    const pool = videos.filter((v) => !featured.has(v.id)
      && bandOf(v.views) === b.id
      && isEligible(v, nowIso, minFloor));
    fillBand(pool, quota, used).forEach((v) => out.push(v.id));
  }
  if (out.length < WEEKLY_SIZE) {
    const pool = videos.filter((v) => !featured.has(v.id) && isEligible(v, nowIso, minFloor));
    fillBand(pool, WEEKLY_SIZE - out.length, used).forEach((v) => out.push(v.id));
  }
  return out;
}

module.exports = {
  GEM_VIEWS_MAX, GEM_SUBS_MAX, GEM_MIN_LIKES, GEM_MIN_VIEWS, GEM_MIN_AGE_HOURS,
  DAILY_SIZE, WEEKLY_SIZE, DAILY_COOLDOWN_DAYS, WEEKLY_COOLDOWN_DAYS, LIKE_FALLBACKS,
  VIEW_BANDS, DAILY_QUOTAS, WEEKLY_QUOTAS, DAILY_BAND_COOLDOWN_DAYS,
  addDays, tbilisiDay, tbilisiMonday, isGem, isEligible, bandOf, pickDaily, pickWeekly
};
