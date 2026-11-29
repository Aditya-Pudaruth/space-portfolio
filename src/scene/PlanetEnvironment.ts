import * as THREE from 'three'
import type { Destination, DestinationId } from '../content'
import { DebrisField } from './DebrisField'
import { degreesToRadians, moonAnomaly, neighborhoods, orbitCoordinates, TAU } from './OrbitalMechanics'
import type { MoonDefinition } from './OrbitalMechanics'
import { eclipsedMaterial, irregularMoonGeometry, moonMaterial, moonSurfaceTexture, titanAtmosphere, TITAN_HAZE_SCALE } from './MoonMaterials'
import type { PlanetTextures } from './materials'

interface MoonOrbit { definition: MoonDefinition; plane: THREE.Group; body: THREE.Mesh }
interface SatelliteOrbit { plane: THREE.Group; craft: THREE.Group; radius: number; period: number; phase: number }
export interface OrbitExtent { position: THREE.Vector3; radius: number }

const yAxis = new THREE.Vector3(0, 1, 0)
const xAxis = new THREE.Vector3(1, 0, 0)

function orbitOrientation(inclination: number, node: number, periapsis = 0) {
  return new THREE.Quaternion().setFromAxisAngle(yAxis, -degreesToRadians(node))
    .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, degreesToRadians(inclination)))
    .multiply(new THREE.Quaternion().setFromAxisAngle(yAxis, -degreesToRadians(periapsis)))
}

/** Each neighborhood follows its planet's translation, independently of surface spin/drag. */
export class PlanetEnvironment {
  readonly group = new THREE.Group()
  readonly extents: OrbitExtent[] = []
  private center = new THREE.Vector3()
  private moons: MoonOrbit[] = []
  private satellites: SatelliteOrbit[] = []
  private fields: DebrisField[] = []
  private orbitGuides: THREE.LineLoop[] = []
  private orbitalTime = { value: 0 }
  private radialDirection = new THREE.Vector3()

