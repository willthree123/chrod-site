import { motion } from 'motion/react';
import { STRING_COUNTS, TUNINGS, type StringCount } from '@/lib/tunings';

interface StringSelectorProps {
  value: StringCount;
  onChange: (value: StringCount) => void;
}

export function StringSelector({ value, onChange }: StringSelectorProps) {
  return (
    <div className="strings" role="radiogroup" aria-label="Number of strings">
      {STRING_COUNTS.map((count) => {
        const checked = count === value;
        return (
          <button
            key={count}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`${count} strings`}
            className={`strings__btn${checked ? ' is-on' : ''}`}
            onClick={() => onChange(count)}
          >
            {checked && (
              <motion.span
                layoutId="strings-pill"
                className="strings__pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="strings__n">{count}</span>
            <span className="strings__t">{TUNINGS[count].names.join('')}</span>
          </button>
        );
      })}
    </div>
  );
}
