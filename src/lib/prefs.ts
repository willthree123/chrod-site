import { useCallback, useEffect, useState } from 'react';
import { STRING_COUNTS, type StringCount } from './tunings';

export type Handedness = 'left' | 'right';

export interface Prefs {
  handedness: Handedness;
  strings: StringCount;
  haptics: boolean;
  sound: boolean;
  stringNames: boolean;
}

const KEY = 'chordwheel.prefs';

export const DEFAULT_PREFS: Prefs = {
  handedness: 'left',
  strings: 6,
  haptics: true,
  sound: false,
  stringNames: true,
};

function sanitise(input: unknown): Prefs {
  const raw = (input ?? {}) as Partial<Prefs>;
  const strings = STRING_COUNTS.includes(raw.strings as StringCount)
    ? (raw.strings as StringCount)
    : DEFAULT_PREFS.strings;
  return {
    handedness: raw.handedness === 'right' ? 'right' : 'left',
    strings,
    haptics: typeof raw.haptics === 'boolean' ? raw.haptics : DEFAULT_PREFS.haptics,
    sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_PREFS.sound,
    stringNames: typeof raw.stringNames === 'boolean' ? raw.stringNames : DEFAULT_PREFS.stringNames,
  };
}

export function readPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    return sanitise(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage can be blocked in private mode */
    }
    document.documentElement.dataset.handedness = prefs.handedness;
  }, [prefs]);

  const update = useCallback(<K extends keyof Prefs>(key: K, value: Prefs[K]) => {
    setPrefs((current) => ({ ...current, [key]: value }));
  }, []);

  return { prefs, update };
}
