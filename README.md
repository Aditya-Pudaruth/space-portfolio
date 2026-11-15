# Three.js Portfolio

Aditya Pudaruth’s local portfolio. React, TypeScript, Vite, and Three.js.

## Run locally

Requires Node.js 22.12+ (or Node.js 20.19+).

On Windows, double-click `Start Portfolio.cmd`. It opens a local preview in your browser. Keep its terminal window open while using the preview; close it or press Ctrl+C to stop. If dependencies are missing, the launcher installs them from the lockfile first.

```sh
npm install
npm run dev
```

Open the local URL printed in the terminal. To create a production build, run `npm run build`. To inspect it locally, run `npm run preview`. `npm run check` checks TypeScript.

## Navigation

| Body | Section | Route |
| --- | --- | --- |
| Earth | About | `#/about` |
| Mars | Projects | `#/projects` |
| Jupiter | Experience | `#/experience` |
| Saturn | Skills | `#/skills` |
| Neptune | Contact | `#/contact` |

Earth combines the introduction, professional background, education, and current role. Both navigation menus and destination numbers follow the planets from the inner system outward. Legacy `#/home` links open Earth and are replaced with `#/about` without adding a history entry.

The Sun is the visual centre and has no destination page. Clicking it, or activating its accessible label, triggers a short solar flare and the message “Too hot to land. Enjoy the light show.” The rocket stays on its launchpad and the camera and route stay in place. Reduced motion uses a stationary localized glow. This explicit interaction remains available while ambient motion is paused, and repeated clicks cannot stack eruptions.

The initial view is the solar system, with the rocket resting on an illuminated launchpad. Click a planet label or a destination in the lower navigation to launch the spaceship. The camera follows the approach; during the final descent the rocket turns upright, shrinks toward the visible surface, and lets its exhaust and trail fade before the section opens. Returning fades out the section, smoothly pulls the camera back, and brings the rocket back to its pad before restoring the overview controls. Journeys between sections continue from the current camera position. The quick menu provides a regular navigation alternative. Escape cancels a flight or returns to the solar system. Flights also have cancel and skip controls. Browser Back, Forward, and direct section links work.

Reduced motion uses instant navigation and disables ambient motion. The interface honors the operating system preference and offers an additional toggle. Ambient motion can be paused separately. If WebGL is unavailable, every section remains accessible through the ordinary navigation, and scene labels are hidden.

The overview measures the heading, planet labels, and lower navigation to keep them apart. Compact desktop spacing keeps ordinary browser windows on one screen while preserving the close planet scale. Only cramped windows and small landscape screens extend vertically; the scene and navigation then scroll together. Broad fill lighting softens the planets’ dark sides.

## Where to edit

- `src/content.ts`: five section destinations, the separate visual Sun, body positions, biography, education, career highlights, experience, project descriptions, skills, and contact links.
- `src/App.tsx`: routing, flight state, navigation, and accessibility.
- `src/components/SectionPage.tsx`: section layouts, experience timeline, expandable project details, and skill groups.
- `src/scene/SolarScene.ts`: Three.js scene, camera, ship, flight, and resource lifecycle.
- `src/scene/materials.ts`: local texture loading, planet materials, atmospheric rims, ring shadow, and solar shaders.
- `public/textures/solar-system/`: bundled planet maps and `SOURCES.md` with original URLs, attribution, license, and adaptations.
- `scripts/prepare-planet-textures.ps1`: optional PowerShell 7 helper to download and reproduce the optimized texture assets.
- `src/styles.css`: typography, layouts, and responsive styles.

## Scope and content

The five sections contain a professional biography with education and honors, four career roles with responsibilities and outcomes, five professional and research project descriptions, six skill groups, and email and LinkedIn contact links. The projects cover the configurable bank disbursement platform, internal React component library, locker management platform, cognitive research in VR, and CubeSat flight software.

