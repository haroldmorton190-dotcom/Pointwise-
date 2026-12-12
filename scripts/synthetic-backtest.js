#!/usr/bin/env node
// End-to-end check of the confidence pipeline on SYNTHETIC games where the true win chances are known by construction.
// This proves the machinery (walk-forward calibration, shrinkage, uncertainty) works. It says nothing about how the model
// performs on real games: run backtest-nfl.js and the pick log for that. Everything here is labeled synthetic.
"use strict";
const fs = require("fs"), path = require("path");
const {makeSandbox, loadPageScript} = require("./snapshot.js");
const {pure} = require("./pure.js");
const ROOT = path.resolve(__dirname, "..");

function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function normal(r){ let u = 0; while(u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
const Phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const toAm = p => p >= 0.5 ? Math.round(-100 * p / (1 - p)) : Math.round(100 * (1 - p) / p);

// marketNoise: how far the posted line is from the truth (points). Small = efficient market, large = beatable market.
function world(seed, marketNoise, seasons, hfaSD){
  const r = rng(seed), teams = Array.from({length: 32}, (_, i) => ({code: "T" + String(i).padStart(2, "0"), name: "Team " + i, off: normal(r) * 3.2, def: normal(r) * 3.2, he: 0, re: 0}));
  teams.forEach(t => { t.he = (hfaSD || 0) * normal(r); t.re = (hfaSD || 0) * normal(r); });   // true team-specific home edge and road edge (0 unless hfaSD is set)
  const slots = []; let id = 1, day = Date.parse("2022-09-08T17:00:00Z");
  for(let s = 0; s < seasons; s++) for(let w = 0; w < 17; w++){
    const order = teams.map(t => t).sort(() => r() - 0.5), games = [];
    for(let i = 0; i < 32; i += 2){
      const h = order[i], a = order[i + 1];
      const mh = 22.5 + 1 + h.off + a.def, ma = 22.5 - 1 + a.off + h.def;       // true expected points
      const margin = mh - ma + h.he - a.re, total = mh + ma;
      const hs = Math.max(0, Math.round(mh + (h.he - a.re) / 2 + normal(r) * 7.2)), as = Math.max(0, Math.round(ma - (h.he - a.re) / 2 + normal(r) * 7.2));
      const line = Math.round((margin + normal(r) * marketNoise) * 2) / 2, tl = Math.round((total + normal(r) * marketNoise) * 2) / 2;
      const pHome = Phi((line) / 13.4), hold = 1.045, a1 = pHome * hold, b1 = (1 - pHome) * hold;
      games.push({id: String(id++), fetchedAt: 0, date: new Date(day).toISOString(), state: "post", completed: true, voided: false, neutral: false, venue: "", detail: "Final",
        home: {code: h.code, name: h.name, color: "#333333", score: hs, rec: "", rank: null, leaders: {}}, away: {code: a.code, name: a.name, color: "#333333", score: as, rec: "", rank: null, leaders: {}},
        market: {homeLine: -line, total: tl, mlHome: toAm(Math.min(0.97, a1)), mlAway: toAm(Math.min(0.97, b1)), spreadPriceHome: -110, spreadPriceAway: -110, overPrice: -110, underPrice: -110, provider: "synthetic"}});
    }
    slots.push(games); day += 7 * 864e5;
  }
  return slots;
}
function evaluate(slots, from){
  const P = pure(), out = {};
  const per = {ml: {b: [], a: [], y: []}, ats: {b: [], a: [], y: []}, ou: {b: [], a: [], y: []}};
  slots.forEach((games, si) => games.forEach(g => {
    if(si < from || !g.m || !g.m.est) return;
    const m = g.m;
    const old = {ml: m.winProb, ats: m.pCover && m.pickSide ? (m.pickSide === "home" ? m.pCover.home : m.pCover.away) / (1 - m.pCover.push) : null, ou: m.pTotal && m.totalPick ? (m.totalPick === "Over" ? m.pTotal.over : m.pTotal.under) / (1 - m.pTotal.push) : null};
    ["ml", "ats", "ou"].forEach(k => { const e = m.est[k], res = m[k]; if(!e || old[k] == null || (res !== "W" && res !== "L")) return; per[k].b.push(old[k]); per[k].a.push(e.conf); per[k].y.push(res === "W" ? 1 : 0); });
  }));
  ["ml", "ats", "ou"].forEach(k => {
    const d = per[k], B = P.reliability(d.b, d.y), A = P.reliability(d.a, d.y), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    out[k] = {n: d.y.length, hitRate: mean(d.y), before: {meanShown: mean(d.b), ece: B.ece, brier: B.brier, logLoss: B.logLoss}, after: {meanShown: mean(d.a), ece: A.ece, brier: A.brier, logLoss: A.logLoss, bins: A.bins},
      release: P.compareRelease({meanConf: mean(d.b), ece: B.ece}, {meanConf: mean(d.a), ece: A.ece})};   // base = old scores, candidate = new scores
  });
  return out;
}
function run(){
  const code = loadPageScript(path.join(ROOT, "index.html")), res = {};
  [["efficient market (line within about 1 point of the truth)", 1, 101], ["soft market (line off by about 4 points)", 4, 202]].forEach(([name, noise, seed]) => {
    const sb = makeSandbox(code, "nfl", async () => { throw new Error("no network"); }), slots = world(seed, noise, 4);
    sb.T.setLeague("nfl"); sb.T.runModel(slots);
    res[name] = {games: slots.length * 16, seasons: 4, evaluatedFromSlot: 17, results: evaluate(slots, 17)};
  });
  return res;
}
function markdown(res){
  const f = v => v == null ? "n/a" : v.toFixed(3), pc = v => (v * 100).toFixed(1) + "%";
  let md = `# Confidence calibration: before and after (SYNTHETIC data)\n\n**This report uses simulated games where the true probabilities are known. It tests the calibration machinery. It is not evidence that the model beats real markets.** Real-data evidence comes from \`scripts/backtest-nfl.js\` and the public pick log (\`data/archive\`).\n\nBefore = the model probability the site used to show. After = the new confidence score (calibrated on earlier games only, shrunk toward the no-vig market, widened by uncertainty). Evaluated on seasons 2 to 4, where every pick was made using only earlier games.\n\n`;
  Object.keys(res).forEach(w => {
    md += `## ${w}\n\n| Market | Picks | Won | Avg shown before | Avg shown after | Calibration error before | after | Brier before | after | Log loss before | after | Release rule |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
    ["ml", "ats", "ou"].forEach(k => { const r = res[w].results[k]; md += `| ${{ml: "Moneyline", ats: "Spread", ou: "Totals"}[k]} | ${r.n} | ${pc(r.hitRate)} | ${pc(r.before.meanShown)} | ${pc(r.after.meanShown)} | ${f(r.before.ece)} | ${f(r.after.ece)} | ${f(r.before.brier)} | ${f(r.after.brier)} | ${f(r.before.logLoss)} | ${f(r.after.logLoss)} | new scores ${r.release.accept ? "accepted" : "rejected"} |\n`; });
    md += "\n";
  });
  md += `Release rule: a change that raises the average displayed score without lowering calibration error (or raising closing-line value) is rejected. Here the new scores are the candidate and the old scores are the baseline. Closing-line value cannot be tested on synthetic data.\n\nBrier score is the mean squared error of the probability (lower is better). The new scores are deliberately shrunk toward the market and toward 50% when inputs disagree, so they can lose a little Brier score to the old raw probability while being better calibrated; the table shows where that happens.\n`;
  return md;
}
if(require.main === module){
  const res = run(), dir = path.join(ROOT, "data", "reports"); fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, "synthetic-before-after.json"), JSON.stringify(res, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "CALIBRATION_REPORT.md"), markdown(res));
  console.log(markdown(res));
}
module.exports = {world, run, evaluate, markdown};
