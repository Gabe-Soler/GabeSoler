// Condenses one published ArcadiaBench run into the small file behind the pad visual
// on the home page (src/components/visuals/padRun.json). Run by hand, not by the build:
//
//   node scripts/extract-pad-run.mjs <path to an ArcadiaBench checkout>
//
// The log is the catalog 1.0 demo: scenario Large, nominal, seed 1, ArcadiaOS 1.0.0.
// What happened to each cell, and when, comes straight from the log. Robots are logged
// as whole-metre positions at decision points, so the paths between those come from
// ArcadiaBench's own replay viewer, and are then smoothed for playback.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const LOG = 'results/v1.0/replays/landing-pad-large-nominal-1.jsonl.gz';
const OUT = new URL('../src/components/visuals/padRun.json', import.meta.url);
const STEPS = 1000; // time resolution: the run in thousandths
const SAMPLES = 120; // stored positions per robot
const SMOOTH = 120; // smoothing width, in simulated seconds
const APART = 1.9; // metres kept between robots, which the log lets share a cell
const TYPES = ['scout', 'excavator', 'hauler', 'compactor-sinterer'];

if (!process.argv[2]) {
  console.error('usage: node scripts/extract-pad-run.mjs <path to an ArcadiaBench checkout>');
  process.exit(1);
}
const root = resolve(process.argv[2]);
const { modelFromRecords } = await import(pathToFileURL(resolve(root, 'viewer/src/model.js')).href);
const records = gunzipSync(readFileSync(resolve(root, LOG)))
  .toString()
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line));

const { scenario } = records[0];
const end = records.at(-1).t;
const pad = records.find((r) => r.event?.message?.type === 'goal').event.message.objective.pad;
const { min, max } = pad.area;
const step = (t) => Math.round((t / end) * STEPS);
const deltas = (list) => list.map((v, i) => (i ? v - list[i - 1] : v));

// Every change to the ground, by cell.
const start = new Map(scenario.site.cells.map(({ at, cell }) => [`${at.x},${at.y}`, cell.elevation_m]));
const changes = new Map();
for (const record of records) {
  if (record.kind !== 'truth') continue;
  for (const { at, cell } of record.changed_cells) {
    const key = `${at.x},${at.y}`;
    if (!changes.has(key)) changes.set(key, []);
    changes.get(key).push({ t: record.t, surface: cell.surface, z: cell.elevation_m });
  }
}

// Pad cells, row by row from the south-west: when each was sintered, and how long
// before that it was compacted, graded and first dug.
const cells = { sinter: [], compact: [], grade: [], dig: [] };
for (let y = min.y; y <= max.y; y++) {
  for (let x = min.x; x <= max.x; x++) {
    const list = changes.get(`${x},${y}`);
    const last = (surface) => list.findLast((c) => c.surface === surface);
    const done = step(last('stabilized').t);
    cells.sinter.push(done);
    cells.compact.push(done - step(last('compacted').t));
    cells.grade.push(done - step(last('graded').t));
    cells.dig.push(done - step(list[0].t));
  }
}

// Heaps outside the pad, and the berm: height over the original ground (the berm: over
// the pad), in tenths of a metre, at each change.
const bermCells = new Set(pad.berm.cells.map((c) => `${c.x},${c.y}`));
const heaps = [];
const berm = [];
for (const [key, list] of changes) {
  const [x, y] = key.split(',').map(Number);
  if (x >= min.x && x <= max.x && y >= min.y && y <= max.y) continue;
  if (!list.some((c) => c.surface === 'stockpile' || c.surface === 'berm')) continue;
  const base = bermCells.has(key) ? Math.min(start.get(key), pad.target_elevation_m) : start.get(key);
  const heights = list.map((c) => Math.max(0, Math.round((c.z - base) * 10)));
  if (Math.max(...heights) < 3) continue; // too low to see
  const entry = [x, y, ...list.flatMap((c, i) => (heights[i] === heights[i - 1] ? [] : [step(c.t), heights[i]]))];
  (bermCells.has(key) ? berm : heaps).push(entry);
}
berm.sort((a, b) => a[0] - b[0]);

