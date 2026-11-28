import { Link } from 'react-router-dom';

/**
 * Inline text link with an underline. `to` renders a router Link, `href` a plain
 * anchor. External hrefs (http or a PDF) open in a new tab and end with a small ↗.
 */
export function TextLink({ to, href, className = '', children, ...rest }) {
  if (to) {
    return (
      <Link to={to} className={`link ${className}`} viewTransition {...rest}>
        {children}
      </Link>
    );
  }

  const external = href?.startsWith('http') || href?.endsWith('.pdf');
  if (!external) {
    return (
      <a href={href} className={`link ${className}`} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <a href={href} className={className} target="_blank" rel="noreferrer" {...rest}>
      <span className="link">{children}</span>
      <span aria-hidden="true" className="ml-0.5 inline-block text-[0.8em]">
        ↗
      </span>
    </a>
  );
}
