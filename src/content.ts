export type DestinationId = 'about' | 'experience' | 'skills' | 'projects' | 'contact'
export type CelestialBodyId = DestinationId | 'sun'

export interface CelestialBody {
  id: CelestialBodyId
  planet: string
  label: string
  number: string
  color: string
  description: string
  size: number
  position: [number, number, number]
  orbit: number
}

export interface Destination extends CelestialBody {
  id: DestinationId
}

// The Sun belongs to the scene, while only planets open portfolio sections.
export const sun: CelestialBody = {
  id: 'sun', planet: 'Sun', label: 'Solar flare', number: '', color: '#efb373', description: 'Too hot to land. Tap the Sun for a little light show.', size: 1.55, position: [-6.8, 0, 0], orbit: 0,
}

// Navigation follows the planets from the inner system outward.
export const destinations: Destination[] = [
  { id: 'about', planet: 'Earth', label: 'About', number: '01', color: '#83b4d0', description: 'A little more about the person behind the code.', size: 0.78, position: [-2.7, 0, 2.1], orbit: 4.6 },
  { id: 'projects', planet: 'Mars', label: 'Projects', number: '02', color: '#d18768', description: 'A closer look at things I have built.', size: 0.48, position: [0.4, 0, -1.4], orbit: 7.3 },
  { id: 'experience', planet: 'Jupiter', label: 'Experience', number: '03', color: '#d8b594', description: 'The places, people, and systems along the way.', size: 1.12, position: [3.8, 0, 2], orbit: 11.2 },
  { id: 'skills', planet: 'Saturn', label: 'Skills', number: '04', color: '#c5b38e', description: 'The tools and technologies in my orbit.', size: 0.78, position: [7.3, 0, -2.5], orbit: 14.3 },
  { id: 'contact', planet: 'Neptune', label: 'Contact', number: '05', color: '#7795de', description: 'Every good collaboration starts with a hello.', size: 0.57, position: [10.8, 0, 1.1], orbit: 18.1 },
]

export const celestialBodies: CelestialBody[] = [sun, ...destinations]

// Professional content is grounded in Current Resume.docx, reviewed November 2026.
// Project descriptions explain the work without including employer source code.
export const profile = {
  name: 'Aditya Pudaruth',
  role: 'Senior Software Developer',
  introduction: 'I build the interface and the systems behind it.',
  biography: [
    'I’m Aditya Pudaruth, a software developer working across React, TypeScript, and .NET. My work includes configurable payroll systems, a locker management platform, and reusable UI components. I enjoy taking a problem from its requirements through the data model, APIs, and interface to working software.',
    'Before working on web platforms, I developed virtual reality environments for cognitive research and C-based flight software for a CubeSat project in collaboration with NASA. That experience still shapes how I think about usability, testing, and working within technical constraints.',
  ],
  current: {
    company: 'Yeep Locker',
    arrangement: 'UK contract through Resolvable · July 2026 — Present',
    focus: 'Building and maintaining an end-to-end locker management platform.',
  },
  education: {
    degree: 'Bachelor of Science in Computer Science',
    minor: 'Minor in Mathematics',
    institution: 'Rhodes College · Tennessee, USA',
    period: 'August 2020 — May 2023',
    honors: 'Graduated cum laude · Full-tuition Presidential Scholarship',
  },
  highlights: [
    { value: '20+', label: 'clients supported', context: 'By the bank disbursement platform at Dayforce' },
    { value: '1–2 days', label: 'to set up a bank template', context: 'Down from months of custom development' },
    { value: '25+', label: 'UI component types', context: 'With 10+ variations each in an internal library' },
  ],
  contact: {
    email: 'aditya.fb20@gmail.com',
    linkedin: 'https://www.linkedin.com/in/aditya-pudaruth',
  },
}

export interface Experience {
  id: string
  company: string
  role: string
  period: string
  note: string
  summary: string
  highlights: string[]
  stack: string[]
}

