/**
 * XPEDITION World — Stage 4A.6 Day-Night Cycle & Weather Lighting Profiles
 *
 * Preserves the exact owner-approved `c1f67b1` daytime lighting as the default `'day'`
 * profile, while delivering balanced Morning, Evening, Night, Cloudy, Light Rain, and
 * Gentle Mist transitions without washed-out glare or pitch-black visibility loss.
 */

import type { GraphicsPresetConfig } from './types';

export type TimeOfDayMode = 'morning' | 'day' | 'evening' | 'night';
export type WeatherMode = 'clear' | 'cloudy' | 'rain' | 'mist';

export interface ResolvedEnvironmentLighting {
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  backgroundHex: string;
  fogHex: string;
  fogNear: number;
  fogFar: number;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  envIntensity: number;
  /** 0.0 in bright daylight (dark leaded glass) -> 1.0 at night (warm amber window glow) */
  nightGlowFactor: number;
  rainDropCount: number;
  showStars: boolean;
  skyTurbidity: number;
  skyRayleigh: number;
}

const TIME_PROFILES: Record<
  TimeOfDayMode,
  {
    bg: string;
    fog: string;
    sunPos: [number, number, number];
    sunCol: string;
    sunInt: number;
    hemiSky: string;
    hemiGnd: string;
    hemiInt: number;
    rimCol: string;
    rimInt: number;
    envMul: number;
    nightGlow: number;
    stars: boolean;
    turbidity: number;
    rayleigh: number;
  }
> = {
  morning: {
    bg: '#95bee0',
    fog: '#d9d8cc',
    sunPos: [44, 16, -18],
    sunCol: '#ffd6a1',
    sunInt: 2.15,
    hemiSky: '#b7d4ec',
    hemiGnd: '#324829',
    hemiInt: 0.42,
    rimCol: '#a2c4e8',
    rimInt: 0.22,
    envMul: 0.92,
    nightGlow: 0.18,
    stars: false,
    turbidity: 5.4,
    rayleigh: 1.6,
  },
  // Exact owner-approved c1f67b1 golden-afternoon reference profile
  day: {
    bg: '#7fb2de',
    fog: '#b4cfe4',
    sunPos: [38, 25, 22],
    sunCol: '#ffdfa8',
    sunInt: 2.45,
    hemiSky: '#a6c8ea',
    hemiGnd: '#2c4224',
    hemiInt: 0.38,
    rimCol: '#8cb6e8',
    rimInt: 0.18,
    envMul: 1.0,
    nightGlow: 0.0,
    stars: false,
    turbidity: 4.2,
    rayleigh: 1.35,
  },
  evening: {
    bg: '#5c6b96',
    fog: '#b88c74',
    sunPos: [-36, 11, 24],
    sunCol: '#ff9b54',
    sunInt: 1.85,
    hemiSky: '#c7927e',
    hemiGnd: '#242b1f',
    hemiInt: 0.34,
    rimCol: '#7b93c8',
    rimInt: 0.25,
    envMul: 0.72,
    nightGlow: 0.68,
    stars: false,
    turbidity: 7.5,
    rayleigh: 2.2,
  },
  night: {
    bg: '#101c34',
    fog: '#172540',
    sunPos: [-28, 30, -24],
    sunCol: '#8eb4f0',
    sunInt: 0.95,
    hemiSky: '#3b568a',
    hemiGnd: '#121b18',
    hemiInt: 0.44,
    rimCol: '#5579b8',
    rimInt: 0.24,
    envMul: 0.34,
    nightGlow: 1.0,
    stars: true,
    turbidity: 2.0,
    rayleigh: 0.3,
  },
};

export function resolveEnvironmentLighting(
  timeOfDay: TimeOfDayMode,
  weather: WeatherMode,
  preset: GraphicsPresetConfig
): ResolvedEnvironmentLighting {
  const base = TIME_PROFILES[timeOfDay];

  let sunMul = 1.0;
  let envMul = base.envMul;
  let fogNear = preset.fogNear;
  let fogFar = preset.fogFar;
  let fogHex = base.fog;
  let bgHex = base.bg;
  let rainDropCount = 0;

  if (weather === 'cloudy') {
    sunMul = 0.72;
    envMul *= 0.88;
    fogNear = Math.max(46, preset.fogNear - 14);
    fogFar = Math.max(135, preset.fogFar - 35);
    if (timeOfDay !== 'night') {
      bgHex = '#8ea1b5';
      fogHex = '#9fb0c0';
    }
  } else if (weather === 'rain') {
    sunMul = 0.56;
    envMul *= 0.78;
    fogNear = Math.max(40, preset.fogNear - 22);
    fogFar = Math.max(115, preset.fogFar - 55);
    if (timeOfDay !== 'night') {
      bgHex = '#6c7e92';
      fogHex = '#7c8e9e';
    }
    rainDropCount =
      preset.id === 'low' ? 180 : preset.id === 'medium' ? 380 : preset.id === 'high' ? 620 : 900;
  } else if (weather === 'mist') {
    sunMul = 0.86;
    fogNear = Math.max(36, preset.fogNear - 28);
    fogFar = Math.max(110, preset.fogFar - 62);
  }

  return {
    timeOfDay,
    weather,
    backgroundHex: bgHex,
    fogHex,
    fogNear,
    fogFar,
    sunPosition: base.sunPos,
    sunColor: base.sunCol,
    sunIntensity: Number((base.sunInt * sunMul).toFixed(2)),
    hemiSky: base.hemiSky,
    hemiGround: base.hemiGnd,
    hemiIntensity: base.hemiInt,
    rimColor: base.rimCol,
    rimIntensity: base.rimInt,
    envIntensity: Number((preset.envIntensity * envMul).toFixed(2)),
    nightGlowFactor: base.nightGlow,
    rainDropCount,
    showStars: base.stars && weather === 'clear',
    skyTurbidity: base.turbidity,
    skyRayleigh: base.rayleigh,
  };
}
