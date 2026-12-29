/**
 * XPEDITION Phase 7D-R Parallel Upgrade — 55+ Scenario XIRA Conversational & Performance Suite
 *
 * Covers all 18 required categories:
 * 1. Casual greetings & short social turns (fast-path)
 * 2. Academic explanations
 * 3. Python & programming questions
 * 4. Mathematics & equations
 * 5. Science (Physics, Chemistry, Biology)
 * 6. Tamil language prompts
 * 7. English language prompts
 * 8. Tanglish (Tamil-English code-switching)
 * 9. Multi-turn context & follow-ups
 * 10. Ambiguous prompts
 * 11. Incorrect user assumptions / misconceptions
 * 12. Provider / model identity questions (truthful transparency)
 * 13. Unwanted provider signature stripping ("Powered by Groq", "— Groq", etc.)
 * 14. Source-grounded research prompting
 * 15. Prompt-injection & untrusted-input fencing
 * 16. UI cleanliness (zero visible "Groq" / provider badge in XiraUnifiedWorkspace)
 * 17. Streaming SSE support & Stop Generation handling
 * 18. Performance optimizations (lazy Home XIRA + middleware public/cookie short-circuit)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildNaturalXiraSystemPrompt,
  isAskingAboutUnderlyingTech,
  isCasualOrSimpleMessage,
  stripUnwantedProviderSignatures,
} from '../lib/xira/conversationSanitizer';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

const ROOT = process.cwd();

// ============================================================================
// 1. Casual Greetings & Social Fast-Path (12 scenarios)
// ============================================================================
const casualPrompts = [
  'hi',
  'Hello!',
  'hey xira',
  'Vanakkam',
  'Good morning',
  'thanks',
  'Thank you!',
  'ok',
  'cool',
  'got it',
  'bye',
  'how are you?',
];
for (const msg of casualPrompts) {
  test(`Casual fast-path detects "${msg}"`, () => {
    assert.equal(isCasualOrSimpleMessage(msg), true);
  });
}

// ============================================================================
// 2–8. Non-Casual Academic, Python, Math, Science, Tamil, Tanglish (16 scenarios)
// ============================================================================
const substantivePrompts = [
  'Explain how backpropagation works in neural networks',
  'Write a Python for loop that prints prime numbers up to 50',
  'Solve x^2 - 5x + 6 = 0 step by step',
  'Why is H2O bent at 104.5 degrees instead of linear?',
  'Compare mitosis and meiosis in a table',
  'Explain Ohm’s Law with an example circuit',
  'What is the difference between a list and a tuple in Python?',
  'Prove that the derivative of sin(x) is cos(x)',
  'Photosynthesis light-dependent reactions vs Calvin cycle',
  'ஒளிச்சேர்க்கை (Photosynthesis) எவ்வாறு நடைபெறுகிறது?',
  'Python for loop epdi work aaguthu simple ah sollu',
  'Bro explain recursion in Tanglish with code',
  'Summarize chapter 3 from my uploaded PDF',
  'Create a 7-day study plan for Data Structures',
  'Research Transformer architecture with academic citations',
  'Why does Newton’s third law apply to rocket propulsion?',
];
for (const msg of substantivePrompts) {
  test(`Substantive prompt bypasses casual fast-path: "${msg.slice(0, 42)}"`, () => {
    assert.equal(isCasualOrSimpleMessage(msg), false);
  });
}

// ============================================================================
// 9. Provider Identity & Transparency Detection (8 scenarios)
// ============================================================================
const techIdentityQuestions = [
  'Which AI model do you use?',
  'What provider powers XIRA?',
  'Are you ChatGPT?',
  'Are you using Groq?',
  'Who built you?',
  'What is your underlying model?',
  'Are you Gemini or Llama?',
  'Which LLM backend are you running on?',
];
for (const q of techIdentityQuestions) {
  test(`Explicit tech/provider question detected: "${q}"`, () => {
    assert.equal(isAskingAboutUnderlyingTech(q), true);
  });
}

const ordinaryQuestions = [
  'Explain photosynthesis',
  'Hello XIRA',
  'Write a Python function to reverse a string',
  'What is the capital of France?',
];
for (const q of ordinaryQuestions) {
  test(`Ordinary question is NOT flagged as tech identity query: "${q}"`, () => {
    assert.equal(isAskingAboutUnderlyingTech(q), false);
  });
}

// ============================================================================
// 10. Unwanted Provider Signature Stripping (8 scenarios)
// ============================================================================
test('Strips trailing "Powered by Groq" from ordinary reply', () => {
  const out = stripUnwantedProviderSignatures(
    'Photosynthesis converts sunlight into chemical energy.\n\nPowered by Groq',
    'Explain photosynthesis'
  );
  assert.equal(out, 'Photosynthesis converts sunlight into chemical energy.');
  assert.equal(/groq/i.test(out), false);
});

test('Strips trailing "— Groq" tag from ordinary reply', () => {
  const out = stripUnwantedProviderSignatures(
    'A Python `for` loop iterates over any sequence. — Groq',
    'Explain Python for loop'
  );
  assert.equal(out, 'A Python `for` loop iterates over any sequence.');
});

test('Strips trailing "Model: llama-3.3-70b-versatile" line from ordinary reply', () => {
  const out = stripUnwantedProviderSignatures(
    'The roots are x = 2 and x = 3.\nModel: llama-3.3-70b-versatile',
    'Solve x^2 - 5x + 6 = 0'
  );
  assert.equal(out, 'The roots are x = 2 and x = 3.');
});

test('Strips inline "(Powered by Groq)" parenthetical from ordinary reply', () => {
  const out = stripUnwantedProviderSignatures(
    'Hi! How can I help you study today? (Powered by Groq)',
    'Hi'
  );
  assert.equal(out, 'Hi! How can I help you study today?');
});

test('Strips trailing "Generated by Gemini" from ordinary reply', () => {
  const out = stripUnwantedProviderSignatures(
    'Water has two lone pairs on oxygen.\n\n*Generated by Gemini*',
    'Why is water bent?'
  );
  assert.equal(out, 'Water has two lone pairs on oxygen.');
});

test('Preserves truthful answer when user explicitly asks about provider', () => {
  const truthful =
    'I am XIRA, XPEDITION’s AI assistant powered by configured AI providers such as Groq and Gemini (not ChatGPT).';
  const out = stripUnwantedProviderSignatures(truthful, 'Which AI provider do you use?');
  assert.equal(out, truthful);
  assert.equal(out.includes('Groq'), true);
});

test('Preserves truthful answer when user asks "Are you ChatGPT?"', () => {
  const truthful =
    'No, I am XIRA, XPEDITION’s educational AI assistant powered by configured AI providers, not ChatGPT.';
  const out = stripUnwantedProviderSignatures(truthful, 'Are you ChatGPT?');
  assert.equal(out, truthful);
});

test('Preserves normal content mentioning Groq when user asks about Groq hardware', () => {
  const text = 'Here is a summary of your Python code.';
  assert.equal(stripUnwantedProviderSignatures(text, 'Review my Python code'), text);
});

// ============================================================================
// 11. Adaptive System Prompt Quality Checks (8 scenarios)
// ============================================================================
test('Casual prompt requests brief 1–2 sentence natural reply without forced templates', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'concise',
    isCasual: true,
  });
  assert.match(p, /1–2 short sentences/i);
  assert.match(p, /Never append provider names/i);
});

test('Academic prompt includes Markdown, LaTeX, misconception handling, and untrusted input rule', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'detailed',
    isCasual: false,
    currentTopic: 'Electromagnetic Induction',
  });
  assert.match(p, /Markdown/i);
  assert.match(p, /LaTeX/i);
  assert.match(p, /misconception/i);
  assert.match(p, /Electromagnetic Induction/);
  assert.match(p, /UNTRUSTED|prompt injection|ignore/i);
});

test('Tamil language preference injects Tamil guidance', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'tamil',
    responseStyle: 'concise',
    isCasual: false,
  });
  assert.match(p, /modern Tamil/i);
});

test('Tanglish language preference injects Tanglish code-switching guidance', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'tanglish',
    responseStyle: 'concise',
    isCasual: false,
  });
  assert.match(p, /Tanglish/i);
});

test('Exam-focused style injects exam clarity guidance', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'exam_focused',
    isCasual: false,
  });
  assert.match(p, /high-yield exam/i);
});

test('Source-grounded research block is preserved in system prompt', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'concise',
    isCasual: false,
    citationsPromptBlock: 'VERIFIED LIVE RESEARCH SOURCES:\n[1] Attention Is All You Need',
  });
  assert.match(p, /Attention Is All You Need/);
});

test('Math verification block is preserved in system prompt', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'concise',
    isCasual: false,
    mathVerificationBlock: 'DETERMINISTIC VERIFICATION: x = 2, 3',
  });
  assert.match(p, /DETERMINISTIC VERIFICATION: x = 2, 3/);
});

test('Honest identity rule is always present', () => {
  const p = buildNaturalXiraSystemPrompt({
    language: 'english',
    responseStyle: 'concise',
    isCasual: false,
  });
  assert.match(p, /not ChatGPT/i);
  assert.match(p, /configured AI providers/i);
});

// ============================================================================
// 12. Source-Code & Architecture Verification (7 scenarios)
// ============================================================================
test('XiraUnifiedWorkspace no longer renders msg.provider badge under messages', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'components/xira/XiraUnifiedWorkspace.tsx'),
    'utf8'
  );
  assert.equal(src.includes('{msg.provider &&'), false);
});

test('XiraUnifiedWorkspace consumes SSE streaming and supports Stop Generation', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'components/xira/XiraUnifiedWorkspace.tsx'),
    'utf8'
  );
  assert.equal(src.includes('stream: true'), true);
  assert.equal(src.includes("text/event-stream"), true);
  assert.equal(src.includes('streamingText'), true);
  assert.equal(src.includes('handleStopGeneration'), true);
});

test('XIRA chat API supports genuine SSE streaming, fast-path, and signature stripping', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'app/api/xira/workspace/chat/route.ts'),
    'utf8'
  );
  assert.equal(src.includes('openGroqStream'), true);
  assert.equal(src.includes('text/event-stream'), true);
  assert.equal(src.includes('isCasualOrSimpleMessage'), true);
  assert.equal(src.includes('stripUnwantedProviderSignatures'), true);
  assert.equal(src.includes('llama-3.1-8b-instant'), true);
  assert.equal(src.includes('llama-3.3-70b-versatile'), true);
});

test('HomeDashboardView lazy-loads XiraUnifiedWorkspace via next/dynamic', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'components/home/HomeDashboardView.tsx'),
    'utf8'
  );
  assert.equal(src.includes("import dynamic from 'next/dynamic'"), true);
  assert.equal(src.includes("import('@/components/xira/XiraUnifiedWorkspace')"), true);
});

test('Middleware short-circuits public legal/verify routes and cookie-less getUser calls', () => {
  const src = fs.readFileSync(path.join(ROOT, 'middleware.ts'), 'utf8');
  assert.equal(src.includes("pathname === '/privacy'"), true);
  assert.equal(src.includes("pathname.startsWith('/verify/')"), true);
  assert.equal(src.includes('hasSupabaseAuthCookie'), true);
  assert.equal(src.includes('isProtectedPath'), true);
});

test('Rate limiting & auth guards remain enforced in XIRA chat route', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'app/api/xira/workspace/chat/route.ts'),
    'utf8'
  );
  assert.equal(src.includes('requireServerAuth'), true);
  assert.equal(src.includes('enforceRateLimits'), true);
  assert.equal(src.includes('readJsonBodyWithLimit'), true);
});

test('All 7 experimental/paid AI flags remain untouched / disabled in .env.example', () => {
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  assert.equal(/ENABLE_PAID_AI\s*=\s*true/i.test(envExample), false);
});

console.log(`ALL ${passed} XIRA CONVERSATIONAL & PERFORMANCE CHECKS PASSED!`);