export const experience: Experience[] = [
  {
    id: 'yeep-locker',
    company: 'Yeep Locker',
    role: 'Senior Software Developer',
    period: 'July 2026 — Present',
    note: 'UK · Contract through Resolvable',
    summary: 'Developing and maintaining an end-to-end locker management platform.',
    highlights: [
      'Work across the React frontend, NestJS backend, and REST APIs to deliver production-ready functionality.',
      'Collaborate directly with UK stakeholders to refine requirements and investigate technical issues.',
    ],
    stack: ['React', 'NestJS', 'REST APIs'],
  },
  {
    id: 'dayforce',
    company: 'Dayforce',
    role: 'Software Developer III',
    period: 'December 2023 — April 2026',
    note: 'Mauritius',
    summary: 'Architected and delivered a configurable bank disbursement platform, replacing hardcoded payroll file generation with reusable templates.',
    highlights: [
      'Reduced new bank template setup from months of custom development to configuration and validation within 1–2 days, supporting 20+ clients across North America and Mauritius.',
      'Designed the database model, built a drag-and-drop mapping interface, and developed the C#/.NET services and rule-based file-generation engine.',
      'Accelerated an internal React/TypeScript UI library with 25+ component types and 10+ variations each, using AI coding agents for scaffolding, refactoring, documentation, and Storybook coverage while maintaining accessibility standards.',
    ],
    stack: ['React', 'TypeScript', 'React Flow', 'C# / .NET', 'ASP.NET', 'Storybook'],
  },
  {
    id: 'vr-research',
    company: 'OpenVR & Unity research',
    role: 'Software Developer & Tester',
    period: 'August 2022 — June 2023',
    note: 'USA · Cognitive research',
    summary: 'Developed interactive virtual reality environments for cognitive research experiments using head-mounted displays.',
    highlights: [
      'Built object-oriented VR modules with Unity and OpenVR to support evolving research experiments.',
      'Resolved 100+ issues across multiple research iterations, improving stability, usability, and reliability.',
    ],
    stack: ['Unity', 'OpenVR', 'Virtual reality', 'Testing'],
  },
  {
    id: 'cubesat',
    company: 'Rhodes CubeSat Project',
    role: 'Software Developer',
    period: 'September 2021 — May 2022',
    note: 'USA · In collaboration with NASA',
    summary: 'Developed C-based flight software for a CubeSat mission to collect solar activity data, including solar flare measurements.',
    highlights: [
      'Optimized embedded software to operate within 32 MB RAM and 1 MB flash storage.',
      'Followed NASA specifications, testing standards, and reliability requirements during development.',
    ],
    stack: ['C', 'Embedded software', 'Flight software', 'Testing'],
  },
]

export interface Project {
  id: string
  title: string
  context: string
  period: string
  summary: string
  outcome: string
  details: string[]
  stack: string[]
}

