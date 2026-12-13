/* tools/agents/net/predict.js: a small, honest forecaster for "how long until the next commit". Pure logic: no I/O, no randomness, no network.
   Model: exponentially weighted average of past gaps (hours between commits), with the smoothing weight chosen at every step from the PAST only (no leakage).
   It is always scored against two baselines on a rolling one-step-ahead evaluation: "same as last gap" and "running mean". Verdict rules (fixed, not tuned after seeing results):
     UNKNOWN                      fewer than 30 evaluated points (minEval),
     USEFUL                       30 or more points, at least 5% lower error than the better baseline, and it wins on at least 55% of points,
     NOT_BETTER_THAN_BASELINE     otherwise.
   Commit gaps are bursty, so NOT_BETTER_THAN_BASELINE is a normal and acceptable answer. The forecast is informational and must not drive any action unless the verdict is USEFUL.
   Tests: node --test tools/world_game/net-predict.test.js */
"use strict";
const GRID = [0.1, 0.2, 0.3, 0.5, 0.7, 0.9];
function gapsHours(isoList) {
  const ts = isoList.map(s => Date.parse(s)).filter(Number.isFinite).sort((a, b) => a - b);
  const g = [];
  for (let i = 1; i < ts.length; i++) g.push((ts[i] - ts[i - 1]) / 3600000);
  return { gaps: g, last: ts.length ? ts[ts.length - 1] : null };
}
function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }
function level(h, alpha) { let s = h[0]; for (let i = 1; i < h.length; i++) s = alpha * h[i] + (1 - alpha) * s; return s; }
function chooseAlpha(h) {
  let best = GRID[0], bestErr = Infinity;
  for (const a of GRID) {
    let s = h[0], err = 0;
    for (let k = 1; k < h.length; k++) { err += Math.abs(h[k] - s); s = a * h[k] + (1 - a) * s; }
    if (err < bestErr - 1e-12) { bestErr = err; best = a; }
  }
  return best;
}
function predictAt(h, t) { return level(h.slice(0, t), chooseAlpha(h.slice(0, t))); }
function quantile(sorted, q) { const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }
function evaluate(series, opts) {
  opts = opts || {};
  const minTrain = opts.minTrain || 8, minEval = opts.minEval || 30;
  const rows = [];
  for (let t = minTrain; t < series.length; t++) {
    const past = series.slice(0, t), y = series[t], p = predictAt(series, t);
    rows.push({ t: t, actual: y, model: p, naive: past[t - 1], mean: mean(past) });
  }
  const n = rows.length;
  if (!n) return { n: 0, verdict: "UNKNOWN", reason: "not enough history (need more than " + minTrain + " gaps)", maeModel: null, maeNaive: null, maeMean: null, skill: null, winRate: null, errors: [] };
  const mae = k => mean(rows.map(r => Math.abs(r.actual - r[k])));
  const maeModel = mae("model"), maeNaive = mae("naive"), maeMean = mae("mean");
  const baseKey = maeNaive <= maeMean ? "naive" : "mean", maeBase = Math.min(maeNaive, maeMean);
  const skill = maeBase > 0 ? 1 - maeModel / maeBase : null;
  const winRate = rows.filter(r => Math.abs(r.actual - r.model) < Math.abs(r.actual - r[baseKey])).length / n;
  let verdict, reason;
  if (n < minEval) { verdict = "UNKNOWN"; reason = "only " + n + " evaluated points; " + minEval + " needed"; }
  else if (skill !== null && skill >= 0.05 && winRate >= 0.55) { verdict = "USEFUL"; reason = "beats the better baseline"; }
  else { verdict = "NOT_BETTER_THAN_BASELINE"; reason = "does not beat the " + baseKey + " baseline by the required margin"; }
  return { n: n, verdict: verdict, reason: reason, baseline: baseKey, maeModel: maeModel, maeNaive: maeNaive, maeMean: maeMean, skill: skill, winRate: winRate,
    errors: rows.map(r => r.actual - r.model) };
}
function forecast(isoList, opts) {
  opts = opts || {};
  const { gaps, last } = gapsHours(isoList);
  const ev = evaluate(gaps, opts);
  const out = { events: isoList.length, gaps: gaps.length, verdict: ev.verdict, reason: ev.reason, evaluated: ev.n, maeHours: ev.maeModel, naiveMaeHours: ev.maeNaive, meanMaeHours: ev.maeMean,
    skill: ev.skill, winRate: ev.winRate, nextGapHours: null, interval80Hours: null, nextAt: null,
    note: ev.verdict === "USEFUL" ? "Informational forecast; a human decides." : "Do not rely on this forecast; it has not beaten a simple baseline." };
  if (gaps.length >= (opts.minTrain || 8)) {
    const next = level(gaps, chooseAlpha(gaps));
    out.nextGapHours = next;
    if (ev.errors.length >= 10) {
      const s = ev.errors.slice().sort((a, b) => a - b);
      out.interval80Hours = [Math.max(0, next + quantile(s, 0.1)), Math.max(0, next + quantile(s, 0.9))];
    }
    if (last !== null) out.nextAt = new Date(last + next * 3600000).toISOString();
  }
  return out;
}
module.exports = { gapsHours, evaluate, forecast, predictAt, chooseAlpha };
