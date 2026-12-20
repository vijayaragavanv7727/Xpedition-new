/**
 * XPEDITION Phase 1 — Extensible Visual Provider Registry (Phase 2 Ready)
 *
 * Registers the zero-cost client-side programmatic SVG/React provider as the
 * authoritative Phase 1 visual engine while preserving clean extension points
 * for Wikimedia Commons OER media and optional local ComfyUI in Phase 2.
 */

import type { ProgrammaticVisualKind, VisualProviderCapability } from './types';
import { SUPPORTED_VISUAL_KINDS } from './visualSpecValidator';

export class ProgrammaticSvgVisualProvider implements VisualProviderCapability {
  readonly id = 'programmatic_svg';
  readonly tier = 'programmatic' as const;
  readonly costModel = 'free_local_client' as const;

  supportsKind(kind: ProgrammaticVisualKind): boolean {
    return SUPPORTED_VISUAL_KINDS.has(kind);
  }

  isAvailable(): boolean {
    return true;
  }
}

export class VisualProviderRegistry {
  private providers = new Map<string, VisualProviderCapability>();

  constructor() {
    this.register(new ProgrammaticSvgVisualProvider());
  }

  register(provider: VisualProviderCapability) {
    this.providers.set(provider.id, provider);
  }

  resolveForKind(kind: ProgrammaticVisualKind): VisualProviderCapability {
    for (const provider of Array.from(this.providers.values())) {
      if (provider.isAvailable() && provider.supportsKind(kind)) {
        return provider;
      }
    }
    return this.providers.get('programmatic_svg')!;
  }

  listProviders(): Array<{ id: string; tier: string; costModel: string; available: boolean }> {
    return Array.from(this.providers.values()).map((p) => ({
      id: p.id,
      tier: p.tier,
      costModel: p.costModel,
      available: p.isAvailable(),
    }));
  }
}

export const defaultVisualProviderRegistry = new VisualProviderRegistry();
