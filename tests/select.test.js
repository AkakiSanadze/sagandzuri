'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isGem, pickDaily, pickWeekly, tbilisiDay, tbilisiMonday, addDays, bandOf } = require('../lib/select');

const NOW = '2026-12-15T08:00:00.000Z';
function vid(over) {
  return Object.assign({
    id: 'v1', channelId: 'c1', title: 't', published: '2026-12-01T00:00:00.000Z',
    views: 5000, likes: 60, score: 70, isShort: false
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
test('select: pickDaily — ერთხელ ნაჩვენები ვიდეო ახალ ვიდეოს დაბალ ქულასაც კი ჩამორჩება', () => {
  const days = [{ date: '2026-10-01', videoIds: ['v1'] }];
  const videos = [vid({ id: 'v1', channelId: 'c1', score: 90 }), vid({ id: 'v2', channelId: 'c2', score: 80 })];
  const picked = pickDaily({ videos, subs: new Map(), days, date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['v2', 'v1']);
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
test('select: pickDaily — 50 მოწონებაზე ნაკლები ვიდეოები აღარ ირჩევა', () => {
  const videos = [
    vid({ id: 'a', channelId: 'c1', score: 90, likes: 49 }),
    vid({ id: 'b', channelId: 'c2', score: 85, likes: 20 }),
    vid({ id: 'c', channelId: 'c3', score: 80, likes: 8 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, []);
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
test('select: pickWeekly — გამორიცხავს ბოლო კვირის ათეულს, ახალი ვიდეო ნანახზე წინაა, იცავს არხის ლიმიტს', () => {
  const days = [{ date: '2026-12-10', videoIds: ['v1'] }, { date: '2026-11-20', videoIds: ['v2'] }];
  const videos = [
    vid({ id: 'v1', channelId: 'c1', score: 90 }),
    vid({ id: 'v2', channelId: 'c2', score: 80 }),
    vid({ id: 'v3', channelId: 'c3', score: 70 }),
    vid({ id: 'v4', channelId: 'c3', score: 60 })
  ];
  const picked = pickWeekly({ videos, subs: new Map(), days, weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.deepEqual(picked, ['v3', 'v2']);
});

test('select: pickWeekly — ოცეული, ერთი ვიდეო არხზე', () => {
  const videos = [];
  for (let i = 0; i < 24; i++) videos.push(vid({ id: 'w' + i, channelId: 'c' + i, score: 90 - i }));
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.equal(picked.length, 20);
  assert.equal(picked[0], 'w0');
  assert.equal(picked[19], 'w19');
});

test('select: bandOf — ნახვების დიაპაზონები', () => {
  assert.equal(bandOf(0), 's');
  assert.equal(bandOf(9999), 's');
  assert.equal(bandOf(10000), 'm');
  assert.equal(bandOf(49999), 'm');
  assert.equal(bandOf(50000), 'l');
  assert.equal(bandOf(199999), 'l');
  assert.equal(bandOf(200000), 'l');
  assert.equal(bandOf(200001), 'xl');
});
test('select: pickDaily — შემადგენლობა 5+3+2 დიაპაზონების მიხედვით, xl დღეს არ ხვდება', () => {
  const videos = [];
  let n = 0;
  const mk = (views, score) => { n++; return vid({ id: 'v' + n, channelId: 'c' + n, views, score }); };
  for (let i = 0; i < 7; i++) videos.push(mk(5000 + i, 90 - i));
  for (let i = 0; i < 5; i++) videos.push(mk(20000 + i, 80 - i));
  for (let i = 0; i < 4; i++) videos.push(mk(80000 + i, 70 - i));
  for (let i = 0; i < 2; i++) videos.push(mk(300000 + i, 85 - i));
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.equal(picked.length, 10);
  const cnt = { s: 0, m: 0, l: 0, xl: 0 };
  picked.forEach((id) => { cnt[bandOf(videos.find((x) => x.id === id).views)]++; });
  assert.deepEqual(cnt, { s: 5, m: 3, l: 2, xl: 0 });
  assert.deepEqual(picked.slice(0, 5), ['v1', 'v2', 'v3', 'v4', 'v5']);
  assert.deepEqual(picked.slice(5, 8), ['v8', 'v9', 'v10']);
  assert.deepEqual(picked.slice(8, 10), ['v13', 'v14']);
});
test('select: pickDaily — ერთი არხი მხოლოდ ერთხელ, დიაპაზონების მიუხედავად', () => {
  const videos = [
    vid({ id: 'a', channelId: 'c1', views: 5000, score: 95 }),
    vid({ id: 'b', channelId: 'c1', views: 20000, score: 90 }),
    vid({ id: 'c', channelId: 'c2', views: 20000, score: 88 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.equal(picked.includes('b'), false);
  assert.ok(picked.includes('a'));
  assert.ok(picked.includes('c'));
});
test('select: pickDaily — ნანახებიდან ყველაზე დიდი ხნის წინ ნაჩვენები ბრუნდება პირველი', () => {
  const videos = [
    vid({ id: 'new', channelId: 'c1', views: 5000, score: 60 }),
    vid({ id: 'old', channelId: 'c2', views: 5000, score: 50 }),
    vid({ id: 'recent', channelId: 'c3', views: 5000, score: 95 })
  ];
  const days = [{ date: '2026-10-01', videoIds: ['old'] }, { date: '2026-12-08', videoIds: ['recent'] }];
  const picked = pickDaily({ videos, subs: new Map(), days, date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['new', 'old', 'recent']);
});
test('select: pickDaily — არხი 3 დღის შესვენებას იცავს', () => {
  const videos = [
    vid({ id: 'x', channelId: 'c1', score: 99 }),
    vid({ id: 'y', channelId: 'c2', score: 70 })
  ];
  const recent = [{ date: '2026-12-13', videoIds: ['x'] }];
  assert.deepEqual(pickDaily({ videos, subs: new Map(), days: recent, date: '2026-12-15', nowIso: NOW }), ['y']);
  const old = [{ date: '2026-12-11', videoIds: ['x'] }];
  assert.deepEqual(pickDaily({ videos, subs: new Map(), days: old, date: '2026-12-15', nowIso: NOW }), ['y', 'x']);
});
test('select: pickDaily — მიმდინარე კვირის ოცეულის ვიდეო დღის ათეულში არ მოხვდება', () => {
  const weeks = [{ weekStart: '2026-12-14', videoIds: ['w1'] }];
  const videos = [vid({ id: 'w1', channelId: 'c1', score: 99 }), vid({ id: 'v2', channelId: 'c2', score: 70 })];
  const picked = pickDaily({ videos, subs: new Map(), days: [], weeks, date: '2026-12-16', nowIso: NOW });
  assert.deepEqual(picked, ['v2']);
});
test('select: pickWeekly — წინა კვირის ოცეულის არხი ერთი კვირა ისვენებს', () => {
  const weeks = [{ weekStart: '2026-12-07', videoIds: ['w1'] }];
  const videos = [
    vid({ id: 'w1', channelId: 'c1', score: 90 }),
    vid({ id: 'w2', channelId: 'c1', score: 85 }),
    vid({ id: 'w3', channelId: 'c2', score: 60 })
  ];
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks, monday: '2026-12-14', nowIso: NOW });
  assert.deepEqual(picked, ['w3']);
});
test('select: pickWeekly — ბოლო 7 დღის ათეულს გამორიცხავს, უფრო ძველს ახალზე უკან აყენებს', () => {
  const videos = [vid({ id: 'd1', channelId: 'c1', score: 90 }), vid({ id: 'v2', channelId: 'c2', score: 75 })];
  const recent = [{ date: '2026-12-10', videoIds: ['d1'] }];
  assert.deepEqual(pickWeekly({ videos, subs: new Map(), days: recent, weeks: [], monday: '2026-12-14', nowIso: NOW }), ['v2']);
  const old = [{ date: '2026-12-01', videoIds: ['d1'] }];
  assert.deepEqual(pickWeekly({ videos, subs: new Map(), days: old, weeks: [], monday: '2026-12-14', nowIso: NOW }), ['v2', 'd1']);
});
test('select: pickDaily — მკაცრი ზღვრები: 2000 ნახვა და 50 მოწონება', () => {
  const videos = [
    vid({ id: 'ok_likes', channelId: 'c1', views: 2000, likes: 50, score: 70 }),
    vid({ id: 'low_likes', channelId: 'c2', views: 9000, likes: 49, score: 95 }),
    vid({ id: 'low_views', channelId: 'c3', views: 1999, likes: 100, score: 95 }),
    vid({ id: 'ok_big', channelId: 'c4', views: 25000, likes: 50, score: 60 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.ok(picked.includes('ok_likes'));
  assert.ok(picked.includes('ok_big'));
  assert.equal(picked.includes('low_likes'), false);
  assert.equal(picked.includes('low_views'), false);
});
test('select: pickWeekly — შემადგენლობა 8+6+4+2, xl კვირაში ხვდება', () => {
  const videos = [];
  let n = 0;
  const mk = (views, score) => { n++; return vid({ id: 'v' + n, channelId: 'c' + n, views, score }); };
  for (let i = 0; i < 10; i++) videos.push(mk(5000 + i, 90 - i));
  for (let i = 0; i < 8; i++) videos.push(mk(20000 + i, 80 - i));
  for (let i = 0; i < 6; i++) videos.push(mk(80000 + i, 70 - i));
  for (let i = 0; i < 3; i++) videos.push(mk(300000 + i, 60 - i));
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.equal(picked.length, 20);
  const cnt = { s: 0, m: 0, l: 0, xl: 0 };
  picked.forEach((id) => { cnt[bandOf(videos.find((x) => x.id === id).views)]++; });
  assert.deepEqual(cnt, { s: 8, m: 6, l: 4, xl: 2 });
});

test('select: pickDaily — ახალ ვიდეოებს უპირატესობა ენიჭება ძველ, მაღალქულიან ვიდეობთან შედარებით', () => {
  const videos = [
    vid({ id: 'fresh1', channelId: 'cf1', views: 5000, score: 60, published: '2026-12-10T08:00:00.000Z' }),
    vid({ id: 'fresh2', channelId: 'cf2', views: 5000, score: 55, published: '2026-12-08T08:00:00.000Z' }),
    vid({ id: 'old1', channelId: 'co1', views: 5000, score: 95, published: '2026-06-01T08:00:00.000Z' }),
    vid({ id: 'old2', channelId: 'co2', views: 5000, score: 94, published: '2026-06-01T08:00:00.000Z' }),
    vid({ id: 'old3', channelId: 'co3', views: 5000, score: 93, published: '2026-06-01T08:00:00.000Z' }),
    vid({ id: 'old4', channelId: 'co4', views: 5000, score: 92, published: '2026-06-01T08:00:00.000Z' }),
    vid({ id: 'old5', channelId: 'co5', views: 5000, score: 91, published: '2026-06-01T08:00:00.000Z' })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked.slice(0, 2), ['fresh1', 'fresh2']);
  assert.deepEqual(picked.slice(2), ['old1', 'old2', 'old3', 'old4', 'old5']);
});
test('select: pickWeekly — ბოლო 30 დღის ვიდეოები პირველ რიგში ხვდება', () => {
  const videos = [];
  let n = 0;
  const mk = (published, score) => { n++; return vid({ id: 'w' + n, channelId: 'c' + n, views: 5000, score, published }); };
  for (let i = 0; i < 2; i++) videos.push(mk('2026-12-01T08:00:00.000Z', 50 - i));
  for (let i = 0; i < 10; i++) videos.push(mk('2026-01-15T08:00:00.000Z', 90 - i));
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.equal(picked.length, 12);
  assert.deepEqual(picked.slice(0, 2), ['w1', 'w2']);
  assert.ok(picked.includes('w3'));
});

test('select: pickDaily — პოლიტიკური ვიდეოები არ ირჩევიან', () => {
  const videos = [
    vid({ id: 'pol', channelId: 'cp', score: 99, isPolitics: true }),
    vid({ id: 'ok1', channelId: 'c1', score: 50 }),
    vid({ id: 'ok2', channelId: 'c2', score: 40 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['ok1', 'ok2']);
});
test('select: pickWeekly — პოლიტიკური ვიდეოები არ ირჩევიან', () => {
  const videos = [
    vid({ id: 'pol', channelId: 'cp', score: 99, isPolitics: true }),
    vid({ id: 'ok1', channelId: 'c1', score: 50 })
  ];
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.deepEqual(picked, ['ok1']);
});
test('select: pickDaily — აზარტული თამაშების ვიდეოები არ ირჩევიან', () => {
  const videos = [
    vid({ id: 'gam', channelId: 'cg', score: 99, isGambling: true }),
    vid({ id: 'ok1', channelId: 'c1', score: 50 }),
    vid({ id: 'ok2', channelId: 'c2', score: 40 })
  ];
  const picked = pickDaily({ videos, subs: new Map(), days: [], date: '2026-12-15', nowIso: NOW });
  assert.deepEqual(picked, ['ok1', 'ok2']);
});
test('select: pickWeekly — აზარტული თამაშების ვიდეოები არ ირჩევიან', () => {
  const videos = [
    vid({ id: 'gam', channelId: 'cg', score: 99, isGambling: true }),
    vid({ id: 'ok1', channelId: 'c1', score: 50 })
  ];
  const picked = pickWeekly({ videos, subs: new Map(), days: [], weeks: [], monday: '2026-12-14', nowIso: NOW });
  assert.deepEqual(picked, ['ok1']);
});

test('select: pickDaily backfill — დუბლიკატების გარეშე და არხის ლიმიტის დაცვით', () => {
  const videos = [];
  for (let i = 0; i < 12; i++) videos.push(vid({ id: 'm' + i, channelId: 'cm' + i, views: 20000, score: 90 - i }));
  const picked = pickDaily({ videos, days: [], date: '2026-12-15', nowIso: NOW });
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked).size, 10);
});