export const projects: Project[] = [
  {
    id: 'bank-disbursement',
    title: 'Configurable bank disbursement platform',
    context: 'Dayforce · Enterprise payroll',
    period: '2023 — 2026',
    summary: 'I architected and delivered a platform that turns bank-specific payroll file generation into reusable configuration. It brought the database model, mapping interface, validation, and generation services together in one workflow.',
    outcome: 'New bank templates in 1–2 days instead of months of custom development, supporting 20+ clients across North America and Mauritius.',
    details: [
      'Designed a database model for bank templates, field mappings, transformation rules, conditional logic, repeating nodes, and file-generation metadata.',
      'Built a React and TypeScript drag-and-drop interface with React Flow to map payroll fields to XML/XSD, CSV, flat-file, and PDF-based bank templates.',
      'Developed C#/.NET services with ASP.NET MVC and Web API, including a rule-based engine to populate templates, apply validation rules, and generate disbursement files.',
    ],
    stack: ['React', 'TypeScript', 'React Flow', 'C# / .NET', 'ASP.NET MVC', 'Web API'],
  },
  {
    id: 'component-library',
    title: 'Internal React component library',
    context: 'Dayforce · UI engineering',
    period: '2023 — 2026',
    summary: 'I helped accelerate an internal React and TypeScript UI library, using AI coding agents across implementation and documentation while maintaining accessibility standards.',
    outcome: '25+ component types, with 10+ variations each.',
    details: [
      'Used AI coding agents for component scaffolding and refactoring.',
      'Worked on documentation and Storybook coverage for component variations.',
      'Maintained accessibility standards as the library expanded.',
    ],
    stack: ['React', 'TypeScript', 'Storybook', 'Accessibility', 'AI coding agents'],
  },
  {
    id: 'locker-platform',
    title: 'End-to-end locker management',
    context: 'Yeep Locker · Contract through Resolvable',
    period: 'July 2026 — Present',
    summary: 'I develop and maintain a locker management platform across its React frontend, NestJS backend, and REST APIs, working directly with UK stakeholders.',
    outcome: 'Ongoing development and maintenance of production-ready functionality.',
    details: [
      'Refine requirements with stakeholders to understand the functionality the platform needs.',
      'Investigate technical issues and deliver changes across the application.',
    ],
    stack: ['React', 'NestJS', 'REST APIs'],
  },
  {
    id: 'vr-environments',
    title: 'Virtual reality for cognitive research',
    context: 'Research · USA',
    period: '2022 — 2023',
    summary: 'I developed interactive environments in Unity and OpenVR for cognitive research experiments using head-mounted displays, building object-oriented modules as the research evolved.',
    outcome: '100+ issues resolved across research iterations to improve stability, usability, and reliability.',
    details: [
      'Built interactive VR environments and reusable object-oriented modules for research experiments.',
      'Tested and refined the environments across multiple research iterations.',
    ],
    stack: ['Unity', 'OpenVR', 'Virtual reality', 'Testing'],
  },
  {
    id: 'cubesat-flight',
    title: 'CubeSat flight software',
    context: 'Rhodes College · In collaboration with NASA',
    period: '2021 — 2022',
    summary: 'I developed C-based flight software for a CubeSat mission designed to collect solar activity data, including solar flare measurements.',
    outcome: 'Software optimized for 32 MB RAM and 1 MB flash storage.',
    details: [
      'Worked within tight memory and flash constraints during embedded software development.',
      'Followed NASA specifications, testing standards, and reliability requirements.',
    ],
    stack: ['C', 'Embedded software', 'Flight software'],
  },
]

export const skillGroups = [
  { label: 'Languages', description: 'For web applications, services, and research software.', items: ['TypeScript', 'JavaScript', 'C#', 'Python', 'Java', 'C++', 'C'] },
  { label: 'Frontend & UI', description: 'Interfaces, reusable components, and accessible interactions.', items: ['React', 'Redux', 'Formik', 'Material UI', 'Headless UI', 'Tailwind CSS', 'React Flow', 'Storybook', 'Accessibility'] },
  { label: 'Backend & APIs', description: 'Application services and the integrations behind them.', items: ['C# / .NET', 'ASP.NET MVC', 'ASP.NET Web API', 'REST', 'Node.js', 'NestJS', 'SOAP'] },
  { label: 'Data & delivery', description: 'Database work, cloud tooling, and delivery workflows.', items: ['SQL', 'MSSQL', 'TypeORM', 'Azure', 'Docker', 'CI/CD'] },
  { label: 'Development tools', description: 'Tools for collaboration, debugging, and implementation.', items: ['Git', 'Jira', 'Postman', 'NPM', 'AI coding agents'] },
  { label: 'Research & embedded', description: 'Experience beyond the browser.', items: ['Unity', 'OpenVR', 'Virtual reality', 'Embedded C', 'Flight software', 'Testing'] },
]

export function destinationFromHash(): DestinationId | null {
  const id = window.location.hash.replace('#/', '').replace('#', '')
  if (id === 'home') return 'about'
  return destinations.some(destination => destination.id === id) ? id as DestinationId : null
}
