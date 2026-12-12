#!/usr/bin/env node
// Saves pregame predictions to data/archive/<league>.json so there is a shared, public record.
// It runs the website's own engine (index.html) headlessly, so the saved picks are exactly what the site shows.
// Rules: a saved prediction is never edited. Only separate fields (lastPregame, closing, result) are added around it.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const delay = ms => new Promise(r => setTimeout(r, ms));

function loadPageScript(file){
  const html = fs.readFileSync(file, "utf8");
  const m = html.match(/<script>([\s\S]*)<\/script>/);
  if(!m) throw new Error("No script found in " + file);
  return m[1];
}
function makeSandbox(code, league, fetchImpl){
  const noop = () => {}, els = {};
  const mk = id => ({id, innerHTML: "", textContent: "", value: "", checked: false, hidden: false, style: {}, dataset: {}, classList: {add: noop, remove: noop},
    setAttribute: noop, addEventListener: noop, querySelector: () => null, closest: () => null});
  const doc = {getElementById: id => els[id] || (els[id] = mk(id)), addEventListener: noop, querySelector: () => null, querySelectorAll: () => []};
  const mem = {};
  const localStorage = {getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }};
  const ctx = {document: doc, localStorage, fetch: fetchImpl, console: {error: noop, log: noop}, setTimeout, clearTimeout, Intl, Date, Math, JSON, Promise, AbortController,
    navigator: {}, location: {protocol: "https:", hash: "#" + league}, history: {pushState: noop}, addEventListener: noop};
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(code + ";globalThis.__t={load,runModel,setLeague,get SLOTS(){return SLOTS},get LG(){return LG},P:{gradeATS,gradeTotal,devig,profitUnit,beProb,evUnit,reliability,fitCalibrator,applyCalibrator,fitIsotonic,fitShrinkW,buildEst,mcDist,closedDist,agreementOf,compareRelease,STALE_MS,CONF_SIMS,W_REF}};", ctx);
  return {T: ctx.__t, mem};
}
async function runLeague(code, league, fetchImpl){
  const sb = makeSandbox(code, league, fetchImpl);
  await sb.T.load(true);
  await delay(50);
  const fresh = JSON.parse(sb.mem["pw2:archive:" + league] || "{}");
  const games = [];
  sb.T.SLOTS.forEach(s => (s._games || []).forEach(g => games.push(g)));
  return {fresh, games};
}
const pickMarket = m => m ? {homeLine: m.homeLine, total: m.total, mlHome: m.mlHome, mlAway: m.mlAway, spreadPriceHome: m.spreadPriceHome,
  spreadPriceAway: m.spreadPriceAway, overPrice: m.overPrice, underPrice: m.underPrice, provider: m.provider} : null;

// Tamper-evident log: every record carries the hash of its frozen fields and the hash of the record before it.
// Editing or deleting any earlier record breaks every later hash, and the gate script fails the build.
const FROZEN = ["id", "league", "predictedAt", "kickoff", "modelVersion", "confVersion", "home", "away", "market", "baseline", "est", "inputs"];
function canonical(v){
  if(Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if(v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
  return JSON.stringify(v === undefined ? null : v);
}
function hashRecord(rec, prevHash){
  const o = {}; FROZEN.forEach(k => { if(rec[k] !== undefined) o[k] = rec[k]; });
  return crypto.createHash("sha256").update((prevHash || "") + canonical(o)).digest("hex");
}
const byOrder = a => Object.values(a).sort((x, y) => Date.parse(x.predictedAt) - Date.parse(y.predictedAt) || String(x.id).localeCompare(String(y.id)));
function verifyChain(archive){
  const bad = []; let prev = "";
  byOrder(archive).forEach(r => {
    if(!r.hash){ bad.push({id: r.id, why: "no hash (written before the chain existed)"}); return; }
    if(r.prevHash !== prev) bad.push({id: r.id, why: "chain broken: a record before it was changed or removed"});
    if(hashRecord(r, r.prevHash) !== r.hash) bad.push({id: r.id, why: "frozen fields were edited after logging"});
    prev = r.hash;
  });
  return bad;
}
// existing = what is already in the repo; fresh = predictions the engine just made; games = every game it saw this run
function mergeArchive(existing, fresh, games, nowIso){
  const out = {}; Object.keys(existing || {}).forEach(k => { out[k] = existing[k]; });
  let added = 0, closed = 0, refreshed = 0;
  Object.keys(fresh || {}).forEach(id => {
    if(!out[id]){ out[id] = Object.assign({}, fresh[id], {source: "server"}); added++; }   // first sighting wins; an existing record is never replaced
  });
  // chain any record that does not have a hash yet, in the order the picks were made
  let prev = ""; byOrder(out).forEach(r => { if(!r.hash){ r.prevHash = prev; r.hash = hashRecord(r, prev); } prev = r.hash; });
  const byId = {}; (games || []).forEach(g => { byId[g.id] = g; });
  const now = Date.parse(nowIso);
  Object.keys(out).forEach(id => {
    const rec = out[id], g = byId[id]; if(!g) return;
    if(!g.completed && !g.voided && g.market && Date.parse(g.date) > now){
      rec.lastPregame = {observedAt: nowIso, market: pickMarket(g.market)};   // latest line seen before kickoff, kept apart from the frozen prediction
      refreshed++;
    }
    if(g.completed && !rec.result && g.home.score != null && g.away.score != null){
      rec.result = {homeScore: g.home.score, awayScore: g.away.score, recordedAt: nowIso};
      rec.closing = rec.lastPregame ? rec.lastPregame : (g.market ? {observedAt: nowIso, market: pickMarket(g.market)} : null);
      closed++;
    }
    if(g.voided && !rec.voided) rec.voided = true;
  });
  return {archive: out, added, closed, refreshed};
}
async function main(){
  const leagues = (process.env.LEAGUES || "nfl,cfb,nba,ncaab").split(",").map(x => x.trim()).filter(Boolean);
  const code = loadPageScript(path.join(ROOT, "index.html"));
  const dir = path.join(ROOT, "data", "archive"); fs.mkdirSync(dir, {recursive: true});
  for(const league of leagues){
    try{
      const {fresh, games} = await runLeague(code, league, fetch);
      const file = path.join(dir, league + ".json");
      const existing = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      const r = mergeArchive(existing, fresh, games, new Date().toISOString());
      fs.writeFileSync(file, JSON.stringify(r.archive, null, 1) + "\n");
      console.log(`${league}: ${Object.keys(r.archive).length} records (+${r.added} new, ${r.closed} graded, ${r.refreshed} lines refreshed)`);
    }catch(e){ console.error(`${league}: failed (${e.message})`); }   // one league failing must not block the others
  }
  process.exit(0);
}
if(require.main === module) main();
module.exports = {canonical, hashRecord, verifyChain, byOrder, mergeArchive, makeSandbox, runLeague, loadPageScript, pickMarket};
