#!/usr/bin/env node
// Multi-season NFL backtest on real results and closing lines (nflverse data), walk-forward, no peeking.
// It runs the website's own engine (index.html) on every past season, so "the site's model" is tested as shipped,
// and compares it with the market and with logistic-regression and gradient-boosting models trained only on earlier seasons.
// Output: data/backtest/nfl.json and nfl.md. It reports whatever it finds, including "no improvement".
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.resolve(__dirname, "..");
const GAMES_URL = "https://github.com/nflverse/nfldata/raw/master/data/games.csv";
const PBP_URL = s => `https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_${s}.csv.gz`;

/* ---------- small utilities ---------- */
function parseCSVLine(line){
  const out = []; let cur = "", q = false;
  for(let i = 0; i < line.length; i++){
    const c = line[i];
    if(q){ if(c === '"'){ if(line[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
    else if(c === '"') q = true;
    else if(c === ","){ out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur); return out;
}
function parseCSV(text){
  const lines = text.split(/\r?\n/).filter(l => l.length), head = parseCSVLine(lines[0]), rows = [];
  for(let i = 1; i < lines.length; i++){ const f = parseCSVLine(lines[i]), o = {}; head.forEach((h, j) => { o[h] = f[j]; }); rows.push(o); }
  return rows;
}
const num = x => { if(x == null || x === "" || x === "NA") return null; const n = Number(x); return isNaN(n) ? null : n; };
const sigmoid = z => 1 / (1 + Math.exp(-z));
const clampP = p => Math.min(0.999, Math.max(0.001, p));
const logit = p => { p = clampP(p); return Math.log(p / (1 - p)); };
function cdf(z){ const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
const beProb = a => a < 0 ? -a / (-a + 100) : 100 / (a + 100);
const decOdds = a => a < 0 ? 1 + 100 / -a : 1 + a / 100;
function devig(a, b){ if(a == null || b == null) return null; const pa = beProb(a), pb = beProb(b), t = pa + pb; return {home: pa / t, away: pb / t}; }
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function bootCI(arr, B, seed){
  if(!arr.length) return null;
  const rng = mulberry32(seed || 1), n = arr.length, ms = [];
  for(let b = 0; b < (B || 2000); b++){ let s = 0; for(let i = 0; i < n; i++) s += arr[Math.floor(rng() * n)]; ms.push(s / n); }
  ms.sort((x, y) => x - y);
  return [ms[Math.floor(0.025 * ms.length)], ms[Math.floor(0.975 * ms.length)]];
}
function wilson(w, n){ if(!n) return null; const z = 1.96, p = w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), a = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - a) / d, (c + a) / d]; }

/* ---------- models trained only on earlier seasons ---------- */
function solve(A, b){   // Gaussian elimination for small systems
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for(let i = 0; i < n; i++){
    let p = i; for(let r = i + 1; r < n; r++) if(Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i] || 1e-12;
    for(let r = 0; r < n; r++){ if(r === i) continue; const f = M[r][i] / d; for(let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}
function fitLogit(X, y, l2){
  const d = X[0].length, mu = [], sd = [];
  for(let j = 0; j < d; j++){ const c = X.map(r => r[j]), m = mean(c), s = Math.sqrt(mean(c.map(v => (v - m) * (v - m)))) || 1; mu.push(m); sd.push(s); }
  const Z = X.map(r => [1].concat(r.map((v, j) => (v - mu[j]) / sd[j])));
  let w = new Array(d + 1).fill(0); const lam = l2 == null ? 1 : l2;
  for(let it = 0; it < 60; it++){
    const g = new Array(d + 1).fill(0), H = Array.from({length: d + 1}, () => new Array(d + 1).fill(0));
    for(let i = 0; i < Z.length; i++){
      let z = 0; for(let j = 0; j <= d; j++) z += w[j] * Z[i][j];
      const p = sigmoid(z), r = p - y[i], v = p * (1 - p) + 1e-9;
      for(let a = 0; a <= d; a++){ g[a] += r * Z[i][a]; for(let b = 0; b <= d; b++) H[a][b] += v * Z[i][a] * Z[i][b]; }
    }
    for(let a = 1; a <= d; a++){ g[a] += lam * w[a]; H[a][a] += lam; }
    H[0][0] += 1e-9;
    const step = solve(H, g); let mx = 0;
    for(let j = 0; j <= d; j++){ w[j] -= step[j]; mx = Math.max(mx, Math.abs(step[j])); }
    if(mx < 1e-8) break;
  }
  return {w, mu, sd, predict: x => { let z = w[0]; for(let j = 0; j < d; j++) z += w[j + 1] * (x[j] - mu[j]) / sd[j]; return sigmoid(z); }};
}
function fitGBM(X, y, o){
  o = Object.assign({rounds: 120, lr: 0.05, depth: 2, minLeaf: 40, l2: 5}, o || {});
  const n = X.length, d = X[0].length, base = logit(mean(y)), F = new Array(n).fill(base), trees = [];
  const thresholds = [];
  for(let j = 0; j < d; j++){ const v = X.map(r => r[j]).sort((a, b) => a - b), t = []; for(let q = 1; q < 16; q++){ const x = v[Math.floor(q / 16 * (n - 1))]; if(!t.length || x > t[t.length - 1]) t.push(x); } thresholds.push(t); }
  function build(idx, g, h, depth){
    let G = 0, H = 0; idx.forEach(i => { G += g[i]; H += h[i]; });
    const leaf = {leaf: G / (H + o.l2)};
    if(depth === 0 || idx.length < 2 * o.minLeaf) return leaf;
    let best = null;
    for(let j = 0; j < d; j++) for(const t of thresholds[j]){
      let GL = 0, HL = 0, nl = 0; idx.forEach(i => { if(X[i][j] <= t){ GL += g[i]; HL += h[i]; nl++; } });
      if(nl < o.minLeaf || idx.length - nl < o.minLeaf) continue;
      const gain = GL * GL / (HL + o.l2) + (G - GL) * (G - GL) / (H - HL + o.l2) - G * G / (H + o.l2);
      if(!best || gain > best.gain) best = {gain, j, t};
    }
    if(!best || best.gain < 1e-6) return leaf;
    const L = [], R = []; idx.forEach(i => (X[i][best.j] <= best.t ? L : R).push(i));
    return {j: best.j, t: best.t, l: build(L, g, h, depth - 1), r: build(R, g, h, depth - 1)};
  }
  const walk = (t, x) => t.leaf != null ? t.leaf : walk(x[t.j] <= t.t ? t.l : t.r, x);
  for(let r = 0; r < o.rounds; r++){
    const p = F.map(sigmoid), g = p.map((pi, i) => y[i] - pi), h = p.map(pi => pi * (1 - pi) + 1e-9);
    const t = build(X.map((_, i) => i), g, h, o.depth); trees.push(t);
    for(let i = 0; i < n; i++) F[i] += o.lr * walk(t, X[i]);
  }
  return {predict: x => { let f = base; for(const t of trees) f += o.lr * walk(t, x); return sigmoid(f); }};
}

/* ---------- scoring ---------- */
const brier = (p, y) => (p - y) * (p - y);
const logloss = (p, y) => { p = clampP(p); return -(y * Math.log(p) + (1 - y) * Math.log(1 - p)); };
function ece(ps, ys){
  const bins = Array.from({length: 10}, () => ({n: 0, p: 0, y: 0}));
  ps.forEach((p, i) => { const b = bins[Math.min(9, Math.floor(p * 10))]; b.n++; b.p += p; b.y += ys[i]; });
  return bins.reduce((a, b) => a + (b.n ? b.n / ps.length * Math.abs(b.p / b.n - b.y / b.n) : 0), 0);
}

/* ---------- the site's own engine, run on past seasons ---------- */
function engineRun(rows, codeLoader){
  const {makeSandbox} = require("./snapshot.js");
  const sb = makeSandbox(codeLoader(), "nfl", async () => { throw new Error("offline"); });
  const T = sb.T; T.setLeague("nfl");
  const bySeason = {}; rows.forEach(r => { (bySeason[r.season] = bySeason[r.season] || []).push(r); });
  Object.keys(bySeason).forEach(season => {
    const byWeek = {}; bySeason[season].forEach(r => { (byWeek[r.week] = byWeek[r.week] || []).push(r); });
    const slots = Object.keys(byWeek).map(Number).sort((a, b) => a - b).map(w => byWeek[w].map(r => r.pg));
    T.runModel(slots);
  });
}
function toPageGame(r){
  const mkt = {homeLine: -r.spread, total: r.totalLine, mlHome: r.mlHome, mlAway: r.mlAway, spreadPriceHome: r.hso, spreadPriceAway: r.aso, overPrice: r.oo, underPrice: r.uo, provider: "closing"};
  return {id: r.id, date: r.date, state: "post", completed: true, voided: false, detail: "", neutral: r.neutral, venue: "",
    home: {code: r.home, name: r.home, color: "#333333", score: r.hs, rec: "", leaders: {}, rank: null, tid: r.home},
    away: {code: r.away, name: r.away, color: "#333333", score: r.as, rec: "", leaders: {}, rank: null, tid: r.away},
    market: (r.spread == null) ? null : mkt};
}

/* ---------- build rows from nflverse games.csv ---------- */
function gamesFromCSV(csvRows, from, to){
  const rows = [];
  csvRows.forEach(c => {
    if(c.game_type !== "REG") return;
    const season = num(c.season); if(season == null || season < from || season > to) return;
    const hs = num(c.home_score), as = num(c.away_score), spread = num(c.spread_line);
    if(hs == null || as == null) return;
    const time = /^\d{1,2}:\d{2}$/.test(c.gametime || "") ? c.gametime : "13:00";
    rows.push({id: c.game_id, season, week: num(c.week), date: `${c.gameday}T${time.padStart(5, "0")}:00-05:00`, home: c.home_team, away: c.away_team, hs, as,
      neutral: c.location === "Neutral", spread, totalLine: num(c.total_line), mlHome: num(c.home_moneyline), mlAway: num(c.away_moneyline),
      hso: num(c.home_spread_odds), aso: num(c.away_spread_odds), oo: num(c.over_odds), uo: num(c.under_odds),
      homeRest: num(c.home_rest), awayRest: num(c.away_rest), div: num(c.div_game) || 0, roof: c.roof || "", temp: num(c.temp), wind: num(c.wind)});
  });
  rows.sort((a, b) => a.season - b.season || a.week - b.week || a.date.localeCompare(b.date));
  // nflverse stores the spread as positive when the HOME team is favored. Verify that against the results instead of trusting it.
  const withS = rows.filter(r => r.spread != null);
  if(withS.length > 100){
    const xs = withS.map(r => r.spread), ys = withS.map(r => r.hs - r.as), mx = mean(xs), my = mean(ys);
    const cov = mean(xs.map((x, i) => (x - mx) * (ys[i] - my))), corr = cov / (Math.sqrt(mean(xs.map(x => (x - mx) ** 2))) * Math.sqrt(mean(ys.map(y => (y - my) ** 2))));
    if(!(corr > 0.3)) throw new Error(`Spread sign check failed (correlation ${corr.toFixed(2)}): the spread column does not mean what this script assumes.`);
  }
  rows.forEach(r => { r.pg = toPageGame(r); });
  return rows;
}

/* ---------- the walk-forward evaluation ---------- */
function runBacktest(rows, opts){
  opts = opts || {};
  const codeLoader = opts.codeLoader || (() => require("./snapshot.js").loadPageScript(path.join(ROOT, "index.html")));
  engineRun(rows, codeLoader);
  const seasons = [...new Set(rows.map(r => r.season))].sort((a, b) => a - b);
  const firstTest = seasons[0] + (opts.warmup == null ? 3 : opts.warmup);
  const usable = rows.filter(r => r.hs !== r.as);
  usable.forEach(r => {
    const dv = devig(r.mlHome, r.mlAway); r.p0 = dv ? dv.home : null; r.y = r.hs > r.as ? 1 : 0;
    r.eng = r.pg.m ? r.pg.m.margin : null; r.engP = r.pg.m ? r.pg.m.pHome : null; r.miP = r.pg.m && r.pg.m.miPHome != null ? r.pg.m.miPHome : null;
    r.adjP = r.pg.mx ? r.pg.mx.pHome : null;
    const outdoor = !/dome|closed/i.test(r.roof);
    r.f = r.p0 == null || r.eng == null ? null : {
      mkt: logit(r.p0), eng: r.eng / 10, rest: Math.max(-7, Math.min(7, (r.homeRest || 7) - (r.awayRest || 7))) / 7, div: r.div,
      dome: outdoor ? 0 : 1, wind: outdoor && r.wind != null && r.wind >= 15 ? 1 : 0, cold: outdoor && r.temp != null && r.temp < 35 ? 1 : 0, epa: r.epa == null ? null : r.epa};
  });
  const hasEPA = usable.filter(r => r.f).every(r => r.f.epa != null) && usable.some(r => r.f && r.f.epa != null);
  const sets = {
    logitMarket: r => [r.f.mkt],
    logitEngine: r => [r.f.mkt, r.f.eng],
    logitSchedule: r => [r.f.mkt, r.f.eng, r.f.rest, r.f.div, r.f.dome, r.f.wind, r.f.cold]
  };
  if(hasEPA){ sets.logitEPA = r => [r.f.mkt, r.f.eng, r.f.rest, r.f.div, r.f.dome, r.f.wind, r.f.cold, r.f.epa * 5]; }
  const gbmSet = hasEPA ? sets.logitEPA : sets.logitSchedule;
  const test = [];
  seasons.filter(s => s >= firstTest).forEach(S => {
    const train = usable.filter(r => r.season < S && r.f), te = usable.filter(r => r.season === S && r.f);
    if(train.length < 300 || !te.length) return;
    const y = train.map(r => r.y), models = {};
    Object.keys(sets).forEach(k => { models[k] = fitLogit(train.map(sets[k]), y, 1); });
    models.gbm = fitGBM(train.map(gbmSet), y);
    te.forEach(r => {
      r.p = {market: r.p0, spread: cdf((r.spread == null ? 0 : r.spread) / 13.4), engine: clampP(r.engP), marketInformed: clampP(r.miP == null ? r.p0 : r.miP), adjusted: clampP(r.adjP)};
      Object.keys(sets).forEach(k => { r.p[k] = models[k].predict(sets[k](r)); });
      r.p.gbm = models.gbm.predict(gbmSet(r));
      test.push(r);
    });
  });
  const names = {market: "Market (closing moneyline, vig removed)", spread: "Closing spread turned into a probability", engine: "Site engine: ratings only (live headline model)",
    marketInformed: "Site engine: market-informed blend", adjusted: "Site engine: ratings plus schedule adjustments (experimental)", logitMarket: "Logistic regression: market only (recalibration)",
    logitEngine: "Logistic regression: market + engine margin", logitSchedule: "Logistic regression: + rest, division, roof, wind, cold", logitEPA: "Logistic regression: + team EPA per play", gbm: "Gradient boosting (same features)"};
  const keys = Object.keys(names).filter(k => test.length && test[0].p[k] != null);
  const models = {};
  keys.forEach(k => {
    const ps = test.map(r => r.p[k]), ys = test.map(r => r.y), pm = test.map(r => r.p.market);
    const acc = test.filter(r => (r.p[k] >= 0.5 ? 1 : 0) === r.y).length;
    const d = test.map((r, i) => brier(ps[i], ys[i]) - brier(pm[i], ys[i]));
    const bets = {};
    [0.03, 0.05].forEach(thr => {
      const profits = [];
      test.forEach(r => {
        const eh = r.p[k] - r.p.market, ea = -eh;
        let side = null; if(eh >= thr) side = "home"; else if(ea >= thr) side = "away"; if(!side) return;
        const price = side === "home" ? r.mlHome : r.mlAway, won = (side === "home") === (r.y === 1);
        profits.push(won ? decOdds(price) - 1 : -1);
      });
      bets[thr] = {n: profits.length, wins: profits.filter(x => x > 0).length, roi: mean(profits), roiCI: bootCI(profits, 2000, 7)};
    });
    models[k] = {name: names[k], n: test.length, accuracy: acc / test.length, accuracyCI: wilson(acc, test.length), brier: mean(ps.map((p, i) => brier(p, ys[i]))), logloss: mean(ps.map((p, i) => logloss(p, ys[i]))),
      ece: ece(ps, ys), brierVsMarket: {mean: mean(d), ci: bootCI(d, 2000, 11)}, bets};
  });
  const fav = test.map(r => { const home = r.mlHome < r.mlAway, price = home ? r.mlHome : r.mlAway, won = home === (r.y === 1); return {price, won, profit: won ? decOdds(price) - 1 : -1}; });
  const buckets = [[-100000, -300], [-300, -200], [-200, -150], [-150, -100]].map(([lo, hi]) => {
    const g = fav.filter(f => f.price >= lo && f.price < hi || (hi === -100 && f.price === -100));
    return {range: `${lo <= -100000 ? "heavier than -300" : lo + " to " + hi}`, n: g.length, favoriteWinRate: g.length ? g.filter(f => f.won).length / g.length : null, roiBettingFavorite: mean(g.map(f => f.profit))};
  });
  const calibration = keys.reduce((acc, k) => {
    acc[k] = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 1.01]].map(([lo, hi]) => {
      const g = test.filter(r => { const pw = Math.max(r.p[k], 1 - r.p[k]); return pw >= lo && pw < hi; });
      return {lo, n: g.length, predicted: g.length ? mean(g.map(r => Math.max(r.p[k], 1 - r.p[k]))) : null, actual: g.length ? g.filter(r => (r.p[k] >= 0.5 ? 1 : 0) === r.y).length / g.length : null};
    }); return acc;
  }, {});
  const bySeason = seasons.filter(s => s >= firstTest).map(s => {
    const g = test.filter(r => r.season === s); if(!g.length) return null;
    const row = {season: s, n: g.length};
    ["market", "engine", "gbm"].forEach(k => { if(g[0].p[k] != null) row[k] = {accuracy: g.filter(r => (r.p[k] >= 0.5 ? 1 : 0) === r.y).length / g.length, brier: mean(g.map(r => brier(r.p[k], r.y)))}; });
    return row;
  }).filter(Boolean);
  return {generated: new Date().toISOString(), data: "nflverse games.csv (closing lines) regular season", seasons: [seasons[0], seasons[seasons.length - 1]], firstTestSeason: firstTest,
    gamesTested: test.length, gamesSkippedNoMoneyline: usable.filter(r => r.p0 == null && r.season >= firstTest).length, usedEPA: hasEPA, variantsTested: keys.length - 1,
    notes: ["Every prediction uses only earlier games; machine-learning models are fit on earlier seasons only.", "Closing lines are the strictest test: bets would really have been placed earlier at prices that may differ.",
      `${keys.length - 1} model variants were compared against the market. With that many comparisons, a 95% interval is optimistic: trust only large, stable gains.`,
      "Return per unit is flat 1-unit bets on the side the model likes more than the market by the stated margin, at closing moneyline prices, after the bookmaker's margin."],
    models, favoritesByPrice: buckets, calibration, bySeason};
}

/* ---------- optional team EPA from nflverse play-by-play ---------- */
async function addEPA(rows, seasons, fetchImpl){
  const stats = {};   // game_id -> team -> {off:{epa,n}, def:{epa,n}}
  for(const season of seasons){
    try{
      const res = await fetchImpl(PBP_URL(season)); if(!res.ok) throw new Error("HTTP " + res.status);
      const buf = Buffer.from(await res.arrayBuffer()), text = zlib.gunzipSync(buf).toString("utf8");
      const lines = text.split(/\r?\n/); const head = parseCSVLine(lines[0]), ix = n => head.indexOf(n);
      const iG = ix("game_id"), iO = ix("posteam"), iD = ix("defteam"), iE = ix("epa"), iP = ix("play_type"), iT = ix("season_type");
      if([iG, iO, iD, iE, iP].some(i => i < 0)) throw new Error("unexpected play-by-play columns");
      let pend = "";
      for(let k = 1; k < lines.length; k++){
        pend = pend ? pend + "\n" + lines[k] : lines[k];
        if((pend.match(/"/g) || []).length % 2) continue;   // a quoted field continues on the next line
        const f = parseCSVLine(pend); pend = "";
        if(iT >= 0 && f[iT] !== "REG") continue;
        const e = num(f[iE]); if(e == null || (f[iP] !== "pass" && f[iP] !== "run") || !f[iO] || !f[iD]) continue;
        const g = stats[f[iG]] = stats[f[iG]] || {};
        const o = g[f[iO]] = g[f[iO]] || {off: {epa: 0, n: 0}, def: {epa: 0, n: 0}}, d = g[f[iD]] = g[f[iD]] || {off: {epa: 0, n: 0}, def: {epa: 0, n: 0}};
        o.off.epa += e; o.off.n++; d.def.epa += e; d.def.n++;
      }
    }catch(err){ console.log(`EPA for ${season} unavailable: ${err.message}`); }
  }
  // pre-game exponentially weighted net EPA per team (earlier games only; carries across seasons)
  const state = {};
  const order = rows.slice().sort((a, b) => a.date.localeCompare(b.date));
  order.forEach(r => {
    const s = stats[r.id];
    const net = t => { const st = state[t]; return st && st.w > 0 ? st.net / st.w : null; };
    const h = net(r.home), a = net(r.away);
    r.epa = (h != null && a != null) ? h - a : null;
    if(s && s[r.home] && s[r.away]){
      [r.home, r.away].forEach(t => {
        const x = s[t]; if(!x.off.n || !x.def.n) return;
        const st = state[t] = state[t] || {net: 0, w: 0};
        st.net = st.net * 0.88 + (x.off.epa / x.off.n - x.def.epa / x.def.n); st.w = st.w * 0.88 + 1;
      });
    }
  });
}

function toMarkdown(res){
  const pct = v => v == null ? "-" : (v * 100).toFixed(1) + "%", f3 = v => v == null ? "-" : v.toFixed(4);
  const ci = c => c ? `${(c[0] * 100).toFixed(1)}% to ${(c[1] * 100).toFixed(1)}%` : "-";
  const roi = b => b && b.n ? `${(b.roi * 100).toFixed(1)}% (${b.n} bets, 95% range ${(b.roiCI[0] * 100).toFixed(1)}% to ${(b.roiCI[1] * 100).toFixed(1)}%)` : "no bets";
  let md = `# NFL backtest\n\nSeasons ${res.seasons[0]}-${res.seasons[1]} (tested ${res.firstTestSeason}+), ${res.gamesTested} games, EPA features: ${res.usedEPA ? "yes" : "no"}.\n\n| Model | Accuracy (95% range) | Brier | Log loss | ECE | Brier vs market (95% range) | ROI at +3% edge | ROI at +5% edge |\n|---|---|---|---|---|---|---|---|\n`;
  Object.keys(res.models).forEach(k => { const m = res.models[k]; md += `| ${m.name} | ${pct(m.accuracy)} (${ci(m.accuracyCI)}) | ${f3(m.brier)} | ${f3(m.logloss)} | ${f3(m.ece)} | ${f3(m.brierVsMarket.mean)} (${m.brierVsMarket.ci ? m.brierVsMarket.ci.map(f3).join(" to ") : "-"}) | ${roi(m.bets[0.03])} | ${roi(m.bets[0.05])} |\n`; });
  return md + `\nNegative "Brier vs market" means better than the market. If its range includes 0, there is no demonstrated improvement.\n\n` + res.notes.map(n => "- " + n).join("\n") + "\n";
}
async function main(){
  const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
  const from = Number(arg("from", 2010)), to = Number(arg("to", new Date().getFullYear()));
  const csv = arg("file") ? fs.readFileSync(arg("file"), "utf8") : await (await fetch(GAMES_URL)).text();
  const rows = gamesFromCSV(parseCSV(csv), from, to);
  if(rows.length < 500) throw new Error("Too few games loaded: " + rows.length);
  if(process.env.PBP === "1") await addEPA(rows, [...new Set(rows.map(r => r.season))], fetch);
  const res = runBacktest(rows);
  const dir = path.join(ROOT, "data", "backtest"); fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, "nfl.json"), JSON.stringify(res, null, 1) + "\n");
  fs.writeFileSync(path.join(dir, "nfl.md"), toMarkdown(res));
  console.log(toMarkdown(res));
  process.exit(0);
}
if(require.main === module) main().catch(e => { console.error("Backtest failed:", e.message); process.exit(1); });
module.exports = {parseCSV, parseCSVLine, fitLogit, fitGBM, gamesFromCSV, runBacktest, devig, bootCI, wilson, ece, brier, logloss, toMarkdown, addEPA, cdf};
