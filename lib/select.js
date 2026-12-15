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

function byQuality(a, b) {
  return (b.score - a.score)
    || (b.likes - a.likes)
    || String(a.published).localeCompare(String(b.published))
    || String(a.id).localeCompare(String(b.id));
}

function takeUniqueChannels(sorted, size) {
  const ids = [];
  const used = new Set();
  for (const v of sorted) {
    if (ids.length >= size) break;
    if (used.has(v.channelId)) continue;
    used.add(v.channelId);
    ids.push(v.id);
  }
  return ids;
}

function pickDaily({ videos, subs, days, date, nowIso }) {
  const from = addDays(date, -DAILY_COOLDOWN_DAYS);
  const featured = new Set();
  for (const d of days || []) {
    if (d.date >= from && d.date < date) d.videoIds.forEach((id) => featured.add(id));
  }
  for (let i = 0; i < LIKE_FALLBACKS.length; i++) {
    const floor = LIKE_FALLBACKS[i];
    const cands = videos
      .filter((v) => !featured.has(v.id) && isGem(v, subs instanceof Map ? subs.get(v.channelId) : undefined, nowIso, floor))
      .sort(byQuality);
    const ids = takeUniqueChannels(cands, DAILY_SIZE);
    if (ids.length >= DAILY_SIZE || i === LIKE_FALLBACKS.length - 1) return ids;
  }
  return [];
}

function pickWeekly({ videos, subs, days, weeks, monday, nowIso }) {
  const from = addDays(monday, -WEEKLY_COOLDOWN_DAYS);
  const featured = new Set();
  for (const d of days || []) if (d.date >= from) d.videoIds.forEach((id) => featured.add(id));
  for (const w of weeks || []) if (w.weekStart >= from) w.videoIds.forEach((id) => featured.add(id));
  const cands = videos
    .filter((v) => !featured.has(v.id) && isGem(v, subs instanceof Map ? subs.get(v.channelId) : undefined, nowIso))
    .sort(byQuality);
  return takeUniqueChannels(cands, WEEKLY_SIZE);
}

module.exports = {
  GEM_VIEWS_MAX, GEM_SUBS_MAX, GEM_MIN_LIKES, GEM_MIN_VIEWS, GEM_MIN_AGE_HOURS,
  DAILY_SIZE, WEEKLY_SIZE, DAILY_COOLDOWN_DAYS, WEEKLY_COOLDOWN_DAYS, LIKE_FALLBACKS,
  addDays, tbilisiDay, tbilisiMonday, isGem, pickDaily, pickWeekly
};
