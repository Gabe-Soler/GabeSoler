import { useCallback, useEffect, useRef, useState } from 'react';
import { SITE } from '../site.config';
import { DESIGNS, DESIGNS_ALT, DESIGNS_FOLDER, FREE_FLOW } from '../data/designs';
import { PHOTO_CATEGORIES, PHOTOS_FOLDER } from '../data/photos';
import { PROJECTS } from '../data/projects';
import { prefersReducedMotion } from '../hooks/reducedMotion';
import { Sheet } from './Sheet';
import { Gallery } from './Gallery';
import { FullExperience, ProjectDetails } from './Details';
import { Film } from './Film';
import { Typed } from './Typed';
import cnTower from './assets/cn-tower.webp';
import cnTowerSmall from './assets/cn-tower-900.webp';
import solerApp from './assets/soler-app.webp';
import repoWorldApp from './assets/repoworld.webp';
import voynFilm from './assets/voyn-assembly.mp4';
import voynFilmSmall from './assets/voyn-assembly.webm';
import voynInside from './assets/voyn-inside.webp';
import voynPoster from './assets/voyn-poster.webp';
import './story.css';

// In order. `ink` colours the progress bars; `room` is the page around the phone frame on desktop.
export const SLIDES = [
  { id: 'hello', name: 'Gabe Soler', ink: '#fff', room: '#12304a' },
  { id: 'arcadiaos', name: 'ArcadiaOS', ink: '#22130c', room: '#8a5a3f' },
  { id: 'soler', name: 'Soler', ink: '#fff', room: '#0b111b' },
  { id: 'repoworld', name: 'RepoWorld', ink: '#241f1a', room: '#5c8dbb' },
  { id: 'voyn', name: 'Voyn Audio', ink: '#fff', room: '#4a5a38' },
  { id: 'photography', name: 'Photography', ink: '#fff', room: '#2b2521' },
  { id: 'design', name: 'Design', ink: '#14201f', room: '#9fb5b5' },
  { id: 'more', name: 'Also me', ink: '#14161a', room: '#cfd6dd' },
];

const REEL = ['DSCF9557', '_MG_0114', 'DSCF1191', '_MG_7209'];
const WALL = ['ONE BOT', 'CTRLX_VOL02_Poster4', 'CTRLX_VOL02_poster5'];
const VOYN_FILM = [
  { src: voynFilmSmall, type: 'video/webm' },
  { src: voynFilm, type: 'video/mp4' },
];
const project = (title) => PROJECTS.find((p) => p.title === title);

