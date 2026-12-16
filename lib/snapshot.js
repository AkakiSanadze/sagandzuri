'use strict';
const { computeScore } = require('./score');
const { isGem, pickDaily, pickWeekly, tbilisiDay, tbilisiMonday } = require('./select');
const { isPolitics } = require('./politics');
const { isGambling } = require('./gambling');

const KEEP_DAYS = 3650;
const KEEP_WEEKS = 520;
const STALE_VIDEO_DAYS = 120;

function mergeSnapshot(prev, feeds, cfg, nowIso, politicsRules, gamblingRules) {
  const subs = new Map(cfg.channels.map((c) => [c.id, c.subs]));
  const titleOf = new Map(cfg.channels.map((c) => [c.id, c.title]));
  const catOf = new Map(cfg.channels.map((c) => [c.id, c.category]));

  const videos = new Map();
  for (const v of (prev && prev.videos) || []) videos.set(v.id, v);

  for (const [channelId, feed] of feeds) {
    if (!feed || feed.failed) continue;
    for (const e of feed.entries) {
      const old = videos.get(e.id);
      videos.set(e.id, {
        id: e.id,
        title: e.title,
        channelId,
        channelTitle: titleOf.get(channelId) || (old && old.channelTitle) || feed.channelTitle || '',
        category: catOf.get(channelId) || (old && old.category) || 'other',
        published: e.published,
        views: e.views,
        likes: e.likes,
        isShort: !!e.isShort,
        firstSeen: old ? old.firstSeen : nowIso,
        lastSeen: nowIso
      });
    }
  }

  let list = [...videos.values()].map((v) => {
    const s = computeScore(v);
    return Object.assign({}, v, {
      score: s.score,
      smoothedRate: s.smoothedRate,
      ratioScore: s.ratioScore,
      confidenceScore: s.confidenceScore,
      isGem: isGem(v, subs.get(v.channelId), nowIso),
      isPolitics: isPolitics(v, politicsRules),
      isGambling: isGambling(v, gamblingRules)
    });
  });

  const days = ((prev && prev.days) || []).slice();
  const weeks = ((prev && prev.weeks) || []).slice();
  const date = tbilisiDay(nowIso);

  const haveToday = days.some((d) => d.date === date);
  const lastDay = days.length ? days[days.length - 1].date : null;
  if (!haveToday && (!lastDay || lastDay < date)) {
    const ids = pickDaily({ videos: list, days, weeks, date, nowIso });
    if (ids.length) days.push({ date, videoIds: ids });
  }
  const monday = tbilisiMonday(date);
  if (!weeks.some((w) => w.weekStart === monday)) {
    const ids = pickWeekly({ videos: list, days, weeks, monday, nowIso });
    if (ids.length) weeks.push({ weekStart: monday, videoIds: ids });
  }

  const keepDays = days.slice(-KEEP_DAYS);
  const keepWeeks = weeks.slice(-KEEP_WEEKS);
  const featured = new Set([...keepDays, ...keepWeeks].flatMap((x) => x.videoIds));
  const staleCutoff = Date.parse(nowIso) - STALE_VIDEO_DAYS * 86400000;
  list = list.filter((v) => featured.has(v.id) || v.isGem || Date.parse(v.lastSeen) >= staleCutoff);

  return {
    version: 1,
    formulaVersion: 1,
    generatedAt: nowIso,
    channelCount: cfg.channels.length,
    categories: cfg.categories,
    channels: cfg.channels.map((c) => ({ id: c.id, title: c.title, category: c.category, subs: c.subs })),
    videos: list,
    days: keepDays,
    weeks: keepWeeks
  };
}

module.exports = { mergeSnapshot, KEEP_DAYS, KEEP_WEEKS, STALE_VIDEO_DAYS };
