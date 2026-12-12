# Confidence score rework (conf-1.0): change plan, status and limits

## What a score means
For each game and market (moneyline, spread, total) the page shows **Confidence X% (range L-H%)**. X is the estimated chance that the picked side wins, built so that picks shown at X% should win about X% of the time in earlier graded games. It is an estimate, not a guarantee. It is **not** chosen to look high.

## Formula (also in the page source above `CONF_VERSION`)
1. **Raw probability** from the ratings model. Input uncertainty is carried through **20,000 Monte Carlo draws** per game and market: each draw perturbs the model's expected margin or total by an error whose size shrinks with games played (0.75 x error SD / sqrt(games + 2)), then plays the game out. The 5th and 95th percentiles of the win probability across draws give the range.
2. **Calibrate** with Platt scaling (100-399 graded picks) or isotonic regression (400+), fit only on picks graded before the slate. Under 100 picks it is marked "not yet calibrated".
3. **Shrink toward the no-vig market**: p = w x model + (1 - w) x market. w is 0 until 50 graded picks, then the log-loss-best weight on earlier games, capped at 0.6 until 300 picks. Spread and total with no logged price use 0.5.
4. **Score** = 0.5 + max(0, p - 0.5) x Agree x Quality x Uncertainty
   - Agree = (share of the ratings, experimental and market-informed models on the picked side) x (1 - spread of their numbers / (0.5 x error SD))
   - Quality = 0.4 x sample size + 0.25 x line and price availability + 0.35 x data freshness (full under 10 minutes, zero at 60)
   - Uncertainty = 1 - (range width / 0.5), floored at 0, so **a wider range always lowers the score**
5. **Calibrate the score itself** the same out-of-sample way, then apply a monitor: if the last 200 graded scores averaged more than one standard error above the win rate, all future scores are lowered by that gap (never raised).
6. Data older than 60 minutes **withholds** the number and the pick is not logged.

## Requirement status
| # | Requirement | Status | Where it is tested |
|---|---|---|---|
| 1 | Score from calibrated probability, agreement, quality, uncertainty; documented | Built | `R1` tests |
| 2 | Out-of-sample calibration, reliability chart, Brier and log loss per sport and market | Built. Chart and metrics are in Results > "Confidence calibration" and `admin.html` | `R2` tests |
| 3 | 20,000+ simulations, uncertainty lowers the score | Built. Shown/frozen games use 20,000 draws; history uses the exact closed form of the same formula (verified equal) so walk-forward stays fast | `R3` tests |
| 4 | Shrink toward no-vig market until backtests justify weight | Built | `R4` tests |
| 5 | No leakage | Walk-forward by construction; test proves rewriting later results changes no earlier prediction. Reconstructed history still grades against ESPN's last-reported line, which can be the closing line, so reconstructed numbers are labeled and are not a live record | `R5` tests |
| 6 | Build fails on over-confidence (3 pts), calibration error above 0.05, stale data | Built: `scripts/gate.js`, run in `ci.yml` and after every snapshot | `R6` tests |
| 7 | Immutable pick log with closing line and result; ROI, CLV, calibration dashboard | Built: hourly `snapshot.yml` writes `data/archive/<league>.json` with a SHA-256 hash chain; `report.js` writes `data/reports/summary.json`; `admin.html` draws it | `R7` tests |
| 8 | Public UI: probability, range, estimate label, responsible gambling | Built | `R8` tests |
| 9 | Reject changes that raise scores without better calibration or CLV | Built as `compareRelease` and applied in `CALIBRATION_REPORT.md` | `R9` tests |

## Honest limits
- **The before/after report is on synthetic games** (`CALIBRATION_REPORT.md`). This environment has no internet, so it could not be run on real NFL, NBA or college history. `scripts/backtest-nfl.js` (real nflverse data) exists but has not been run. On synthetic data the new scores fixed spread and totals over-confidence and were rejected by the release rule for the moneyline in the soft-market world (higher scores, slightly worse calibration and Brier). That market is not proven.
- The log is only "before tip-off" for picks the hourly job sees. A game that tips off between runs is not in the log, and the page says "Not yet in the public pick log" for it. Hourly GitHub schedules can also be delayed.
- The hash chain proves the log was not edited after the fact; it does not stop someone with repository write access from rewriting history and all hashes together. Git history is the second record.
- `admin.html` is a static page, not access-controlled. Do not put anything secret in the repo.
- Player props still use an input-reliability score, not this calibrated confidence, and are labeled that way.
- Injuries, lineups, tempo, pace, referee and line-movement data are not connected, so none are in any score.
- Closing-line value needs the line logged at pick time and the line at close from the same feed; ESPN gives no timestamps, so CLV is approximate.
