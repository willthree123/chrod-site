import type { Quality } from './music';
import type { Tuning } from './tunings';
import { mod } from './music';

export type Fret = number | null;

export interface Barre {
  fret: number;
  /** Lowest sounding string index (inclusive). */
  from: number;
  /** Highest sounding string index (inclusive). */
  to: number;
}

export interface Voicing {
  /** null = muted, 0 = open, n = fret number. Lowest string first. */
  frets: Fret[];
  fingers: Fret[];
  barre: Barre | null;
  /** First visible fret of the diagram window (1 = nut position). */
  baseFret: number;
  position: 'open' | 'barre' | 'high';
  /** Pitch class of the lowest sounding string. */
  bassPc: number;
}

const MAX_FRET = 12;
/** Fretted notes must sit inside a four-fret window. */
const WINDOW = 3;
const MAX_LEADING_MUTES = 2;

interface Analysis {
  fingers: Fret[];
  barre: Barre | null;
  fingerCount: number;
  distinctFrets: number;
}

/**
 * Turns a fret list into a finger assignment.
 * The lowest repeated fret becomes a barre; every other fret gets one finger
 * per contiguous group of strings, which is how the shapes are actually played.
 */
export function analyse(frets: Fret[]): Analysis | null {
  const fingers: Fret[] = frets.map(() => null);
  const notes: { string: number; fret: number }[] = [];

  frets.forEach((fret, string) => {
    if (fret === null || fret === 0) return;
    notes.push({ string, fret });
  });

  if (notes.length === 0) {
    return { fingers, barre: null, fingerCount: 0, distinctFrets: 0 };
  }

  const fretValues = [...new Set(notes.map((n) => n.fret))].sort((a, b) => a - b);
  if (fretValues.length > 4) return null;

  const byFret = new Map<number, number[]>();
  for (const note of notes) {
    const list = byFret.get(note.fret);
    if (list) list.push(note.string);
    else byFret.set(note.fret, [note.string]);
  }

  // A barre is only assumed when the shape cannot be fingered otherwise, and
  // only at the lowest fret — the classic barre. It also cannot cover a muted
  // or open string, since the barre finger would stop it.
  let barre: Barre | null = null;
  if (notes.length > 4) {
    const lowest = fretValues[0];
    const strings = byFret.get(lowest)!;
    const from = Math.min(...strings);
    const to = Math.max(...strings);
    const blocked = frets.some((f, s) => s > from && s < to && (f === 0 || f === null));
    if (strings.length >= 2 && !blocked && notes.length - strings.length + 1 <= 4) {
      barre = { fret: lowest, from, to };
    }
  }

  const ordered = notes.slice().sort((a, b) => a.fret - b.fret || a.string - b.string);
  let nextFinger = 1;
  let barreFinger: number | null = null;

  for (const note of ordered) {
    if (barre && note.fret === barre.fret) {
      if (barreFinger === null) {
        barreFinger = nextFinger;
        nextFinger += 1;
      }
      fingers[note.string] = barreFinger;
      continue;
    }
    if (nextFinger > 4) return null;
    fingers[note.string] = nextFinger;
    nextFinger += 1;
  }

  return { fingers, barre, fingerCount: nextFinger - 1, distinctFrets: fretValues.length };
}

interface Candidate {
  frets: Fret[];
  score: number;
  analysis: Analysis;
  bassPc: number;
}

function classify(frets: Fret[], barre: Barre | null): Voicing['position'] {
  if (barre) return 'barre';
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  if (fretted.length === 0) return 'open';
  return Math.min(...fretted) <= 2 ? 'open' : 'high';
}

function baseFretOf(frets: Fret[]): number {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  if (fretted.length === 0) return 1;
  const lowest = Math.min(...fretted);
  const highest = Math.max(...fretted);
  // Fits above the fifth fret: draw from the nut. Otherwise slide the window.
  return highest <= 5 ? 1 : lowest;
}

