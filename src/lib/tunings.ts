export const STRING_COUNTS = [4, 5, 6, 7] as const;
export type StringCount = (typeof STRING_COUNTS)[number];

export interface Tuning {
  strings: StringCount;
  /** Open-string MIDI notes, lowest string first. */
  open: number[];
  /** Note names, lowest string first. */
  names: string[];
  /** Plain-string gauge in inches, used purely as a visual weight. */
  gauges: number[];
}

/**
 * The upper strings are shared across every tuning so shapes transfer:
 * 4 = tenor D-G-B-E, 5 = A-D-G-B-E, 6 = standard, 7 = standard with a low B.
 */
export const TUNINGS: Record<StringCount, Tuning> = {
  4: {
    strings: 4,
    open: [50, 55, 59, 64],
    names: ['D', 'G', 'B', 'E'],
    gauges: [0.032, 0.024, 0.016, 0.012],
  },
  5: {
    strings: 5,
    open: [45, 50, 55, 59, 64],
    names: ['A', 'D', 'G', 'B', 'E'],
    gauges: [0.042, 0.032, 0.024, 0.016, 0.012],
  },
  6: {
    strings: 6,
    open: [40, 45, 50, 55, 59, 64],
    names: ['E', 'A', 'D', 'G', 'B', 'E'],
    gauges: [0.046, 0.036, 0.026, 0.017, 0.013, 0.01],
  },
  7: {
    strings: 7,
    open: [35, 40, 45, 50, 55, 59, 64],
    names: ['B', 'E', 'A', 'D', 'G', 'B', 'E'],
    gauges: [0.059, 0.046, 0.036, 0.026, 0.017, 0.013, 0.01],
  },
};

export const tuningLabel = (tuning: Tuning): string => tuning.names.join(' ');

/** Relative visual string weight, roughly 0.9px at the thinnest and 6px at the fattest. */
export const stringWeight = (gauge: number): number => 0.9 + gauge * 88;