/** The whole site: full-screen slides you tap or swipe through, with a panel under most of them. */
export function Story({ start = 'hello' }) {
  const first = SLIDES.findIndex((s) => s.id === start);
  const [current, setCurrent] = useState(first);
  const [open, setOpen] = useState(false);
  const [percent, setPercent] = useState(0);
  const [bugs, setBugs] = useState(5);
  const stage = useRef(null);
  const track = useRef(null);
  const canvas = useRef(null);
  const bars = useRef(null);
  const scenes = useRef(null);
  const live = useRef({ pos: first, calm: false, paused: false });
  const viewer = useRef(false); // the full-screen photo viewer handles its own keys

  const slide = SLIDES[current];

  const go = useCallback((index) => {
    const el = track.current;
    const to = Math.max(0, Math.min(SLIDES.length - 1, index));
    el.scrollTo({ left: to * el.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, []);

  // Follow the scroll position: it moves the scenes and fills the bars without re-rendering.
  useEffect(() => {
    const el = track.current;
    const hash = SLIDES.findIndex((s) => `#${s.id}` === window.location.hash);
    let now = hash >= 0 ? hash : first;

    const sync = () => {
      const pos = el.scrollLeft / el.clientWidth;
      live.current.pos = pos;
      [...bars.current.children].forEach((bar, i) =>
        bar.style.setProperty('--fill', Math.max(0, Math.min(1, pos - i + 1)))
      );
      now = Math.round(pos);
      setCurrent(now);
    };
    const jump = () => {
      el.scrollTo({ left: now * el.clientWidth, behavior: 'instant' });
      sync();
    };

    el.addEventListener('scroll', sync, { passive: true });
    const resize = new ResizeObserver(jump);
    resize.observe(el);
    jump();
    return () => {
      el.removeEventListener('scroll', sync);
      resize.disconnect();
    };
  }, [first]);

  // Keep the address shareable: /#soler opens on Soler.
  const moved = useRef(false);
  useEffect(() => {
    if (current !== first) moved.current = true;
    if (moved.current) window.history.replaceState(window.history.state, '', current ? `/#${slide.id}` : '/');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', slide.room);
  }, [current, first, slide]);

  useEffect(() => {
    live.current.paused = open;
  }, [open]);

  // three.js is large, so the words and photos come first and the scenes follow.
  useEffect(() => {
    let gone = false;
    live.current.calm = prefersReducedMotion();
    import('./scenes').then(({ startScenes }) => {
      if (gone) return;
      try {
        scenes.current = startScenes({
          canvas: canvas.current,
          stage: stage.current,
          story: live.current,
          onProgress: setPercent,
          onBugs: setBugs,
        });
      } catch {
        stage.current.classList.add('no-3d');
      }
    });
    return () => {
      gone = true;
      scenes.current?.dispose();
      scenes.current = null;
    };
  }, []);

  const openPanel = useCallback(() => current > 0 && setOpen(true), [current]);

  useEffect(() => {
    const onKey = (event) => {
      if (viewer.current) return;
      if (event.key === 'Escape') setOpen(false);
      if (open) return;
      if (event.key === 'ArrowRight') go(current + 1);
      else if (event.key === 'ArrowLeft') go(current - 1);
      else if (event.key === 'ArrowUp') openPanel();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, open, go, openPanel]);

  // Tap the left third to go back and the rest to go on. Swipe up for the panel.
  const touch = useRef({ x: 0, y: 0, moved: false });
  const gestures = {
    onTouchStart: (e) => {
      touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false };
    },
    onTouchEnd: (e) => {
      const dx = e.changedTouches[0].clientX - touch.current.x;
      const dy = e.changedTouches[0].clientY - touch.current.y;
      touch.current.moved = Math.hypot(dx, dy) > 12;
      if (dy < -50 && -dy > Math.abs(dx) * 1.3) openPanel();
    },
    onClick: (e) => {
      if (touch.current.moved) {
        touch.current.moved = false;
        return;
      }
      if (e.target.closest('a, button')) return;
      const box = track.current.getBoundingClientRect();
      go(current + ((e.clientX - box.left) / box.width < 0.3 ? -1 : 1));
    },
  };

  const panel = (id) => ({ open: open && slide.id === id, onClose: () => setOpen(false) });
  const isNear = (id) => Math.abs(SLIDES.findIndex((s) => s.id === id) - current) <= 1;
  const at = (id) => ({ id, className: 'slide', inert: slide.id !== id || open });

  return (
    <div className="room" style={{ '--room': slide.room }}>
      <button className="side" type="button" aria-label="Previous slide" disabled={!current} onClick={() => go(current - 1)}>
        ‹
      </button>

      <main className="stage" ref={stage} style={{ '--ink': slide.ink }}>
        <canvas ref={canvas} aria-hidden="true" />

        <div className="track" ref={track} {...gestures}>
          <section {...at('hello')}>
            {/* Photo: Juan Rojas on Unsplash, unsplash.com/photos/M62J7DBZ-hY */}
            <div className="skyline">
              <img
                src={cnTower}
                srcSet={`${cnTowerSmall} 900w, ${cnTower} 1600w`}
                sizes="(min-width: 600px) 560px, 112vw"
                alt="The CN Tower and Toronto skyline at dusk, across the harbour"
                fetchPriority="high"
                draggable="false"
              />
            </div>
            <h1>
              <span>Gabe</span> <span>Soler</span>
            </h1>
            <Typed text="mostly robots, agents and side quests" />
            <p className="hint">Swipe or tap</p>
          </section>

          <section {...at('arcadiaos')}>
            <h2>ArcadiaOS</h2>
            <p className="lede">An OS for robot crews on Mars</p>
            <div className="foot">
              <div className="meter">
                <span>Landing pad</span>
                <span>
                  <b>{percent}%</b> built
                </span>
                <div>
                  <i style={{ width: `${percent}%` }} />
                </div>
              </div>
              <SwipeUp onClick={openPanel}>details</SwipeUp>
              <a className="btn" href="https://arcadiabench.com/viewer/?log=../results/v1.0/replays/landing-pad-large-nominal-1.jsonl.gz" target="_blank" rel="noreferrer">
                Watch this run
              </a>
            </div>
          </section>

          <section {...at('soler')}>
            <h2>Soler</h2>
            <p className="lede">Run your coding agents by voice</p>
            <div className="foot">
              <SwipeUp onClick={openPanel}>details</SwipeUp>
              <a className="btn" href={project('Soler').href} target="_blank" rel="noreferrer">
                See Soler
              </a>
            </div>
          </section>

          <section {...at('repoworld')}>
            <h2>RepoWorld</h2>
            <p className="lede">Walk through your code as a city</p>
            <p className="prize">
              3rd place, Greptile x Y Combinator hackathon
              <br />
              San Francisco, August 2026
            </p>
            <div className="foot">
              <SwipeUp onClick={openPanel}>details</SwipeUp>
              <button className="btn" type="button" onClick={() => scenes.current?.fixBug()}>
                {bugs ? `Fix a bug (${bugs} left)` : 'Bring the bugs back'}
              </button>
            </div>
          </section>

          <section {...at('voyn')}>
            <Film sources={VOYN_FILM} poster={voynPoster} near={isNear('voyn')} active={slide.id === 'voyn' && !open} />
            <h2>Voyn Audio</h2>
            <p className="lede">A Bluetooth speaker from scratch</p>
            <div className="foot">
              <button className="btn" type="button" onClick={openPanel}>
                See what’s inside
              </button>
            </div>
          </section>

          <section {...at('photography')}>
            <div className="reel" aria-hidden="true">
              {REEL.map((name) => (
                <img key={name} src={`/${PHOTOS_FOLDER}/${name}.webp`} alt="" loading="lazy" decoding="async" />
              ))}
            </div>
            <h2>Photography</h2>
            <p className="lede">Cars, landscapes, and cities</p>
            <div className="foot">
              <button className="btn" type="button" onClick={openPanel}>
                See the photos
              </button>
            </div>
          </section>

          <section {...at('design')}>
            <h2>Design</h2>
            <p className="lede">Posters, branding, and type</p>
            <div className="wall" aria-hidden="true">
              {WALL.map((name) => (
                <img key={name} src={encodeURI(`/thumbs/${DESIGNS_FOLDER}/${name}.webp`)} alt="" loading="lazy" decoding="async" />
              ))}
            </div>
            <div className="foot">
              <button className="btn" type="button" onClick={openPanel}>
                See the designs
              </button>
            </div>
          </section>

          <section {...at('more')}>
            <h2>Also me</h2>
            <h3>Competitions</h3>
            <ul className="wins">
              <li><b className="gold">1st</b>RITC x Smith</li>
              <li><b className="silver">2nd</b>FIAM Hackathon</li>
              <li><b className="silver">2nd</b>National Bank x QUANTT</li>
              <li><b className="bronze">3rd</b>Greptile x Y Combinator</li>
            </ul>
            <h3>Experience</h3>
            <p className="job"><b>RBC Capital Markets</b>AI Innovation Intern, summer 2026</p>
            <p className="job">
              <b>QUANTT</b>Portfolio Manager, Long/Short Gamma Desk
              <br />
              Previously analyst on the equities desk
            </p>
            <h3>Research</h3>
            <p className="job"><b>StraddleX</b>LLMs argue, only code decides</p>
            <div className="reach">
              <SwipeUp onClick={openPanel}>full experience</SwipeUp>
              <nav aria-label="Links">
                <a href={SITE.github} target="_blank" rel="noreferrer">GitHub</a>
                <a href={SITE.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
              </nav>
              <a className="btn" href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </div>
          </section>
        </div>

        <nav className="bars" ref={bars} aria-label="Slides" inert={open}>
          {SLIDES.map((s, i) => (
            <button key={s.id} type="button" aria-label={`Go to ${s.name}`} aria-current={i === current || undefined} onClick={() => go(i)}>
              <i />
            </button>
          ))}
        </nav>

        <div className={`veil ${open ? 'on' : ''}`} onClick={() => setOpen(false)} />

        <Sheet title="ArcadiaOS" {...panel('arcadiaos')}>
          <ProjectDetails project={project('ArcadiaOS')} />
          <p className="fine">
            Real run: ArcadiaOS directing 20 robots in ArcadiaBench. Sped up, paths smoothed, robots enlarged, lighting
            illustrative. Background photo: NASA/JPL-Caltech/ASU/MSSS.
          </p>
        </Sheet>
        <Sheet title="Soler" {...panel('soler')}>
          <img src={solerApp} width="1280" height="721" loading="lazy" alt="Soler building a coffee shop homepage, an orders board and a game side by side, with the orchestrator chat on the right" />
          <ProjectDetails project={project('Soler')} />
        </Sheet>
        <Sheet title="RepoWorld" {...panel('repoworld')}>
          <img src={repoWorldApp} width="1211" height="908" loading="lazy" alt="Inside RepoWorld: a blocky landscape with red beams marking issues and a map of the repository" />
          <ProjectDetails project={project('RepoWorld')} />
          <p className="fine">The city on the slide is an illustration in RepoWorld’s style.</p>
        </Sheet>
        <Sheet title="Voyn Audio" {...panel('voyn')}>
          <img src={voynInside} width="1100" height="1070" loading="lazy" alt="The speaker cut in half: the driver and sealed chamber on top, the electronics and volume knob below" />
          <ProjectDetails project={project('Voyn Audio')} />
          <p className="fine">Rendered from the CAD model. The circuit boards are stand-ins.</p>
        </Sheet>
        <Sheet title="Photography" {...panel('photography')}>
          {PHOTO_CATEGORIES.map((c) => (
            <Gallery key={c.id} title={c.title} images={c.photos} folder={PHOTOS_FOLDER} alt={c.alt} viewer={viewer} />
          ))}
        </Sheet>
        <Sheet title="Design" {...panel('design')}>
          <Gallery {...FREE_FLOW} folder={DESIGNS_FOLDER} viewer={viewer} />
          <Gallery title="Posters" images={DESIGNS} folder={DESIGNS_FOLDER} alt={DESIGNS_ALT} viewer={viewer} />
        </Sheet>
        <Sheet title="Full experience" {...panel('more')} prerender>
          <FullExperience />
        </Sheet>
      </main>

      <button className="side" type="button" aria-label="Next slide" disabled={current === SLIDES.length - 1} onClick={() => go(current + 1)}>
        ›
      </button>
    </div>
  );
}

/** The handle for a panel. Says "Swipe up for…" on touch screens and "See…" with a mouse. */
function SwipeUp({ onClick, children }) {
  return (
    <button className="swipe" type="button" onClick={onClick}>
      <svg viewBox="0 0 24 12" aria-hidden="true">
        <path d="M4 10l8-7 8 7" />
      </svg>
      <span className="touch">Swipe up for {children}</span>
      <span className="mouse">See {children}</span>
    </button>
  );
}
