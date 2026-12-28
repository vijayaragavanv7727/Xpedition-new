'use client';

/**
 * PassportShareStudioModal — Privacy-Conscious Sharing Studio, Canvas Card Preview,
 * Scannable Verification QR, PDF Export, and Opt-In Public Link Management (Phase 4B.3)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  Share2,
  Globe,
  Lock,
  FileText,
  QrCode,
  Mail,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  downloadPassportPdf,
  renderShareCardDataUrl,
  type ShareCardFormat,
  type ShareCardPayload,
} from '@/lib/passport/shareCardCanvas';
import { generateQrMatrix } from '@/lib/passport/qrSvgGenerator';
import { nativeShareContent } from '@/lib/android/nativeBridge';

interface PassportShareStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: ShareCardPayload;
  publicEnabled: boolean;
  publicToken: string | null;
  onTogglePublic: (enable: boolean) => Promise<void>;
  togglingPublic?: boolean;
  initialFocus?: 'card' | 'qr';
}

export const PassportShareStudioModal: React.FC<PassportShareStudioModalProps> = ({
  isOpen,
  onClose,
  payload,
  publicEnabled,
  publicToken,
  onTogglePublic,
  togglingPublic = false,
  initialFocus = 'card',
}) => {
  const [format, setFormat] = useState<ShareCardFormat>('square');
  const [showName, setShowName] = useState(payload.showName);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [tab, setTab] = useState<'card' | 'qr'>(initialFocus);

  useEffect(() => {
    setTab(initialFocus);
  }, [initialFocus, isOpen]);

  const publicUrl = useMemo(() => {
    if (!publicEnabled || !publicToken || typeof window === 'undefined') return null;
    return `${window.location.origin}/passport/${publicToken}`;
  }, [publicEnabled, publicToken]);

  const effectivePayload = useMemo<ShareCardPayload>(
    () => ({ ...payload, showName, publicUrl }),
    [payload, showName, publicUrl]
  );

  useEffect(() => {
    if (!isOpen) return;
    setPreviewUrl(renderShareCardDataUrl(effectivePayload, format));
  }, [isOpen, effectivePayload, format]);

  const qrMatrix = useMemo(() => (publicUrl ? generateQrMatrix(publicUrl) : null), [publicUrl]);

  if (!isOpen) return null;

  const shareText = `Check out my XPEDITION Learning Passport (${payload.xpeditionId}) — Level ${payload.level} ${payload.rank}, ${payload.masteredCount} concepts mastered!${publicUrl ? ` ${publicUrl}` : ''}`;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3200);
  };

  const handleCopyLink = async () => {
    if (!publicUrl) {
      flash('Enable Public Passport Link below first to copy a shareable verification URL.');
      return;
    }
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      flash('Could not access clipboard; copy the URL shown below.');
    }
  };

  const handleDownloadPng = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `XPEDITION-Passport-${payload.xpeditionId}-${format}.png`;
    a.click();
    flash(`Downloaded ${format} achievement card PNG.`);
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadPassportPdf(effectivePayload);
      flash('Downloaded printable Passport PDF.');
    } catch {
      flash('Could not generate PDF in this browser.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleNativeShare = async () => {
    const result = await nativeShareContent({
      title: 'XPEDITION Digital Learning Passport',
      text: shareText,
      url: publicUrl || undefined,
      dataUrl: previewUrl || undefined,
      fileName: `XPEDITION-Passport-${payload.xpeditionId}-${format}.png`,
    });
    if (result === 'shared' || result === 'cancelled') {
      return;
    }
    handleDownloadPng();
  };

  const openExternal = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      data-testid="passport-share-studio"
      className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Share Digital Learning Passport"
      onClick={onClose}
    >
      <div
        className="xp-glass-elevated rounded-3xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5DFD2] bg-[#FAF8F2]">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#142033]">
              Share Your Learning Passport
            </h2>
            <p className="text-xs text-slate-600">
              Private by default. Never exposes your email, internal UUID, notes, or private conversations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-full bg-white border border-[#DDD7C8] flex items-center justify-center hover:bg-[#EFECE3] cursor-pointer"
          >
            <X className="w-4 h-4 text-[#142033]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Card / QR Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTab('card')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    tab === 'card' ? 'bg-[#14543D] text-white' : 'bg-white border border-[#DDD7C8] text-[#142033]'
                  }`}
                >
                  Share Card
                </button>
                <button
                  type="button"
                  onClick={() => setTab('qr')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    tab === 'qr' ? 'bg-[#14543D] text-white' : 'bg-white border border-[#DDD7C8] text-[#142033]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Verification QR</span>
                </button>
              </div>

              {tab === 'card' && (
                <div className="flex items-center gap-1">
                  {(['square', 'story', 'landscape'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormat(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        format === f
                          ? 'bg-[#E3ECE5] text-[#14543D] border border-[#14543D]/40'
                          : 'bg-white border border-[#DDD7C8] text-slate-600'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tab === 'card' ? (
              <div className="rounded-2xl bg-[#F2EFE7] border border-[#DDD7C8] p-3 flex items-center justify-center min-h-[300px]">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Shareable XPEDITION achievement card preview"
                    data-testid="share-card-preview-img"
                    className="max-h-[360px] w-auto rounded-xl shadow-md object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Rendering preview…</span>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#DDD7C8] p-6 flex flex-col items-center justify-center text-center min-h-[300px] space-y-3">
                {qrMatrix && publicUrl ? (
                  <>
                    <svg
                      viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                      className="w-44 h-44 rounded-xl border border-[#E5DFD2] p-2 bg-white"
                      role="img"
                      aria-label={`Scannable QR code for ${publicUrl}`}
                      data-testid="public-passport-qr-svg"
                    >
                      <rect width="100%" height="100%" fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((dark, c) =>
                          dark ? <rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" fill="#142033" /> : null
                        )
                      )}
                    </svg>
                    <p className="text-xs font-semibold text-[#14543D]">
                      Scannable Verification QR Active
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 break-all max-w-sm">{publicUrl}</p>
                  </>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-[#F4F2EA] flex items-center justify-center text-slate-500">
                      <Lock className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-bold text-[#142033]">Passport Is Currently Private</h3>
                    <p className="text-xs text-slate-600 max-w-xs">
                      Enable Public Passport Sharing on the right to generate a revocable verification link and scannable QR code.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Privacy & Share Actions */}
          <div className="lg:col-span-5 space-y-4">
            {/* Public Visibility Control */}
            <div className="rounded-2xl bg-[#FAF8F2] border border-[#E2DDD0] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {publicEnabled ? (
                    <Globe className="w-4 h-4 text-[#14543D]" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-500" />
                  )}
                  <span className="text-xs font-extrabold text-[#142033]">
                    {publicEnabled ? 'Public Link Active' : 'Private Passport'}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="toggle-public-passport-btn"
                  disabled={togglingPublic}
                  onClick={() => onTogglePublic(!publicEnabled)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    publicEnabled
                      ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                      : 'bg-[#14543D] text-white hover:bg-[#0F4230]'
                  }`}
                >
                  {togglingPublic ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : publicEnabled ? (
                    'Revoke Link'
                  ) : (
                    'Enable Public Link'
                  )}
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showName}
                  onChange={(e) => setShowName(e.target.checked)}
                  className="accent-[#14543D]"
                />
                <span>Include display name on share card</span>
              </label>

              {publicUrl && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    aria-label="Public Passport verification URL"
                    className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-[#DDD7C8] text-[11px] font-mono text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="h-8 px-2.5 rounded-lg bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Download & Export */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="download-share-png"
                onClick={handleDownloadPng}
                className="flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#14543D] hover:bg-[#0F4230] text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                data-testid="download-passport-pdf"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-1.5 h-10 rounded-xl bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[#142033] text-xs font-bold cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#14543D]" />
                <span>{downloadingPdf ? 'Building PDF…' : 'Download PDF'}</span>
              </button>
            </div>

            {/* Social Sharing Platforms */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Share To Platform
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => openExternal(`https://wa.me/?text=${encodeURIComponent(shareText)}`)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      publicUrl
                        ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(publicUrl)}`
                        : `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareText)}`
                    )
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadPng();
                    flash('PNG downloaded — upload directly to Instagram Feed or Story.');
                  }}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>Instagram (PNG)</span>
                  <Download className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`
                    )
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>X (Twitter)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      `https://t.me/share/url?url=${encodeURIComponent(publicUrl || 'https://xpedition-new.vercel.app')}&text=${encodeURIComponent(shareText)}`
                    )
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>Telegram</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl || 'https://xpedition-new.vercel.app')}`
                    )
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>Facebook</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      `mailto:?subject=${encodeURIComponent('My XPEDITION Learning Passport')}&body=${encodeURIComponent(shareText)}`
                    )
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <span>Email</span>
                  <Mail className="w-3.5 h-3.5 text-[#14543D]" />
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#E3ECE5] border border-[#14543D]/30 text-[#14543D] font-bold cursor-pointer"
                >
                  <span>Device Share</span>
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {notice && (
              <div className="rounded-xl bg-[#E3ECE5] border border-[#C6DEC9] px-3 py-2 text-xs font-semibold text-[#14543D]">
                {notice}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
