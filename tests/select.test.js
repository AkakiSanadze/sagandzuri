'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isGem, pickDaily, pickWeekly, tbilisiDay, tbilisiMonday, addDays } = require('../lib/select');

const NOW = '2026-12-15T08:00:00.000Z';
function vid(over) {
  return Object.assign({
    id: 'v1', channelId: 'c1', title: 't', published: '2026-12-01T00:00:00.000Z',
    views: 1000, likes: 60, score: 70, isShort: false
  }, over || {});
}

test('select: gem — პატარა ვიდეო დიდ არხზეც ხვდება', () => {
  assert.equal(isGem(vid(), 500000, NOW), true);
});
test('select: gem — დიდი ვიდეო პატარა არხზე ხვდება', () => {
  assert.equal(isGem(vid({ views: 200000, likes: 5000 }), 40000, NOW), true);
});
test('select: gem — 50001 ნახვა და 50001 გამომწერი აღარ ხვდება', () => {
  assert.equal(isGem(vid({ views: 50001, likes: 900 }), 50001, NOW), false);
});
test('select: gem — ზუსტი ზღვრები (50000 ნახვა / 50000 გამომწერი) ხვდება', () => {
  assert.equal(isGem(vid({ views: 50000, likes: 900 }), 999999, NOW), true);
  assert.equal(isGem(vid({ views: 60000, likes: 900 }), 50000, NOW), true);
});
test('select: gem — 20 მოწონება საკმარისია, 19 — არა', () => {
  assert.equal(isGem(vid({ likes: 20 }), 100000, NOW), true);
  assert.equal(isGem(vid({ likes: 19 }), 100000, NOW), false);
});
test('select: gem — 300 ნახვა საკმარისია, 299 — არა', () => {
  assert.equal(isGem(vid({ views: 300 }), 100000, NOW), true);
  assert.equal(isGem(vid({ views: 299 }), 100000, NOW), false);
});
test('select: gem — Shorts არ ხვდება', () => {
  assert.equal(isGem(vid({ isShort: true }), 100000, NOW), false);
});
test('select: gem — ასაკი მინიმუმ 72 საათი', () => {
  assert.equal(isGem(vid({ published: '2026-12-12T08:00:00.000Z' }), 100000, NOW), true);
  assert.equal(isGem(vid({ published: '2026-12-12T08:00:01.000Z' }), 100000, NOW), false);
});
test('select: pickDaily — ხუთეული, ერთი ვიდეო არხზე, გამორიცხული ბოლო 60 დღე', () => {
  const days = [{ date: '2026-12-10', videoIds: ['v1'] }];
  const videos = [
    vid({ id: 'v1', channelId: 'c1', score: 90 }),
    vid({ id: 'v2', channelId: 'c1', score: 88 }),
    vid({ id: 'v3', channelId: 'c1', score: 80 }),
    vid({ id: 'v4', channelId: 'c2', score: 70 }),
    vid({ id: 'v5', channelId: 'c3', score: 60 }),
    vid({ id: 'v6', channelId: 'c4', score: 50 }),
    vid({ id: 'v7', channelId: 'c5', score: 40 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days, date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['v2', 'v4', 'v5', 'v6', 'v7']);
});
test('select: pickDaily — 60 დღეზე ძველი ჩვენება ხელს არ უშლის', () => {
  const days = [{ date: '2026-10-01', videoIds: ['v1'] }];
  const videos = [vid({ id: 'v1', channelId: 'c1', score: 90 }), vid({ id: 'v2', channelId: 'c2', score: 80 })];
  const picked = pickDaily({ videos, subs: new Map(), days, date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['v1', 'v2']);
});
test('select: pickDaily — თანმიმდევრობა შედეგს არ ცვლის', () => {
  const videos = [
    vid({ id: 'a', channelId: 'c1', score: 50 }),
    vid({ id: 'b', channelId: 'c2', score: 80 }),
    vid({ id: 'c', channelId: 'c3', score: 70 })
  ];
  const p1 = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  const p2 = pickDaily({ videos: videos.slice().reverse(), subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(p1, ['b', 'c', 'a']);
  assert.deepEqual(p2, p1);
});
test('select: pickDaily — თუ 20-მოწონებიანები ცოტაა, ზღვარი იხსნება 5-მდე', () => {
  const videos = [
    vid({ id: 'a', channelId: 'c1', score: 90, likes: 20 }),
    vid({ id: 'b', channelId: 'c2', score: 85, likes: 20 }),
    vid({ id: 'c', channelId: 'c3', score: 80, likes: 20 }),
    vid({ id: 'd', channelId: 'c4', score: 70, likes: 8 }),
    vid({ id: 'e', channelId: 'c5', score: 60, likes: 8 }),
    vid({ id: 'f', channelId: 'c6', score: 50, likes: 4 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['a', 'b', 'c', 'd', 'e']);
});
test('select: თბილისის დღე UTC+4-ზე', () => {
  assert.equal(tbilisiDay('2026-12-15T21:00:00.000Z'), '2026-12-16');
  assert.equal(tbilisiDay('2026-12-15T19:59:59.000Z'), '2026-12-15');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('select: კვირის ორშაბათი', () => {
  assert.equal(tbilisiMonday('2026-12-14'), '2026-12-14');
  assert.equal(tbilisiMonday('2026-12-15'), '2026-12-14');
  assert.equal(tbilisiMonday('2026-12-20'), '2026-12-14');
});
test('select: pickWeekly — გამორიცხავს ბოლო 14 დღის ხუთეულს, იცავს არხის ლიმიტს', () => {
  const days = [{ date: '2026-12-10', videoIds: ['v1'] }, { date: '2026-11-20', videoIds: ['v2'] }];
  const videos = [
    vid({ id: 'v1', channelId: 'c1', score: 90 }),
    vid({ id: 'v2', channelId: 'c2', score: 80 }),
    vid({ id: 'v3', channelId: 'c3', score: 70 }),
    vid({ id: 'v4', channelId: 'c3', score: 60 })
  ];
  const picked = pickWeekly({ videos, subs: new Map(), days, weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.deepEqual(picked, ['v2', 'v3']);
});
