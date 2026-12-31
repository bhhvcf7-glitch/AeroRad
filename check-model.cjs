// Run with node check-model.cjs from the project directory.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {scenarioForest, forestRate, columnDepth} = vm.runInNewContext(
  ['forest.js', 'inference.js'].map(f => fs.readFileSync(f, 'utf8')).join('\n') +
  '\n({scenarioForest, forestRate, columnDepth})'
);
assert.equal(scenarioForest.trees.length, 120);
assert.ok(Math.abs(columnDepth(11) - 230.78) < 0.05);
assert.ok(scenarioForest.checks.length > 40);
for (const [d,lat,cutoff,y] of scenarioForest.checks) {
  assert.ok(Math.abs(forestRate([d,lat,cutoff]) - y) < 1e-7);
}
console.log('Verified '+scenarioForest.checks.length+' browser predictions against scikit-learn.');
