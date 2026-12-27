-- ==============================================================================
-- XPEDITION Phase 4B.1 — XIRA Educational AI Workspace Persistence (Migration 010)
-- ==============================================================================
-- Additive migration introducing owner-scoped XIRA conversations, messages,
-- uploaded educational documents, document chunks, verified research sources,
-- and generated study artifacts.
--
-- Security invariants:
--   1. Every table is strictly scoped to auth.uid() = user_id via RLS.
--   2. Zero anonymous access; zero client-side service-role requirements.
--   3. ON DELETE CASCADE ensures account deletion removes all personal XIRA data.
--   4. Safe to apply additively without altering existing Phases 0-4A tables.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. XIRA Conversations
CREATE TABLE IF NOT EXISTS public.xira_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Chat',
  mode TEXT NOT NULL DEFAULT 'chat' CHECK (mode IN ('chat', 'research', 'document', 'exam_prep')),
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  summary TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_conversations_user_updated
  ON public.xira_conversations (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_xira_conversations_user_pinned
  ON public.xira_conversations (user_id, pinned) WHERE pinned = TRUE;

-- 2. XIRA Messages
CREATE TABLE IF NOT EXISTS public.xira_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.xira_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  provider TEXT,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  document_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  artifacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  token_estimate INTEGER NOT NULL DEFAULT 0 CHECK (token_estimate >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_messages_conv_created
  ON public.xira_messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_xira_messages_user
  ON public.xira_messages (user_id, created_at DESC);

-- 3. XIRA Uploaded Documents (Private metadata; binaries stored in private bucket or ephemeral memory)
CREATE TABLE IF NOT EXISTS public.xira_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.xira_conversations(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 8388608),
  page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 0 AND page_count <= 120),
  extraction_status TEXT NOT NULL DEFAULT 'ready' CHECK (extraction_status IN ('ready', 'partial', 'failed')),
  storage_path TEXT,
  sha256 TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_documents_user_created
  ON public.xira_documents (user_id, created_at DESC);

-- 4. XIRA Document Chunks (Page-aware retrieval units)
CREATE TABLE IF NOT EXISTS public.xira_document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.xira_documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  page_number INTEGER NOT NULL DEFAULT 1 CHECK (page_number >= 1),
  content TEXT NOT NULL,
  token_estimate INTEGER NOT NULL DEFAULT 0 CHECK (token_estimate >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_xira_doc_chunks_doc_idx
  ON public.xira_document_chunks (document_id, chunk_index ASC);

-- 5. XIRA Research Sources (Verified clickable citations)
CREATE TABLE IF NOT EXISTS public.xira_research_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.xira_conversations(id) ON DELETE CASCADE,
  message_id UUID REFERENCES public.xira_messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  provider TEXT NOT NULL,
  published_at TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified_live' CHECK (verification_status IN ('verified_live', 'uploaded_document', 'unverified')),
  snippet TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_research_sources_conv
  ON public.xira_research_sources (conversation_id, created_at DESC);

-- 6. XIRA Generated Educational Artifacts (Notes, Flashcards, Exam Papers)
CREATE TABLE IF NOT EXISTS public.xira_generated_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.xira_conversations(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('summary', 'notes', 'flashcards', 'qa', 'exam_analysis', 'model_paper', 'revision_notes')),
  title TEXT NOT NULL,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_artifacts_user_created
  ON public.xira_generated_artifacts (user_id, created_at DESC);

-- ==============================================================================
-- Row Level Security (Strict Authenticated Owner Isolation)
-- ==============================================================================

ALTER TABLE public.xira_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_research_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_generated_artifacts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'xira_conversations',
    'xira_messages',
    'xira_documents',
    'xira_document_chunks',
    'xira_research_sources',
    'xira_generated_artifacts'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_select ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_insert ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_update ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_delete ON public.%I', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY %I_owner_select ON public.%I FOR SELECT TO authenticated USING (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_update ON public.%I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_delete ON public.%I FOR DELETE TO authenticated USING (auth.uid() = user_id)',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Automatically bump conversation updated_at when a message is inserted
CREATE OR REPLACE FUNCTION public.xp_touch_xira_conversation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  UPDATE public.xira_conversations
  SET updated_at = NOW()
  WHERE id = NEW.conversation_id AND user_id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_xira_messages_touch_conv ON public.xira_messages;
CREATE TRIGGER trg_xira_messages_touch_conv
  AFTER INSERT ON public.xira_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.xp_touch_xira_conversation();
