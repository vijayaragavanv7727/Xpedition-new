'use client';

/**
 * XPEDITION Phase 4B.4 — Centralized Mirror-Glass UI Primitives
 *
 * Five standardized surface variants:
 *   - clear:    decorative & low-content areas
 *   - frosted:  standard cards and panels
 *   - dense:    text-heavy & educational content (high readability)
 *   - elevated: modals, dialogs, dropdowns & floating menus
 *   - solid:    opaque accessible fallback / heavy 3D overlays
 */

import React from 'react';

export type GlassVariant = 'clear' | 'frosted' | 'dense' | 'elevated' | 'solid' | 'nav' | 'world-hud';

const VARIANT_CLASS: Record<GlassVariant, string> = {
  clear: 'xp-glass-clear',
  frosted: 'xp-glass-frosted',
  dense: 'xp-glass-dense',
  elevated: 'xp-glass-elevated',
  solid: 'xp-glass-solid',
  nav: 'xp-glass-nav',
  'world-hud': 'xp-glass-world-hud',
};

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  interactive?: boolean;
  as?: 'div' | 'section' | 'aside' | 'header' | 'nav' | 'article';
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  variant = 'frosted',
  interactive = false,
  as: Tag = 'div',
  className = '',
  children,
  ...rest
}) => {
  return (
    <Tag
      className={`${VARIANT_CLASS[variant]} ${interactive ? 'xp-glass-interactive' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export const GlassCard: React.FC<GlassSurfaceProps> = ({
  variant = 'frosted',
  className = '',
  ...rest
}) => <GlassSurface variant={variant} className={`rounded-2xl ${className}`} {...rest} />;

export const GlassToolbar: React.FC<GlassSurfaceProps> = ({
  variant = 'nav',
  className = '',
  ...rest
}) => <GlassSurface variant={variant} className={`rounded-2xl ${className}`} {...rest} />;

export const GlassDropdown: React.FC<GlassSurfaceProps> = ({
  variant = 'elevated',
  className = '',
  ...rest
}) => <GlassSurface variant={variant} className={`rounded-2xl ${className}`} {...rest} />;

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'glass' | 'primary';
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'glass',
  className = '',
  children,
  ...rest
}) => {
  const base =
    variant === 'primary'
      ? 'bg-[#14543D] hover:bg-[#0F4330] text-white shadow-[0_6px_18px_-4px_rgba(20,84,61,0.42)]'
      : 'xp-glass-btn text-[#142033]';
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D]/40 disabled:opacity-50 ${base} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
};
