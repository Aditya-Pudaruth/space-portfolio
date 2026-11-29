import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import * as THREE from 'three'

// Exercise the real scene modules in Node without requiring a GPU or a DOM library.
const runtime = new URL('../.asset-cache/orbital-test-runtime/', import.meta.url)
await mkdir(new URL('scene/', runtime), { recursive: true })
const sceneFiles = (await readdir(new URL('../src/scene/', import.meta.url))).filter(file => file.endsWith('.ts'))
await Promise.all(['content.ts', ...sceneFiles.map(file => 'scene/' + file)].map(async file => {
  const source = await readFile(new URL('../src/' + file, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } })
  const output = outputText.replace(/(from\s+['"])(\.{1,2}\/[^'"]+)(['"])/g, '$1$2.mjs$3')
    .replace(/from 'three'/g, `from '${import.meta.resolve('three')}'`)
  await writeFile(new URL(file.replace(/\.ts$/, '.mjs'), runtime), output)
}))
const { neighborhoods, TAU, eccentricAnomaly, orbitCoordinates, moonAnomaly, debrisBelts } = await import(new URL('scene/OrbitalMechanics.mjs', runtime))
const { PlanetEnvironment } = await import(new URL('scene/PlanetEnvironment.mjs', runtime))
const { DebrisField } = await import(new URL('scene/DebrisField.mjs', runtime))
const { SolarScene } = await import(new URL('scene/SolarScene.mjs', runtime))
const { arrangeCompactLabels } = await import(new URL('scene/OverviewLabels.mjs', runtime))
const { saturnMaterial, saturnRingMaterial } = await import(new URL('scene/SaturnMaterials.mjs', runtime))
const { softenPlanetLight } = await import(new URL('scene/planetLighting.mjs', runtime))
const { destinations, sun } = await import(new URL('content.mjs', runtime))

// Procedural drawing is checked separately from actual browser/GPU rendering.
const context = {
  createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
  putImageData() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {},
  save() {}, restore() {}, translate() {}, scale() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {},
}
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => context }) }
const moonTexture = new THREE.DataTexture(new Uint8Array([170, 170, 165, 255]), 1, 1)
const fixtures = destinations.map(destination => {
  const root = new THREE.Group()
  root.position.set(...destination.position)
  root.rotation.z = neighborhoods[destination.id].obliquityDeg * Math.PI / 180 * (['about', 'projects'].includes(destination.id) ? 1 : -1)
  const environment = new PlanetEnvironment(destination, root, { highDetail: false, moon: () => moonTexture }, 0.14)
  return { destination, root, environment }
})

test('Kepler solution closes the equation across eccentricities and many revolutions', () => {
  for (const e of [0, 0.000016, 0.015, 0.0554, 0.3, 0.65]) {
    for (let i = -150; i <= 150; i++) {
      const mean = i * 0.357
      const eccentric = eccentricAnomaly(mean, e)
      const normalized = ((mean % TAU) + TAU) % TAU
      assert.ok(Math.abs(eccentric - e * Math.sin(eccentric) - normalized) < 1e-10)
    }
  }
})

test('elliptical motion has correct apsides and speeds up at periapsis', () => {
  const a = 2.12, e = 0.0554
  const periapsis = new THREE.Vector3().copy(orbitCoordinates(a, e, 0))
  const apoapsis = new THREE.Vector3().copy(orbitCoordinates(a, e, Math.PI))
  assert.ok(Math.abs(periapsis.length() - a * (1 - e)) < 1e-12)
  assert.ok(Math.abs(apoapsis.length() - a * (1 + e)) < 1e-12)
  const periSpeed = periapsis.distanceTo(new THREE.Vector3().copy(orbitCoordinates(a, e, 1e-4)))
  const apoSpeed = apoapsis.distanceTo(new THREE.Vector3().copy(orbitCoordinates(a, e, Math.PI + 1e-4)))
  assert.ok(periSpeed > apoSpeed * 1.1)
})

test('moon periods retain their ratios and return to the same place after a revolution', () => {
  for (const system of Object.values(neighborhoods)) {
    for (const moon of system.moons) {
      const seconds = moon.periodDays / system.daysPerSecond
      assert.ok(Math.abs(moonAnomaly(moon, seconds, system.daysPerSecond) - moon.phase - TAU) < 1e-12)
      const first = new THREE.Vector3().copy(orbitCoordinates(moon.displayOrbit, moon.eccentricity, moon.phase))
      const last = new THREE.Vector3().copy(orbitCoordinates(moon.displayOrbit, moon.eccentricity, moonAnomaly(moon, seconds, system.daysPerSecond)))
      assert.ok(first.distanceTo(last) < 1e-12)
    }
  }
  assert.ok(neighborhoods.projects.moons[0].periodDays < neighborhoods.projects.moons[1].periodDays / 3)
})

