/** A page section: a heading, then its content. `aside` is small text after the heading. */
export function Section({ id, title, aside, children }) {
  return (
    <section id={id} className="wrap pt-12">
      <h2 className="border-line mb-4 border-b pb-2 text-lg font-medium tracking-[-0.015em]">
        {title}
        {aside && <span className="ml-2 text-sm font-normal">{aside}</span>}
      </h2>
      {children}
    </section>
  );
}
