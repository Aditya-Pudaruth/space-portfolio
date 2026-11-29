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
  id: 'sun', planet: 'Sun', label: 'Light burst', number: '', color: '#efb373', description: 'Too hot to land. Tap the Sun for a burst of light.', size: 1.55, position: [-6.8, 0, 0], orbit: 0,
}

// Navigation follows the planets from the inner system outward.
export const destinations: Destination[] = [
  { id: 'about', planet: 'Earth', label: 'About', number: '01', color: '#83b4d0', description: 'A little more about the person behind the code.', size: 0.78, position: [-2.7, 0, 2.1], orbit: 4.6 },
  { id: 'projects', planet: 'Mars', label: 'Projects', number: '02', color: '#d18768', description: 'Selected projects, technical challenges, and contributions.', size: 0.48, position: [0.4, 0, -1.4], orbit: 7.3 },
  { id: 'experience', planet: 'Jupiter', label: 'Experience', number: '03', color: '#d8b594', description: 'Professional experience across web platforms and research software.', size: 1.12, position: [3.8, 0, 2], orbit: 11.2 },
  { id: 'skills', planet: 'Saturn', label: 'Skills', number: '04', color: '#c5b38e', description: 'Technical skills and their application in my work.', size: 0.78, position: [7.3, 0, -2.5], orbit: 14.3 },
  { id: 'contact', planet: 'Neptune', label: 'Contact', number: '05', color: '#7795de', description: 'Get in touch about a role, a project, or an idea.', size: 0.57, position: [10.8, 0, 1.1], orbit: 18.1 },
]

export const celestialBodies: CelestialBody[] = [sun, ...destinations]

// Career facts come from the resume-backed content already in this portfolio.
// Keep personal contributions distinct from project scope and shared results.
// Use interview answers as source material, not as publication-ready copy.
export const profile = {
  name: 'Aditya Pudaruth',
  role: 'Senior Software Developer',
  introduction: 'I’m a full stack developer with a focus on React and NestJS.',
  biography: [
    'At Yeep Locker, I develop web interfaces, backend services, and APIs for a locker management platform. I also own the design and implementation of the Zendesk integration with Yeep Latch.',
    'At Dayforce, I developed a configurable bank disbursement platform in 2024–2025. I later contributed to an internal React component library in 2025–2026, working on reusable components, accessibility, and developer documentation.',
    'I studied computer science with a minor in mathematics at Rhodes College. My earlier work includes VR environments for cognitive research and C flight software for a CubeSat project in collaboration with NASA.',
  ],
  current: {
    company: 'Yeep Locker',
    arrangement: 'UK contract through Resolvable · July 2026 — Present',
    focus: 'Developing React and NestJS applications and the Zendesk–Yeep Latch API integration.',
  },
  education: {
    degree: 'Bachelor of Science in Computer Science',
    minor: 'Minor in Mathematics',
    institution: 'Rhodes College · Tennessee, USA',
    period: 'August 2020 — May 2023',
    honors: 'Graduated cum laude · Full-tuition Presidential Scholarship',
  },
  highlights: [
    { value: '20+', label: 'clients supported', context: 'Dayforce bank disbursement platform' },
    { value: '1–2 days', label: 'per bank template setup', context: 'Reduced from months of custom development' },
    { value: '25+', label: 'UI component types', context: 'Shared library with 10+ variations per type' },
  ],
  contact: {
    email: 'aditya.fb20@gmail.com',
    linkedin: 'https://www.linkedin.com/in/aditya-pudaruth',
  },
}

export interface ExperienceOutcome {
  label: string
  text: string
}

export interface ExperienceAssignment {
  title: string
  period?: string
  summary?: string
  highlights: string[]
  outcome?: ExperienceOutcome
}

export interface Experience {
  id: string
  company: string
  role: string
  period: string
  note: string
  summary: string
  highlights: string[]
  assignments?: ExperienceAssignment[]
  outcome?: ExperienceOutcome
  stack: string[]
}

