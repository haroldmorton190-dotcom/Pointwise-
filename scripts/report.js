#!/usr/bin/env node
// Builds data/reports/summary.json from the public pick log: calibration, Brier, log loss, rolling ROI and closing-line value
// per league and market. The admin dashboard (admin.html) only draws this file. Admin-only: ROI is not shown on the public site.
"use strict";
const fs = require("fs"), path = require("path");
const {pure} = require("./pure.js");
const ROOT = path.resolve(__dirname, "..");
const MARKETS = ["ml", "ats", "ou"];

// Grade one logged record from its frozen fields and the result. Returns null when it cannot be graded.
function gradeRecord(rec){
  const P = pure(), r = rec.result; if(!r || rec.voided || !rec.baseline) return null;
  const hs = r.homeScore, as = r.awayScore, mk = rec.market || {}, close = (rec.closing && rec.closing.market) || {}, out = {};
  const price = (v) => v == null ? {price: -110, assumed: true} : {price: v, assumed: false};
  if(hs !== as && rec.baseline.mlPick){ out.ml = {res: (hs > as ? "home" : "away") === rec.baseline.mlPick ? "W" : "L", ...price(rec.baseline.mlPick === "home" ? mk.mlHome : mk.mlAway)}; }
  if(mk.homeLine != null && rec.baseline.spreadPick){
    const side = rec.baseline.spreadPick.side;
    out.ats = {res: P.gradeATS(hs - as, mk.homeLine, side), ...price(side === "home" ? mk.spreadPriceHome : mk.spreadPriceAway)};
    if(close.homeLine != null) out.ats.clv = side === "home" ? mk.homeLine - close.homeLine : close.homeLine - mk.homeLine;
  }
  if(mk.total != null && rec.baseline.totalPick){
    const over = rec.baseline.totalPick === "Over";
    out.ou = {res: P.gradeTotal(hs + as, mk.total, rec.baseline.totalPick), ...price(over ? mk.overPrice : mk.underPrice)};
    if(close.total != null) out.ou.clv = over ? close.total - mk.total : mk.total - close.total;
  }
  return out;
}
function summarize(archive, opts){
  const P = pure(), win = (opts && opts.window) || 100, out = {};
  const recs = Object.values(archive).sort((a, b) => Date.parse(a.predictedAt) - Date.parse(b.predictedAt));
  MARKETS.forEach(k => {
    const rows = [];
    recs.forEach(rec => {
      const e = rec.est && rec.est[k], g = gradeRecord(rec); if(!e || !g || !g[k]) return;
      const x = g[k]; if(x.res !== "W" && x.res !== "L") return;
      rows.push({id: rec.id, at: rec.predictedAt, conf: e.conf, pRaw: e.pRaw, y: x.res === "W" ? 1 : 0, profit: P.profitUnit(x.res, x.price), assumed: x.assumed, clv: x.clv == null ? null : x.clv, calibrated: !!e.calibrated});
    });
    const ps = rows.map(r => r.conf), ys = rows.map(r => r.y), rel = P.reliability(ps, ys), before = P.reliability(rows.map(r => r.pRaw), ys);
    const clvs = rows.filter(r => r.clv != null), last = rows.slice(-win);
    const roll = []; for(let i = 0; i < rows.length; i++){ const w = rows.slice(Math.max(0, i - win + 1), i + 1); roll.push({n: w.length, roi: w.reduce((a, r) => a + r.profit, 0) / w.length, rate: w.reduce((a, r) => a + r.y, 0) / w.length, conf: w.reduce((a, r) => a + r.conf, 0) / w.length}); }
    out[k] = {n: rows.length, meanConf: rows.length ? ps.reduce((a, b) => a + b, 0) / rows.length : null, hitRate: rows.length ? ys.reduce((a, b) => a + b, 0) / rows.length : null,
      brier: rel.brier, logLoss: rel.logLoss, ece: rel.ece, bins: rel.bins, before: {brier: before.brier, logLoss: before.logLoss, ece: before.ece},
      roiAll: rows.length ? rows.reduce((a, r) => a + r.profit, 0) / rows.length : null, roiAssumedShare: rows.length ? rows.filter(r => r.assumed).length / rows.length : null,
      roiLast: last.length ? last.reduce((a, r) => a + r.profit, 0) / last.length : null, clvMean: clvs.length ? clvs.reduce((a, r) => a + r.clv, 0) / clvs.length : null, clvN: clvs.length,
      clvPositive: clvs.length ? clvs.filter(r => r.clv > 0).length / clvs.length : null, calibratedShare: rows.length ? rows.filter(r => r.calibrated).length / rows.length : null, rolling: roll.slice(-300)};
  });
  return out;
}
function main(){
  const dir = path.join(ROOT, "data", "archive"), outDir = path.join(ROOT, "data", "reports"); fs.mkdirSync(outDir, {recursive: true});
  const summary = {generatedAt: new Date().toISOString(), note: "Admin report. ROI uses -110 where a price was not logged. Reconstructed backtests are not included; only the public pick log.", leagues: {}};
  if(fs.existsSync(dir)) fs.readdirSync(dir).filter(f => f.endsWith(".json")).forEach(f => { summary.leagues[f.replace(/\.json$/, "")] = summarize(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))); });
  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
  console.log("wrote data/reports/summary.json for", Object.keys(summary.leagues).join(", ") || "no leagues yet");
}
if(require.main === module) main();
module.exports = {gradeRecord, summarize};
