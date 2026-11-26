export type QualityId = 'maj' | 'min' | '7' | 'm7' | '6' | 'm6' | 'sus4' | 'dim';

export interface Quality {
  id: QualityId;
  /** Suffix appended to the root name, e.g. "m7" -> "Am7". */
  suffix: string;
  /** Spoken name shown in the readout and sheet. */
  name: string;
  /** Chord tones as semitone offsets from the root. */
  intervals: number[];
  /** Tones a playable voicing must contain (the fifth may be dropped). */
  essential: number[];
}

export const QUALITIES: Quality[] = [
  { id: 'maj', suffix: '', name: 'MAJOR', intervals: [0, 4, 7], essential: [0, 4] },
  { id: 'min', suffix: 'm', name: 'MINOR', intervals: [0, 3, 7], essential: [0, 3] },
  { id: '7', suffix: '7', name: 'DOMINANT 7', intervals: [0, 4, 7, 10], essential: [0, 4, 10] },
  { id: 'm7', suffix: 'm7', name: 'MINOR 7', intervals: [0, 3, 7, 10], essential: [0, 3, 10] },
  { id: '6', suffix: '6', name: 'SIXTH', intervals: [0, 4, 7, 9], essential: [0, 4, 9] },
  { id: 'm6', suffix: 'm6', name: 'MINOR 6', intervals: [0, 3, 7, 9], essential: [0, 3, 9] },
  { id: 'sus4', suffix: 'sus4', name: 'SUSPENDED 4', intervals: [0, 5, 7], essential: [0, 5] },
  { id: 'dim', suffix: 'dim', name: 'DIMINISHED', intervals: [0, 3, 6], essential: [0, 3, 6] },
];

/** Pitch classes in circle-of-fifths order, starting on C. */
export const CIRCLE_PCS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5] as const;

/** Spelled to keep key signatures readable (flats for the flat side). */
export const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const mod = (value: number, base: number): number => ((value % base) + base) % base;

export const pcName = (pc: number): string => NOTE_NAMES[mod(pc, 12)];

export const chordSymbol = (rootPc: number, quality: Quality): string =>
  `${pcName(rootPc)}${quality.suffix}`;

export const chordMeta = (rootPc: number, quality: Quality): string =>
  `ROOT ${pcName(rootPc)} · ${quality.name}`;

/** Chromatic note names, used by the root stepper. */
export const chromatic = (pc: number): string => pcName(mod(pc, 12));
