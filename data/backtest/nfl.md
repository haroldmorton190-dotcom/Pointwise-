# NFL backtest

Seasons 2010-2026 (tested 2013+), 3601 games, EPA features: no.

| Model | Accuracy (95% range) | Brier | Log loss | ECE | Brier vs market (95% range) | ROI at +3% edge | ROI at +5% edge |
|---|---|---|---|---|---|---|---|
| Market (closing moneyline, vig removed) | 66.7% (65.1% to 68.2%) | 0.2111 | 0.6099 | 0.0133 | 0.0000 (0.0000 to 0.0000) | no bets | no bets |
| Closing spread turned into a probability | 66.7% (65.1% to 68.2%) | 0.2117 | 0.6114 | 0.0286 | 0.0006 (-0.0003 to 0.0014) | -2.3% (1104 bets, 95% range -11.6% to 7.1%) | 14.3% (122 bets, 95% range -16.0% to 48.0%) |
| Site engine: ratings only (live headline model) | 61.6% (60.0% to 63.2%) | 0.2284 | 0.6479 | 0.0145 | 0.0173 (0.0139 to 0.0207) | -7.5% (2887 bets, 95% range -12.8% to -2.4%) | -7.3% (2429 bets, 95% range -12.8% to -1.5%) |
| Site engine: market-informed blend | 66.5% (65.0% to 68.1%) | 0.2128 | 0.6140 | 0.0263 | 0.0017 (0.0006 to 0.0028) | -4.6% (1422 bets, 95% range -13.1% to 3.3%) | 1.3% (445 bets, 95% range -14.3% to 17.7%) |
| Site engine: ratings plus schedule adjustments (experimental) | 61.4% (59.8% to 63.0%) | 0.2289 | 0.6487 | 0.0212 | 0.0178 (0.0143 to 0.0211) | -7.5% (2841 bets, 95% range -12.6% to -2.5%) | -7.5% (2308 bets, 95% range -13.3% to -1.7%) |
| Logistic regression: market only (recalibration) | 66.8% (65.2% to 68.3%) | 0.2111 | 0.6098 | 0.0094 | -0.0000 (-0.0003 to 0.0003) | no bets | no bets |
| Logistic regression: market + engine margin | 66.7% (65.1% to 68.2%) | 0.2112 | 0.6100 | 0.0122 | 0.0001 (-0.0004 to 0.0005) | 4.4% (165 bets, 95% range -6.4% to 15.1%) | 6.2% (3 bets, 95% range -48.6% to 64.5%) |
| Logistic regression: + rest, division, roof, wind, cold | 66.5% (64.9% to 68.0%) | 0.2119 | 0.6115 | 0.0111 | 0.0007 (0.0001 to 0.0014) | -5.0% (467 bets, 95% range -12.8% to 1.8%) | -19.1% (86 bets, 95% range -37.9% to -2.1%) |
| Gradient boosting (same features) | 66.5% (65.0% to 68.1%) | 0.2135 | 0.6158 | 0.0133 | 0.0024 (0.0011 to 0.0036) | -5.9% (1537 bets, 95% range -11.8% to 0.2%) | -5.0% (726 bets, 95% range -13.8% to 4.0%) |

Negative "Brier vs market" means better than the market. If its range includes 0, there is no demonstrated improvement.

- Every prediction uses only earlier games; machine-learning models are fit on earlier seasons only.
- Closing lines are the strictest test: bets would really have been placed earlier at prices that may differ.
- 8 model variants were compared against the market. With that many comparisons, a 95% interval is optimistic: trust only large, stable gains.
- Return per unit is flat 1-unit bets on the side the model likes more than the market by the stated margin, at closing moneyline prices, after the bookmaker's margin.
