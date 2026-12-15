'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isPolitics, loadRules } = require('../lib/politics');

const RULES = {
  keywords: ['პოლიტიკ', 'პარლამენტ', 'არჩევნ', 'მინისტრ', 'პრეზიდენტ', 'გეოპოლიტიკ'],
  phrases: ['ქართული ოცნებ'],
  channels: ['ქართველთა დიდი გაერთიანება']
};
function v(title, channelTitle) { return { title, channelTitle: channelTitle || 'არხი' }; }

test('politics: სიტყვის დასაწყისით ემთხვევა ბრუნვებს', () => {
  assert.equal(isPolitics(v('პარლამენტის სხდომა'), RULES), true);
  assert.equal(isPolitics(v('როგორ ჩატარდა არჩევნები'), RULES), true);
  assert.equal(isPolitics(v('ახალი მინისტრი'), RULES), true);
  assert.equal(isPolitics(v('პოლიტიკური თოქ-შოუ'), RULES), true);
});
test('politics: ცრუ დამთხვევები არ ჩაითვლება', () => {
  assert.equal(isPolitics(v('საუკეთესო არჩევანი სამზარეულოსთვის'), RULES), false);
  assert.equal(isPolitics(v('ფილმის პრემიერა თეატრში'), RULES), false);
  assert.equal(isPolitics(v('კომპანიის ადმინისტრაცია'), RULES), false);
  assert.equal(isPolitics(v('პოლიტექნიკური მუზეუმი'), RULES), false);
});
test('politics: ფრაზები და არხების სია მუშაობს', () => {
  assert.equal(isPolitics(v('ქართული ოცნების დაპირებები'), RULES), true);
  assert.equal(isPolitics(v('საჯარო ღია ეთერი', 'ქართველთა დიდი გაერთიანება'), RULES), true);
  assert.equal(isPolitics(v('რა მოხდა გუშინ'), RULES), false);
});
test('politics: არხის სახელშიც ეძებს სიტყვებს', () => {
  assert.equal(isPolitics(v('ახალი გამოშვება', 'ბიზნესი და გეოპოლიტიკა'), RULES), true);
});
test('politics: ნაგულისხმევი წესები იტვირთება', () => {
  const rules = loadRules();
  assert.ok(Array.isArray(rules.keywords) && rules.keywords.length > 10);
  assert.equal(isPolitics(v('ზელენსკი და პუტინი'), rules), true);
  assert.equal(isPolitics(v('სააღდგომო პასკა'), rules), false);
});
