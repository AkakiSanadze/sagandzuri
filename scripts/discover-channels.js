'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { georgianRatio } = require('../lib/geo');
const { parseFeed } = require('../lib/feed');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const ROOT = path.resolve(__dirname, '..');
const QUERIES = [
  ['education', 'ქართული განათლება'], ['education', 'ქართული ლექცია'], ['education', 'მათემატიკა ქართულად'],
  ['science', 'მეცნიერება ქართულად'], ['science', 'ქართული დოკუმენტური მეცნიერება'],
  ['music', 'ქართული მუსიკა'], ['music', 'ქართული სიმღერები'], ['music', 'ქართული როკი'], ['music', 'ქართული ფოლკლორი'],
  ['comedy', 'ქართული იუმორი'], ['comedy', 'ქართული სკეჩები'], ['comedy', 'ქართული კომედია'],
  ['documentary', 'ქართული დოკუმენტური ფილმი'], ['documentary', 'ქართული დოკუმენტური სერია'],
  ['history', 'საქართველოს ისტორია'], ['history', 'ქართული ისტორია'],
  ['food', 'ქართული სამზარეულო'], ['food', 'ქართული კერძები'], ['food', 'რეცეპტი ქართული'],
  ['travel', 'საქართველოში მოგზაურობა'], ['travel', 'საქართველოს ბუნება'], ['travel', 'ქართული მოგზაურობა'],
  ['tech', 'ქართული ტექნოლოგია'], ['tech', 'პროგრამირება ქართულად'],
  ['business', 'ქართული ბიზნესი'], ['business', 'ფინანსები ქართულად'], ['business', 'ქართული სტარტაპი'],
  ['culture', 'ქართული კულტურა'], ['culture', 'ქართული ლიტერატურა'], ['culture', 'ქართული ხელოვნება'],
  ['podcast', 'ქართული პოდკასტი'], ['podcast', 'ქართული ინტერვიუ'],
  ['sport', 'ქართული სპორტი'], ['sport', 'ქართული ჭიდაობა'], ['sport', 'ქართული ფეხბურთი']
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseSubs(text) {
  const m = String(text || '').match(/([\d][\d.,\s]*)\s*(ათასი|მილიონი|მლნ)?\s*გამომწერ/);
  if (!m) return null;
  let raw = m[1].replace(/\s/g, '');
  raw = m[2] ? raw.replace(',', '.') : raw.replace(/[.,]/g, '');
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (m[2] === 'ათასი') return Math.round(n * 1000);
  if (m[2]) return Math.round(n * 1000000);
  return Math.round(n);
}

async function fetchText(url) {
  try {
    const out = execFileSync('curl', ['-sS', '-L', '--max-time', '25', '-A', UA,
      '-H', 'Accept-Language: ka,en;q=0.7', '-b', 'CONSENT=YES+cb; SOCS=CAI', url],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    if (!out || out.length < 500) throw new Error('empty response');
    return out;
  } catch (e) {
    throw new Error('curl: ' + String((e && e.stderr) || (e && e.message) || e).slice(0, 140));
  }
}

async function main() {
  const found = new Map();
  for (const [cat, q] of QUERIES) {
    const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAg%3D%3D';
    let added = 0;
    try {
      const html = await fetchText(url);
      for (const m of html.matchAll(/"channelId":"(UC[A-Za-z0-9_-]{22})"/g)) {
        if (!found.has(m[1])) { found.set(m[1], new Set()); added++; }
        found.get(m[1]).add(cat);
      }
    } catch (e) {
      console.log('query FAIL', e.message, 'total', found.size);
    }
    console.log('query OK +' + added, 'total', found.size);
    await sleep(400);
  }
  const ids = [...found.keys()].slice(0, 450);
  const out = [];
  for (const id of ids) {
    try {
      const html = await fetchText('https://www.youtube.com/channel/' + id);
      const title = ((html.match(/<title>([^<]*) - YouTube<\/title>/) || [])[1] || '').trim();
      const label = (html.match(/"accessibilityLabel":"([^"]*გამომწერ[^"]*)"/) || [])[1] || '';
      const subs = parseSubs(label);
      const feed = parseFeed(await fetchText('https://www.youtube.com/feeds/videos.xml?channel_id=' + id));
      const recent = feed.entries.slice(0, 5);
      const ratio = recent.length ? recent.reduce((s, e) => s + georgianRatio(e.title), 0) / recent.length : 0;
      out.push({
        id, title, subs, georgianRatio: Math.round(ratio * 100) / 100,
        queries: [...found.get(id)], sampleTitles: recent.map((e) => e.title)
      });
      console.log('checked', out.length, '|', title, '| subs', subs, '| ka', ratio.toFixed(2));
      await sleep(250);
    } catch (e) {
      console.log('skip', id, e.message);
    }
  }
  out.sort((a, b) => (b.georgianRatio - a.georgianRatio) || ((a.subs || 1e9) - (b.subs || 1e9)));
  fs.writeFileSync(path.join(ROOT, 'data/channel-candidates.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), candidates: out }, null, 1) + '\n');
  console.log('WROTE', out.length, 'candidates');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { parseSubs };
