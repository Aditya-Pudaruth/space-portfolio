import * as THREE from 'three'
import { sun } from '../content'
import type { CelestialBodyId } from '../content'

const surfaceNames: Record<CelestialBodyId, string> = {
  sun: 'sun', about: 'earth_daymap', projects: 'mars',
  experience: 'jupiter', skills: 'saturn', contact: 'neptune',
}
const fallbackColors: Record<CelestialBodyId, string> = {
  sun: '#ffae38', about: '#245888', projects: '#b67551',
  experience: '#c4ab91', skills: '#cbbb96', contact: '#315db2',
}

/** Local, CC BY 4.0 maps; each scene owns its GPU textures and async handlers. */
export class PlanetTextures {
  readonly highDetail: boolean
  private textures = new Map<string, THREE.Texture>()
  private images = new Set<HTMLImageElement>()
  private disposed = false
  private anisotropy: number

  constructor(renderer: THREE.WebGLRenderer) {
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    this.highDetail = !window.matchMedia('(max-width: 700px)').matches
      && (!memory || memory > 4) && renderer.capabilities.maxTextureSize >= 4096
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  }

  private load(file: string, color = true, fallback = '#000000') {
    const existing = this.textures.get(file)
    if (existing) return existing
    // A one-pixel placeholder keeps navigation immediate, including a failed load.
    const placeholder = document.createElement('canvas')
    placeholder.width = placeholder.height = 1
    const context = placeholder.getContext('2d')!
    context.fillStyle = fallback; context.fillRect(0, 0, 1, 1)
    const texture = new THREE.Texture(placeholder)
    texture.name = file
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
    texture.wrapS = THREE.RepeatWrapping
    texture.anisotropy = this.anisotropy
    texture.needsUpdate = true
    this.textures.set(file, texture)
    const image = new Image()
    image.decoding = 'async'
    this.images.add(image)
    image.onload = () => {
      this.images.delete(image)
      if (this.disposed) return
      // WebGL storage allocated for the placeholder must be recreated at full size.
      texture.dispose()
      texture.image = image; texture.needsUpdate = true
    }
    image.onerror = () => {
      this.images.delete(image)
      if (!this.disposed) console.warn('Planet texture unavailable: ' + file)
    }
    image.src = new URL('./textures/solar-system/' + file, document.baseURI).href
    return texture
  }

  surface(id: CelestialBodyId) {
    const resolution = this.highDetail && id !== 'contact' ? '4k' : '2k'
    return this.load(resolution + '_' + surfaceNames[id] + '.jpg', true, fallbackColors[id])
  }

  clouds() { return this.load((this.highDetail ? '4k' : '2k') + '_earth_clouds.jpg', false) }
  night() { return this.load('2k_earth_nightmap.jpg') }
  roughness() { return this.load('2k_earth_roughness.jpg', false, '#dddddd') }
  marsRelief() { return this.load('2k_mars_relief.jpg', false, '#808080') }
  rings() {
    const texture = this.load('2k_saturn_ring_alpha.png', true, 'rgba(0,0,0,0)')
    texture.wrapS = THREE.ClampToEdgeWrapping
    return texture
  }

  owns(texture: THREE.Texture) { return [...this.textures.values()].includes(texture) }

  dispose() {
    this.disposed = true
    this.images.forEach(image => { image.onload = null; image.onerror = null })
    this.images.clear()
    this.textures.forEach(texture => texture.dispose())
    this.textures.clear()
  }
}

/** Preserve standard lighting, adding cities only on Earth's night hemisphere. */
export function earthMaterial(surface: THREE.Texture, roughness: THREE.Texture, night: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map: surface, roughnessMap: roughness, roughness: 0.94 })
  material.onBeforeCompile = shader => {
    shader.uniforms.earthNight = { value: night }
    shader.uniforms.sunPosition = { value: new THREE.Vector3(...sun.position) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vPlanetPosition; varying vec3 vPlanetNormal;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vPlanetPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vPlanetNormal = normalize(mat3(modelMatrix) * objectNormal);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D earthNight; uniform vec3 sunPosition;
      varying vec3 vPlanetPosition; varying vec3 vPlanetNormal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float sunlight = dot(normalize(vPlanetNormal), normalize(sunPosition - vPlanetPosition));
      float nightSide = 1.0 - smoothstep(-0.25, 0.18, sunlight);
      totalEmissiveRadiance += texture2D(earthNight, vMapUv).rgb * nightSide * 1.65;`)
  }
  material.customProgramCacheKey = () => 'earth-night-lights-v1'
  return material
}

export function atmosphereMaterial(tint: string) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(tint) }, sunPosition: { value: new THREE.Vector3(...sun.position) } },
    vertexShader: `varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld; varying vec3 vWorldNormal;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal); vView = -p.xyz;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 tint; uniform vec3 sunPosition;
      varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld; varying vec3 vWorldNormal;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.8);
        float daylight = smoothstep(-0.4, 0.6, dot(normalize(vWorldNormal), normalize(sunPosition - vWorld)));
        gl_FragColor = vec4(tint, rim * (0.16 + daylight * 0.55));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
}

