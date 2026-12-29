'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Plus,
  MessageSquare,
  History,
  Pin,
  Layers,
  Maximize2,
  Settings,
  Paperclip,
  Send,
  Square,
  BookOpen,
  Calculator,
  Lightbulb,
  Calendar,
  FileText,
  Search,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  Pencil,
  Download,
  GraduationCap,
  X,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  MoreVertical,
  Brain,
} from 'lucide-react';
import { XiraLearningIntelligenceModal } from './XiraLearningIntelligenceModal';
import { useXiraWorkspace } from '@/lib/xira/workspace/conversationStore';
import { exportXiraMarkdownToPdf } from '@/lib/xira/workspace/pdfExport';
import type {
  XiraExamPrepResult,
  XiraWorkspaceMessage,
  XiraWorkspaceMode,
} from '@/lib/xira/workspace/types';
import { XiraRichMarkdown } from './XiraRichMarkdown';

interface XiraUnifiedWorkspaceProps {
  variant: 'embedded' | 'fullscreen';
  ownerId: string;
  currentTopic?: string;
  composerInputRef?: React.RefObject<HTMLInputElement | null>;
}

type SidebarTab = 'chats' | 'history' | 'pinned' | 'research' | 'exam_prep';

const STARTER_ACTIONS: Array<{
  id: string;
  label: string;
  prompt: string;
  mode: XiraWorkspaceMode;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}> = [
  {
    id: 'explain',
    label: 'Explain a concept',
    prompt: 'Explain how backpropagation works in neural networks with simple intuition and one worked example.',
    mode: 'chat',
    icon: BookOpen,
    iconColor: 'text-[#14543D]',
  },
  {
    id: 'solve',
    label: 'Solve a problem',
    prompt: 'Solve step-by-step: A projectile is launched at 20 m/s at 30 degrees. Find its time of flight and range.',
    mode: 'chat',
    icon: Calculator,
    iconColor: 'text-slate-700',
  },
  {
    id: 'examples',
    label: 'Give examples',
    prompt: 'Give 3 real-world examples of electromagnetic induction and explain the physics behind each.',
    mode: 'chat',
    icon: Lightbulb,
    iconColor: 'text-amber-500',
  },
  {
    id: 'plan',
    label: 'Create a study plan',
    prompt: 'Create a realistic 7-day study plan to master Neural Networks and Linear Regression with daily milestones.',
    mode: 'chat',
    icon: Calendar,
    iconColor: 'text-emerald-700',
  },
  {
    id: 'summarize',
    label: 'Summarize a topic',
    prompt: 'Summarize covalent bonding and molecular geometry in concise bullet notes with a comparison table.',
    mode: 'chat',
    icon: FileText,
    iconColor: 'text-slate-700',
  },
  {
    id: 'research',
    label: 'Research & explore',
    prompt: 'Research Transformer architecture in deep learning with verified academic citations.',
    mode: 'research',
    icon: Search,
    iconColor: 'text-[#14543D]',
  },
];

