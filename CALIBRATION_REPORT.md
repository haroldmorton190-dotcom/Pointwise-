# Confidence calibration: before and after (SYNTHETIC data)

**This report uses simulated games where the true probabilities are known. It tests the calibration machinery. It is not evidence that the model beats real markets.** Real-data evidence comes from `scripts/backtest-nfl.js` and the public pick log (`data/archive`).

Before = the model probability the site used to show. After = the new confidence score (calibrated on earlier games only, shrunk toward the no-vig market, widened by uncertainty). Evaluated on seasons 2 to 4, where every pick was made using only earlier games.

## efficient market (line within about 1 point of the truth)

| Market | Picks | Won | Avg shown before | Avg shown after | Calibration error before | after | Brier before | after | Log loss before | after | Release rule |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Moneyline | 786 | 69.7% | 66.6% | 68.5% | 0.039 | 0.026 | 0.203 | 0.204 | 0.593 | 0.597 | new scores accepted |
| Spread | 801 | 51.9% | 57.6% | 51.6% | 0.057 | 0.004 | 0.256 | 0.250 | 0.706 | 0.693 | new scores accepted |
| Totals | 801 | 53.2% | 58.7% | 51.3% | 0.055 | 0.019 | 0.252 | 0.251 | 0.698 | 0.694 | new scores accepted |

## soft market (line off by about 4 points)

| Market | Picks | Won | Avg shown before | Avg shown after | Calibration error before | after | Brier before | after | Log loss before | after | Release rule |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Moneyline | 790 | 70.1% | 68.5% | 72.4% | 0.026 | 0.033 | 0.197 | 0.204 | 0.579 | 0.600 | new scores rejected |
| Spread | 800 | 62.5% | 63.0% | 62.3% | 0.036 | 0.026 | 0.231 | 0.236 | 0.655 | 0.666 | new scores accepted |
| Totals | 807 | 58.0% | 62.5% | 59.0% | 0.045 | 0.014 | 0.242 | 0.242 | 0.677 | 0.677 | new scores accepted |

Release rule: a change that raises the average displayed score without lowering calibration error (or raising closing-line value) is rejected. Here the new scores are the candidate and the old scores are the baseline. Closing-line value cannot be tested on synthetic data.

Brier score is the mean squared error of the probability (lower is better). The new scores are deliberately shrunk toward the market and toward 50% when inputs disagree, so they can lose a little Brier score to the old raw probability while being better calibrated; the table shows where that happens.
