import type { DestinationId } from '../content'

export const TAU = Math.PI * 2
const radians = Math.PI / 180

export type MoonSurface = 'lunar' | 'rock' | 'sulfur' | 'fractured-ice' | 'cratered-ice' | 'dark-ice' | 'haze' | 'triton'

export interface MoonDefinition {
  name: string
  radiusKm: number
  semiMajorKm: number
  periodDays: number
  eccentricity: number
  inclinationDeg: number
  // Only the Moon uses the ecliptic; the others use their planet's equatorial/Laplace plane.
  plane: 'ecliptic' | 'equatorial'
  nodeDeg: number
  periapsisDeg: number
  phase: number
  surface: MoonSurface
  // Display distances/radii in planet radii. Distances are compressed and small moons enlarged.
  displayOrbit: number
  displayRadius: number
  irregular?: [number, number, number]
}

export interface PlanetNeighborhood {
  radiusKm: number
  obliquityDeg: number
  daysPerSecond: number
  moons: readonly MoonDefinition[]
}

// Rounded JPL mean elements and mean radii, checked November 2026.
// https://ssd.jpl.nasa.gov/sats/elem/ and https://ssd.jpl.nasa.gov/sats/phys_par/
// These describe representative orbits, not an ephemeris for today's sky.
export const neighborhoods: Record<DestinationId, PlanetNeighborhood> = {
  about: {
    radiusKm: 6371, obliquityDeg: 23.44, daysPerSecond: 27.322 / 160,
    moons: [
      { name: 'Moon', radiusKm: 1737.4, semiMajorKm: 384400, periodDays: 27.322, eccentricity: 0.0554, inclinationDeg: 5.16, plane: 'ecliptic', nodeDeg: 125.08, periapsisDeg: 318.15, phase: 3.45, surface: 'lunar', displayOrbit: 2.12, displayRadius: 1737.4 / 6371 },
    ],
  },
  projects: {
    radiusKm: 3389.5, obliquityDeg: 25.19, daysPerSecond: 0.3187 / 26,
    moons: [
      { name: 'Phobos', radiusKm: 11.08, semiMajorKm: 9375, periodDays: 0.3187, eccentricity: 0.015, inclinationDeg: 1.1, plane: 'equatorial', nodeDeg: 169.2, periapsisDeg: 216.3, phase: 1.4, surface: 'rock', displayOrbit: 1.48, displayRadius: 0.085, irregular: [1.25, 1, 0.82] },
      { name: 'Deimos', radiusKm: 6.2, semiMajorKm: 23457, periodDays: 1.2625, eccentricity: 0.0003, inclinationDeg: 1.8, plane: 'equatorial', nodeDeg: 54.3, periapsisDeg: 0, phase: 4.4, surface: 'rock', displayOrbit: 2.12, displayRadius: 0.056, irregular: [1.2, 1, 0.85] },
    ],
  },
  experience: {
    radiusKm: 69911, obliquityDeg: 3.13, daysPerSecond: 1.762732 / 44,
    moons: [
      { name: 'Io', radiusKm: 1821.6, semiMajorKm: 421800, periodDays: 1.762732, eccentricity: 0.004, inclinationDeg: 0.04, plane: 'equatorial', nodeDeg: 0, periapsisDeg: 49.1, phase: 0.5, surface: 'sulfur', displayOrbit: 2.08, displayRadius: 0.072 },
      { name: 'Europa', radiusKm: 1560.8, semiMajorKm: 671100, periodDays: 3.525463, eccentricity: 0.009, inclinationDeg: 0.5, plane: 'equatorial', nodeDeg: 184, periapsisDeg: 45, phase: 2.15, surface: 'fractured-ice', displayOrbit: 2.48, displayRadius: 0.062 },
      { name: 'Ganymede', radiusKm: 2634.1, semiMajorKm: 1070400, periodDays: 7.155588, eccentricity: 0.001, inclinationDeg: 0.2, plane: 'equatorial', nodeDeg: 58.5, periapsisDeg: 198.3, phase: 1.2, surface: 'cratered-ice', displayOrbit: 2.92, displayRadius: 0.104 },
      { name: 'Callisto', radiusKm: 2410.3, semiMajorKm: 1882700, periodDays: 16.69044, eccentricity: 0.007, inclinationDeg: 0.3, plane: 'equatorial', nodeDeg: 309.1, periapsisDeg: 43.8, phase: 4.9, surface: 'dark-ice', displayOrbit: 3.44, displayRadius: 0.095 },
    ],
  },
  skills: {
    radiusKm: 58232, obliquityDeg: 26.73, daysPerSecond: 0.942422 / 32,
    moons: [
      { name: 'Mimas', radiusKm: 198.2, semiMajorKm: 186000, periodDays: 0.942422, eccentricity: 0.02, inclinationDeg: 1.6, plane: 'equatorial', nodeDeg: 66.2, periapsisDeg: 160.4, phase: 0.3, surface: 'cratered-ice', displayOrbit: 2.63, displayRadius: 0.038 },
      { name: 'Enceladus', radiusKm: 252.1, semiMajorKm: 238400, periodDays: 1.370218, eccentricity: 0.005, inclinationDeg: 0.01, plane: 'equatorial', nodeDeg: 0, periapsisDeg: 119.5, phase: 3.1, surface: 'fractured-ice', displayOrbit: 2.86, displayRadius: 0.046 },
      { name: 'Rhea', radiusKm: 763.5, semiMajorKm: 527200, periodDays: 4.517503, eccentricity: 0.001, inclinationDeg: 0.3, plane: 'equatorial', nodeDeg: 133.7, periapsisDeg: 44.3, phase: 4.1, surface: 'cratered-ice', displayOrbit: 3.24, displayRadius: 0.071 },
      { name: 'Titan', radiusKm: 2574.7, semiMajorKm: 1221900, periodDays: 15.945448, eccentricity: 0.029, inclinationDeg: 0.3, plane: 'equatorial', nodeDeg: 78.6, periapsisDeg: 78.3, phase: 5.6, surface: 'haze', displayOrbit: 3.72, displayRadius: 0.14 },
    ],
  },
  contact: {
    radiusKm: 24622, obliquityDeg: 28.32, daysPerSecond: 1.1223 / 40,
    moons: [
      { name: 'Proteus', radiusKm: 208, semiMajorKm: 117600, periodDays: 1.1223, eccentricity: 0.0005, inclinationDeg: 0.04, plane: 'equatorial', nodeDeg: 0, periapsisDeg: 0, phase: 2.1, surface: 'rock', displayOrbit: 2.86, displayRadius: 0.063, irregular: [1.08, 1, 0.96] },
      // The >90° inclination produces retrograde motion. Do not ALSO negate its period.
      { name: 'Triton', radiusKm: 1352.6, semiMajorKm: 354800, periodDays: 5.8792, eccentricity: 0.000016, inclinationDeg: 157.3, plane: 'equatorial', nodeDeg: 177.7, periapsisDeg: 0, phase: 4.7, surface: 'triton', displayOrbit: 3.5, displayRadius: 0.15 },
    ],
  },
}

