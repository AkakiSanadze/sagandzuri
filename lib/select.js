'use strict';

const GEM_VIEWS_MAX = 50000;
const GEM_SUBS_MAX = 50000;
const GEM_MIN_LIKES = 20;
const GEM_MIN_VIEWS = 300;
const GEM_MIN_AGE_HOURS = 72;
const PICK_MIN_VIEWS = 2000;
const PICK_MIN_LIKES = 50;
const DAILY_SIZE = 10;
const WEEKLY_SIZE = 20;
// Channel rest: a channel featured in the daily ten rests this many days before returning there;
// a channel from last week's weekly twenty is skipped in the next weekly twenty.
const DAILY_CHANNEL_REST_DAYS = 3;
const WEEKLY_CHANNEL_REST_DAYS = 7;
// Freshness priority: try videos published within 30 days first, then 90, 180, then any age.
const FRESH_TIERS_DAYS = [30, 90, 180];

// View bands: videos compete only against others in the same band.
const VIEW_BANDS = [
  { id: 's', min: 0, max: 10000 },
  { id: 'm', min: 10000, max: 50000 },
  { id: 'l', min: 50000, max: 200000 },
  { id: 'xl', min: 200000, max: Infinity }
];
const DAILY_QUOTAS = { s: 5, m: 3, l: 2, xl: 0 };
const WEEKLY_QUOTAS = { s: 8, m: 6, l: 4, xl: 2 };

function bandOf(views) {
  const n = Number(views) || 0;
  if (n < 10000) return 's';
  if (n < 50000) return 'm';
  if (n <= 200000) return 'l';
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
  if (!video || video.isShort || video.isPolitics || video.isGambling) return false;
  const views = video.views || 0;
  const likes = video.likes || 0;
  const floor = minLikes === undefined ? PICK_MIN_LIKES : minLikes;
  if (views < PICK_MIN_VIEWS || likes < floor) return false;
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

function ageDays(video, nowIso) {
  return (Date.parse(nowIso) - Date.parse(video.published)) / 86400000;
}

function freshnessTier(video, nowIso) {
  const age = ageDays(video, nowIso);
  for (let i = 0; i < FRESH_TIERS_DAYS.length; i++) {
    if (age <= FRESH_TIERS_DAYS[i]) return i;
  }
  return FRESH_TIERS_DAYS.length;
}

// Last date a video was featured in any list (daily date or weekly Monday).
function lastFeatured(days, weeks) {
  const last = new Map();
  const mark = (id, date) => {
    const prev = last.get(id);
    if (!prev || date > prev) last.set(id, date);
  };
  for (const d of days || []) for (const id of d.videoIds) mark(id, d.date);
  for (const w of weeks || []) for (const id of w.videoIds) mark(id, w.weekStart);
  return last;
}

// Never-featured videos first; then the ones featured longest ago; then freshness tier; then quality.
function ranker(last, nowIso) {
  return (a, b) => {
    const seenA = last.has(a.id);
    const seenB = last.has(b.id);
    if (seenA !== seenB) return seenA ? 1 : -1;
    if (seenA) {
      const da = last.get(a.id);
      const db = last.get(b.id);
      if (da !== db) return da < db ? -1 : 1;
    }
    const ta = freshnessTier(a, nowIso);
    const tb = freshnessTier(b, nowIso);
    if (ta !== tb) return ta - tb;
    return byQuality(a, b);
  };
}

function fillBand(pool, quota, used, nowIso, last) {
  if (quota <= 0) return [];
  const sorted = pool.slice().sort(ranker(last, nowIso));
  return takeUnique(sorted, quota, used);
}

function channelOfFn(videos) {
  const map = new Map(videos.map((v) => [v.id, v.channelId]));
  return (id) => map.get(id);
}

function pickDaily({ videos, days, weeks, date, nowIso }) {
  const list = days || [];
  const weekHistory = weeks || [];
  const channelOf = channelOfFn(videos);
  const currentWeek = new Set();
  const weekStart = tbilisiMonday(date);
  for (const w of weekHistory) {
    if (w.weekStart === weekStart) w.videoIds.forEach((id) => currentWeek.add(id));
  }
  const restFrom = addDays(date, -DAILY_CHANNEL_REST_DAYS);
  const restingChannels = new Set();
  for (const d of list) {
    if (d.date < date && d.date >= restFrom) {
      for (const id of d.videoIds) {
        const ch = channelOf(id);
        if (ch) restingChannels.add(ch);
      }
    }
  }
  const last = lastFeatured(list.filter((d) => d.date < date), weekHistory);
  const eligible = videos.filter((v) => isEligible(v, nowIso)
    && !currentWeek.has(v.id) && !restingChannels.has(v.channelId));
  const used = new Set();
  const out = [];
  for (const b of VIEW_BANDS) {
    const quota = DAILY_QUOTAS[b.id];
    if (!quota) continue;
    const pool = eligible.filter((v) => bandOf(v.views) === b.id);
    fillBand(pool, quota, used, nowIso, last).forEach((v) => out.push(v.id));
  }
  if (out.length < DAILY_SIZE) {
    fillBand(eligible, DAILY_SIZE - out.length, used, nowIso, last).forEach((v) => out.push(v.id));
  }
  return out;
}

function pickWeekly({ videos, days, weeks, monday, nowIso }) {
  const list = days || [];
  const weekHistory = weeks || [];
  const channelOf = channelOfFn(videos);
  const dailyFrom = addDays(monday, -7);
  const recentDaily = new Set();
  for (const d of list) {
    if (d.date >= dailyFrom) d.videoIds.forEach((id) => recentDaily.add(id));
  }
  const restFrom = addDays(monday, -WEEKLY_CHANNEL_REST_DAYS);
  const restingChannels = new Set();
  for (const w of weekHistory) {
    if (w.weekStart >= restFrom && w.weekStart < monday) {
      for (const id of w.videoIds) {
        const ch = channelOf(id);
        if (ch) restingChannels.add(ch);
      }
    }
  }
  const last = lastFeatured(list, weekHistory);
  const eligible = videos.filter((v) => isEligible(v, nowIso)
    && !recentDaily.has(v.id) && !restingChannels.has(v.channelId));
  const used = new Set();
  const out = [];
  for (const b of VIEW_BANDS) {
    const quota = WEEKLY_QUOTAS[b.id];
    if (!quota) continue;
    const pool = eligible.filter((v) => bandOf(v.views) === b.id);
    fillBand(pool, quota, used, nowIso, last).forEach((v) => out.push(v.id));
  }
  if (out.length < WEEKLY_SIZE) {
    fillBand(eligible, WEEKLY_SIZE - out.length, used, nowIso, last).forEach((v) => out.push(v.id));
  }
  return out;
}

module.exports = {
  GEM_VIEWS_MAX, GEM_SUBS_MAX, GEM_MIN_LIKES, GEM_MIN_VIEWS, GEM_MIN_AGE_HOURS, PICK_MIN_VIEWS, PICK_MIN_LIKES,
  DAILY_SIZE, WEEKLY_SIZE, DAILY_CHANNEL_REST_DAYS, WEEKLY_CHANNEL_REST_DAYS,
  VIEW_BANDS, DAILY_QUOTAS, WEEKLY_QUOTAS, FRESH_TIERS_DAYS,
  addDays, tbilisiDay, tbilisiMonday, isGem, isEligible, bandOf, pickDaily, pickWeekly
};
