import { motion } from 'motion/react';
import type { Handedness } from '@/lib/prefs';

interface HandednessToggleProps {
  value: Handedness;
  onChange: (value: Handedness) => void;
}

const OPTIONS: { id: Handedness; label: string; title: string }[] = [
  { id: 'left', label: 'L', title: 'Left handed' },
  { id: 'right', label: 'R', title: 'Right handed' },
];

export function HandednessToggle({ value, onChange }: HandednessToggleProps) {
  return (
    <div className="seg" role="radiogroup" aria-label="Handedness">
      {OPTIONS.map((option) => {
        const checked = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.title}
            title={option.title}
            className={`seg__btn${checked ? ' is-on' : ''}`}
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              onChange(option.id === 'left' ? 'right' : 'left');
            }}
          >
            {checked && (
              <motion.span
                layoutId="handedness-pill"
                className="seg__pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="seg__label">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
