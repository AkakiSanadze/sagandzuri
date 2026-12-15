'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { mergeSnapshot } = require('../lib/snapshot');

const CATEGORIES = [{ id: 'education', label: 'განათლება' }];
const CFG2 = {
  categories: CATEGORIES,
  channels: [
    { id: 'c1', title: 'არხი 1', category: 'education', subs: 1000 },
    { id: 'c2', title: 'არხი 2', category: 'education', subs: 1000 }
  ]
};
const CFG5 = {
  categories: CATEGORIES,
  channels: ['c1', 'c2', 'c3', 'c4', 'c5'].map((id, i) => ({ id, title: 'არხი ' + (i + 1), category: 'education', subs: 1000 }))
};
const NOW = '2026-12-15T08:00:00.000Z';

function entry(id, over) {
  return Object.assign({
    id, title: 'ვიდეო ' + id, published: '2026-12-01T00:00:00.000Z', views: 5000, likes: 60, isShort: false
  }, over || {});
}

test('snapshot: ახალი ვიდეოები და დღის ათეული ემატება, ქულა ითვლება', () => {
  const feeds = new Map(CFG5.channels.map((c, i) => [c.id, { entries: [entry('v' + (i + 1), { views: 5000 + i * 100, likes: 60 + i })] }]));
  const snap = mergeSnapshot(null, feeds, CFG5, NOW);
  assert.equal(snap.videos.length, 5);
  assert.ok(snap.videos.every((v) => v.isGem === true && typeof v.score === 'number'));
  assert.equal(snap.days.length, 1);
  assert.equal(snap.days[0].date, '2026-12-15');
  assert.equal(snap.days[0].videoIds.length, 5);
  assert.equal(snap.channels.length, 5);
});
test('snapshot: ჩავარდნილი feed ძველ ვიდეოებს არ შლის', () => {
  const first = mergeSnapshot(null, new Map([
    ['c1', { entries: [entry('v1')] }],
    ['c2', { entries: [entry('v9')] }]
  ]), CFG2, '2026-12-14T08:00:00.000Z');
  const second = mergeSnapshot(first, new Map([['c1', { failed: true }]]), CFG2, NOW);
  assert.ok(second.videos.some((v) => v.id === 'v1'));
  assert.ok(second.videos.some((v) => v.id === 'v9'));
});
test('snapshot: აზარტული თამაშების ვიდეო აღინიშნება და ათეულში არ ხვდება', () => {
  const feeds = new Map(CFG2.channels.map((c, i) => [c.id, { entries: [entry('g' + i, { title: 'აზარტული თამაშები LIVE', views: 20000, likes: 300 })] }]));
  const snap = mergeSnapshot(null, feeds, CFG2, NOW);
  assert.ok(snap.videos.every((v) => v.isGambling === true));
  assert.ok(snap.days.every((d) => d.videoIds.length === 0));
});
test('snapshot: სტატისტიკა ახლდება, firstSeen უცვლელია, იმავე დღის ათეული ორჯერ არ ემატება', () => {
  const feeds = new Map([['c1', { entries: [entry('v1'), entry('v2'), entry('v3'), entry('v4'), entry('v5')] }]]);
  const first = mergeSnapshot(null, feeds, CFG2, '2026-12-15T06:00:00.000Z');
  const again = mergeSnapshot(first, new Map([['c1', { entries: [entry('v1', { views: 5200, likes: 70 })] }]]), CFG2, '2026-12-15T10:00:00.000Z');
  assert.equal(again.days.length, 1);
  const before = first.videos.find((v) => v.id === 'v1');
  const after = again.videos.find((v) => v.id === 'v1');
  assert.equal(after.views, 5200);
  assert.equal(after.likes, 70);
  assert.equal(after.firstSeen, before.firstSeen);
  assert.equal(after.lastSeen, '2026-12-15T10:00:00.000Z');
});
