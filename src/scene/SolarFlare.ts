import * as THREE from 'three'

export const SOLAR_LIGHT_BURST_DURATION = 2.2
const smooth = (value: number) => {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

/** A brief white-gold light pulse, with a stationary reduced-motion response. */
export class SolarFlare {
  readonly group = new THREE.Group()
  private readonly lightBurst = new THREE.Group()
  private readonly halo: THREE.Sprite
  private readonly bloom: THREE.Sprite
  private readonly rays: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly reducedGlow: THREE.Sprite
  private readonly light = new THREE.PointLight(0xffda9b, 0, 22, 1.2)
  private active = false
  private reduced = false
  private age = 0
  private strength = 0
  private reducedStart = 0

  constructor(private readonly radius: number, glowMap: THREE.Texture) {
    this.group.name = 'Burst of sunlight'
    this.group.visible = false
    this.lightBurst.name = 'Sunlight bloom'
    this.group.add(this.lightBurst, this.light)

    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xffcb72, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    }))
    this.halo.position.z = -radius * 0.05
    this.lightBurst.add(this.halo)

    this.bloom = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xffedcb, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false,
    }))
    this.bloom.position.z = radius * 1.1
    this.bloom.renderOrder = 2
    this.lightBurst.add(this.bloom)

    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(radius * 6, radius * 6), new THREE.ShaderMaterial({
      uniforms: { strength: { value: 0 }, time: { value: 0 } },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float strength; uniform float time; varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 6.0;
          float r = length(p);
          float angle = atan(p.y, p.x);
          float edge = max(0.0, r - 1.0);
          float corona = exp(-edge * 8.0) * 0.32;
          float rays = pow(0.5 + 0.5 * sin(angle * 14.0 + sin(angle * 3.0) + time * 0.16), 7.0);
          float shafts = rays * exp(-edge * 4.2) * 0.2;
          float fade = smoothstep(0.96, 1.06, r) * (1.0 - smoothstep(1.9, 2.65, r));
          vec3 tint = mix(vec3(1.0, 0.58, 0.18), vec3(1.0, 0.9, 0.65), exp(-edge * 14.0));
          gl_FragColor = vec4(tint, (corona + shafts) * fade * strength);
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }))
    this.rays.name = 'Soft sunlight rays'
    this.lightBurst.add(this.rays)

    this.reducedGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xffc47a, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    }))
    this.reducedGlow.position.set(radius * 0.68, radius * 0.48, radius * 0.9)
    this.reducedGlow.scale.setScalar(radius * 2.4)
    this.group.add(this.reducedGlow)
    this.light.position.z = radius * 0.6
    this.clear()
  }

  trigger(reducedMotion: boolean): boolean {
    if (this.active) return false
    this.clear()
    this.active = true
    this.reduced = reducedMotion
    this.group.visible = true
    this.lightBurst.visible = !reducedMotion
    this.reducedGlow.visible = reducedMotion
    return true
  }

  setReducedMotion(value: boolean): void {
    if (!value || !this.active || this.reduced) return
    this.reducedStart = this.strength * 0.25
    this.reduced = true
    this.age = 0
    this.lightBurst.visible = false
    this.reducedGlow.visible = true
    this.light.intensity = 0
  }

  update(delta: number, cameraQuaternion: THREE.Quaternion): number {
    if (!this.active) return 0
    this.age += Math.max(0, Math.min(delta, 0.1))
    this.group.quaternion.copy(cameraQuaternion)
    if (this.age >= (this.reduced ? 0.95 : SOLAR_LIGHT_BURST_DURATION)) { this.clear(); return 0 }

    if (this.reduced) {
      const enter = smooth(this.age / 0.28)
      const leave = 1 - smooth((this.age - 0.32) / 0.63)
      this.strength = THREE.MathUtils.lerp(this.reducedStart, 0.42, enter) * leave
      this.reducedGlow.material.opacity = this.strength * 0.32
      return this.strength
    }

    this.strength = smooth(this.age / 0.22) * (1 - smooth((this.age - 0.28) / 1.92))
    const expansion = 1 - Math.exp(-this.age * 2.1)
    this.halo.material.opacity = this.strength * 0.28
    this.halo.scale.setScalar(this.radius * (6.2 + expansion * 1.8))
    this.bloom.material.opacity = this.strength * 0.46
    this.bloom.scale.setScalar(this.radius * (3.8 + expansion * 0.9))
    this.rays.scale.setScalar(1 + expansion * 0.08)
    this.rays.material.uniforms.strength.value = this.strength
    this.rays.material.uniforms.time.value = this.age
    this.light.intensity = 18 * this.strength * this.strength
    return this.strength
  }

  clear(): void {
    this.active = false
    this.age = 0
    this.strength = 0
    this.reducedStart = 0
    this.group.visible = false
    this.lightBurst.visible = false
    this.reducedGlow.visible = false
    this.light.intensity = 0
    this.halo.material.opacity = 0
    this.bloom.material.opacity = 0
    this.reducedGlow.material.opacity = 0
    this.rays.material.uniforms.strength.value = 0
    this.rays.material.uniforms.time.value = 0
  }
}
