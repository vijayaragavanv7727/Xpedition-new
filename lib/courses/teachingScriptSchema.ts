/**
 * XPEDITION Phase 7D.2 — Versioned Pedagogical TeachingScriptV1 Schema & Validator
 *
 * Structures reviewed, cached course lessons into synchronized instructional timelines
 * driving Buddy's gestures/narration, Smart Board writing/highlighting, code demos,
 * misconception checks, and formative checkpoints.
 */

export type BuddyGestureCue =
  | 'idle'
  | 'greet'
  | 'point'
  | 'explain'
  | 'write'
  | 'think'
  | 'ask'
  | 'encourage'
  | 'correct'
  | 'demonstrate';

export type ReviewStatus = 'draft' | 'in_review' | 'reviewed' | 'published';

export interface TeachingScriptSegment {
  id: string;
  startSec: number;
  durationSec: number;
  title: string;
  narration: string;
  gesture: BuddyGestureCue;
  boardMarkdown: string[];
  highlightCue?: string;
  analogy?: string;
  realWorldExample?: string;
  codeDemo?: {
    language: 'python' | 'javascript' | 'sql' | 'html_css';
    code: string;
    expectedOutput?: string;
  };
  misconceptionNote?: string;
  checkpointQuestion?: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface TeachingScriptV1 {
  schemaVersion: '1.0';
  lessonId: string;
  courseId: string;
  title: string;
  learningObjectives: string[];
  prerequisites: string[];
  reviewStatus: ReviewStatus;
  reviewedBy: string;
  sources: Array<{ title: string; url: string }>;
  totalDurationSec: number;
  segments: TeachingScriptSegment[];
}

export function validateTeachingScript(script: TeachingScriptV1): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (script.schemaVersion !== '1.0') errors.push('Unsupported schemaVersion');
  if (!script.lessonId || !script.courseId) errors.push('Missing lessonId or courseId');
  if (!script.learningObjectives.length) errors.push('At least 1 learning objective is required');
  if (!script.segments.length) errors.push('At least 1 teaching segment is required');
  if (script.totalDurationSec <= 0) errors.push('totalDurationSec must be positive');

  let cursor = 0;
  for (const seg of script.segments) {
    if (!seg.narration.trim()) errors.push(`Segment ${seg.id} has empty narration`);
    if (seg.durationSec <= 0) errors.push(`Segment ${seg.id} has non-positive durationSec`);
    if (seg.startSec < cursor) errors.push(`Segment ${seg.id} overlaps previous segment timing`);
    cursor = seg.startSec + seg.durationSec;
  }
  return { valid: errors.length === 0, errors };
}
