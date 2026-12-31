'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { assertRefreshFeeds, feedConcurrency } = require('../scripts/build-catalog');

test('build-catalog: ყველა feed-ის ჩავარდნა წყვეტს განახლებას', () => {
  assert.throws(() => assertRefreshFeeds(3, 3), /all feeds failed/);
  assert.doesNotThrow(() => assertRefreshFeeds(3, 2));
  assert.doesNotThrow(() => assertRefreshFeeds(0, 0));
});

test('build-catalog: FEED_CONCURRENCY მოქმედია მხოლოდ 1–32 დიაპაზონში', () => {
  assert.equal(feedConcurrency({}), 6);
  assert.equal(feedConcurrency({ FEED_CONCURRENCY: '12' }), 12);
  assert.equal(feedConcurrency({ FEED_CONCURRENCY: '0' }), 6);
  assert.equal(feedConcurrency({ FEED_CONCURRENCY: 'abc' }), 6);
});
