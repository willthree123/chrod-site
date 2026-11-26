import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { animate, useMotionValue } from 'motion/react';
import { CIRCLE_PCS, QUALITIES, chordMeta, chordSymbol, mod, pcName } from '@/lib/music';
import { QUALITY_LABELS } from '@/lib/labels';
import type { Tuning } from '@/lib/tunings';
import { availability, type ChordAvailability } from '@/lib/voicings';

const COUNT_ROOT = 12;
const COUNT_QUAL = 8;
const STEP_ROOT = 360 / COUNT_ROOT;
const STEP_QUAL = 360 / COUNT_QUAL;

const SPRING = { type: 'spring', stiffness: 250, damping: 30, mass: 0.85 } as const;

interface DragState {
  lastAngle: number;
  value: number;
  moved: number;
  samples: { t: number; v: number }[];
}

const angleAt = (element: HTMLElement, x: number, y: number): number => {
  const rect = element.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
};

const velocityOf = (samples: { t: number; v: number }[]): number => {
  if (samples.length < 2) return 0;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const dt = last.t - first.t;
  return dt <= 0 ? 0 : (last.v - first.v) / dt;
};

interface DialOptions {
  count: number;
  step: number;
  value: number;
  disabled: boolean;
  onCommit: (index: number) => void;
  onTick: () => void;
  onActivate: () => void;
}

function useDial({ count, step, value, disabled, onCommit, onTick, onActivate }: DialOptions) {
  const rot = useMotionValue(-value * step);
  const [live, setLive] = useState(value);
  const [dragging, setDragging] = useState(false);
  const layerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const liveRef = useRef(value);
  const lastProp = useRef(value);
  const selfCommit = useRef<number | null>(null);

  // One DOM write per frame keeps every label upright without re-rendering.
  useEffect(() => {
    const element = layerRef.current;
    if (!element) return;
    const apply = (v: number) => element.style.setProperty('--rot', `${v}deg`);
    apply(rot.get());
    return rot.on('change', apply);
  }, [rot]);

  const publish = (index: number) => {
    if (liveRef.current === index) return;
    liveRef.current = index;
    setLive(index);
    onTick();
  };

  const snap = (index: number, velocity: number, activate: boolean) => {
    const current = rot.get();
    const turns = Math.round((current + index * step) / 360);
    publish(index);
    selfCommit.current = index;
    onCommit(index);
    controls.current?.stop();
    controls.current = animate(rot, -index * step + turns * 360, {
      ...SPRING,
      velocity,
      onComplete: () => {
        rot.set(-index * step);
        if (activate) onActivate();
      },
    });
  };

  // External changes (sheet steppers, string changes) ease into place.
  useEffect(() => {
    if (value === selfCommit.current) {
      selfCommit.current = null;
      lastProp.current = value;
      return;
    }
    if (value === lastProp.current) return;
    lastProp.current = value;
    const current = rot.get();
    const turns = Math.round((current + value * step) / 360);
    controls.current?.stop();
    controls.current = animate(rot, -value * step + turns * 360, SPRING);
    publish(value);
    // publish is stable enough: it only touches refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rot, step, value]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic or already-released pointers */
    }
    controls.current?.stop();
    const angle = angleAt(event.currentTarget, event.clientX, event.clientY);
    drag.current = {
      lastAngle: angle,
      value: rot.get(),
      moved: 0,
      samples: [{ t: performance.now(), v: rot.get() }],
    };
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const angle = angleAt(event.currentTarget, event.clientX, event.clientY);
    let delta = angle - state.lastAngle;
    if (delta > 180) delta -= 360;
    else if (delta < -180) delta += 360;
    state.lastAngle = angle;
    state.moved += Math.abs(delta);
    state.value += delta;
    rot.set(state.value);

    const now = performance.now();
    state.samples.push({ t: now, v: state.value });
    while (state.samples.length > 2 && now - state.samples[0].t > 110) state.samples.shift();

    publish(mod(Math.round(-state.value / step), count));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    setDragging(false);

    const velocity = velocityOf(state.samples);
    const isTap = state.moved < 7;

    if (isTap) {
      const angle = angleAt(event.currentTarget, event.clientX, event.clientY);
      const local = mod(angle + 90 - rot.get(), 360);
      const index = Math.floor(local / step);
      if (index === liveRef.current) onActivate();
      else snap(index, 0, true);
      return;
    }

    const projected = state.value + velocity * 110;
    snap(mod(Math.round(-projected / step), count), velocity * 1000, false);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    if (!forward && !back) return;
    event.preventDefault();
    snap(mod(liveRef.current + (forward ? 1 : -1), count), 0, false);
  };

  return {
    live,
    dragging,
    layerRef,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onKeyDown,
    },
  };
}

