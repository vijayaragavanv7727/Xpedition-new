/**
 * XPEDITION Phase 4B.1 — Unified XIRA Workspace Domain Types
 *
 * Shared between the embedded Home XIRA panel and the full-screen /xira
 * workspace so both surfaces operate on a single persistent conversation store.
 */

export type XiraWorkspaceMode = 'chat' | 'research' | 'document' | 'exam_prep';

export interface XiraCitation {
  id: string;
  title: string;
  url: string;
  provider: 'wikipedia' | 'openalex' | 'arxiv' | 'uploaded_document';
  publishedAt?: string | null;
  authors?: string[];
  snippet?: string;
  verificationStatus: 'verified_live' | 'uploaded_document' | 'unverified';
}

export interface XiraDocumentChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  tokenEstimate: number;
}

export interface XiraDocumentRecord {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  pageCount: number;
  extractionStatus: 'ready' | 'partial' | 'failed';
  warning?: string;
  sha256: string;
  chunks: XiraDocumentChunk[];
  extractedPreview: string;
  createdAt: number;
  externalAiConsentGiven?: boolean;
}

export interface XiraExamQuestionEntry {
  id: string;
  text: string;
  sourceLabel: string;
  year?: string;
  marks?: number | null;
  unit?: string;
  topic?: string;
  category: 'actual_pyq' | 'ai_practice';
}

export interface XiraExamTopicFrequency {
  topic: string;
  unit: string;
  occurrences: number;
  years: string[];
  sampleMarks: number[];
}

export interface XiraExamPrepResult {
  institution?: string;
  subjectName: string;
  subjectCode?: string;
  regulation?: string;
  yearRange?: string;
  uploadedPaperCount: number;
  verifiedPublicRefs: XiraCitation[];
  actualQuestions: XiraExamQuestionEntry[];
  recurringTopics: XiraExamTopicFrequency[];
  aiPracticeQuestions: XiraExamQuestionEntry[];
  revisionNotesMarkdown: string;
  modelPaperMarkdown: string;
  coverageNotice: string;
  disclaimer: string;
}

export interface XiraArtifactPayload {
  id: string;
  type: 'summary' | 'notes' | 'flashcards' | 'qa' | 'exam_analysis' | 'model_paper' | 'revision_notes';
  title: string;
  markdown: string;
  flashcards?: Array<{ front: string; back: string; pageRef?: string }>;
  examAnalysis?: XiraExamPrepResult;
  citations?: XiraCitation[];
  createdAt: number;
}

export interface XiraWorkspaceMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  provider?: string;
  model?: string;
  mode?: XiraWorkspaceMode;
  citations?: XiraCitation[];
  documentIds?: string[];
  documentNames?: string[];
  artifact?: XiraArtifactPayload;
  error?: boolean;
}

export interface XiraConversation {
  id: string;
  title: string;
  mode: XiraWorkspaceMode;
  pinned: boolean;
  messages: XiraWorkspaceMessage[];
  documentIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface XiraWorkspaceSettings {
  language: 'english' | 'tanglish' | 'tamil';
  responseStyle: 'concise' | 'detailed' | 'exam_focused';
  allowExternalDocumentAnalysis: boolean;
}

export interface XiraWorkspaceState {
  ownerId: string;
  activeConversationId: string | null;
  conversations: XiraConversation[];
  documents: XiraDocumentRecord[];
  settings: XiraWorkspaceSettings;
  updatedAt: number;
}
