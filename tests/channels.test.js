'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cfg = require('../data/channels.json');

test('channels: 100–1000 უნიკალური ქართული არხი, კატეგორიები დაფარულია (მინ. 3 თითოში), ≥70% პატარა არხია', () => {
  const ch = cfg.channels;
  const catIds = new Set(cfg.categories.map((c) => c.id));
  assert.equal(catIds.size, 13);
  assert.ok(ch.length >= 100 && ch.length <= 1000, 'channel count ' + ch.length);
  assert.equal(new Set(ch.map((c) => c.id)).size, ch.length);
  for (const c of ch) {
    assert.match(c.id, /^UC[A-Za-z0-9_-]{22}$/);
    assert.ok(c.title && c.title.length > 0, c.id + ' title');
    assert.ok(catIds.has(c.category), c.title + ' unknown category ' + c.category);
    assert.ok(Number.isFinite(c.subs) && c.subs >= 0, c.title + ' subs');
  }
  const counts = {};
  for (const c of ch) counts[c.category] = (counts[c.category] || 0) + 1;
  for (const id of catIds) assert.ok((counts[id] || 0) >= 3, 'category ' + id + ' has ' + (counts[id] || 0));
  const small = ch.filter((c) => c.subs <= 50000).length;
  assert.ok(small / ch.length >= 0.7, 'small share ' + (small / ch.length).toFixed(2));
});