// The site's own relief, averaged to 2 m and squeezed to one digit a square.
const { width, height } = scenario.site;
const relief = [];
for (let y = 0; y < height; y += 2) {
  for (let x = 0; x < width; x += 2) {
    relief.push((start.get(`${x},${y}`) + start.get(`${x + 1},${y}`) + start.get(`${x},${y + 1}`) + start.get(`${x + 1},${y + 1}`)) / 4);
  }
}
const [low, high] = [Math.min(...relief), Math.max(...relief)];

// Robots: Gaussian-smoothed paths, nudged apart where they would overlap, in quarter
// metres, stored as steps from one to the next.
const { robots } = modelFromRecords(records);
const paths = robots.map((robot) => {
  const xs = [];
  const ys = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / (SAMPLES - 1)) * end;
    let [x, y, sum] = [0, 0, 0];
    for (let k = -30; k <= 30; k++) {
      const p = robot.track.at(Math.min(end, Math.max(0, t + (k / 10) * SMOOTH)));
      const w = Math.exp(-0.5 * (k / 10) ** 2);
      x += p.x * w;
      y += p.y * w;
      sum += w;
    }
    xs.push(x / sum);
    ys.push(y / sum);
  }
  return { type: TYPES.indexOf(robot.spec.model), xs, ys };
});
const nudges = paths.map(() => Array.from({ length: SAMPLES }, () => [0, 0]));
for (let i = 0; i < SAMPLES; i++) {
  for (let round = 0; round < 12; round++) {
    for (let a = 0; a < paths.length; a++) {
      for (let b = a + 1; b < paths.length; b++) {
        const [na, nb] = [nudges[a][i], nudges[b][i]];
        // A tiny fixed offset gives robots on the very same spot a direction to part in.
        const dx = paths[b].xs[i] + nb[0] - paths[a].xs[i] - na[0] + 0.02 * Math.cos(a * 7 + b);
        const dy = paths[b].ys[i] + nb[1] - paths[a].ys[i] - na[1] + 0.02 * Math.sin(a * 7 + b);
        const gap = Math.hypot(dx, dy);
        if (gap >= APART) continue;
        const push = ((APART - gap) / gap) * 0.25;
        na[0] -= dx * push;
        na[1] -= dy * push;
        nb[0] += dx * push;
        nb[1] += dy * push;
      }
    }
  }
}
const packed = paths.map(({ type, xs, ys }, r) => {
  // The nudges are themselves smoothed, so nobody twitches as others pass.
  const eased = (i, k) => {
    let [v, sum] = [0, 0];
    for (let d = -3; d <= 3; d++) {
      const w = Math.exp(-0.5 * (d / 1.5) ** 2);
      v += nudges[r][Math.min(SAMPLES - 1, Math.max(0, i + d))][k] * w;
      sum += w;
    }
    return v / sum;
  };
  return [type, deltas(xs.map((x, i) => Math.round((x + eased(i, 0)) * 4))), deltas(ys.map((y, i) => Math.round((y + eased(i, 1)) * 4)))];
});
const furthest = Math.max(...nudges.flat().map(([x, y]) => Math.hypot(x, y)));

const data = {
  run: records[0].run_id,
  steps: STEPS,
  pad: [min.x, min.y, max.x - min.x + 1],
  cells,
  berm,
  heaps,
  relief: relief.map((z) => Math.round(((z - low) / (high - low)) * 9)).join(''),
  robots: packed,
};
writeFileSync(OUT, JSON.stringify(data) + '\n');
console.log(`${data.run}: ${cells.sinter.length} cells, ${paths.length} robots, ${berm.length} berm cells, ${heaps.length} heaps; furthest nudge ${furthest.toFixed(1)} m`);
