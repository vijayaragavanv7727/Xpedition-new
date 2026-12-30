/**
 * XPEDITION Phase 7D-R — AI Professor Production & Reference Lesson Verification Suite
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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

// 1. Verify Approved Google Flow Master Video exists and matches canonical SHA-256
const masterVideoPath = path.join(ROOT, 'xira/professor-lab/inputs/XPEDITION_Professor_Master.mp4');
assert.equal(fs.existsSync(masterVideoPath), true, 'XPEDITION_Professor_Master.mp4 missing');
const masterBytes = fs.readFileSync(masterVideoPath);
assert.equal(masterBytes.length, 3872465);
const masterSha = crypto.createHash('sha256').update(masterBytes).digest('hex').toUpperCase();
assert.equal(
  masterSha,
  'DEE36E52D7AB7124283C05B4ACD6EE72FA04E681D373FE76939CE8FE2F63B32D',
  'Master video SHA-256 mismatch'
);

// 2. Verify Professor Identity Manifest v2.0.0 & Consolidated Colab Production Notebook
const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'xira/professor-lab/professor_manifest.json'), 'utf8')
);
assert.equal(manifest.schemaVersion, '2.0.0');
assert.equal(manifest.approvedMasterReference.sha256, masterSha);
assert.equal(manifest.approvedMasterReference.watermarkPolicy, 'PRESERVE_ORIGINAL_WATERMARK_AND_SYNTHID');
assert.equal(manifest.voiceProduction.commercialPermitted, true);
assert.equal(manifest.selectedAnimationStack.primaryProductionEngine.commercialPermitted, true);
assert.equal(manifest.selectedAnimationStack.primaryProductionEngine.insightFaceUsed, false);

const prodNotebook = JSON.parse(
  fs.readFileSync(
    path.join(ROOT, 'xira/professor-lab/xpedition_professor_master_production.ipynb'),
    'utf8'
  )
);
assert.ok(Array.isArray(prodNotebook.cells) && prodNotebook.cells.length === 2);
const nbSource = prodNotebook.cells.map((c: { source?: string[] }) => (c.source || []).join('')).join('\n');
assert.equal(nbSource.includes('drive.mount'), false, 'Notebook must NOT mount Google Drive');
assert.equal(nbSource.includes('DEE36E52D7AB7124283C05B4ACD6EE72FA04E681D373FE76939CE8FE2F63B32D'), true);
assert.equal(nbSource.includes('torch==2.0.1'), true);
assert.equal(nbSource.includes('mmcv==2.0.1'), true);
assert.equal(nbSource.includes('download.openmmlab.com/mmcv/dist/cu118/torch2.0.0/index.html'), true);
assert.equal(nbSource.includes('mmdet==3.1.0'), true);
assert.equal(nbSource.includes('mmpose==1.1.0'), true);
assert.equal(nbSource.includes('numpy==1.26.4'), true);
assert.equal(nbSource.includes('chumpy==0.70'), true);
assert.equal(nbSource.includes('/content/envs/kokoro_tts'), true);
assert.equal(nbSource.includes('visualQualityOwnerApproved'), true);
assert.equal(nbSource.includes('meetsTwoMinuteTarget'), true);
assert.equal(nbSource.includes('FORCE_RERUN_STAGES'), true);
assert.equal(nbSource.includes(',reverse,'), false, 'Forward-only motion must not use ffmpeg reverse filter');

// 3. Verify all 6 required Phase 7D-R production deliverables exist
const requiredDocs = [
  'docs/PHASE_7DR_PROFESSOR_MODEL_COMPARISON.md',
  'docs/PHASE_7DR_PROFESSOR_LICENSE_AUDIT.md',
  'docs/PHASE_7DR_REUSABLE_AVATAR_ARCHITECTURE.md',
  'docs/PHASE_7DR_RENDERING_FEASIBILITY.md',
  'docs/PHASE_7DR_CLAUDE_REVIEW.md',
  'docs/PHASE_7DR_PRODUCTION_PROGRESS.md',
];
for (const doc of requiredDocs) {
  const full = path.join(ROOT, doc);
  assert.equal(fs.existsSync(full), true, `Missing deliverable: ${doc}`);
  assert.ok(fs.readFileSync(full, 'utf8').length > 300, `Deliverable too short: ${doc}`);
}

// 4. Verify Interactive Classroom & Ask Professor API upgrades (Gates 5 & 6)
const classroomSrc = fs.readFileSync(
  path.join(ROOT, 'components/professor/ProfessorClassroom.tsx'),
  'utf8'
);
assert.equal(classroomSrc.includes('Flashcards'), true);
assert.equal(classroomSrc.includes('Struggling? Explain this simpler'), true);
assert.equal(classroomSrc.includes('misconceptionDetected'), true);
assert.equal(classroomSrc.includes('not real-time video'), true);

const askApiSrc = fs.readFileSync(path.join(ROOT, 'app/api/professor/ask/route.ts'), 'utf8');
assert.equal(askApiSrc.includes('detectForLoopsMisconception'), true);
assert.equal(askApiSrc.includes('stripUnwantedProviderSignatures'), true);
assert.equal(askApiSrc.includes('live_text_and_voice'), true);

// 5. Verify 18:45 Reference Lesson structure & execute ALL 10 Python code snippets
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

// 6. Verify timestamp chapter lookup
assert.equal(getChapterForTimestamp(0).id, 'ch1_intro');
assert.equal(getChapterForTimestamp(272).id, 'ch3_syntax_flowchart');
assert.equal(getChapterForTimestamp(1100).id, 'ch10_summary');

console.log(
  'PASS: phase7drProfessor (Master MP4 SHA-256, v2 manifest, Colab notebook, 6 docs, classroom depth/misconceptions/flashcards, 10/10 Python snippets verified)'
);
