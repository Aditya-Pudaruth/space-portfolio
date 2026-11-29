const spring = 22
const friction = 4
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))

/** Extra rotation layered over a world's normal spin, without resetting its orientation. */
export class PlanetRotation {
  private angle = 0
  private target = 0
  private velocity = 0
  private coast = 0
  private inputVelocity = 0
  private lastMove = 0
  private dragging = false
  private reducedMotion = false

  begin(time: number) {
    this.dragging = true
    this.coast = 0
    this.inputVelocity = 0
    this.lastMove = time
  }

  move(radians: number, time: number) {
    if (!this.dragging || !Number.isFinite(radians) || radians === 0) return
    const seconds = Math.max((time - this.lastMove) / 1000, 1 / 240)
    const blend = 1 - Math.exp(-seconds / 0.035)
    this.inputVelocity += (clamp(radians / seconds, 4) - this.inputVelocity) * blend
    this.target += radians
    this.lastMove = time
  }

  release(time: number) {
    if (!this.dragging) return
    this.dragging = false
    // Holding still before releasing should not replay an old flick.
    this.coast = this.reducedMotion ? 0 : this.inputVelocity * Math.exp(-Math.max(0, time - this.lastMove) / 65)
  }

  cancel() {
    this.dragging = false
    this.coast = this.inputVelocity = 0
    this.target = this.angle + (this.reducedMotion ? 0 : this.velocity / spring)
  }

  nudge(radians: number) {
    if (this.dragging) return
    this.coast = 0
    this.target += radians
  }

  setReducedMotion(reduced: boolean) {
    if (reduced && !this.reducedMotion) {
      if (!this.dragging) this.target = this.angle
      this.velocity = this.coast = 0
    }
    this.reducedMotion = reduced
  }

  step(seconds: number) {
    const previous = this.angle
    if (this.reducedMotion) {
      this.angle = this.target
      this.velocity = this.coast = 0
    } else if (seconds > 0) {
      // Exact critically damped response to an exponentially slowing target.
      // Position and velocity stay continuous on release and across frame rates.
      const travel = this.coast / friction
      const restingTarget = this.target + travel
      const forcing = -spring * spring * travel / ((spring - friction) ** 2)
      const error = this.angle - restingTarget - forcing
      const relativeVelocity = this.velocity + friction * forcing
      const coefficient = relativeVelocity + spring * error
      const springDecay = Math.exp(-spring * seconds)
      const coastDecay = Math.exp(-friction * seconds)
      this.angle = restingTarget + forcing * coastDecay + (error + coefficient * seconds) * springDecay
      this.velocity = -friction * forcing * coastDecay + (relativeVelocity - spring * coefficient * seconds) * springDecay
      this.target = restingTarget - travel * coastDecay
      this.coast *= coastDecay
    }
    return this.angle - previous
  }

  reset() {
    this.angle = this.target = this.velocity = this.coast = this.inputVelocity = 0
    this.dragging = false
  }
}
