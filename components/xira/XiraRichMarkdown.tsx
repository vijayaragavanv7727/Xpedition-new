'use client';

import React, { useState } from 'react';
import katex from 'katex';
import { Check, Copy, ExternalLink, FileText } from 'lucide-react';
import type { XiraCitation } from '@/lib/xira/workspace/types';

interface XiraRichMarkdownProps {
  content: string;
  citations?: XiraCitation[];
  compact?: boolean;
}

function renderInlineSegments(text: string): React.ReactNode[] {
  // Tokenize inline math ($...$), inline code (`...`), bold (**...**), links ([label](url))
  const pattern = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('$$') && part.endsWith('$$')) {
      const expr = part.slice(2, -2).trim();
      try {
        const html = katex.renderToString(expr, { displayMode: true, throwOnError: false });
        return (
          <span
            key={idx}
            className="block my-2 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return <code key={idx} className="font-mono text-xs">{expr}</code>;
      }
    }

    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const expr = part.slice(1, -1).trim();
      try {
        const html = katex.renderToString(expr, { displayMode: false, throwOnError: false });
        return <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
      } catch {
        return <code key={idx} className="font-mono text-xs">{expr}</code>;
      }
    }

    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#EFECE3] text-[#14543D] font-mono text-[0.88em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#142033]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#14543D] underline decoration-[#14543D]/40 hover:decoration-[#14543D] font-medium inline-flex items-center gap-0.5"
        >
          {linkMatch[1]}
          <ExternalLink className="w-3 h-3 inline shrink-0" />
        </a>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-2 rounded-xl overflow-hidden border border-[#1E3A2F]/20 bg-[#13221C] text-[#ECF4EF]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0F1B16] text-[11px] text-[#A8C4B5] border-b border-white/10">
        <span className="font-mono uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const XiraRichMarkdown: React.FC<XiraRichMarkdownProps> = ({
  content,
  citations = [],
  compact = false,
}) => {
  const blocks: React.ReactNode[] = [];
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');

  let i = 0;
  let keyCounter = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(<CodeBlock key={`code_${keyCounter++}`} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const headerCells = line
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        bodyRows.push(
          lines[i]
            .split('|')
            .map((c) => c.trim())
            .filter(Boolean)
        );
        i += 1;
      }
      blocks.push(
        <div key={`tbl_${keyCounter++}`} className="my-2 overflow-x-auto rounded-lg border border-[#E5E0D5]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F2EFE7] text-[#142033]">
              <tr>
                {headerCells.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-1.5 font-semibold border-b border-[#E5E0D5]">
                    {renderInlineSegments(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE3] bg-white">
              {bodyRows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-slate-700 align-top">
                      {renderInlineSegments(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      blocks.push(
        <blockquote
          key={`bq_${keyCounter++}`}
          className="my-1.5 pl-3 border-l-2 border-[#14543D]/40 text-slate-600 italic text-xs"
        >
          {renderInlineSegments(line.trim().slice(2))}
        </blockquote>
      );
      i += 1;
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h3_${keyCounter++}`} className="font-bold text-[#14543D] text-[13px] mt-2.5 mb-1">
          {renderInlineSegments(line.slice(4))}
        </h4>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      blocks.push(
        <h3 key={`h2_${keyCounter++}`} className="font-bold text-[#142033] text-sm mt-2.5 mb-1">
          {renderInlineSegments(line.replace(/^#+\s+/, ''))}
        </h3>
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul_${keyCounter++}`} className="list-disc pl-4 my-1.5 space-y-1">
          {items.map((it, ii) => (
            <li key={ii}>{renderInlineSegments(it)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol_${keyCounter++}`} className="list-decimal pl-4 my-1.5 space-y-1">
          {items.map((it, ii) => (
            <li key={ii}>{renderInlineSegments(it)}</li>
          ))}
        </ol>
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p_${keyCounter++}`} className="my-1 leading-relaxed">
        {renderInlineSegments(line)}
      </p>
    );
    i += 1;
  }

  return (
    <div className={`${compact ? 'text-[12.5px]' : 'text-sm'} text-[#142033] break-words`}>
      {blocks}

      {citations.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-[#E6E2D8] space-y-1.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#14543D]">
            Verified Sources ({citations.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {citations.map((c) =>
              c.provider === 'uploaded_document' ? (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE5] text-[#14543D] text-[11px] font-medium"
                >
                  <FileText className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[180px]">{c.title}</span>
                </span>
              ) : (
                <a
                  key={c.id}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F2EFE7] hover:bg-[#E3ECE5] text-[#142033] hover:text-[#14543D] text-[11px] font-medium transition-colors border border-[#E5E0D5]"
                  title={`${c.title} (${c.provider}${c.publishedAt ? `, ${c.publishedAt}` : ''})`}
                >
                  <span className="truncate max-w-[190px]">{c.title}</span>
                  {c.publishedAt && (
                    <span className="text-[10px] text-slate-500 shrink-0">({c.publishedAt.slice(0, 4)})</span>
                  )}
                  <ExternalLink className="w-2.5 h-2.5 shrink-0 text-[#14543D]" />
                </a>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
