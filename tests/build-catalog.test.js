'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { assertRefreshFeeds } = require('../scripts/build-catalog');

test('build-catalog: ყველა feed-ის ჩავარდნა წყვეტს განახლებას', () => {
  assert.throws(() => assertRefreshFeeds(3, 3), /all feeds failed/);
  assert.doesNotThrow(() => assertRefreshFeeds(3, 2));
  assert.doesNotThrow(() => assertRefreshFeeds(0, 0));
});
