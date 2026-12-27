'use client';

/**
 * TopicSearchAutocomplete — YouTube-Style Intelligent Topic Search Dropdown (Phase 4B.2-R6)
 *
 * Features:
 *  - Instant (< 2 ms) Layer 1 local indexed + fuzzy spelling-corrected suggestions
 *  - 250 ms debounced Layer 2 dynamic suggestions (/api/search/suggest) with AbortController
 *  - Highlighted matching characters, subtle subject badges, spelling-correction notice
 *  - Private per-student recent searches on empty focus with individual remove & Clear all
 *  - Full keyboard (Up/Down/Enter/Escape/Ctrl+K), mouse, and touch interaction
 *  - Zero layout shift (floating overlay dropdown), preserves exact Learn / Class design
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Clock,
  ArrowRight,
  X,
  Sparkles,
  BookOpen,
  Trash2,
} from 'lucide-react';
import {
  searchLocalTopics,
  type TopicSuggestion,
} from '@/lib/search/topicAutocompleteEngine';
import {
  clearRecentSearches,
  loadRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from '@/lib/search/recentSearches';

interface TopicSearchAutocompleteProps {
  value: string;
  onChange: (next: string) => void;
  onSelectTopic: (conceptIdOrQuery: string, displayQuery: string) => void;
  ownerId: string;
  subjectFilter?: string | null;
  inputRef?: React.RefObject<HTMLInputElement>;
}

function renderHighlightedTitle(title: string, ranges: Array<[number, number]>) {
  if (!ranges.length) return <span>{title}</span>;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < ranges.length; i++) {
    const [start, end] = ranges[i];
    if (start > cursor) {
      parts.push(<span key={`t-${i}`}>{title.slice(cursor, start)}</span>);
    }
    parts.push(
      <mark
        key={`m-${i}`}
        className="bg-[#E3ECE5] text-[#14543D] font-extrabold rounded-[2px]"
      >
        {title.slice(start, end)}
      </mark>
    );
    cursor = end;
  }
  if (cursor < title.length) {
    parts.push(<span key="tail">{title.slice(cursor)}</span>);
  }
  return <>{parts}</>;
}

export const TopicSearchAutocomplete: React.FC<TopicSearchAutocompleteProps> = ({
  value,
  onChange,
  onSelectTopic,
  ownerId,
  subjectFilter,
  inputRef: externalInputRef,
}) => {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalInputRef || internalRef;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const [recentList, setRecentList] = useState<string[]>([]);
  const [remoteSuggestions, setRemoteSuggestions] = useState<TopicSuggestion[]>([]);
  const [isFetchingRemote, setIsFetchingRemote] = useState(false);

  // Load private per-student recent searches
  useEffect(() => {
    setRecentList(loadRecentSearches(ownerId));
  }, [ownerId]);

  // Layer 1: Instant local indexed + fuzzy suggestions (< 2 ms)
  const localSuggestions = useMemo(
    () => searchLocalTopics(value, { limit: 8, subjectFilter }),
    [value, subjectFilter]
  );

  // Layer 2: Debounced (250 ms) dynamic suggestions with AbortController cancellation
  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setRemoteSuggestions([]);
      setIsFetchingRemote(false);
      return;
    }

    // Skip remote call if local already has >= 6 strong direct matches
    const strongLocal = localSuggestions.filter((s) => s.score >= 70 && !s.isCorrection);
    if (strongLocal.length >= 6) {
      setRemoteSuggestions([]);
      setIsFetchingRemote(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsFetchingRemote(true);
      try {
        const params = new URLSearchParams({ q: trimmed });
        if (subjectFilter) params.set('subject', subjectFilter);
        const res = await fetch(`/api/search/suggest?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!controller.signal.aborted && Array.isArray(json?.suggestions)) {
          setRemoteSuggestions(json.suggestions);
        }
      } catch {
        // Ignore aborted or transient errors; Layer 1 local suggestions remain active
      } finally {
        if (!controller.signal.aborted) setIsFetchingRemote(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, subjectFilter, localSuggestions]);

  // Merge deduplicated Layer 1 + Layer 2 suggestions (cap 8)
  const mergedSuggestions = useMemo(() => {
    const out: TopicSuggestion[] = [];
    const seen = new Set<string>();
    for (const s of [...localSuggestions, ...remoteSuggestions]) {
      const key = s.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= 8) break;
    }
    return out;
  }, [localSuggestions, remoteSuggestions]);

  const trimmed = value.trim();
  const showingRecent = trimmed.length === 0 && recentList.length > 0;
  const showingSuggestions = trimmed.length > 0;

  // Total navigable items for keyboard Up/Down
  const totalItems = showingRecent
    ? recentList.length
    : showingSuggestions
      ? mergedSuggestions.length + 1 // +1 for universal dynamic search row
      : 0;

  // Reset highlight index when query changes
  useEffect(() => {
    setHighlightedIdx(-1);
  }, [value]);

  // Click-outside dismissal
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const commitSelection = useCallback(
    (conceptIdOrQuery: string, displayLabel: string) => {
      const nextRecent = saveRecentSearch(ownerId, displayLabel);
      setRecentList(nextRecent);
      onChange(displayLabel);
      setIsOpen(false);
      setHighlightedIdx(-1);
      onSelectTopic(conceptIdOrQuery, displayLabel);
    },
    [ownerId, onChange, onSelectTopic]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIdx(-1);
      return;
    }
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) {
        setHighlightedIdx((prev) => (prev + 1) % totalItems);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) {
        setHighlightedIdx((prev) => (prev <= 0 ? totalItems - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showingRecent && highlightedIdx >= 0 && highlightedIdx < recentList.length) {
        const picked = recentList[highlightedIdx];
        commitSelection(picked, picked);
        return;
      }
      if (showingSuggestions && highlightedIdx >= 0 && highlightedIdx < mergedSuggestions.length) {
        const picked = mergedSuggestions[highlightedIdx];
        commitSelection(picked.conceptId || picked.title, picked.title);
        return;
      }
      if (trimmed) {
        // If user pressed Enter directly, pick exact/top curated match if exact, else launch dynamic topic
        const exact = mergedSuggestions.find((s) => s.title.toLowerCase() === trimmed.toLowerCase());
        commitSelection(exact?.conceptId || trimmed, exact?.title || trimmed);
      }
    }
  };

  const handleRemoveRecent = (e: React.MouseEvent, item: string) => {
    e.stopPropagation();
    e.preventDefault();
    setRecentList(removeRecentSearch(ownerId, item));
  };

  const handleClearAllRecent = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setRecentList(clearRecentSearches(ownerId));
  };

  return (
    <div ref={containerRef} className="relative mt-3 max-w-[540px]" data-testid="topic-search-autocomplete">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          role="combobox"
          aria-expanded={isOpen && (showingRecent || showingSuggestions)}
          aria-controls="topic-autocomplete-listbox"
          aria-autocomplete="list"
          aria-label="Search for topics, concepts, or lessons"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search for topics, concepts, or lessons..."
          data-testid="topic-search-input"
          className="w-full h-11 pl-10 pr-20 rounded-full bg-white/98 border-2 border-[#D6D0C0] focus:border-[#14543D] text-sm text-[#142033] placeholder:text-slate-500 shadow-[0_4px_14px_rgba(20,32,51,0.08)] focus:outline-none"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setHighlightedIdx(-1);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#F2EFE7] border border-[#DDD7C8] text-[11px] font-mono text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            Ctrl K
          </kbd>
        )}
      </div>

      {/* Floating YouTube-Style Autocomplete Dropdown (Zero layout shift, compatible with mirror-glass) */}
      {isOpen && (showingRecent || showingSuggestions) && (
        <div
          id="topic-autocomplete-listbox"
          role="listbox"
          data-testid="topic-autocomplete-dropdown"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl bg-[#FDFCF8] border border-[#DCD6C7] shadow-[0_18px_44px_rgba(20,32,51,0.18)] overflow-hidden"
        >
          {/* Recent Searches (Empty Focus State) */}
          {showingRecent && (
            <div className="py-1.5">
              <div className="flex items-center justify-between px-3.5 py-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <span>Recent Searches</span>
                <button
                  type="button"
                  data-testid="clear-recent-searches"
                  onClick={handleClearAllRecent}
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#14543D] hover:underline normal-case cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear all</span>
                </button>
              </div>
              {recentList.map((item, idx) => (
                <div
                  key={item}
                  role="option"
                  aria-selected={idx === highlightedIdx}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => commitSelection(item, item)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                    idx === highlightedIdx ? 'bg-[#E3ECE5] text-[#142033]' : 'text-[#142033] hover:bg-[#F3F1E8]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate font-medium">{item}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleRemoveRecent(e, item)}
                      aria-label={`Remove ${item} from recent searches`}
                      className="p-1 rounded-full hover:bg-white/80 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <ArrowRight className="w-3.5 h-3.5 text-[#14543D]/70" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Live Suggestions (Typing State) */}
          {showingSuggestions && (
            <div className="py-1.5">
              {mergedSuggestions.map((item, idx) => {
                const active = idx === highlightedIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-testid="autocomplete-suggestion-item"
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => commitSelection(item.conceptId || item.title, item.title)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#E3ECE5] text-[#142033]' : 'text-[#142033] hover:bg-[#F3F1E8]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.source === 'catalog' ? (
                        <BookOpen className="w-4 h-4 text-[#14543D] shrink-0" />
                      ) : (
                        <Search className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {renderHighlightedTitle(item.title, item.matchRanges)}
                        </div>
                        {item.isCorrection && (
                          <div className="text-[10.5px] text-[#14543D] font-semibold">
                            Did you mean this topic?
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-[#EFECE3] text-[#14543D] text-[10.5px] font-semibold">
                        {item.subject}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#14543D]/75" />
                    </div>
                  </button>
                );
              })}

              {/* Always-available Dynamic Classroom Launch Option (for any custom or unknown topic) */}
              <button
                type="button"
                role="option"
                aria-selected={highlightedIdx === mergedSuggestions.length}
                data-testid="autocomplete-dynamic-launch"
                onMouseEnter={() => setHighlightedIdx(mergedSuggestions.length)}
                onClick={() => commitSelection(trimmed, trimmed)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left border-t border-[#EFECE3] transition-colors cursor-pointer ${
                  highlightedIdx === mergedSuggestions.length
                    ? 'bg-[#14543D] text-white'
                    : 'bg-[#FAF8F2] text-[#14543D] hover:bg-[#E3ECE5]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold truncate">
                    Learn &ldquo;{trimmed}&rdquo; in interactive classroom
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[10.5px] font-semibold">
                  {isFetchingRemote && <span className="opacity-70">Finding more…</span>}
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
