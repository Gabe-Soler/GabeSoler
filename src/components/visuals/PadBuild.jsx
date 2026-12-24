import { useEffect, useRef } from 'react';

/**
 * Twenty robots building a landing pad at night, replayed from a real ArcadiaBench run.
 * The drawing code and the run's data load only once the panel is `near` the screen.
 * Until then, and without JavaScript, a plain drawing of the pad stands in.
 */
export function PadBuild({ playing, near, still }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const time = useRef(0);
  const latest = useRef({});
  latest.current = { playing, still };

  // Draws the current moment, or the late-build still when motion isn't wanted.
  const paint = useRef(() => {
    const { draw, STILL } = scene.current;
    draw(latest.current.still ? STILL : time.current);
  });

  useEffect(() => {
    if (!near) return undefined;
    let gone = false;
    let observer;
    import('./padScene').then(({ createScene, STILL, LAP }) => {
      if (gone) return;
      scene.current = { ...createScene(canvas.current), STILL, LAP };
      paint.current();
      canvas.current.style.opacity = 1;
      observer = new ResizeObserver(() => {
        scene.current.resize();
        paint.current();
      });
      observer.observe(canvas.current);
    });
    return () => {
      gone = true;
      observer?.disconnect();
      scene.current = null;
    };
  }, [near]);

  useEffect(() => {
    if (scene.current) paint.current();
    if (!playing) return undefined;
    let last;
    let frame = requestAnimationFrame(function step(now) {
      // Waits for the drawing code, and resumes after a long gap instead of jumping.
      if (scene.current) {
        time.current = (time.current + Math.min((now - (last ?? now)) / 1000, 0.1)) % scene.current.LAP;
        paint.current();
      }
      last = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, still]);

  return (
    <div className="relative overflow-hidden bg-[#1a0e0b]" style={{ aspectRatio: '62 / 23' }}>
      <svg viewBox="0 0 62 23" className="absolute inset-0 h-full w-full">
        <path d="M11.45 13.06L32.01 21.71L48.65 11.63L28.90 5.07z" fill="#6f5b50" />
      </svg>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full opacity-0" />
    </div>
  );
}
