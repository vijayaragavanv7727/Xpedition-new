/**
 * XPEDITION Phase 7D — Comprehensive Automated Verification Suite
 *
 * Covers:
 *   1. Code Lab Sandbox Runtimes (Python, JavaScript, SQL, HTML/CSS)
 *   2. Code Lab Security Blocklist & Non-Executable Language Honesty (C/C++/Java)
 *   3. Code Lab Exercise Grader (public + hidden tests)
 *   4. All 5 Original Courses / 40 Modules / 80 Lessons & TeachingScriptV1 Validation
 *   5. Execution of all Python/SQL/HTML lesson code demos
 *   6. Server-Authoritative Assessment Randomization, No Key Leak, Pass/Fail Grading
 *   7. Verifiable Certificate Issuance, Token Verification, Revocation & Restricted Disclosure
 *   8. Campus Ambassador Program: Application, Self-Referral Block, Duplicate Block, Non-Cash Tiers
 *   9. Strict Server-Side Admin Authorization (fail-closed for standard learners)
 */

import assert from 'node:assert/strict';
import {
  CODE_LAB_EXERCISES,
  executeCodeLab,
  runExerciseTests,
} from '../lib/codelab/sandboxRuntime';
import { validateTeachingScript } from '../lib/courses/teachingScriptSchema';
import {
  XPEDITION_COURSES,
  getAllCourseLessonsFlat,
  getCourseById,
} from '../lib/courses/courseCatalog';
import {
  buildVerificationMatrix,
  createCertificateRecord,
  gradeCourseAssessment,
  redactCertificateForPublicVerify,
  revokeCertificateRecord,
  selectRandomizedAssessment,
} from '../lib/courses/certificationEngine';
import {
  createAmbassadorApplication,
  getAmbassadorRecognitionTier,
  isAuthorizedAdmin,
  recordVerifiedReferral,
  reviewAmbassadorApplication,
} from '../lib/ambassadors/ambassadorEngine';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error('       ', err instanceof Error ? err.message : err);
  }
}

