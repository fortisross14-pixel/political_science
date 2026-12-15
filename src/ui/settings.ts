// Player settings, stored apart from the save so they survive a new career.
import { useEffect, useState } from 'react';
import { setVolume } from './audio';
import { setMusicVolume } from './music';

export type Speed = 'slow' | 'normal' | 'fast' | 'instant';
export interface Settings {
  speed: Speed;
  volume: number;
  music: number;
  reduceMotion: boolean;
  /** What stops the clock: only things that need a decision, or routine news as well. */
  pauseFor: 'decisions' | 'everything';
  /** Show the first-session guide in new careers. */
  guide: boolean;
}

export const SPEED_MS: Record<Speed, number> = { slow: 220, normal: 110, fast: 40, instant: 0 };
const KEY = 'political-science.settings.v1';

function load(): Settings {
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base: Settings = { speed: 'normal', volume: 0.6, music: 0.4, reduceMotion: reduce, pauseFor: 'decisions', guide: true };
  try {
    return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return base;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* settings simply are not kept */
    }
    setVolume(settings.volume);
    setMusicVolume(settings.music);
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);
  }, [settings]);
  return [settings, (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))] as const;
}
