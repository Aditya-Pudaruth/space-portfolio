import * as THREE from 'three'
import { celestialBodies, destinations, sun } from '../content'
import type { CelestialBodyId, DestinationId } from '../content'
import { PlanetTextures, atmosphereMaterial, earthMaterial, glowTexture, solarCoronaMaterial, sunVertex, sunFragment } from './materials'
import { SATURN_POLAR_SCALE, SATURN_RING_INNER, SATURN_RING_OUTER, saturnMaterial, saturnRingMaterial } from './SaturnMaterials'
import { softenPlanetLight } from './planetLighting'
import { SolarFlare } from './SolarFlare'
import { PlanetRotation } from './PlanetRotation'
import { PlanetEnvironment } from './PlanetEnvironment'
import { DebrisField } from './DebrisField'
import { debrisBelts, degreesToRadians, neighborhoods } from './OrbitalMechanics'
import { arrangeCompactLabels, compactLabelRows } from './OverviewLabels'

export interface LabelPosition { id: CelestialBodyId; x: number; y: number; visible: boolean; anchorX?: number; anchorY?: number }
export interface OverviewLayout { top: number; bottom: number; left: number; right: number; labelWidth: number; labelHeight: number; heroRight: number; headerBottom: number }
export interface SceneCallbacks {
  onReady: () => void
  onLabels: (labels: LabelPosition[]) => void
  onProgress: (progress: number) => void
  onArrive: (id: DestinationId) => void
  onReturn: () => void
  onSelect: (id: DestinationId) => void
  onSolarFlare: () => void
  onUnavailable: () => void
}
interface Flight {
  id: DestinationId; elapsed: number; curve: THREE.CubicBezierCurve3
  cameraStart: THREE.Vector3; lookStart: THREE.Vector3; fovStart: number; shipStart: THREE.Quaternion
  targetStart: THREE.Vector3
  fromOverview: boolean
  viewStart: THREE.Vector2
  cameraLift: number | null
}
interface ReturnJourney {
  elapsed: number; cameraStart: THREE.Vector3; lookStart: THREE.Vector3; fovStart: number
  curve: THREE.CubicBezierCurve3; shipStart: THREE.Quaternion
  viewStart: THREE.Vector2
}
interface PlanetSystem { root: THREE.Group; spin: number; phase: number; drift: number; clouds?: THREE.Mesh }
interface FocusBounds { left: number; top: number; width: number; height: number }

const ease = (t: number) => t * t * (3 - 2 * t)
const up = new THREE.Vector3(0, 1, 0)
// Mean radii in km: https://solarsystem.nasa.gov/planet-compare/
const planetRadiusKm: Record<DestinationId, number> = {
  about: 6371, projects: 3389.5, experience: 69911, skills: 58232, contact: 24622,
}
const saturnRingOutline = Array.from({ length: 64 }, (_, index) => {
  const angle = index / 64 * Math.PI * 2
  return new THREE.Vector3(Math.cos(angle) * SATURN_RING_OUTER, Math.sin(angle) * SATURN_RING_OUTER, 0)
})

