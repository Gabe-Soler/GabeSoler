import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../hooks/reducedMotion';

/**
 * A silent looping video behind a slide. It loads once its slide is `near`, and plays only
 * while `active`. With reduced motion it stays on the poster.
 */
export function Film({ sources, poster, near, active }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active && !prefersReducedMotion()) video.play().catch(() => {});
    else video.pause();
  }, [active, near]);

  return (
    <div className="film" aria-hidden="true">
      {near && (
        <video ref={ref} poster={poster} muted loop playsInline preload={prefersReducedMotion() ? 'none' : 'auto'} disablePictureInPicture>
          {sources.map((s) => (
            <source key={s.type} {...s} />
          ))}
        </video>
      )}
    </div>
  );
}
