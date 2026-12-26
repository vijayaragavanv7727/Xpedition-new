/**
 * XPEDITION Phase 4A.6 — Day-Night Cycle, Weather & Original Web Audio Tests
 */

import assert from 'node:assert/strict';
import { GRAPHICS_PRESETS } from '../lib/world3d/config';
import { resolveEnvironmentLighting } from '../lib/world3d/environment';
import {
  DEFAULT_AUDIO_PREFERENCES,
  WorldAudioEngine,
  normalizeAudioPreferences,
} from '../lib/world3d/audio';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS [${passed}] ${name}`);
}

console.log('=== XPEDITION Phase 4A.6 — Day-Night, Weather & Audio Tests ===');

check('1. Daytime clear profile preserves exact owner-approved c1f67b1 lighting', () => {
  const day = resolveEnvironmentLighting('day', 'clear', GRAPHICS_PRESETS.high);
  assert.equal(day.sunIntensity, 2.45);
  assert.equal(day.sunColor, '#ffdfa8');
  assert.equal(day.nightGlowFactor, 0);
  assert.equal(day.rainDropCount, 0);
  assert.equal(day.showStars, false);
});

check('2. Morning, Evening & Night smoothly adjust window illumination and stars', () => {
  const morning = resolveEnvironmentLighting('morning', 'clear', GRAPHICS_PRESETS.medium);
  const evening = resolveEnvironmentLighting('evening', 'clear', GRAPHICS_PRESETS.medium);
  const night = resolveEnvironmentLighting('night', 'clear', GRAPHICS_PRESETS.medium);
  assert.ok(morning.nightGlowFactor < evening.nightGlowFactor);
  assert.equal(night.nightGlowFactor, 1.0);
  assert.equal(night.showStars, true);
  assert.ok(night.sunIntensity < morning.sunIntensity);
});

check('3. Rain weather scales drop count cleanly from LOW to ULTRA and hides stars', () => {
  const lowRain = resolveEnvironmentLighting('day', 'rain', GRAPHICS_PRESETS.low);
  const ultraRain = resolveEnvironmentLighting('day', 'rain', GRAPHICS_PRESETS.ultra);
  const nightRain = resolveEnvironmentLighting('night', 'rain', GRAPHICS_PRESETS.high);
  assert.ok(lowRain.rainDropCount > 0 && ultraRain.rainDropCount > lowRain.rainDropCount * 3);
  assert.equal(nightRain.showStars, false);
});

check('4. Audio preference normalization clamps safely & WorldAudioEngine is SSR/headless safe', () => {
  const prefs = normalizeAudioPreferences({
    masterVolume: 2.5,
    musicVolume: -0.4,
    effectsVolume: 0.8,
    ambientVolume: Number.NaN,
    muted: true,
  });
  assert.equal(prefs.masterVolume, 1);
  assert.equal(prefs.musicVolume, 0);
  assert.equal(prefs.effectsVolume, 0.8);
  assert.equal(prefs.ambientVolume, 0.5);
  assert.equal(prefs.muted, true);

  const engine = new WorldAudioEngine(DEFAULT_AUDIO_PREFERENCES);
  assert.equal(engine.unlock(), false); // No window in Node
  engine.setEnvironment('night', 'rain');
  engine.playUpgradeSfx();
  engine.playLevelUpSfx();
  engine.dispose();
});

console.log(`\nPASS: All ${passed} Phase 4A.6 environment & audio checks passed.`);
