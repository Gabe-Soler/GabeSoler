import { useEffect, useRef, useState } from 'react';

/**
 * A panel that slides up over a slide. Its contents mount the first time it opens, so
 * galleries cost nothing until asked for. Set `prerender` to put the text in the page's HTML.
 */
export function Sheet({ title, open, onClose, prerender = false, children }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(prerender);
  if (open && !seen) setSeen(true);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    ref.current.scrollTop = 0;
    ref.current.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, [open]);

  // Pull down from the top to close.
  const touch = useRef({ y: 0, top: 0 });

  return (
    <aside
      ref={ref}
      className={`sheet ${open ? 'on' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      inert={!open}
      onTouchStart={(e) => {
        touch.current = { y: e.touches[0].clientY, top: ref.current.scrollTop };
      }}
      onTouchEnd={(e) => {
        if (touch.current.top <= 0 && e.changedTouches[0].clientY - touch.current.y > 70) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      {seen && children}
    </aside>
  );
}
