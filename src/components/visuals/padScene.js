// Draws the landing pad being built, from the time alone. Loaded only when the panel is
// near the screen (see PadBuild.jsx). What happens to the ground, and when, is the run's;
// the light, the robots' shapes and the smoothing are not.
import run from './padRun.json';

export const LAP = 12;
export const STILL = 8.1; // late in the build, for people who ask for no motion
const BUILD = 9.3; // the whole run, start to finish
const FADE = 10.9; // the finished pad holds until here, then gives way to bare ground

const [PAD_X, PAD_Y, SIZE] = run.pad;
const seconds = (step) => (step / run.steps) * BUILD;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => v * v * (3 - 2 * v);

/* ---- the run, unpacked ---------------------------------------------------- */

const cells = run.cells.sinter.map((done, i) => ({
  x: PAD_X + (i % SIZE),
  y: PAD_Y + Math.floor(i / SIZE),
  hot: seconds(done),
  grain: ((i * 7919) % 97) / 97 - 0.5,
}));

// Changes to the ground's colour, in order: dug, graded, compacted, sintered.
const paints = ['dig', 'grade', 'compact', 'sinter']
  .flatMap((stage, tone) =>
    cells.map((cell, i) => ({ cell, tone, at: seconds(run.cells.sinter[i] - (tone < 3 ? run.cells[stage][i] : 0)) }))
  )
  .sort((a, b) => a.at - b.at || a.tone - b.tone);
const TONES = [[38, 20, 15], [74, 41, 29], [96, 59, 43], [139, 117, 104]];

const mounds = (list) =>
  list.map(([x, y, ...log]) => ({ x: x + 0.5, y: y + 0.5, at: log.filter((_, i) => i % 2 === 0).map(seconds), h: log.filter((_, i) => i % 2).map((h) => h / 10) }));
const berm = mounds(run.berm);
const heaps = mounds(run.heaps);

/** A mound's height at time t, easing into each change. */
function heightAt({ at, h }, t) {
  let height = 0;
  for (let i = 0; i < at.length && at[i] <= t; i++) height += (h[i] - height) * ease(clamp((t - at[i]) / 0.25));
  return height;
}

const total = (list) => {
  let sum = 0;
  return list.map((d) => (sum += d) / 4 + 0.5);
};
const robots = run.robots.map(([type, dx, dy]) => {
  const x = total(dx);
  const y = total(dy);
  // Headings aren't logged: face the way it is going, turning gently, and hold when it stops.
  const hx = [];
  const hy = [];
  let [cx, cy] = [1, 1];
  for (let i = 0; i < x.length; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(x.length - 1, i + 1)];
    cx = cx * 0.55 + (x[b] - x[a]) * 0.45;
    cy = cy * 0.55 + (y[b] - y[a]) * 0.45;
    const len = Math.hypot(cx, cy) || 1;
    hx.push(cx / len);
    hy.push(cy / len);
    if (len < 0.5) [cx, cy] = [(cx / len) * 0.5, (cy / len) * 0.5];
  }
  return { type, x, y, hx, hy };
});

/** A smooth curve through stored samples. */
function along(list, t) {
  const at = clamp(t / BUILD) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(at));
  const f = at - i;
  const [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/* ---- how it looks ---------------------------------------------------------- */

// By type: scout, excavator, hauler, compactor-sinterer.
// `body` is length, width and height in metres, larger than life so they read when small.
const KINDS = [
  { body: [1.1, 0.8, 0.5], paint: [206, 214, 216], lamp: [170, 205, 220], reach: 2.4 },
  { body: [1.7, 1.3, 0.8], paint: [222, 158, 62], lamp: [255, 190, 110], reach: 3 },
  { body: [2.5, 1.3, 0.75], paint: [214, 200, 180], lamp: [255, 214, 165], reach: 3 },
  { body: [1.6, 1.4, 0.7], paint: [178, 74, 44], lamp: [255, 128, 64], reach: 2.6 },
];

// Sintered ground cooling: seconds since it was fused, colour, opacity.
const COOLING = [
  [0, 255, 240, 205, 0],
  [0.05, 255, 236, 190, 1],
  [0.22, 255, 178, 82, 1],
  [0.55, 240, 98, 32, 1],
  [1.05, 160, 48, 20, 0.85],
  [1.7, 96, 40, 26, 0],
];
const COOL = COOLING.at(-1)[0];
function cooling(age) {
  let i = 1;
  while (i < COOLING.length - 1 && COOLING[i][0] < age) i++;
  const [a, b] = [COOLING[i - 1], COOLING[i]];
  const f = clamp((age - a[0]) / (b[0] - a[0]));
  const [r, g, bl, o] = [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * f);
  return `rgba(${r | 0},${g | 0},${bl | 0},${o.toFixed(3)})`;
}
const RAMP = Array.from({ length: 64 }, (_, i) => cooling((i / 63) * COOL));

const rgb = (c, light = 1, alpha = 1) => `rgba(${c.map((v) => Math.min(255, v * light) | 0).join()},${alpha})`;

/* The camera: south-east of the pad, looking north-west and down, so the berm and the
   heaps stand behind the pad. */
const TURN = (40 * Math.PI) / 180;
const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];
const LOOK = [30.4, 30.4];
const PITCH = 0.44;

