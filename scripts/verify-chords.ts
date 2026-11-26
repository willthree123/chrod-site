import { CIRCLE_PCS, QUALITIES, pcName } from '../src/lib/music';
import { STRING_COUNTS, TUNINGS } from '../src/lib/tunings';
import { getVoicing, soundingPcs, type Voicing } from '../src/lib/voicings';

let failures = 0;

const fail = (message: string) => {
  failures += 1;
  console.error(`  FAIL  ${message}`);
};

const shape = (voicing: Voicing): string =>
  voicing.frets
    .map((fret) => (fret === null ? 'x' : fret.toString(36).toUpperCase()))
    .join('') +
  (voicing.barre ? `  barre@${voicing.barre.fret}(${voicing.barre.from}-${voicing.barre.to})` : '');

for (const strings of STRING_COUNTS) {
  const tuning = TUNINGS[strings];
  console.log(`\n=== ${strings} strings · ${tuning.names.join(' ')} ===`);

  for (const rootPc of CIRCLE_PCS) {
    const row: string[] = [];
    for (const quality of QUALITIES) {
      const voicing = getVoicing(tuning, rootPc, quality);
      const label = `${pcName(rootPc)}${quality.suffix}`;
      if (!voicing) {
        fail(`${strings}s ${label}: no voicing found`);
        row.push(`${label}=NONE`);
        continue;
      }

      const pcs = new Set(soundingPcs(tuning, voicing));
      const expected = quality.intervals.map((i) => (rootPc + i) % 12);

      if (!pcs.has(rootPc)) fail(`${strings}s ${label}: root missing (${[...pcs].join(',')})`);
      for (const tone of quality.essential) {
        const pc = (rootPc + tone) % 12;
        if (!pcs.has(pc)) fail(`${strings}s ${label}: essential tone ${pcName(pc)} missing`);
      }
      for (const pc of pcs) {
        if (!expected.includes(pc)) fail(`${strings}s ${label}: foreign tone ${pcName(pc)}`);
      }
      if (voicing.frets.length !== tuning.open.length) {
        fail(`${strings}s ${label}: ${voicing.frets.length} frets for ${tuning.open.length} strings`);
      }
      for (const [index, fret] of voicing.frets.entries()) {
        if (fret !== null && (fret < 0 || fret > 16)) fail(`${strings}s ${label}: string ${index} fret ${fret}`);
      }
      const sounding = voicing.frets.filter((f) => f !== null).length;
      if (sounding < 3) fail(`${strings}s ${label}: only ${sounding} strings sound`);
      if (voicing.barre) {
        const { fret, from, to } = voicing.barre;
        if (voicing.frets[from] !== fret || voicing.frets[to] !== fret) {
          fail(`${strings}s ${label}: barre does not touch its end strings`);
        }
      }
      row.push(`${label} ${shape(voicing)} ${voicing.position}`);
    }
    console.log(row.join('\n'));
  }
}

if (failures > 0) {
  console.error(`\n${failures} chord(s) failed validation.`);
  process.exit(1);
}

console.log('\nAll chords valid.');
