# Confidence calibration: before and after (SYNTHETIC data)

**This report uses simulated games where the true probabilities are known. It tests the calibration machinery. It is not evidence that the model beats real markets.** Real-data evidence comes from `scripts/backtest-nfl.js` and the public pick log (`data/archive`).

Before = the model probability the site used to show. After = the new confidence score (calibrated on earlier games only, shrunk toward the no-vig market, widened by uncertainty). Evaluated on seasons 2 to 4, where every pick was made using only earlier games.

## efficient market (line within about 1 point of the truth)

| Market | Picks | Won | Avg shown before | Avg shown after | Calibration error before | after | Brier before | after | Log loss before | after | Release rule |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Moneyline | 788 | 65.9% | 66.0% | 65.1% | 0.021 | 0.026 | 0.210 | 0.218 | 0.605 | 0.627 | new scores accepted |
| Spread | 798 | 51.6% | 57.8% | 50.5% | 0.062 | 0.014 | 0.254 | 0.251 | 0.701 | 0.694 | new scores accepted |
| Totals | 801 | 53.7% | 58.6% | 52.2% | 0.049 | 0.015 | 0.252 | 0.250 | 0.697 | 0.693 | new scores accepted |

## soft market (line off by about 4 points)

| Market | Picks | Won | Avg shown before | Avg shown after | Calibration error before | after | Brier before | after | Log loss before | after | Release rule |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Moneyline | 795 | 67.5% | 67.8% | 71.6% | 0.032 | 0.041 | 0.200 | 0.212 | 0.585 | 0.615 | new scores rejected |
| Spread | 806 | 62.0% | 62.7% | 62.1% | 0.048 | 0.020 | 0.234 | 0.236 | 0.660 | 0.666 | new scores accepted |
| Totals | 798 | 58.9% | 63.3% | 61.0% | 0.045 | 0.027 | 0.240 | 0.241 | 0.673 | 0.674 | new scores accepted |

Release rule: a change that raises the average displayed score without lowering calibration error (or raising closing-line value) is rejected. Here the new scores are the candidate and the old scores are the baseline. Closing-line value cannot be tested on synthetic data.

Brier score is the mean squared error of the probability (lower is better). The new scores are deliberately shrunk toward the market and toward 50% when inputs disagree, so they can lose a little Brier score to the old raw probability while being better calibrated; the table shows where that happens.
