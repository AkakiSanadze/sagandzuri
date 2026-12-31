'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseFeed, decodeEntities } = require('../lib/feed');

const xml = fs.readFileSync(path.join(__dirname, 'fixtures/feed.xml'), 'utf8');

test('feed: ამოიღებს არხის ID-სა და ორ ვიდეოს', () => {
  const feed = parseFeed(xml);
  assert.equal(feed.channelId, 'UC_x5XG1OV2P6uZZ5FSM9Ttw');
  assert.equal(feed.channelTitle, 'Google for Developers');
  assert.equal(feed.entries.length, 2);
});
test('feed: პირველი ვიდეო Shorts-ია, მეორე — არა', () => {
  const [a, b] = parseFeed(xml).entries;
  assert.equal(a.id, '-TdPrW_yVek');
  assert.equal(a.isShort, true);
  assert.equal(a.views, 1401);
  assert.equal(a.likes, 65);
  assert.equal(b.id, 'E02Hngge0zI');
  assert.equal(b.isShort, false);
  assert.equal(b.views, 21318);
  assert.equal(b.likes, 280);
});
test('feed: XML ენტიტეტები დეკოდირდება', () => {
  assert.equal(decodeEntities('A &amp; B &#8211; &quot;C&quot; &#x10D0;'), 'A & B – "C" ა');
});

test('feed: უვალიდური რიცხვითი ენტიტეტი არ აგდებს შეცდომას', () => {
  assert.equal(decodeEntities('A &#x110000; B &#xD800; C'), 'A &#x110000; B &#xD800; C');
  assert.equal(decodeEntities('&#x1F600;'), '😀');
});
