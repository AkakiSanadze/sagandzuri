'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { computeScore } = require('../lib/score');

test('score: 1000 ნახვა, 80 მოწონება → 74', () => {
  const s = computeScore({ views: 1000, likes: 80 });
  assert.equal(s.score, 74);
  assert.equal(s.ratioScore, 0.75);
  assert.equal(s.confidenceScore, 0.707);
});
test('score: 20000 ნახვა, 500 მოწონება → 45 (ნახვები ქულას არ ზრდის)', () => {
  assert.equal(computeScore({ views: 20000, likes: 500 }).score, 45);
});
test('score: 1000 ნახვა, 1 მოწონება → 10', () => {
  assert.equal(computeScore({ views: 1000, likes: 1 }).score, 10);
});
test('score: ნული ნახვა ან ნული მოწონება → 0', () => {
  assert.equal(computeScore({ views: 0, likes: 0 }).score, 0);
  assert.equal(computeScore({ views: 1000, likes: 0 }).score, 0);
});
test('score: ერთი და იგივე ნახვებზე მეტი მოწონება მეტ ქულას იძლევა', () => {
  assert.ok(computeScore({ views: 1000, likes: 100 }).score > computeScore({ views: 1000, likes: 50 }).score);
  assert.ok(computeScore({ views: 5000, likes: 400 }).score > computeScore({ views: 1000, likes: 80 }).score);
});