/** Solve M = E - e sin E, retaining Kepler's faster motion near periapsis. */
export function eccentricAnomaly(meanAnomaly: number, eccentricity: number) {
  const mean = ((meanAnomaly % TAU) + TAU) % TAU
  let eccentric = mean
  for (let i = 0; i < 6; i++) {
    eccentric -= (eccentric - eccentricity * Math.sin(eccentric) - mean) / (1 - eccentricity * Math.cos(eccentric))
  }
  return eccentric
}

/** Right-handed Y-up coordinates: prograde motion has angular momentum +Y. */
interface Coordinates { x: number; y: number; z: number }
export function orbitCoordinates<T extends Coordinates>(semiMajor: number, eccentricity: number, meanAnomaly: number, target: T): T
export function orbitCoordinates(semiMajor: number, eccentricity: number, meanAnomaly: number): Coordinates
export function orbitCoordinates(semiMajor: number, eccentricity: number, meanAnomaly: number, target: Coordinates = { x: 0, y: 0, z: 0 }) {
  const eccentric = eccentricAnomaly(meanAnomaly, eccentricity)
  target.x = semiMajor * (Math.cos(eccentric) - eccentricity)
  target.y = 0
  target.z = -semiMajor * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentric)
  return target
}

export function moonAnomaly(moon: MoonDefinition, seconds: number, daysPerSecond: number) {
  return moon.phase + seconds * daysPerSecond / moon.periodDays * TAU
}

/** Compressed orbit ranges mapped into the existing Sun-centered navigation layout. */
export const debrisBelts = {
  main: { name: 'Main asteroid belt', inner: 8.65, outer: 9.3, inclination: 0.014, physicalInnerAu: 2.1, physicalOuterAu: 3.3, count: 1550, seed: 7341 },
  kuiper: { name: 'Kuiper Belt', inner: 21.65, outer: 23.25, inclination: 0.022, physicalInnerAu: 30, physicalOuterAu: 50, count: 1950, seed: 9037 },
} as const

export function seededRandom(initial: number) {
  let seed = initial >>> 0
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const degreesToRadians = (degrees: number) => degrees * radians
