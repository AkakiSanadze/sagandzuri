'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseSubs } = require('../scripts/discover-channels');

test('discover: ინტეგრალური გამომწერები', () => {
  assert.equal(parseSubs('530 გამომწერი და 21 ვიდეოები'), 530);
  assert.equal(parseSubs('12 345 გამომწერი'), 12345);
});
test('discover: ათასი/მილიონი/მლნ ერთეულები', () => {
  assert.equal(parseSubs('1.2 ათასი გამომწერი'), 1200);
  assert.equal(parseSubs('2 მილიონი გამომწერი'), 2000000);
  assert.equal(parseSubs('1,5 მლნ გამომწერი'), 1500000);
});
test('discover: გამომწერების გარეშე → null', () => {
  assert.equal(parseSubs('არხი ვიდეოების გარეშე'), null);
  assert.equal(parseSubs(''), null);
});
