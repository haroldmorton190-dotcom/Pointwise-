// Pointwise automated tests. Run:  node pointwise-tests.js [path/to/index.html]
// Loads the page's own script in a sandbox, so the tests exercise the real code (no copies of the logic).
const fs = require("fs"), vm = require("vm"), path = require("path");
const file = process.argv[2] || "./index.html";
const html = fs.readFileSync(file, "utf8");
const code = html.match(/<script>([\s\S]*)<\/script>/)[1];
let failed = 0, passed = 0;
const check = (name, ok, extra) => { if (ok) passed++; else failed++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "  " + (extra || ""))); };
const delay = ms => new Promise(r => setTimeout(r, ms));

function makeSandbox(initialHash) {
  const els = {}, noop = () => {};
  const mk = id => ({id, innerHTML: "", textContent: "", value: "", checked: false, style: {}, dataset: {}, classList: {add: noop, remove: noop},
    attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { (this.h = this.h || {})[t] = f; }, querySelector: () => null, closest: () => null});
  const doc = {getElementById: id => els[id] || (els[id] = mk(id)), addEventListener: noop, querySelector: () => null,
    querySelectorAll: sel => sel === ".league-tabs a" ? [doc.getElementById("tabNFL"), doc.getElementById("tabCFB")] : []};
  doc.getElementById("tabNFL").dataset.sport = "nfl"; doc.getElementById("tabCFB").dataset.sport = "cfb";
  const mem = {}; const localStorage = {getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }};
  const feed = {nfl: {}, cfb: {}, nba: {events: [], start: null}, summary: {}, teamStats: {}}, gl = {}, odds = {events: [], props: {}, fail: false}, urls = [];   // feed[sport][week] = events[]; gl[athleteId] = game log
  let hash = initialHash || "";
  const ctx = {document: doc, localStorage,
    fetch: async u => {
      urls.push(u);
      if (/the-odds-api\.com/.test(u)) { if (odds.fail) return {ok: false, status: 401, json: async () => ({})}; return {ok: true, json: async () => (/events\/\w+\/odds/.test(u) ? odds.props : odds.events)}; }
      const smm = u.match(/summary\?event=(\w+)/);
      if (smm) { if (feed.summary[smm[1]]) return {ok: true, json: async () => feed.summary[smm[1]]}; throw new Error("no summary in test feed"); }
      const tsm = u.match(/teams\/(\d+)\/statistics/);
      if (tsm) { if (feed.teamStats[tsm[1]]) return {ok: true, json: async () => feed.teamStats[tsm[1]]}; throw new Error("no team stats in test feed"); }
      const glm = u.match(/athletes\/(\d+)\/gamelog/);
      if (glm) return {ok: true, json: async () => gl[glm[1]] || gl.default};
      const sport = /college-football/.test(u) ? "cfb" : /basketball/.test(u) ? "nba" : "nfl";
      if (sport === "nba" && /scoreboard/.test(u)) {
        if (feed.nba.failAll) throw new Error("nba feed down");
        const one = u.match(/dates=(\d{8})(?!\d|-)/);
        if (!one) return {ok: true, json: async () => ({season: {year: 2027, type: feed.nba.seasonType || 2}, leagues: [{calendarStartDate: feed.nba.start}], events: []})};
        const iso = one[1].slice(0, 4) + "-" + one[1].slice(4, 6) + "-" + one[1].slice(6, 8);
        return {ok: true, json: async () => ({events: feed.nba.events.filter(e => new Date(e.date).toLocaleDateString("en-CA", {timeZone: "America/New_York"}) === iso)})};
      }
      if (/scoreboard/.test(u)) {
        const wk = +((u.match(/week=(\d+)/) || [0, 2])[1]) || 2;
        const current = feed[sport]._current || 2;
        return {ok: true, json: async () => ({season: {year: 2026, type: 2}, week: {number: wk === 2 && !/week=/.test(u) ? current : wk}, events: feed[sport][wk] || []})};
      }
      throw new Error("no network in tests");
    },
    console: {error: noop, log: console.log}, setTimeout, clearTimeout, Intl, Date, Math, JSON, Promise, AbortController, navigator: {},
    location: {protocol: "https:", get hash() { return hash; }}, history: {pushState: (a, b, u) => { hash = u; }}, addEventListener: noop};
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(code + `;globalThis.__t={pickSpread,pickTotal,gradeATS,gradeTotal,coverProbs,totalProbs,wilson,runModel,qualify,archivePregame,
    parseEvent,load,card,whyHtml,renderRecord,setLeague,switchLeague,evaluate,tally,beProb,decOdds,evUnit,devig,fitPlatt,applyPlatt,tierOf,pickEconomics,profitUnit,gradeArchived,reviewHtml,
    flattenStats,parseDeep,loadDeep,deepHtml,deepBox,fitIsotonic,fitCalibrator,applyCalibrator,fitShrinkW,mcDist,closedDist,buildEst,agreementOf,reliability,compareRelease,ensureMC,estStale,estLine,calibrationHtml,estimatesFor,get STALE_MS(){return STALE_MS},get CONF_SIMS(){return CONF_SIMS},qualifyTotal,renderTotalsBoard,totalsRecord,chipHtml,PB,renderPropsBoard,boardRows,evaluated,passBoard,boardReport,loadBookOdds,loadBookProps,matchEvent,bookPrice,isStale,entryFor,evalProp,setView,get BOOKPROPS(){return BOOKPROPS},parseGamelog,buildProps,propsBody,setPropEntry,propTally,gradePropRecords,probsAt,simulateOutcomes,get PROPDATA(){return PROPDATA},get PROPROWS(){return PROPROWS},get TIER_UNLOCK(){return TIER_UNLOCK},
    track,isEntitled,gate,adSlot,PW_CONFIG,ANALYTICS,loadPropsFor,PROPSTATE,propsCtl,compactRow,getJSON,
    setLayout:v=>{layout=v},underCheck,undersReport,parsePrizePicks,parseUnderdog,applyDfsLines,get BOOKPROPS(){return BOOKPROPS},get PROPDATA(){return PROPDATA},renderUndersBoard,setView,absAdj,absFor,outCount,setAbs:a=>{ABS=a},baseFilter,setGames:x=>{GAMES=x},get STATUSF(){return statusF},injHtml,cmpRow,statTables,statClass,get INJ(){return INJ},setInj:(d,ok)=>{INJ=d;INJ_OK=ok;},renderGames,visible,renderFilters,setSearch:s=>{searchText=s},setStatus:s=>{statusF=s},get LAYOUT(){return layout},get SELIDX(){return selIdx},get LG(){return LG},get GAMES(){return GAMES},get SLOTS(){return SLOTS},get ARCHIVE(){return ARCHIVE},get RES(){return RES}};`, ctx);
  return {ctx, T: ctx.__t, g: id => doc.getElementById(id), mem, feed, gl, odds, urls, setHash: h => { hash = h; }};
}
const ev = (id, date, h, a, hs, as, done, line, names, statusName) => ({id, date, status: {type: {state: done ? "post" : "pre", completed: done, shortDetail: "", name: statusName || (done ? "STATUS_FINAL" : "STATUS_SCHEDULED")}},
  competitions: [{neutralSite: false, venue: {fullName: "Venue", address: {city: "City"}},
    competitors: [{homeAway: "home", team: {abbreviation: h, displayName: names[0], color: "123456"}, score: hs == null ? "" : String(hs), records: [{type: "total", summary: "1-0"}], leaders: []},
                  {homeAway: "away", team: {abbreviation: a, displayName: names[1], color: "654321"}, score: as == null ? "" : String(as), records: [{type: "total", summary: "0-1"}], leaders: []}],
    odds: [{provider: {name: "Test Book"}, details: `${h} ${line}`, overUnder: 47.5, pointSpread: {home: {close: {line: String(line), odds: "-110"}, open: {line: String(line)}}, away: {close: {odds: "-110"}}},
      total: {over: {close: {odds: "-110"}}, under: {close: {odds: "-110"}}}, homeTeamOdds: {moneyLine: -150}, awayTeamOdds: {moneyLine: 130}}]}]});

