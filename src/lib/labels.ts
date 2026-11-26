import type { QualityId } from './music';

export const QUALITY_LABELS: Record<QualityId, string> = {
  maj: 'MAJ',
  min: 'MIN',
  '7': '7',
  m7: 'M7',
  '6': '6',
  m6: 'M6',
  sus4: 'SUS4',
  dim: 'DIM',
};

export const POSITION_LABELS = {
  open: 'OPEN POSITION',
  barre: 'BARRE CHORD',
  high: 'UPPER POSITION',
} as const;
