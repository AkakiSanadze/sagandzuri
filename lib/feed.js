'use strict';

function decodeEntities(s) {
  return String(s == null ? '' : s)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function first(text, re) {
  const m = text.match(re);
  return m ? m[1] : null;
}

function parseFeed(xml) {
  const src = String(xml || '');
  const channelId = first(src, /<yt:channelId>([^<]+)<\/yt:channelId>/);
  const channelTitle = decodeEntities(first(src, /<author>\s*<name>([^<]+)<\/name>/) || '');
  const entries = [];
  const re = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const block = m[1];
    const id = first(block, /<yt:videoId>([^<]+)<\/yt:videoId>/);
    if (!id) continue;
    const link = first(block, /<link rel="alternate" href="([^"]+)"/) || '';
    entries.push({
      id,
      title: decodeEntities(first(block, /<title>([\s\S]*?)<\/title>/) || ''),
      published: first(block, /<published>([^<]+)<\/published>/),
      views: Number(first(block, /<media:statistics views="(\d+)"/) || 0),
      likes: Number(first(block, /<media:starRating count="(\d+)"/) || 0),
      isShort: link.includes('/shorts/')
    });
  }
  return { channelId, channelTitle, entries };
}

module.exports = { parseFeed, decodeEntities };
