'use strict';
const path = require('node:path');
const { loadRules: loadTopicRules, matchesTopic } = require('./topic');

const RULES_FILE = path.join(__dirname, '..', 'data', 'politics.json');

function loadRules(file) {
  return loadTopicRules(file || RULES_FILE);
}

function isPolitics(video, rules) {
  return matchesTopic(video, rules || loadRules());
}

module.exports = { loadRules, isPolitics };
