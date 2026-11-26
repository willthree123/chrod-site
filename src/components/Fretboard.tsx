import { motion } from 'motion/react';
import type { Tuning } from '@/lib/tunings';
import { stringWeight } from '@/lib/tunings';
import type { Handedness } from '@/lib/prefs';
import type { Voicing } from '@/lib/voicings';

interface FretboardProps {
  voicing: Voicing;
  tuning: Tuning;
  handedness: Handedness;
  showNames: boolean;
}

const WIDTH = 264;
const GUTTER = 38;
const RIGHT = WIDTH - 16;
const TOP = 66;
const ROWS = 5;
const ROW_HEIGHT = 40;
const BOTTOM = TOP + ROWS * ROW_HEIGHT;
const HEIGHT = BOTTOM + 18;

export function Fretboard({ voicing, tuning, handedness, showNames }: FretboardProps) {
  const strings = tuning.open.length;
  const boardWidth = RIGHT - GUTTER;
  const spacing = boardWidth / (strings - 1);
  const dotRadius = Math.min(13, spacing * 0.33);

  const xOf = (index: number) =>
    handedness === 'left' ? RIGHT - index * spacing : GUTTER + index * spacing;

  const rowY = (fret: number) => TOP + (fret - voicing.baseFret + 0.5) * ROW_HEIGHT;

  const marks = voicing.frets.map((fret, index) => ({ fret, index, x: xOf(index) }));
  const underBarre = (fret: number | null, index: number) =>
    voicing.barre !== null &&
    fret === voicing.barre.fret &&
    index >= voicing.barre.from &&
    index <= voicing.barre.to;
  const dots = marks.filter((mark) => mark.fret !== null && mark.fret > 0 && !underBarre(mark.fret, mark.index));
  const muted = marks.filter((mark) => mark.fret === null);
  const open = marks.filter((mark) => mark.fret === 0);

  return (
    <svg
      className="fretboard"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Fingering diagram"
    >
      {showNames &&
        marks.map((mark) => (
          <text
            key={`name-${mark.index}`}
            className="fretboard__name"
            x={mark.x}
            y={16}
            textAnchor="middle"
          >
            {tuning.names[mark.index]}
          </text>
        ))}

      {muted.map((mark) => (
        <g key={`x-${mark.index}`} className="fretboard__mute">
          <line x1={mark.x - 4.5} y1={34.5} x2={mark.x + 4.5} y2={43.5} />
          <line x1={mark.x + 4.5} y1={34.5} x2={mark.x - 4.5} y2={43.5} />
        </g>
      ))}

      {open.map((mark) => (
        <circle
          key={`o-${mark.index}`}
          className="fretboard__open"
          cx={mark.x}
          cy={39}
          r={5.4}
          fill="none"
        />
      ))}

      {marks.map((mark) => (
        <motion.line
          key={`string-${mark.index}`}
          className="fretboard__string"
          initial={false}
          animate={{ x1: mark.x, x2: mark.x }}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          y1={TOP}
          y2={BOTTOM}
          strokeWidth={stringWeight(tuning.gauges[mark.index])}
        />
      ))}

      {voicing.baseFret === 1 ? (
        <line className="fretboard__nut" x1={GUTTER} y1={TOP} x2={RIGHT} y2={TOP} />
      ) : (
        <text className="fretboard__fretno" x={GUTTER - 12} y={TOP + ROW_HEIGHT / 2 + 4} textAnchor="middle">
          {voicing.baseFret}fr
        </text>
      )}

      {Array.from({ length: ROWS + 1 }, (_, i) => (
        <line
          key={`fret-${i}`}
          className="fretboard__fret"
          x1={GUTTER}
          x2={RIGHT}
          y1={TOP + i * ROW_HEIGHT}
          y2={TOP + i * ROW_HEIGHT}
        />
      ))}

      {voicing.barre && (
        <motion.rect
          className="fretboard__barre"
          initial={{ opacity: 0, scaleX: 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          x={Math.min(xOf(voicing.barre.from), xOf(voicing.barre.to)) - dotRadius}
          y={rowY(voicing.barre.fret) - dotRadius}
          width={Math.abs(xOf(voicing.barre.to) - xOf(voicing.barre.from)) + dotRadius * 2}
          height={dotRadius * 2}
          rx={dotRadius}
          style={{ transformOrigin: 'center' }}
        />
      )}

      {voicing.barre && (
        <text
          className="fretboard__finger fretboard__finger--barre"
          x={xOf(voicing.barre.from)}
          y={rowY(voicing.barre.fret) + 4.2}
          textAnchor="middle"
        >
          {voicing.fingers[voicing.barre.from] ?? ''}
        </text>
      )}

      {dots.map((mark, order) => {
        const y = rowY(mark.fret!);
        return (
          <motion.circle
            key={`dot-${mark.index}`}
            className="fretboard__dot"
            initial={{ r: 0, cx: mark.x, cy: y }}
            animate={{ r: dotRadius, cx: mark.x, cy: y }}
            transition={{ type: 'spring', stiffness: 420, damping: 26, delay: 0.02 * order }}
          />
        );
      })}

      {dots.map((mark) => {
        const y = rowY(mark.fret!);
        return (
          <motion.text
            key={`finger-${mark.index}`}
            className="fretboard__finger"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.08 }}
            x={mark.x}
            y={y + 4.2}
            textAnchor="middle"
          >
            {voicing.fingers[mark.index] ?? ''}
          </motion.text>
        );
      })}
    </svg>
  );
}