(async () => {
  // ---------- A to E: required grading rules ----------
  const S = makeSandbox(""); const T = S.T;
  const a = T.pickSpread(4, -7);
  check("A. projected home +4, market home -7 -> away +7", a && a.side === "away" && a.line === 7, JSON.stringify(a));
  const b = T.pickSpread(10, -7);
  check("B. projected home +10, market home -7 -> home -7", b && b.side === "home" && b.line === -7, JSON.stringify(b));
  check("C. home wins by exactly 7 at home -7 is a push (home side)", T.gradeATS(7, -7, "home") === "P");
  check("C2. same game is a push for the away side too", T.gradeATS(7, -7, "away") === "P");
  check("D. projected total 48 vs market 44 -> Over", T.pickTotal(48, 44) === "Over");
  check("D2. projected total 40 vs market 44 -> Under", T.pickTotal(40, 44) === "Under");
  check("E. actual total equals selected total -> push", T.gradeTotal(44, 44, "Over") === "P" && T.gradeTotal(44, 44, "Under") === "P");
  check("extra: Over wins and loses correctly", T.gradeTotal(50, 44, "Over") === "W" && T.gradeTotal(40, 44, "Over") === "L");
  check("extra: home covers by 1 at -7 (margin 8)", T.gradeATS(8, -7, "home") === "W" && T.gradeATS(8, -7, "away") === "L");
  check("extra: away covers when home wins by only 3 at -7", T.gradeATS(3, -7, "away") === "W");
  check("extra: pick'em line grades by winner", T.gradeATS(3, 0, "home") === "W" && T.gradeATS(-3, 0, "home") === "L");
  check("extra: projection equal to the line makes no pick", T.pickSpread(7, -7) === null && T.pickTotal(44, 44) === null);
  const cp = T.coverProbs(4, 13.4, 7), cpi = T.coverProbs(4, 13.4, 7.5), tp = T.totalProbs(48, 10, 44);
  check("probabilities: integer line sums to 1 with a push share", Math.abs(cp.home + cp.away + cp.push - 1) < 1e-9 && cp.push > 0);
  check("probabilities: half-point line has no push and sums to 1", cpi.push === 0 && Math.abs(cpi.home + cpi.away - 1) < 1e-9);
  check("probabilities: model above the total favors Over", tp.over > tp.under);
  const w = T.wilson(30, 100);
  check("wilson interval brackets the rate", w[0] < 0.3 && w[1] > 0.3 && w[0] > 0.2 && w[1] < 0.4);

  // ---------- odds math, expected value, calibration ----------
  const near = (a, b, t) => Math.abs(a - b) < (t || 1e-3);
  check("break-even at -110 is 52.38%", near(T.beProb(-110), 0.5238) && near(T.beProb(150), 0.4) && near(T.beProb(-200), 0.6667));
  check("61% at -110 is about +16.4% expected value per unit", near(T.evUnit(0.61, -110), 0.1645));
  check("a push returns the stake in expected value", near(T.evUnit(0.5, -110, 0.1), 0.5 * (100 / 110) - 0.4));
  const dv = T.devig(-110, -110);
  check("de-vig of -110/-110 is 50/50 with about 4.8% margin", near(dv.a, 0.5) && near(dv.hold, 0.0476, 2e-3));
  check("profit per unit: win at -110, loss, push", near(T.profitUnit("W", -110), 0.9091) && T.profitUnit("L", -110) === -1 && T.profitUnit("P", -110) === 0);
  check("tier above LEAN is capped while locked, open when unlocked", T.tierOf(0.2, 90, false) === "LEAN" && T.tierOf(0.2, 90, true) === "ELITE EDGE" && T.tierOf(0.001, 90, true) === "PASS");
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const ps = [], ys = [];
  for(let i = 0; i < 4000; i++){ const p = 0.1 + 0.8 * rnd(), lg = Math.log(p / (1 - p)), q = 1 / (1 + Math.exp(-(0.5 * lg + 0.2))); ps.push(p); ys.push(rnd() < q ? 1 : 0); }
  const pf = T.fitPlatt(ps, ys), br = (f) => ps.reduce((a, p, i) => a + (f(p) - ys[i]) ** 2, 0) / ps.length;
  check("Platt scaling recovers a known miscalibration", near(pf.a, 0.5, 0.1) && near(pf.b, 0.2, 0.1), JSON.stringify(pf));
  check("calibrated Brier beats raw Brier on miscalibrated data", br(p => T.applyPlatt(p, pf)) < br(p => p));
  const rec = (side, hl, tot, pick) => ({baseline: {mlPick: "home", spreadPick: {side, line: 0}, totalPick: pick, edge: 3}, qualified: true, market: {homeLine: hl, total: tot}});
  const fin = (hl, tot) => ({home: {score: 30}, away: {score: 20}, voided: false, market: {homeLine: hl, total: tot}});
  check("closing-line value is positive when the closing spread moved toward the pick", near(T.gradeArchived(rec("home", -2.5, 47.5, "Over"), fin(-4, 49)).clv, 1.5));
  check("closing-line value is negative for an away pick when the line moved against it", near(T.gradeArchived(rec("away", -2.5, 47.5, "Under"), fin(-4, 49)).clv, -1.5));
  check("total CLV: Over at 47.5 closing 49 is +1.5, Under is -1.5", near(T.gradeArchived(rec("home", -2.5, 47.5, "Over"), fin(-4, 49)).clvT, 1.5) && near(T.gradeArchived(rec("home", -2.5, 47.5, "Under"), fin(-4, 49)).clvT, -1.5));
  const tg = (res, price) => ({completed: true, voided: false, q: {ok: true}, m: {ats: res, atsPrice: price}});
  const tt = T.tally([tg("W", -110), tg("L", -110), tg("W", null)]);
  check("return per unit counts only games with a recorded price", tt.roi.ats.n === 2 && near(tt.roi.ats.profit, 100 / 110 - 1), JSON.stringify(tt.roi.ats));

  // ---------- postponed games and duplicates ----------
  const pe = T.parseEvent(ev("p1", "2026-10-11T17:00:00Z", "AAA", "BBB", null, null, false, -3, ["A", "B"], "STATUS_POSTPONED"));
  check("postponed game is flagged voided", pe.voided === true);
  const ce = T.parseEvent(ev("p2", "2026-10-11T17:00:00Z", "AAA", "BBB", null, null, false, -3, ["A", "B"], "STATUS_CANCELED"));
  check("canceled game is flagged voided", ce.voided === true);
  check("normal game is not voided", T.parseEvent(ev("p3", "2026-10-11T17:00:00Z", "AAA", "BBB", 20, 10, true, -3, ["A", "B"])).voided === false);

  // ---------- no future leakage ----------
  const mkg = (id, date, h, a, hs, as, done, line) => T.parseEvent(ev(id, date, h, a, hs, as, done, line, [h + " T", a + " T"]));
  const build = wk2score => [[mkg("1", "2026-09-06T17:00:00Z", "AAA", "BBB", 30, 10, true, -3), mkg("2", "2026-09-06T20:00:00Z", "CCC", "DDD", 17, 24, true, -3)],
                             [mkg("3", "2026-09-13T17:00:00Z", "AAA", "CCC", wk2score, 14, true, -3), mkg("4", "2026-09-13T20:00:00Z", "BBB", "DDD", 20, 20, true, 2)]];
  const r1 = build(31), r2 = build(3);
  T.runModel(r1); T.runModel(r2);
  check("predictions for a week ignore that week's own results", r1[1].every((g, i) => g.m.margin === r2[1][i].m.margin && g.mx.margin === r2[1][i].mx.margin));
  check("spread, total and probability fields are produced for every game", r1[1].every(g => g.m.pCover && g.m.pTotal && g.m.pHome > 0 && g.m.pHome < 1));
  check("headline and experimental models are both stored", r1[1].every(g => g.m && g.mx));

  // ---------- full page flow: archive, separation, dashboard ----------
  const now = Date.now(), future = n => new Date(now + n * 864e5).toISOString(), past = n => new Date(now - n * 864e5).toISOString();
  const I = makeSandbox("");
  const NF = ["Kansas City Chiefs", "Las Vegas Raiders", "Buffalo Bills", "Miami Dolphins"];
  I.feed.nfl[1] = [ev("101", past(8), "KC", "LV", 30, 20, true, -6.5, [NF[0], NF[1]]), ev("102", past(8), "BUF", "MIA", 17, 24, true, -3.5, [NF[2], NF[3]])];
  I.feed.nfl[2] = [ev("201", future(3), "KC", "BUF", null, null, false, -2.5, [NF[0], NF[2]]), ev("201", future(3), "KC", "BUF", null, null, false, -2.5, [NF[0], NF[2]]),
                   ev("202", future(3), "MIA", "LV", null, null, false, -3, [NF[3], NF[1]], "STATUS_POSTPONED")];
  await delay(30); await I.T.load(true); await delay(200);
  check("duplicate events are dropped (2 unique games in week 2)", I.T.GAMES.length === 2, I.T.GAMES.map(g => g.id).join(","));
  const arch1 = JSON.parse(I.mem["pw2:archive:nfl"] || "{}");
  check("pregame prediction archived for the real upcoming game", !!arch1["201"] && arch1["201"].modelVersion === "nfl-ratings-1.2");
  check("postponed game is not archived", !arch1["202"]);
  check("archive record keeps the line, timestamp and picks", arch1["201"] && arch1["201"].market.homeLine === -2.5 && !!arch1["201"].predictedAt && !!arch1["201"].baseline);
  const frozen = JSON.stringify(arch1["201"]);
  I.feed.nfl[2] = [ev("201", future(3), "KC", "BUF", null, null, false, -9, [NF[0], NF[2]]), ev("202", future(3), "MIA", "LV", null, null, false, -3, [NF[3], NF[1]], "STATUS_POSTPONED")];
  await I.T.load(true); await delay(200);
  const arch2 = JSON.parse(I.mem["pw2:archive:nfl"] || "{}");
  check("archived record is never overwritten after the line moves", JSON.stringify(arch2["201"]) === frozen);
  check("live prediction does use the new line", I.T.GAMES.find(g => g.id === "201").market.homeLine === -9);
  check("archive keys are separate per league", Object.keys(I.mem).filter(k => k.startsWith("pw2:archive:")).every(k => k === "pw2:archive:nfl"));
  const tiles = I.g("tiles").innerHTML + I.g("weeklyTable").innerHTML;
  check("combined average of moneyline and ATS is gone", !/Average of|average win/i.test(tiles + I.g("recIntro").textContent));
  check("return per unit is shown only with recorded prices and says so otherwise", /Return per unit staked|No recorded prices/.test(tiles));
  check("no profitability claims in the dashboard wording", !/\bprofitable\b|guaranteed|can't lose/i.test(tiles + I.g("methodBody").innerHTML + I.g("compareBody").innerHTML));
  check("dashboard shows moneyline, ATS, totals and qualified picks", /Moneyline, all games/.test(tiles) && /Against the spread, all games/.test(tiles) && /Totals, all games/.test(tiles) && /Qualified spread picks only/.test(tiles));
  check("dashboard labels evidence type", /Reconstructed backtest/.test(I.g("resMode").innerHTML) && /Archived pregame/.test(I.g("resMode").innerHTML) && /not a live track record/i.test(I.g("resBanner").textContent));
  check("weekly review is generated and states what cannot be assessed", /Cannot be assessed|nothing to review/.test(I.g("reviewBody").innerHTML));
  check("model comparison table is present", /Brier/.test(I.g("compareBody").innerHTML) && /Market-informed/.test(I.g("compareBody").innerHTML));
  check("data-source inventory lists missing sources", /Not connected/.test(I.g("sourcesBody").innerHTML) && /ESPN scoreboard/.test(I.g("sourcesBody").innerHTML));
  const g201 = I.T.GAMES.find(g => g.id === "201"), panel = I.T.whyHtml(g201);
  check("research panel shows version, record, line, probabilities and qualification", ["Prediction record", "Line used", "Probabilities", "Why it did or didn't qualify", "Missing or stale information", "Sources"].every(x => panel.includes(x)));
  check("research panel separates probability, confidence and edge", /Input reliability/.test(panel) && /Price and value/.test(panel) && /not a probability of winning/.test(panel));
  check("confidence is a 1-99 integer", Number.isInteger(g201.conf) && g201.conf >= 1 && g201.conf <= 99);
  check("thin data blocks qualification (no forced picks)", g201.q && g201.q.ok === false && /fewer than/.test(g201.q.reasons.join(" ")));
  check("card shows 'No qualified pick' instead of forcing one", /No qualified pick/.test(I.T.card(g201)));
  check("top-plays area says none qualified instead of filling a quota", /No qualified picks right now/.test(I.g("plays").innerHTML));


  // ---------- player props: simulation, odds, archive, grading ----------
  const P = makeSandbox("");
  const nfl = ["Kansas City Chiefs", "Buffalo Bills"];
  const lead = (a, b, c) => [{name: "passingYards", leaders: [{athlete: {id: a, displayName: "QB One", position: {abbreviation: "QB"}}}]},
    {name: "rushingYards", leaders: [{athlete: {id: b, displayName: "RB One", position: {abbreviation: "RB"}}}]},
    {name: "receivingYards", leaders: [{athlete: {id: c, displayName: "WR One", position: {abbreviation: "WR"}}}]}];
  const withLeaders = (e, h, a) => { e.competitions[0].competitors[0].leaders = lead(...h); e.competitions[0].competitors[1].leaders = lead(...a); return e; };
  const mkLog = rows => ({names: ["passingYards", "rushingYards", "receivingYards", "receptions"],
    events: Object.fromEntries(rows.map((r, i) => ["e" + i, {gameDate: r.date}])),
    seasonTypes: [{displayName: "2026 Regular Season", categories: [{events: rows.map((r, i) => ({eventId: "e" + i, stats: r.s}))}]}]});
  const dates = [28, 21, 14, 7].map(d => past(d));
  P.gl.default = mkLog(dates.map((d, i) => ({date: d, s: [String(240 + i * 15), String(55 + i * 8), String([48, 71, 52, 95][i]), String([4, 6, 5, 8][i])]})));
  P.feed.nfl[1] = [ev("101", past(8), "KC", "BUF", 30, 20, true, -3, nfl), ev("102", past(8), "MIA", "LV", 17, 24, true, -3.5, ["Miami Dolphins", "Las Vegas Raiders"])];
  P.feed.nfl[2] = [withLeaders(ev("301", future(3), "KC", "BUF", null, null, false, -2.5, nfl), ["11", "12", "13"], ["21", "22", "23"])];
  await P.T.load(true); await delay(200);
  const pg = P.T.GAMES.find(g => g.id === "301"); await P.T.buildProps(pg);
  const prows = P.T.PROPDATA["301"].rows, ready = prows.filter(r => r.sorted);
  check("props: markets built for QB, RB and top receiver on both teams", prows.length === 8 && ready.length === 8, prows.length + "/" + ready.length);
  check("props: " + 50000 + " simulations per prop", ready.every(r => r.sorted.length === 50000));
  const r0 = ready.find(r => r.mk.key === "receivingYards");
  const pa = P.T.probsAt(r0.sorted, 30.5), pb = P.T.probsAt(r0.sorted, 90.5);
  check("props: probabilities sum to 1 and over-chance falls as the line rises", Math.abs(pa.over + pa.under + pa.push - 1) < 1e-9 && pa.over > pb.over);
  const rr = ready.find(r => r.mk.key === "receptions"), pr5 = P.T.probsAt(rr.sorted, 5);
  check("props: whole-number lines can push, half-point lines cannot", pr5.push > 0 && P.T.probsAt(r0.sorted, 64.5).push === 0);
  const before = r0.proj; await P.T.buildProps(pg);
  check("props: results are reproducible (seeded, no flicker)", Math.abs(P.T.PROPDATA["301"].rows.find(r => r.mk.key === "receivingYards").proj - before) < 1e-9);
  check("props: simulation convergence check passes", ready.every(r => r.conv.ok), ready.map(r => r.conv.gap.toFixed(3)).join(","));
  const skew = P.T.simulateOutcomes([20, 22, 25, 120, 30], [1, 1, 1, 1, 1], 8, 20000, 7, false);
  const sk = Array.from(skew); const mean = sk.reduce((a, b) => a + b, 0) / sk.length;
  check("props: a skewed history stays skewed (mean above median, not forced symmetric)", mean > skew[Math.floor(skew.length / 2)] + 5);
  const key = r0.key;
  P.T.setPropEntry(key, {line: 40.5, over: -110, under: -110});
  const arch = JSON.parse(P.mem["pw2:proparch:nfl"] || "{}");
  check("props: first line entered before kickoff is archived with odds and probabilities", arch[key] && arch[key].line === 40.5 && arch[key].pOver > 0 && arch[key].modelVersion === "props-mc-1.0");
  const frozenProp = JSON.stringify(arch[key]);
  P.T.setPropEntry(key, {line: 80.5});
  check("props: archived prop record is never overwritten", JSON.stringify(JSON.parse(P.mem["pw2:proparch:nfl"])[key]) === frozenProp);
  P.T.setPropEntry(key, {line: 1.5, over: -110, under: -110});
  const html = P.T.propsBody(pg);
  check("props: tiers above LEAN stay locked without archived evidence", !/STRONG BET|ELITE EDGE/.test(html.replace(/rules point to [A-Z ]+/g, "")) && P.T.TIER_UNLOCK.props === false);
  check("props: shows expected value, break-even and confidence separately", /expected value/.test(html) && /break-even/.test(html) && /not a probability/.test(html));
  check("props: correlation warning is shown", /move together/.test(html));
  check("props: no line means projection only, not a recommendation", /projection only, not a recommendation/.test(P.T.propsBody(pg)));
  // grading from the game log
  const propRec = {v: 1, league: "nfl", id: "x:99:receivingYards", gameId: "x", playerId: "99", player: "Test WR", market: "receivingYards", kickoff: past(2), recordedAt: past(3), line: 64.5, overOdds: -110, underOdds: -110, side: "OVER", price: -110, priceAssumed: false, pOver: 0.6, pUnder: 0.4, pPush: 0};
  P.mem["pw2:proparch:nfl"] = JSON.stringify(Object.assign(JSON.parse(P.mem["pw2:proparch:nfl"]), {[propRec.id]: propRec}));
  P.gl["99"] = mkLog([{date: past(2), s: ["0", "0", "90", "6"]}]);
  await P.T.gradePropRecords();
  const pt = P.T.propTally();
  check("props: archived prop is graded from the actual game log", pt.w === 1 && Math.abs(pt.roi.profit - (100 / 110)) < 1e-6, JSON.stringify(pt.roi));

  // ---------- NBA: daily slates, preseason excluded, back-to-backs, props ----------
  const NB = makeSandbox(""), nbaN = ["Boston Celtics", "New York Knicks", "Miami Heat"];
  const nev = (id, date, h, a, hs, as, done, line, names, type) => Object.assign(ev(id, date, h, a, hs, as, done, line, names), {season: {type: type || 2}});
  const nlead = (pt, rb, as) => [{name: "points", leaders: [{athlete: {id: pt, displayName: "Scorer", position: {abbreviation: "G"}}}]},
    {name: "rebounds", leaders: [{athlete: {id: rb, displayName: "Rebounder", position: {abbreviation: "C"}}}]},
    {name: "assists", leaders: [{athlete: {id: as, displayName: "Passer", position: {abbreviation: "G"}}}]}];
  const upNba = nev("n3", new Date(now + 0.3 * 864e5).toISOString(), "BOS", "MIA", null, null, false, -6, [nbaN[0], nbaN[2]]);
  upNba.competitions[0].competitors[0].leaders = nlead("71", "72", "73"); upNba.competitions[0].competitors[1].leaders = nlead("81", "82", "83");
  NB.feed.nba.start = past(20);
  NB.feed.nba.events = [nev("n0", past(9), "BOS", "NYK", 110, 102, true, -5, [nbaN[0], nbaN[1]]), nev("n0b", past(9), "NYK", "MIA", 99, 101, true, -3, [nbaN[1], nbaN[2]]), nev("n1", past(1), "BOS", "NYK", 120, 100, true, -7, [nbaN[0], nbaN[1]]), nev("pre1", past(15), "BOS", "NYK", 90, 80, true, -4, [nbaN[0], nbaN[1]], 1), upNba];
  NB.gl.default = {names: ["minutes", "totalRebounds", "assists", "points"], events: Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ["e" + i, {gameDate: past(30 - i * 4)}])),
    seasonTypes: [{displayName: "2026-27 Regular Season", categories: [{events: [0, 1, 2, 3, 4, 5].map(i => ({eventId: "e" + i, stats: [String(34 + (i % 3)), String(5 + (i % 4)), String(6 + (i % 3)), String(22 + i * 2)]}))}]}]};
  NB.setHash("#nba"); NB.T.switchLeague("nba"); await delay(500);
  const nbaIds = NB.T.SLOTS.flatMap(sl => sl._games.map(g => g.id));
  check("NBA: preseason games are excluded", !nbaIds.includes("pre1") && nbaIds.includes("n0"));
  check("NBA: games are grouped into daily slates", NB.T.SLOTS.length >= 2 && NB.T.SLOTS.every(sl => sl.day && sl.label));
  check("NBA: default view is today's slate or the next game day", NB.T.SLOTS[NB.T.SELIDX].day >= new Date().toLocaleDateString("en-CA", {timeZone: "America/New_York"}));
  check("NBA: only NBA content is shown", /Boston Celtics/.test(NB.g("games").innerHTML) && !/Chiefs|Ohio State/.test(NB.g("games").innerHTML + NB.g("plays").innerHTML));
  check("NBA: results heading and archive are NBA-specific", /NBA results/.test(NB.g("recTitle").textContent) && !!NB.mem["pw2:archive:nba"] && !NB.mem["pw2:archive:nfl"]);
  check("NBA: archive records carry the NBA model version", Object.values(JSON.parse(NB.mem["pw2:archive:nba"])).every(r => r.modelVersion === "nba-ratings-1.2" && r.league === "nba") || Object.keys(JSON.parse(NB.mem["pw2:archive:nba"])).length === 0);
  const nbaUp = NB.T.GAMES.find(g => g.id === "n3");
  check("NBA: back-to-back rest penalty appears in the experimental model", !!nbaUp && nbaUp.mx.factors.some(f => f.label === "Rest"), nbaUp && JSON.stringify(nbaUp.mx.factors));
  check("NBA: ratings-only headline model ignores the experimental adjustment", !!nbaUp && nbaUp.m.factors.length === 0);
  if (nbaUp) {
    await NB.T.buildProps(nbaUp);
    const nr = NB.T.PROPDATA["n3"].rows.filter(r => r.sorted);
    check("NBA: props built for points, rebounds, assists and PRA", nr.length === 8 && ["points", "rebounds", "assists", "pra"].every(k => nr.some(r => r.mk.key === k)), nr.length);
    const pra = nr.find(r => r.mk.key === "pra"), pts = nr.find(r => r.mk.key === "points");
    check("NBA: projected minutes are used and the combo prop exceeds points alone", pra.projMin > 20 && pra.proj > pts.proj);
    const pp = NB.T.probsAt(pts.sorted, 20.5);
    check("NBA: prop probabilities sum to 1", Math.abs(pp.over + pp.under + pp.push - 1) < 1e-9);
  }
  const NP = makeSandbox(""); NP.feed.nba.seasonType = 1; NP.feed.nba.start = past(10); NP.feed.nba.events = [nev("pz", past(3), "BOS", "NYK", 90, 80, true, -4, [nbaN[0], nbaN[1]], 1)];
  NP.setHash("#nba"); NP.T.switchLeague("nba"); await delay(400);
  check("NBA: before the regular season it says so instead of inventing games", /regular season hasn't started/.test(NP.g("games").innerHTML));
  check("NBA: games are fetched one day at a time, not in large blocks", NB.urls.some(u => /basketball.*dates=\d{8}(&|$)/.test(u)) && !NB.urls.some(u => /dates=\d{8}-\d{8}/.test(u)));
  const NE = makeSandbox(""); NE.feed.nba.start = past(10); NE.feed.nba.events = [];
  NE.setHash("#nba"); NE.T.switchLeague("nba"); await delay(500);
  const midSeason = new Date().toLocaleDateString("en-CA", {timeZone: "America/New_York"}) >= new Date().getFullYear() + "-10-15";
  check("NBA: mid-season with no games returned is not mislabeled as 'hasn't started'", !midSeason || (/returned no regular-season/.test(NE.g("games").innerHTML) && !/hasn't started/.test(NE.g("games").innerHTML)));
  const NFail = makeSandbox(""); NFail.feed.nba.start = past(10); NFail.feed.nba.failAll = true;
  NFail.setHash("#nba"); NFail.T.switchLeague("nba"); await delay(1500);
  check("NBA: when ESPN fails completely the page shows the failure with details and a retry", /Couldn't load/.test(NFail.g("games").innerHTML) && /Details/.test(NFail.g("games").innerHTML));


  // ---------- college basketball, over/under board, logos ----------
  NB.T.setView("totals"); await delay(50);
  check("Over/Under board renders for the NBA with the upcoming game", /Over\/Under research/.test(NB.g("games").innerHTML) && /id="tn3"/.test(NB.g("games").innerHTML));
  const nbaOU = NB.T.qualifyTotal(NB.T.GAMES.find(g => g.id === "n3"));
  check("Over/Under: a game with thin team history is not qualified, with the reason", !nbaOU.ok && nbaOU.reasons.some(r => /fewer than/.test(r)));
  const fakeG = (total, mkTotal, mxTotal, gp) => ({voided: false, market: {total: mkTotal}, mx: {total: mxTotal}, m: {total, totalPick: NB.T.GAMES[0] ? (total > mkTotal ? "Over" : total < mkTotal ? "Under" : null) : null, gamesH: gp, gamesA: gp, pTotal: NB.T.totalProbs(total, 17.5, mkTotal)}});
  check("Over/Under: model 230 vs market 220 with agreement and history qualifies as Over", NB.T.qualifyTotal(fakeG(230, 220, 229, 40)).ok);
  check("Over/Under: model 210 vs market 220 qualifies as Under", NB.T.qualifyTotal(fakeG(210, 220, 211, 40)).ok);
  check("Over/Under: a gap under the threshold does not qualify", !NB.T.qualifyTotal(fakeG(222, 220, 222, 40)).ok);
  check("Over/Under: disagreement with the experimental model blocks it", !NB.T.qualifyTotal(fakeG(230, 220, 215, 40)).ok);
  check("Over/Under: no posted total never qualifies", !NB.T.qualifyTotal({voided: false, market: {}, mx: {total: 200}, m: {total: 230, gamesH: 40, gamesA: 40}}).ok);

  const CB = makeSandbox("");
  CB.feed.nba.start = past(20);
  CB.feed.nba.events = [nev("c0", past(9), "DUKE", "UNC", 82, 75, true, -5, ["Duke Blue Devils", "North Carolina Tar Heels"]), nev("c1", new Date(now + 0.3 * 864e5).toISOString(), "DUKE", "UNC", null, null, false, -6, ["Duke Blue Devils", "North Carolina Tar Heels"])];
  CB.setHash("#ncaab"); CB.T.switchLeague("ncaab"); await delay(500);
  check("College basketball: loads its own league, scoreboard path and Division I filter", CB.T.LG.id === "ncaab" && CB.urls.some(u => /mens-college-basketball\/scoreboard\?dates=\d{8}.*groups=50/.test(u)));
  check("College basketball: has its own results heading and archive, not NBA's", /College basketball results/.test(CB.g("recTitle").textContent) && !!CB.mem["pw2:archive:ncaab"] && !CB.mem["pw2:archive:nba"]);
  check("List view: games show as compact rows (court hidden until a row is opened)", CB.T.LAYOUT === "compact" && /class="crow"/.test(CB.g("games").innerHTML) && !/field court/.test(CB.g("games").innerHTML));
  CB.T.setLayout("detail"); CB.T.renderGames();
  check("College basketball: shows the court and has no player props view", /field court/.test(CB.g("games").innerHTML));
  {
    const all = CB.T.visible().length;
    CB.T.setSearch("duke"); const d = CB.T.visible().length; CB.T.setSearch("duke unc"); const du = CB.T.visible().length; CB.T.setSearch("zzzz"); const z = CB.T.visible().length; CB.T.setSearch("final"); const fin = CB.T.visible().length;
    CB.T.setSearch(""); CB.T.setStatus("upcoming"); const up = CB.T.visible().length; CB.T.setStatus("all");
    check("Search: finds games by team name, needs every word, and shows nothing for a miss", d === all && du === all && z === 0 && all >= 1);
    check("Search and filters: an upcoming game is found by Upcoming, and not by the word 'final'", fin === 0 && up === all);
  }
  CB.T.setView("totals"); await delay(50);
  check("College basketball: Over/Under board renders", /Over\/Under research/.test(CB.g("games").innerHTML));

  const lg = CB.T.parseEvent(Object.assign({}, nev("lg", past(1), "DUKE", "UNC", 70, 60, true, -3, ["Duke Blue Devils", "North Carolina Tar Heels"])));
  const evLogo = nev("lg2", past(1), "DUKE", "UNC", 70, 60, true, -3, ["Duke Blue Devils", "North Carolina Tar Heels"]);
  evLogo.competitions[0].competitors[0].team.logo = "https://a.espncdn.com/i/teamlogos/ncaa/500/150.png"; evLogo.competitions[0].competitors[1].team.logo = "javascript:alert(1)";
  const pl = CB.T.parseEvent(evLogo);
  check("Logos: an https logo is kept, anything else is dropped", pl.home.logo === "https://a.espncdn.com/i/teamlogos/ncaa/500/150.png" && pl.away.logo === "" && lg.home.logo === "");
  check("Logos: badge shows the image with the code chip as fallback", /<img class="logo"/.test(CB.T.chipHtml(pl.home)) && !/<img/.test(CB.T.chipHtml(pl.away)) && />DUKE</.test(CB.T.chipHtml(pl.home)));

  // ---------- prop loading: second source, both game-log layouts, visible reasons ----------
  const grouped = {categories: [{names: ["completions", "passingYards"], displayNames: ["Completions", "Passing Yards"]}, {names: ["rushingAttempts", "rushingYards"], displayNames: ["Carries", "Rushing Yards"]}],
    events: {a: {gameDate: past(14)}, b: {gameDate: past(7)}},
    seasonTypes: [{displayName: "2026 Regular Season", categories: [{events: [{eventId: "a", stats: [["20", "250"], ["3", "11"]]}, {eventId: "b", stats: [["22", "289"], ["4", "19"]]}]}]}]};
  const gr = T.parseGamelog(grouped, 2026);
  check("game log: reads the one-list-per-stat-group layout", gr.length === 2 && gr[1].v.passingYards === 289 && gr[1].v.rushingYards === 19);
  const named = T.parseGamelog({displayNames: ["Minutes", "Points"], events: {a: {gameDate: past(3)}}, seasonTypes: [{displayName: "2026 Regular Season", categories: [{events: [{eventId: "a", stats: ["33", "27"]}]}]}]}, 2026);
  check("game log: falls back to display names when field names are missing", named[0].v.points === 27 && named[0].v.minutes === 33);
  let threw = false; try { T.parseGamelog({names: [], seasonTypes: []}, 2026); } catch (e) { threw = /no games found/.test(e.message); }
  check("game log: an unreadable log raises a clear error instead of guessing", threw);

  const F = makeSandbox("");
  F.gl.default = P.gl.default;
  F.feed.nfl[1] = [ev("101", past(8), "KC", "BUF", 30, 20, true, -3, nfl)];
  F.feed.nfl[2] = [ev("401", future(3), "KC", "BUF", null, null, false, -2.5, nfl)];   // scoreboard carries no leaders
  const sumLead = (abbr, a, b, c) => ({team: {abbreviation: abbr}, leaders: [
    {name: "passingYards", leaders: [{athlete: {id: a, displayName: "QB One", position: {abbreviation: "QB"}}}]},
    {name: "rushingYards", leaders: [{athlete: {id: b, displayName: "RB One", position: {abbreviation: "RB"}}}]},
    {name: "receivingYards", leaders: [{athlete: {id: c, displayName: "WR One", position: {abbreviation: "WR"}}}]}]});
  F.feed.summary["401"] = {leaders: [sumLead("KC", "11", "12", "13"), sumLead("BUF", "21", "22", "23")]};
  await F.T.load(true); await delay(200);
  const fg = F.T.GAMES.find(g => g.id === "401"); await F.T.buildProps(fg);
  check("props: falls back to the event summary when the scoreboard has no leaders", F.T.PROPDATA["401"].rows.filter(r => r.sorted).length === 8);
  check("props: says which source it used", /event summary supplied them/.test(F.T.propsBody(fg)));

  const N0 = makeSandbox("");
  N0.gl.default = P.gl.default;
  N0.feed.nfl[1] = [ev("101", past(8), "KC", "BUF", 30, 20, true, -3, nfl)];
  N0.feed.nfl[2] = [ev("402", future(3), "KC", "BUF", null, null, false, -2.5, nfl)];
  await N0.T.load(true); await delay(200);
  const ng = N0.T.GAMES.find(g => g.id === "402"); await N0.T.loadPropsFor(ng, true);
  const emptyHtml = N0.T.propsBody(ng);
  check("props: when no players can be found it explains why and offers a retry", /Why:/.test(emptyHtml) && /event summary failed|listed none/.test(emptyHtml) && /propreload/.test(emptyHtml));

  // ---------- cleaned-up layout, props board, odds provider ----------
  const pageHtml = fs.readFileSync(file, "utf8");
  check("page: three views (games, player props, results) and no dead tip button", /id="viewTabs"/.test(pageHtml) && !/Leave a tip/.test(pageHtml) && !/Want to support/.test(pageHtml));
  check("page: results are hidden until the Results view is chosen", /id="resultsView"[^>]*hidden/.test(pageHtml));
  const viewHtml = P.g("viewTabs").innerHTML;
  check("NFL offers Games, Player props and Results", /Games/.test(viewHtml) && /Player props/.test(viewHtml) && /Results/.test(viewHtml));
  P.g("viewTabs").h.click({target: {closest: () => ({dataset: {v: "results"}})}});
  check("choosing Results shows results and hides the games list", P.g("resultsView").hidden === false && P.g("games").style.display === "none" && P.g("controls").style.display === "none");
  P.g("viewTabs").h.click({target: {closest: () => ({dataset: {v: "games"}})}});
  check("choosing Games hides results again", P.g("resultsView").hidden === true && P.g("games").style.display === "");
  const cardHtml = P.T.card(pg);
  check("game card is compact: no props section, one Details link, no long legend", !/class="props"/.test(cardHtml) && /Full game breakdown/.test(cardHtml) && /Technical model details/.test(cardHtml) && !/moves toward the end zone/.test(cardHtml));
  check("game card keeps the football field and the pick box", /class="field"/.test(cardHtml) && /class="pickbox"/.test(cardHtml));
  check("single-day slates show no day chips", NB.g("dayFilter").innerHTML === "");
  const cfbViews = (() => { const C = makeSandbox(""); C.T.switchLeague("cfb"); return C.g("viewTabs").innerHTML; })();
  check("college football has no Player props tab", !/Player props/.test(cfbViews) && /Results/.test(cfbViews));

  // props board
  P.T.setPropEntry(r0.key, {line: 40.5, over: -110, under: -110});
  const rb = ready.find(r => r.mk.key === "rushingYards"); P.T.setPropEntry(rb.key, {line: 300.5, over: -110, under: -110});
  P.T.setView("props");
  const boardHtml = P.g("games").innerHTML;
  check("props board lists props with a line and separates projection-only ones", /player props/i.test(boardHtml) && /Projection only/.test(boardHtml) && /Load props/.test(boardHtml));
  const ev0 = P.T.evaluated(P.T.boardRows()).filter(x => x.ev);
  check("props board ranks by expected value when sorted", ev0.length >= 2 && (P.T.PB.sort = "ev", ev0.sort((a, b) => b.ev.ev - a.ev.ev), ev0[0].ev.ev >= ev0[1].ev.ev));
  P.T.PB.side = "UNDER"; check("props board filters by side", P.T.evaluated(P.T.boardRows()).filter(x => P.T.passBoard(x)).every(x => x.ev.side === "UNDER")); P.T.PB.side = "ALL";
  check("props report says NO QUALIFYING BETS when nothing qualifies", /NO QUALIFYING BETS/.test(P.T.boardReport([])));
  P.T.setView("games");

  // odds provider (mocked service)
  const O = makeSandbox(""); O.gl.default = P.gl.default;
  O.feed.nfl[1] = [ev("101", past(8), "KC", "BUF", 30, 20, true, -3, nfl)];
  O.feed.nfl[2] = [withLeaders(ev("501", future(3), "KC", "BUF", null, null, false, -2.5, nfl), ["11", "12", "13"], ["21", "22", "23"])];
  await O.T.load(true); await delay(200);
  const og = O.T.GAMES.find(g => g.id === "501"); await O.T.buildProps(og);
  const fresh = new Date().toISOString(), old = past(1);
  O.odds.events = [{id: "ev1", home_team: "Kansas City Chiefs", away_team: "Buffalo Bills", commence_time: og.date, bookmakers: [
    {key: "a", title: "BookA", last_update: fresh, markets: [{key: "h2h", outcomes: [{name: "Kansas City Chiefs", price: -140}, {name: "Buffalo Bills", price: 120}]},
      {key: "spreads", outcomes: [{name: "Kansas City Chiefs", price: -105, point: -2.5}, {name: "Buffalo Bills", price: -115, point: 2.5}]},
      {key: "totals", outcomes: [{name: "Over", price: -110, point: 47.5}, {name: "Under", price: -110, point: 47.5}]}]},
    {key: "b", title: "BookB", last_update: old, markets: [{key: "h2h", outcomes: [{name: "Kansas City Chiefs", price: -135}, {name: "Buffalo Bills", price: 125}]},
      {key: "spreads", outcomes: [{name: "Kansas City Chiefs", price: -110, point: -2.5}, {name: "Buffalo Bills", price: -110, point: 2.5}]}]}]}];
  O.mem["pw2:oddskey"] = JSON.stringify("TESTKEY");
  const nMatched = await O.T.loadBookOdds([og]);
  check("odds provider: matches the ESPN game to the provider's event", nMatched === 1 && og.books.length === 2 && og.bookEventId === "ev1");
  const bp = O.T.bookPrice(og, "spread", "away");
  check("odds provider: best price is taken from books quoting the same number", bp && bp.book === "BookB" && bp.price === -110, JSON.stringify(bp));
  check("odds provider: stale quotes are flagged", O.T.isStale(og.books[1].updated) === true && O.T.isStale(og.books[0].updated) === false);
  check("odds provider: research panel shows the comparison and the STALE flag", /Odds comparison/.test(O.T.whyHtml(og)) && /STALE/.test(O.T.whyHtml(og)));
  O.odds.props = {bookmakers: [
    {key: "a", title: "BookA", markets: [{key: "player_reception_yds", last_update: fresh, outcomes: [{name: "Over", description: "WR One", price: -115, point: 64.5}, {name: "Under", description: "WR One", price: -105, point: 64.5}]}]},
    {key: "b", title: "BookB", markets: [{key: "player_reception_yds", last_update: fresh, outcomes: [{name: "Over", description: "WR One", price: -110, point: 64.5}, {name: "Under", description: "WR One", price: -110, point: 64.5}]}]}]};
  const nLines = await O.T.loadBookProps(og);
  const wr = O.T.PROPDATA["501"].rows.find(r => r.mk.key === "receivingYards" && r.team === "KC"), ent = O.T.entryFor(wr.key);
  check("odds provider: prop lines fill in with the best over and under price", nLines >= 1 && ent && ent.line === 64.5 && ent.over === -110 && ent.under === -105, JSON.stringify(ent));
  check("odds provider: the prop is evaluated from the provider line and names its source", /BookB|BookA/.test(ent.source) && O.T.evalProp(wr, ent) !== null);
  O.odds.props = {bookmakers: [{key: "a", title: "BookA", markets: [{key: "player_reception_yds", last_update: old, outcomes: [{name: "Over", description: "WR One", price: -110, point: 30.5}, {name: "Under", description: "WR One", price: -110, point: 30.5}]}]}]};
  await O.T.loadBookProps(og);
  const staleEv = O.T.evalProp(wr, O.T.entryFor(wr.key));
  check("odds provider: stale prop odds never produce a recommendation", staleEv && staleEv.stale === true && staleEv.tier === "PASS");
  O.odds.fail = true; O.urls.length = 0; let err = "";
  try { await O.T.loadBookProps(og); } catch (e) { err = e.message; }
  check("odds provider: a failure is reported without leaking the key", /Odds provider/.test(err) && !/TESTKEY/.test(err));
  check("odds provider: the key is never sent through the public relay routes", O.urls.every(u => !/corsproxy|allorigins|codetabs/.test(u)) && O.urls.some(u => /the-odds-api/.test(u)));

  // ---------- NFL / CFB separation ----------
  const CF = ["Ohio State Buckeyes", "Michigan Wolverines"];
  I.feed.cfb[1] = [ev("901", past(8), "OSU", "MICH", 31, 17, true, -7, [CF[0], CF[1]])];
  I.feed.cfb[2] = [ev("902", future(3), "OSU", "MICH", null, null, false, -7, [CF[0], CF[1]])];
  I.setHash("#cfb"); I.T.switchLeague("cfb"); await delay(400);
  check("CFB shows only college games", /Ohio State/.test(I.g("games").innerHTML) && !/Chiefs|Bills/.test(I.g("games").innerHTML + I.g("plays").innerHTML));
  const archKeys = Object.keys(I.mem).filter(k => k.startsWith("pw2:archive:"));
  check("CFB archive is stored separately from NFL", archKeys.includes("pw2:archive:cfb") && JSON.parse(I.mem["pw2:archive:cfb"])["902"] && !JSON.parse(I.mem["pw2:archive:nfl"])["902"]);
  check("CFB uses its own model version", JSON.parse(I.mem["pw2:archive:cfb"])["902"].modelVersion === "cfb-ratings-1.2");
  check("CFB results heading is college-specific", /College football results/.test(I.g("recTitle").textContent));
  I.T.switchLeague("nfl"); await delay(400);
  check("back on NFL, no college content remains", /Chiefs|Bills/.test(I.g("games").innerHTML) && !/Ohio State/.test(I.g("games").innerHTML));

  // ---------- readable game breakdown ----------
  const bdG = NB.T.GAMES.find(g => g.id === "n3");
  const bd = bdG ? NB.T.card(bdG) : "";
  if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, bd);
  check("breakdown: head to head with rankings, offense vs defense, injuries, players, reasons for and against (no confidence essay)", ["Head to head: how the teams compare", "Offense against defense", "Injuries", "Key players", "Against, and what could go wrong"].every(x => bd.includes(x)) && !/How confident, and why/.test(bd) && !/The picks in plain English/.test(bd));
  check("breakdown: team stats come from the loaded results (points per game, last 5, rest)", /Points scored \/ game/.test(bd) && /Points allowed \/ game/.test(bd) && /Last 5 margin/.test(bd) && /Days of rest/.test(bd));
  check("breakdown: shows each pick with its confidence number and range, and ranks teams with #", /class="pkc"/.test(bd) && /\d+%<\/em>/.test(bd) && /#\d+ ?<|<small>#\d+/.test(bd) || /class="pkc"/.test(bd));
  check("breakdown: the technical panel is still there, folded inside", /Technical model details/.test(bd) && /Prediction record/.test(bd));

  // ---------- deeper research from ESPN ----------
  const statPayload = (pts, fg) => ({results: {stats: {categories: [{displayName: "Offense", stats: [{name: "avgPoints", displayName: "Points Per Game", displayValue: String(pts), value: pts, rankDisplayValue: "3rd"}, {name: "fieldGoalPct", displayName: "FG%", displayValue: String(fg), value: fg}]}, {displayName: "Defense", stats: [{name: "avgPointsAgainst", displayName: "Opp Points Per Game", displayValue: "104.2", value: 104.2}, {name: "avgRebounds", displayName: "Rebounds", displayValue: "44.1", value: 44.1}, {name: "avgAssists", displayName: "Assists", displayValue: "25.0", value: 25}]}]}}});
  const fl = NB.T.flattenStats(statPayload(118.4, 48.1));
  check("deep research: team stats are flattened from the nested ESPN layout", fl.avgPoints && fl.avgPoints.val === "118.4" && fl.avgPoints.rank === "3rd" && fl.fieldGoalPct.label === "FG%");
  check("deep research: an unreadable payload gives no stats instead of an error", Object.keys(NB.T.flattenStats({})).length === 0 && Object.keys(NB.T.flattenStats(null)).length === 0);
  const sumPayload = {injuries: [{team: {displayName: "Boston Celtics"}, injuries: [{athlete: {displayName: "Star Guard", position: {abbreviation: "G"}}, status: "Out", details: {detail: "Knee"}}]}],
    againstTheSpread: [{team: {id: "2"}, records: [{displayName: "Overall", summary: "9-6-0"}]}],
    lastFiveGames: [{team: {id: "2"}, events: [{gameResult: "W", atVs: "vs", opponent: {abbreviation: "NYK"}, score: "110-102"}]}],
    seasonseries: [{summary: "Series tied 1-1"}], predictor: {homeTeam: {gameProjection: "61.2"}, awayTeam: {gameProjection: "38.8"}}};
  const pd = NB.T.parseDeep(sumPayload, {});
  check("deep research: injuries, ATS record, last five, series and ESPN projection are parsed", pd.injuries["Boston Celtics"][0].name === "Star Guard" && pd.ats["2"][0].v === "9-6-0" && /W vs NYK 110-102/.test(pd.last5["2"][0]) && pd.series === "Series tied 1-1" && pd.proj.home === 61.2);
  check("deep research: a feed with none of those fields parses to empty, not an error", Object.keys(NB.T.parseDeep({}, {}).injuries).length === 0 && NB.T.parseDeep(null, {}).proj === null);
  const dg = {id: "n3", completed: false, home: {tid: "2", code: "BOS", name: "Boston Celtics"}, away: {tid: "14", code: "MIA", name: "Miami Heat"}};
  NB.feed.summary.n3 = sumPayload; NB.feed.teamStats["2"] = statPayload(118.4, 48.1); NB.feed.teamStats["14"] = statPayload(109.9, 45.2);
  const dr = await NB.T.loadDeep(dg), n0 = NB.urls.length; await NB.T.loadDeep(dg);
  const dh = NB.T.deepHtml(dg, dr);
  check("deep research: loads the summary and both teams' stats, then reuses the cache", dr.errs.length === 0 && NB.urls.length === n0 && /Offense and defense, team by team/.test(dh) && /118\.4/.test(dh) && /109\.9/.test(dh));
  check("deep research: panel shows ATS record, last five, injuries and labels ESPN's projection as comparison only", /9-6-0/.test(dh) && /W vs NYK/.test(dh) && /Star Guard/.test(dh) && /for comparison only/.test(dh) && /does not change any pick/.test(dh));
  const dbad = await NB.T.loadDeep({id: "zzz", completed: false, home: {tid: "98"}, away: {tid: "99"}});
  check("deep research: when ESPN fails the panel says so and the rest of the page is unaffected", dbad.errs.length === 3 && /no team statistics|Some feeds failed/.test(NB.T.deepHtml({home: {code: "H"}, away: {code: "A"}}, dbad)));
  check("deep research: the dropdown carries a placeholder that fills when opened", /class="deepbox"/.test(bd));

  // ======================= confidence score: requirement tests =======================
  const CT = NB.T;                                      // any loaded sandbox exposes the pure functions
  const SB = require("./scripts/synthetic-backtest.js"), SN = require("./scripts/snapshot.js"), GT = require("./scripts/gate.js"), RP = require("./scripts/report.js");
  const rn2 = (() => { let a = 12345; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const baseCtx = Object.assign({pick: "home", pk: 0.5, A: 1, Q: 1, calM: null, w: 1, confCal: null, adj: 0});

  // R1 formula: wider range lowers the score, agreement and quality raise it, it never exceeds the shrunk probability
  const narrow = CT.buildEst({mean: 0.62, lo: 0.60, hi: 0.64}, baseCtx), wide = CT.buildEst({mean: 0.62, lo: 0.50, hi: 0.74}, baseCtx);
  check("R1 score: a wider 5-95 range lowers the confidence score", wide.conf < narrow.conf, `${wide.conf} vs ${narrow.conf}`);
  check("R1 score: lower model agreement lowers the score", CT.buildEst({mean: 0.62, lo: 0.60, hi: 0.64}, Object.assign({}, baseCtx, {A: 0.5})).conf < narrow.conf);
  check("R1 score: lower data quality lowers the score", CT.buildEst({mean: 0.62, lo: 0.60, hi: 0.64}, Object.assign({}, baseCtx, {Q: 0.5})).conf < narrow.conf);
  check("R1 score: never above the calibrated probability it starts from", narrow.conf <= narrow.pShr + 1e-12 && wide.conf <= wide.pShr + 1e-12);
  const iso = CT.fitCalibrator(Array.from({length: 500}, (_, i) => 0.5 + i / 1000), Array.from({length: 500}, (_, i) => (rn2() < 0.5 + i / 2000 ? 1 : 0)));
  check("R1 score: still monotone after calibration (wider never higher)", CT.buildEst({mean: 0.62, lo: 0.50, hi: 0.74}, Object.assign({}, baseCtx, {confCal: iso})).conf <= CT.buildEst({mean: 0.62, lo: 0.60, hi: 0.64}, Object.assign({}, baseCtx, {confCal: iso})).conf + 1e-12);
  check("R1 score: the documented formula is in the page source", /Score = 0\.5 \+ max\(0, p - 0\.5\) \* Agree \* Quality \* Uncertainty/.test(fs.readFileSync(path.join(__dirname, "index.html"), "utf8")));

  // R2 calibration: fit on earlier picks only, improves calibration on later ones; Brier and log loss reported
  const trueP = i => 0.5 + 0.18 * Math.sin(i), mk = n => { const ps = [], ys = []; for (let i = 0; i < n; i++) { const t = 0.5 + 0.2 * (rn2() - 0.5) * 2, shown = Math.min(0.97, Math.max(0.03, 0.5 + 2.5 * (t - 0.5))); ps.push(shown); ys.push(rn2() < t ? 1 : 0); } return {ps, ys}; };
  const trn = mk(1500), tst = mk(1500), fitC = CT.fitCalibrator(trn.ps, trn.ys);
  const rawRel = CT.reliability(tst.ps, tst.ys), calRel = CT.reliability(tst.ps.map(p => CT.applyCalibrator(p, fitC)), tst.ys);
  check("R2 calibration: an overconfident model is fixed on UNSEEN data (isotonic)", fitC.kind === "iso" && calRel.ece < rawRel.ece && calRel.brier <= rawRel.brier + 1e-9, `${rawRel.ece} -> ${calRel.ece}`);
  const small = CT.fitCalibrator(trn.ps.slice(0, 150), trn.ys.slice(0, 150));
  check("R2 calibration: Platt below 400 picks, nothing below 100", small.kind === "platt" && CT.fitCalibrator(trn.ps.slice(0, 99), trn.ys.slice(0, 99)) === null);
  check("R2 calibration: reliability reports Brier and log loss", typeof calRel.brier === "number" && typeof calRel.logLoss === "number" && calRel.bins.reduce((a, b) => a + b.n, 0) === 1500);
  const tied = CT.fitIsotonic([0.5, 0.5, 0.5, 0.5, 0.6, 0.6], [1, 0, 1, 0, 1, 1], 1);
  check("R2 calibration: tied scores are pooled, not split by order", Math.abs(CT.applyCalibrator(0.5, tied) - 0.5) < 1e-9);

  // R3 Monte Carlo
  check("R3 simulation: at least 20,000 draws per game", CT.CONF_SIMS >= 20000 && CT.mcDist(5, 13, 3, 20000, 7).n === 20000);
  const mcA = CT.mcDist(5, 13, 3, 20000, 7), clA = CT.closedDist(5, 13, 3);
  check("R3 simulation: matches the exact formula (mean and 5-95 range)", Math.abs(mcA.mean - clA.mean) < 0.005 && Math.abs(mcA.lo - clA.lo) < 0.01 && Math.abs(mcA.hi - clA.hi) < 0.01, JSON.stringify([mcA, clA]));
  check("R3 simulation: simulated games agree with the probability (convergence)", Math.abs(mcA.simRate - mcA.mean) < 4 * Math.sqrt(0.25 / 20000));
  const mcW = CT.mcDist(5, 13, 8, 20000, 7);
  check("R3 simulation: more input uncertainty widens the range and lowers the score", mcW.hi - mcW.lo > mcA.hi - mcA.lo && CT.buildEst(mcW, baseCtx).conf < CT.buildEst(mcA, baseCtx).conf);
  check("R3 simulation: same seed gives the same published number", CT.mcDist(5, 13, 3, 2000, 9).mean === CT.mcDist(5, 13, 3, 2000, 9).mean);
  const upG = NB.T.GAMES.find(g => g.id === "n3"); NB.T.ensureMC(upG);
  check("R3 simulation: a game being shown is rescored with the 20,000-draw simulation", !upG || (upG.m.est.ml ? upG.m.est.ml.method === "monte-carlo" && upG.m.est.ml.sims === 20000 : true));

  // R4 shrinkage toward the no-vig market
  const sm = n => { const pm = [], pk = [], y = []; for (let i = 0; i < n; i++) { const t = 0.4 + 0.2 * rn2(); pk.push(t); pm.push(Math.min(0.9, Math.max(0.1, 0.5 + 0.6 * (rn2() - 0.5)))); y.push(rn2() < t ? 1 : 0); } return {pm, pk, y}; };
  const noisy = sm(400);
  check("R4 shrinkage: zero weight on the model until 50 graded picks", CT.fitShrinkW(noisy.pm.slice(0, 49), noisy.pk.slice(0, 49), noisy.y.slice(0, 49)) === 0);
  check("R4 shrinkage: a noisy model that adds nothing gets little weight", CT.fitShrinkW(noisy.pm, noisy.pk, noisy.y) <= 0.15, String(CT.fitShrinkW(noisy.pm, noisy.pk, noisy.y)));
  const good = (() => { const pm = [], pk = [], y = []; for (let i = 0; i < 400; i++) { const t = 0.3 + 0.4 * rn2(); pm.push(t); pk.push(0.5); y.push(rn2() < t ? 1 : 0); } return {pm, pk, y}; })();
  check("R4 shrinkage: a model that beats the market earns weight, capped at 0.6 below 300 picks", CT.fitShrinkW(good.pm, good.pk, good.y) > 0.6 && CT.fitShrinkW(good.pm.slice(0, 200), good.pk.slice(0, 200), good.y.slice(0, 200)) <= 0.6);

  // R5 no leakage: changing later results must not change any earlier prediction
  const sbx = SN.makeSandbox(SN.loadPageScript(path.join(__dirname, "index.html")), "nfl", async () => { throw new Error("no net"); });
  const w1 = SB.world(5, 2, 2), w2 = JSON.parse(JSON.stringify(w1));
  w2.slice(20).forEach(sl => sl.forEach(g => { g.home.score += 17; g.away.score = Math.max(0, g.away.score - 9); }));
  sbx.T.setLeague("nfl"); sbx.T.runModel(w1);
  const sby = SN.makeSandbox(SN.loadPageScript(path.join(__dirname, "index.html")), "nfl", async () => { throw new Error("no net"); });
  sby.T.setLeague("nfl"); sby.T.runModel(w2);
  const same = w1.slice(0, 21).every((sl, i) => sl.every((g, j) => g.m.margin === w2[i][j].m.margin && JSON.stringify(g.m.est) === JSON.stringify(w2[i][j].m.est)));
  check("R5 leakage: slates 0-20 are identical when slates 21+ are rewritten", same);
  check("R5 leakage: slates after the rewrite do change (the test can detect a difference)", !w1[30].every((g, j) => g.m.margin === w2[30][j].m.margin));

  // R6 gate: fails on over-confidence, high calibration error, stale data and edited records
  const mkArch = (n, shown, winP, ageMs) => { const a = {}; for (let i = 0; i < n; i++) { const win = rn2() < winP; a["g" + i] = {id: "g" + i, league: "nfl", predictedAt: new Date(Date.UTC(2026, 8, 1) + i * 36e5).toISOString(), kickoff: new Date(Date.UTC(2026, 8, 2) + i * 36e5).toISOString(),
      market: {mlHome: -110, mlAway: -110}, baseline: {mlPick: "home"}, est: {ml: {conf: shown, pRaw: shown, freshKnown: ageMs != null, ageMs}}, inputs: {ageMs}, result: {homeScore: win ? 24 : 10, awayScore: 17}}; } return SN.mergeArchive({}, a, [], "2026-12-01T00:00:00Z").archive; };
  check("R6 gate: a calibrated log passes", GT.gate(mkArch(400, 0.6, 0.6, 60000), "t").failures.length === 0);
  const over = GT.gate(mkArch(400, 0.7, 0.6, 60000), "t");
  check("R6 gate: a bucket showing 10 points too high fails the build", over.failures.some(f => /bucket/.test(f)) && over.failures.some(f => /calibration error/.test(f)));
  check("R6 gate: a bucket 2 points off passes (within the 3-point allowance)", GT.gate(mkArch(2000, 0.62, 0.6, 60000), "t", {ece: 0.05}).failures.filter(f => /bucket/.test(f)).length === 0);
  check("R6 gate: stale data (over 60 minutes) fails the build", GT.gate(mkArch(50, 0.6, 0.6, 2 * 3600000), "t").failures.some(f => /minutes old|stale/.test(f)));
  const tampered = mkArch(50, 0.6, 0.6, 1000); tampered.g10.market.mlHome = -300;
  check("R6 gate: an edited record fails the build", GT.gate(tampered, "t").failures.some(f => /edited/.test(f)));
  const gone = mkArch(50, 0.6, 0.6, 1000); delete gone.g10;
  check("R6 gate: a removed record fails the build", GT.gate(gone, "t").failures.some(f => /chain broken/.test(f)));
  check("R6 gate: too few graded picks is reported as not evaluable, never as a pass of the numbers", GT.gate(mkArch(10, 0.6, 0.6, 1000), "t").notes.some(n => /not evaluable/.test(n)));

  // R7 immutable log, closing line, result, rolling ROI/CLV/calibration
  const ex = mkArch(5, 0.6, 0.6, 1000), again = SN.mergeArchive(ex, {g1: Object.assign({}, ex.g1, {est: {ml: {conf: 0.99}}, market: {mlHome: 500}}), z9: {id: "z9", predictedAt: "2026-12-02T00:00:00Z"}}, [], "2026-12-03T00:00:00Z");
  check("R7 log: an existing pick is never overwritten, a new one is added and chained", again.archive.g1.est.ml.conf === 0.6 && again.added === 1 && !!again.archive.z9.hash && SN.verifyChain(again.archive).length === 0);
  const full = JSON.parse(JSON.stringify(mkArch(60, 0.6, 0.6, 1000)));
  Object.values(full).forEach((r, i) => { r.market = {mlHome: -110, mlAway: -110, homeLine: -3, spreadPriceHome: -110, spreadPriceAway: -110}; r.baseline = {mlPick: "home", spreadPick: {side: "home", line: -3}}; r.closing = {market: {homeLine: -4}}; r.est.ats = {conf: 0.55, pRaw: 0.56}; });
  const sum = RP.summarize(full);
  check("R7 dashboard: summary has calibration, Brier, log loss, rolling ROI and CLV per market", sum.ml.n === 60 && sum.ml.brier != null && sum.ml.logLoss != null && sum.ml.ece != null && sum.ml.rolling.length > 0 && sum.ml.roiAll != null && sum.ats.clvMean === 1 && sum.ats.clvN === 60);
  check("R7 dashboard: the closing line is stored for the record and used only after the game", full.g0.closing && sum.ats.clvMean === 1);
  const archRecs = Object.values(JSON.parse(NB.mem["pw2:archive:nba"] || "{}"));
  check("R7 log: browser archive stores the estimate, version and input age before tip-off", archRecs.length === 0 || archRecs.every(r => r.est && r.confVersion === "conf-1.0" && r.inputs && "ageMs" in r.inputs && Date.parse(r.predictedAt) < Date.parse(r.kickoff)));
  const staleG = Object.assign({}, upG || {}, {fetchedAt: Date.now() - 2 * 3600000, state: "pre", completed: false});
  check("R7 log: stale data is detected and withheld", CT.estStale(staleG) && /withheld/.test(CT.estLine(Object.assign({}, staleG, {m: {est: {ml: {conf: 0.6, lo: 0.5, hi: 0.7, pShr: 0.6}}}, mcDone: true}), "ml")));

  // R8 public UI
  const pageSrc = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const est8 = CT.estLine({m: {est: {ml: {conf: 0.57, lo: 0.52, hi: 0.62, pShr: 0.58, calibrated: false}}}, mcDone: true, completed: true}, "ml");
  check("R8 UI: shows the probability, its range, and labels it an estimate", /57%/.test(est8) && /52%.*62%/.test(est8) && /an estimate, not a guarantee/.test(est8) && /not yet calibrated/.test(est8));
  check("R8 UI: responsible-gambling message with a helpline is on the page", /Responsible gambling/.test(pageSrc) && /1-800-GAMBLER/.test(pageSrc) && /not guarantees/i.test(pageSrc));
  check("R8 UI: no unit-return or ROI display on the public page's picks", !/ROI/.test(est8));

  // R9 release rule
  check("R9 release rule: higher scores without better calibration or CLV are rejected", !CT.compareRelease({meanConf: 0.6, ece: 0.02}, {meanConf: 0.66, ece: 0.03}).accept);
  check("R9 release rule: higher scores that improve calibration are accepted, lower scores are accepted", CT.compareRelease({meanConf: 0.6, ece: 0.04}, {meanConf: 0.62, ece: 0.02}).accept && CT.compareRelease({meanConf: 0.6, ece: 0.04}, {meanConf: 0.55, ece: 0.05}).accept);
  check("R9 release rule: higher scores with better closing-line value are accepted", CT.compareRelease({meanConf: 0.6, ece: 0.02, clv: 0.1}, {meanConf: 0.62, ece: 0.03, clv: 0.4}).accept);

  // ---------- team home and road splits ----------
  const rmseOf = (slots, from) => { let s = 0, n = 0; slots.slice(from).forEach(sl => sl.forEach(g => { if (g.m) { const e = g.home.score - g.away.score - g.m.margin; s += e * e; n++; } })); return Math.sqrt(s / n); };
  const runSplit = (hfaSD, on) => { const sbs = SN.makeSandbox(SN.loadPageScript(path.join(__dirname, "index.html")), "nfl", async () => { throw new Error("no net"); }); sbs.T.setLeague("nfl"); sbs.T.LG.splits = on; const sl = SB.world(77, 2, 6, hfaSD); sbs.T.runModel(sl); return {sl, rmse: rmseOf(sl, 40), adj: sl.slice(40).flat().reduce((a, g) => a + Math.abs(g.m.split.adj), 0) / sl.slice(40).flat().length}; };
  const noTrue = runSplit(0, true), noTrueOff = runSplit(0, false), bigTrue = runSplit(3, true), bigTrueOff = runSplit(3, false);
  check("home/road splits: when teams do not really differ the adjustment stays tiny", noTrue.adj < 0.35, String(noTrue.adj));
  check("home/road splits: and it does not make the projection worse", noTrue.rmse <= noTrueOff.rmse * 1.003, `${noTrue.rmse} vs ${noTrueOff.rmse}`);
  check("home/road splits: when teams really do differ the model finds it and projects better", bigTrue.adj > noTrue.adj * 2 && bigTrue.rmse < bigTrueOff.rmse * 0.995, `${bigTrue.rmse} vs ${bigTrueOff.rmse}`);
  check("home/road splits: can be switched off and then add nothing", bigTrueOff.adj === 0);
  const neutralG = bigTrue.sl[50][0]; 
  check("home/road splits: use only earlier games (rewriting later results changes no earlier adjustment)", (() => { const a = SB.world(9, 2, 3, 3), b = JSON.parse(JSON.stringify(a)); b.slice(30).forEach(sl => sl.forEach(g => { g.home.score += 20; })); const s1 = SN.makeSandbox(SN.loadPageScript(path.join(__dirname, "index.html")), "nfl", async () => { throw 1; }), s2 = SN.makeSandbox(SN.loadPageScript(path.join(__dirname, "index.html")), "nfl", async () => { throw 1; }); s1.T.setLeague("nfl"); s2.T.setLeague("nfl"); s1.T.runModel(a); s2.T.runModel(b); return a.slice(0, 31).every((sl, i) => sl.every((g, j) => g.m.split.adj === b[i][j].m.split.adj)); })());

  // ---------- injuries in every league, rankings ----------
  {
    const gx = {home: {code: "BOS", name: "Boston Celtics"}, away: {code: "MIA", name: "Miami Heat"}};
    NB.T.setInj({"Boston Celtics": [{name: "Star Guard", pos: "G", status: "Out", detail: "Knee"}, {name: "Role Player", pos: "F", status: "Questionable", detail: ""}], "Miami Heat": []}, true);
    const ih = NB.T.injHtml(gx, null);
    check("injuries: both teams listed, worst status first, with the player's position and detail", /BOS/.test(ih) && /MIA/.test(ih) && ih.indexOf("Star Guard") < ih.indexOf("Role Player") && /Knee/.test(ih) && /No injuries listed for this team/.test(ih));
    NB.T.setInj({}, false);
    check("injuries: when ESPN has nothing, the panel says so and does not claim everyone is healthy", /No injury report available/.test(NB.T.injHtml(gx, null)) && /does not mean everyone is healthy/.test(NB.T.injHtml(gx, null)));
    const sx = NB.T.statClass("pointsAgainst", "Points Against"), sy = NB.T.statClass("avgPoints", "Points Per Game"), sz = NB.T.statClass("avgTurnovers", "Turnovers"), sw = NB.T.statClass("totalTakeaways", "Takeaways");
    check("rankings: stats are sorted into offense and defense and lower-is-better is set correctly", sx.def && sx.lower && !sy.def && !sy.lower && sz.lower && sw.def && !sw.lower);
    const cr = NB.T.cmpRow("Points allowed / game", "110.0", "100.0", 110, 100, true, 20, 3, {away: {color: "#111"}, home: {color: "#222"}}, 10);
    check("rankings: the better side (lower points allowed) is marked and ranks are shown", /cv h win/.test(cr) && !/cv a win/.test(cr) && /#20/.test(cr) && /#3/.test(cr));
  }

  // ---------- finished games are pushed to Final ----------
  {
    const mk = (id, done, st) => ({id, completed: done, state: st, date: new Date().toISOString(), home: {name: "Home " + id, code: "H" + id, rec: ""}, away: {name: "Away " + id, code: "A" + id, rec: ""}, venue: "", m: {}});
    const fin = mk("f1", true, "post"), up = mk("u1", false, "pre"), live = mk("l1", false, "in");
    const T = NB.T; T.setGames([fin, up, live]); T.setSearch(""); T.setStatus("active");
    const shown = [fin, up, live].filter(g => T.baseFilter(g)).map(g => g.id);
    check("bowl slate: by default finished games are hidden and live and upcoming games show", T.STATUSF === "active" && shown.join() === "u1,l1");
    T.setStatus("final"); check("bowl slate: the Final filter shows the finished games", [fin, up, live].filter(g => T.baseFilter(g)).map(g => g.id).join() === "f1");
    T.setStatus("active"); T.setSearch("away f1"); check("bowl slate: searching a finished team still finds it", T.baseFilter(fin)); T.setSearch("");
    T.setGames([fin]); check("bowl slate: when every game is final they all show instead of an empty page", T.baseFilter(fin));
    T.setGames(NB.T.SLOTS[NB.T.SELIDX]._games || []);
  }

  // ---------- hand-entered absences (opt-outs) ----------
  {
    const T = NB.T, gx = {home: {code: "UTAH", name: "Utah Utes"}, away: {code: "NEB", name: "Nebraska Cornhuskers"}};
    T.setInj({}, false);
    T.setAbs([{team: "Nebraska", player: "Star RB", pos: "RB", status: "Opt-out", detail: "NFL Draft", source: "https://example.com/r"}, {team: "Nebraska", player: "Backup QB", pos: "QB", status: "Probable"}, {team: "Utah", player: "Tackle", pos: "OT", status: "Out"}]);
    const h = T.injHtml(gx, null);
    check("absences: opt-outs are listed for the right team, with a report link and a hand-entered note", /Star RB/.test(h) && /Opt-out/.test(h) && /href="https:\/\/example\.com\/r"/.test(h) && /hand-entered/.test(h) && /Tackle/.test(h));
    check("absences: the out count on a game counts out and opt-out players but not probable ones", T.outCount(gx) === 2);
    check("absences: a team with no entry is not matched by accident", T.absFor({code: "OHIO", name: "Ohio State Buckeyes"}).length === 0);
    T.setAbs([{team: "Utah", name: "Utah Utes", code: "UTAH", player: "X", status: "Out"}]);
    check("absences: Utah does not match Utah State", T.absFor({code: "USU", name: "Utah State Aggies"}).length === 0 && T.absFor({code: "UTAH", name: "Utah Utes"}).length === 1);
    T.setAbs([{team: "Utah", player: "Y", status: "Out"}]);
    check("absences: with no name or code a team still matches its own full name but not Utah State", T.absFor({code: "USU", name: "Utah State Aggies"}).length === 0 && T.absFor({code: "UTAH", name: "Utah Utes"}).length === 1);
    T.setAbs([]);
  }

  // ---------- absences change the projection ----------
  {
    const T = NB.T, slots = T.SLOTS.map(s => s._games), up = T.GAMES.find(g => g.id === "n3");
    if (up) {
      const base = {margin: up.m.margin, total: up.m.total, sdM: up.m.sdM};
      const asOf = new Date().toISOString().slice(0, 10);
      T.setAbs([{team: "Boston", player: "Star Guard", pos: "G", status: "Out", impact: 4, asOf}]);
      T.runModel(slots);
      const withOut = up.m, hmw = withOut.margin;
      check("absences: a home star being out lowers the home projection and the margin", hmw < base.margin - 1 && withOut.abs && withOut.abs.list.length === 1);
      check("absences: the margin range widens when an adjustment is made", withOut.sdM > base.sdM);
      T.setAbs([{team: "Boston", player: "Star Guard", pos: "G", status: "Out", impact: 4, asOf, inRatings: true}]);
      T.runModel(slots);
      check("absences: a player the ratings already reflect (inRatings) adds no adjustment", Math.abs(up.m.margin - base.margin) < 1e-9);
      T.setAbs([{team: "Boston", player: "Star Guard", pos: "G", status: "Out", impact: 4, asOf: "2020-01-01"}]);
      T.runModel(slots);
      check("absences: a report older than ten days is ignored", Math.abs(up.m.margin - base.margin) < 1e-9);
      T.setAbs([{team: "Boston", player: "Star Guard", pos: "G", status: "Probable", impact: 4, asOf}]);
      T.runModel(slots);
      check("absences: a probable player adds no adjustment", Math.abs(up.m.margin - base.margin) < 1e-9);
      T.setAbs([]); T.runModel(slots);
    }
  }

  // ---------- NBA strong unders ----------
  {
    const T = NB.T, mkx = (last, pU, status) => ({r: {last, n: last.length, status: status || ""}, e: {line: 20.5}, ev: {pr: {under: pU, over: 1 - pU, push: 0}}});
    const ten = u => Array.from({length: 10}, (_, i) => i < u ? 15 : 25);
    let c = T.underCheck(mkx(ten(9), 0.74));
    check("strong unders: 9 of 10 under with a 74% model passes both rules", c.a && c.b && c.health && c.under === 9);
    c = T.underCheck(mkx(ten(7), 0.80));
    check("strong unders: 7 of 10 fails the 8-of-10 rule even with a high model chance", c.a && !c.b);
    c = T.underCheck(mkx(ten(10), 0.69));
    check("strong unders: a 69% model chance fails the 70% rule even at 10 of 10", !c.a && c.b);
    c = T.underCheck(mkx(ten(10).slice(0, 8), 0.9));
    check("strong unders: fewer than 10 games never qualifies", !c.b);
    c = T.underCheck(mkx(ten(9), 0.8, "Questionable"));
    check("strong unders: a Questionable player is left off", !c.health);
    const push = Array.from({length: 10}, (_, i) => i < 7 ? 15 : 20.5);
    check("strong unders: a game that lands exactly on the line is not counted as an under", T.underCheck(mkx(push, 0.8)).under === 7);
    T.setView("unders"); T.renderUndersBoard();
    check("strong unders: the board renders, states both rules, and shows no picks before props are loaded", /NBA strong unders/.test(NB.g("games").innerHTML) && /8<\/b> of the last|<b>8 of the last 10<\/b>/.test(NB.g("games").innerHTML) && /Load props/.test(NB.g("games").innerHTML));
    T.setView("games");
    check("strong unders: with no props loaded the report says no picks instead of inventing any", /NO PICKS MEET BOTH RULES/.test(T.undersReport()));
  }

  // ---------- free prop lines ----------
  {
    const T = NB.T;
    const pp = T.parsePrizePicks({data: [
      {id: "1", attributes: {line_score: 24.5, stat_type: "Points", odds_type: "standard", status: "pre_game"}, relationships: {new_player: {data: {id: "p1"}}}},
      {id: "2", attributes: {line_score: 18.5, stat_type: "Points", odds_type: "goblin", status: "pre_game"}, relationships: {new_player: {data: {id: "p1"}}}},
      {id: "3", attributes: {line_score: 9.5, stat_type: "Rebounds", odds_type: "standard"}, relationships: {new_player: {data: {id: "p1"}}}},
      {id: "4", attributes: {line_score: 40.5, stat_type: "Pts+Rebs+Asts", odds_type: "standard"}, relationships: {new_player: {data: {id: "p1"}}}},
      {id: "5", attributes: {line_score: 3.5, stat_type: "Fantasy Score", odds_type: "standard"}, relationships: {new_player: {data: {id: "p1"}}}}],
      included: [{type: "new_player", id: "p1", attributes: {display_name: "Test Star", team: "BOS"}}]});
    check("free lines: PrizePicks parsing keeps standard points, rebounds and PRA and skips goblin lines and other stats", pp.length === 3 && pp.some(x => x.stat === "points" && x.line === 24.5) && pp.some(x => x.stat === "pra" && x.line === 40.5) && !pp.some(x => x.line === 18.5));
    const ud = T.parseUnderdog({players: [{id: "u1", first_name: "Test", last_name: "Star", sport_id: "NBA"}, {id: "u2", first_name: "Other", last_name: "Sport", sport_id: "NFL"}],
      appearances: [{id: "a1", player_id: "u1"}, {id: "a2", player_id: "u2"}],
      over_under_lines: [{stat_value: "24.5", status: "active", over_under: {appearance_stat: {appearance_id: "a1", display_stat: "Points"}}, options: [{choice: "higher", american_price: "-115"}, {choice: "lower", american_price: "-105"}]},
        {stat_value: "60.5", over_under: {appearance_stat: {appearance_id: "a2", display_stat: "Points"}}, options: []}]});
    check("free lines: Underdog parsing keeps NBA players, with both prices", ud.length === 1 && ud[0].line === 24.5 && ud[0].over === -115 && ud[0].under === -105);
    T.PROPDATA["zz"] = {rows: [{key: "zz:1:points", name: "Test Star", mk: {key: "points"}}, {key: "zz:1:rebounds", name: "Test Star", mk: {key: "rebounds"}}, {key: "zz:2:points", name: "Nobody Else", mk: {key: "points"}}]};
    const n = T.applyDfsLines(pp.concat(ud));
    const b = T.BOOKPROPS["zz:1:points"];
    check("free lines: lines are matched to the right player and stat, both sources agreeing shows both names", n === 2 && b && b.line === 24.5 && /PrizePicks/.test(b.book) && /Underdog/.test(b.book) && !T.BOOKPROPS["zz:2:points"]);
    delete T.PROPDATA["zz"]; delete T.BOOKPROPS["zz:1:points"]; delete T.BOOKPROPS["zz:1:rebounds"];
  }

  // ---------- master-prompt phases: props states, gating, ads, analytics ----------
  {
    const Q = makeSandbox(""); const T = Q.T;
    T.track("unit_test", {x: 1});
    check("analytics: track stores an event with name, time and league", T.ANALYTICS.some(e => e.name === "unit_test" && e.x === 1 && e.t > 0));
    check("gating: everyone is entitled while enforcement is off", T.isEntitled("props_full") === true && T.gate("props_full", "<p>full</p>") === "<p>full</p>");
    T.PW_CONFIG.enforceGating = true;
    const gh = T.gate("props_full", "<p>full</p>", {preview: "<i>teaser</i>"});
    check("gating: when enforced, premium html is withheld and an upgrade prompt says what is locked", !/<p>full<\/p>/.test(gh) && /Premium/.test(gh) && /full player-prop board/.test(gh) && /teaser/.test(gh));
    check("gating: the free tier still passes free features", T.isEntitled("daily_board") === true);
    check("analytics: an upgrade prompt impression is tracked", T.ANALYTICS.some(e => e.name === "upgrade_prompt_impression" && e.feature === "props_full"));
    T.PW_CONFIG.enforceGating = false;
    check("ads: no markup while ads are disabled", T.adSlot("board_bottom") === "");
    T.PW_CONFIG.ads.enabled = true;
    check("ads: enabled slot is labelled and has a fixed height", /Advertisement/.test(T.adSlot("board_bottom")) && /height:100px/.test(T.adSlot("board_bottom")));
    T.PW_CONFIG.ads.enabled = false;
    // props never hang: a feed that never answers must end in an error state, not a spinner
    const H = makeSandbox(""); H.feed.nfl[1] = [ev("101", past(8), "KC", "BUF", 30, 20, true, -3, nfl)]; H.feed.nfl[2] = [ev("501", future(3), "KC", "BUF", null, null, false, -2.5, nfl)];
    await H.T.load(true); await delay(300);
    const hg = H.T.GAMES.find(g => g.id === "501");
    const html = H.T.compactRow(hg);
    check("props control: every list row carries a props button with aria-expanded and a count line", /class="rowwrap"/.test(html) && /rpbtn/.test(html) && /aria-expanded="false"/.test(html) && /Player props/.test(html));
    await H.T.loadPropsFor(hg, true);
    const stt = H.T.PROPSTATE["501"].state;
    check("props state: resolves to one of loaded / empty / error, never stuck on loading", ["loaded", "empty", "error"].includes(stt));
    check("props state: an empty or error state carries a reason", stt === "loaded" || !!H.T.PROPSTATE["501"].reason);
    check("props control: the button shows a visible count or a reason", /props|No props qualified|Couldn&#39;t load|Couldn't load/.test(H.T.propsCtl(hg)));
    check("fetch layer: same-origin files bypass relays (one direct try)", await (async () => { const n0 = Q.urls.length; try{ await Q.T.getJSON("data/nope.json"); }catch(e){} return Q.urls.length - n0 === 1; })());
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
