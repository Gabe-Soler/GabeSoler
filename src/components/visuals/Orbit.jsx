import { useEffect, useRef } from 'react';

/**
 * Three project windows circling Saturn, from the end of the demo on Soler's site.
 * Drawn as vectors and posed from the time alone, so a lap has no join to hide.
 * The first render is the still: it shows before the script runs, and stays put
 * whenever `playing` is false.
 */

const LAP = 12; // seconds, the same pace as the demo
const VIEW = { w: 62, h: 23 };
const PLANET = 7.7;
const RING = { a: 23.5, b: 5.3, tilt: -11 };
const CARD = { w: 13.4, h: 6.85 }; // at its nearest
const START = [232, 352, 112]; // degrees: 0 is the right tip, 90 the front, 180 the left tip

const rad = (deg) => (deg * Math.PI) / 180;

/** Where window `i` is at time `t`: on the ring, smaller and darker behind the planet. */
function pose(i, t) {
  const angle = rad(START[i] - (t / LAP) * 360);
  const near = Math.sin(angle); // -1 behind, 1 in front
  const x = Math.cos(angle) * RING.a;
  const y = near * RING.b;
  const tilt = rad(RING.tilt);
  const px = x * Math.cos(tilt) - y * Math.sin(tilt);
  const py = x * Math.sin(tilt) + y * Math.cos(tilt);
  return {
    transform: `translate3d(${((px / CARD.w) * 100).toFixed(2)}%, ${((py / CARD.h) * 100).toFixed(2)}%, 0) scale(${(0.8 / (1 - near * 0.2)).toFixed(4)})`,
    filter: `brightness(${(0.75 + near * 0.25).toFixed(3)})`,
    // Changes layer once clear of the planet's edge, where nothing overlaps to give it away.
    zIndex: near > -0.55 ? 3 : 1,
  };
}

