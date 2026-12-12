"use strict";
// Loads the website's own pure functions (calibration, simulation, grading) so every script uses exactly the code the site runs.
const path = require("path");
const {makeSandbox, loadPageScript} = require("./snapshot.js");
let cache = null;
function pure(){
  if(cache) return cache;
  const code = loadPageScript(path.join(__dirname, "..", "index.html"));
  const sb = makeSandbox(code, "nfl", async () => { throw new Error("no network"); });
  cache = sb.T.P; return cache;
}
module.exports = {pure};
