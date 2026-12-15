'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { buildAgentExports, bandOf } = require('../lib/export');

const ROOT = path.resolve(__dirname, '..');
function snapFixture() {
  const mk = (id, views, over) => Object.assign({
    id, title: 'ვიდეო ' + id + ' & <test>', channelId: 'c1', channelTitle: 'არხი 1', category: 'education',
    published: '2026-12-01T00:00:00.000Z', views, likes: 100, score: 70, isPolitics: false
  }, over || {});
  return {
    generatedAt: '2026-12-15T10:00:00.000Z',
    categories: [{ id: 'education', label: 'განათლება' }],
    videos: [mk('v1', 5000), mk('v2', 20000, { isPolitics: true }), mk('v3', 120000, { isGambling: true })],
    days: [{ date: '2026-12-15', videoIds: ['v1', 'v2', 'v3'] }],
    weeks: [{ weekStart: '2026-12-14', videoIds: ['v2', 'v1'] }]
  };
}

test('export: today.json — რიგები, დიაპაზონები, ბმულები', () => {
  const { today, week } = buildAgentExports(snapFixture());
  assert.equal(today.date, '2026-12-15');
  assert.equal(today.count, 3);
  assert.deepEqual(today.items.map((x) => x.rank), [1, 2, 3]);
  assert.deepEqual(today.items.map((x) => x.band), ['s', 'm', 'l']);
  assert.equal(today.items[1].isPolitics, true);
  assert.equal(today.items[2].isGambling, true);
  assert.equal(today.items[0].isGambling, false);
  assert.equal(today.items[0].url, 'https://www.youtube.com/watch?v=v1');
  assert.equal(today.items[0].categoryLabel, 'განათლება');
  assert.equal(today.items[0].bandLabel, '10 ათასამდე');
  assert.deepEqual(today.items[2].bandRange, [50000, 200000]);
  assert.equal(week.weekStart, '2026-12-14');
  assert.deepEqual(week.items.map((x) => x.id), ['v2', 'v1']);
});

test('export: feed.xml — RSS ვალიდურია და XML-ით გაქცეულია', () => {
  const { rss } = buildAgentExports(snapFixture());
  assert.ok(rss.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(rss.includes('<rss version="2.0"'));
  assert.ok(rss.includes('ვიდეო v1 &amp; &lt;test&gt;'));
  assert.equal((rss.match(/<item>/g) || []).length, 3);
  assert.ok(rss.includes('https://www.youtube.com/watch?v=v1'));
});

test('export: bandOf საზღვრები', () => {
  assert.equal(bandOf(9999), 's');
  assert.equal(bandOf(10000), 'm');
  assert.equal(bandOf(49999), 'm');
  assert.equal(bandOf(50000), 'l');
  assert.equal(bandOf(200000), 'l');
  assert.equal(bandOf(200001), 'xl');
});

test('export: bandOf არის იგივე ფუნქცია რაც lib/select-ში', () => {
  const select = require('../lib/select');
  assert.strictEqual(bandOf, select.bandOf);
});

test('export: ჩაწერილი data/today.json და data/week.json snapshot-ს ემთხვევა', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshot.json'), 'utf8'));
  const today = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/today.json'), 'utf8'));
  const week = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/week.json'), 'utf8'));
  const lastDay = snap.days[snap.days.length - 1];
  const lastWeek = snap.weeks[snap.weeks.length - 1];
  assert.equal(today.date, lastDay.date);
  assert.deepEqual(today.items.map((x) => x.id), lastDay.videoIds);
  assert.equal(week.weekStart, lastWeek.weekStart);
  assert.deepEqual(week.items.map((x) => x.id), lastWeek.videoIds);
  assert.ok(fs.existsSync(path.join(ROOT, 'feed.xml')));
  assert.ok(fs.existsSync(path.join(ROOT, 'llms.txt')));
});

test('export: დღის და კვირის სიებში არც პოლიტიკის და არც აზარტული თამაშების ვიდეო არ არის', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshot.json'), 'utf8'));
  const byId = new Map(snap.videos.map((v) => [v.id, v]));
  const lastDay = snap.days[snap.days.length - 1];
  const lastWeek = snap.weeks[snap.weeks.length - 1];
  for (const id of lastDay.videoIds.concat(lastWeek.videoIds)) {
    const v = byId.get(id);
    assert.ok(v, 'featured video missing from snapshot: ' + id);
    assert.equal(v.isPolitics, false, 'politics video featured: ' + v.title);
    assert.equal(v.isGambling, false, 'gambling video featured: ' + v.title);
  }
});
