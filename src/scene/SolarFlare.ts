import * as THREE from 'three'

const smooth = (value: number) => {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

interface Prominence {
  root: THREE.Group
  materials: THREE.MeshBasicMaterial[]
  delay: number
  lifetime: number
}

interface Spark {
  angle: number
  delay: number
  lifetime: number
  reach: number
  bend: number
  depth: number
  brightness: number
}

/** A brief, camera-facing solar prominence, built once and replayed in place. */
export class SolarFlare {
  readonly group = new THREE.Group()
  private readonly prominences: Prominence[] = []
  private readonly corona: THREE.Sprite
  private readonly hotspot: THREE.Sprite
  private readonly sparks: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  private readonly sparkData: Spark[] = []
  private readonly sparkPositions = new Float32Array(72 * 3)
  private readonly sparkColors = new Float32Array(72 * 3)
  private active = false
  private reduced = false
  private age = 0
  private strength = 0
  private reducedStart = 0

  constructor(private readonly radius: number, glowMap: THREE.Texture) {
    this.group.name = 'Solar flare'
    this.group.visible = false

    this.corona = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xff8c28, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    }))
    this.corona.position.z = -radius * 0.06
    this.corona.scale.setScalar(radius * 6.8)
    this.group.add(this.corona)

    this.hotspot = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xffaf46, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    }))
    this.hotspot.position.set(Math.cos(0.6) * radius * 0.92, Math.sin(0.6) * radius * 0.92, radius * 0.7)
    this.hotspot.scale.setScalar(radius * 2.1)
    this.group.add(this.hotspot)

    // Unequal timing and height give the eruption a main loop and smaller echoes.
    this.addProminence(0.58, 0.84, 0.67, 0.03, 2.34)
    this.addProminence(0.87, 0.49, 0.44, 0.19, 2.11)
    this.addProminence(2.72, 0.56, 0.5, 0.28, 2.02)
    this.addProminence(4.82, 0.4, 0.35, 0.48, 1.84)

    let seed = 48271
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    const sources = [0.58, 0.87, 2.72, 4.82]
    for (let i = 0; i < this.sparkPositions.length / 3; i++) {
      const source = sources[i % sources.length]
      this.sparkData.push({
        angle: source + (random() - 0.5) * 0.68,
        delay: 0.27 + random() * 0.83,
        lifetime: 0.58 + random() * 0.58,
        reach: radius * (0.3 + random() * 0.66),
        bend: (random() - 0.5) * 0.42,
        depth: radius * (0.02 + random() * 0.1),
        brightness: 0.55 + random() * 0.45,
      })
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3).setUsage(THREE.DynamicDrawUsage))
    this.sparks = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: glowMap, size: radius * 0.13, sizeAttenuation: true, vertexColors: true,
      blending: THREE.AdditiveBlending, transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false,
    }))
    // The initially empty buffers do not describe the later eruption's bounds.
    this.sparks.frustumCulled = false
    this.group.add(this.sparks)
  }

  private addProminence(angle: number, height: number, spread: number, delay: number, lifetime: number) {
    const root = new THREE.Group()
    root.position.set(Math.cos(angle) * this.radius * 0.98, Math.sin(angle) * this.radius * 0.98, this.radius * 0.035)
    root.rotation.z = angle - Math.PI / 2
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= 36; i++) {
      const t = i / 36, theta = (t - 0.5) * spread
      points.push(new THREE.Vector3(
        Math.sin(theta) * this.radius,
        (Math.cos(theta) - 0.98 + Math.sin(Math.PI * t) * height) * this.radius,
        Math.sin(Math.PI * t) * this.radius * 0.045,
      ))
    }
    const curve = new THREE.CatmullRomCurve3(points)
    const materials: THREE.MeshBasicMaterial[] = []
    const layers = [
      { width: 0.059, color: 0xff5314, opacity: 0.16 },
      { width: 0.027, color: 0xff9b26, opacity: 0.52 },
      { width: 0.009, color: 0xffe4a1, opacity: 0.82 },
    ]
    for (const layer of layers) {
      const geometry = new THREE.TubeGeometry(curve, 56, this.radius * layer.width, 5, false)
      const colors = new Float32Array(geometry.attributes.position.count * 3)
      // Bright footpoints taper into a cooler, softer loop apex.
      for (let ring = 0; ring <= 56; ring++) {
        const t = ring / 56, apex = Math.sin(Math.PI * t)
        const color = new THREE.Color(layer.color).lerp(new THREE.Color(0xff6921), apex * 0.32)
        color.multiplyScalar(0.83 + Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.17)
        for (let side = 0; side <= 5; side++) color.toArray(colors, (ring * 6 + side) * 3)
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      })
      // Retain each layer's relative softness without allocating during playback.
      material.userData.peakOpacity = layer.opacity
      materials.push(material)
      root.add(new THREE.Mesh(geometry, material))
    }
    root.visible = false
    this.group.add(root)
    this.prominences.push({ root, materials, delay, lifetime })
  }

  trigger(reducedMotion: boolean): boolean {
    if (this.active) return false
    this.active = true
    this.reduced = reducedMotion
    this.age = 0
    this.strength = 0
    this.reducedStart = 0
    this.group.visible = true
    this.corona.visible = !reducedMotion
    this.sparks.visible = !reducedMotion
    return true
  }

  setReducedMotion(value: boolean): void {
    if (value && this.active && !this.reduced) {
      this.reduced = true
      this.age = 0
      this.reducedStart = this.strength * 0.45
      this.corona.visible = false
      this.sparks.visible = false
      this.prominences.forEach(({ root }) => { root.visible = false })
      this.hotspot.scale.setScalar(this.radius * 2.1)
    }
  }

  update(delta: number, cameraQuaternion: THREE.Quaternion): number {
    if (!this.active) return 0
    this.age += Math.max(0, Math.min(delta, 0.1))
    this.group.quaternion.copy(cameraQuaternion)
    const duration = this.reduced ? 0.85 : 2.65
    if (this.age >= duration) { this.clear(); return 0 }

    if (this.reduced) {
      const enter = smooth(this.age / 0.24), leave = 1 - smooth((this.age - 0.27) / 0.58)
      this.strength = THREE.MathUtils.lerp(this.reducedStart, 0.48, enter) * leave
      this.hotspot.material.opacity = this.strength * 0.3
      // A fixed, local glow acknowledges the click without any spatial motion.
      this.hotspot.scale.setScalar(this.radius * 2.1)
      this.corona.visible = false
      this.sparks.visible = false
      this.prominences.forEach(({ root }) => { root.visible = false })
      return this.strength
    }

    this.strength = smooth(this.age / 0.36) * (1 - smooth((this.age - 0.88) / 1.77))
    this.corona.material.opacity = this.strength * 0.2
    this.corona.scale.setScalar(this.radius * (6.8 + smooth(this.age / 1.65) * 1.1))
    this.hotspot.material.opacity = this.strength * 0.25
    this.hotspot.scale.setScalar(this.radius * (2.1 + smooth(this.age / 1.4) * 0.6))

    for (const prominence of this.prominences) {
      const t = (this.age - prominence.delay) / prominence.lifetime
      prominence.root.visible = t > 0 && t < 1
      if (!prominence.root.visible) continue
      const grow = smooth(t / 0.34)
      const fade = smooth(t / 0.16) * (1 - smooth((t - 0.47) / 0.53))
      prominence.root.scale.set(0.86 + grow * 0.14, 0.05 + grow * 0.95, 1)
      for (const material of prominence.materials) material.opacity = material.userData.peakOpacity * fade
    }

    for (let i = 0; i < this.sparkData.length; i++) {
      const spark = this.sparkData[i], t = (this.age - spark.delay) / spark.lifetime
      const progress = THREE.MathUtils.clamp(t, 0, 1)
      const distance = this.radius * 0.98 + spark.reach * (1 - Math.pow(1 - progress, 1.8))
      const angle = spark.angle + spark.bend * progress * progress
      const offset = i * 3
      this.sparkPositions[offset] = Math.cos(angle) * distance
      this.sparkPositions[offset + 1] = Math.sin(angle) * distance
      this.sparkPositions[offset + 2] = spark.depth
      const alpha = t > 0 && t < 1 ? Math.sin(Math.PI * progress) * (1 - progress * 0.55) * spark.brightness : 0
      this.sparkColors[offset] = alpha
      this.sparkColors[offset + 1] = alpha * (0.76 - progress * 0.31)
      this.sparkColors[offset + 2] = alpha * (0.33 - progress * 0.2)
    }
    this.sparks.geometry.attributes.position.needsUpdate = true
    this.sparks.geometry.attributes.color.needsUpdate = true
    this.sparks.material.opacity = 0.82
    return this.strength
  }

  clear(): void {
    this.active = false
    this.age = 0
    this.strength = 0
    this.reducedStart = 0
    this.group.visible = false
    this.corona.material.opacity = 0
    this.hotspot.material.opacity = 0
    this.sparks.material.opacity = 0
    this.prominences.forEach(({ root }) => { root.visible = false })
  }
}