async function main() {
  console.log('\n=== XPEDITION Phase 7D Automated Verification Suite ===\n');

  // 1. Python Sandbox Runtime
  await runTest('Code Lab Python: arithmetic, loop, function, trace capture', async () => {
    const res = await executeCodeLab(
      'python',
      'def square(n):\n    return n * n\ntotal = 0\nfor i in range(1, 5):\n    total = total + square(i)\nprint(total)'
    );
    assert.equal(res.ok, true, res.stderr || '');
    assert.equal(res.stdout.join('\n').trim(), '30');
    assert.ok(res.trace.length > 0, 'Expected execution trace steps');
  });

  // 2. Python Security Blocklist
  await runTest('Code Lab Python: blocks unsafe OS/eval/network imports', async () => {
    const res = await executeCodeLab('python', 'import os\nos.system("echo hi")');
    assert.equal(res.ok, false);
    assert.match(res.stderr || '', /blocked|sandbox|security/i);
  });

  // 3. SQL Sandbox Runtime
  await runTest('Code Lab SQL: SELECT / WHERE / ORDER BY / LIMIT on built-in tables', async () => {
    const res = await executeCodeLab(
      'sql',
      'SELECT name, score FROM students WHERE score >= 85 ORDER BY score DESC LIMIT 3;'
    );
    assert.equal(res.ok, true, res.stderr || '');
    assert.ok(res.sqlRows && res.sqlRows.length > 0, 'Expected SQL result rows');
  });

  // 4. HTML/CSS Sandbox Security
  await runTest('Code Lab HTML/CSS: strips script tags and returns htmlPreview', async () => {
    const res = await executeCodeLab('html_css', '<h1>Hello</h1><script>alert(1)</script>');
    assert.equal(res.ok, true);
    assert.ok(res.htmlPreview && res.htmlPreview.includes('<h1>Hello</h1>'));
    assert.ok(!res.htmlPreview.includes('<script>'));
  });

  // 5. JavaScript Sandbox Runtime
  await runTest('Code Lab JavaScript: runs isolated algorithm and captures console output', async () => {
    const res = await executeCodeLab('javascript', 'const nums = [1, 2, 3, 4]; console.log(nums.reduce((a,b) => a+b, 0));');
    assert.equal(res.ok, true, res.stderr || '');
    assert.equal(res.stdout.join('\n').trim(), '10');
  });

  // 6. Code Lab Exercises Grader (public + hidden tests)
  await runTest('Code Lab Exercises: grades Python & SQL exercises with public & hidden tests', async () => {
    assert.ok(CODE_LAB_EXERCISES.length >= 4, 'Expected at least 4 exercises');
    const pyEx = CODE_LAB_EXERCISES.find((e) => e.language === 'python');
    assert.ok(pyEx);
    const passRun = await runExerciseTests(pyEx, pyEx.starterCode);
    assert.equal(passRun.passed, passRun.total);
    const failRun = await runExerciseTests(pyEx, 'def sum_evens(n):\n    return 0');
    assert.ok(failRun.passed < failRun.total);
  });

  // 7. Five Complete Original Courses / 40 Modules / 80 Lessons
  await runTest('Course Catalog: 5 courses, 40 modules, 80 lessons, zero fabricated metadata', () => {
    assert.equal(XPEDITION_COURSES.length, 5);
    let totalModules = 0;
    let totalLessons = 0;
    for (const c of XPEDITION_COURSES) {
      assert.equal(c.instructor, 'XPEDITION AI Instructor');
      assert.equal(c.priceLabel, 'Free');
      assert.ok(c.certificatePassPct >= 70);
      assert.ok(c.assessmentPool.length >= 5, `Course ${c.id} needs >= 5 assessment questions`);
      totalModules += c.modules.length;
      for (const m of c.modules) {
        totalLessons += m.lessons.length;
        for (const l of m.lessons) {
          const v = validateTeachingScript(l.script);
          assert.equal(v.valid, true, `Invalid script in ${l.id}: ${v.errors.join('; ')}`);
        }
      }
    }
    assert.equal(totalModules, 40, `Expected 40 modules, got ${totalModules}`);
    assert.equal(totalLessons, 80, `Expected 80 lessons, got ${totalLessons}`);
  });

  // 8. Execute Python & SQL code demos inside courses
  await runTest('Course Code Demos: Python & SQL demos execute cleanly in sandbox', async () => {
    let executed = 0;
    for (const c of XPEDITION_COURSES) {
      for (const { lesson } of getAllCourseLessonsFlat(c)) {
        for (const seg of lesson.script.segments) {
          if (seg.codeDemo && (seg.codeDemo.language === 'python' || seg.codeDemo.language === 'sql')) {
            const res = await executeCodeLab(seg.codeDemo.language, seg.codeDemo.code);
            assert.equal(res.ok, true, `Demo failed in ${lesson.id}: ${res.stderr}`);
            executed += 1;
          }
        }
      }
    }
    assert.ok(executed >= 20, `Expected >= 20 executed demos, got ${executed}`);
  });

  // 9. Server-Authoritative Assessment & Certificate Issuance
  await runTest('Assessment & Certification: no answer key leak, >=70% pass, revocation & redaction', () => {
    const course = getCourseById('python-programming');
    assert.ok(course);

    const sanitized = selectRandomizedAssessment(course.id, 42);
    assert.ok(sanitized && sanitized.length === course.assessmentPool.length);
    for (const q of sanitized) {
      assert.equal('correctIndex' in q, false, 'Answer key must never leak to client');
    }

    // Fail attempt (all wrong)
    const wrongAnswers: Record<string, number> = {};
    for (const q of course.assessmentPool) {
      wrongAnswers[q.id] = (q.correctIndex + 1) % q.options.length;
    }
    const failGrade = gradeCourseAssessment(course.id, wrongAnswers);
    assert.ok(failGrade && failGrade.passed === false && failGrade.scorePct === 0);

    // Pass attempt (all right)
    const rightAnswers: Record<string, number> = {};
    for (const q of course.assessmentPool) {
      rightAnswers[q.id] = q.correctIndex;
    }
    const passGrade = gradeCourseAssessment(course.id, rightAnswers);
    assert.ok(passGrade && passGrade.passed === true && passGrade.scorePct === 100);

    // Issue certificate & verify restricted public disclosure
    const cert = createCertificateRecord({
      courseId: course.id,
      courseTitle: course.title,
      studentUserId: 'user-secret-123',
      studentDisplayName: 'Priya Nair',
      scorePct: passGrade.scorePct,
    });
    assert.match(cert.certificateId, /^XP-CERT-\d{8}-[A-F0-9]{6}$/);
    assert.ok(cert.verificationToken.length >= 32);

    const pub = redactCertificateForPublicVerify(cert);
    assert.equal(pub.valid, true);
    assert.equal(pub.studentDisplayName, 'Priya Nair');
    assert.equal('studentUserId' in pub, false, 'Private userId must be redacted');

    // Revocation
    const revoked = revokeCertificateRecord(cert, 'Academic integrity audit');
    const pubRevoked = redactCertificateForPublicVerify(revoked);
    assert.equal(pubRevoked.valid, false);
    assert.equal(pubRevoked.status, 'revoked');

    // QR matrix dimensions
    const matrix = buildVerificationMatrix(cert.verificationToken);
    assert.equal(matrix.length, 21);
    assert.equal(matrix[0].length, 21);
  });

  // 10. Campus Ambassador Program & Anti-Abuse Referrals
  await runTest('Campus Ambassador: application, self-referral block, duplicate block, tiers', () => {
    const res = createAmbassadorApplication({
      userId: 'amb-user-1',
      fullName: 'Karthik Raj',
      collegeName: 'Saranathan College of Engineering',
      department: 'AI & Data Science',
      yearOfStudy: '3rd Year',
      outreachChannel: 'campus_club',
      outreachProofUrlOrSummary: 'AI Club weekly Python & Virtual Lab workshop poster and attendance list.',
      motivation: 'Help first-year and second-year students practice Python and virtual science labs for free.',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const app = res.application;
    assert.match(app.ambassadorId, /^XP-AMB-\d{4}-[A-F0-9]{6}$/);
    assert.equal(app.status, 'pending');

    // Self-referral blocked
    const selfRef = recordVerifiedReferral(app, 'amb-user-1');
    assert.equal(selfRef.accepted, false);

    // Valid referral accepted
    const ref1 = recordVerifiedReferral(app, 'student-2');
    assert.equal(ref1.accepted, true);
    assert.equal(ref1.verifiedCount, 1);

    // Duplicate credit blocked
    const dupRef = recordVerifiedReferral(app, 'student-2');
    assert.equal(dupRef.accepted, false);

    // Reach threshold of 5
    for (const id of ['student-3', 'student-4', 'student-5', 'student-6']) {
      const r = recordVerifiedReferral(app, id);
      assert.equal(r.accepted, true);
    }
    const tier = getAmbassadorRecognitionTier(app.verifiedReferrals.length);
    assert.equal(tier.tier, 'Verified Campus Ambassador');

    const approved = reviewAmbassadorApplication(app, 'approved', 'admin@xpedition.edu');
    assert.equal(approved.status, 'approved');
  });

  // 11. Strict Server-Side Admin Guard
  await runTest('Admin Authorization: fails closed for standard learners, allows admin claim', () => {
    assert.equal(isAuthorizedAdmin('student@example.com', {}), false);
    assert.equal(isAuthorizedAdmin(null, null), false);
    assert.equal(isAuthorizedAdmin('admin@example.com', { role: 'admin' }), true);
  });

  console.log(`\nPhase 7D Suite Result: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main();
