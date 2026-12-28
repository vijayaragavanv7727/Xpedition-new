'use client';

/**
 * XPEDITION Phase 4B.1 — Unified Client-Side XIRA Workspace Store
 *
 * Single source of truth shared between:
 *   - The embedded Home page XIRA workspace
 *   - The full-screen /xira workspace
 *
 * Scoped strictly per authenticated user ID (`xpedition_xira_workspace_v1:<uid>`).
 * Emits cross-component sync events so expanding Home XIRA -> /xira preserves
 * the exact active conversation, messages, documents, pinned items, and settings.
 */

import { useState, useEffect, useCallback } from 'react';
import type {
  XiraConversation,
  XiraDocumentRecord,
  XiraWorkspaceMessage,
  XiraWorkspaceMode,
  XiraWorkspaceSettings,
  XiraWorkspaceState,
} from './types';

const STORAGE_PREFIX = 'xpedition_xira_workspace_v1:';
const SYNC_EVENT = 'xpedition:xira-workspace-sync';

const DEFAULT_SETTINGS: XiraWorkspaceSettings = {
  language: 'english',
  responseStyle: 'concise',
  allowExternalDocumentAnalysis: true,
};

function createEmptyState(ownerId: string): XiraWorkspaceState {
  return {
    ownerId,
    activeConversationId: null,
    conversations: [],
    documents: [],
    settings: { ...DEFAULT_SETTINGS },
    updatedAt: Date.now(),
  };
}

function storageKey(ownerId: string): string {
  return `${STORAGE_PREFIX}${ownerId || 'anonymous'}`;
}

export function loadXiraWorkspaceState(ownerId: string): XiraWorkspaceState {
  if (typeof window === 'undefined' || !ownerId) {
    return createEmptyState(ownerId || 'anonymous');
  }
  try {
    const raw = window.localStorage.getItem(storageKey(ownerId));
    if (!raw) return createEmptyState(ownerId);
    const parsed = JSON.parse(raw) as Partial<XiraWorkspaceState>;
    if (parsed.ownerId && parsed.ownerId !== ownerId) {
      return createEmptyState(ownerId);
    }
    return {
      ownerId,
      activeConversationId: parsed.activeConversationId ?? null,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      updatedAt: parsed.updatedAt || Date.now(),
    };
  } catch {
    return createEmptyState(ownerId);
  }
}

export function saveXiraWorkspaceState(state: XiraWorkspaceState): void {
  if (typeof window === 'undefined' || !state.ownerId) return;
  try {
    const next = { ...state, updatedAt: Date.now() };
    window.localStorage.setItem(storageKey(state.ownerId), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { ownerId: state.ownerId } }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearXiraWorkspaceState(ownerId: string): void {
  if (typeof window === 'undefined' || !ownerId) return;
  try {
    window.localStorage.removeItem(storageKey(ownerId));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { ownerId } }));
  } catch {
    // Ignore
  }
}