function compareFrets(a: Fret[], b: Fret[]): number {
  for (let i = 0; i < a.length; i += 1) {
    const av = a[i] ?? 99;
    const bv = b[i] ?? 99;
    if (av !== bv) return av - bv;
  }
  return 0;
}

function bassOf(tuning: Tuning, frets: Fret[]): number | null {
  for (let i = 0; i < frets.length; i += 1) {
    const fret = frets[i];
    if (fret !== null) return mod(tuning.open[i] + fret, 12);
  }
  return null;
}

function toVoicing(tuning: Tuning, frets: Fret[]): Voicing | null {
  const analysis = analyse(frets);
  const bassPc = bassOf(tuning, frets);
  if (!analysis || bassPc === null) return null;
  return {
    frets: frets.slice(),
    fingers: analysis.fingers,
    barre: analysis.barre,
    baseFret: baseFretOf(frets),
    position: classify(frets, analysis.barre),
    bassPc,
  };
}

function search(tuning: Tuning, rootPc: number, quality: Quality): Voicing | null {
  const stringCount = tuning.open.length;
  const chordPcs = new Set(quality.intervals.map((i) => mod(rootPc + i, 12)));
  const essentialMask = quality.essential.reduce((mask, i) => mask | (1 << mod(rootPc + i, 12)), 0);
  const fullMask = [...chordPcs].reduce((mask, pc) => mask | (1 << pc), 0);
  const leadingMutes = Math.min(MAX_LEADING_MUTES, stringCount - 3);
  const found: { best: Candidate | null } = { best: null };

  for (let start = 0; start <= leadingMutes; start += 1) {
    for (let base = 1; base <= MAX_FRET - WINDOW; base += 1) {
      const options: number[][] = [];
      let dead = false;

      for (let s = start; s < stringCount; s += 1) {
        const list: number[] = [];
        if (chordPcs.has(mod(tuning.open[s], 12))) list.push(0);
        for (let fret = base; fret <= base + WINDOW; fret += 1) {
          if (chordPcs.has(mod(tuning.open[s] + fret, 12))) list.push(fret);
        }
        if (list.length === 0) {
          dead = true;
          break;
        }
        options.push(list);
      }
      if (dead) continue;

      const frets: Fret[] = new Array(stringCount).fill(null);

      const walk = (depth: number, mask: number, bassPc: number, played: number, openCount: number): void => {
        if (depth === options.length) {
          if ((mask & essentialMask) !== essentialMask) return;
          if (played < Math.min(3, stringCount)) return;

          const analysis = analyse(frets);
          if (!analysis) return;

          const fretted = frets.filter((f): f is number => f !== null && f > 0);
          const maxFret = fretted.length > 0 ? Math.max(...fretted) : 0;
          const minFret = fretted.length > 0 ? Math.min(...fretted) : 0;
          const bassInterval = mod(bassPc - rootPc, 12);
          const bassIsRoot = bassInterval === 0;
          const bassIsThird = bassInterval === 3 || bassInterval === 4;
          const bassIsFifth = bassInterval === 7;

          let score = played * 22 + openCount * 10;
          if (played === stringCount) score += 35;
          score += bassIsRoot ? 80 : bassIsThird ? 25 : bassIsFifth ? 15 : -40;
          score -= start * 10;
          score -= maxFret * 12 + minFret * 3;
          // Open strings ringing next to high frets are awkward to finger.
          if (openCount > 0 && maxFret > 5) score -= 40;
          if ((mask & fullMask) === fullMask) score += 55;
          if (analysis.distinctFrets === 0) score += 25;
          else if (analysis.distinctFrets === 1) score += 40;
          score -= analysis.fingerCount * 2;

          const current = found.best;
          if (
            !current ||
            score > current.score ||
            (score === current.score && compareFrets(frets, current.frets) < 0)
          ) {
            found.best = { frets: frets.slice(), score, analysis, bassPc };
          }
          return;
        }

        const stringIndex = start + depth;
        for (const fret of options[depth]) {
          frets[stringIndex] = fret;
          const pc = mod(tuning.open[stringIndex] + fret, 12);
          walk(depth + 1, mask | (1 << pc), played === 0 ? pc : bassPc, played + 1, fret === 0 ? openCount + 1 : openCount);
        }
        frets[stringIndex] = null;
      };

      walk(0, 0, -1, 0, 0);
    }
  }

  if (!found.best) return null;
  const { frets, analysis, bassPc } = found.best;
  return {
    frets,
    fingers: analysis.fingers,
    barre: analysis.barre,
    baseFret: baseFretOf(frets),
    position: classify(frets, analysis.barre),
    bassPc,
  };
}

