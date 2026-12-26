import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../hooks/reducedMotion';

/** Types a line out once. The full text is always there for screen readers and crawlers. */
export function Typed({ text, delay = 2900 }) {
  const [length, setLength] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setLength(text.length);
      return;
    }
    if (length === text.length) return;
    const timer = setTimeout(() => setLength(length + 1), length ? 50 + Math.random() * 55 : delay);
    return () => clearTimeout(timer);
  }, [length, text, delay]);

  return (
    <p className="typed">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className={length === text.length ? 'done' : ''}>
        {text.slice(0, length)}
      </span>
    </p>
  );
}
