import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
const pdfParse = require('pdf-parse');
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { scrubPii } from '@/lib/security/piiScrubber';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md', '.json', '.docx', '.doc', '.jpg', '.jpeg', '.png'];

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiExtractSyllabus);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // 1. Size & Extension Allowlist Check (Max 5MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 5MB limit. Please upload a smaller document or paste topics manually.' },
        { status: 413 }
      );
    }

    const fileName = file.name.toLowerCase();
    if (!ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext))) {
      return NextResponse.json(
        { error: 'Unsupported file format. Upload PDF, TXT, MD, DOCX, or paste topics manually.' },
        { status: 400 }
      );
    }
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    let extractedText = '';

    // 2. Extract Text Based on Format
    if (fileName.endsWith('.pdf')) {
      try {
        const parsedPdf = await pdfParse(fileBuffer);
        extractedText = parsedPdf.text || '';
      } catch (pdfErr) {
        console.warn('PDF Parsing failed, falling back to OCR:', pdfErr);
      }
    } else if (fileName.endsWith('.txt') || fileName.endsWith('.md') || fileName.endsWith('.json')) {
      extractedText = fileBuffer.toString('utf-8');
    } else if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
      // Basic text extraction for DOCX XML structure
      const rawString = fileBuffer.toString('utf-8');
      const textMatches = rawString.match(/<w:t[^>]*>(.*?)<\/w:t>/g);
      if (textMatches) {
        extractedText = textMatches.map((m) => m.replace(/<[^>]+>/g, '')).join(' ');
      }
    }

    // 3. Phase 0 Free-Tier Safeguard: Do not send truncated base64 blobs as plain text to LLMs.
    // Return honest guidance so scanned image PDFs/photos don't waste tokens on unparseable base64.
    const cleanedText = scrubPii(extractedText, 3000);

    if (!cleanedText) {
      return NextResponse.json({
        text: '',
        warning: 'Could not extract selectable text from this file (scanned images require manual paste). Please paste your topics below.',
      });
    }

    return NextResponse.json({
      text: cleanedText,
      fileName: file.name,
      extractedLength: cleanedText.length,
    });
  } catch (err: any) {
    console.error('Syllabus file extraction error:', err);
    return NextResponse.json({
      text: '',
      error: 'File processing encountered an error. Please paste your syllabus topics manually below.',
    });
  }
}
