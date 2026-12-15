'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isGambling, loadRules } = require('../lib/gambling');

const RULES = {
  keywords: ['აზარტ', 'კაზინ', 'სლოტ', 'ფსონ', 'რულეტ'],
  phrases: ['1xbet', 'mostbet'],
  channels: ['ბეთინგ კლუბი']
};
function v(title, channelTitle) { return { title, channelTitle: channelTitle || 'არხი' }; }

test('gambling: სიტყვის დასაწყისით ემთხვევა ბრუნვებს', () => {
  assert.equal(isGambling(v('აზარტული თამაშები პირდაპირ ეთერში'), RULES), true);
  assert.equal(isGambling(v('ახალი კაზინო ბათუმში'), RULES), true);
  assert.equal(isGambling(v('სლოტების საიდუმლო'), RULES), true);
  assert.equal(isGambling(v('ფსონები დღევანდელ მატჩზე'), RULES), true);
});
test('gambling: ცრუ დამთხვევები არ ჩაითვლება', () => {
  assert.equal(isGambling(v('ვიდეო თამაშების მიმოხილვა'), RULES), false);
  assert.equal(isGambling(v('ხვალ მივდივარ ალაზანზე'), RULES), false);
  assert.equal(isGambling(v('ზამთრის ოლიმპიადა 2026'), RULES), false);
  assert.equal(isGambling(v('საუკეთესო არჩევანი სამზარეულოსთვის'), RULES), false);
});
test('gambling: ფრაზები და არხების სია მუშაობს', () => {
  assert.equal(isGambling(v('1XBET ბონუსი დღეს'), RULES), true);
  assert.equal(isGambling(v('საღამოს შოუ', 'ბეთინგ კლუბი'), RULES), true);
  assert.equal(isGambling(v('რა მოხდა გუშინ'), RULES), false);
});
test('gambling: არხის სახელშიც ეძებს სიტყვებს', () => {
  assert.equal(isGambling(v('ახალი გამოშვება', 'კაზინო და სლოტები'), RULES), true);
});
test('gambling: ნაგულისხმევი წესები იტვირთება', () => {
  const rules = loadRules();
  assert.ok(Array.isArray(rules.keywords) && rules.keywords.length > 5);
  assert.equal(isGambling(v('აზარტული თამაშები/ სანდრო რაქვიაშვილი VS.ზურა მახარაძე'), rules), true);
  assert.equal(isGambling(v('სააღდგომო პასკა'), rules), false);
});