/**
 * Hand-checked open shapes for standard tuning. `scripts/verify-chords.ts`
 * asserts every entry against the chord tones, so a typo fails the build
 * instead of shipping. Anything missing falls back to the search.
 */
import { ANCHORS } from './anchors';

const cache = new Map<string, Voicing | null>();

// Fewer strings reuse the standard shape when the dropped strings are muted,
// which keeps tenor and 5-string diagrams familiar.
function transferAnchor(anchor: Fret[], stringCount: number): Fret[] | null {
  if (anchor.length === stringCount) return anchor;
  if (stringCount === 7 && anchor.length === 6) return [null, ...anchor];
  const drop = anchor.length - stringCount;
  if (drop <= 0) return null;
  if (!anchor.slice(0, drop).every((fret) => fret === null)) return null;
  return anchor.slice(drop);
}

export function getVoicing(tuning: Tuning, rootPc: number, quality: Quality): Voicing | null {
  const key = `${tuning.strings}:${rootPc}:${quality.id}`;
  if (cache.has(key)) return cache.get(key) ?? null;

  const anchor = ANCHORS[`${rootPc}:${quality.id}`];
  let result: Voicing | null = null;

  if (anchor) {
    const candidate = transferAnchor(anchor, tuning.open.length);
    if (candidate) {
      const allowed = new Set(quality.intervals.map((i) => mod(rootPc + i, 12)));
      const sounded = candidate
        .map((fret, index) => (fret === null ? null : mod(tuning.open[index] + fret, 12)))
        .filter((pc): pc is number => pc !== null);
      const fits =
        candidate.length === tuning.open.length &&
        sounded.every((pc) => allowed.has(pc)) &&
        quality.essential.every((i) => sounded.includes(mod(rootPc + i, 12)));
      if (fits) result = toVoicing(tuning, candidate);
    }
  }

  if (!result) result = search(tuning, rootPc, quality);
  cache.set(key, result);
  return result;
}

export function soundingPcs(tuning: Tuning, voicing: Voicing): number[] {
  return voicing.frets
    .map((fret, i) => (fret === null ? null : mod(tuning.open[i] + fret, 12)))
    .filter((pc): pc is number => pc !== null);
}

/**
 * How comfortably a chord sits in root position on this tuning.
 * `inversion` means the shape exists but its lowest note is not the root, so
 * it will not sound like the chord the wheel advertises.
 */
export type ChordAvailability = 'ok' | 'inversion' | 'none';

export function availability(tuning: Tuning, rootPc: number, quality: Quality): ChordAvailability {
  const voicing = getVoicing(tuning, rootPc, quality);
  if (!voicing) return 'none';
  return voicing.bassPc === rootPc ? 'ok' : 'inversion';
}

export const isValidVoicing = (tuning: Tuning, rootPc: number, quality: Quality, voicing: Voicing): boolean => {
  const pcs = new Set(soundingPcs(tuning, voicing));
  if (!pcs.has(rootPc)) return false;
  return quality.essential.every((i) => pcs.has(mod(rootPc + i, 12)));
};
