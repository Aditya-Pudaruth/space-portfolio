import * as THREE from 'three'
import { sun } from '../content'
import { seededRandom, TAU } from './OrbitalMechanics'

export interface DebrisOptions {
  name: string
  inner: number
  outer: number
  count: number
  seed: number
  minSize: number
  maxSize: number
  inclination: number
  rate: number
  tint: string
  opacity?: number
  squash?: number
  planetRadius?: number
  mainBeltGaps?: boolean
  arcs?: boolean
  physicalInnerAu?: number
  physicalOuterAu?: number
}

// All particles share one geometry and one draw call. Orbital motion and tumbling
// happen on the GPU; no thousands-of-objects CPU loop or per-frame matrix uploads.
const vertexShader = `
  attribute vec4 orbitElements;
  attribute vec4 orbitPlane;
  attribute vec4 rockShape;
  attribute vec3 rockColor;
  uniform float time;
  uniform float squash;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vCenter;
  mat3 rotateY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  }
  mat3 rotateX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
  }
  void main() {
    float a = orbitElements.x, e = orbitElements.y;
    float mean = mod(orbitElements.z + time * orbitElements.w, 6.28318530718);
    float eccentric = mean;
    for (int i = 0; i < 4; i++) eccentric -= (eccentric - e * sin(eccentric) - mean) / (1.0 - e * cos(eccentric));
    vec3 center = vec3(a * (cos(eccentric) - e), 0.0, -a * sqrt(1.0 - e * e) * sin(eccentric));
    mat3 plane = rotateY(orbitPlane.y) * rotateX(orbitPlane.x) * rotateY(orbitPlane.z);
    center = plane * center;
    center.z *= squash;
    mat3 spin = rotateY(rockShape.w + time * orbitPlane.w) * rotateX(rockShape.w * 1.7 + time * orbitPlane.w * 0.63);
    vec3 rock = spin * (position * rockShape.xyz);
    vec4 world = modelMatrix * vec4(center + rock, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * spin * (normal / rockShape.xyz));
    vColor = rockColor;
    vCenter = modelMatrix[3].xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const fragmentShader = `
  uniform vec3 sunlight;
  uniform float opacity;
  uniform float planetRadius;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vCenter;
  void main() {
    vec3 ray = normalize(sunlight - vWorld);
    float visibility = 1.0;
    if (planetRadius > 0.0) {
      vec3 toPlanet = vCenter - vWorld;
      float along = dot(toPlanet, ray);
      if (along > 0.0) visibility = smoothstep(planetRadius * 0.97, planetRadius * 1.03, length(toPlanet - ray * along));
    }
    float diffuse = max(dot(normalize(vNormal), ray), 0.0) * visibility;
    vec3 color = vColor * (vec3(0.16, 0.19, 0.25) + vec3(0.95, 0.85, 0.7) * diffuse);
    gl_FragColor = vec4(color, opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export class DebrisField {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  private time = { value: 0 }

  constructor(readonly options: DebrisOptions) {
    const random = seededRandom(options.seed)
    const base = new THREE.IcosahedronGeometry(1, 0)
    // Deform shared vertices continuously, keeping each rock closed.
    const position = base.attributes.position
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const relief = 1 + Math.sin(x * 11 + y * 7 - z * 4) * 0.16
      position.setXYZ(i, x * relief, y * relief, z * relief)
    }
    base.computeVertexNormals()
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setAttribute('position', base.attributes.position.clone())
    geometry.setAttribute('normal', base.attributes.normal.clone())
    base.dispose()
    const elements = new Float32Array(options.count * 4)
    const planes = new Float32Array(options.count * 4)
    const shapes = new Float32Array(options.count * 4)
    const colors = new Float32Array(options.count * 3)
    const tint = new THREE.Color(options.tint)
    for (let i = 0; i < options.count; i++) {
      let fraction = random()
      // Depleted zones near Jupiter's 3:1, 5:2 and 7:3 resonances (Kirkwood gaps).
      if (options.mainBeltGaps) {
        for (let attempt = 0; attempt < 20; attempt++) {
          const au = 2.1 + fraction * 1.2
          if (![2.5, 2.82, 2.96].some(gap => Math.abs(au - gap) < 0.025)) break
          fraction = random()
        }
      }
      const a = options.inner + (options.outer - options.inner) * fraction
      // Clamp eccentricity to keep both periapsis and apoapsis inside the band.
      const clearance = Math.min(a - options.inner, options.outer - a)
      const eccentricity = Math.min(random() * 0.055, clearance / a * 0.85)
      const physicalRadius = options.physicalInnerAu !== undefined && options.physicalOuterAu !== undefined
        ? options.physicalInnerAu + fraction * (options.physicalOuterAu - options.physicalInnerAu) : a
      const reference = options.physicalInnerAu !== undefined && options.physicalOuterAu !== undefined
        ? (options.physicalInnerAu + options.physicalOuterAu) / 2 : (options.inner + options.outer) / 2
      let phase = random() * TAU
      if (options.arcs && random() < 0.5) phase = 0.18 + random() * 0.5
      elements.set([a, eccentricity, phase, options.rate * (reference / physicalRadius) ** 1.5], i * 4)
      planes.set([(random() - 0.5) * options.inclination, options.arcs ? 0 : random() * TAU, options.arcs ? 0 : random() * TAU, (random() - 0.5) * 0.3], i * 4)
      // Many small fragments and a few larger bodies; avoid a wall of boulders.
      const size = options.minSize + random() ** 4 * (options.maxSize - options.minSize)
      shapes.set([size * (0.8 + random() * 0.65), size * (0.65 + random() * 0.5), size * (0.75 + random() * 0.5), random() * TAU], i * 4)
      const brightness = 0.55 + random() * 0.75
      colors.set([tint.r * brightness, tint.g * brightness, tint.b * brightness], i * 3)
    }
    geometry.setAttribute('orbitElements', new THREE.InstancedBufferAttribute(elements, 4))
    geometry.setAttribute('orbitPlane', new THREE.InstancedBufferAttribute(planes, 4))
    geometry.setAttribute('rockShape', new THREE.InstancedBufferAttribute(shapes, 4))
    geometry.setAttribute('rockColor', new THREE.InstancedBufferAttribute(colors, 3))
    geometry.instanceCount = options.count
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        time: this.time, sunlight: { value: new THREE.Vector3(...sun.position) },
        squash: { value: options.squash ?? 1 }, opacity: { value: options.opacity ?? 1 },
        planetRadius: { value: options.planetRadius ?? 0 },
      },
      transparent: (options.opacity ?? 1) < 1, depthWrite: (options.opacity ?? 1) >= 1,
    })
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.name = options.name
    this.mesh.frustumCulled = false // GPU-driven positions are outside the base rock's bounds.
    this.mesh.raycast = () => {} // Decorations must never intercept planet selection.
  }

  update(seconds: number) { this.time.value = seconds }
}
