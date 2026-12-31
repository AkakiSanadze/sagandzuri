'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { georgianRatio } = require('../lib/geo');
const { parseFeed } = require('../lib/feed');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'data/channel-candidates.json');
const MAX_NEW = Number(process.env.DISCOVER_MAX_NEW) || 2000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const QUERIES = [
  ['education', 'ქართული განათლება'], ['education', 'ქართული ლექცია'], ['education', 'მათემატიკა ქართულად'],
  ['education', 'ფიზიკა ქართულად'], ['education', 'ქიმია ქართულად'], ['education', 'ბიოლოგია ქართულად'],
  ['education', 'ქართული ენის გაკვეთილები'], ['education', 'ისტორიის გაკვეთილები'], ['education', 'ინგლისური ქართულად'],
  ['education', 'მოსამზადებელი გამოცდები'], ['education', 'სკოლის გაკვეთილები'], ['education', 'უნივერსიტეტის ლექციები'],
  ['science', 'მეცნიერება ქართულად'], ['science', 'ქართული დოკუმენტური მეცნიერება'], ['science', 'ასტრონომია ქართულად'],
  ['science', 'გეოლოგია ქართულად'], ['science', 'მათემატიკა მეცნიერება'], ['science', 'სამეცნიერო ვიდეო ქართულად'],
  ['science', 'ბუნებისმეტყველება ქართულად'],
  ['music', 'ქართული მუსიკა'], ['music', 'ქართული სიმღერები'], ['music', 'ქართული როკი'], ['music', 'ქართული ფოლკლორი'],
  ['music', 'ქართული რეპი'], ['music', 'ქართული ჯაზი'], ['music', 'ქართული კლასიკური მუსიკა'],
  ['music', 'ქართული კარაოკე'], ['music', 'ქართული მუსიკალური კლიპები'], ['music', 'ქართული ანსამბლი'], ['music', 'ქართული ჰიმნები'],
  ['comedy', 'ქართული იუმორი'], ['comedy', 'ქართული სკეჩები'], ['comedy', 'ქართული კომედია'],
  ['comedy', 'ქართული სტენდ აპი'], ['comedy', 'იუმორისტული შოუ ქართულად'], ['comedy', 'ქართული მიმები'], ['comedy', 'კომედიური სერიალი ქართულად'],
  ['documentary', 'ქართული დოკუმენტური ფილმი'], ['documentary', 'ქართული დოკუმენტური სერია'], ['documentary', 'საქართველოს ბუნება'],
  ['documentary', 'ქართული ისტორიული დოკუმენტური'], ['documentary', 'დოკუმენტური ფილმი ქართულად'], ['documentary', 'სამეცნიერო დოკუმენტური ქართულად'],
  ['history', 'საქართველოს ისტორია'], ['history', 'ქართული ისტორია'], ['history', 'ისტორიის ლექციები'],
  ['history', 'საქართველოს ისტორია დოკუმენტური'], ['history', 'მსოფლიო ისტორია ქართულად'], ['history', 'ისტორიული ფაქტები ქართულად'],
  ['history', 'ანტიკური ისტორია ქართულად'],
  ['food', 'ქართული სამზარეულო'], ['food', 'ქართული კერძები'], ['food', 'რეცეპტი ქართული'],
  ['food', 'ქართული რეცეპტები'], ['food', 'სამზარეულო ქართულად'], ['food', 'კულინარია ქართულად'],
  ['food', 'ტრადიციული კერძები'], ['food', 'ღვინო და კერძები'],
  ['travel', 'საქართველოში მოგზაურობა'], ['travel', 'საქართველოს ბუნება'], ['travel', 'ქართული მოგზაურობა'],
  ['travel', 'საქართველოს ღირსშესანიშნაობები'], ['travel', 'ტურიზმი საქართველოში'], ['travel', 'მთები საქართველო'],
  ['travel', 'ქალაქები საქართველოში'], ['travel', 'გიდი საქართველო'],
  ['tech', 'ქართული ტექნოლოგია'], ['tech', 'პროგრამირება ქართულად'], ['tech', 'კომპიუტერი ქართულად'],
  ['tech', 'ტექნოლოგიები ქართულად'], ['tech', 'ვებ დეველოპმენტი ქართულად'], ['tech', 'მობილური ტექნოლოგიები ქართულად'],
  ['tech', 'ხელოვნური ინტელექტი ქართულად'],
  ['business', 'ქართული ბიზნესი'], ['business', 'ფინანსები ქართულად'], ['business', 'ქართული სტარტაპი'],
  ['business', 'ბიზნეს იდეები ქართულად'], ['business', 'ინვესტიციები ქართულად'], ['business', 'მარკეტინგი ქართულად'],
  ['business', 'მეწარმეობა საქართველოში'], ['business', 'ეკონომიკა ქართულად'],
  ['culture', 'ქართული კულტურა'], ['culture', 'ქართული ლიტერატურა'], ['culture', 'ქართული ხელოვნება'],
  ['culture', 'ქართული თეატრი'], ['culture', 'ქართული კინო'], ['culture', 'ქართული ფერწერა'],
  ['culture', 'ქართული არქიტექტურა'], ['culture', 'ქართული ტრადიციები'],
  ['podcast', 'ქართული პოდკასტი'], ['podcast', 'ქართული ინტერვიუ'], ['podcast', 'საუბრები ქართულად'],
  ['podcast', 'ქართული დისკუსია'], ['podcast', 'ქართული რადიო'], ['podcast', 'ქართული აუდიობლოგი'],
  ['sport', 'ქართული სპორტი'], ['sport', 'ქართული ჭიდაობა'], ['sport', 'ქართული ფეხბურთი'],
  ['sport', 'ქართული კალათბურთი'], ['sport', 'ქართული ბოქსი'], ['sport', 'ქართული რაგბი'],
  ['sport', 'ქართველი სპორტსმენები'], ['sport', 'სპორტი ქართულად']
];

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

