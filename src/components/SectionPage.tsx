import { useEffect, useRef } from 'react'
import { destinations, experience, profile, projects, skillGroups } from '../content'
import type { DestinationId } from '../content'
import { Arrow } from './Icons'

interface Props { id: DestinationId; onReturn: () => void; onNavigate: (id: DestinationId) => void }

function TechnologyTags({ items }: { items: string[] }) {
  return <ul className="technology-tags" aria-label="Technologies and practices">
    {items.map(item => <li key={item}>{item}</li>)}
  </ul>
}

export default function SectionPage({ id, onReturn, onNavigate }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const destination = destinations.find(item => item.id === id)!
  useEffect(() => { title.current?.focus(); window.scrollTo(0, 0) }, [id])
  return <main id="main-content" tabIndex={-1} className="section-page" style={{ '--section-color': destination.color } as React.CSSProperties}>
    <div className="section-container">
      <button className="text-button back-button" onClick={onReturn}><span aria-hidden="true">←</span> Back to the solar system</button>
      <div className="eyebrow section-eyebrow"><span className="status-dot" /> DESTINATION {destination.number} <span className="slash">/</span> {destination.planet.toUpperCase()}</div>
      <h1 ref={title} tabIndex={-1}>{id === 'about' ? <>Hello, I’m<br /><em>Aditya.</em></> : destination.label + '.'}</h1>
      {id === 'about' && <>
        <p className="section-lead">{profile.introduction}</p>
        <div className="biography">{profile.biography.map(paragraph => <p className="section-copy" key={paragraph}>{paragraph}</p>)}</div>
        <div className="career-highlights" aria-label="Selected work highlights">{profile.highlights.map(highlight => <div className="career-highlight" key={highlight.label}>
          <strong>{highlight.value}</strong><span>{highlight.label}</span><small>{highlight.context}</small>
        </div>)}</div>
        <div className="detail-row"><span>RIGHT NOW</span><div>{profile.role} · {profile.current.company}<small>{profile.current.arrangement}</small><small>{profile.current.focus}</small></div></div>
        <div className="detail-row"><span>EDUCATION</span><div>{profile.education.degree}<small>{profile.education.minor}</small><small>{profile.education.institution} · {profile.education.period}</small><small className="education-honors">{profile.education.honors}</small></div></div>
        <div className="section-actions"><button className="primary-button" onClick={() => onNavigate('projects')}>See selected work <Arrow /></button><button className="text-button" onClick={() => onNavigate('experience')}>Explore my experience <Arrow /></button></div>
      </>}
      {id === 'experience' && <>
        <p className="section-lead">A few stops along the way.</p>
        <p className="section-copy">From research environments and embedded software to full-stack platforms, here’s where I’ve put the work into practice.</p>
        <div className="timeline">{experience.map((item, index) => <article key={item.id} className="timeline-item">
          <span className="timeline-index" aria-hidden="true">0{index + 1}</span>
          <div>
            <div className="timeline-top"><h2>{item.company}</h2><span>{item.period}</span></div>
            <p className="timeline-role">{item.role}</p><small>{item.note}</small>
            <p className="timeline-summary">{item.summary}</p>
            <ul className="work-highlights">{item.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}</ul>
            <TechnologyTags items={item.stack} />
          </div>
        </article>)}</div>
        <button className="primary-button" onClick={() => onNavigate('projects')}>Take a closer look at the work <Arrow /></button>
      </>}
      {id === 'projects' && <>
        <p className="section-lead">The work behind the orbit.</p>
        <p className="section-copy">Selected professional and research projects: the problems I worked on, what I built, and the details that made a difference.</p>
        <div className="project-list">{projects.map((project, index) => <article className="project-card" key={project.id}>
          <div className="project-heading">
            <span className="project-index" aria-hidden="true">0{index + 1}</span>
            <div><p className="project-context">{project.context}</p><h2>{project.title}</h2><span className="project-period">{project.period}</span></div>
          </div>
          <p className="project-summary">{project.summary}</p>
          <p className="project-outcome">{project.outcome}</p>
          <details className="project-details" open={index === 0}>
            <summary>What I worked on<span className="details-indicator" aria-hidden="true" /></summary>
            <ul className="work-highlights">{project.details.map(detail => <li key={detail}>{detail}</li>)}</ul>
          </details>
          <TechnologyTags items={project.stack} />
        </article>)}</div>
        <button className="primary-button" onClick={() => onNavigate('contact')}>Let’s make contact <Arrow /></button>
      </>}
      {id === 'skills' && <>
        <p className="section-lead">The tools in my orbit.</p>
        <p className="section-copy">My recent work centers on React, TypeScript, and .NET. These are the languages, frameworks, and tools I bring from web development, research, and embedded software.</p>
        <div className="skill-groups">{skillGroups.map((group, index) => <section key={group.label} className="skill-group"><h2 className="eyebrow">0{index + 1} / {group.label.toUpperCase()}</h2><p>{group.description}</p><ul className="skill-list">{group.items.map(item => <li className="skill" key={item}>{item}</li>)}</ul></section>)}</div>
        <button className="text-button" onClick={() => onNavigate('projects')}>See these tools in practice <Arrow /></button>
      </>}
      {id === 'contact' && <>
        <p className="section-lead">Have something in mind?<br />Let’s make contact.</p>
        <p className="section-copy">For a software project, a technical conversation, or a new collaboration, send me an email or connect with me on LinkedIn.</p>
        <div className="contact-links"><a href={`mailto:${profile.contact.email}`}><span><small>EMAIL</small>{profile.contact.email}</span><Arrow diagonal /></a><a href={profile.contact.linkedin} target="_blank" rel="noreferrer"><span><small>CONNECT</small>LinkedIn<span className="sr-only"> (opens in a new tab)</span></span><Arrow diagonal /></a></div>
      </>}
      <div className="section-bottom"><span>{profile.name.toUpperCase()}</span><span>A PERSONAL UNIVERSE</span></div>
    </div>
    <span className="planet-watermark" aria-hidden="true">{destination.planet}</span>
  </main>
}
