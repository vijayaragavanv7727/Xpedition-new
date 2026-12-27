'use client';

/**
 * XPEDITION Phase 4B.3 — Shareable Achievement / Passport Card Canvas Renderer & Lazy PDF Exporter
 *
 * Zero paid services, zero private data leakage (never embeds email, auth UUID, or private notes).
 */

export type ShareCardFormat = 'square' | 'story' | 'landscape';

export interface ShareCardPayload {
  displayName: string;
  showName: boolean;
  xpeditionId: string;
  level: number;
  rank: string;
  xp: number;
  masteredCount: number;
  streak: number;
  earnedVisas: number;
  earnedAchievements: number;
  highlightTitle: string;
  highlightSubtitle: string;
  joinedLabel: string;
  publicUrl?: string | null;
}

const DIMENSIONS: Record<ShareCardFormat, { w: number; h: number }> = {
  square: { w: 1080, h: 1080 },
  story: { w: 1080, h: 1920 },
  landscape: { w: 1200, h: 630 },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderShareCardDataUrl(payload: ShareCardPayload, format: ShareCardFormat): string {
  const { w, h } = DIMENSIONS[format];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm cream nature-inspired backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#F8F7F2');
  bg.addColorStop(1, '#E8EFE9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative forest-green top band
  const bandH = format === 'landscape' ? 110 : format === 'story' ? 240 : 150;
  const band = ctx.createLinearGradient(0, 0, w, bandH);
  band.addColorStop(0, '#14543D');
  band.addColorStop(1, '#1E6B4E');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, bandH);

  // XPEDITION header branding
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${format === 'landscape' ? 32 : 42}px system-ui, -apple-system, sans-serif`;
  ctx.fillText('XPEDITION', 56, bandH / 2 + 12);

  ctx.fillStyle = '#CFE5D8';
  ctx.font = `600 ${format === 'landscape' ? 18 : 22}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('DIGITAL LEARNING PASSPORT', w - 56, bandH / 2 + 8);
  ctx.textAlign = 'left';

  // Inner parchment card
  const pad = format === 'landscape' ? 42 : 56;
  const cardY = bandH + (format === 'landscape' ? 26 : 48);
  const cardH = h - cardY - (format === 'landscape' ? 36 : 64);

  drawRoundedRect(ctx, pad, cardY, w - pad * 2, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#D9D2C0';
  ctx.stroke();

  const innerX = pad + 48;
  let y = cardY + (format === 'landscape' ? 64 : 90);

  // Rank & Level badge
  drawRoundedRect(ctx, innerX, y - 34, 240, 44, 22);
  ctx.fillStyle = '#E3ECE5';
  ctx.fill();
  ctx.fillStyle = '#14543D';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`Level ${payload.level} · ${payload.rank}`, innerX + 22, y - 5);

  y += format === 'landscape' ? 54 : 74;

  // Student display name (respects privacy toggle)
  const shownName = payload.showName ? payload.displayName : 'XPEDITION Learner';
  ctx.fillStyle = '#142033';
  ctx.font = `800 ${format === 'landscape' ? 42 : 54}px system-ui, sans-serif`;
  ctx.fillText(shownName.slice(0, 28), innerX, y);

  y += format === 'landscape' ? 34 : 44;
  ctx.fillStyle = '#526071';
  ctx.font = '600 22px monospace';
  ctx.fillText(`Passport ID: ${payload.xpeditionId}  ·  Member since ${payload.joinedLabel}`, innerX, y);

  // Highlight Milestone Banner
  y += format === 'landscape' ? 34 : 58;
  const bannerH = format === 'landscape' ? 96 : 138;
  drawRoundedRect(ctx, innerX, y, w - innerX * 2, bannerH, 20);
  ctx.fillStyle = '#FAF8F2';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E5DEC9';
  ctx.stroke();

  ctx.fillStyle = '#14543D';
  ctx.font = `800 ${format === 'landscape' ? 24 : 30}px system-ui, sans-serif`;
  ctx.fillText(payload.highlightTitle.slice(0, 44), innerX + 28, y + (format === 'landscape' ? 42 : 56));
  ctx.fillStyle = '#475569';
  ctx.font = `500 ${format === 'landscape' ? 18 : 22}px system-ui, sans-serif`;
  ctx.fillText(payload.highlightSubtitle.slice(0, 62), innerX + 28, y + (format === 'landscape' ? 74 : 98));

  // 4-Stat Metric Strip
  y += bannerH + (format === 'landscape' ? 24 : 52);
  const stats = [
    { label: 'TOTAL XP', value: payload.xp.toLocaleString() },
    { label: 'MASTERED', value: String(payload.masteredCount) },
    { label: 'VISAS EARNED', value: `${payload.earnedVisas} / 8` },
    { label: 'STREAK', value: `${payload.streak}d` },
  ];
  const statGap = 18;
  const statW = (w - innerX * 2 - statGap * 3) / 4;
  const statH = format === 'landscape' ? 92 : 120;

  stats.forEach((st, idx) => {
    const sx = innerX + idx * (statW + statGap);
    drawRoundedRect(ctx, sx, y, statW, statH, 18);
    ctx.fillStyle = '#F4F7F4';
    ctx.fill();
    ctx.fillStyle = '#14543D';
    ctx.font = `800 ${format === 'landscape' ? 28 : 34}px system-ui, sans-serif`;
    ctx.fillText(st.value, sx + 20, y + (format === 'landscape' ? 46 : 60));
    ctx.fillStyle = '#64748B';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(st.label, sx + 20, y + (format === 'landscape' ? 74 : 94));
  });

  // Footer disclaimer & optional public verification URL
  const footY = cardY + cardH - 28;
  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText(
    payload.publicUrl
      ? `Verify public summary: ${payload.publicUrl.slice(0, 58)}`
      : 'XPEDITION Internal Learning Record · Not an externally accredited certification.',
    innerX,
    footY
  );

  return canvas.toDataURL('image/png');
}

export async function downloadPassportPdf(payload: ShareCardPayload): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const imgUrl = renderShareCardDataUrl(payload, 'landscape');
  if (imgUrl) {
    doc.addImage(imgUrl, 'PNG', 36, 46, 770, 404);
  }
  doc.setFontSize(10);
  doc.setTextColor(90, 100, 110);
  doc.text(
    'Generated by XPEDITION Digital Learning Passport 2.0. Represents recorded self-paced learning progress.',
    36,
    540
  );
  doc.save(`XPEDITION-Passport-${payload.xpeditionId}.pdf`);
}
