'use strict';

const PRIOR_RATE = 0.02;
const PRIOR_VIEWS = 500;
const FULL_RATE = 0.08;
const FULL_LIKES = 500;
const W_RATIO = 0.8;
const W_CONF = 0.2;

function clamp01(x) {
  if (!Number.isFinite(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

function computeScore(video) {
  const views = Math.max(0, Number(video && video.views) || 0);
  const likes = Math.max(0, Number(video && video.likes) || 0);
  if (views < 1 || likes < 1) {
    return { score: 0, smoothedRate: 0, ratioScore: 0, confidenceScore: 0 };
  }
  const smoothedRate = (likes + PRIOR_RATE * PRIOR_VIEWS) / (views + PRIOR_VIEWS);
  const ratioScore = clamp01(smoothedRate / FULL_RATE);
  const confidenceScore = clamp01(Math.log10(likes + 1) / Math.log10(FULL_LIKES + 1));
  const score = Math.round(100 * (W_RATIO * ratioScore + W_CONF * confidenceScore));
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const r4 = (x) => Math.round(x * 10000) / 10000;
  return { score, smoothedRate: r4(smoothedRate), ratioScore: r3(ratioScore), confidenceScore: r3(confidenceScore) };
}

module.exports = { computeScore, PRIOR_RATE, PRIOR_VIEWS, FULL_RATE, FULL_LIKES };