test('Triton is retrograde exactly once; lunar inclination is relative to the ecliptic', () => {
  for (const { environment, root } of fixtures) {
    for (const moon of environment.moons) {
      const orbitNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(moon.plane.quaternion)
      assert.equal(orbitNormal.y < 0, moon.definition.name === 'Triton', moon.definition.name)
      if (moon.definition.name === 'Moon') {
        orbitNormal.applyQuaternion(root.quaternion)
        assert.ok(Math.abs(Math.acos(orbitNormal.y) * 180 / Math.PI - 5.16) < 1e-9)
      }
    }
  }
})

test('moons are tidally locked and their orbits clear the planet and Saturn rings', () => {
  for (const { destination, environment } of fixtures) {
    for (const seconds of [0, 7.123, 28, 93.5, 371]) {
      environment.update(seconds)
      for (const { definition, body } of environment.moons) {
        const face = new THREE.Vector3(0, 0, 1).applyQuaternion(body.quaternion)
        assert.ok(face.dot(body.position.clone().normalize().negate()) > 1 - 1e-12)
        const innerSurface = definition.displayOrbit * (1 - definition.eccentricity) - definition.displayRadius * Math.max(...(definition.irregular ?? [1]))
        assert.ok(innerSurface > (destination.id === 'skills' ? 1.85 / destination.size : 1.055), definition.name)
      }
    }
  }
})

test('Earth spacecraft use inclined, polar and equatorial planes with a stable nadir attitude', () => {
  const { environment } = fixtures.find(item => item.destination.id === 'about')
  assert.equal(environment.satellites.length, 3)
  const inclinations = environment.satellites.map(item => Math.acos(new THREE.Vector3(0, 1, 0).applyQuaternion(item.plane.quaternion).y) * 180 / Math.PI)
  assert.ok(Math.abs(inclinations[0] - 51.6) < 1e-8)
  assert.ok(Math.abs(inclinations[1] - 97.8) < 1e-8)
  assert.equal(inclinations[2], 0)
  for (const seconds of [0, 8, 70]) {
    environment.update(seconds)
    for (const satellite of environment.satellites) {
      assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(satellite.craft.quaternion).dot(satellite.craft.position.clone().normalize()) > 1 - 1e-12)
    }
  }
  const geo = environment.satellites[2]
  assert.ok(Math.abs(TAU / geo.period - 0.14) < 1e-12)
})

test('close-ups use the original planet size and Saturn ring clearance, independent of moon extent', () => {
  const scene = Object.create(SolarScene.prototype)
  scene.systems = new Map(fixtures.map(({ destination, root }) => [destination.id, { root }]))
  scene.environments = new Map(fixtures.map(({ destination, environment }) => [destination.id, environment]))
  scene.focusProbeCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 180)
  scene.focusProbePoint = new THREE.Vector3()
  const saturn = fixtures.find(item => item.destination.id === 'skills')
  const rings = new THREE.Mesh(new THREE.RingGeometry(1.03, 1.85, 64))
  rings.rotation.x = -Math.PI / 2; saturn.root.add(rings)
  for (const [hostWidth, hostHeight, width, height] of [[1440, 900, 576, 522], [1100, 883, 440, 512], [390, 844, 343, 270], [320, 568, 282, 200], [844, 390, 338, 142]]) {
    scene.host = { clientWidth: hostWidth, clientHeight: hostHeight }
    scene.focusBounds = { left: hostWidth - width - 12, top: 20, width, height }
    const focalLength = hostHeight / (2 * Math.tan(20 * Math.PI / 180))
    for (const { environment, destination, root } of fixtures) {
      const framing = scene.focusFrame(destination.id)
      const expectedRadius = Math.min(width, height) * 0.36 * (neighborhoods[destination.id].radiusKm / 6371) ** 0.02
      const expectedDistance = destination.size * 1.055 / Math.sin(Math.atan(expectedRadius / focalLength))
      if (destination.id !== 'skills') {
        assert.ok(Math.abs(framing.offset.length() - expectedDistance) < 1e-10, destination.planet)
      } else {
        assert.ok(framing.offset.length() >= expectedDistance - 1e-10)
        const camera = new THREE.PerspectiveCamera(40, hostWidth / hostHeight, 0.1, 180)
        camera.position.copy(root.position).add(framing.offset); camera.lookAt(root.position)
        camera.setViewOffset(hostWidth, hostHeight, framing.view.x, framing.view.y, hostWidth, hostHeight)
        camera.updateMatrixWorld(true); rings.updateWorldMatrix(true, false)
        for (let i = 0; i < 64; i++) {
          const point = new THREE.Vector3(Math.cos(i / 64 * TAU) * 1.85, Math.sin(i / 64 * TAU) * 1.85, 0).applyMatrix4(rings.matrixWorld).project(camera)
          const x = (point.x + 1) * hostWidth / 2, y = (1 - point.y) * hostHeight / 2
          assert.ok(x >= 12 - 1e-8 && x <= hostWidth - 12 + 1e-8, 'Saturn rings stay within the screen')
          assert.ok(y >= scene.focusBounds.top + 6 - 1e-8 && y <= scene.focusBounds.top + height - 6 + 1e-8, 'Saturn rings stay within the vertical viewport')
        }
      }
      const saved = environment.extents.map(sample => ({ position: sample.position.clone(), radius: sample.radius }))
      environment.extents.forEach(sample => { sample.position.multiplyScalar(100); sample.radius *= 100 })
      environment.update(123.45)
      const expanded = scene.focusFrame(destination.id)
      assert.ok(framing.offset.distanceTo(expanded.offset) < 1e-12, 'Moon system size cannot shrink the planet')
      assert.ok(framing.view.distanceTo(expanded.view) < 1e-12)
      environment.extents.forEach((sample, index) => { sample.position.copy(saved[index].position); sample.radius = saved[index].radius })
    }
  }
  saturn.root.remove(rings); rings.geometry.dispose(); rings.material.dispose()
})

