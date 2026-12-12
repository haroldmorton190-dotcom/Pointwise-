#!/usr/bin/env node
// Build gate. Exits 1 (fails the build) when, in any league and market of the public pick log:
//   - a confidence bucket's average displayed score exceeds its realized win rate by more than 3 points (buckets of 30+ picks),
//   - calibration error (ECE) is above 0.05 (30+ picks),
//   - a pick was published from stale data (older than 60 minutes), or
//   - a logged record was edited or removed (hash chain).
// With too few graded picks it reports "not evaluable" and passes, unless GATE_STRICT=1.
"use strict";
const fs = require("fs"), path = require("path");
const {pure} = require("./pure.js");
const {verifyChain} = require("./snapshot.js");
const {gradeRecord} = require("./report.js");
const ROOT = path.resolve(__dirname, "..");
const LIMITS = {bucketGap: 0.03, ece: 0.05, minBucket: 30, minTotal: 30};

function gate(archive, name, limits){
  const L = Object.assign({}, LIMITS, limits || {}), P = pure(), failures = [], notes = [];
  verifyChain(archive).forEach(b => failures.push(`${name}: record ${b.id}: ${b.why}`));
  Object.values(archive).forEach(rec => {
    const age = rec.inputs && rec.inputs.ageMs;
    if(age != null && age > P.STALE_MS) failures.push(`${name}: record ${rec.id} was published from data ${Math.round(age / 60000)} minutes old (limit 60)`);
    if(rec.est && Object.values(rec.est).some(e => e && e.freshKnown && e.ageMs > P.STALE_MS)) failures.push(`${name}: record ${rec.id} scored stale inputs`);
  });
  ["ml", "ats", "ou"].forEach(k => {
    const ps = [], ys = [];
    Object.values(archive).forEach(rec => {
      const e = rec.est && rec.est[k], g = gradeRecord(rec); if(!e || !g || !g[k] || (g[k].res !== "W" && g[k].res !== "L")) return;
      ps.push(e.conf); ys.push(g[k].res === "W" ? 1 : 0);
    });
    if(ps.length < L.minTotal){ notes.push(`${name} ${k}: not evaluable (${ps.length} graded picks, ${L.minTotal} needed)`); return; }
    const rel = P.reliability(ps, ys);
    rel.bins.forEach(b => { if(b.n >= L.minBucket && b.avg - b.rate > L.bucketGap) failures.push(`${name} ${k}: bucket ${Math.round(b.lo * 100)}-${Math.round(Math.min(b.hi, 1) * 100)}% shows ${(b.avg * 100).toFixed(1)}% but won ${(b.rate * 100).toFixed(1)}% (${b.n} picks)`); });
    if(rel.ece > L.ece) failures.push(`${name} ${k}: calibration error ${rel.ece.toFixed(3)} is above ${L.ece}`);
    notes.push(`${name} ${k}: ${ps.length} graded picks, calibration error ${rel.ece.toFixed(3)}, Brier ${rel.brier.toFixed(3)}`);
  });
  return {failures, notes};
}
function main(){
  const dir = path.join(ROOT, "data", "archive"); let fails = [], notes = [], seen = 0;
  if(fs.existsSync(dir)) fs.readdirSync(dir).filter(f => f.endsWith(".json")).forEach(f => { seen++; const r = gate(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), f.replace(/\.json$/, "")); fails = fails.concat(r.failures); notes = notes.concat(r.notes); });
  notes.forEach(n => console.log("note:", n));
  if(!seen) console.log("note: no pick log yet (data/archive is empty), nothing to evaluate");
  if(process.env.GATE_STRICT === "1" && notes.some(n => /not evaluable/.test(n))) fails.push("GATE_STRICT: not enough graded picks to evaluate");
  fails.forEach(f => console.error("FAIL:", f));
  process.exit(fails.length ? 1 : 0);
}
if(require.main === module) main();
module.exports = {gate, LIMITS};
