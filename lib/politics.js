'use strict';
const fs = require('node:fs');
const path = require('node:path');

const RULES_FILE = path.join(__dirname, '..', 'data', 'politics.json');
let cached = null;

function normalize(s) {
  return String(s || '').toLowerCase();
}

function tokens(s) {
  const m = normalize(s).match(/[\u10d0-\u10ff]+/g);
  return m || [];
}

function loadRules(file) {
  if (!file && cached) return cached;
  const f = file || RULES_FILE;
  const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
  const rules = {
    keywords: (raw.keywords || []).map(normalize),
    phrases: (raw.phrases || []).map(normalize),
    channels: (raw.channels || []).map(normalize)
  };
  if (!file) cached = rules;
  return rules;
}

function isPolitics(video, rules) {
  const r = rules || loadRules();
  const title = normalize(video && video.title);
  const channel = normalize(video && video.channelTitle);
  const words = tokens(title).concat(tokens(channel));
  for (const kw of r.keywords) {
    if (words.some((w) => w.startsWith(kw))) return true;
  }
  for (const ph of r.phrases) {
    if (title.indexOf(ph) !== -1 || channel.indexOf(ph) !== -1) return true;
  }
  for (const ch of r.channels) {
    if (channel.indexOf(ch) !== -1) return true;
  }
  return false;
}

module.exports = { loadRules, isPolitics };