export const experience: Experience[] = [
  {
    id: 'yeep-locker',
    company: 'Yeep Locker',
    role: 'Senior Software Developer',
    period: 'July 2026 — Present',
    note: 'UK · Contract through Resolvable',
    summary: 'I develop and maintain a locker management platform across its React frontend, NestJS services, and application data layer. The role combines full stack feature development, API integration, testing, and direct collaboration with UK stakeholders.',
    highlights: [
      'Implement React and TypeScript interfaces alongside NestJS controllers and services for application features.',
      'Develop backend business logic, request validation, and database access using TypeORM and MySQL.',
      'Maintain automated tests with Jest and investigate issues across the frontend, backend, and APIs.',
      'Work directly with UK stakeholders to clarify requirements and translate them into application changes.',
    ],
    assignments: [
      {
        title: 'Zendesk–Yeep Latch integration',
        period: 'Ongoing',
        summary: 'I independently design and implement the Zendesk integration component and its API connection to Yeep Latch.',
        highlights: [
          'Develop workflows for creating Latch jobs from Zendesk and synchronizing updates between the systems.',
          'Implement API connectivity and operational alerts as part of the integration scope.',
        ],
        outcome: { label: 'Development status', text: 'The integration is partially implemented and remains in active development.' },
      },
    ],
    stack: ['React', 'TypeScript', 'NestJS', 'REST APIs', 'MySQL', 'TypeORM', 'Jest'],
  },
  {
    id: 'dayforce',
    company: 'Dayforce',
    role: 'Software Developer III',
    period: 'December 2023 — April 2026',
    note: 'Mauritius',
    summary: 'I developed enterprise payroll software across the data model, React interface, and C#/.NET services. After completing the disbursement project, I contributed to Dayforce’s shared React component library.',
    highlights: [],
    assignments: [
      {
        title: 'Configurable bank disbursement platform',
        period: '2024 — 2025',
        summary: 'The platform replaced custom bank file generation with reusable templates, mappings, and validation rules.',
        highlights: [
          'Designed the database model for bank templates, field mappings, transformations, conditional rules, repeating structures, and file-generation metadata.',
          'Built a React and TypeScript mapping interface with React Flow to connect payroll fields to bank templates.',
          'Implemented C#/.NET services for validation and file generation using ASP.NET MVC and Web API.',
          'Developed XML generation from XSD templates, evaluating and refining implementation approaches against the required bank scenarios.',
          'Authored CI/CD pipelines for both the frontend and backend applications.',
        ],
        outcome: { label: 'Impact', text: 'Reduced bank template setup from months of custom development to 1–2 days of configuration and validation. The platform supported 20+ clients across North America and Mauritius.' },
      },
      {
        title: 'Internal React component library',
        period: '2025 — 2026',
        highlights: [
          'Implemented and refactored reusable React and TypeScript components and their variations.',
          'Documented component variations and usage in Storybook while maintaining accessibility standards.',
          'Used AI coding agents to support component scaffolding, refactoring, documentation, and Storybook coverage.',
        ],
        outcome: { label: 'Library scope', text: 'Contributed to a shared library comprising 25+ component types, with 10+ variations per type.' },
      },
    ],
    stack: ['React', 'TypeScript', 'React Flow', 'C# / .NET', 'ASP.NET Core', 'ASP.NET MVC / Web API', 'Entity Framework / EF Core', 'LINQ', 'SQL Server', 'NUnit', 'Storybook', 'Azure DevOps', 'CI/CD'],
  },
  {
    id: 'vr-research',
    company: 'VR Research',
    role: 'Software Developer & Tester',
    period: 'August 2022 — June 2023',
    note: 'USA · Cognitive research',
    summary: 'I developed and tested interactive VR environments for cognitive research experiments using Unity, OpenVR, and head-mounted displays. The work combined reusable software modules with iterative changes to experimental environments.',
    highlights: [
      'Implemented reusable, object-oriented modules to support interactive research environments.',
      'Adapted the software to evolving experimental requirements across successive research iterations.',
      'Tested updated environments and investigated stability, usability, and reliability issues.',
    ],
    outcome: { label: 'Research support', text: 'Resolved 100+ software issues across research iterations, improving the stability, usability, and reliability of the experimental environments.' },
    stack: ['Unity', 'OpenVR', 'Virtual reality', 'Testing'],
  },
  {
    id: 'cubesat',
    company: 'Rhodes CubeSat Project',
    role: 'Software Developer',
    period: 'September 2021 — May 2022',
    note: 'USA · In collaboration with NASA',
    summary: 'I contributed embedded C flight software to the Rhodes College CubeSat project in collaboration with NASA. The mission was intended to collect solar activity data, including solar flare measurements.',
    highlights: [
      'Developed and optimized embedded C software within fixed memory and flash storage limits.',
      'Followed NASA specifications, testing standards, and reliability requirements throughout development.',
    ],
    outcome: { label: 'Hardware constraints', text: 'Worked within a hardware budget of 32 MB RAM and 1 MB flash storage.' },
    stack: ['C', 'Embedded software', 'Flight software', 'Testing'],
  },
]

