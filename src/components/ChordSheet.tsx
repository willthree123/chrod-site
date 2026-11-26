import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { pcName, chordMeta, chordSymbol, type Quality } from '@/lib/music';
import { POSITION_LABELS } from '@/lib/labels';
import { tuningLabel, type Tuning } from '@/lib/tunings';
import type { Handedness } from '@/lib/prefs';
import type { Voicing } from '@/lib/voicings';
import { Fretboard } from './Fretboard';

interface ChordSheetProps {
  rootPc: number;
  quality: Quality;
  voicing: Voicing | null;
  tuning: Tuning;
  handedness: Handedness;
  showNames: boolean;
  onClose: () => void;
  onRootStep: (direction: number) => void;
  onQualityStep: (direction: number) => void;
}

export function ChordSheet({
  rootPc,
  quality,
  voicing,
  tuning,
  handedness,
  showNames,
  onClose,
  onRootStep,
  onQualityStep,
}: ChordSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dragY = useMotionValue(0);
  const gesture = useRef<{ id: number; startY: number; startTime: number; y: number } | null>(null);
  const settle = useRef<ReturnType<typeof animate> | null>(null);
  const symbol = chordSymbol(rootPc, quality);

  const endGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = gesture.current;
    gesture.current = null;
    if (!active || active.id !== event.pointerId) return;
    const dy = Math.max(0, active.y);
    const elapsed = Math.max(1, performance.now() - active.startTime);
    const velocity = (dy / elapsed) * 1000;
    if (dy > 110 || velocity > 720) {
      onClose();
      return;
    }
    settle.current?.stop();
    settle.current = animate(dragY, 0, { type: 'spring', stiffness: 520, damping: 42, restDelta: 0.5 });
  };

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const sheet = document.querySelector('.sheet');
      if (!sheet) return;
      const focusable = sheet.querySelectorAll<HTMLElement>('button, [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <motion.div
      className="scrim"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
    >
      <motion.div
        className="sheet-shell"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 340, damping: 36 }}
      >
        <motion.div
          className="sheet"
          role="dialog"
          aria-modal="true"
          aria-label={`${symbol} fingering`}
          style={{ y: dragY }}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className="sheet__grip"
            onPointerDown={(event) => {
              if (event.pointerType === 'mouse' && event.button !== 0) return;
              settle.current?.stop();
              gesture.current = { id: event.pointerId, startY: event.clientY, startTime: performance.now(), y: 0 };
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                /* synthetic pointer ids are not capturable */
              }
            }}
            onPointerMove={(event) => {
              const active = gesture.current;
              if (!active || active.id !== event.pointerId) return;
              const raw = Math.max(0, event.clientY - active.startY);
              active.y = raw;
              dragY.set(raw > 120 ? 120 + (raw - 120) * 0.45 : raw);
            }}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
            aria-hidden="true"
          />

          <header className="sheet__head">
            <div>
              <h2 className="sheet__symbol">{symbol}</h2>
              <p className="sheet__meta">
                {chordMeta(rootPc, quality)} · {voicing ? POSITION_LABELS[voicing.position] : 'NO SHAPE'}
              </p>
            </div>
            <button ref={closeRef} type="button" className="icon-btn icon-btn--ghost" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <div className="sheet__board">
            {voicing ? (
              <Fretboard
                key={`${tuning.strings}-${handedness}-${rootPc}-${quality.id}`}
                voicing={voicing}
                tuning={tuning}
                handedness={handedness}
                showNames={showNames}
              />
            ) : (
              <p className="sheet__empty">No playable shape for this chord.</p>
            )}
          </div>

          <div className="sheet__legend">
            <span>
              <b>✕</b> muted
            </span>
            <span>
              <b>○</b> open
            </span>
            <span>
              <b>①–④</b> fingers
            </span>
            <span className="sheet__tuning">
              {tuning.strings} STRINGS · {tuningLabel(tuning)}
            </span>
          </div>

          <div className="sheet__nav">
            <Stepper label="ROOT" value={pcName(rootPc)} onPrev={() => onRootStep(-1)} onNext={() => onRootStep(1)} />
            <Stepper
              label="TYPE"
              value={quality.name}
              onPrev={() => onQualityStep(-1)}
              onNext={() => onQualityStep(1)}
            />
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

interface StepperProps {
  label: string;
  value: string;
  onPrev: () => void;
  onNext: () => void;
}

function Stepper({ label, value, onPrev, onNext }: StepperProps) {
  return (
    <div className="stepper">
      <span className="stepper__label">{label}</span>
      <div className="stepper__control">
        <button type="button" className="stepper__btn" onClick={onPrev} aria-label={`Previous ${label.toLowerCase()}`}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="stepper__value">{value}</span>
        <button type="button" className="stepper__btn" onClick={onNext} aria-label={`Next ${label.toLowerCase()}`}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
