# NFL backtest

Seasons 2010-2026 (tested 2013+), 3632 games, EPA features: no.

| Model | Accuracy (95% range) | Brier | Log loss | ECE | Brier vs market (95% range) | ROI at +3% edge | ROI at +5% edge |
|---|---|---|---|---|---|---|---|
| Market (closing moneyline, vig removed) | 66.8% (65.2% to 68.3%) | 0.2111 | 0.6099 | 0.0123 | 0.0000 (0.0000 to 0.0000) | no bets | no bets |
| Closing spread turned into a probability | 66.7% (65.2% to 68.3%) | 0.2117 | 0.6113 | 0.0276 | 0.0005 (-0.0002 to 0.0013) | -1.7% (1120 bets, 95% range -11.1% to 7.6%) | 15.2% (124 bets, 95% range -16.2% to 47.5%) |
| Site engine: ratings only (live headline model) | 61.6% (60.1% to 63.2%) | 0.2283 | 0.6476 | 0.0144 | 0.0172 (0.0140 to 0.0205) | -7.4% (2910 bets, 95% range -12.5% to -2.4%) | -7.2% (2450 bets, 95% range -13.1% to -1.5%) |
| Site engine: market-informed blend | 66.6% (65.1% to 68.1%) | 0.2128 | 0.6139 | 0.0254 | 0.0017 (0.0007 to 0.0027) | -4.2% (1430 bets, 95% range -12.4% to 4.3%) | 1.3% (445 bets, 95% range -14.3% to 17.7%) |
| Site engine: ratings plus schedule adjustments (experimental) | 61.4% (59.8% to 63.0%) | 0.2288 | 0.6486 | 0.0207 | 0.0177 (0.0145 to 0.0210) | -7.3% (2865 bets, 95% range -12.5% to -2.3%) | -7.5% (2329 bets, 95% range -13.4% to -1.4%) |
| Logistic regression: market only (recalibration) | 66.8% (65.3% to 68.3%) | 0.2111 | 0.6098 | 0.0100 | -0.0000 (-0.0003 to 0.0003) | no bets | no bets |
| Logistic regression: market + engine margin | 66.7% (65.2% to 68.3%) | 0.2112 | 0.6100 | 0.0118 | 0.0001 (-0.0004 to 0.0005) | 4.1% (167 bets, 95% range -6.8% to 14.3%) | 6.2% (3 bets, 95% range -48.6% to 64.5%) |
| Logistic regression: + rest, division, roof, wind, cold | 66.5% (65.0% to 68.1%) | 0.2118 | 0.6115 | 0.0107 | 0.0007 (0.0001 to 0.0014) | -5.0% (467 bets, 95% range -12.8% to 1.8%) | -19.1% (86 bets, 95% range -37.9% to -2.1%) |
| Gradient boosting (same features) | 66.6% (65.0% to 68.1%) | 0.2136 | 0.6162 | 0.0150 | 0.0025 (0.0013 to 0.0036) | -6.4% (1550 bets, 95% range -12.1% to -0.7%) | -5.5% (731 bets, 95% range -14.7% to 3.3%) |

Negative "Brier vs market" means better than the market. If its range includes 0, there is no demonstrated improvement.

- Every prediction uses only earlier games; machine-learning models are fit on earlier seasons only.
- Closing lines are the strictest test: bets would really have been placed earlier at prices that may differ.
- 8 model variants were compared against the market. With that many comparisons, a 95% interval is optimistic: trust only large, stable gains.
- Return per unit is flat 1-unit bets on the side the model likes more than the market by the stated margin, at closing moneyline prices, after the bookmaker's margin.