export function Orbit({ playing }) {
  const cards = useRef([]);
  const time = useRef(0);

  useEffect(() => {
    if (!playing) return undefined;
    let last;
    let frame = requestAnimationFrame(function draw(now) {
      // A long gap (a hidden tab) resumes where it left off instead of jumping.
      time.current = (time.current + Math.min((now - (last ?? now)) / 1000, 0.1)) % LAP;
      last = now;
      cards.current.forEach((card, i) => card && Object.assign(card.style, pose(i, time.current)));
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  return (
    <div className="relative isolate overflow-hidden bg-black" style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
      <Layer z={0}>
        <defs>
          <linearGradient id="orbit-ring" gradientUnits="userSpaceOnUse" x1="0" y1={-RING.b} x2="0" y2={RING.b}>
            <stop stopColor="#4d5c70" />
            <stop offset=".4" stopColor="#aab4c4" />
            <stop offset=".7" stopColor="#dbe2ec" />
            <stop offset="1" stopColor="#f4f6fb" />
          </linearGradient>
        </defs>
        <g transform={`rotate(${RING.tilt})`}>
          <path fillRule="evenodd" d={BAND} fill="url(#orbit-ring)" />
        </g>
      </Layer>

      {WINDOWS.map((Window, i) => (
        <div
          key={i}
          ref={(node) => {
            cards.current[i] = node;
          }}
          className="absolute will-change-transform"
          style={{
            left: `${(50 - (CARD.w / VIEW.w) * 50).toFixed(3)}%`,
            top: `${(50 - (CARD.h / VIEW.h) * 50).toFixed(3)}%`,
            width: `${((CARD.w / VIEW.w) * 100).toFixed(3)}%`,
            ...pose(i, 0),
          }}
        >
          <svg viewBox="0 0 180 92" className="block w-full">
            <clipPath id={`orbit-window-${i}`}>
              <rect width="180" height="92" rx="8" />
            </clipPath>
            <g clipPath={`url(#orbit-window-${i})`}>
              <Window />
              <path d="M0 0h180v15H0z" fill="#212121" />
              <g fill="#77797e">
                <circle cx="10" cy="7.5" r="2.6" />
                <circle cx="19" cy="7.5" r="2.6" />
                <circle cx="28" cy="7.5" r="2.6" />
              </g>
            </g>
            <rect x=".75" y=".75" width="178.5" height="90.5" rx="7.5" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" />
          </svg>
        </div>
      ))}

      <Layer z={2}>
        <defs>
          <radialGradient id="orbit-planet" gradientUnits="userSpaceOnUse" cx={-PLANET * 0.62} cy={-PLANET * 0.74} r={PLANET * 1.95}>
            <stop stopColor="#fff" />
            <stop offset=".1" stopColor="#f4f8fd" />
            <stop offset=".26" stopColor="#a9bddb" />
            <stop offset=".42" stopColor="#6f8bac" />
            <stop offset=".56" stopColor="#465d7e" />
            <stop offset=".72" stopColor="#22344b" />
            <stop offset=".88" stopColor="#0c1624" />
            <stop offset="1" stopColor="#03050d" />
          </radialGradient>
          <clipPath id="orbit-front">
            <rect x="-30" width="60" height="20" />
          </clipPath>
        </defs>
        <circle r={PLANET} fill="url(#orbit-planet)" />
        <g transform={`rotate(${RING.tilt})`}>
          <path clipPath="url(#orbit-front)" fillRule="evenodd" d={BAND} fill="url(#orbit-ring)" />
        </g>
      </Layer>
    </div>
  );
}

/** A full-size drawing centred on the planet. */
function Layer({ z, children }) {
  return (
    <svg
      viewBox={`${-VIEW.w / 2} ${-VIEW.h / 2} ${VIEW.w} ${VIEW.h}`}
      className="absolute inset-0 h-full w-full"
      style={{ zIndex: z }}
    >
      {children}
    </svg>
  );
}

function oval(a, b, y) {
  return `M${-a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
}
/** The ring: widest at the tips and thin at the back, like the demo's. */
const BAND = oval(RING.a * 1.05, RING.b * 1.08, 0) + oval(RING.a * 0.94, RING.b * 0.9, -RING.b * 0.05);

/* The three projects from the demo: a bakery's website, a car game and a personal site. */
const WINDOWS = [
  function Bakery() {
    return (
      <>
        <path d="M0 0h180v92H0z" fill="#d9c3a5" />
        <rect x="54" y="22" width="72" height="90" rx="10" fill="#fff8ec" stroke="#33241a" strokeWidth="3" />
        <path d="M63 33h26" stroke="#4a2413" strokeWidth="6" strokeLinecap="round" />
        <path d="M63 48h34M63 61h40M63 74h28M63 87h36" stroke="#b4431c" strokeWidth="5" strokeLinecap="round" />
      </>
    );
  },
  function CarGame() {
    return (
      <>
        <path d="M0 0h180v92H0z" fill="#f6c88f" />
        <path d="M0 62l30-24 24 14 30-30 37 33 23-16 36 22v31H0z" fill="#e6a26d" />
        <path d="M0 78q30-18 62-6t66-4 52 4v20H0z" fill="#b9694a" />
        <g transform="translate(92 47) rotate(-6) scale(.8)">
          <path d="M-60 17h-30M-66 25h-18" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <Car flat />
        </g>
      </>
    );
  },
  function PersonalSite() {
    return (
      <>
        <path d="M0 0h180v92H0z" fill="#f1f3f6" />
        <path d="M15 27h50" stroke="#1c2430" strokeWidth="6" strokeLinecap="round" />
        <path d="M15 37h82" stroke="#1c2430" strokeWidth="4" strokeLinecap="round" opacity=".3" />
        <rect x="12" y="46" width="48" height="38" rx="5" fill="#c9d1da" />
        <rect x="66" y="46" width="48" height="38" rx="5" fill="#d9c3a5" />
        <path d="M76 73q0-15 14-15t14 15z" fill="#b4532a" />
        <rect x="120" y="46" width="48" height="38" rx="5" fill="#f6c88f" />
        <g transform="translate(142 67) scale(.33)">
          <Car />
        </g>
      </>
    );
  },
];

function Car({ flat }) {
  return (
    <>
      <path d="M-52 10v-11q0-6 6-7l14-2 13-16q3-4 9-4h25q6 0 10 4l15 15 14 4q8 2 8 9v8q0 5-6 5h-102q-6 0-6-5z" fill="#d9412f" />
      <path d="M-26-11l11-13q2-2 5-2h9v15zM5-26h11q3 0 5 2l12 13H5z" fill="#21323b" />
      <path d="M-52 3h114v5h-114z" fill="#a92d20" />
      <path d="M55-3h7v5h-7z" fill="#fff3cf" />
      {[-27, 38].map((x) => (
        <ellipse key={x} cx={x} cy="16" rx="12" ry={flat ? 4 : 12} fill="#1c2226" />
      ))}
    </>
  );
}
