/**
 * XPEDITION Phase 7D-R — AI Professor Reference Lesson & Manifest Verification Suite
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASK_PROFESSOR_QUICK_PROMPTS,
  FOR_LOOPS_CHAPTERS,
  FOR_LOOPS_PRACTICE_QUIZ,
  FOR_LOOPS_TOTAL_SECONDS,
  MODULE_3_SYLLABUS,
  formatTimeMMSS,
  getChapterForTimestamp,
} from '../lib/professor/referenceForLoopsLesson';
import { runPythonEducational } from '../lib/codelab/sandboxRuntime';

const ROOT = process.cwd();

// 1. Verify Professor Identity Manifest & Colab Notebook exist and are valid JSON
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'xira/professor-lab/professor_manifest.json'), 'utf8'));
assert.equal(manifest.licensedModelStack.characterGeneration.license, 'Apache-2.0');
assert.equal(manifest.licensedModelStack.voiceSynthesis.license, 'Apache-2.0');
assert.ok(manifest.gestureLibrary.length >= 6);

const notebook = JSON.parse(fs.readFileSync(path.join(ROOT, 'xira/professor-lab/xpedition_professor_colab_lab.ipynb'), 'utf8'));
assert.ok(Array.isArray(notebook.cells) && notebook.cells.length >= 7);

// 2. Verify 18:45 Reference Lesson structure & execute ALL 10 Python code snippets
assert.equal(FOR_LOOPS_TOTAL_SECONDS, 1125);
assert.equal(formatTimeMMSS(FOR_LOOPS_TOTAL_SECONDS), '18:45');
assert.equal(FOR_LOOPS_CHAPTERS.length, 10);
assert.equal(MODULE_3_SYLLABUS.length, 6);
assert.equal(ASK_PROFESSOR_QUICK_PROMPTS.length, 4);
assert.ok(FOR_LOOPS_PRACTICE_QUIZ.length >= 3);

for (const ch of FOR_LOOPS_CHAPTERS) {
  const res = runPythonEducational(ch.code);
  assert.equal(res.ok, true, `Chapter ${ch.id} Python code failed: ${res.stderr}`);
  assert.equal(
    res.stdout.join('\n').trim(),
    ch.expectedOutput.trim(),
    `Chapter ${ch.id} output mismatch`
  );
}

// 3. Verify timestamp chapter lookup
assert.equal(getChapterForTimestamp(0).id, 'ch1_intro');
assert.equal(getChapterForTimestamp(272).id, 'ch3_syntax_flowchart');
assert.equal(getChapterForTimestamp(1100).id, 'ch10_summary');

console.log('PASS: phase7drProfessor (manifest, Colab notebook, 10/10 For Loops Python snippets verified)');
