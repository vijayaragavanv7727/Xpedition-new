'use client';

/**
 * XPEDITION Phase 7D.7 — Official Verifiable Certificate Viewer
 * Route: /certificates/[certificateId]
 *
 * Features:
 *   - Official XPEDITION branding & seal
 *   - Student name, course title, issue date, score, unique Certificate ID
 *   - Local CSP-safe verification QR matrix SVG
 *   - Client-side PDF export using jsPDF (lazy loaded)
 *   - Copy public verification link + LinkedIn Add-to-Profile share link
 *   - Direct link to Knowledge Passport
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {
  buildVerificationMatrix,
  type IssuedCertificateRecord,
} from '@/lib/courses/certificationEngine';

export default function CertificateViewerPage() {
  const params = useParams<{ certificateId: string }>();
  const certificateId = typeof params?.certificateId === 'string' ? decodeURIComponent(params.certificateId) : '';

  const [cert, setCert] = useState<IssuedCertificateRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const local = window.localStorage.getItem(`xp_cert_${certificateId}`);
        if (local) {
          const parsed = JSON.parse(local) as IssuedCertificateRecord;
          if (active) {
            setCert(parsed);
            setLoading(false);
            return;
          }
        }
        const listRaw = window.localStorage.getItem('xp_issued_certificates_v1');
        if (listRaw) {
          const list = JSON.parse(listRaw) as IssuedCertificateRecord[];
          const found = list.find((c) => c.certificateId === certificateId);
          if (found && active) {
            setCert(found);
            setLoading(false);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }

      try {
        const res = await fetch(`/api/certificates/verify?id=${encodeURIComponent(certificateId)}`);
        if (res.ok) {
          const pub = await res.json();
          if (pub.found && active) {
            setCert({
              certificateId: pub.certificateId,
              verificationToken: pub.certificateId,
              integrityHash: 'verified-server-record',
              courseId: 'xpedition-course',
              courseTitle: pub.courseTitle,
              studentUserId: 'redacted',
              studentDisplayName: pub.studentDisplayName,
              scorePct: 100,
              issuedAt: pub.issuedAt,
              issuer: 'XPEDITION Educational Platform',
              instructor: 'XPEDITION AI Instructor',
              status: pub.status,
            });
          }
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [certificateId]);

  const verifyPath = cert ? `/verify/${encodeURIComponent(cert.verificationToken)}` : '';
  const qrMatrix = useMemo(
    () => buildVerificationMatrix(cert ? `${cert.certificateId}:${cert.verificationToken}` : certificateId),
    [cert, certificateId]
  );

  const handleCopyVerifyUrl = async () => {
    if (!verifyPath) return;
    const fullUrl = `${window.location.origin}${verifyPath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownloadPdf = async () => {
    if (!cert) return;
    setDownloadingPdf(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const w = doc.internal.pageSize.getWidth();
      const h = doc.internal.pageSize.getHeight();

      doc.setFillColor(248, 250, 248);
      doc.rect(0, 0, w, h, 'F');
      doc.setDrawColor(20, 84, 61);
      doc.setLineWidth(6);
      doc.rect(28, 28, w - 56, h - 56);
      doc.setLineWidth(1.5);
      doc.rect(38, 38, w - 76, h - 76);

      doc.setTextColor(20, 84, 61);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('XPEDITION EDUCATIONAL PLATFORM', w / 2, 95, { align: 'center' });

      doc.setTextColor(20, 32, 51);
      doc.setFontSize(30);
      doc.text('Certificate of Course Completion', w / 2, 145, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.text('This certifies that', w / 2, 195, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(26);
      doc.setTextColor(20, 84, 61);
      doc.text(cert.studentDisplayName, w / 2, 240, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(51, 65, 85);
      doc.text('has successfully completed the structured course and passed the server-verified assessment for', w / 2, 280, {
        align: 'center',
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(20, 32, 51);
      doc.text(cert.courseTitle, w / 2, 325, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text(`Issued: ${new Date(cert.issuedAt).toLocaleDateString()}   |   Instructor: ${cert.instructor}`, w / 2, 375, {
        align: 'center',
      });
      doc.text(`Certificate ID: ${cert.certificateId}`, w / 2, 398, { align: 'center' });
      doc.text(`Verify at: ${window.location.origin}${verifyPath}`, w / 2, 420, { align: 'center' });

      // Draw local QR verification matrix in bottom-right corner
      const cell = 3.5;
      const startX = w - 155;
      const startY = h - 155;
      doc.setFillColor(20, 84, 61);
      qrMatrix.forEach((row, r) => {
        row.forEach((on, c) => {
          if (on) doc.rect(startX + c * cell, startY + r * cell, cell, cell, 'F');
        });
      });

      doc.save(`${cert.certificateId}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-sm text-slate-500">
        Loading certificate...
      </div>
    );
  }

  if (!cert) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Certificate not found</h1>
        <p className="text-sm text-slate-600 max-w-md">
          We could not locate certificate <span className="font-mono">{certificateId}</span>. Pass a course final
          assessment to earn a verifiable certificate.
        </p>
        <Link href="/courses" className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-sm font-semibold">
          Browse Courses
        </Link>
      </div>
    );
  }

  const issueDate = new Date(cert.issuedAt);
  const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    cert.courseTitle
  )}&organizationName=${encodeURIComponent('XPEDITION')}&issueYear=${issueDate.getFullYear()}&issueMonth=${
    issueDate.getMonth() + 1
  }&certId=${encodeURIComponent(cert.certificateId)}`;

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Courses
          </Link>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold hover:bg-[#0f4230] transition"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? 'Generating PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={handleCopyVerifyUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Verification URL Copied!' : 'Copy Verify Link'}
            </button>
            <a
              href={linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Add to LinkedIn
            </a>
          </div>
        </div>

        {/* Certificate Document Card */}
        <article className="rounded-3xl border-4 border-[#14543d] bg-white text-slate-900 p-8 md:p-12 shadow-xl relative overflow-hidden">
          <div className="border border-emerald-900/20 rounded-2xl p-6 md:p-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#14543d] text-white flex items-center justify-center font-black text-lg">
                  X
                </div>
                <div>
                  <p className="text-xs font-black tracking-widest uppercase text-[#14543d]">XPEDITION</p>
                  <p className="text-[11px] text-slate-500">Adaptive AI Educational Platform</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-[#14543d] border border-emerald-200">
                <ShieldCheck className="w-4 h-4" />
                {cert.status === 'active' ? 'VERIFIED CREDENTIAL' : 'REVOKED'}
              </span>
            </div>

            <div className="text-center space-y-3 py-4">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-500 font-semibold">
                Certificate of Course Completion
              </p>
              <p className="text-sm text-slate-600">This certifies that</p>
              <h1 className="text-3xl md:text-4xl font-black text-[#14543d]">{cert.studentDisplayName}</h1>
              <p className="text-sm text-slate-600 max-w-xl mx-auto">
                has successfully completed the structured curriculum and passed the server-authoritative final
                assessment for
              </p>
              <h2 className="text-2xl md:text-3xl font-bold text-slate-900">{cert.courseTitle}</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end pt-6 border-t border-slate-200">
              <div className="space-y-1 text-xs">
                <p className="text-slate-500">Instructor</p>
                <p className="font-bold text-slate-900">{cert.instructor}</p>
                <p className="text-slate-500 pt-2">Issued On</p>
                <p className="font-semibold text-slate-800">{issueDate.toLocaleDateString()}</p>
              </div>

              <div className="space-y-1 text-xs md:text-center">
                <p className="text-slate-500">Certificate ID</p>
                <p className="font-mono font-bold text-slate-900">{cert.certificateId}</p>
                <Link
                  href={verifyPath}
                  className="inline-flex items-center gap-1 text-[#14543d] font-semibold hover:underline pt-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Public Verification Page
                </Link>
              </div>

              <div className="flex md:justify-end items-center gap-3">
                <div className="text-right text-[10px] text-slate-500">
                  <p className="font-semibold text-slate-700">Scan / Verify</p>
                  <p>Tamper-evident hash</p>
                </div>
                <svg
                  width="84"
                  height="84"
                  viewBox="0 0 21 21"
                  aria-label="Certificate Verification Matrix"
                  className="border border-slate-200 rounded-lg p-1 bg-white shrink-0"
                >
                  {qrMatrix.map((row, r) =>
                    row.map((on, c) =>
                      on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#14543d" /> : null
                    )
                  )}
                </svg>
              </div>
            </div>
          </div>
        </article>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
          <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Award className="w-4 h-4 text-[#14543d]" />
            Your verified credentials also appear in your Knowledge Passport.
          </span>
          <Link href="/passport" className="font-semibold text-[#14543d] hover:underline">
            Open Knowledge Passport →
          </Link>
        </div>
      </div>
    </div>
  );
}
