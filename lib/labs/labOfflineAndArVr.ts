/**
 * XPEDITION Phase 7C.13, 7C.14 & 7C.15 — Graphics Optimization Presets,
 * Offline-Compatible Lab Pack Storage & AR/VR Readiness Interfaces
 *
 * Strict honesty disclosures:
 * - AR/VR metadata prepares real-world metric scale, right-handed Y-up origins,
 *   and WebXR capability detection for Phase 7D — it does NOT claim AR/VR is active.
 * - Offline lab packs run local deterministic calculations and queue progress;
 *   full native Android offline verification requires physical device airplane-mode testing.
 */

import type { LabGraphicsQuality, LabObservationRow } from './types';
import type { StorageLike } from '@/lib/offline/offlineFirstFoundation';

export interface LabGraphicsPresetSpec {
  id: LabGraphicsQuality;
  label: string;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  antialias: boolean;
  envMapIntensity: number;
  particleCount: number;
  glassTransmission: boolean;
}

export const LAB_GRAPHICS_PRESETS: Readonly<Record<LabGraphicsQuality, LabGraphicsPresetSpec>> = Object.freeze({
  low: {
    id: 'low',
    label: 'Low',
    maxDpr: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    antialias: false,
    envMapIntensity: 0.45,
    particleCount: 16,
    glassTransmission: false,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    antialias: true,
    envMapIntensity: 0.75,
    particleCount: 36,
    glassTransmission: false,
  },
  high: {
    id: 'high',
    label: 'High',
    maxDpr: 1.75,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    antialias: true,
    envMapIntensity: 1.0,
    particleCount: 64,
    glassTransmission: true,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    antialias: true,
    envMapIntensity: 1.2,
    particleCount: 96,
    glassTransmission: true,
  },
});

export function detectInitialLabGraphicsQuality(): LabGraphicsQuality {
  if (typeof window === 'undefined') return 'low';
  const cores = navigator.hardwareConcurrency || 4;
  const isMobile = /Android|iPhone|iPad|Mobile|wv\b/i.test(navigator.userAgent || '') || window.innerWidth < 768;
  if (isMobile) return 'low';
  return cores >= 8 ? 'high' : 'medium';
}

// ============================================================================
// Phase 7C.14 — Offline-Compatible Lab Pack & Observation Storage
// ============================================================================

export const LAB_OFFLINE_PREFIX = 'xp_lab_offline_v1';

export interface OfflineLabPackMetadata {
  packId: string;
  version: string;
  experimentCount: number;
  assetCount: number;
  estimatedSizeKb: number;
  integrityChecksum: string;
  downloadedAt: string;
}

function resolveStore(override?: StorageLike): StorageLike | null {
  if (override) return override;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

export function saveLabObservationsLocally(
  experimentId: string,
  rows: LabObservationRow[],
  storageOverride?: StorageLike
): boolean {
  const store = resolveStore(storageOverride);
  if (!store) return false;
  try {
    store.setItem(`${LAB_OFFLINE_PREFIX}:obs:${experimentId}`, JSON.stringify(rows.slice(-40)));
    return true;
  } catch {
    return false;
  }
}

export function loadLabObservationsLocally(
  experimentId: string,
  storageOverride?: StorageLike
): LabObservationRow[] {
  const store = resolveStore(storageOverride);
  if (!store) return [];
  try {
    const raw = store.getItem(`${LAB_OFFLINE_PREFIX}:obs:${experimentId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineLabPackRecord(
  pack: OfflineLabPackMetadata,
  storageOverride?: StorageLike
): boolean {
  const store = resolveStore(storageOverride);
  if (!store) return false;
  try {
    store.setItem(`${LAB_OFFLINE_PREFIX}:pack:${pack.packId}`, JSON.stringify(pack));
    return true;
  } catch {
    return false;
  }
}

export function verifyOfflineLabPackIntegrity(
  pack: OfflineLabPackMetadata,
  expectedChecksum: string
): boolean {
  return Boolean(pack.integrityChecksum && pack.integrityChecksum === expectedChecksum);
}

// ============================================================================
// Phase 7C.15 — AR / VR Readiness Metadata & Device Capability Detection
// ============================================================================

export interface ArVrCapabilityStatus {
  phase7cStatus: 'ar_vr_ready_assets_only_phase_7d_planned';
  coordinateSystem: 'glTF-2.0-right-handed-Y-up-meters';
  webXrApiPresent: boolean;
  webgl2Supported: boolean;
  disclosure: string;
}

export function detectArVrReadiness(): ArVrCapabilityStatus {
  const isBrowser = typeof window !== 'undefined';
  const webXrApiPresent = isBrowser && 'xr' in navigator;
  let webgl2Supported = false;
  if (isBrowser) {
    try {
      const c = document.createElement('canvas');
      webgl2Supported = Boolean(c.getContext('webgl2'));
    } catch {
      webgl2Supported = false;
    }
  }
  return {
    phase7cStatus: 'ar_vr_ready_assets_only_phase_7d_planned',
    coordinateSystem: 'glTF-2.0-right-handed-Y-up-meters',
    webXrApiPresent,
    webgl2Supported,
    disclosure:
      'All 12 GLB apparatus models are authored at real-world metric scale for Phase 7D AR/VR integration. Live AR/VR headset sessions are not yet enabled in Phase 7C.',
  };
}
