# AeroRad · Radiation at altitude

**[Flight replay](https://bhhvcf7-glitch.github.io/AeroRad/#lab) · [Scenario simulator](https://bhhvcf7-glitch.github.io/AeroRad/#scenario) · [العربية](https://bhhvcf7-glitch.github.io/AeroRad/ar.html) · [Research presentation](https://bhhvcf7-glitch.github.io/AeroRad/presentation.html) · [Analysis notebook](Analysis.ipynb)**

[![AeroRad interactive flight lab](preview.jpg)](https://bhhvcf7-glitch.github.io/AeroRad/)

How well can a model estimate radiation on a flight it has never seen? Across **38 flights**, a random forest using atmospheric depth and geomagnetic features reduced mean absolute error by **26.0%** relative to the altitude-only forest.

- **Explore** 5,970 readings, compare held-out predictions and export flight profiles.
- **Inspect** the [physics and ML pipeline](pipeline.py) and [validation tests](test_pipeline.py).
- **Run offline** by downloading the repository ZIP, extracting it and opening index.html.

Built with Python, pandas, NumPy, scikit-learn and JavaScript Canvas.

## Interactive experiments

- **Replay** any of 38 altitude profiles at four speeds. A complete replay takes 24 seconds at 1×. The marker interpolates between retained samples for display. Gaps above 90 s are skipped. Dose updates at recorded samples only.
- **Simulate this reading** transfers altitude, absolute magnetic latitude and cutoff rigidity into the interactive model, rounded to the nearest available slider step. Pin a result and change one variable to see how the estimate moves.
- **Inspect support** via the count of samples within ±0.25 km, ±3° and ±0.5 GV. Fewer than 20 samples triggers a descriptive warning. This is a heuristic, not a confidence interval. The sliders allow combinations that may be physically implausible.

The simulator runs a separate 120-tree fit on all retained observations. Its predictions are educational scenarios. Only the flight replay uses held-out predictions. Run `node check-model.cjs` to compare browser inference against 44 scikit-learn reference values. Running `python pipeline.py` regenerates the exported model as well as the dashboard data.

## What generalizes to an unseen flight?

Five-fold GroupKFold holds out entire flights. Every plotted prediction comes from a forest trained without that flight. All models use identical folds. Scores pool 5,970 readings from 38 flights. The final column averages errors within each flight first.

| Model | MAE | RMSE | R² | Flight MAE |
|---|---:|---:|---:|---:|
| Training mean | 3.495 | 4.343 | −0.018 | 3.574 |
| Altitude linear | 3.031 | 3.991 | 0.140 | 2.900 |
| Depth + magnetic linear | 2.792 | 3.651 | 0.281 | 2.355 |
| Altitude forest | 3.222 | 4.184 | 0.055 | 3.079 |
| Depth + magnetic forest | 2.385 | 3.365 | 0.389 | 1.910 |

Error units are µSv/h. Both forests use 120 trees and minimum leaf size 25. The full forest replaces altitude with atmospheric depth and adds absolute geomagnetic latitude and cutoff rigidity. The paired improvement in flight MAE is 1.169 µSv/h (95% percentile range 0.764–1.637 from 10,000 paired flight resamples with predictions held fixed). This comparison cannot isolate one feature's effect. No independent external test set was available. Shared routes, missing solar conditions and possible use of related variables in the original effective dose estimates limit interpretation.

## Physics and data

- [ARMAS archive](https://sol.spacenvironment.net/ARMAS/Archive/) via the supplied 2025–26 extract. Start with 8,651 observations from 41 flights. Keep valid_data, quality flag 0, altitude 8–16 km and nonnegative rate. Actual retained range 8.009–12.200 km. All 813 zeros remain in training. Pearson r changes from 0.403 to 0.334 without them.
- Approximate reported altitude as geopotential altitude. Use a dry [standard atmosphere](https://pages.hmc.edu/spjut/AdvRoc/PDF/StandardAtmosphere.pdf) with lapse rate 6.5 K/km below 11 km and isothermal air above. Hydrostatic column mass X = P/(10g) in g/cm² for P in Pa. This is a shielding proxy. The learned relationship is empirical.
- Integrate estimated effective dose rates by trapezoids within each flight, in hours. Omit gaps over 90 seconds. Times are relative to the first retained reading. Integrated dose covers observed intervals only. Educational research only. Unsuitable for personal dosimetry or flight decisions.

## Reproduce

Use Python 3.12 from this directory. Raw CSVs are excluded from Git. Place the original ARMAS_2025_2026_Raw.csv extract here to rerun the pipeline or notebook.

```sh
python -m pip install -r requirements.txt
python pipeline.py
python -m unittest -v
```

Tests also work on the packaged outputs without the raw extract. Analysis.ipynb contains the original exploratory analysis for Jupyter. The presentation is a fixed snapshot. Rebuilding updates points.js and results.js for the dashboard. Its sample labels and tests refer to this extract.

Each flight record in results.js contains elapsed seconds, altitude (km), recorded rate (µSv/h), depth (g/cm²), absolute magnetic latitude (degrees), cutoff rigidity (GV) and held-out prediction (µSv/h). CSV exports are available by flight or altitude band.