test('debris is deterministic, sparse instanced geometry with bounded heliocentric orbits', () => {
  for (const [key, belt] of Object.entries(debrisBelts)) {
    const options = { ...belt, count: 250, minSize: 0.012, maxSize: 0.065, rate: 0.025, tint: '#a39683', mainBeltGaps: key === 'main' }
    const a = new DebrisField(options), b = new DebrisField(options)
    assert.deepEqual(a.mesh.geometry.attributes.orbitElements.array, b.mesh.geometry.attributes.orbitElements.array)
    assert.equal(a.mesh.geometry.instanceCount, 250)
    assert.equal(a.mesh.geometry.attributes.position.count, 60)
    const elements = a.mesh.geometry.attributes.orbitElements.array
    for (let i = 0; i < elements.length; i += 4) {
      const [semiMajor, eccentricity] = elements.slice(i, i + 2)
      assert.ok(semiMajor * (1 - eccentricity) >= belt.inner - 1e-5)
      assert.ok(semiMajor * (1 + eccentricity) <= belt.outer + 1e-5)
    }
    a.update(18.5); assert.equal(a.mesh.material.uniforms.time.value, 18.5)
    a.mesh.geometry.dispose(); a.mesh.material.dispose(); b.mesh.geometry.dispose(); b.mesh.material.dispose()
  }
  assert.ok(debrisBelts.main.inner > destinations.find(item => item.id === 'projects').orbit)
  assert.ok(debrisBelts.main.outer < destinations.find(item => item.id === 'experience').orbit)
  const neptune = destinations.find(item => item.id === 'contact')
  assert.ok(debrisBelts.kuiper.inner > neptune.orbit + neptune.size)
  assert.deepEqual(sun.position, [-6.8, 0, 0])
})

test('selecting a planet hides distant belts while retaining its neighborhood and restores the overview', () => {
  const scene = Object.create(SolarScene.prototype)
  scene.systems = new Map(fixtures.map(({ destination, root }) => [destination.id, { root }]))
  scene.environments = new Map(fixtures.map(({ destination, environment }) => [destination.id, environment]))
  scene.decorations = new THREE.Group()
  fixtures.forEach(({ environment }) => assert.ok(environment.orbitGuides.every(guide => !guide.visible), 'Overview starts without small-object orbit guides'))
  for (const { destination } of fixtures) {
    scene.showPlanets(destination.id)
    for (const [id, system] of scene.systems) assert.equal(system.root.visible, id === destination.id)
    for (const { destination: planet, environment } of fixtures) {
      assert.equal(environment.orbitGuides.length, neighborhoods[planet.id].moons.length)
      assert.ok(environment.orbitGuides.every(guide => guide.visible === (planet.id === destination.id)))
      assert.ok(environment.moons.every(moon => moon.body.visible), 'Toggling guides preserves the moon meshes')
      assert.ok(environment.fields.every(field => field.mesh.visible), 'Physical ring particles retain their visibility')
    }
    assert.equal(scene.decorations.visible, false)
  }
  scene.showPlanets(null)
  assert.ok([...scene.systems.values()].every(system => system.root.visible))
  fixtures.forEach(({ environment }) => assert.ok(environment.orbitGuides.every(guide => !guide.visible), 'Returning hides guides again'))
  assert.equal(scene.decorations.visible, true)
})

