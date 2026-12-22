# NFL backtest

Seasons 2010-2026 (tested 2013+), 3616 games, EPA features: no.

| Model | Accuracy (95% range) | Brier | Log loss | ECE | Brier vs market (95% range) | ROI at +3% edge | ROI at +5% edge |
|---|---|---|---|---|---|---|---|
| Market (closing moneyline, vig removed) | 66.7% (65.1% to 68.2%) | 0.2113 | 0.6103 | 0.0126 | 0.0000 (0.0000 to 0.0000) | no bets | no bets |
| Closing spread turned into a probability | 66.6% (65.1% to 68.2%) | 0.2118 | 0.6117 | 0.0274 | 0.0005 (-0.0003 to 0.0013) | -1.3% (1114 bets, 95% range -10.0% to 8.0%) | 16.1% (123 bets, 95% range -15.4% to 50.7%) |
| Site engine: ratings only (live headline model) | 61.6% (60.0% to 63.2%) | 0.2284 | 0.6478 | 0.0144 | 0.0170 (0.0134 to 0.0207) | -7.2% (2897 bets, 95% range -12.3% to -2.1%) | -7.1% (2438 bets, 95% range -13.0% to -1.1%) |
| Site engine: market-informed blend | 66.5% (65.0% to 68.0%) | 0.2130 | 0.6143 | 0.0251 | 0.0017 (0.0006 to 0.0027) | -4.0% (1426 bets, 95% range -12.4% to 4.0%) | 1.3% (445 bets, 95% range -14.3% to 17.7%) |
| Site engine: ratings plus schedule adjustments (experimental) | 61.4% (59.8% to 63.0%) | 0.2289 | 0.6487 | 0.0213 | 0.0175 (0.0141 to 0.0211) | -7.2% (2853 bets, 95% range -12.2% to -1.9%) | -7.3% (2317 bets, 95% range -13.3% to -1.5%) |
| Logistic regression: market only (recalibration) | 66.7% (65.2% to 68.2%) | 0.2113 | 0.6103 | 0.0104 | -0.0000 (-0.0003 to 0.0003) | no bets | no bets |
| Logistic regression: market + engine margin | 66.6% (65.1% to 68.2%) | 0.2114 | 0.6105 | 0.0124 | 0.0001 (-0.0004 to 0.0005) | 3.8% (166 bets, 95% range -7.0% to 15.2%) | 6.2% (3 bets, 95% range -48.6% to 64.5%) |
| Logistic regression: + rest, division, roof, wind, cold | 66.5% (64.9% to 68.0%) | 0.2121 | 0.6120 | 0.0116 | 0.0007 (0.0001 to 0.0014) | -5.0% (467 bets, 95% range -12.8% to 1.8%) | -19.1% (86 bets, 95% range -37.9% to -2.1%) |
| Gradient boosting (same features) | 66.5% (65.0% to 68.0%) | 0.2137 | 0.6165 | 0.0142 | 0.0024 (0.0012 to 0.0037) | -6.2% (1545 bets, 95% range -11.9% to -0.3%) | -5.4% (729 bets, 95% range -14.2% to 3.5%) |

Negative "Brier vs market" means better than the market. If its range includes 0, there is no demonstrated improvement.

- Every prediction uses only earlier games; machine-learning models are fit on earlier seasons only.
- Closing lines are the strictest test: bets would really have been placed earlier at prices that may differ.
- 8 model variants were compared against the market. With that many comparisons, a 95% interval is optimistic: trust only large, stable gains.
- Return per unit is flat 1-unit bets on the side the model likes more than the market by the stated margin, at closing moneyline prices, after the bookmaker's margin.
