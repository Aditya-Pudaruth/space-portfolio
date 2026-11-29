import * as THREE from 'three'
import { sun } from '../content'
import { seededRandom } from './OrbitalMechanics'
import type { MoonDefinition, MoonSurface } from './OrbitalMechanics'
import { softenPlanetLight } from './planetLighting'

const palettes: Record<MoonSurface, [string, string]> = {
  lunar: ['#565651', '#ceccc1'], rock: ['#51473f', '#9a8877'],
  sulfur: ['#95612d', '#e3d08c'], 'fractured-ice': ['#ae9c81', '#e4e5dc'],
  'cratered-ice': ['#6c655a', '#bfbbae'], 'dark-ice': ['#393832', '#8f8a79'],
  haze: ['#9f5a34', '#e3b37d'], triton: ['#8b7e78', '#d8cbc2'],
}

export const TITAN_HAZE_SCALE = 1.08

/** Authored surface studies, not spacecraft maps. Spherical noise avoids a longitude seam. */
export function moonSurfaceTexture(moon: MoonDefinition, highDetail: boolean) {
  const width = highDetail ? 512 : 256, height = width / 2
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d')!
  const pixels = context.createImageData(width, height)
  const low = new THREE.Color(palettes[moon.surface][0]).convertLinearToSRGB()
  const high = new THREE.Color(palettes[moon.surface][1]).convertLinearToSRGB()
  const hoodTint = new THREE.Color('#87675c').convertLinearToSRGB()
  const color = new THREE.Color()
  const seed = [...moon.name].reduce((value, character) => value * 31 + character.charCodeAt(0), 7) >>> 0
  const random = seededRandom(seed)
  const offset = random() * 50
  for (let y = 0; y < height; y++) {
    const latitude = (y / (height - 1) - 0.5) * Math.PI
    const py = Math.sin(latitude), parallel = Math.cos(latitude)
    for (let x = 0; x < width; x++) {
      const longitude = x / width * Math.PI * 2
      const px = parallel * Math.cos(longitude), pz = parallel * Math.sin(longitude)
      const terrain = (frequency: number) => Math.sin(px * frequency + offset + Math.sin(pz * frequency * 0.8))
        * Math.cos(py * frequency * 1.3 - offset + Math.sin(px * frequency * 0.7))
      let value = 0.52 + terrain(4) * 0.22 + terrain(13) * 0.13 + terrain(41) * 0.065 + terrain(110) * 0.035
      let hood = 0
      if (moon.surface === 'haze') {
        // A darker north polar hood and a soft band at its boundary, as in Cassini's visible-light view.
        const north = -py + 0.035 * terrain(7)
        const band = (north - 0.64) / 0.13
        hood = THREE.MathUtils.smoothstep(north, 0.65, 0.89) * 0.8
        value = 0.61 + terrain(5) * 0.14 + terrain(18) * 0.05 + Math.exp(-band * band) * 0.14
      }
      if (moon.surface === 'sulfur' && terrain(19) > 0.64) value *= 0.32
      if (moon.name === 'Enceladus') value = 0.8 + value * 0.18
      const index = (y * width + x) * 4
      color.lerpColors(low, high, value)
      if (hood > 0) color.lerp(hoodTint, hood)
      pixels.data[index] = color.r * 255
      pixels.data[index + 1] = color.g * 255
      pixels.data[index + 2] = color.b * 255
      pixels.data[index + 3] = 255
    }
  }
  context.putImageData(pixels, 0, 0)

  if (moon.surface !== 'haze' && moon.surface !== 'sulfur') {
    const craters = moon.surface === 'dark-ice' ? 340 : moon.surface === 'fractured-ice' || moon.surface === 'triton' ? 12 : 125
    for (let i = 0; i < craters; i++) {
      const x = random() * width, y = (0.1 + random() * 0.8) * height
      const radius = (0.7 + random() ** 3 * 6) * width / 512
      for (const wrap of [-width, 0, width]) {
        context.save()
        context.translate(x + wrap, y)
        context.scale(1 / Math.max(0.3, Math.sin(y / height * Math.PI)), 1)
        context.beginPath(); context.arc(0, 0, radius, 0, Math.PI * 2)
        context.fillStyle = 'rgba(22,19,17,0.18)'; context.fill()
        context.lineWidth = Math.max(0.6, radius * 0.22)
        context.strokeStyle = moon.surface === 'dark-ice' ? 'rgba(222,216,191,0.48)' : 'rgba(228,225,210,0.22)'
        context.stroke(); context.restore()
      }
    }
  }
  if (moon.surface === 'fractured-ice') {
    // Europa's reddish lineae; Enceladus gets fewer, pale blue fractures.
    const enceladus = moon.name === 'Enceladus'
    context.strokeStyle = enceladus ? 'rgba(90,127,143,0.35)' : 'rgba(124,69,40,0.57)'
    context.lineWidth = width / 1250
    for (let i = 0; i < (enceladus ? 12 : 75); i++) {
      const startX = random() * width, startY = random() * height
      const dx = (random() - 0.5) * width * 0.7, dy = (random() - 0.5) * height * 0.8
      for (const wrap of [-width, 0, width]) {
        context.beginPath(); context.moveTo(startX + wrap, startY)
        context.bezierCurveTo(startX + dx * 0.3 + wrap, startY + dy * 0.65, startX + dx * 0.7 + wrap, startY + dy * 0.3, startX + dx + wrap, startY + dy)
        context.stroke()
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.name = moon.name + ' · procedural surface'
  texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

const orbiterEclipse = `
  uniform vec3 eclipseCenter; uniform float eclipseRadius; uniform vec3 eclipseSun;
  varying vec3 vOrbiterWorld;

  float orbiterSunVisibility() {
    vec3 sunlight = eclipseSun - vOrbiterWorld;
    vec3 eclipseRay = normalize(sunlight);
    vec3 toPlanet = eclipseCenter - vOrbiterWorld;
    float alongRay = dot(toPlanet, eclipseRay);
    if (alongRay <= 0.0 || alongRay >= length(sunlight)) return 1.0;
    float missDistance = length(toPlanet - alongRay * eclipseRay);
    return smoothstep(eclipseRadius * 0.96, eclipseRadius * 1.04, missDistance);
  }`

/** Sunlight scattered through Titan's amber lower haze and thin blue upper haze. */
export function titanAtmosphere(center: THREE.Vector3, planetRadius: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      eclipseCenter: { value: center }, eclipseRadius: { value: planetRadius },
      eclipseSun: { value: new THREE.Vector3(...sun.position) },
    },
    vertexShader: `
      varying vec3 vOrbiterWorld; varying vec3 vHazeWorldNormal;
      varying vec3 vHazeNormal; varying vec3 vHazeView; varying float vHazeLatitude;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vOrbiterWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vHazeWorldNormal = mat3(modelMatrix) * normal;
        vHazeNormal = normalMatrix * normal;
        vHazeView = -view.xyz;
        vHazeLatitude = normal.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      ${orbiterEclipse}
      varying vec3 vHazeWorldNormal; varying vec3 vHazeNormal; varying vec3 vHazeView;
      varying float vHazeLatitude;
      void main() {
        float facing = max(dot(normalize(vHazeNormal), normalize(vHazeView)), 0.0);
        float limb = sqrt(max(0.0, 1.0 - facing * facing));
        float lowerOffset = (limb - 0.915) / 0.046;
        float upperOffset = (limb - 0.970) / 0.019;
        float lower = exp(-lowerOffset * lowerOffset) * 0.24;
        float upper = exp(-upperOffset * upperOffset) * mix(0.26, 0.46, smoothstep(0.2, 0.8, vHazeLatitude));
        float skyEdge = 1.0 - smoothstep(0.982, 1.0, limb);
        vec3 sunRay = normalize(eclipseSun - vOrbiterWorld);
        float daylight = smoothstep(-0.42, 0.48, dot(normalize(vHazeWorldNormal), sunRay));
        float light = mix(0.04, 1.0, daylight * orbiterSunVisibility());
        vec3 tint = mix(vec3(0.65, 0.28, 0.10), vec3(0.17, 0.25, 0.46), upper / max(lower + upper, 0.0001));
        gl_FragColor = vec4(tint, (lower + upper) * skyEdge * light);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  })
}

/** Analytic planet eclipse: attenuate direct sunlight, retaining the scene's ambient fill. */
export function eclipsedMaterial(material: THREE.MeshStandardMaterial, center: THREE.Vector3, radius: number) {
  const customize = material.onBeforeCompile.bind(material)
  const cacheKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    customize(shader, renderer)
    shader.uniforms.eclipseCenter = { value: center }
    shader.uniforms.eclipseRadius = { value: radius }
    shader.uniforms.eclipseSun = { value: new THREE.Vector3(...sun.position) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrbiterWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvOrbiterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${orbiterEclipse}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float eclipseVisibility = orbiterSunVisibility();
        reflectedLight.directDiffuse *= eclipseVisibility;
        reflectedLight.directSpecular *= eclipseVisibility;`)
  }
  material.customProgramCacheKey = () => cacheKey + '-orbiter-eclipse-v1'
  return material
}

export function moonMaterial(moon: MoonDefinition, texture: THREE.Texture, center: THREE.Vector3, radius: number) {
  return eclipsedMaterial(softenPlanetLight(new THREE.MeshStandardMaterial({
    map: texture, roughness: 1, metalness: 0,
    bumpMap: moon.surface === 'haze' ? null : texture,
    bumpScale: moon.displayRadius * radius * 0.045,
  })), center, radius)
}

/** A low-order, continuous deformation gives small moons a rounded, irregular silhouette. */
export function irregularMoonGeometry(radius: number, shape: [number, number, number]) {
  const geometry = new THREE.IcosahedronGeometry(radius, 3)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) / radius, y = positions.getY(i) / radius, z = positions.getZ(i) / radius
    const relief = 1 + Math.sin(x * 6 + y * 3) * Math.cos(z * 5 - x * 2) * 0.045
    positions.setXYZ(i, x * radius * shape[0] * relief, y * radius * shape[1] * relief, z * radius * shape[2] * relief)
  }
  geometry.computeVertexNormals()
  return geometry
}
