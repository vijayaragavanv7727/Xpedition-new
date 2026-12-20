import assert from 'assert';
import {
  addPositionalEncoding,
  attention,
  backpropagate,
  deepNetworkForward,
  forwardSingleNeuron,
  forwardShallowNetwork,
  layerNorm,
  multiHeadAttention,
  positionalEncoding,
  softmax,
  tokenPrediction,
  transformerBlock,
} from '../lib/classroom/neuralNetwork/neuralNetworkModel';

function assertClose(actual: number, expected: number, digits = 4) {
  const tolerance = Math.pow(10, -digits) / 2;
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be close to ${expected} (within ${tolerance})`
  );
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('Neural Network M1-M9 deterministic engine');

test('M1 computes the canonical neuron example', () => {
  const r = forwardSingleNeuron();
  assertClose(r.weightedSum, 0.68, 10);
  assertClose(r.preActivation, 0.78, 10);
  assertClose(r.output, 0.68568, 4);
});

test('M3 produces a real 2-3-1 forward pass', () => {
  const r = forwardShallowNetwork();
  assert.strictEqual(r.hidden.length, 3);
  assert.ok(r.output > 0 && r.output < 1);
});

test('M4 gradients are finite and non-zero', () => {
  const g = backpropagate([0.8, 0.4], 1);
  assert.strictEqual(Number.isFinite(g.loss), true);
  assert.strictEqual(g.hiddenWeightGradients.flat().some(Math.abs), true);
});

test('M5 depth changes the executed network', () => {
  const shallow = deepNetworkForward(1);
  const deep = deepNetworkForward(4);
  assert.strictEqual(shallow.layers.length, 2);
  assert.strictEqual(deep.layers.length, 5);
  assert.notStrictEqual(deep.output, shallow.output);
});

test('M6 attention weights sum to one', () => {
  const r = attention(
    [[1, 0, 0], [0, 1, 1], [0.5, 1, 0]],
    2,
    [[1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [1, 1, 0]],
    [[1, 0, 0], [0, 1, 0]]
  );
  assertClose(r.weights.reduce((a, b) => a + b, 0), 1, 10);
  assert.strictEqual(r.output.length, 2);
});

test('M7 has two independent heads and positional encoding', () => {
  const r = multiHeadAttention([[1, 0, 0], [0, 1, 1], [0.5, 1, 0]], 2);
  assert.strictEqual(r.heads.length, 2);
  assert.strictEqual(r.concatenated.length, 4);
  assert.strictEqual(r.projected.length, 4);
  assert.deepStrictEqual(positionalEncoding(0, 4), [0, 1, 0, 1]);
});

test('M8 preserves transformer stages', () => {
  const r = transformerBlock([0.2, 0.4, 0.1, 0.3], [0.1, 0.2, 0.05, 0.1]);
  assert.strictEqual(r.attentionResidual.length, 4);
  assert.strictEqual(r.normalizedAttention.length, 4);
  assert.strictEqual(r.ffnOutput.length, 4);
  assert.strictEqual(r.output.length, 4);
  assert.strictEqual(r.output.every(Number.isFinite), true);
});

test('M9 produces a normalized token distribution', () => {
  const r = tokenPrediction([0.2, 0.4, 0.1, 0.3]);
  assertClose(r.probabilities.reduce((a, b) => a + b, 0), 1, 10);
  assert.ok(r.predictedToken);
});

test('layer norm has approximately zero mean', () => {
  const r = layerNorm([1, 2, 3, 4]);
  assertClose(r.reduce((a, b) => a + b, 0), 0, 8);
});

test('positional encoding changes with position', () => {
  assert.notDeepStrictEqual(
    addPositionalEncoding([[0.2, 0.3], [0.2, 0.3]])[0],
    addPositionalEncoding([[0.2, 0.3], [0.2, 0.3]])[1]
  );
});

test('softmax is deterministic and normalized', () => {
  assertClose(softmax([1, 2, 3]).reduce((a, b) => a + b, 0), 1, 10);
});

console.log(`NEURAL NETWORK ENGINE SUMMARY: ${passed} passed, 0 failed`);