export function deriveConversationTitle(firstMessage: string): string {
  const clean = (firstMessage || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'New Chat';
  return clean.length > 42 ? `${clean.slice(0, 40).trim()}…` : clean;
}

export function useXiraWorkspace(ownerId: string) {
  const safeOwner = ownerId || 'local-session';
  const [state, setState] = useState<XiraWorkspaceState>(() => loadXiraWorkspaceState(safeOwner));

  useEffect(() => {
    setState(loadXiraWorkspaceState(safeOwner));
  }, [safeOwner]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = (evt: Event) => {
      const detail = (evt as CustomEvent<{ ownerId?: string }>).detail;
      if (!detail?.ownerId || detail.ownerId === safeOwner) {
        setState(loadXiraWorkspaceState(safeOwner));
      }
    };
    const handleStorage = (evt: StorageEvent) => {
      if (evt.key === storageKey(safeOwner)) {
        setState(loadXiraWorkspaceState(safeOwner));
      }
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, [safeOwner]);

  const commit = useCallback(
    (updater: (prev: XiraWorkspaceState) => XiraWorkspaceState) => {
      setState((prev) => {
        const next = updater(prev);
        saveXiraWorkspaceState(next);
        return next;
      });
    },
    []
  );

  const activeConversation =
    state.conversations.find((c) => c.id === state.activeConversationId) || null;

  const createConversation = useCallback(
    (mode: XiraWorkspaceMode = 'chat', title = 'New Chat'): XiraConversation => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const conv: XiraConversation = {
        id,
        title,
        mode,
        pinned: false,
        messages: [],
        documentIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      commit((prev) => ({
        ...prev,
        activeConversationId: conv.id,
        conversations: [conv, ...prev.conversations].slice(0, 80),
      }));
      fetch('/api/xira/workspace/conversations', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: conv.id, title: conv.title, mode: conv.mode, pinned: false }),
      }).catch(() => {});
      return conv;
    },
    [commit]
  );

  const selectConversation = useCallback(
    (conversationId: string | null) => {
      commit((prev) => ({
        ...prev,
        activeConversationId: conversationId,
      }));
    },
    [commit]
  );

  const appendMessage = useCallback(
    (conversationId: string, message: XiraWorkspaceMessage, autoTitleFrom?: string) => {
      commit((prev) => {
        const idx = prev.conversations.findIndex((c) => c.id === conversationId);
        if (idx === -1) return prev;
        const target = prev.conversations[idx];
        const nextTitle =
          autoTitleFrom && (target.title === 'New Chat' || target.messages.length === 0)
            ? deriveConversationTitle(autoTitleFrom)
            : target.title;
        const updatedConv: XiraConversation = {
          ...target,
          title: nextTitle,
          messages: [...target.messages, message],
          updatedAt: Date.now(),
        };
        const rest = prev.conversations.filter((c) => c.id !== conversationId);
        return {
          ...prev,
          activeConversationId: conversationId,
          conversations: [updatedConv, ...rest],
        };
      });
    },
    [commit]
  );

  const updateMessage = useCallback(
    (conversationId: string, messageId: string, patch: Partial<XiraWorkspaceMessage>) => {
      commit((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            updatedAt: Date.now(),
            messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
          };
        }),
      }));
    },
    [commit]
  );

  const togglePinConversation = useCallback(
    (conversationId: string) => {
      let nextPinned = false;
      commit((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          nextPinned = !c.pinned;
          return { ...c, pinned: nextPinned };
        }),
      }));
      fetch('/api/xira/workspace/conversations', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: conversationId, pinned: nextPinned }),
      }).catch(() => {});
    },
    [commit]
  );

  const renameConversation = useCallback(
    (conversationId: string, newTitle: string) => {
      const clean = newTitle.trim().slice(0, 80);
      if (!clean) return;
      commit((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId ? { ...c, title: clean, updatedAt: Date.now() } : c
        ),
      }));
      fetch('/api/xira/workspace/conversations', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: conversationId, title: clean }),
      }).catch(() => {});
    },
    [commit]
  );

  const deleteConversation = useCallback(
    (conversationId: string) => {
      commit((prev) => {
        const remaining = prev.conversations.filter((c) => c.id !== conversationId);
        return {
          ...prev,
          conversations: remaining,
          activeConversationId:
            prev.activeConversationId === conversationId
              ? remaining[0]?.id ?? null
              : prev.activeConversationId,
        };
      });
      fetch(`/api/xira/workspace/conversations?id=${encodeURIComponent(conversationId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      }).catch(() => {});
    },
    [commit]
  );

  const deleteAllConversations = useCallback(() => {
    commit((prev) => ({
      ...prev,
      activeConversationId: null,
      conversations: [],
      // Uploaded documents are explicitly preserved when deleting conversations
    }));
    fetch('/api/xira/workspace/conversations?all=true&confirm=DELETE_ALL', {
      method: 'DELETE',
      credentials: 'same-origin',
    }).catch(() => {});
  }, [commit]);

  const addDocument = useCallback(
    (doc: XiraDocumentRecord, conversationId?: string | null) => {
      commit((prev) => ({
        ...prev,
        documents: [doc, ...prev.documents.filter((d) => d.id !== doc.id)].slice(0, 25),
        conversations: conversationId
          ? prev.conversations.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    documentIds: Array.from(new Set([...c.documentIds, doc.id])),
                    updatedAt: Date.now(),
                  }
                : c
            )
          : prev.conversations,
      }));
    },
    [commit]
  );

  const removeDocument = useCallback(
    (documentId: string) => {
      commit((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== documentId),
        conversations: prev.conversations.map((c) => ({
          ...c,
          documentIds: c.documentIds.filter((id) => id !== documentId),
        })),
      }));
    },
    [commit]
  );

  const updateSettings = useCallback(
    (patch: Partial<XiraWorkspaceSettings>) => {
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commit]
  );

  return {
    state,
    activeConversation,
    createConversation,
    selectConversation,
    appendMessage,
    updateMessage,
    togglePinConversation,
    renameConversation,
    deleteConversation,
    deleteAllConversations,
    addDocument,
    removeDocument,
    updateSettings,
  };
}
