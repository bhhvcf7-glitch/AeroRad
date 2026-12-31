"""Rebuild dashboard data from the ARMAS extract. Run from the project root."""
import json
from pathlib import Path
import pandas as pd
import numpy as np
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor

def depth(h):
    """Dry standard atmosphere, h in metres approximated as geopotential height."""
    g, R, T, L = 9.80665, 287.05, 288.15, .0065
    p = 101325 * (1 - L * np.minimum(h, 11000) / T) ** (g / (R * L))
    return p * np.exp(-g * np.maximum(h-11000, 0) / (R * 216.65)) / (10*g)

def integrate(t, y):
    """Trapezoidal integral over adjacent valid samples separated by <=90 s."""
    dt = np.diff(t)
    keep = (dt > 0) & (dt <= 90)
    return float(np.sum((y[1:]+y[:-1])[keep]*dt[keep]/7200)), int(dt[keep].sum())

def export_scenario_model(model, features, target):
    """Ship a separate all-data fit for interactive scenarios only."""
    model.fit(features, target)
    trees = []
    for estimator in model.estimators_:
        tree = estimator.tree_
        # In sklearn's depth-first layout, left children immediately follow parents.
        nodes = []
        for i, left in enumerate(tree.children_left):
            if left == -1:
                nodes.append([-1, round(float(tree.value[i, 0, 0]), 8)])
            else:
                assert left == i + 1
                nodes.append([int(tree.feature[i]), float(tree.threshold[i]),
                              int(tree.children_right[i])])
        trees.append(nodes)
    # Small cross-language fixture for validating the browser implementation.
    checks = features.iloc[::137]
    fixtures = [[*row, float(y)] for row, y in zip(checks.to_numpy(), model.predict(checks))]
    payload = json.dumps(dict(trees=trees, checks=fixtures), separators=(',', ':'), allow_nan=False)
    Path('forest.js').write_text('const scenarioForest = ' + payload + ';\n')


def main():
    raw = pd.read_csv('ARMAS_2025_2026_Raw.csv')
    d = raw.loc[raw.reported_alt_m.between(8000,16000) & raw.source_note.eq('valid_data')
                & raw.quality_flag.eq(0) & raw.effective_dose_rate_usv_h.ge(0)].copy()
    d['time'] = pd.to_datetime(d.time_utc,utc=True)
    d.sort_values(['flight_id','time'],inplace=True)
    d['depth'] = depth(d.reported_alt_m)
    d['lat'] = d.geomag_lat_deg.abs()
    y = d.effective_dose_rate_usv_h
    groups = d.flight_id
    assert not d.duplicated(['flight_id','time']).any()
    folds = list(GroupKFold(5).split(d,y,groups))
    assert all(set(groups.iloc[a]).isdisjoint(groups.iloc[b]) for a,b in folds)
    features = ['depth','lat','cutoff_rigidity_gv']
    models = [('Training mean',DummyRegressor(),features),
              ('Altitude · OLS',LinearRegression(),['reported_alt_m']),
              ('Atmosphere + magnetic · OLS',LinearRegression(),features),
              ('Altitude · forest',RandomForestRegressor(n_estimators=120,min_samples_leaf=25,random_state=42),['reported_alt_m']),
              ('Random forest',RandomForestRegressor(n_estimators=120,min_samples_leaf=25,random_state=42),features)]
    metrics = []
    losses = []
    for name,model,cols in models:
        pred = cross_val_predict(model,d[cols],y,cv=folds)
        err = pred-y
        losses.append(abs(err).groupby(groups).mean().to_numpy())
        metrics.append([name,abs(err).mean(),np.sqrt((err**2).mean()),
                        1-(err**2).sum()/((y-y.mean())**2).sum(),abs(err).groupby(groups).mean().mean()])
    d['oof'] = pred
    export_scenario_model(models[-1][1], d[features], y)
    # Paired resampling preserves each flight as a cluster.
    delta = losses[-2]-losses[-1]
    samples = np.random.default_rng(42).choice(delta,(10000,len(delta))).mean(axis=1)
    interval = [float(delta.mean()), *np.quantile(samples,[.025,.975])]
    flights = []
    for _,f in d.groupby('flight_id'):
        t = (f.time-f.time.min()).dt.total_seconds().astype(int).to_numpy()
        r = f.effective_dose_rate_usv_h.to_numpy()
        dose,seconds = integrate(t,r)
        flights.append(dict(dose=dose,seconds=seconds,points=np.column_stack(
            (t,f.reported_alt_m/1000,r,f.depth.round(2),f.lat,f.cutoff_rigidity_gv,f.oof)).round(6).tolist()))
    print(metrics,interval)
    Path('results.js').write_text('const study = '+json.dumps(dict(flights=flights,metrics=metrics,interval=interval),allow_nan=False)+';')
    Path('points.js').write_text('const readings = '+json.dumps(np.column_stack(
        (d.reported_alt_m/1000,y)).round(6).tolist())+';')

if __name__ == '__main__':
    main()