export interface Project {
  id: string
  title: string
  context: string
  period: string
  summary: string
  contribution: string
  outcomeLabel: string
  outcome: string
  details: { title: string; text: string }[]
  stack: string[]
}

export const projects: Project[] = [
  {
    id: 'bank-disbursement',
    title: 'Configurable bank disbursement platform',
    context: 'Dayforce · Enterprise payroll',
    period: '2024 — 2025',
    summary: 'Bank disbursement files vary in format, structure, and validation rules. This platform replaced bank-specific generation code with reusable templates and configurable mappings.',
    contribution: 'I designed the database model, built the React and TypeScript mapping interface, and implemented .NET services for validation and file generation.',
    outcomeLabel: 'Outcome',
    outcome: 'The platform reduced bank template setup from months of custom development to 1–2 days of configuration and validation, supporting 20+ clients across North America and Mauritius.',
    details: [
      { title: 'XML generation from XSD schemas', text: 'A central challenge was generating populated XML documents from XSD templates. The backend needed to interpret the schema, construct the XML structure, and insert the correct payroll data.' },
      { title: 'Evaluating generation approaches', text: 'We evaluated several approaches against the project requirements. Each exposed different limitations, and we refined the generation process to support the required scenarios.' },
      { title: 'Configurable rules and mappings', text: 'The data model represented field mappings, transformations, conditional logic, and repeating nodes. A React Flow interface connected payroll fields to templates, and the .NET engine applied those mappings during file generation.' },
    ],
    stack: ['React', 'TypeScript', 'React Flow', 'C# / .NET', 'ASP.NET MVC', 'Web API', 'XML / XSD'],
  },
  {
    id: 'locker-platform',
    title: 'Zendesk–Yeep Latch integration',
    context: 'Yeep Locker · Contract through Resolvable',
    period: 'Ongoing',
    summary: 'The integration is designed to support Latch job creation from Zendesk, synchronize updates between the systems, and provide operational alerts.',
    contribution: 'I independently design and implement the Zendesk integration with Yeep Latch.',
    outcomeLabel: 'Development status',
    outcome: 'The integration is partially implemented and remains in active development.',
    details: [
      { title: 'Job creation', text: 'The Zendesk workflow is being extended to create jobs in Yeep Latch through its APIs.' },
      { title: 'Status synchronization and alerts', text: 'The integration is designed to exchange updates between the two systems and surface alerts as jobs progress.' },
    ],
    stack: ['React', 'NestJS', 'REST APIs'],
  },
  {
    id: 'component-library',
    title: 'Internal React component library',
    context: 'Dayforce · UI engineering',
    period: '2025 — 2026',
    summary: 'The internal library provided reusable React and TypeScript components with documented variations and accessibility requirements. I joined this project after completing the disbursement work.',
    contribution: 'I implemented and refactored React and TypeScript components, documented their variations in Storybook, and maintained accessibility standards.',
    outcomeLabel: 'Library scope',
    outcome: 'The shared library included 25+ component types, with 10+ variations per type.',
    details: [
      { title: 'Development workflow', text: 'I used AI coding agents to support component scaffolding, refactoring, documentation, and Storybook coverage throughout development.' },
    ],
    stack: ['React', 'TypeScript', 'Storybook', 'Accessibility', 'AI coding agents'],
  },
  {
    id: 'vr-environments',
    title: 'Virtual reality for cognitive research',
    context: 'Research · USA',
    period: '2022 — 2023',
    summary: 'Interactive VR environments supported cognitive research experiments using head-mounted displays. The software was adapted as experimental requirements evolved.',
    contribution: 'I developed reusable Unity and OpenVR modules and tested the environments throughout successive research iterations.',
    outcomeLabel: 'Research outcomes',
    outcome: 'I resolved 100+ software issues across research iterations, improving stability, usability, and reliability.',
    details: [],
    stack: ['Unity', 'OpenVR', 'Virtual reality', 'Testing'],
  },
  {
    id: 'cubesat-flight',
    title: 'CubeSat flight software',
    context: 'Rhodes College · In collaboration with NASA',
    period: '2021 — 2022',
    summary: 'The Rhodes College CubeSat project was designed to collect solar activity data, including solar flare measurements.',
    contribution: 'I developed and optimized C flight software within the hardware’s memory and flash storage limits, following NASA specifications and testing requirements.',
    outcomeLabel: 'Operating constraints',
    outcome: 'The hardware budget was 32 MB RAM and 1 MB flash storage.',
    details: [],
    stack: ['C', 'Embedded software', 'Flight software'],
  },
]

