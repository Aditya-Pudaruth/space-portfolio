import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = await readFile(new URL('../src/scene/PlanetRotation.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } })
const { PlanetRotation } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

function drag(direction = 1) {
  const rotation = new PlanetRotation()
  rotation.begin(0)
  for (let frame = 1; frame <= 12; frame++) {
    rotation.move(direction * 0.05, frame * 1000 / 60)
    rotation.step(1 / 60)
  }
  return rotation
}

function advance(rotation, seconds, fps = 60) {
  const count = Math.round(seconds * fps)
  let angle = 0
  for (let frame = 0; frame < count; frame++) angle += rotation.step(seconds / count)
  return angle
}

test('left and right drags coast in the requested direction, then return to the base spin', () => {
  for (const direction of [-1, 1]) {
    const rotation = drag(direction)
    rotation.release(200)
    assert.ok(rotation.step(1 / 60) * direction > 0)
    assert.ok(advance(rotation, 0.5) * direction > 0)
    advance(rotation, 4)
    assert.ok(Math.abs(rotation.step(1 / 60)) < 1e-8, 'Extra rotation settles, leaving the scene’s normal spin')
  }
})

test('release preserves position and angular velocity', () => {
  const rotation = drag()
  const epsilon = 1e-6
  const speedBefore = rotation.step(epsilon) / epsilon
  rotation.release(200)
  assert.equal(rotation.step(0), 0, 'Release cannot change the displayed angle')
  const speedAfter = rotation.step(epsilon) / epsilon
  assert.ok(Math.abs(speedBefore - speedAfter) < 0.001, 'Release cannot abruptly stop or accelerate rotation')
})

test('coasting follows the same path at different frame rates', () => {
  const positions = [30, 60, 144].map(fps => {
    const rotation = drag()
    rotation.release(200)
    return advance(rotation, 1.5, fps)
  })
  assert.ok(Math.max(...positions) - Math.min(...positions) < 1e-10)
})

test('holding still before release suppresses a stale flick', () => {
  const flick = drag(), held = drag()
  flick.release(200)
  advance(held, 0.6)
  held.release(800)
  assert.ok(advance(flick, 2) > advance(held, 2) + 0.2)
})

test('a quick drag and release between animation frames is preserved', () => {
  const rotation = new PlanetRotation()
  rotation.begin(0)
  rotation.move(0.4, 10)
  rotation.release(10)
  assert.ok(advance(rotation, 1) > 0.4)
})

test('catching a coasting planet and reversing it does not jump', () => {
  const rotation = drag()
  rotation.release(200)
  advance(rotation, 0.2)
  rotation.begin(400)
  assert.equal(rotation.step(0), 0)
  for (let frame = 1; frame <= 20; frame++) {
    rotation.move(-0.06, 400 + frame * 1000 / 60)
    assert.ok(Math.abs(rotation.step(1 / 60)) < 0.2)
  }
  rotation.release(734)
  assert.ok(advance(rotation, 0.3) < 0)
})

test('reduced motion removes inertia while preserving direct drag and keyboard input', () => {
  const rotation = drag()
  rotation.release(200)
  advance(rotation, 0.1)
  rotation.setReducedMotion(true)
  assert.equal(rotation.step(1 / 60), 0, 'Changing the preference must not snap the planet')
  rotation.begin(300)
  rotation.move(-0.25, 320)
  assert.equal(rotation.step(1 / 60), -0.25)
  rotation.release(320)
  assert.equal(advance(rotation, 1), 0)
  rotation.nudge(0.3)
  assert.ok(Math.abs(rotation.step(1 / 60) - 0.3) < 1e-12)
})

test('cancel and navigation reset leave no active gesture or residual spin', () => {
  const rotation = drag()
  rotation.cancel()
  for (let frame = 0; frame < 90; frame++) assert.ok(rotation.step(1 / 60) >= -1e-12, 'Cancellation slows to rest without springing backwards')
  advance(rotation, 3)
  assert.ok(Math.abs(rotation.step(1 / 60)) < 1e-10)
  rotation.reset()
  rotation.move(1, 500)
  rotation.release(500)
  assert.equal(advance(rotation, 1), 0)
})
