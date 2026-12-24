import { useEffect, useRef, useState } from 'react';
import { Orbit } from './visuals/Orbit';
import { PadBuild } from './visuals/PadBuild';

// Scenes a project can show, by the name used in data/projects.js. Each one draws a
// still on first render and moves only while `playing` is true. Heavier scenes can wait
// for `near` to load, and show a chosen moment while `still` is true.
const SCENES = { orbit: Orbit, pad: PadBuild };

/**
 * A small moving picture under a project, linking to its site. It moves only while on
 * screen, can be paused, and stays a still for people who ask for reduced motion.
 * `caption` is an optional line under it.
 */
export function ProjectVisual({ scene, href, label, caption }) {
  const frame = useRef(null);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [allowed, setAllowed] = useState(false); // false until the script knows motion is welcome
  const Scene = SCENES[scene];

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setAllowed(!reduce.matches);
    update();
    reduce.addEventListener('change', update);
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(frame.current);
    const approach = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '600px' });
    approach.observe(frame.current);
    return () => {
      reduce.removeEventListener('change', update);
      observer.disconnect();
      approach.disconnect();
    };
  }, []);

  return (
    <div className="mt-3">
      <div ref={frame} className="relative">
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          className="group border-line hover:outline-ink block overflow-hidden rounded-lg border outline-1 outline-offset-2 outline-transparent transition-colors duration-200 focus-visible:outline-ink focus-visible:rounded-lg focus-visible:outline-2"
        >
          <div aria-hidden="true">
            <Scene playing={allowed && onScreen && !paused} near={near} still={!allowed} />
            <span className="absolute top-1.5 right-3 text-sm text-white/60 transition-colors group-hover:text-white group-focus-visible:text-white">↗</span>
          </div>
        </a>
        {allowed && (
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? 'Play animation' : 'Pause animation'}
            className="absolute right-0 bottom-0 grid size-9 cursor-pointer place-items-center text-white/60 transition-colors hover:text-white focus-visible:text-white focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            <svg viewBox="0 0 12 12" className="size-3" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M2.5 1v10l8-5z' : 'M2 1h3v10H2zM7 1h3v10H7z'} />
            </svg>
          </button>
        )}
      </div>
      {caption && <p className="mt-1.5 text-xs">{caption}</p>}
    </div>
  );
}