function sectorPath(rIn: number, rOut: number, a1: number, a2: number): string {
  const point = (radius: number, angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return [50 + radius * Math.cos(rad), 50 + radius * Math.sin(rad)] as const;
  };
  const [x1, y1] = point(rOut, a1);
  const [x2, y2] = point(rOut, a2);
  const [x3, y3] = point(rIn, a2);
  const [x4, y4] = point(rIn, a1);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M${x1} ${y1}A${rOut} ${rOut} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${rIn} ${rIn} 0 ${large} 0 ${x4} ${y4}Z`;
}

function stateClass(state: ChordAvailability): string | null {
  return state === 'ok' ? null : 'is-off';
}

interface SectorsProps {
  count: number;
  step: number;
  active: number;
  rIn: number;
  rOut: number;
  states: ChordAvailability[];
}

function Sectors({ count, step, active, rIn, rOut, states }: SectorsProps) {
  return (
    <svg className="ring__svg" viewBox="0 0 100 100" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const classes = ['sector'];
        const dimmed = stateClass(states[i]);
        if (dimmed) classes.push(dimmed);
        if (i === active) classes.push('is-on');
        return (
          <path
            key={i}
            d={sectorPath(rIn, rOut, i * step - step / 2 + 1.2, i * step + step / 2 - 1.2)}
            className={classes.join(' ')}
          />
        );
      })}
    </svg>
  );
}

interface ChordWheelProps {
  rootIdx: number;
  qualityIdx: number;
  tuning: Tuning;
  onRoot: (index: number) => void;
  onQuality: (index: number) => void;
  onOpen: () => void;
  onTick: () => void;
  disabled: boolean;
}

export function ChordWheel({
  rootIdx,
  qualityIdx,
  tuning,
  onRoot,
  onQuality,
  onOpen,
  onTick,
  disabled,
}: ChordWheelProps) {
  const rootDial = useDial({
    count: COUNT_ROOT,
    step: STEP_ROOT,
    value: rootIdx,
    disabled,
    onCommit: onRoot,
    onTick,
    onActivate: onOpen,
  });

  const qualityDial = useDial({
    count: COUNT_QUAL,
    step: STEP_QUAL,
    value: qualityIdx,
    disabled,
    onCommit: onQuality,
    onTick,
    onActivate: onOpen,
  });

  const rootLive = rootDial.live;
  const qualityLive = qualityDial.live;
  const rootPc = CIRCLE_PCS[rootLive];
  const quality = QUALITIES[qualityLive];
  const dragging = rootDial.dragging || qualityDial.dragging;

  // Availability is relative to the other ring: the root ring answers "which
  // roots work with this quality", the quality ring "which qualities work here".
  const rootStates = useMemo(
    () => CIRCLE_PCS.map((pc) => availability(tuning, pc, quality)),
    [tuning, quality],
  );
  const qualityStates = useMemo(
    () => QUALITIES.map((item) => availability(tuning, rootPc, item)),
    [tuning, rootPc],
  );

  return (
    <div className={`wheel${dragging ? ' is-dragging' : ''}`}>
      <div className="wheel__halo" aria-hidden="true" />

      <div className="wheel__pointer" aria-hidden="true">
        <span />
      </div>

      <div
        className="band band--root"
        {...rootDial.handlers}
        role="slider"
        aria-label="Root note"
        aria-valuemin={0}
        aria-valuemax={11}
        aria-valuenow={rootLive}
        aria-valuetext={`${pcName(rootPc)} root`}
        tabIndex={disabled ? -1 : 0}
      >
        <div className="ring ring--root" ref={rootDial.layerRef}>
          <Sectors
            count={COUNT_ROOT}
            step={STEP_ROOT}
            active={rootLive}
            rIn={33}
            rOut={49.4}
            states={rootStates}
          />
          {CIRCLE_PCS.map((pc, i) => {
            const classes = ['slot__text'];
            const dimmed = stateClass(rootStates[i]);
            if (dimmed) classes.push(dimmed);
            if (i === rootLive) classes.push('is-on');
            return (
              <div className="slot" key={pc} style={{ '--a': `${i * STEP_ROOT}deg` } as CSSProperties}>
                <span className={classes.join(' ')}>{pcName(pc)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="band band--quality"
        {...qualityDial.handlers}
        role="slider"
        aria-label="Chord quality"
        aria-valuemin={0}
        aria-valuemax={7}
        aria-valuenow={qualityLive}
        aria-valuetext={quality.name}
        tabIndex={disabled ? -1 : 0}
      >
        <div className="ring ring--quality" ref={qualityDial.layerRef}>
          <Sectors
            count={COUNT_QUAL}
            step={STEP_QUAL}
            active={qualityLive}
            rIn={29.6}
            rOut={49.4}
            states={qualityStates}
          />
          {QUALITIES.map((item, i) => {
            const classes = ['slot__text', 'slot__text--quality'];
            const dimmed = stateClass(qualityStates[i]);
            if (dimmed) classes.push(dimmed);
            if (i === qualityLive) classes.push('is-on');
            return (
              <div className="slot" key={item.id} style={{ '--a': `${i * STEP_QUAL}deg` } as CSSProperties}>
                <span className={classes.join(' ')}>{QUALITY_LABELS[item.id]}</span>
              </div>
            );
          })}
        </div>
      </div>

      <button type="button" className="hub" onClick={onOpen} disabled={disabled} aria-label="Open fingering">
        <span className="hub__symbol" aria-live="polite">
          {chordSymbol(rootPc, quality)}
        </span>
        <span className="hub__meta">{chordMeta(rootPc, quality)}</span>
      </button>
    </div>
  );
}