/** Sets up drawing on `canvas`. Returns `draw(t)` and `resize()`. */
export function createScene(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const layer = () => document.createElement('canvas');
  const bare = layer();
  const ground = layer();
  const shade = layer();
  const glows = new Map();
  let W = 0;
  let H = 0;
  let U = 1; // pixels per metre at the centre
  let big = 1; // robots grow a little on small panels
  let painted = 0;

  function project(x, y, z = 0) {
    const [dx, dy] = [x - LOOK[0], y - LOOK[1]];
    const depth = dy * COS - dx * SIN;
    const s = U / (1 + depth * 0.009);
    return [W / 2 + (dx * COS + dy * SIN) * s, H * 0.535 - depth * PITCH * s - z * 0.88 * s, s];
  }
  function shape(g, points) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fill();
  }
  const square = (x, y, inset = 0) => [
    project(x + inset, y + inset),
    project(x + 1 - inset, y + inset),
    project(x + 1 - inset, y + 1 - inset),
    project(x + inset, y + 1 - inset),
  ];

  /** A soft round light, drawn once per colour and reused. */
  function glow(color) {
    const key = color.join();
    if (!glows.has(key)) {
      const c = layer();
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fill.addColorStop(0, rgb(color, 1, 0.55));
      fill.addColorStop(0.35, rgb(color, 1, 0.2));
      fill.addColorStop(1, rgb(color, 1, 0));
      g.fillStyle = fill;
      g.fillRect(0, 0, 64, 64);
      glows.set(key, c);
    }
    return glows.get(key);
  }
  function light(color, [x, y, s], radius, alpha) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(glow(color), x - radius * s, y - radius * s * 0.6, radius * s * 2, radius * s * 1.2);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || (w === W && h === H)) return;
    [W, H] = [w, h];
    const small = canvas.clientWidth < 480;
    U = W / (small ? 43 : 47);
    big = small ? 0.98 : 0.8;
    for (const c of [canvas, bare, ground, shade]) [c.width, c.height] = [W, H];

    // Bare ground: the site's real relief, lit low from the west.
    const g = bare.getContext('2d');
    g.fillStyle = '#1d100c';
    g.fillRect(0, 0, W, H);
    const z = (x, y) => {
      const at = (i, j) => +run.relief[Math.min(29, Math.max(0, j)) * 30 + Math.min(29, Math.max(0, i))];
      const [i, j] = [Math.floor(x / 2 - 0.5), Math.floor(y / 2 - 0.5)];
      const [f, k] = [x / 2 - 0.5 - i, y / 2 - 0.5 - j];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - k) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * k;
    };
    for (let y = 72; y >= -12; y--) {
      for (let x = -12; x < 72; x++) {
        const slope = z(x + 1.5, y) - z(x - 1.5, y) - 0.5 * (z(x, y + 1.5) - z(x, y - 1.5));
        g.fillStyle = rgb([50, 27, 20], 1 + Math.max(-0.42, Math.min(0.6, slope * 0.075)));
        shape(g, square(x, y, -0.04));
      }
    }
    // A scatter of stones.
    for (let i = 0; i < 260; i++) {
      const [px, py, s] = project(((i * 37.7) % 74) - 7, ((i * 53.3) % 74) - 7);
      const r = s * (0.06 + ((i * 13) % 10) * 0.014);
      g.fillStyle = 'rgba(10,5,4,.6)';
      g.fillRect(px, py, r * 2.6, r * 1.3);
      g.fillStyle = 'rgba(128,78,58,.55)';
      g.fillRect(px - r * 0.6, py - r * 0.7, r * 1.6, r * 1.2);
    }

    const v = shade.getContext('2d');
    const edge = v.createRadialGradient(W / 2, H * 0.52, H * 0.5, W / 2, H * 0.52, W * 0.56);
    edge.addColorStop(0, 'rgba(6,3,3,0)');
    edge.addColorStop(1, 'rgba(6,3,3,.86)');
    v.fillStyle = edge;
    v.fillRect(0, 0, W, H);
    painted = 0;
    ground.getContext('2d').drawImage(bare, 0, 0);
  }

  /** Brings the ground up to time t. Runs forward cell by cell; a step back starts over. */
  function paintGround(t) {
    const g = ground.getContext('2d');
    if (painted && paints[painted - 1].at > t) {
      painted = 0;
      g.drawImage(bare, 0, 0);
    }
    for (; painted < paints.length && paints[painted].at <= t; painted++) {
      const { cell, tone } = paints[painted];
      // Fused ground is even; loose ground is not.
      const light = 1 + cell.grain * (tone === 3 ? 0.08 : 0.3);
      g.fillStyle = rgb(TONES[tone], tone === 3 ? light * 0.88 : light);
      shape(g, square(cell.x, cell.y, -0.02));
      if (tone < 3) continue;
      g.fillStyle = rgb(TONES[tone], light);
      shape(g, square(cell.x, cell.y, 0.05));
    }
  }

  /** One soft mound, drawn once and stretched to fit each heap. */
  function moundSprite() {
    const c = layer();
    c.width = c.height = 96;
    const g = c.getContext('2d');
    const fill = g.createLinearGradient(12, 0, 84, 40);
    fill.addColorStop(0, '#80503a');
    fill.addColorStop(0.45, '#5f3726');
    fill.addColorStop(1, '#2b1610');
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, 78);
    g.bezierCurveTo(24, 76, 28, 6, 48, 6);
    g.bezierCurveTo(68, 6, 72, 76, 96, 78);
    g.bezierCurveTo(84, 98, 12, 98, 0, 78);
    g.fill();
    return c;
  }
  const mound = moundSprite();
  function drawHeap(heap, h) {
    if (h < 0.15) return;
    const [x, y, s] = project(heap.x, heap.y);
    const wide = (1.5 + h * 0.75) * s;
    const tall = (h * 0.95 + 0.25) * s;
    ctx.drawImage(mound, x - wide / 2, y - tall * 0.84, wide, tall);
  }

  /** The berm: one ridge along the north side, higher wherever soil has been dumped. */
  function drawBerm(t, sink) {
    const heights = berm.map((b) => heightAt(b, t) * sink);
    if (!heights.some((h) => h > 0.05)) return;
    const y = berm[0].y;
    const from = berm[0].x - 1;
    const line = [0, ...heights, 0];
    // Drawn a third taller than it was, to show at this size.
    const crest = line.map((h, i) => project(from + i, y, h * 1.35));
    const foot = line.map((h, i) => project(from + i, y - 0.15 - h * 1.1));
    const curve = (points, start) => {
      if (start) ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        const [p, q] = [points[i - 1], points[i]];
        ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      const end = points.at(-1);
      ctx.lineTo(end[0], end[1]);
    };
    const [left, right] = [crest[0], crest.at(-1)];
    // Light on the crest, falling away across the slope.
    const nx = -(right[1] - left[1]);
    const ny = right[0] - left[0];
    const n = Math.hypot(nx, ny);
    const [mx, my] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
    const [up, down] = [1.05 * U, 1.05 * U];
    const fill = ctx.createLinearGradient(mx - (nx / n) * up, my - (ny / n) * up, mx + (nx / n) * down, my + (ny / n) * down);
    fill.addColorStop(0, '#b07a5c');
    fill.addColorStop(0.4, '#7a4832');
    fill.addColorStop(1, '#371d14');
    ctx.fillStyle = fill;
    ctx.beginPath();
    curve(crest, true);
    curve(foot.reverse());
    ctx.closePath();
    ctx.fill();
  }

  function drawRobot(robot, t, alpha) {
    const kind = KINDS[robot.type];
    const [x, y] = [along(robot.x, t), along(robot.y, t)];
    let [hx, hy] = [along(robot.hx, t), along(robot.hy, t)];
    const len = Math.hypot(hx, hy) || 1;
    [hx, hy] = [hx / len, hy / len];
    const [l, w, h] = kind.body.map((v) => v * big);
    // A corner of the robot: forward, left and up from its middle.
    const at = (f, s, up) => project(x + hx * f - hy * s, y + hy * f + hx * s, up);
    const slab = (f0, f1, half, z0, z1, color) => {
      const ring = (z) => [at(f0, -half, z), at(f1, -half, z), at(f1, half, z), at(f0, half, z)];
      const [low, high] = [ring(z0), ring(z1)];
      ctx.fillStyle = rgb(color, 0.42);
      for (let i = 0; i < 4; i++) shape(ctx, [low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]]);
      ctx.fillStyle = rgb(color);
      shape(ctx, high);
    };
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = '#080403';
    shape(ctx, [at(-l * 0.62, -w * 0.66, 0), at(l * 0.62, -w * 0.66, 0), at(l * 0.62, w * 0.66, 0), at(-l * 0.62, w * 0.66, 0)]);
    ctx.globalAlpha = alpha;
    if (robot.type === 0) {
      slab(-l / 2, l / 2, w / 2, 0.15, h, kind.paint);
    } else if (robot.type === 1) {
      // Excavator: a square cab with a bucket held out in front.
      slab(-l / 2, l / 2, w / 2, 0.15, h, kind.paint);
      slab(l / 2, l * 0.85, w * 0.12, h * 0.4, h * 0.7, kind.paint);
      slab(l * 0.8, l * 1.1, w * 0.42, 0.05, h * 0.55, [120, 84, 44]);
    } else if (robot.type === 2) {
      // Hauler: a long open bed behind a small cab.
      slab(-l / 2, l * 0.24, w / 2, 0.15, h * 0.85, kind.paint);
      ctx.fillStyle = '#6b3d29';
      shape(ctx, [at(-l * 0.43, -w * 0.36, h * 0.86), at(l * 0.17, -w * 0.36, h * 0.86), at(l * 0.17, w * 0.36, h * 0.86), at(-l * 0.43, w * 0.36, h * 0.86)]);
      slab(l * 0.28, l / 2, w * 0.42, 0.15, h * 1.15, kind.paint);
    } else {
      // Compactor-sinterer: a wide roller ahead of a low body.
      slab(-l / 2, l * 0.2, w * 0.4, 0.15, h, kind.paint);
      slab(l * 0.26, l * 0.6, w * 0.6, 0.02, h * 0.7, [150, 140, 132]);
    }
  }

  const depthOf = (x, y) => (y - LOOK[1]) * COS - (x - LOOK[0]) * SIN;

  function draw(now) {
    if (!W) return;
    const t = Math.min(now, BUILD);
    const leave = ease(clamp((now - FADE) / (LAP - FADE)));
    // Robots wake at the start and dim out at the end, so the loop has no cut.
    const awake = ease(clamp(now / 0.5)) * (1 - ease(clamp((now - FADE) / 0.6)));

    paintGround(t);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(ground, 0, 0);

    // Ground still hot from sintering, then the light it throws.
    for (const cell of cells) {
      const age = now - cell.hot;
      if (age <= 0 || age >= COOL) continue;
      ctx.fillStyle = RAMP[Math.round((age / COOL) * 63)];
      shape(ctx, square(cell.x, cell.y));
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const cell of cells) {
      const age = now - cell.hot;
      if (age <= 0 || age >= 0.8) continue;
      light([255, 110, 40], project(cell.x + 0.5, cell.y + 0.5), 2.6, ease(clamp(age / 0.06)) * (1 - age / 0.8) * 0.3);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (leave) {
      ctx.globalAlpha = leave;
      ctx.drawImage(bare, 0, 0);
    }
    ctx.globalAlpha = 1;

    const sink = 1 - leave;
    if (awake) {
      ctx.lineCap = 'butt';
      ctx.globalCompositeOperation = 'lighter';
      for (const robot of robots) {
        const kind = KINDS[robot.type];
        let last = project(along(robot.x, t), along(robot.y, t));
        for (let k = 1; k <= 8; k++) {
          const past = Math.max(0, now - k * 0.055);
          const next = project(along(robot.x, past), along(robot.y, past));
          ctx.globalAlpha = 1;
          ctx.strokeStyle = rgb(kind.lamp, 1, (awake * 0.3 * (1 - k / 9)).toFixed(3));
          ctx.lineWidth = last[2] * 0.34 * big * (1 - k / 12);
          ctx.beginPath();
          ctx.moveTo(last[0], last[1]);
          ctx.lineTo(next[0], next[1]);
          ctx.stroke();
          last = next;
        }
        const ahead = kind.body[0] * 0.8;
        light(kind.lamp, project(along(robot.x, t) + along(robot.hx, t) * ahead, along(robot.y, t) + along(robot.hy, t) * ahead), kind.reach, awake * 0.55);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Everything that stands up, far to near.
    ctx.globalAlpha = 1;
    const standing = [{ z: depthOf(30, 42.5), go: () => drawBerm(t, sink) }];
    for (const heap of heaps) standing.push({ z: depthOf(heap.x, heap.y), go: () => drawHeap(heap, heightAt(heap, t) * sink) });
    if (awake) for (const robot of robots) standing.push({ z: depthOf(along(robot.x, t), along(robot.y, t)), go: () => drawRobot(robot, t, awake) });
    standing.sort((a, b) => b.z - a.z);
    for (const item of standing) {
      ctx.globalAlpha = 1;
      item.go();
    }

    ctx.globalAlpha = 1;
    ctx.drawImage(shade, 0, 0);
  }

  resize();
  return { draw, resize };
}
