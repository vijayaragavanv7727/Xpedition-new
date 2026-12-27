/**
 * XPEDITION Phase 4B.1 — Client-Side PDF Export for XIRA Educational Materials
 *
 * Uses the already-installed `jspdf` package (₹0 additional cost) to export
 * summaries, study notes, flashcards, research reports with citations, and
 * exam-prep model papers with source references.
 */

import type { XiraCitation } from './types';

export async function exportXiraMarkdownToPdf(params: {
  title: string;
  subtitle?: string;
  markdown: string;
  citations?: XiraCitation[];
  fileName?: string;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const maxWidth = pageWidth - marginX * 2;
  let cursorY = 54;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - 54) {
      doc.addPage();
      cursorY = 54;
    }
  };

  // Header bar
  doc.setFillColor(20, 84, 61); // #14543D forest green
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('XPEDITION · XIRA Educational AI Study Export', marginX, 21);

  // Title
  doc.setTextColor(20, 32, 51); // #142033
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(params.title || 'XIRA Study Notes', maxWidth);
  doc.text(titleLines, marginX, cursorY + 10);
  cursorY += titleLines.length * 22 + 12;

  if (params.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 102, 118);
    const subLines = doc.splitTextToSize(params.subtitle, maxWidth);
    doc.text(subLines, marginX, cursorY);
    cursorY += subLines.length * 14 + 10;
  }

  // Body lines (clean markdown stripping for crisp PDF readability)
  const plainLines = (params.markdown || '')
    .replace(/\r\n/g, '\n')
    .split('\n');

  for (const rawLine of plainLines) {
    const line = rawLine.trim();
    if (!line) {
      cursorY += 8;
      continue;
    }
    if (line.startsWith('### ')) {
      ensureSpace(22);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(20, 84, 61);
      const wrapped = doc.splitTextToSize(line.slice(4).replace(/\*\*/g, ''), maxWidth);
      doc.text(wrapped, marginX, cursorY);
      cursorY += wrapped.length * 16 + 4;
    } else if (line.startsWith('## ') || line.startsWith('# ')) {
      ensureSpace(26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(20, 32, 51);
      const wrapped = doc.splitTextToSize(line.replace(/^#+\s+/, '').replace(/\*\*/g, ''), maxWidth);
      doc.text(wrapped, marginX, cursorY);
      cursorY += wrapped.length * 18 + 6;
    } else {
      const clean = line
        .replace(/^[-*]\s+/, '• ')
        .replace(/^>\s+/, 'Note: ')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      const wrapped = doc.splitTextToSize(clean, maxWidth);
      ensureSpace(wrapped.length * 14 + 4);
      doc.text(wrapped, marginX, cursorY);
      cursorY += wrapped.length * 14 + 3;
    }
  }

  // Verified Citations Appendix
  if (params.citations && params.citations.length > 0) {
    ensureSpace(44);
    cursorY += 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 84, 61);
    doc.text('Verified Sources & References', marginX, cursorY);
    cursorY += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);

    params.citations.forEach((c, idx) => {
      const refLine = `${idx + 1}. ${c.title}${c.publishedAt ? ` (${c.publishedAt})` : ''} [${c.provider}] — ${c.url}`;
      const wrapped = doc.splitTextToSize(refLine, maxWidth);
      ensureSpace(wrapped.length * 13 + 4);
      doc.text(wrapped, marginX, cursorY);
      cursorY += wrapped.length * 13 + 3;
    });
  }

  const safeSlug = (params.fileName || params.title || 'xira-study-notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  doc.save(`${safeSlug || 'xira-study-notes'}.pdf`);
}