export interface SkillGroup {
  label: string
  context: string
  description: string
  capabilities?: string[]
  items: string[]
}

export const skillGroups: SkillGroup[] = [
  {
    label: 'Frontend development',
    context: 'React · Next.js · TypeScript',
    description: 'I develop React and Next.js interfaces, including locker management screens, reusable components, and visual configuration tools.',
    capabilities: [
      'Application screens and routing with React, Next.js, and React Router.',
      'Visual data mapping with React Flow and integration with backend APIs.',
    ],
    items: ['React', 'Next.js', 'TypeScript', 'JavaScript', 'React Router', 'React Flow'],
  },
  {
    label: 'State, forms, and server data',
    context: 'Client state · Forms · Server data',
    description: 'I manage client state, API data, and form workflows across React applications.',
    capabilities: [
      'Client state management with Redux and Redux Toolkit, and server data management with TanStack Query.',
      'Form development with Formik and React Hook Form.',
    ],
    items: ['Redux', 'Redux Toolkit', 'TanStack Query (React Query)', 'Formik', 'React Hook Form'],
  },
  {
    label: 'UI components and styling',
    context: 'Application UI · Dayforce component library, 2025–2026',
    description: 'My UI work includes application styling and shared components documented in Storybook. At Dayforce, I contributed to component implementation, accessibility, and developer documentation.',
    capabilities: [
      'Component implementation, refactoring, and variation coverage in Storybook.',
      'Application styling with Tailwind CSS, Material UI, and Headless UI.',
      'Accessibility standards applied throughout component development.',
    ],
    items: ['Tailwind CSS', 'Material UI', 'Headless UI', 'Storybook', 'Accessibility'],
  },
  {
    label: 'NestJS backend development',
    context: 'API development · Business logic · Data access',
    description: 'I develop NestJS APIs and application services, with responsibility for business logic, validation, and database access.',
    capabilities: [
      'API controllers and business services organized into modules.',
      'Providers, dependency injection, DTOs, and request validation through pipes.',
      'Data access with TypeORM entities, repositories, and query builders.',
    ],
    items: ['NestJS', 'Node.js', 'TypeScript', 'Controllers and services', 'Modules', 'Providers', 'Dependency injection', 'DTOs', 'Validation pipes', 'TypeORM'],
  },
  {
    label: 'C# and .NET backend development',
    context: 'Professional .NET work · Bank disbursement, 2024–2025',
    description: 'My .NET experience covers application services, data access, and file generation, including the engine behind Dayforce’s configurable disbursement platform.',
    capabilities: [
      'API and service development with ASP.NET Core, MVC, Web API, and dependency injection.',
      'Configurable validation and XML generation from XSD templates.',
    ],
    items: ['C#', '.NET', 'ASP.NET Core', 'ASP.NET MVC', 'ASP.NET Web API', 'Dependency injection', 'XML / XSD'],
  },
  {
    label: 'Databases and data modeling',
    context: 'MySQL and SQL Server · TypeORM and EF Core',
    description: 'I model relational data and implement data access in Node.js and .NET applications.',
    capabilities: [
      'Entities, repositories, and queries with TypeORM, and data access with Entity Framework, EF Core, and LINQ.',
      'SQL queries and stored procedures for application data access.',
      'Configuration models for field mappings, transformations, conditional rules, and repeating structures.',
    ],
    items: ['SQL', 'MySQL', 'Microsoft SQL Server', 'TypeORM', 'TypeORM QueryBuilder', 'Entity Framework / EF Core', 'LINQ', 'Stored procedures', 'Data modeling'],
  },
  {
    label: 'APIs, integrations, and messaging',
    context: 'Service integration · API contracts · Messaging',
    description: 'I develop service integrations using APIs, OAuth, and webhooks. I also work with Kafka for backend messaging, and my current responsibilities include the Zendesk–Yeep Latch integration.',
    capabilities: [
      'Service integration with REST APIs, OAuth, and webhooks.',
      'API contracts and documentation with OpenAPI.',
      'Kafka messaging in backend applications.',
    ],
    items: ['REST APIs', 'OAuth', 'Webhooks', 'OpenAPI', 'Kafka', 'SOAP'],
  },
  {
    label: 'Testing and debugging',
    context: 'JavaScript and TypeScript · .NET · API debugging',
    description: 'I use Jest for JavaScript and TypeScript testing, NUnit for .NET tests, and Postman for API investigation.',
    capabilities: [
      'Automated testing during feature development and maintenance.',
      'Technical investigation across frontend, backend, and API layers.',
    ],
    items: ['Jest', 'NUnit', 'Automated testing', 'Postman', 'Debugging'],
  },
  {
    label: 'Delivery and development tools',
    context: 'Azure DevOps · CI/CD · Development tooling',
    description: 'My delivery experience includes Azure DevOps, Docker, and CI/CD pipelines I developed for the disbursement platform’s frontend and backend.',
    capabilities: [
      'Version control, issue tracking, and package management with Git, Jira, and npm.',
      'Component scaffolding, refactoring, documentation, and Storybook coverage with AI coding agents.',
    ],
    items: ['Azure DevOps', 'CI/CD', 'Docker', 'Git', 'Jira', 'npm', 'AI coding agents'],
  },
  {
    label: 'Earlier research and embedded work',
    context: 'VR research · Rhodes CubeSat Project · 2021–2023',
    description: 'My earlier projects covered Unity and OpenVR research environments and embedded C flight software. I also have experience with Python, Java, and C++.',
    capabilities: [
      'VR environment development and testing through successive research iterations.',
      'Embedded C development within memory, flash storage, and testing constraints.',
    ],
    items: ['C', 'Python', 'Java', 'C++', 'Unity', 'OpenVR', 'Embedded software', 'Testing'],
  },
]

export function destinationFromHash(): DestinationId | null {
  const id = window.location.hash.replace('#/', '').replace('#', '')
  if (id === 'home') return 'about'
  return destinations.some(destination => destination.id === id) ? id as DestinationId : null
}
