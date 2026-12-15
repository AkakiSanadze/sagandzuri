'use strict';

const SITE = 'https://sagandzuri.vercel.app';
const BAND_LABELS = {
  s: '10 ათასამდე',
  m: '10–50 ათასი',
  l: '50–200 ათასი',
  xl: '200 ათასზე მეტი'
};
const BAND_RANGES = {
  s: [2000, 9999],
  m: [10000, 49999],
  l: [50000, 200000],
  xl: [200001, null]
};

function bandOf(views) {
  const n = Number(views) || 0;
  if (n < 10000) return 's';
  if (n < 50000) return 'm';
  if (n <= 200000) return 'l';
  return 'xl';
}

function xmlEscape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildItem(v, rank, cats) {
  const b = bandOf(v.views);
  return {
    rank,
    id: v.id,
    title: v.title,
    channelId: v.channelId,
    channel: v.channelTitle || '',
    category: v.category || '',
    categoryLabel: cats[v.category] || v.category || '',
    band: b,
    bandLabel: BAND_LABELS[b],
    bandRange: BAND_RANGES[b],
    score: v.score,
    views: v.views,
    likes: v.likes,
    published: v.published,
    isPolitics: !!v.isPolitics,
    url: 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id),
    thumb: SITE + '/img/thumbs/' + encodeURIComponent(v.id) + '.jpg'
  };
}

function buildAgentExports(snap) {
  const cats = {};
  for (const c of snap.categories || []) cats[c.id] = c.label;
  const byId = new Map((snap.videos || []).map((v) => [v.id, v]));
  const day = (snap.days || []).length ? snap.days[snap.days.length - 1] : null;
  const week = (snap.weeks || []).length ? snap.weeks[snap.weeks.length - 1] : null;
  const dayItems = (day ? day.videoIds : []).map((id) => byId.get(id)).filter(Boolean).map((v, i) => buildItem(v, i + 1, cats));
  const weekItems = (week ? week.videoIds : []).map((id) => byId.get(id)).filter(Boolean).map((v, i) => buildItem(v, i + 1, cats));

  const today = {
    site: SITE,
    generatedAt: snap.generatedAt,
    date: day ? day.date : null,
    count: dayItems.length,
    items: dayItems
  };
  const weekDoc = {
    site: SITE,
    generatedAt: snap.generatedAt,
    weekStart: week ? week.weekStart : null,
    count: weekItems.length,
    items: weekItems
  };

  const build = snap.generatedAt ? new Date(snap.generatedAt).toUTCString() : new Date().toUTCString();
  const itemsXml = dayItems.map((it) => {
    const desc = [it.channel, 'ქულა ' + it.score + '/100', it.bandLabel + ' ნახვა'].filter(Boolean).join(' · ');
    return '    <item>\n'
      + '      <title>' + xmlEscape(it.title) + '</title>\n'
      + '      <link>' + xmlEscape(it.url) + '</link>\n'
      + '      <guid isPermaLink="true">' + xmlEscape(it.url) + '</guid>\n'
      + '      <pubDate>' + build + '</pubDate>\n'
      + '      <description>' + xmlEscape(desc) + '</description>\n'
      + '      <category>' + xmlEscape(it.categoryLabel) + '</category>\n'
      + '    </item>';
  }).join('\n');
  const rss = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
    + '  <channel>\n'
    + '    <title>საგანძური — დღის ათეული</title>\n'
    + '    <link>' + SITE + '/</link>\n'
    + '    <atom:link href="' + SITE + '/feed.xml" rel="self" type="application/rss+xml"/>\n'
    + '    <description>დამალული საუკეთესო ვიდეოები ქართულ იუთუბზე — დღეში ათი, ხარისხის ქულით.</description>\n'
    + '    <language>ka</language>\n'
    + '    <lastBuildDate>' + build + '</lastBuildDate>\n'
    + (itemsXml ? itemsXml + '\n' : '')
    + '  </channel>\n'
    + '</rss>\n';
  return { today, week: weekDoc, rss };
}

module.exports = { SITE, BAND_LABELS, buildAgentExports, bandOf };
