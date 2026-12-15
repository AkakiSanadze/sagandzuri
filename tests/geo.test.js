'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { georgianRatio } = require('../lib/geo');

test('geo: ქართული სათაური → 1', () => {
  assert.equal(georgianRatio('ქართული დოკუმენტური ფილმი'), 1);
});
test('geo: შერეული და ცარიელი → შესაბამისი პროპორცია', () => {
  assert.equal(georgianRatio('Georgia ქართული'), 0.5);
  assert.equal(georgianRatio(''), 0);
  assert.equal(georgianRatio('12345'), 0);
});
