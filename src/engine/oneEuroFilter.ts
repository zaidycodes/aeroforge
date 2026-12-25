/**
 * 1€ (One Euro) adaptive low-pass filter for noisy real-time spatial tracking.
 * Reference: Casiez, Roussel, Vogel (CHI 2012) — "1€ Filter: A Simple Speed-based
 * Low-pass Filter for Noisy Input in Interactive Systems".
 */

function smoothingFactor(te: number, cutoff: number): number {
  const r = 2 * Math.PI * cutoff * te
  return r / (r + 1)
}

function exponentialSmoothing(a: number, x: number, xPrev: number): number {
  return a * x + (1 - a) * xPrev
}

export class OneEuroFilter {
  public readonly minCutoff: number
  public readonly beta: number
  public readonly dCutoff: number

  private xPrev: number | null = null
  private dxPrev = 0
  private tPrev: number | null = null

  constructor(minCutoff = 1.2, beta = 0.05, dCutoff = 1.0) {
    this.minCutoff = minCutoff
    this.beta = beta
    this.dCutoff = dCutoff
  }

  public filter(value: number, timestampSeconds: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value
      this.dxPrev = 0
      this.tPrev = timestampSeconds
      return value
    }

    const rawDt = timestampSeconds - this.tPrev
    // Guard against duplicate or stalled frames (clamp between 1ms and 100ms).
    if (rawDt <= 0) {
      return this.xPrev
    }
    const te = Math.min(Math.max(rawDt, 1 / 240), 0.1)

    const aD = smoothingFactor(te, this.dCutoff)
    const dx = (value - this.xPrev) / te
    const dxHat = exponentialSmoothing(aD, dx, this.dxPrev)

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat)
    const a = smoothingFactor(te, cutoff)
    const xHat = exponentialSmoothing(a, value, this.xPrev)

    this.xPrev = xHat
    this.dxPrev = dxHat
    this.tPrev = timestampSeconds
    return xHat
  }

  public reset(): void {
    this.xPrev = null
    this.dxPrev = 0
    this.tPrev = null
  }
}

export interface FilteredVec3 {
  x: number
  y: number
  z: number
}

export class OneEuroFilter3D {
  private readonly fx: OneEuroFilter
  private readonly fy: OneEuroFilter
  private readonly fz: OneEuroFilter

  constructor(minCutoff = 1.2, beta = 0.05, dCutoff = 1.0) {
    this.fx = new OneEuroFilter(minCutoff, beta, dCutoff)
    this.fy = new OneEuroFilter(minCutoff, beta, dCutoff)
    this.fz = new OneEuroFilter(minCutoff, beta, dCutoff)
  }

  public filter(
    x: number,
    y: number,
    z: number,
    timestampSeconds: number,
    out?: FilteredVec3,
  ): FilteredVec3 {
    const nx = this.fx.filter(x, timestampSeconds)
    const ny = this.fy.filter(y, timestampSeconds)
    const nz = this.fz.filter(z, timestampSeconds)
    if (out) {
      out.x = nx
      out.y = ny
      out.z = nz
      return out
    }
    return { x: nx, y: ny, z: nz }
  }

  public reset(): void {
    this.fx.reset()
    this.fy.reset()
    this.fz.reset()
  }
}
