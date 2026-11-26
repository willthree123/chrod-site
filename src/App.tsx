import { AnimatePresence } from 'motion/react';
import { useCallback, useState } from 'react';
import { CIRCLE_PCS, QUALITIES, chordSymbol, pcName } from '@/lib/music';
import { TUNINGS } from '@/lib/tunings';
import { getVoicing } from '@/lib/voicings';
import { haptic, tick } from '@/lib/feedback';
import { usePrefs } from '@/lib/prefs';
import { ChordWheel } from '@/components/ChordWheel';
import { ChordSheet } from '@/components/ChordSheet';
import { Fretboard } from '@/components/Fretboard';
import { HandednessToggle } from '@/components/HandednessToggle';
import { SettingsMenu } from '@/components/SettingsMenu';
import { StringSelector } from '@/components/StringSelector';

export default function App() {
  const { prefs, update } = usePrefs();
  const [rootIdx, setRootIdx] = useState(0);
  const [qualityIdx, setQualityIdx] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const tuning = TUNINGS[prefs.strings];
  const rootPc = CIRCLE_PCS[rootIdx];
  const quality = QUALITIES[qualityIdx];
  const voicing = getVoicing(tuning, rootPc, quality);

  // Explains why the current chord is drawn faint on the wheel.
  const shapeNote = !voicing
    ? 'no shape for this chord — try another string count'
    : voicing.bassPc !== rootPc
      ? `bass is ${pcName(voicing.bassPc)} here · not the root`
      : null;

  const onTick = useCallback(() => {
    if (prefs.haptics) haptic(8);
    if (prefs.sound) tick();
  }, [prefs.haptics, prefs.sound]);

  const openSheet = useCallback(() => setSheetOpen(true), []);

  const stepRoot = (direction: number) => {
    setRootIdx((current) => (current + direction + CIRCLE_PCS.length) % CIRCLE_PCS.length);
  };

  const stepQuality = (direction: number) => {
    setQualityIdx((current) => (current + direction + QUALITIES.length) % QUALITIES.length);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__dot" aria-hidden="true" />
          <span className="brand__name">CHORD WHEEL</span>
        </div>
        <div className="topbar__actions">
          <button
            type="button"
            className="icon-btn"
            aria-label="Preferences"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" strokeLinecap="round" />
            </svg>
          </button>
          <HandednessToggle value={prefs.handedness} onChange={(value) => update('handedness', value)} />
        </div>
        <SettingsMenu
          open={settingsOpen}
          prefs={prefs}
          onToggle={(key) => update(key, !prefs[key])}
          onClose={() => setSettingsOpen(false)}
        />
      </header>

      <main className="stage">
        <div className="stage__main">
          <div className="stage__wheel">
            <ChordWheel
              rootIdx={rootIdx}
              qualityIdx={qualityIdx}
              tuning={tuning}
              onRoot={setRootIdx}
              onQuality={setQualityIdx}
              onOpen={openSheet}
              onTick={onTick}
              disabled={sheetOpen}
            />
          </div>

          <div className="stage__dock">
            <div className="controls">
              <div className="controls__label">STRINGS</div>
              <StringSelector value={prefs.strings} onChange={(value) => update('strings', value)} />
            </div>

            <button type="button" className="cta" onClick={openSheet}>
              SHOW FINGERING
            </button>

            <p className="hint" aria-hidden="true">
              <span className="hint__key">drag</span> to spin · <span className="hint__key">←→</span> to step
            </p>

            {/* Always rendered so the wheel does not jump when the note changes. */}
            <p className="hint hint--note" aria-live="polite">
              {shapeNote ?? ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="preview"
          onClick={openSheet}
          aria-label={`Open ${chordSymbol(rootPc, quality)} fingering`}
        >
          <span className="preview__head">
            <span className="preview__title">FINGERING</span>
            <span className="preview__symbol">{chordSymbol(rootPc, quality)}</span>
          </span>
          {voicing ? (
            <span className="preview__board">
              <Fretboard
                key={`preview-${tuning.strings}-${prefs.handedness}-${rootPc}-${quality.id}`}
                voicing={voicing}
                tuning={tuning}
                handedness={prefs.handedness}
                showNames={prefs.stringNames}
              />
            </span>
          ) : null}
          <span className="preview__meta">
            {tuning.strings} STRINGS · {tuning.names.join(' ')}
          </span>
        </button>
      </main>

      <AnimatePresence>
        {sheetOpen && (
          <ChordSheet
            rootPc={rootPc}
            quality={quality}
            voicing={voicing}
            tuning={tuning}
            handedness={prefs.handedness}
            showNames={prefs.stringNames}
            onClose={() => setSheetOpen(false)}
            onRootStep={stepRoot}
            onQualityStep={stepQuality}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