function fetchText(url) {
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
  const prev = fs.existsSync(OUT)
    ? JSON.parse(fs.readFileSync(OUT, 'utf8'))
    : { generatedAt: null, candidates: [] };
  const known = new Map((prev.candidates || []).map((c) => [c.id, c]));
  const found = new Map();

  for (const [cat, q] of QUERIES) {
    const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAg%3D%3D';
    try {
      const html = await fetchText(url);
      let added = 0;
      for (const m of html.matchAll(/"channelId":"(UC[A-Za-z0-9_-]{22})"/g)) {
        const id = m[1];
        const c = known.get(id);
        if (c) {
          if (!c.queries.includes(cat)) c.queries.push(cat);
          continue;
        }
        if (!found.has(id)) { found.set(id, new Set()); added++; }
        found.get(id).add(cat);
      }
      console.log('query OK +' + added, 'new total', found.size);
    } catch (e) {
      console.log('query FAIL', e.message, 'new total', found.size);
    }
    await sleep(350);
  }

  let attempts = 0;
  let checked = 0;
  for (const [id, cats] of found) {
    if (attempts >= MAX_NEW) break;
    attempts++;
    try {
      const html = await fetchText('https://www.youtube.com/channel/' + id);
      const title = ((html.match(/<title>([^<]*) - YouTube<\/title>/) || [])[1] || '').trim();
      const label = (html.match(/"accessibilityLabel":"([^"]*გამომწერ[^"]*)"/) || [])[1] || '';
      const subs = parseSubs(label);
      const feed = parseFeed(await fetchText('https://www.youtube.com/feeds/videos.xml?channel_id=' + id));
      const recent = feed.entries.slice(0, 5);
      const ratio = recent.length ? recent.reduce((s, e) => s + georgianRatio(e.title), 0) / recent.length : 0;
      prev.candidates.push({
        id, title, subs, georgianRatio: Math.round(ratio * 100) / 100,
        queries: [...cats], sampleTitles: recent.map((e) => e.title)
      });
      known.set(id, prev.candidates[prev.candidates.length - 1]);
      checked++;
      console.log('checked', checked, '|', title, '| subs', subs, '| ka', ratio.toFixed(2));
    } catch (e) {
      console.log('skip', id, e.message);
    }
    await sleep(220);
  }

  prev.generatedAt = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n');
  console.log('WROTE total', prev.candidates.length, '(new ' + checked + ')');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { parseSubs };
