import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Prefs } from '@/lib/prefs';

interface SettingsMenuProps {
  open: boolean;
  prefs: Prefs;
  onToggle: (key: 'haptics' | 'sound' | 'stringNames') => void;
  onClose: () => void;
}

export function SettingsMenu({ open, prefs, onToggle, onClose }: SettingsMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          className="settings"
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          role="menu"
          aria-label="Preferences"
        >
          <Row label="Haptics" hint="Tick on every slot" on={prefs.haptics} onToggle={() => onToggle('haptics')} />
          <Row label="Click sound" hint="Subtle dial tick" on={prefs.sound} onToggle={() => onToggle('sound')} />
          <Row label="String names" hint="E A D G B E" on={prefs.stringNames} onToggle={() => onToggle('stringNames')} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface RowProps {
  label: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}

function Row({ label, hint, on, onToggle }: RowProps) {
  return (
    <button type="button" className="settings__row" role="menuitemcheckbox" aria-checked={on} onClick={onToggle}>
      <span className="settings__text">
        <span className="settings__label">{label}</span>
        <span className="settings__hint">{hint}</span>
      </span>
      <span className={`switch${on ? ' is-on' : ''}`} aria-hidden="true">
        <span className="switch__nub" />
      </span>
    </button>
  );
}