  constructor(private destination: Destination, root: THREE.Group, textures: PlanetTextures, spin: number) {
    this.group.name = destination.planet + ' · moons and orbital material'
    root.add(this.group)
    const definition = neighborhoods[destination.id]
    this.center.copy(root.position)
    for (const moon of definition.moons) {
      const plane = new THREE.Group()
      plane.name = moon.name + ' orbit'
      plane.quaternion.copy(orbitOrientation(moon.inclinationDeg, moon.nodeDeg, moon.periapsisDeg))
      // Earth's axial tilt must not tip the lunar orbit 23° out of the ecliptic.
      if (moon.plane === 'ecliptic') plane.quaternion.premultiply(root.quaternion.clone().invert())
      const radius = destination.size * moon.displayRadius
      const texture = moon.surface === 'lunar' ? textures.moon() : moonSurfaceTexture(moon, textures.highDetail)
      const geometry = moon.irregular ? irregularMoonGeometry(radius, moon.irregular) : new THREE.SphereGeometry(radius, 40, 28)
      const body = new THREE.Mesh(geometry, moonMaterial(moon, texture, this.center, destination.size))
      body.name = moon.name
      body.raycast = () => {}
      if (moon.surface === 'haze') {
        const haze = new THREE.Mesh(new THREE.SphereGeometry(radius * TITAN_HAZE_SCALE, 40, 28), titanAtmosphere(this.center, destination.size))
        haze.name = 'Titan · atmospheric haze'
        haze.raycast = () => {}
        body.add(haze)
      }
      plane.add(body); this.group.add(plane)
      this.moons.push({ definition: moon, plane, body })
      const points: THREE.Vector3[] = []
      for (let i = 0; i <= 128; i++) {
        const point = orbitCoordinates(moon.displayOrbit * destination.size, moon.eccentricity, i / 128 * TAU, new THREE.Vector3())
        points.push(point)
        if (i < 128) this.extents.push({ position: point.clone().applyQuaternion(plane.quaternion), radius: radius * (moon.surface === 'haze' ? TITAN_HAZE_SCALE : Math.max(...(moon.irregular ?? [1]))) })
      }
      const guide = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points.slice(0, -1)), new THREE.LineBasicMaterial({
        color: 0x9aaebf, transparent: true, opacity: destination.id === 'about' ? 0.13 : 0.055, depthWrite: false,
      }))
      guide.visible = false
      this.orbitGuides.push(guide)
      guide.name = moon.name + ' · orbit guide'; guide.raycast = () => {}; plane.add(guide)
    }
    if (destination.id === 'about') this.createSatellites(spin)
    if (destination.id === 'experience' || destination.id === 'contact') this.createRings(destination.id, textures.highDetail)
    if (destination.id === 'skills') {
      // The existing A/B/C rings stay intact; resolve a sparse sample of icy ring particles.
      this.addField({ name: 'Saturn · icy ring fragments', inner: 1.04, outer: 1.84, count: textures.highDetail ? 460 : 230,
        seed: 602, minSize: 0.002, maxSize: 0.008, inclination: 0.004, rate: 0.16,
        tint: '#bdb6a6', opacity: 0.65, planetRadius: destination.size })
    }
    this.update(0)
  }

  private addField(options: ConstructorParameters<typeof DebrisField>[0]) {
    const field = new DebrisField(options)
    this.fields.push(field); this.group.add(field.mesh)
  }

  private createRings(id: DestinationId, highDetail: boolean) {
    const radius = this.destination.size
    const neptune = id === 'contact'
    const inner = neptune ? 1.66 : 1.28, outer = neptune ? 2.59 : 1.96
    const material = eclipsedMaterial(new THREE.MeshStandardMaterial({
      color: neptune ? 0xaaa7a1 : 0xa69c88, roughness: 1,
      transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
    }), this.center, radius)
    const eclipseHook = material.onBeforeCompile.bind(material)
    material.onBeforeCompile = (shader, renderer) => {
      eclipseHook(shader, renderer)
      shader.uniforms.dustTime = this.orbitalTime
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDustRing;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDustRing = position.xy;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vDustRing; uniform float dustTime;
        float band(float r, float center, float width) { return exp(-pow((r - center) / width, 2.0)); }`)
        .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
          float r = length(vDustRing) / ${radius.toFixed(6)};
          float azimuth = atan(vDustRing.y, vDustRing.x);
          ${neptune ? `
            float density = band(r, 1.702, 0.011) * 0.045 + band(r, 2.161, 0.01) * 0.10
              + band(r, 2.25, 0.07) * 0.023 + band(r, 2.339, 0.009) * 0.07 + band(r, 2.556, 0.012) * 0.14;
            // Stylized arc placement, not a reconstruction of their current longitude.
            density += band(r, 2.556, 0.012) * pow(max(cos(azimuth - 0.4 - dustTime * 0.16), 0.0), 90.0) * 0.24;
          ` : `
            float density = band(r, 1.49, 0.19) * 0.02 + band(r, 1.795, 0.047) * 0.13
              + band(r, 1.9, 0.07) * 0.025;
          `}
          diffuseColor.a *= density;
          if (diffuseColor.a < 0.002) discard;`)
    }
    material.customProgramCacheKey = () => (neptune ? 'neptune-five-dust-rings-v1' : 'jupiter-halo-main-gossamer-v1') + '-eclipse'
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * inner, radius * outer, 192, 1), material)
    ring.rotation.x = -Math.PI / 2
    ring.name = neptune ? 'Neptune · Galle, Le Verrier, Lassell, Arago and Adams rings' : 'Jupiter · faint dust rings'
    ring.raycast = () => {}; this.group.add(ring)
    this.addField({ name: neptune ? 'Neptune · Adams ring particles and arc' : 'Jupiter · inner ring dust',
      inner: radius * (neptune ? 2.535 : 1.75), outer: radius * (neptune ? 2.57 : 1.85), count: highDetail ? 360 : 170,
      seed: neptune ? 801 : 501, minSize: radius * 0.0018, maxSize: radius * 0.008,
      inclination: 0.002, rate: neptune ? 0.16 : 0.20, tint: '#b4b1a7', opacity: 0.6,
      planetRadius: radius, arcs: neptune })
  }

  private createSatellites(spin: number) {
    const radius = this.destination.size
    const aluminum = eclipsedMaterial(new THREE.MeshStandardMaterial({ color: 0xb8c1c8, metalness: 0.72, roughness: 0.38 }), this.center, radius)
    const foil = eclipsedMaterial(new THREE.MeshStandardMaterial({ color: 0xb89a4e, metalness: 0.68, roughness: 0.55 }), this.center, radius)
    const panelCanvas = document.createElement('canvas')
    panelCanvas.width = 128; panelCanvas.height = 64
    const context = panelCanvas.getContext('2d')!
    context.fillStyle = '#142e53'; context.fillRect(0, 0, 128, 64)
    context.strokeStyle = '#7794a5'; context.lineWidth = 0.8
    for (let x = 0; x <= 128; x += 16) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, 64); context.stroke() }
    for (let y = 0; y <= 64; y += 16) { context.beginPath(); context.moveTo(0, y); context.lineTo(128, y); context.stroke() }
    const panelTexture = new THREE.CanvasTexture(panelCanvas); panelTexture.colorSpace = THREE.SRGBColorSpace
    const panel = eclipsedMaterial(new THREE.MeshStandardMaterial({ map: panelTexture, metalness: 0.5, roughness: 0.37 }), this.center, radius)
    const configurations = [
      { name: 'Low-Earth-orbit research station', inclination: 51.6, node: 15, radius: 1.19, period: 26, phase: 0.4, station: true },
      { name: 'Polar Earth-observation satellite', inclination: 97.8, node: 107, radius: 1.28, period: 29, phase: 3.7, station: false },
      { name: 'Equatorial communications satellite', inclination: 0, node: 0, radius: 1.7, period: TAU / spin, phase: 2.2, station: false },
    ]
    for (const item of configurations) {
      const plane = new THREE.Group(), craft = new THREE.Group()
      plane.name = item.name + ' orbit'; craft.name = item.name
      plane.quaternion.copy(orbitOrientation(item.inclination, item.node))
      const unit = radius * (item.station ? 0.047 : 0.043)
      const box = (width: number, height: number, depth: number, x: number, material: THREE.Material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width * unit, height * unit, depth * unit), material)
        mesh.position.x = x * unit; mesh.raycast = () => {}; craft.add(mesh); return mesh
      }
      box(0.65, 0.65, item.station ? 2.5 : 0.85, 0, foil)
      box(item.station ? 5.2 : 4.2, 0.09, 0.1, 0, aluminum)
      for (const side of [-1, 1]) {
        box(item.station ? 1.8 : 1.6, 0.09, item.station ? 1.85 : 1.2, side * 1.48, panel)
        if (item.station) { const second = box(1.8, 0.09, 1.85, side * 1.48, panel); second.position.z = 2.1 * unit }
      }
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(unit * 0.035, unit * 0.035, unit * 1.5, 6), aluminum)
      antenna.position.y = unit * 0.9; antenna.raycast = () => {}; craft.add(antenna)
      plane.add(craft); this.group.add(plane)
      this.satellites.push({ plane, craft, radius: item.radius * radius, period: item.period, phase: item.phase })
      // Satellites remain inside the lunar orbit, so its extent already encloses them.
    }
  }

  update(seconds: number) {
    this.orbitalTime.value = seconds
    const parent = this.group.parent!
    this.center.copy(parent.position)
    const { daysPerSecond } = neighborhoods[this.destination.id]
    for (const { definition, body } of this.moons) {
      orbitCoordinates(definition.displayOrbit * this.destination.size, definition.eccentricity, moonAnomaly(definition, seconds, daysPerSecond), body.position)
      // All selected moons are synchronously rotating: the same face follows the planet.
      body.rotation.y = Math.atan2(-body.position.x, -body.position.z)
    }
    for (const { craft, radius, period, phase } of this.satellites) {
      orbitCoordinates(radius, 0, phase + seconds / period * TAU, craft.position)
      // Local +Y points away from Earth; the bus keeps a nadir-facing attitude.
      craft.quaternion.setFromUnitVectors(yAxis, this.radialDirection.copy(craft.position).normalize())
    }
    for (const field of this.fields) field.update(seconds)
  }

  setFocused(focused: boolean) {
    for (const guide of this.orbitGuides) guide.visible = focused
  }
}