export class SolarScene {
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 180)
  private renderer: THREE.WebGLRenderer
  private planetTextures: PlanetTextures
  private bodies = new Map<CelestialBodyId, THREE.Mesh>()
  private systems = new Map<CelestialBodyId, PlanetSystem>()
  private environments = new Map<DestinationId, PlanetEnvironment>()
  private debrisFields: DebrisField[] = []
  private decorations = new THREE.Group()
  private planetRotation = new PlanetRotation()
  private focusViewport: HTMLDivElement | null = null
  private focusBounds: FocusBounds | null = null
  private focusObserver: ResizeObserver | null = null
  private focusSettling = 0
  private focusProbeCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 180)
  private focusProbePoint = new THREE.Vector3()
  private sunMaterial: THREE.ShaderMaterial | null = null
  private sunGlow: THREE.Sprite | null = null
  private sunCorona: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null
  private solarFlare: SolarFlare
  private ship = new THREE.Group()
  private launchpad = new THREE.Group()
  private flame = new THREE.Group()
  private flight: Flight | null = null
  private returning: ReturnJourney | null = null
  private trail: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  private trailPositions = new Float32Array(90 * 3)
  private clock = new THREE.Clock()
  private frame = 0
  private elapsed = 0
  private labelTimer = 0
  private reducedMotion = false
  private paused = false
  private disposed = false
  private ready = false
  private contextUnavailable = false
  private page: DestinationId | null = null
  private pointer = new THREE.Vector2()
  private raycaster = new THREE.Raycaster()
  private cameraHome = new THREE.Vector3(1.6, 11.7, 20)
  private lookHome = new THREE.Vector3(1.3, 1.5, 0)
  private overviewFov = 40
  private overviewLayout: OverviewLayout | null = null
  private overviewLayoutSize = new THREE.Vector2()
  private overviewView = new THREE.Vector2()
  private currentView = new THREE.Vector2()
  private requiredOverviewHeight = 740
  private lookAt = this.lookHome.clone()
  private shipHome = new THREE.Vector3(-8.5, 1.3, 3.8)
  private shipRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.2, 0))
  private resizeObserver: ResizeObserver
  private glowMap = glowTexture()

  constructor(private host: HTMLDivElement, private callbacks: SceneCallbacks) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.planetTextures = new PlanetTextures(this.renderer)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2
    this.renderer.setClearColor(0x070a0f, 0)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost)
    this.scene.add(new THREE.AmbientLight(0xb6c8e2, 0.36))
    const skyFill = new THREE.HemisphereLight(0xd8e2f0, 0x707d94, 0.26)
    skyFill.position.set(0, 6, 3); this.scene.add(skyFill)
    const sunlight = new THREE.PointLight(0xffe5ba, 58, 0, 0.8)
    sunlight.position.set(-6.8, 1, 1); this.scene.add(sunlight)
    const fill = new THREE.DirectionalLight(0xc1d5ef, 0.56)
    fill.position.set(-4, 7, 12); this.scene.add(fill)
    this.scene.add(this.decorations)
    this.createStars(); this.createPlanets(); this.createDebrisBelts(); this.createLaunchpad(); this.createShip()
    this.solarFlare = new SolarFlare(sun.size, this.glowMap)
    this.scene.add(this.solarFlare.group)
    const trailGeometry = new THREE.BufferGeometry()
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3))
    this.trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({ color: 0x9cd9e8, transparent: true, opacity: 0.6 }))
    this.trail.frustumCulled = false; this.trail.visible = false; this.scene.add(this.trail)
    this.camera.position.copy(this.cameraHome); this.camera.lookAt(this.lookAt)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(host)
    host.addEventListener('pointermove', this.onPointer)
    host.addEventListener('pointerup', this.onSelect)
    host.addEventListener('pointerleave', this.onPointerLeave)
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('scroll', this.onScroll, { passive: true })
    this.resize(); this.animate()
    void this.planetTextures.whenReady().then(() => {
      if (this.disposed || this.contextUnavailable) return
      // Upload the final maps and draw a complete frame before the CSS reveal.
      this.renderer.render(this.scene, this.camera)
      this.ready = true
      this.callbacks.onReady()
    })
  }

  private contextLost = (event: Event) => {
    event.preventDefault(); this.contextUnavailable = true
    this.flight = null; this.returning = null
    this.solarFlare.clear()
    this.planetRotation.cancel()
    cancelAnimationFrame(this.frame); this.callbacks.onUnavailable()
  }
  private onPointer = (event: PointerEvent) => {
    if (!this.ready) return
    const rect = this.host.getBoundingClientRect()
    this.pointer.set((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5)
    if (!this.flight && !this.returning && !this.page) this.host.style.cursor = this.bodyAtPointer(event) ? 'pointer' : 'default'
  }
  private bodyAtPointer(event: PointerEvent) {
    const rect = this.host.getBoundingClientRect()
    this.raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), this.camera)
    const hit = this.raycaster.intersectObjects(Array.from(this.bodies.values()), false)[0]
    return hit ? celestialBodies.find(body => this.bodies.get(body.id) === hit.object)?.id : undefined
  }
  private onSelect = (event: PointerEvent) => {
    if (!this.ready || this.flight || this.returning || this.page || this.contextUnavailable) return
    const id = this.bodyAtPointer(event)
    if (id === 'sun') this.triggerSolarFlare()
    else if (id) this.callbacks.onSelect(id)
  }
  private onPointerLeave = () => this.pointer.set(0, 0)
  private onScroll = () => {
    if (this.page) { this.refreshFocusBounds(); this.updateFocusedCamera() }
    else if (!this.flight && !this.returning) this.updateLabels()
  }
  private onVisibility = () => {
    if (document.hidden) { this.planetRotation.cancel(); cancelAnimationFrame(this.frame) }
    else if (!this.disposed && !this.contextUnavailable) { this.clock.getDelta(); this.animate() }
  }
  private resize = () => {
    const width = this.host.clientWidth, height = this.host.clientHeight
    this.camera.aspect = width / Math.max(height, 1)
    this.fitOverview()
    this.refreshFocusBounds()
    if (this.page) this.updateFocusedCamera()
    else if (!this.flight && !this.returning) this.applyProjection(this.overviewFov, this.overviewView)
    if (!this.flight && !this.returning && !this.page) this.camera.position.copy(this.cameraHome)
    this.renderer.setSize(width, height)
    this.updateLabels()
  }

  setFocusViewport(element: HTMLDivElement | null) {
    this.focusObserver?.disconnect()
    this.focusViewport = element
    if (element) {
      this.focusObserver = new ResizeObserver(() => {
        this.refreshFocusBounds()
        if (this.page) this.focusSettling = 0.45
      })
      this.focusObserver.observe(element)
    } else this.focusObserver = null
    this.refreshFocusBounds()
    if (this.page && element) this.focusSettling = 0.45
  }

  private refreshFocusBounds() {
    const viewport = this.focusViewport?.getBoundingClientRect()
    const host = this.host.getBoundingClientRect()
    this.focusBounds = viewport && viewport.width > 1 && viewport.height > 1
      ? { left: viewport.left - host.left, top: viewport.top - host.top, width: viewport.width, height: viewport.height }
      : null
    // The phone fade follows the close-up as it scrolls with the page.
    const style = this.renderer.domElement.style
    if (this.focusBounds) {
      const { top, height } = this.focusBounds
      style.setProperty('--focus-top', `${top}px`)
      style.setProperty('--focus-bottom', `${top + height}px`)
    } else {
      style.removeProperty('--focus-top')
      style.removeProperty('--focus-bottom')
    }
  }

  private getFocusBounds(id: DestinationId): FocusBounds {
    if (this.focusBounds) return this.focusBounds
    const width = this.host.clientWidth, height = this.host.clientHeight
    // Match the section's reserved viewport while its text is still arriving.
    if (width <= 700) {
      return { left: width * 0.06, top: id === 'about' ? 480 : 415, width: width * 0.88, height: THREE.MathUtils.clamp(height * 0.32, 200, 280) }
    }
    const paneWidth = Math.min(width * 0.4, 720)
    const top = THREE.MathUtils.clamp(height * 0.14, 88, 156)
    const paneHeight = Math.max(80, Math.min(THREE.MathUtils.clamp(height * 0.58, 160, 600), height - top - 100))
    return { left: width * 0.953 - paneWidth, top, width: paneWidth, height: paneHeight }
  }

  private focusFrame(id: DestinationId) {
    const destination = destinations.find(item => item.id === id)!
    const bounds = this.getFocusBounds(id)
    const width = Math.max(this.host.clientWidth, 1), height = Math.max(this.host.clientHeight, 1)
    const radius = destination.size * 1.055
    // Frame the globe itself; compress real size ratios to a barely visible difference.
    const sizeFactor = (planetRadiusKm[id] / planetRadiusKm.about) ** 0.02
    const screenRadius = Math.max(Math.min(bounds.width, bounds.height) * 0.36 * sizeFactor, 1)
    const focalLength = height / (2 * Math.tan(THREE.MathUtils.degToRad(20)))
    const distance = radius / Math.sin(Math.atan(screenRadius / focalLength))
    const offset = new THREE.Vector3(-1.55, 1.5, 5.3).normalize().multiplyScalar(distance)
    let centerX = bounds.left + bounds.width / 2, centerY = bounds.top + bounds.height / 2
    if (id === 'skills') {
      // Let the rings overflow the drag area; move the close-up away from the screen edge.
      let ring = this.saturnRingBounds(offset, width, height)
      for (let attempt = 0; attempt < 3; attempt++) {
        const fit = Math.max((ring.right - ring.left) / Math.max(width - 24, 1), (ring.bottom - ring.top) / Math.max(bounds.height - 12, 1))
        if (fit <= 1) break
        // Narrow screens get only the extra clearance the projected rings require.
        offset.multiplyScalar(fit * 1.01)
        ring = this.saturnRingBounds(offset, width, height)
      }
      centerX = THREE.MathUtils.clamp(centerX, 12 - ring.left, width - 12 - ring.right)
      centerY = THREE.MathUtils.clamp(centerY, bounds.top + 6 - ring.top, bounds.top + bounds.height - 6 - ring.bottom)
    }
    return {
      offset,
      view: new THREE.Vector2(width / 2 - centerX, height / 2 - centerY),
    }
  }

  private saturnRingBounds(offset: THREE.Vector3, width: number, height: number) {
    const root = this.systems.get('skills')!.root
    const rings = root.children.find(object => object instanceof THREE.Mesh && object.geometry instanceof THREE.RingGeometry)!
    rings.updateWorldMatrix(true, false)
    const probe = this.focusProbeCamera
    probe.aspect = width / height; probe.updateProjectionMatrix()
    probe.position.copy(root.position).add(offset); probe.lookAt(root.position); probe.updateMatrixWorld(true)
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    for (const point of saturnRingOutline) {
      const projected = this.focusProbePoint.copy(point).applyMatrix4(rings.matrixWorld).project(probe)
      const x = projected.x * width / 2, y = -projected.y * height / 2
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    return { left, right, top, bottom }
  }

  private updateFocusedCamera(blend = 1) {
    if (!this.page) return
    const target = this.destinationPosition(this.page)
    const framing = this.focusFrame(this.page)
    this.camera.position.lerp(target.clone().add(framing.offset), blend)
    this.lookAt.lerp(target, blend)
    this.currentView.lerp(framing.view, blend)
    this.applyProjection(40, this.currentView)
    this.camera.lookAt(this.lookAt)
  }

  private showPlanets(id: DestinationId | null) {
    this.systems.forEach((system, key) => { system.root.visible = id === null || key === id })
    this.environments.forEach((environment, key) => environment.setFocused(key === id))
    this.decorations.visible = id === null
    if (this.sunCorona) this.sunCorona.visible = id === null
  }

  beginPlanetRotation(time: number) {
    if (this.ready && this.page && !this.contextUnavailable) this.planetRotation.begin(time)
  }
  movePlanetRotation(radians: number, time: number) {
    if (this.page) this.planetRotation.move(radians, time)
  }
  endPlanetRotation(time: number, cancelled: boolean) {
    if (cancelled) this.planetRotation.cancel()
    else this.planetRotation.release(time)
  }
  nudgePlanetRotation(radians: number) {
    if (this.ready && this.page && !this.contextUnavailable) this.planetRotation.nudge(radians)
  }

  setOverviewLayout(layout: OverviewLayout): number {
    if (!Object.values(layout).every(Number.isFinite) || layout.bottom <= layout.top || layout.right <= layout.left) return this.requiredOverviewHeight
    this.overviewLayout = { ...layout }
    this.overviewLayoutSize.set(this.host.clientWidth, this.host.clientHeight)
    this.fitOverview()
    if (!this.page && !this.flight && !this.returning) {
      this.applyProjection(this.overviewFov, this.overviewView)
      this.updateLabels()
    }
    return this.requiredOverviewHeight
  }

  private applyProjection(fov: number, view: THREE.Vector2) {
    this.camera.fov = fov; this.currentView.copy(view)
    const width = Math.max(this.host.clientWidth, 1), height = Math.max(this.host.clientHeight, 1)
    this.camera.setViewOffset(width, height, view.x, view.y, width, height)
  }

  private fitOverview() {
    const width = Math.max(this.host.clientWidth, 1), height = Math.max(this.host.clientHeight, 1)
    const saved = this.overviewLayout
    const inset = Math.max(8, width * 0.015)
    const top = saved ? saved.top : height * 0.41
    const bottom = saved ? height - (this.overviewLayoutSize.y - saved.bottom) : height * 0.76
    const left = saved ? saved.left / this.overviewLayoutSize.x * width : inset
    const right = saved ? saved.right / this.overviewLayoutSize.x * width : width - inset
    const labelHeight = Math.max(saved?.labelHeight ?? 0, width <= 700 ? 50 : 64)
    const safeWidth = Math.max(right - left, 1)
    const preview = new THREE.PerspectiveCamera(40, width / height, 0.1, 180)
    preview.position.copy(this.cameraHome); preview.lookAt(this.lookHome); preview.updateMatrixWorld(true)
    const points: THREE.Vector2[] = [], anchors: THREE.Vector2[] = []
    const project = (point: THREE.Vector3) => {
      point.project(preview)
      return new THREE.Vector2(point.x * width / 2, -point.y * height / 2)
    }
    const addBox = (minimum: THREE.Vector3, maximum: THREE.Vector3, matrix?: THREE.Matrix4) => {
      for (const x of [minimum.x, maximum.x]) for (const y of [minimum.y, maximum.y]) for (const z of [minimum.z, maximum.z]) {
        const corner = new THREE.Vector3(x, y, z)
        if (matrix) corner.applyMatrix4(matrix)
        points.push(project(corner))
      }
    }
    // Include each sphere's silhouette and drift, the ring plane, and the dock.
    // Decorative glow is deliberately excluded from the physical footprint.
    for (const body of celestialBodies) {
      const center = new THREE.Vector3(...body.position)
      const radius = body.size * (body.id === 'about' || body.id === 'contact' ? 1.055 : 1)
      for (const drift of [-0.11, 0.11]) for (let latitude = 0; latitude <= 12; latitude++) for (let longitude = 0; longitude < 24; longitude++) {
        const phi = latitude / 12 * Math.PI, theta = longitude / 24 * Math.PI * 2
        points.push(project(new THREE.Vector3(center.x + radius * Math.sin(phi) * Math.cos(theta), center.y + radius * Math.cos(phi) + drift, center.z + radius * Math.sin(phi) * Math.sin(theta))))
      }
      const anchor = center.clone(); anchor.y -= body.size + 0.35
      for (const drift of [-0.11, 0.11]) anchors.push(project(anchor.clone().add(new THREE.Vector3(0, drift, 0))))
      if (body.id === 'skills') {
        const ring = this.systems.get(body.id)?.root.children.find(object => object instanceof THREE.Mesh && object.geometry instanceof THREE.RingGeometry) as THREE.Mesh | undefined
        if (ring) {
          ring.updateWorldMatrix(true, false)
          const drift = this.systems.get(body.id)!.root.position.y
          for (let i = 0; i < 64; i++) {
            const angle = i / 64 * Math.PI * 2
            const point = new THREE.Vector3(Math.cos(angle) * SATURN_RING_OUTER, Math.sin(angle) * SATURN_RING_OUTER, 0).applyMatrix4(ring.matrixWorld)
            point.y -= drift
            for (const offset of [-0.11, 0.11]) points.push(project(point.clone().add(new THREE.Vector3(0, offset, 0))))
          }
        }
      }
      if (body.id !== 'sun') {
        const environment = this.environments.get(body.id)
        const root = this.systems.get(body.id)!.root
        for (const sample of environment?.extents ?? []) {
          const point = sample.position.clone().applyQuaternion(root.quaternion).add(center)
          // Include moon silhouettes without forcing the distant belts into the navigation frame.
          for (const side of [-1, 1]) points.push(project(point.clone().addScalar(side * sample.radius)))
        }
      }
    }
    addBox(this.shipHome.clone().add(new THREE.Vector3(-0.83, -0.9, -0.83)), this.shipHome.clone().add(new THREE.Vector3(0.83, 0.6, 0.83)))
    const fontScale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
    const labelWidth = Math.max(saved?.labelWidth ?? 0, (width <= 700 ? 92 : 120) * fontScale)
    const labelHalfWidth = labelWidth / 2
    const labelFootprint = width <= 700 ? compactLabelRows(width, labelWidth) * (labelHeight + 6) + 4 : labelHeight
    const boundsAt = (scale: number) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (const point of points) {
        minX = Math.min(minX, point.x * scale); maxX = Math.max(maxX, point.x * scale)
        minY = Math.min(minY, point.y * scale); maxY = Math.max(maxY, point.y * scale)
      }
      for (const point of anchors) {
        minX = Math.min(minX, point.x * scale - labelHalfWidth); maxX = Math.max(maxX, point.x * scale + labelHalfWidth)
        minY = Math.min(minY, point.y * scale); maxY = Math.max(maxY, point.y * scale + labelFootprint)
      }
      return { minX, maxX, minY, maxY }
    }
    // Preserve the original close composition. Extra vertical room is provided
    // by the page height instead of zooming the planets out to fit the footer.
    let low = 0.01, high = width / (height * 1.6) * 1.05
    for (let i = 0; i < 24; i++) {
      const scale = (low + high) / 2, bounds = boundsAt(scale)
      if (bounds.maxX - bounds.minX <= safeWidth) low = scale
      else high = scale
    }
    const bounds = boundsAt(low)
    const originX = (left + right) / 2 - (bounds.minX + bounds.maxX) / 2
    const heroRight = saved?.heroRight ?? width * 0.4
    let heroMinY = Infinity
    for (const point of points) {
      if (originX + point.x * low <= heroRight) heroMinY = Math.min(heroMinY, point.y * low)
    }
    if (!Number.isFinite(heroMinY)) heroMinY = bounds.minY
    const minimumOriginY = Math.max(top - heroMinY, (saved?.headerBottom ?? 110) - bounds.minY)
    const extraRoom = Math.max(0, bottom - (bounds.maxY + minimumOriginY))
    const originY = minimumOriginY + extraRoom * 0.45
    this.requiredOverviewHeight = Math.ceil(height + bounds.maxY + minimumOriginY - bottom + 2)
    this.overviewFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(40) / 2) / low))
    this.overviewView.set(width / 2 - originX, height / 2 - originY)
  }

  private createStars() {
    let seed = 479
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    const positions = [], colors = []
    for (let i = 0; i < 1400; i++) {
      positions.push((random() - 0.5) * 150, (random() - 0.5) * 85, -18 - random() * 70)
      const brightness = 0.15 + random() * 0.6
      colors.push(brightness * 0.85, brightness * 0.91, brightness)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.065, vertexColors: true, transparent: true, opacity: 0.8, sizeAttenuation: true }))
    this.decorations.add(stars)
  }

  private createPlanets() {
    const spins: Record<CelestialBodyId, number> = { sun: 0.045, about: 0.14, experience: 0.17, projects: 0.11, skills: 0.13, contact: 0.16 }
    for (const [index, destination] of celestialBodies.entries()) {
      const root = new THREE.Group()
      root.position.set(...destination.position)
      if (destination.id !== 'sun') {
        const tilt = degreesToRadians(neighborhoods[destination.id].obliquityDeg)
        root.rotation.z = destination.id === 'about' || destination.id === 'projects' ? tilt : -tilt
      }
      this.scene.add(root)
      const texture = this.planetTextures.surface(destination.id)
      let material: THREE.Material
      if (destination.id === 'sun') {
        this.sunMaterial = new THREE.ShaderMaterial({
          uniforms: { surface: { value: texture }, time: { value: 0 }, flare: { value: 0 } },
          vertexShader: sunVertex, fragmentShader: sunFragment,
        })
        material = this.sunMaterial
      } else if (destination.id === 'about') {
        material = earthMaterial(texture, this.planetTextures.roughness(), this.planetTextures.night())
      } else if (destination.id === 'skills') {
        material = saturnMaterial(texture, this.planetTextures.rings())
      } else material = new THREE.MeshStandardMaterial({
        map: texture, roughness: 0.94, metalness: 0,
        bumpMap: destination.id === 'projects' ? this.planetTextures.marsRelief() : null, bumpScale: 0.012,
      })
      if (material instanceof THREE.MeshStandardMaterial) softenPlanetLight(material)
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(destination.size, this.planetTextures.highDetail ? 96 : 64, this.planetTextures.highDetail ? 64 : 40), material)
      mesh.name = destination.planet
      if (destination.id === 'skills') mesh.scale.y = SATURN_POLAR_SCALE
      // Start with the distinctive surface details facing the overview camera.
      mesh.rotation.y = destination.id === 'about' ? -1.7 : destination.id === 'experience' || destination.id === 'contact' ? -0.6 : 0.35
      root.add(mesh); this.bodies.set(destination.id, mesh)
      const system: PlanetSystem = { root, spin: spins[destination.id], phase: index * 1.7, drift: destination.id === 'sun' ? 0.045 : 0.11 }
      this.systems.set(destination.id, system)
      if (destination.id === 'sun') {
        this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color: 0xff9c37, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.42, depthWrite: false }))
        this.sunGlow.scale.setScalar(9.6); root.add(this.sunGlow)
        this.sunCorona = new THREE.Mesh(new THREE.PlaneGeometry(destination.size * 3, destination.size * 3), solarCoronaMaterial())
        this.sunCorona.name = 'Solar corona'
        this.scene.add(this.sunCorona)
      }
      if (destination.id === 'about' || destination.id === 'contact') {
        const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(destination.size * 1.055, 64, 40), atmosphereMaterial(destination.id === 'about' ? '#68b9ff' : '#527dff'))
        root.add(atmosphere)
      }
      if (destination.id === 'about') {
        const clouds = new THREE.Mesh(new THREE.SphereGeometry(destination.size * 1.018, 64, 40), softenPlanetLight(new THREE.MeshStandardMaterial({
          alphaMap: this.planetTextures.clouds(), transparent: true, opacity: 0.88, roughness: 1, depthWrite: false,
        })))
        clouds.rotation.y = mesh.rotation.y
        root.add(clouds); system.clouds = clouds
      }
      if (destination.id === 'skills') {
        const geometry = new THREE.RingGeometry(SATURN_RING_INNER, SATURN_RING_OUTER, 192)
        const uv = geometry.attributes.uv
        const position = geometry.attributes.position
        for (let i = 0; i < position.count; i++) uv.setXY(i, (Math.hypot(position.getX(i), position.getY(i)) - SATURN_RING_INNER) / (SATURN_RING_OUTER - SATURN_RING_INNER), 0.5)
        const rings = new THREE.Mesh(geometry, saturnRingMaterial(this.planetTextures.rings(), destination.size))
        // Tilt Saturn's axis and keep the rings in its equatorial plane. From
        // the overview this reads as a diagonal ellipse, with visible bands.
        root.rotation.z = -THREE.MathUtils.degToRad(neighborhoods.skills.obliquityDeg)
        rings.rotation.x = -Math.PI / 2
        // The surface spins independently, so the ring plane stays steady.
        root.add(rings)
      }
      if (destination.id !== 'sun') {
        const planet = destinations.find(item => item.id === destination.id)!
        this.environments.set(destination.id, new PlanetEnvironment(planet, root, this.planetTextures, spins[destination.id]))
      }
      if (destination.orbit) {
        const points: THREE.Vector3[] = []
        for (let i = 0; i <= 240; i++) {
          const a = i / 240 * Math.PI * 2
          points.push(new THREE.Vector3(-6.8 + Math.cos(a) * destination.orbit, -0.06, Math.sin(a) * destination.orbit * 0.64))
        }
        const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x7a879c, transparent: true, opacity: 0.14 }))
        this.decorations.add(orbit)
      }
    }
  }

  private createDebrisBelts() {
    for (const [key, belt] of Object.entries(debrisBelts)) {
      const icy = key === 'kuiper'
      const field = new DebrisField({
        ...belt, count: Math.round(belt.count * (this.planetTextures.highDetail ? 1 : 0.55)),
        minSize: icy ? 0.018 : 0.012, maxSize: icy ? 0.085 : 0.065,
        rate: icy ? 0.0007 : 0.025,
        tint: icy ? '#a5aeb5' : '#a39683', squash: 0.64, mainBeltGaps: !icy,
      })
      field.mesh.position.set(sun.position[0], -0.06, sun.position[2])
      this.decorations.add(field.mesh); this.debrisFields.push(field)
    }
  }

  private createLaunchpad() {
    const pad = this.launchpad
    pad.position.copy(this.shipHome).add(new THREE.Vector3(0, -0.63, 0))
    const metal = new THREE.MeshStandardMaterial({ color: 0x3c4858, roughness: 0.55, metalness: 0.65 })
    const top = new THREE.MeshStandardMaterial({ color: 0x77848e, roughness: 0.8, metalness: 0.35 })
    const light = new THREE.MeshBasicMaterial({ color: 0x86d4e8, toneMapped: false })
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.82, 0.2, 64), metal)
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.66, 0.065, 64), top)
    deck.position.y = 0.13
    const landingMark = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.36, 64), light)
    landingMark.rotation.x = -Math.PI / 2; landingMark.position.y = 0.165
    pad.add(base, deck, landingMark)
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.055), light)
      beacon.position.set(Math.cos(angle) * 0.63, 0.14, Math.sin(angle) * 0.63)
      beacon.rotation.y = -angle; pad.add(beacon)
      if (i % 2 === 0) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), metal)
        foot.position.set(Math.cos(angle) * 0.58, -0.14, Math.sin(angle) * 0.58); pad.add(foot)
      }
    }
    // A dark inset under the engine gives the ship a visible contact surface.
    const inset = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.012, 32), new THREE.MeshStandardMaterial({ color: 0x18212b, roughness: 1 }))
    inset.position.y = 0.166; pad.add(inset)
    this.scene.add(pad)
  }

  private createShip() {
    const hull = new THREE.MeshStandardMaterial({ color: 0xd7dce1, metalness: 0.7, roughness: 0.3 })
    const dark = new THREE.MeshStandardMaterial({ color: 0x29343d, metalness: 0.6, roughness: 0.4 })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.14, 0.57, 12), hull)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.26, 12), hull); nose.position.y = 0.415
    const window = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8ae0f5, emissive: 0x266982, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.15 }))
    window.scale.set(1, 1.5, 0.5); window.position.set(0, 0.14, 0.1)
    this.ship.add(body, nose, window)
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.065), dark)
      wing.position.set(side * 0.18, -0.18, 0); wing.rotation.z = side * 0.4; this.ship.add(wing)
    }
    for (let i = 0; i < 3; i++) {
      const angle = i / 3 * Math.PI * 2
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.27, 8), dark)
      leg.position.set(Math.cos(angle) * 0.17, -0.34, Math.sin(angle) * 0.17)
      leg.rotation.z = -Math.cos(angle) * 0.4; leg.rotation.x = Math.sin(angle) * 0.4
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.1), dark)
      foot.position.set(Math.cos(angle) * 0.22, -0.445, Math.sin(angle) * 0.22)
      this.ship.add(leg, foot)
    }
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.12, 12), dark)
    engine.position.y = -0.34; this.ship.add(engine)
    const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 12), new THREE.MeshBasicMaterial({ color: 0xa7e9ff, transparent: true, opacity: 0.9 }))
    exhaust.rotation.z = Math.PI; exhaust.position.y = -0.7; this.flame.add(exhaust)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color: 0x7ccfff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.7, depthWrite: false }))
    halo.position.y = -0.55; halo.scale.set(0.7, 1.3, 1); this.flame.add(halo)
    this.flame.visible = false; this.ship.add(this.flame)
    this.ship.position.copy(this.shipHome); this.ship.quaternion.copy(this.shipRest)
    this.scene.add(this.ship)
  }

  setPreferences(reducedMotion: boolean, paused: boolean) {
    this.reducedMotion = reducedMotion; this.paused = paused
    this.planetRotation.setReducedMotion(reducedMotion)
    this.solarFlare.setReducedMotion(reducedMotion)
    if (reducedMotion && this.returning) { this.reset(); this.callbacks.onReturn() }
    else if (reducedMotion && this.flight) {
      const id = this.flight.id
      this.focusDestination(id); this.callbacks.onProgress(1); this.callbacks.onArrive(id)
    }
  }

  triggerSolarFlare() {
    if (!this.ready || this.flight || this.returning || this.page || this.contextUnavailable || this.disposed) return
    if (this.solarFlare.trigger(this.reducedMotion)) this.callbacks.onSolarFlare()
  }

  private destinationPosition(id: CelestialBodyId) {
    return this.systems.get(id)!.root.position.clone()
  }

  private landingOffset(radius: number) {
    // Descend to the visible upper hemisphere, with a small surface clearance.
    return new THREE.Vector3(0, 0.5, 1).normalize().multiplyScalar(radius + 0.08)
  }

  private flightCameraLift(start: THREE.Vector3, finish: THREE.Vector3) {
    const tangent = Math.tan(THREE.MathUtils.degToRad(Math.max(this.camera.fov, 40)) / 2)
    const nearExtent = this.camera.near * Math.sqrt(1 + tangent * tangent * (1 + this.camera.aspect * this.camera.aspect))
    const obstacles = celestialBodies.map(body => ({
      center: new THREE.Vector3(...body.position),
      radius: (body.id === 'skills' ? SATURN_RING_OUTER : body.size * 1.055) + 0.11 + nearExtent + 0.25,
    }))
    const point = new THREE.Vector3()
    for (let attempt = 0; attempt <= 15; attempt++) {
      const lift = attempt * 0.4
      let clear = true
      for (let sample = 0; sample <= 80 && clear; sample++) {
        const along = sample / 80
        point.lerpVectors(start, finish, along)
        point.y += lift * 16 * along * along * (1 - along) * (1 - along)
        clear = !obstacles.some(body => point.distanceToSquared(body.center) < body.radius * body.radius)
      }
      if (clear) return lift
    }
    return 6
  }

  travelTo(id: DestinationId) {
    this.planetRotation.reset()
    if (this.reducedMotion) { this.focusDestination(id); this.callbacks.onProgress(1); this.callbacks.onArrive(id); return }
    const fromOverview = !this.page && !this.returning && !this.flight
    this.solarFlare.clear()
    this.returning = null; this.page = null
    this.showPlanets(null)
    const destination = destinations.find(item => item.id === id)!
    const target = this.destinationPosition(id)
    const start = this.ship.position.clone()
    const finish = target.clone().add(this.landingOffset(destination.size))
    const a = start.clone().add(new THREE.Vector3(0, 3.2, -0.7))
    const b = target.clone().add(new THREE.Vector3(-2, 3.5, 2.4))
    this.flight = {
      id, elapsed: 0, curve: new THREE.CubicBezierCurve3(start, a, b, finish), fromOverview,
      cameraStart: this.camera.position.clone(), lookStart: this.lookAt.clone(), fovStart: this.camera.fov,
      shipStart: this.ship.quaternion.clone(), targetStart: target, viewStart: this.currentView.clone(), cameraLift: null,
    }
    this.host.style.cursor = 'default'
    this.callbacks.onLabels([])
    this.ship.scale.setScalar(fromOverview ? 1 : 0)
    this.flame.scale.setScalar(1); this.trail.material.opacity = 0.6
    this.ship.visible = true; this.flame.visible = true; this.trail.visible = true
  }

  focusDestination(id: DestinationId) {
    this.planetRotation.reset()
    this.solarFlare.clear()
    this.flight = null; this.returning = null; this.page = id; this.ship.visible = false; this.flame.visible = false; this.trail.visible = false
    this.launchpad.visible = false
    this.showPlanets(id)
    const destination = destinations.find(item => item.id === id)!
    const target = this.destinationPosition(id)
    this.ship.position.copy(target).add(this.landingOffset(destination.size))
    this.ship.scale.setScalar(0)
    this.updateFocusedCamera()
    this.camera.lookAt(this.lookAt); this.updateLabels()
  }

  reset() {
    this.planetRotation.reset()
    this.solarFlare.clear()
    this.flight = null; this.returning = null; this.page = null
    this.showPlanets(null)
    this.ship.visible = true; this.flame.visible = false; this.trail.visible = false
    this.launchpad.visible = true; this.launchpad.scale.setScalar(1)
    this.ship.position.copy(this.shipHome); this.ship.quaternion.copy(this.shipRest)
    this.ship.scale.setScalar(1)
    this.flame.scale.setScalar(1); this.trail.material.opacity = 0.6
    this.pointer.set(0, 0)
    this.camera.position.copy(this.cameraHome); this.lookAt.copy(this.lookHome)
    this.applyProjection(this.overviewFov, this.overviewView)
    this.camera.lookAt(this.lookAt); this.updateLabels()
  }

  returnToSystem(): boolean {
    this.planetRotation.reset()
    if (this.returning) return true
    if (this.reducedMotion || (!this.page && !this.flight)) {
      this.reset(); this.callbacks.onReturn(); return false
    }
    const start = this.ship.position.clone()
    this.returning = {
      elapsed: 0, cameraStart: this.camera.position.clone(), lookStart: this.lookAt.clone(), fovStart: this.camera.fov,
      curve: new THREE.CubicBezierCurve3(start, start.clone().add(new THREE.Vector3(0, 2.5, 1.5)), this.shipHome.clone().add(new THREE.Vector3(0, 3, 0)), this.shipHome.clone()),
      shipStart: this.ship.quaternion.clone(), viewStart: this.currentView.clone(),
    }
    this.flight = null; this.page = null; this.pointer.set(0, 0)
    this.showPlanets(null)
    // Reveal the returning ship after the close-up has receded, keeping it
    // from filling the viewport in front of the selected planet.
    this.ship.scale.setScalar(0)
    this.flame.scale.setScalar(1); this.trail.material.opacity = 0.6
    this.launchpad.visible = true; this.launchpad.scale.setScalar(0)
    this.ship.visible = true; this.flame.visible = true; this.trail.visible = false
    this.host.style.cursor = 'default'; this.callbacks.onLabels([])
    return true
  }

  private updateTrail(curve: THREE.CubicBezierCurve3, travel: number, targetOffset?: THREE.Vector3, tailLength = 0.2) {
    for (let i = 0; i < 90; i++) {
      const along = Math.max(0, travel - (89 - i) / 89 * tailLength)
      const p = curve.getPoint(along)
      if (targetOffset) p.addScaledVector(targetOffset, along)
      this.trailPositions.set([p.x, p.y, p.z], i * 3)
    }
    this.trail.geometry.attributes.position.needsUpdate = true
  }

  private updateLabels() {
    const width = this.host.clientWidth, height = this.host.clientHeight
    const rect = this.host.getBoundingClientRect()
    const labels = celestialBodies.map(destination => {
      const vector = this.destinationPosition(destination.id)
      vector.y -= destination.size + 0.35
      vector.project(this.camera)
      return { id: destination.id, x: rect.left + (vector.x * 0.5 + 0.5) * width, y: rect.top + (-vector.y * 0.5 + 0.5) * height, visible: !this.page && !this.flight && !this.returning && vector.z < 1 && Math.abs(vector.x) < 1 }
    })
    this.callbacks.onLabels(width <= 700 ? arrangeCompactLabels(labels, width, rect.left,
      this.overviewLayout?.labelWidth ?? 110, this.overviewLayout?.labelHeight ?? 68) : labels)
  }

  private animate = () => {
    if (this.disposed || this.contextUnavailable) return
    this.frame = requestAnimationFrame(this.animate)
    const delta = Math.min(this.clock.getDelta(), 0.05)
    if (!this.reducedMotion && !this.paused) {
      this.elapsed += delta
      this.systems.forEach((system, id) => {
        this.bodies.get(id)!.rotation.y += delta * system.spin
        // Keep the navigation map stable while giving every world a gentle drift.
        system.root.position.y = Math.sin(this.elapsed * 0.65 + system.phase) * system.drift
        if (system.clouds) system.clouds.rotation.y += delta * 0.15
      })
      this.environments.forEach(environment => environment.update(this.elapsed))
      this.debrisFields.forEach(field => field.update(this.elapsed))
      if (this.sunMaterial) this.sunMaterial.uniforms.time.value = this.elapsed
    }
    if (this.page) {
      const rotation = this.planetRotation.step(delta)
      this.bodies.get(this.page)!.rotation.y += rotation
      const clouds = this.systems.get(this.page)?.clouds
      if (clouds) clouds.rotation.y += rotation
    }
    // Click-triggered activity runs independently of the ambient-motion clock.
    this.solarFlare.group.position.copy(this.systems.get('sun')!.root.position)
    const flare = this.solarFlare.update(delta, this.camera.quaternion)
    const fullFlare = this.reducedMotion ? 0 : flare
    if (this.sunMaterial) this.sunMaterial.uniforms.flare.value = fullFlare
    if (this.sunCorona) {
      this.sunCorona.position.copy(this.systems.get('sun')!.root.position)
      this.sunCorona.quaternion.copy(this.camera.quaternion)
      this.sunCorona.material.uniforms.time.value = this.elapsed
      this.sunCorona.material.uniforms.flare.value = fullFlare
    }
    if (this.sunGlow) {
      this.sunGlow.scale.setScalar(9.6 + Math.sin(this.elapsed * 0.9) * 0.25 + fullFlare * 0.9)
      this.sunGlow.material.opacity = 0.42 + Math.sin(this.elapsed * 1.1) * 0.03 + fullFlare * 0.2
    }
    if (this.flight) {
      const flight = this.flight
      flight.elapsed += delta
      const progress = Math.min(flight.elapsed / 3.1, 1)
      const target = this.destinationPosition(flight.id)
      const targetOffset = target.clone().sub(flight.targetStart)
      const travel = ease(Math.min(progress / 0.98, 1))
      const landing = ease(THREE.MathUtils.clamp((progress - 0.64) / 0.34, 0, 1))
      this.ship.position.copy(flight.curve.getPoint(travel)).addScaledVector(targetOffset, travel)
      const departureScale = flight.fromOverview ? 1 : ease(Math.min(progress / 0.3, 1))
      // Gradually become a tiny lander before touching the surface. The page
      // transition starts only after the ship has already reached zero scale.
      this.ship.scale.setScalar(departureScale * (1 - landing))
      const tangent = flight.curve.getTangent(Math.min(travel, 0.999)).normalize()
      const heading = new THREE.Quaternion().setFromUnitVectors(up, tangent)
      this.ship.quaternion.slerpQuaternions(flight.shipStart, heading, ease(Math.min(progress / 0.18, 1)))
      const upright = new THREE.Quaternion().setFromUnitVectors(up, this.landingOffset(1).normalize())
      this.ship.quaternion.slerp(upright, landing)
      this.flame.scale.setScalar(1 - landing)
      this.flame.scale.y *= 0.9 + Math.sin(flight.elapsed * 45) * 0.13
      this.trail.material.opacity = 0.6 * (1 - landing)
      this.updateTrail(flight.curve, travel, targetOffset, 0.2 * (1 - landing))
      const cameraDelay = flight.fromOverview ? 0.48 : 0
      const zoom = ease(THREE.MathUtils.clamp((progress - cameraDelay) / (1 - cameraDelay), 0, 1))
      this.launchpad.visible = flight.fromOverview
      this.launchpad.scale.setScalar(flight.fromOverview ? 1 - zoom : 0)
      const framing = this.focusFrame(flight.id)
      const close = target.clone().add(framing.offset)
      flight.cameraLift ??= this.flightCameraLift(flight.cameraStart, close)
      this.camera.position.lerpVectors(flight.cameraStart, close, zoom)
      // The arc starts and ends flat, preserving the departure and arrival easing.
      this.camera.position.y += flight.cameraLift * 16 * zoom * zoom * (1 - zoom) * (1 - zoom)
      this.currentView.lerpVectors(flight.viewStart, framing.view, zoom)
      this.applyProjection(THREE.MathUtils.lerp(flight.fovStart, 40, zoom), this.currentView)
      this.lookAt.lerpVectors(flight.lookStart, target, zoom)
      this.callbacks.onProgress(progress)
      if (progress >= 1) { const id = flight.id; this.focusDestination(id); this.callbacks.onArrive(id) }
    } else if (this.returning) {
      const journey = this.returning
      journey.elapsed += delta
      const progress = Math.min(journey.elapsed / 1.9, 1)
      const pullback = ease(progress)
      this.camera.position.lerpVectors(journey.cameraStart, this.cameraHome, pullback)
      this.lookAt.lerpVectors(journey.lookStart, this.lookHome, pullback)
      this.currentView.lerpVectors(journey.viewStart, this.overviewView, pullback)
      this.applyProjection(THREE.MathUtils.lerp(journey.fovStart, this.overviewFov, pullback), this.currentView)
      this.ship.position.copy(journey.curve.getPoint(pullback))
      this.ship.scale.setScalar(ease(THREE.MathUtils.clamp((progress - 0.3) / 0.35, 0, 1)))
      this.launchpad.scale.copy(this.ship.scale)
      this.trail.visible = progress > 0.65
      const heading = new THREE.Quaternion().setFromUnitVectors(up, journey.curve.getTangent(Math.min(pullback, 0.999)).normalize())
      this.ship.quaternion.slerpQuaternions(journey.shipStart, heading, ease(Math.min(progress / 0.2, 1)))
      this.ship.quaternion.slerp(this.shipRest, ease(THREE.MathUtils.clamp((progress - 0.55) / 0.4, 0, 1)))
      this.flame.scale.set(1, (0.7 + Math.sin(journey.elapsed * 45) * 0.1) * (1 - ease(Math.max(0, (progress - 0.8) / 0.2))), 1)
      this.updateTrail(journey.curve, pullback)
      if (progress >= 1) { this.reset(); this.callbacks.onReturn() }
    } else if (this.page) {
      const blend = this.focusSettling > 0 ? 1 - Math.exp(-delta * 20) : 1
      this.focusSettling = Math.max(0, this.focusSettling - delta)
      this.updateFocusedCamera(blend)
    } else if (!this.reducedMotion && !this.paused) {
      const offset = this.cameraHome.clone().add(new THREE.Vector3(this.pointer.x * 0.35, -this.pointer.y * 0.2, 0))
      this.camera.position.lerp(offset, 0.025)
    }
    this.camera.lookAt(this.lookAt)
    this.labelTimer += delta
    if (this.labelTimer > 0.05) { if (!this.page && !this.flight && !this.returning) this.updateLabels(); this.labelTimer = 0 }
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.focusObserver?.disconnect()
    this.focusViewport = null
    this.planetRotation.reset()
    this.host.removeEventListener('pointermove', this.onPointer)
    this.host.removeEventListener('pointerup', this.onSelect)
    this.host.removeEventListener('pointerleave', this.onPointerLeave)
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('scroll', this.onScroll)
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost)
    const textures = new Set<THREE.Texture>()
    this.scene.traverse(object => {
      const renderable = object as THREE.Mesh
      renderable.geometry?.dispose()
      const materials = renderable.material ? Array.isArray(renderable.material) ? renderable.material : [renderable.material] : []
      materials.forEach(material => {
        Object.values(material).forEach(value => { if (value instanceof THREE.Texture) textures.add(value) })
        if (material instanceof THREE.ShaderMaterial) Object.values(material.uniforms).forEach(uniform => { if (uniform.value instanceof THREE.Texture) textures.add(uniform.value) })
        material.dispose()
      })
    })
    textures.add(this.glowMap)
    textures.forEach(texture => { if (!this.planetTextures.owns(texture)) texture.dispose() })
    this.planetTextures.dispose()
    this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
