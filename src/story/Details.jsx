import { EXPERIENCE } from '../data/experience';
import { PROJECTS } from '../data/projects';
import { SITE } from '../site.config';

const LABELS = { github: 'GitHub', pypi: 'PyPI', simulator: 'Simulator', site: 'Site', paper: 'Read the paper' };

/** One project's own panel: summary, date, points and links. */
export function ProjectDetails({ project }) {
  const links = project.links ?? [{ href: project.href, label: `Enter ${project.title}` }];
  return (
    <>
      <p className="lead">{project.summary}</p>
      {project.event && (
        <p>
          {project.placement}, {project.event}
        </p>
      )}
      <p className="fine">{project.date}</p>
      <Points items={project.points} />
      <Links items={links} />
    </>
  );
}

/** Everything else, in full: roles, competitions, research and education. */
export function FullExperience() {
  const group = (id) => PROJECTS.filter((p) => p.group === id);
  return (
    <div className="cv">
      <h3>Experience</h3>
      {EXPERIENCE.flatMap((job) => (job.roles ?? [job]).map((role) => ({ company: job.company, ...role }))).map((role) => (
        <Entry key={role.company + role.role} title={role.company} sub={`${role.role}, ${role.date}`} {...role} />
      ))}
      <h3>Competitions</h3>
      {group('competitions').map((p) => (
        <Entry key={p.title} {...p} sub={[p.placement, p.date].join(', ')} points={[p.summary, p.event, ...p.points].filter(Boolean)} />
      ))}
      <h3>Research</h3>
      {group('research').map((p) => (
        <Entry key={p.title} {...p} sub={p.date} points={[p.summary, ...p.points]} />
      ))}
      <h3>Education</h3>
      <Entry title={SITE.school} sub={SITE.program} points={[]} />
    </div>
  );
}

function Entry({ title, sub, points, links }) {
  return (
    <>
      <h4>{title}</h4>
      <p>{sub}</p>
      <Points items={points} />
      {links && <Links items={links} />}
    </>
  );
}

function Points({ items }) {
  if (!items.length) return null;
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{linkify(item)}</li>
      ))}
    </ul>
  );
}

function Links({ items }) {
  if (!items.length) return null;
  return (
    <nav>
      {items.map((link) => (
        <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
          {LABELS[link.label] ?? link.label}
        </a>
      ))}
    </nav>
  );
}

/** Turns bare domains in a point ("lsgamma.quantt.ca") into links. */
const DOMAIN = /\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:ca|com|io|org|dev|ai))\b/g;

function linkify(text) {
  return text.split(DOMAIN).map((part, i) =>
    i % 2 ? (
      <a key={i} href={`https://${part}`} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      part
    )
  );
}
