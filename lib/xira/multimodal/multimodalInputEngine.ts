/**
 * XPEDITION Phase 7A.6 — Multimodal Educational Input & Uncertainty Engine
 *
 * Validates and classifies student multimodal inputs:
 *   - Text questions
 *   - Educational images, diagrams, equations, screenshots, handwritten notes
 *   - Supported documents (PDF, TXT, MD, DOCX)
 *   - Voice transcripts (Browser Web Speech API / Android WebView)
 *
 * Strict honesty & privacy guarantees:
 * - Validates MIME types, file size caps, and magic-byte signatures.
 * - Explicitly distinguishes `processingMode`:
 *     * 'ocr_metadata_only' (never claims visual diagram understanding when only OCR/metadata ran!)
 *     * 'text_extracted'
 *     * 'voice_transcript'
 *     * 'vision_provider'
 * - Explicitly flags low-confidence handwriting/blur uncertainty so XIRA asks the student to confirm.
 * - Never requests camera/microphone permissions automatically on load (explicit click only).
 */

export type MultimodalKind = 'text' | 'image_diagram' | 'image_handwritten' | 'image_screenshot' | 'document' | 'voice';
export type MultimodalProcessingMode = 'text_extracted' | 'ocr_metadata_only' | 'voice_transcript' | 'vision_provider';

export interface MultimodalAttachmentInput {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  headerBytes?: Uint8Array;
  extractedText?: string;
  ocrConfidence?: number; // 0..1
  visionProviderUsed?: boolean;
  userHint?: 'diagram' | 'handwritten' | 'equation' | 'screenshot' | 'document';
}

export interface MultimodalAssessmentResult {
  accepted: boolean;
  rejectionReason?: string;
  kind: MultimodalKind;
  processingMode: MultimodalProcessingMode;
  confidence: 'high' | 'medium' | 'low';
  uncertaintyWarning?: string;
  transparencyDisclosure: string;
  promptContext: string;
}

export const MAX_MULTIMODAL_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MULTIMODAL_DOC_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export function verifyFileMagicBytes(mimeType: string, header?: Uint8Array): boolean {
  if (!header || header.length < 4) return true; // Skip when raw bytes not supplied
  if (mimeType === 'image/png') {
    return header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46;
  }
  if (mimeType === 'application/pdf') {
    return header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46; // %PDF
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return header[0] === 0x50 && header[1] === 0x4b; // PK zip header
  }
  return true;
}

export function evaluateMultimodalAttachment(input: MultimodalAttachmentInput): MultimodalAssessmentResult {
  const mime = (input.mimeType || '').toLowerCase().trim();
  const isImage = ALLOWED_IMAGE_MIMES.has(mime);
  const isDoc = ALLOWED_DOC_MIMES.has(mime);

  if (!isImage && !isDoc) {
    return {
      accepted: false,
      rejectionReason: `Unsupported file type "${input.mimeType}". Allowed: PNG, JPEG, WebP, PDF, DOCX, TXT, MD.`,
      kind: 'document',
      processingMode: 'ocr_metadata_only',
      confidence: 'low',
      transparencyDisclosure: 'File rejected by MIME allowlist.',
      promptContext: '',
    };
  }

  const maxBytes = isImage ? MAX_MULTIMODAL_IMAGE_BYTES : MAX_MULTIMODAL_DOC_BYTES;
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return {
      accepted: false,
      rejectionReason: `File size (${Math.round(input.sizeBytes / 1024)} KB) exceeds allowed limit (${Math.round(maxBytes / (1024 * 1024))} MB).`,
      kind: isImage ? 'image_diagram' : 'document',
      processingMode: 'ocr_metadata_only',
      confidence: 'low',
      transparencyDisclosure: 'File rejected by size bound.',
      promptContext: '',
    };
  }

  if (!verifyFileMagicBytes(mime, input.headerBytes)) {
    return {
      accepted: false,
      rejectionReason: `File signature does not match declared MIME type "${mime}".`,
      kind: isImage ? 'image_diagram' : 'document',
      processingMode: 'ocr_metadata_only',
      confidence: 'low',
      transparencyDisclosure: 'File rejected due to mismatched magic-byte header.',
      promptContext: '',
    };
  }

  if (isDoc) {
    const text = (input.extractedText || '').trim();
    const confidence = text.length >= 120 ? 'high' : text.length >= 20 ? 'medium' : 'low';
    const uncertaintyWarning =
      text.length < 20
        ? 'Very little selectable text was extracted. If this is a scanned PDF, please upload clear text or transcribe key lines.'
        : undefined;
    return {
      accepted: true,
      kind: 'document',
      processingMode: 'text_extracted',
      confidence,
      uncertaintyWarning,
      transparencyDisclosure: `Processed "${input.fileName}" via deterministic text extraction (${text.length} chars).`,
      promptContext: text
        ? `[MULTIMODAL_DOC file="${input.fileName}" mode="text_extracted"]\n${text.slice(0, 1200)}\n[/MULTIMODAL_DOC]`
        : `[MULTIMODAL_DOC file="${input.fileName}" mode="text_extracted" empty="true"]`,
    };
  }

  // Image handling: strictly distinguish vision provider vs OCR/metadata only!
  const kind: MultimodalKind =
    input.userHint === 'handwritten' || input.userHint === 'equation'
      ? 'image_handwritten'
      : input.userHint === 'screenshot'
        ? 'image_screenshot'
        : 'image_diagram';

  const processingMode: MultimodalProcessingMode = input.visionProviderUsed
    ? 'vision_provider'
    : 'ocr_metadata_only';

  const ocrConf = typeof input.ocrConfidence === 'number' ? input.ocrConfidence : input.extractedText ? 0.65 : 0.2;
  const confidence: 'high' | 'medium' | 'low' =
    processingMode === 'vision_provider' && ocrConf >= 0.75
      ? 'high'
      : ocrConf >= 0.55
        ? 'medium'
        : 'low';

  const uncertaintyWarning =
    processingMode === 'ocr_metadata_only'
      ? 'Note: Only extracted text/metadata was processed (not direct pixel inspection of the diagram/handwriting). Please verify any ambiguous symbols or equations.'
      : confidence === 'low'
        ? 'Handwriting or diagram clarity appears low; please confirm the transcribed equation or labels before relying on the solution.'
        : undefined;

  const transparencyDisclosure =
    processingMode === 'vision_provider'
      ? `Analyzed "${input.fileName}" with multimodal vision provider (confidence: ${confidence}).`
      : `Processed "${input.fileName}" using OCR/metadata only — direct visual pixel understanding was NOT performed.`;

  return {
    accepted: true,
    kind,
    processingMode,
    confidence,
    uncertaintyWarning,
    transparencyDisclosure,
    promptContext: `[MULTIMODAL_IMAGE file="${input.fileName}" kind="${kind}" mode="${processingMode}" confidence="${confidence}"]\n${input.extractedText ? `Extracted text: ${input.extractedText.slice(0, 800)}` : 'No OCR text extracted; ask the student to clarify key labels or equations without guessing unseen visual details.'}\n[/MULTIMODAL_IMAGE]`,
  };
}
