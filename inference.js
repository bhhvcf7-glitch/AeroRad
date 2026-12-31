// Match the standard-atmosphere approximation used by pipeline.py.
function columnDepth(km) {
  const h = km * 1000, g = 9.80665, R = 287.05, lapse = 0.0065;
  const p = 101325 * (1 - lapse * Math.min(h, 11000) / 288.15) ** (g / (R * lapse));
  return p * Math.exp(-g * Math.max(h - 11000, 0) / (R * 216.65)) / (10 * g);
}

function forestRate(features) {
  // sklearn compares float32 inputs against double-precision node thresholds.
  const x = features.map(Math.fround);
  let sum = 0;
  for (const tree of scenarioForest.trees) {
    let i = 0;
    while (tree[i][0] !== -1) {
      const [feature, threshold, right] = tree[i];
      i = x[feature] <= threshold ? i + 1 : right;
    }
    sum += tree[i][1];
  }
  return sum / scenarioForest.trees.length;
}