export const XiraUnifiedWorkspace: React.FC<XiraUnifiedWorkspaceProps> = ({
  variant,
  ownerId,
  currentTopic,
  composerInputRef,
}) => {
  const isEmbedded = variant === 'embedded';
  const {
    state,
    activeConversation,
    createConversation,
    selectConversation,
    appendMessage,
    togglePinConversation,
    renameConversation,
    deleteConversation,
    deleteAllConversations,
    addDocument,
    removeDocument,
    updateSettings,
  } = useXiraWorkspace(ownerId);

  const [activeTab, setActiveTab] = useState<SidebarTab>('chats');
  const [composerMode, setComposerMode] = useState<XiraWorkspaceMode>('chat');
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showIntelligenceModal, setShowIntelligenceModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openMenuConvId, setOpenMenuConvId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Exam Prep form state (fullscreen & tab)
  const [examInstitution, setExamInstitution] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examCode, setExamCode] = useState('');
  const [examRegulation, setExamRegulation] = useState('');
  const [examYears, setExamYears] = useState('2021-2025');
  const [examResult, setExamResult] = useState<XiraExamPrepResult | null>(null);
  const [isAnalyzingExam, setIsAnalyzingExam] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeInputRef = composerInputRef || internalInputRef;

  const activeDocs = useMemo(() => {
    if (!activeConversation) return state.documents.slice(0, 3);
    const ids = new Set(activeConversation.documentIds);
    return state.documents.filter((d) => ids.has(d.id));
  }, [activeConversation, state.documents]);

  const filteredConversations = useMemo(() => {
    let list = state.conversations;
    if (activeTab === 'pinned') {
      list = list.filter((c) => c.pinned);
    } else if (activeTab === 'research') {
      list = list.filter((c) => c.mode === 'research');
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    }
    return list;
  }, [state.conversations, activeTab, searchQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, isSending, streamingText]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleNewChat = (mode: XiraWorkspaceMode = 'chat') => {
    abortRef.current?.abort();
    setIsSending(false);
    setComposerMode(mode);
    setActiveTab(mode === 'research' ? 'research' : mode === 'exam_prep' ? 'exam_prep' : 'chats');
    selectConversation(null);
    setExamResult(null);
    setUploadError(null);
    setTimeout(() => activeInputRef.current?.focus(), 40);
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (streamingText.trim() && activeConversation) {
      appendMessage(activeConversation.id, {
        id: `a_${Date.now().toString(36)}`,
        role: 'assistant',
        content: streamingText.trim(),
        createdAt: Date.now(),
        mode: composerMode,
      });
    }
    setStreamingText('');
    setIsSending(false);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('externalAiConsent', String(state.settings.allowExternalDocumentAnalysis));

      const res = await fetch('/api/xira/workspace/documents', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.document) {
        setUploadError(data?.error || 'Could not process the uploaded document.');
        return;
      }

      let convId = activeConversation?.id ?? null;
      if (!convId) {
        const created = createConversation('document', `Study: ${file.name.slice(0, 32)}`);
        convId = created.id;
      }
      addDocument(data.document, convId);
      setComposerMode('document');
      if (data.document.warning) {
        setUploadError(data.document.warning);
      }
    } catch {
      setUploadError('Network error while uploading document. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSend = async (overrideText?: string, overrideMode?: XiraWorkspaceMode) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    const effectiveMode =
      overrideMode || (activeDocs.length > 0 && composerMode === 'chat' ? 'document' : composerMode);

    let conv = activeConversation;
    if (!conv) {
      conv = createConversation(effectiveMode, text.slice(0, 40));
    }

    const userMsg: XiraWorkspaceMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      content: text,
      createdAt: Date.now(),
      mode: effectiveMode,
      documentIds: activeDocs.map((d) => d.id),
      documentNames: activeDocs.map((d) => d.fileName),
    };

    appendMessage(conv.id, userMsg, text);
    if (!overrideText) setInput('');
    setIsSending(true);
    setStreamingText('');
    setUploadError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      appendMessage(conv.id, {
        id: `a_${Date.now().toString(36)}`,
        role: 'assistant',
        content: 'You appear to be offline. Reconnect to the internet and retry your question.',
        createdAt: Date.now(),
        error: true,
      });
      setIsSending(false);
      abortRef.current = null;
      return;
    }

    const executeRequest = async (): Promise<Response> => {
      const timeoutController = new AbortController();
      const onParentAbort = () => timeoutController.abort();
      controller.signal.addEventListener('abort', onParentAbort, { once: true });
      const timer = setTimeout(() => timeoutController.abort(), 38000);
      try {
        const historyPayload = (conv!.messages || []).slice(-10).map((m) => ({
          role: m.role,
          content: m.content,
        }));
        return await fetch('/api/xira/workspace/chat', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          signal: timeoutController.signal,
          body: JSON.stringify({
            message: text,
            mode: effectiveMode,
            language: state.settings.language,
            responseStyle: state.settings.responseStyle,
            currentTopic,
            history: historyPayload,
            documents: state.settings.allowExternalDocumentAnalysis ? activeDocs : [],
            stream: true,
          }),
        });
      } finally {
        clearTimeout(timer);
        controller.signal.removeEventListener('abort', onParentAbort);
      }
    };

    try {
      let res: Response;
      try {
        res = await executeRequest();
      } catch (firstErr: any) {
        if (controller.signal.aborted) throw firstErr;
        // Single bounded automatic retry for transient network drops / cold serverless starts
        await new Promise((r) => setTimeout(r, 600));
        if (controller.signal.aborted) throw firstErr;
        res = await executeRequest();
      }

      if (!res.ok) {
        const rawText = await res.text();
        let data: Record<string, any> = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }
        const friendlyError =
          res.status === 401
            ? 'Your session needs to be refreshed. Please reload or sign in again to continue chatting with XIRA.'
            : res.status === 429
              ? data?.error || 'Rate limit reached. Please wait a few seconds before sending another message.'
              : res.status === 504
                ? 'XIRA took longer than expected on this request. Please retry with a shorter question.'
                : data?.error || `XIRA returned HTTP ${res.status}. Please retry.`;
        appendMessage(conv.id, {
          id: `a_${Date.now().toString(36)}`,
          role: 'assistant',
          content: friendlyError,
          createdAt: Date.now(),
          error: true,
        });
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';
        let accumulated = '';
        let finalPayload: Record<string, any> | null = null;

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const frames = sseBuffer.split('\n\n');
            sseBuffer = frames.pop() ?? '';
            for (const frame of frames) {
              const dataLine = frame
                .split('\n')
                .find((l) => l.startsWith('data:'));
              if (!dataLine) continue;
              const rawJson = dataLine.slice(5).trim();
              if (!rawJson) continue;
              try {
                const evt = JSON.parse(rawJson);
                if (evt.type === 'token' && typeof evt.token === 'string') {
                  accumulated += evt.token;
                  setStreamingText(accumulated);
                } else if (evt.type === 'done') {
                  finalPayload = evt;
                }
              } catch {
                // Ignore malformed partial frame
              }
            }
          }
        } finally {
          reader.releaseLock();
        }

        const finalReply = (finalPayload?.reply || accumulated || 'No response returned.').trim();
        setStreamingText('');
        appendMessage(conv.id, {
          id: `a_${Date.now().toString(36)}`,
          role: 'assistant',
          content: finalReply,
          createdAt: Date.now(),
          provider: finalPayload?.provider,
          model: finalPayload?.model,
          mode: effectiveMode,
          citations: Array.isArray(finalPayload?.citations) ? finalPayload.citations : [],
        });
        return;
      }

      // Fallback standard JSON response
      const rawText = await res.text();
      let data: Record<string, any> = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      appendMessage(conv.id, {
        id: `a_${Date.now().toString(36)}`,
        role: 'assistant',
        content: data.reply || 'No response returned.',
        createdAt: Date.now(),
        provider: data.provider,
        model: data.model,
        mode: effectiveMode,
        citations: Array.isArray(data.citations) ? data.citations : [],
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        appendMessage(conv.id, {
          id: `a_${Date.now().toString(36)}`,
          role: 'assistant',
          content: 'Connection interrupted before XIRA finished responding. Please retry.',
          createdAt: Date.now(),
          error: true,
        });
      }
    } finally {
      abortRef.current = null;
      setStreamingText('');
      setIsSending(false);
    }
  };

  const handleRegenerate = () => {
    if (!activeConversation || isSending) return;
    const lastUser = [...activeConversation.messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSend(lastUser.content, lastUser.mode || activeConversation.mode);
    }
  };

  const handleRunExamPrep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSubject.trim() || isAnalyzingExam) return;
    setIsAnalyzingExam(true);
    setUploadError(null);
    try {
      const res = await fetch('/api/xira/workspace/exam-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institution: examInstitution.trim(),
          subjectName: examSubject.trim(),
          subjectCode: examCode.trim(),
          regulation: examRegulation.trim(),
          yearRange: examYears.trim(),
          documents: activeDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.analysis) {
        setUploadError(data?.error || 'Could not run exam paper analysis.');
        return;
      }
      setExamResult(data.analysis);
    } catch {
      setUploadError('Network error while analyzing exam papers.');
    } finally {
      setIsAnalyzingExam(false);
    }
  };

  const handleCopyMessage = async (msg: XiraWorkspaceMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const recentList = filteredConversations.slice(0, isEmbedded ? 4 : 30);

  return (
    <section
      aria-label="XIRA Educational AI Workspace"
      className={`flex flex-col overflow-hidden bg-[#FDFCF8] border border-[#E2DDD0] ${
        isEmbedded
          ? 'rounded-[20px] shadow-[0_8px_28px_rgba(20,52,38,0.08)] h-full min-h-[460px]'
          : 'rounded-[22px] shadow-sm h-[calc(100dvh-2rem)] md:h-[calc(100dvh-2.5rem)]'
      }`}
    >
      {/* Hidden file input (PDF, DOCX, TXT, PNG, JPEG) */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
        onChange={handleUploadFile}
        className="hidden"
        aria-label="Upload study document"
      />

      {/* =====================================================================
          DARK FOREST-GREEN XIRA HEADER (Matches Owner Reference)
         ===================================================================== */}
      <div className="relative shrink-0 bg-gradient-to-r from-[#133A2C] via-[#154534] to-[#113326] text-white px-4 py-3 flex items-center justify-between gap-2 overflow-hidden">
        {/* Subtle botanical leaf texture accent */}
        <div
          className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full bg-emerald-400/10 blur-xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          {!isEmbedded && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className="md:hidden w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              aria-label="Toggle conversation sidebar"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          )}
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6D5DF6] to-[#4A3FD8] flex items-center justify-center shadow-[0_0_16px_rgba(124,108,255,0.45)] shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="font-sans text-[15px] font-bold tracking-tight leading-tight text-white">
              XIRA
            </h2>
            <p className="font-sans text-[11px] text-emerald-100/80 leading-tight truncate">
              Your Personal Learning AI
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-1.5">
          {isEmbedded ? (
            <Link
              href="/xira"
              title="Expand XIRA to full screen"
              aria-label="Expand XIRA to full screen"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <Link
              href="/home"
              title="Back to Home dashboard"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setShowIntelligenceModal(true)}
            title="Learning Intelligence (Digital Twin, Verifier, FSRS, Curriculum)"
            aria-label="Open Learning Intelligence Hub"
            data-testid="open-intelligence-hub-btn"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <Brain className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            title="XIRA Settings"
            aria-label="XIRA Settings"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
              showSettings
                ? 'bg-white text-[#14543D] border-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Settings Drawer (Inline, non-overlapping) */}
      {showSettings && (
        <div className="shrink-0 bg-[#F4F2EA] border-b border-[#E2DDD0] px-3.5 py-2.5 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#142033]">XIRA Preferences & Privacy</span>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-slate-500 hover:text-slate-800"
              aria-label="Close settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-slate-700">
              <span>Language:</span>
              <select
                value={state.settings.language}
                onChange={(e) =>
                  updateSettings({ language: e.target.value as 'english' | 'tanglish' | 'tamil' })
                }
                className="rounded-md border border-[#D8D3C5] bg-white px-2 py-0.5 text-xs text-[#142033]"
              >
                <option value="english">English</option>
                <option value="tanglish">Tanglish</option>
                <option value="tamil">Tamil</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-slate-700">
              <span>Style:</span>
              <select
                value={state.settings.responseStyle}
                onChange={(e) =>
                  updateSettings({
                    responseStyle: e.target.value as 'concise' | 'detailed' | 'exam_focused',
                  })
                }
                className="rounded-md border border-[#D8D3C5] bg-white px-2 py-0.5 text-xs text-[#142033]"
              >
                <option value="concise">Concise</option>
                <option value="detailed">Detailed</option>
                <option value="exam_focused">Exam-Focused</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.allowExternalDocumentAnalysis}
                onChange={(e) =>
                  updateSettings({ allowExternalDocumentAnalysis: e.target.checked })
                }
                className="accent-[#14543D]"
              />
              <span>Allow sending uploaded document excerpts to AI providers</span>
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            XIRA is XPEDITION&apos;s educational AI assistant powered by configured free-tier AI providers (Groq primary, Gemini fallback).
          </p>
        </div>
      )}

      {/* =====================================================================
          MAIN TWO-PANE BODY: LEFT MINI-NAV + RIGHT CONVERSATION / WORKSPACE
         ===================================================================== */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Left Navigation Column (Always visible on desktop; drawer on mobile fullscreen) */}
        <aside
          className={`${
            isEmbedded
              ? 'hidden sm:flex w-[112px] xl:w-[132px]'
              : `${mobileDrawerOpen ? 'flex absolute inset-y-0 left-0 z-20 shadow-xl' : 'hidden md:flex'} w-[240px] lg:w-[260px]`
          } shrink-0 flex-col bg-[#FAF8F2] border-r border-[#EAE5D9] p-2 gap-1.5 overflow-y-auto`}
        >
          <button
            type="button"
            onClick={() => handleNewChat('chat')}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white font-sans text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>New Chat</span>
          </button>

          {!isEmbedded && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-[#E5E0D5] text-xs text-[#142033] placeholder:text-slate-400 focus:outline-none focus:border-[#14543D]"
              />
            </div>
          )}

          {/* Mode Tabs */}
          <nav className="space-y-0.5" aria-label="XIRA sections">
            {(
              [
                { id: 'chats', label: 'Chats', icon: MessageSquare, mode: 'chat' as XiraWorkspaceMode },
                { id: 'history', label: 'History', icon: History, mode: 'chat' as XiraWorkspaceMode },
                { id: 'pinned', label: 'Pinned', icon: Pin, mode: 'chat' as XiraWorkspaceMode },
                { id: 'research', label: 'Research', icon: Layers, mode: 'research' as XiraWorkspaceMode },
                ...(!isEmbedded
                  ? [{ id: 'exam_prep', label: 'Exam Prep (PYQ)', icon: GraduationCap, mode: 'exam_prep' as XiraWorkspaceMode }]
                  : []),
              ] as Array<{ id: SidebarTab; label: string; icon: any; mode: XiraWorkspaceMode }>
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setComposerMode(tab.mode);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E3ECE5] text-[#14543D] font-semibold'
                      : 'text-[#142033]/80 hover:bg-[#EFECE3]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Recent Chats List */}
          <div className="pt-1.5 border-t border-[#EAE5D9] flex-1 min-h-0 flex flex-col">
            <div className="px-1.5 pb-1 flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-bold text-[#142033]/75 tracking-tight">
                {activeTab === 'pinned' ? 'Pinned Chats' : 'Recent Chats'}
              </span>
              {state.conversations.length > 0 && (
                <button
                  type="button"
                  data-testid="xira-delete-all-trigger"
                  onClick={() => setConfirmDeleteAll(true)}
                  title="Delete all conversations"
                  aria-label="Delete all conversations"
                  className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {confirmDeleteAll && (
              <div
                data-testid="xira-delete-all-confirm"
                className="mx-1 mb-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200 text-[10.5px] space-y-1.5"
              >
                <p className="font-bold text-rose-800">Delete all chats? Uploaded documents stay safe.</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="xira-delete-all-confirm-btn"
                    onClick={() => {
                      deleteAllConversations();
                      setConfirmDeleteAll(false);
                      setOpenMenuConvId(null);
                    }}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {recentList.length === 0 ? (
              <p className="px-1.5 text-[11px] text-slate-400 leading-snug">
                {activeTab === 'pinned'
                  ? 'No pinned conversations yet.'
                  : 'Your saved chats will appear here.'}
              </p>
            ) : (
              <div className="space-y-0.5 overflow-y-auto flex-1 pr-0.5">
                {recentList.map((conv) => {
                  const isCurrent = conv.id === activeConversation?.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group rounded-lg px-1.5 py-1 text-[11px] flex items-center justify-between gap-1 transition-colors ${
                        isCurrent
                          ? 'bg-[#E3ECE5]/80 text-[#14543D] font-semibold'
                          : 'text-slate-600 hover:bg-[#EFECE3]'
                      }`}
                    >
                      {renamingId === conv.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            renameConversation(conv.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="flex-1 flex items-center gap-1"
                        >
                          <input
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            autoFocus
                            onBlur={() => {
                              renameConversation(conv.id, renameDraft);
                              setRenamingId(null);
                            }}
                            className="w-full px-1 py-0.5 bg-white border border-[#14543D] rounded text-[11px]"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            selectConversation(conv.id);
                            setComposerMode(conv.mode);
                            if (activeTab === 'exam_prep') setActiveTab('chats');
                            setMobileDrawerOpen(false);
                          }}
                          className="flex-1 min-w-0 text-left truncate cursor-pointer"
                          title={conv.title}
                        >
                          {conv.pinned ? '📌 ' : ''}
                          {conv.title}
                        </button>
                      )}

                      {renamingId !== conv.id && (
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            data-testid={`xira-conv-menu-btn-${conv.id}`}
                            aria-label={`Conversation options for ${conv.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuConvId((prev) => (prev === conv.id ? null : conv.id));
                            }}
                            className="p-0.5 rounded hover:bg-black/5 text-slate-500 hover:text-[#14543D] cursor-pointer"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {openMenuConvId === conv.id && (
                            <div
                              role="menu"
                              data-testid="xira-conv-menu"
                              className="absolute right-0 top-6 z-40 w-32 rounded-xl xp-glass-elevated py-1 text-[11px] font-semibold text-[#142033]"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setRenamingId(conv.id);
                                  setRenameDraft(conv.title);
                                  setOpenMenuConvId(null);
                                }}
                                className="w-full px-2.5 py-1.5 text-left hover:bg-[#E3ECE5]/70 flex items-center gap-1.5 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" /> Rename
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  togglePinConversation(conv.id);
                                  setOpenMenuConvId(null);
                                }}
                                className="w-full px-2.5 py-1.5 text-left hover:bg-[#E3ECE5]/70 flex items-center gap-1.5 cursor-pointer"
                              >
                                <Pin className="w-3 h-3" /> {conv.pinned ? 'Unpin' : 'Pin'}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  deleteConversation(conv.id);
                                  setOpenMenuConvId(null);
                                }}
                                className="w-full px-2.5 py-1.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {isEmbedded && (
              <Link
                href="/xira"
                className="mt-2 pt-1.5 border-t border-[#EAE5D9] px-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#14543D] hover:underline"
              >
                <span>See All History</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </aside>

        {/* Delete confirmation modal */}
        {confirmDeleteId && (
          <div className="absolute inset-0 z-30 bg-black/25 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-[#E5E0D5] shadow-xl p-4 max-w-xs w-full space-y-3">
              <h3 className="text-sm font-bold text-[#142033]">Delete conversation?</h3>
              <p className="text-xs text-slate-600">
                This permanently removes the conversation from your XIRA history.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F4F2EA] text-slate-700 hover:bg-[#EAE5D9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteConversation(confirmDeleteId);
                    setConfirmDeleteId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right Main Conversation / Exam Prep Canvas */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#FDFCF8]">
          {/* Attached Document Chips Bar */}
          {activeDocs.length > 0 && (
            <div className="shrink-0 px-3 py-1.5 bg-[#F4F2EA] border-b border-[#EAE5D9] flex items-center gap-1.5 flex-wrap">
              {activeDocs.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-[#DDD7C8] text-[11px] text-[#142033]"
                >
                  <FileText className="w-3 h-3 text-[#14543D]" />
                  <span className="truncate max-w-[140px] font-medium">{doc.fileName}</span>
                  <span className="text-[10px] text-slate-400">({doc.pageCount}p)</span>
                  <button
                    type="button"
                    onClick={() => removeDocument(doc.id)}
                    aria-label={`Remove ${doc.fileName}`}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {!isEmbedded && (
                <div className="flex items-center gap-1 ml-auto">
                  {['Summarize', 'Notes', 'Flashcards', 'Q&A'].map((action) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() =>
                        handleSend(
                          `Generate ${action.toLowerCase()} with page references from my attached study document(s).`,
                          'document'
                        )
                      }
                      className="px-2 py-0.5 rounded-md bg-[#E3ECE5] hover:bg-[#14543D] text-[#14543D] hover:text-white text-[10.5px] font-semibold transition-colors"
                    >
                      {action}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Upload Warning / Error Banner */}
          {uploadError && (
            <div className="shrink-0 px-3 py-1.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-[11px] text-amber-900">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                <span className="truncate">{uploadError}</span>
              </div>
              <button type="button" onClick={() => setUploadError(null)} aria-label="Dismiss notice">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3">
            {activeTab === 'exam_prep' && !isEmbedded ? (
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="bg-white rounded-2xl border border-[#E5E0D5] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base text-[#142033]">
                        Previous-Year Question Paper (PYQ) Intelligence
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Upload past question papers (PDF, DOCX, TXT) and enter your course details to extract actual questions, recurring topics, revision notes, and a model practice paper.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E3ECE5] hover:bg-[#14543D] text-[#14543D] hover:text-white text-xs font-semibold transition-colors"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      Upload Papers
                    </button>
                  </div>

                  <form onSubmit={handleRunExamPrep} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      value={examInstitution}
                      onChange={(e) => setExamInstitution(e.target.value)}
                      placeholder="University / Institution (e.g. Anna University)"
                      className="px-3 py-2 rounded-xl border border-[#E2DDD0] bg-[#FAF8F2] text-xs text-[#142033]"
                    />
                    <input
                      required
                      value={examSubject}
                      onChange={(e) => setExamSubject(e.target.value)}
                      placeholder="Subject Name * (e.g. Artificial Intelligence)"
                      className="px-3 py-2 rounded-xl border border-[#E2DDD0] bg-[#FAF8F2] text-xs text-[#142033]"
                    />
                    <input
                      value={examCode}
                      onChange={(e) => setExamCode(e.target.value)}
                      placeholder="Subject Code (e.g. CS3491)"
                      className="px-3 py-2 rounded-xl border border-[#E2DDD0] bg-[#FAF8F2] text-xs text-[#142033]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={examRegulation}
                        onChange={(e) => setExamRegulation(e.target.value)}
                        placeholder="Regulation (e.g. R2021)"
                        className="px-3 py-2 rounded-xl border border-[#E2DDD0] bg-[#FAF8F2] text-xs text-[#142033]"
                      />
                      <input
                        value={examYears}
                        onChange={(e) => setExamYears(e.target.value)}
                        placeholder="Years (e.g. 2021-2025)"
                        className="px-3 py-2 rounded-xl border border-[#E2DDD0] bg-[#FAF8F2] text-xs text-[#142033]"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        Attached papers: <strong>{activeDocs.length}</strong>
                      </span>
                      <button
                        type="submit"
                        disabled={isAnalyzingExam || !examSubject.trim()}
                        className="px-4 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                      >
                        {isAnalyzingExam ? 'Analyzing Papers...' : 'Analyze & Generate Prep Pack'}
                      </button>
                    </div>
                  </form>
                </div>

                {examResult && (
                  <div className="bg-white rounded-2xl border border-[#E5E0D5] p-4 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-[10.5px] font-bold">
                          Exam Prep Analysis
                        </span>
                        <h4 className="font-bold text-sm text-[#142033] mt-1">
                          {examResult.subjectName}
                          {examResult.subjectCode ? ` (${examResult.subjectCode})` : ''}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">{examResult.coverageNotice}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          exportXiraMarkdownToPdf({
                            title: `${examResult.subjectName} — Exam Prep Pack`,
                            subtitle: examResult.coverageNotice,
                            markdown: `${examResult.revisionNotesMarkdown}\n\n${examResult.modelPaperMarkdown}`,
                            citations: examResult.verifiedPublicRefs,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold hover:bg-[#104431]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export PDF
                      </button>
                    </div>

                    {examResult.actualQuestions.length > 0 && (
                      <div className="space-y-1.5">
                        <h5 className="text-xs font-bold text-[#14543D] uppercase tracking-wider">
                          Actual Extracted Previous-Year Questions ({examResult.actualQuestions.length})
                        </h5>
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {examResult.actualQuestions.slice(0, 12).map((q) => (
                            <div key={q.id} className="p-2 rounded-lg bg-[#FAF8F2] border border-[#EAE5D9] text-xs">
                              <div className="font-medium text-[#142033]">{q.text}</div>
                              <div className="text-[10.5px] text-slate-500 mt-0.5">
                                {q.unit} · Source: {q.sourceLabel}
                                {q.year ? ` (${q.year})` : ''}
                                {q.marks ? ` · ${q.marks} Marks` : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <XiraRichMarkdown
                      content={`${examResult.revisionNotesMarkdown}\n\n${examResult.modelPaperMarkdown}`}
                      citations={examResult.verifiedPublicRefs}
                    />
                  </div>
                )}
              </div>
            ) : !activeConversation || activeConversation.messages.length === 0 ? (
              /* ==============================================================
                 WELCOME EMPTY STATE (Matches Owner-Approved Reference Closely)
                 ============================================================== */
              <div className="h-full flex flex-col items-center justify-center text-center px-1 py-2">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#D8EDE0] to-[#E9F5EE] border border-[#CBE3D4] flex items-center justify-center shadow-[0_4px_14px_rgba(20,84,61,0.12)] mb-2.5">
                  <Sparkles className="w-5 h-5 text-[#14543D]" />
                </div>
                <h3 className="font-sans text-[17px] font-bold text-[#142033] tracking-tight">
                  Hi! I&apos;m XIRA ✨
                </h3>
                <p className="font-sans text-[11.5px] text-slate-600 mt-1 max-w-[260px] leading-snug">
                  Ask me anything, learn concepts, solve doubts, research topics, or get a study plan.
                </p>

                {/* 2x3 Starter Action Grid */}
                <div className="w-full max-w-[360px] grid grid-cols-2 gap-1.5 xl:gap-2 mt-3.5">
                  {STARTER_ACTIONS.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => handleSend(action.prompt, action.mode)}
                        className="flex items-center gap-1.5 px-2 py-2 rounded-xl bg-white hover:bg-[#F3F7F4] border border-[#E5E0D5] hover:border-[#14543D]/40 text-left shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all cursor-pointer"
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${action.iconColor}`} />
                        <span className="font-sans text-[11px] font-medium text-[#142033] leading-tight">
                          {action.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* ==============================================================
                 ACTIVE MULTI-TURN CONVERSATION STREAM
                 ============================================================== */
              <div className="space-y-3">
                {activeConversation.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3 py-2 ${
                        msg.role === 'user'
                          ? 'bg-[#14543D] text-white text-xs leading-relaxed rounded-br-md'
                          : 'bg-white border border-[#E5E0D5] text-[#142033] rounded-bl-md shadow-[0_1px_4px_rgba(0,0,0,0.03)]'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <div>
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                          {msg.documentNames && msg.documentNames.length > 0 && (
                            <div className="mt-1 text-[10px] text-emerald-100/90">
                              📎 {msg.documentNames.join(', ')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <XiraRichMarkdown
                          content={msg.content}
                          citations={msg.citations}
                          compact={isEmbedded}
                        />
                      )}
                    </div>

                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-2 mt-1 px-1 text-[10.5px] text-slate-400">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="inline-flex items-center gap-0.5 hover:text-[#14543D]"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="inline-flex items-center gap-0.5 hover:text-[#14543D]"
                          title="Regenerate response"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            exportXiraMarkdownToPdf({
                              title: activeConversation.title || 'XIRA Study Notes',
                              markdown: msg.content,
                              citations: msg.citations,
                            })
                          }
                          className="inline-flex items-center gap-0.5 hover:text-[#14543D]"
                          title="Export as PDF"
                        >
                          <Download className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {isSending && streamingText ? (
                  <div className="flex flex-col items-start">
                    <div className="max-w-[92%] rounded-2xl rounded-bl-md px-3 py-2 bg-white border border-[#E5E0D5] text-[#142033] shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
                      <XiraRichMarkdown content={streamingText} compact={isEmbedded} />
                      <span
                        className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-[#14543D] animate-pulse rounded-xs"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                ) : isSending ? (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F4F2EA] border border-[#E5E0D5] w-fit text-xs text-[#14543D]">
                    <span className="w-2 h-2 rounded-full bg-[#14543D] animate-bounce" />
                    <span className="font-medium">
                      {composerMode === 'research'
                        ? 'XIRA is searching verified academic sources…'
                        : 'XIRA is thinking…'}
                    </span>
                  </div>
                ) : null}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* =================================================================
              BOTTOM MESSAGE COMPOSER BAR (Matches Owner Reference)
             ================================================================= */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="shrink-0 p-2.5 bg-[#FAF8F2] border-t border-[#EAE5D9] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              title="Attach PDF, DOCX, TXT, PNG, or JPEG"
              aria-label="Attach study document"
              className="w-8 h-8 rounded-full hover:bg-[#EAE5D9] flex items-center justify-center text-slate-600 hover:text-[#14543D] transition-colors shrink-0 cursor-pointer"
            >
              <Paperclip className={`w-4 h-4 ${isUploading ? 'animate-spin text-[#14543D]' : ''}`} />
            </button>

            <input
              ref={activeInputRef as React.RefObject<HTMLInputElement>}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                composerMode === 'research'
                  ? 'Research any topic with verified sources...'
                  : 'Ask XIRA anything...'
              }
              className="flex-1 min-w-0 h-9 px-3 rounded-full bg-white border border-[#E2DDD0] text-xs sm:text-[13px] text-[#142033] placeholder:text-slate-400 focus:outline-none focus:border-[#14543D] focus:ring-1 focus:ring-[#14543D]/30"
            />

            {isSending ? (
              <button
                type="button"
                onClick={handleStopGeneration}
                aria-label="Stop generation"
                title="Stop generation"
                className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shrink-0 shadow-sm transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message to XIRA"
                title="Send message"
                className="w-9 h-9 rounded-full bg-[#14543D] hover:bg-[#104431] disabled:opacity-45 text-white flex items-center justify-center shrink-0 shadow-sm transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      </div>
      <XiraLearningIntelligenceModal
        isOpen={showIntelligenceModal}
        onClose={() => setShowIntelligenceModal(false)}
      />
    </section>
  );
};
