import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getIndexedTopicCount,
  searchLocalTopics,
} from '../lib/search/topicAutocompleteEngine';

test('Phase 4B.2-R6: Prefix query "photo" returns Photosynthesis family & related physics/biology topics', () => {
  // Warm index once (just like page mount)
  getIndexedTopicCount();
  const t0 = performance.now();
  const res = searchLocalTopics('photo', { limit: 8 });
  const elapsedMs = performance.now() - t0;

  assert.ok(res.length >= 6, `Expected >= 6 suggestions for "photo", got ${res.length}`);
  assert.ok(elapsedMs < 100, `Expected instant local latency < 100ms, got ${elapsedMs.toFixed(2)}ms`);

  const titles = res.map((r) => r.title);
  assert.ok(titles.includes('Photosynthesis'));
  assert.ok(titles.includes('Photoelectric Effect'));
  assert.ok(titles.includes('Photophosphorylation'));
  assert.ok(titles.includes('Phototropism'));
  assert.ok(res[0].matchRanges.length > 0, 'Expected highlighted matchRanges on prefix match');
  // Exact/shortest prefix match ranks first
  assert.equal(res[0].title, 'Photosynthesis');
});

test('Phase 4B.2-R6: Fuzzy spelling corrections resolve misspellings accurately', () => {
  const cases: Array<[string, RegExp]> = [
    ['Photsynthesis', /Photosynthesis/i],
    ['Nuetral networks', /Neural Networks/i],
    ['Electromagnatic induction', /Electromagnetic Induction/i],
    ['Pythn', /Python/i],
    ['Thermodynamcs', /Thermodynamics/i],
    ['Stoichiomtry', /Stoichiometry/i],
  ];

  for (const [misspelled, expectedRe] of cases) {
    const res = searchLocalTopics(misspelled, { limit: 6 });
    assert.ok(res.length > 0, `Expected suggestions for misspelled query "${misspelled}"`);
    assert.ok(
      res.some((r) => expectedRe.test(r.title)),
      `Expected "${misspelled}" to suggest ${expectedRe}, got: ${res.map((r) => r.title).join(', ')}`
    );
  }
});

test('Phase 4B.2-R6: Abbreviations, aliases, multi-word queries & 50+ topics across all subjects', () => {
  assert.ok(getIndexedTopicCount() >= 100, 'Expected >= 100 indexed educational topics');

  const queries: Array<[string, RegExp]> = [
    ['nn', /Neural Networks/i],
    ['cnn', /Convolutional Neural Networks/i],
    ['oop', /Object-Oriented|Polymorphism/i],
    ['dsa', /Data Structures/i],
    ['bfs', /BFS|Graph Traversal/i],
    ['sql', /Database|SQL/i],
    ['dna', /DNA/i],
    ['vsepr', /VSEPR|Molecular/i],
    ['shm', /Simple Harmonic/i],
    ['ols', /Linear Regression/i],
    ['calvin cycle', /Calvin Cycle/i],
    ['light dependent', /Light-Dependent/i],
    ['chemical react', /Chemical Reactions/i],
    ['acids bases', /Acids, Bases/i],
    ['atomic struct', /Atomic Structure/i],
    ['periodic tab', /Periodic Table/i],
    ['human heart', /Heart/i],
    ['mitosis', /Mitosis/i],
    ['meiosis', /Meiosis/i],
    ['enzyme', /Enzymes/i],
    ['osmosis', /Osmosis/i],
    ['digestive', /Digestive/i],
    ['nervous', /Nervous/i],
    ['immune', /Immune/i],
    ['newton', /Newton/i],
    ['projectile', /Projectile/i],
    ['ohm', /Ohm/i],
    ['doppler', /Doppler/i],
    ['wave interf', /Wave Interference/i],
    ['optics', /Optics/i],
    ['quantum', /Quantum/i],
    ['relativity', /Relativity/i],
    ['semiconductor', /Semiconductors/i],
    ['fluid', /Fluid Mechanics/i],
    ['derivative', /Derivatives/i],
    ['integration', /Integration/i],
    ['quadratic', /Quadratic/i],
    ['matrices', /Matrices/i],
    ['trigonometry', /Trigonometry/i],
    ['bayes', /Bayes/i],
    ['normal dist', /Normal/i],
    ['fourier', /Fourier/i],
    ['sorting', /Sorting/i],
    ['binary search', /Binary Search/i],
    ['recursion', /Recursion/i],
    ['operating sys', /Operating Systems/i],
    ['tcp', /TCP\/IP/i],
    ['solar system', /Solar System/i],
    ['black hole', /Black Holes/i],
    ['plate tect', /Plate Tectonics/i],
    ['french rev', /French Revolution/i],
    ['industrial rev', /Industrial Revolution/i],
    ['supply demand', /Supply, Demand/i],
    ['four stroke', /Four-Stroke/i],
  ];

  let totalMs = 0;
  for (const [q, re] of queries) {
    const t0 = performance.now();
    const res = searchLocalTopics(q, { limit: 8 });
    totalMs += performance.now() - t0;
    assert.ok(res.length > 0, `No results for "${q}"`);
    assert.ok(
      res.some((r) => re.test(r.title)),
      `Query "${q}" did not match ${re}; got ${res.map((r) => r.title).join(', ')}`
    );
    // Verify deduplication
    const unique = new Set(res.map((r) => r.title.toLowerCase()));
    assert.equal(unique.size, res.length, `Duplicate suggestions found for "${q}"`);
  }

  const avgMs = totalMs / queries.length;
  assert.ok(avgMs < 25, `Expected average search latency < 25ms, got ${avgMs.toFixed(2)}ms`);
  console.log(`[R6] Verified ${queries.length} topic queries in avg ${avgMs.toFixed(2)} ms (0 AI calls).`);
});