/** Analytic planet shadow adds depth to the rings without costly shadow maps. */
export function ringMaterial(map: THREE.Texture, radius: number) {
  const material = new THREE.MeshStandardMaterial({
    map, color: new THREE.Color(1.6, 1.5, 1.35), transparent: true, side: THREE.DoubleSide, roughness: 1, opacity: 0.96, depthWrite: false,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.planetRadius = { value: radius }
    shader.uniforms.sunPosition = { value: new THREE.Vector3(...sun.position) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform vec3 sunPosition; varying vec3 vRingPoint; varying vec3 vRingSun;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vRingPoint = position;
      vRingSun = normalize(sunPosition - modelMatrix[3].xyz) * mat3(modelMatrix);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float planetRadius; varying vec3 vRingPoint; varying vec3 vRingSun;`)
      .replace('#include <opaque_fragment>', `
      vec3 ray = normalize(vRingSun);
      float approach = dot(-vRingPoint, ray);
      float separation = length(vRingPoint + ray * max(0.0, approach));
      float shadow = (1.0 - smoothstep(planetRadius * 0.92, planetRadius * 1.05, separation)) * step(0.0, approach);
      outgoingLight *= 1.0 - shadow * 0.78;
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'saturn-planet-shadow-v1'
  return material
}

export function glowTexture() {
  const source = document.createElement('canvas')
  source.width = source.height = 256
  const ctx = source.getContext('2d')!
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, 'rgba(255,244,210,1)')
  gradient.addColorStop(0.19, 'rgba(255,209,131,.66)')
  gradient.addColorStop(0.32, 'rgba(255,165,71,.22)')
  gradient.addColorStop(0.55, 'rgba(243,113,34,.055)')
  gradient.addColorStop(1, 'rgba(237,103,24,0)')
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256)
  const texture = new THREE.CanvasTexture(source)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export const sunVertex = `
  varying vec2 vUv; varying vec3 vSurface; varying vec3 vNormalView; varying vec3 vViewDirection;
  void main() {
    vUv = uv; vSurface = normalize(position);
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal); vViewDirection = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }`

export const sunFragment = `
  uniform sampler2D surface; uniform float time; uniform float flare;
  varying vec2 vUv; varying vec3 vSurface; varying vec3 vNormalView; varying vec3 vViewDirection;
  void main() {
    vec3 p = normalize(vSurface);
    // Tiny advection lets the source's real detail do most of the work.
    vec2 flow = vec2(sin(p.y * 32.0 + time * 0.12), cos(p.x * 27.0 - time * 0.1)) * 0.0008;
    vec3 photosphere = texture2D(surface, vUv + flow).rgb;
    float convection = sin(p.x * 145.0 + sin(p.y * 90.0) + time * 0.6) * 0.5 + 0.5;
    vec3 color = photosphere * vec3(2.15, 1.7, 1.3) * (0.93 + convection * 0.1);
    float facing = max(0.0, dot(normalize(vNormalView), normalize(vViewDirection)));
    color *= 0.58 + 0.42 * pow(facing, 0.35);
    color *= 1.0 + flare * 0.3;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function solarCoronaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, flare: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float time; uniform float flare; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 3.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float edge = max(0.0, r - 1.0);
        float filaments = pow(0.5 + 0.5 * sin(angle * 37.0 + sin(angle * 11.0 + time * 0.13) * 2.0), 3.0);
        float streamers = pow(0.5 + 0.5 * sin(angle * 9.0 - time * 0.06), 10.0);
        float corona = exp(-edge * 25.0) * (0.24 + filaments * 0.4) + exp(-edge * 8.0) * streamers * 0.14;
        float alpha = corona * smoothstep(0.985, 1.015, r) * (1.0 - smoothstep(1.28, 1.5, r));
        gl_FragColor = vec4(mix(vec3(1.0, 0.24, 0.025), vec3(1.0, 0.62, 0.16), exp(-edge * 30.0)), alpha * (1.0 + flare * 0.6));
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  })
}
