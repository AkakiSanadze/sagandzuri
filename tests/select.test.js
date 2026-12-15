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
test('select: pickDaily — ათეული, ერთი ვიდეო არხზე, გამორიცხული ბოლო 60 დღე', () => {
  const days = [{ date: '2026-12-10', videoIds: ['v1'] }];
  const videos = [
    vid({ id: 'v1', channelId: 'c1', score: 90 }),
    vid({ id: 'v2', channelId: 'c1', score: 88 }),
    vid({ id: 'v3', channelId: 'c1', score: 80 }),
    vid({ id: 'v4', channelId: 'c2', score: 70 }),
    vid({ id: 'v5', channelId: 'c3', score: 60 }),
    vid({ id: 'v6', channelId: 'c4', score: 50 }),
    vid({ id: 'v7', channelId: 'c5', score: 40 }),
    vid({ id: 'v8', channelId: 'c6', score: 38 }),
    vid({ id: 'v9', channelId: 'c7', score: 36 }),
    vid({ id: 'v10', channelId: 'c8', score: 34 }),
    vid({ id: 'v11', channelId: 'c9', score: 32 }),
    vid({ id: 'v12', channelId: 'c10', score: 30 }),
    vid({ id: 'v13', channelId: 'c11', score: 28 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days, date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['v2', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11', 'v12']);
  assert.equal(picked.length, 10);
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
test('select: pickDaily — ზღვარი ეტაპობრივად იხსნება 20→10→5, თუ ათეული ვერ ივსება', () => {
  const videos = [
    vid({ id: 'a', channelId: 'c1', score: 90, likes: 20 }),
    vid({ id: 'b', channelId: 'c2', score: 85, likes: 20 }),
    vid({ id: 'c', channelId: 'c3', score: 80, likes: 20 }),
    vid({ id: 'd', channelId: 'c4', score: 70, likes: 8 }),
    vid({ id: 'e', channelId: 'c5', score: 60, likes: 8 }),
    vid({ id: 'f', channelId: 'c6', score: 50, likes: 8 }),
    vid({ id: 'g', channelId: 'c7', score: 45, likes: 5 }),
    vid({ id: 'h', channelId: 'c8', score: 40, likes: 5 }),
    vid({ id: 'i', channelId: 'c9', score: 35, likes: 5 }),
    vid({ id: 'j', channelId: 'c10', score: 30, likes: 4 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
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
test('select: pickWeekly — გამორიცხავს ბოლო 14 დღის ათეულს, იცავს არხის ლიმიტს', () => {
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

test('select: pickWeekly — ოცეული, ერთი ვიდეო არხზე', () => {
  const videos = [];
  for (let i = 0; i < 24; i++) videos.push(vid({ id: 'w' + i, channelId: 'c' + i, score: 90 - i }));
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.equal(picked.length, 20);
  assert.equal(picked[0], 'w0');
  assert.equal(picked[19], 'w19');
});
