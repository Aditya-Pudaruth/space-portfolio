import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { destinations, experience, profile, projects, skillGroups } from '../content'
import type { DestinationId } from '../content'

interface Props { id: DestinationId; onReturn: () => void; onNavigate: (id: DestinationId) => void; planetFocus?: ReactNode }

function TechnologyTags({ items }: { items: string[] }) {
  return <ul className="technology-tags" aria-label="Technologies and practices">
    {items.map(item => <li key={item}>{item}</li>)}
  </ul>
}

function ExperienceResult({ label, text }: { label: string; text: string }) {
  return <dl className="experience-result"><dt>{label}</dt><dd>{text}</dd></dl>
}

export default function SectionPage({ id, onReturn, onNavigate, planetFocus }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const destination = destinations.find(item => item.id === id)!
  useEffect(() => { title.current?.focus(); window.scrollTo(0, 0) }, [id])
  return <main id="main-content" tabIndex={-1} className={`section-page ${planetFocus ? 'has-planet-focus' : ''}`} style={{ '--section-color': destination.color } as React.CSSProperties}>
    <div className="section-container">
      <button className="text-button back-button" onClick={onReturn}>Back to the solar system</button>
      <div className="eyebrow section-eyebrow"><span className="status-dot" /> DESTINATION {destination.number} <span className="slash">/</span> {destination.planet.toUpperCase()}</div>
      <h1 ref={title} tabIndex={-1}>{id === 'about' ? <>Hello, I’m<br /><em>Aditya.</em></> : destination.label + '.'}</h1>
      {planetFocus}
      {id === 'about' && <>
        <p className="section-lead">{profile.introduction}</p>
        <div className="biography">{profile.biography.map(paragraph => <p className="section-copy" key={paragraph}>{paragraph}</p>)}</div>
        <div className="career-highlights" aria-label="Selected work highlights">{profile.highlights.map(highlight => <div className="career-highlight" key={highlight.label}>
          <strong>{highlight.value}</strong><span>{highlight.label}</span><small>{highlight.context}</small>
        </div>)}</div>
        <div className="detail-row"><span>RIGHT NOW</span><div>{profile.role} · {profile.current.company}<small>{profile.current.arrangement}</small><small>{profile.current.focus}</small></div></div>
        <div className="detail-row"><span>EDUCATION</span><div>{profile.education.degree}<small>{profile.education.minor}</small><small>{profile.education.institution} · {profile.education.period}</small><small className="education-honors">{profile.education.honors}</small></div></div>
        <div className="section-actions"><button className="primary-button" onClick={() => onNavigate('experience')}>Explore my experience</button><button className="text-button" onClick={() => onNavigate('projects')}>View my projects</button></div>
      </>}
      {id === 'experience' && <>
        <p className="section-lead">Full stack development and project ownership.</p>
        <p className="section-copy">My experience spans locker platforms, enterprise payroll, reusable UI components, and research software.</p>
        <div className="timeline">{experience.map(item => <article key={item.id} className="timeline-item" aria-labelledby={`${item.id}-company`}>
          <div>
            <div className="timeline-top"><h2 id={`${item.id}-company`}>{item.company}</h2><span>{item.period}</span></div>
            <p className="timeline-role">{item.role}</p><small>{item.note}</small>
            <p className="timeline-summary">{item.summary}</p>
            {item.highlights.length > 0 && <div className="experience-responsibilities">
              <h3>Responsibilities</h3>
              <ul className="work-highlights">{item.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}</ul>
            </div>}
            {item.assignments?.map((assignment, index) => <section className="experience-assignment" key={assignment.title} aria-labelledby={`${item.id}-assignment-${index}`}>
              <div className="experience-assignment-top"><h3 id={`${item.id}-assignment-${index}`}>{assignment.title}</h3>{assignment.period && <span className="experience-assignment-period">{assignment.period}</span>}</div>
              {assignment.summary && <p className="experience-assignment-summary">{assignment.summary}</p>}
              <ul className="work-highlights">{assignment.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}</ul>
              {assignment.outcome && <ExperienceResult {...assignment.outcome} />}
            </section>)}
            {item.outcome && <ExperienceResult {...item.outcome} />}
            <div className="experience-technologies"><h3>Technologies</h3><TechnologyTags items={item.stack} /></div>
          </div>
        </article>)}</div>
        <div className="section-actions"><button className="primary-button" onClick={() => onNavigate('contact')}>Discuss an opportunity</button><button className="text-button" onClick={() => onNavigate('projects')}>Explore project details</button></div>
      </>}
      {id === 'projects' && <>
        <p className="section-lead">Selected professional and research work.</p>
        <p className="section-copy">My projects span enterprise payroll, platform integrations, reusable UI components, and research software.</p>
        <div className="project-list">{projects.map((project, index) => <article className="project-card" key={project.id} aria-labelledby={`${project.id}-title`}>
          <div className="project-heading">
            <p className="project-context">{project.context}</p><h2 id={`${project.id}-title`}>{project.title}</h2><span className="project-period">{project.period}</span>
          </div>
          <p className="project-summary">{project.summary}</p>
          <dl className="project-facts">
            <div><dt>My contribution</dt><dd>{project.contribution}</dd></div>
            <div className="project-result"><dt>{project.outcomeLabel}</dt><dd>{project.outcome}</dd></div>
          </dl>
          {project.details.length > 0 && <details className="project-details" open={index === 0}>
            <summary>Technical details<span className="sr-only">: {project.title}</span><span className="details-indicator" aria-hidden="true" /></summary>
            <div className="project-notes">{project.details.map(detail => <section key={detail.title}><h3>{detail.title}</h3><p>{detail.text}</p></section>)}</div>
          </details>}
          <TechnologyTags items={project.stack} />
        </article>)}</div>
        <button className="primary-button" onClick={() => onNavigate('contact')}>Get in touch</button>
      </>}
      {id === 'skills' && <>
        <p className="section-lead">Technical skills and practical experience.</p>
        <p className="section-copy">My experience spans React and Next.js interfaces, NestJS and .NET services, relational data, integrations, testing, and delivery pipelines.</p>
        <div className="skill-groups">{skillGroups.map(group => <section key={group.label} className="skill-group">
          <h2>{group.label}</h2>
          <p className="skill-context">{group.context}</p>
          <p>{group.description}</p>
          {group.capabilities && <ul className="skill-capabilities">{group.capabilities.map(capability => <li key={capability}>{capability}</li>)}</ul>}
          <ul className="skill-list" aria-label={`Tools used: ${group.label}`}>{group.items.map((item, index) => <li className="skill" key={item}>{item}{index < group.items.length - 1 && <span className="skill-separator" aria-hidden="true">/</span>}</li>)}</ul>
        </section>)}</div>
        <button className="text-button" onClick={() => onNavigate('projects')}>Explore related projects</button>
      </>}
      {id === 'contact' && <>
        <p className="section-lead">Let’s talk.</p>
        <p className="section-copy">I’m interested in full stack roles, particularly with React and NestJS, and I’m open to other stacks. Email me or connect on LinkedIn to discuss an opportunity.</p>
        <div className="contact-links"><a href={`mailto:${profile.contact.email}`}><span><small>EMAIL</small>{profile.contact.email}</span></a><a href={profile.contact.linkedin} target="_blank" rel="noreferrer"><span><small>LINKEDIN</small>Connect on LinkedIn<span className="sr-only"> (opens in a new tab)</span></span></a></div>
      </>}
      <div className="section-bottom"><span>{profile.name.toUpperCase()}</span><span>A PERSONAL UNIVERSE</span></div>
    </div>
    <span className="planet-watermark" aria-hidden="true">{destination.planet}</span>
  </main>
}