test('the phone fade follows the close-up on scroll and clears when focus ends', () => {
  const scene = Object.create(SolarScene.prototype)
  const properties = new Map()
  scene.renderer = {
    domElement: { style: { setProperty: properties.set.bind(properties), removeProperty: properties.delete.bind(properties) } },
  }
  scene.host = { getBoundingClientRect: () => ({ left: 0, top: 0 }) }
  const viewport = { left: 22, top: 321, width: 330, height: 270 }
  scene.focusViewport = { getBoundingClientRect: () => viewport }
  scene.refreshFocusBounds()
  assert.equal(properties.get('--focus-top'), '321px')
  assert.equal(properties.get('--focus-bottom'), '591px')

  viewport.top -= 400
  scene.refreshFocusBounds()
  assert.equal(properties.get('--focus-top'), '-79px')
  assert.equal(properties.get('--focus-bottom'), '191px')

  scene.setFocusViewport(null)
  assert.equal(properties.size, 0)
})

test('new shaders preserve lighting hooks, eclipse sunlight and vary rings by planet', () => {
  for (const { environment, destination } of fixtures) {
    const materials = []
    environment.group.traverse(object => { if (object.material instanceof THREE.MeshStandardMaterial) materials.push(object.material) })
    for (const material of new Set(materials)) {
      const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} }
      material.onBeforeCompile(shader, {})
      assert.ok(shader.uniforms.eclipseRadius.value > 0)
      assert.ok(shader.fragmentShader.includes('reflectedLight.directDiffuse *= eclipseVisibility'))
      assert.ok(shader.vertexShader.includes('vOrbiterWorld ='))
      if (material.map?.name.includes('procedural')) assert.ok(shader.fragmentShader.includes('planetPenumbra'))
      if (destination.id === 'contact' && shader.fragmentShader.includes('vDustRing')) assert.ok(shader.fragmentShader.includes('band(r, 2.556'))
    }
  }
})

test('Saturn projects ring and globe shadows from the point light while preserving fill lighting', () => {
  const surface = new THREE.Texture(), ringMap = new THREE.Texture()
  const materials = [softenPlanetLight(saturnMaterial(surface, ringMap)), saturnRingMaterial(ringMap, 0.78)]
  const expectedCalls = [
    'ringSunVisibility(geometryPosition, pointLight.position - geometryPosition)',
    'globeSunVisibility(pointLight.position - geometryPosition)',
  ]
  for (const [index, material] of materials.entries()) {
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} }
    material.onBeforeCompile(shader, {})
    const start = shader.fragmentShader.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )')
    const end = shader.fragmentShader.indexOf('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', start)
    assert.ok(start > 0 && end > start)
    const call = `directLight.color *= ${expectedCalls[index]};`
    assert.ok(shader.fragmentShader.slice(start, end).includes(call))
    assert.ok(!shader.fragmentShader.slice(end).includes(call))
    assert.doesNotMatch(shader.fragmentShader, /reflectedLight\.direct(?:Diffuse|Specular) \*=/)
    material.dispose()
  }
  surface.dispose(); ringMap.dispose()
})

test('phone callouts stay separated at narrow widths and larger text sizes', () => {
  for (const width of [305, 360, 375, 685]) for (const fontScale of [1, 1.25, 1.5]) {
    const labelWidth = 110 * fontScale, labelHeight = 68 * fontScale
    const labels = ['sun', 'earth', 'mars', 'jupiter', 'saturn', 'neptune'].map((id, index) => ({
      id, x: 45 + index * (width - 85) / 5, y: 420 + index % 2 * 30, visible: true,
    }))
    const arranged = arrangeCompactLabels(labels, width, 0, labelWidth, labelHeight)
    for (let a = 0; a < arranged.length; a++) {
      assert.ok(arranged[a].x - labelWidth / 2 >= 0)
      assert.ok(arranged[a].x + labelWidth / 2 <= width)
      assert.equal(arranged[a].anchorX, labels[a].x)
      for (let b = a + 1; b < arranged.length; b++) {
        assert.ok(Math.abs(arranged[a].x - arranged[b].x) > labelWidth || Math.abs(arranged[a].y - arranged[b].y) > labelHeight)
      }
    }
  }
})