Career facts, metrics, dates, and contact links were checked against `Current Resume.docx` in the Job Application project on 15 November 2026. The copy expands those facts into portfolio descriptions without adding unsupported results or technologies. Descriptions explain professional work without publishing employer source code. No resume file, application tracker, private application material, API keys, or job-search data is copied into this project.

The composition is an artistic solar-system navigation map; body scales, positions, and orbit paths are illustrative. Each world has its own rotation speed and gentle vertical drift, while its orbit footprint stays fixed to keep destinations easy to select. Labels follow the drift. Saturn's rings share its 27° axial tilt, forming an oblique ellipse that stays steady while its surface rotates. No scientific accuracy is implied.

The Sun and five planets use high resolution maps from [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted 4096 × 2048 maps are used on desktop; 2048 × 1024 maps are selected when the scene starts on a phone, on devices reporting 4 GB of memory or less, or when the GPU cannot support 4K textures. Neptune and supporting material maps are 2K throughout. The source collection reconstructs some unmapped areas and adjusts colors. Original dimensions and transformations are recorded in the bundled `SOURCES.md`, with a visible Texture credits link in the footer.

Earth has a separately rotating cloud layer, a blue atmospheric rim, ocean roughness, and city lights masked to its night hemisphere. Mars has subtle relief derived from its surface colors; this is an artistic material mask, not measured terrain. Jupiter and Saturn use detailed cloud bands and storms. Saturn's alpha-textured rings include an analytic shadow cast by the planet. The Sun combines its source map with subtle animated surface flow, limb shading, and a layered corona, while preserving the click-triggered flare. Motion preferences pause surface flow, cloud movement, and corona animation together.

Maps are bundled locally, with no external texture requests at runtime. Small placeholders keep navigation available as maps load or if a file fails. Each scene owns its textures and pending load handlers, including React Strict Mode cleanup. The spaceship and launchpad are generated in code. Google Fonts supplies DM Sans and Space Grotesk, with local system fallbacks if offline. The website has no backend, analytics, form submission, or deployment configured.

## Validation

The high resolution texture update passed the production build, including TypeScript checks. The production output was checked at 1280 × 900 and 390 × 844 with no horizontal or vertical overflow and clearance between planet labels and the lower navigation. All five destinations and returns were verified with reduced motion; the animated Earth approach was also checked. Sun feedback was checked while ambient motion was paused and with reduced motion enabled. The credits page and locally bundled maps were verified, with no application or shader warnings or errors during the final browser checks. Desktop and phone previews are saved as `preview-high-quality-planets.jpg` and `preview-high-quality-planets-phone.jpg`.

The resume content update passed the production build, including TypeScript checks. All five populated sections were checked at 1280 × 900 and 390 × 844 with no horizontal overflow, correct heading focus on navigation, four experience entries, five project entries, and six skill groups. Project details were verified to expand and collapse with Enter. Email and LinkedIn destinations were checked, and the browser reported no application errors or warnings during these checks.

The production build and TypeScript checks passed after the five-destination map, solar-flare, and responsive overview updates. Browser measurements confirmed zero vertical overflow at 2560 × 1440, 1920 × 1080 / 1000 / 900, 1600 × 900, 1536 × 730 / 700, 1440 × 900 / 650, 1366 × 768 / 600, 1280 × 720 / 600, 1024 × 768, 714 × 668, 390 × 844, and 375 × 667. Planet labels retained clearance above the lower navigation. At 320 × 568 and 844 × 390, scrolling preserved access to the full overview.

Browser checks verified all five planet/section associations and animated returns, complete Earth and Jupiter approaches, skipped approaches for the remaining planets, the combined Earth introduction, legacy Home link canonicalization, and quick-menu order. Sun checks covered normal and reduced-motion feedback, repeated clicks, activation while ambient motion is paused, unchanged routes, and clearing feedback on navigation. The scene and flare were inspected in the desktop preview and at 390 × 844 with no application or shader errors. The earlier surface-update checks also covered cancelled flights, section-to-section travel, browser Back and Forward, Escape, and stable paused labels. The WebGL-unavailable fallback is implemented but was not simulated during browser verification.
