'use strict';

function georgianRatio(text) {
  const s = String(text || '');
  const ka = (s.match(/[\u10A0-\u10FF]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  const total = ka + latin;
  return total === 0 ? 0 : ka / total;
}

module.exports = { georgianRatio };
