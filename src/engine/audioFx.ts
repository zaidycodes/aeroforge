/**
 * Subtle procedural Web Audio API micro-sound engine.
 * Synthesizes tactile studio feedback with zero external audio assets.
 */

class AudioFxEngine {
  private ctx: AudioContext | null = null
  private muted = false

  private ensureContext(): AudioContext | null {
    if (this.muted) return null
    if (typeof window === 'undefined') return null

    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtor) return null
      this.ctx = new AudioCtor()
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay restrictions until next user interaction
      })
    }
    return this.ctx
  }

  public setMuted(muted: boolean): void {
    this.muted = muted
  }

  public isMuted(): boolean {
    return this.muted
  }

  public unlock(): void {
    this.ensureContext()
  }

  /** Tactile micro-click when pinch/draw begins */
  public playPinchStart(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1180, now)
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.028)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.075, now + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.045)
  }

  /** Crisp precision tick when a stroke commits */
  public playStrokeEnd(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(760, now)
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.036)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.048, now + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.058)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.062)
  }

  /** Harmonic dual-tone lock chime on Victory 600ms lock or AI Compile */
  public playGestureLock(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const freqs = [523.25, 783.99, 1046.5]

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const offset = idx * 0.042

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + offset)

      gain.gain.setValueAtTime(0.0001, now + offset)
      gain.gain.linearRampToValueAtTime(0.04 / (idx * 0.35 + 1), now + offset + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.24)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.26)
    })
  }

  /** Subtle emerald laser scan sweep hum during AI compile */
  public playScanHum(durationMs = 1400): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const dur = Math.max(0.4, durationMs / 1000)

    const oscA = ctx.createOscillator()
    const oscB = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    oscA.type = 'sawtooth'
    oscB.type = 'sine'
    oscA.frequency.setValueAtTime(92, now)
    oscA.frequency.exponentialRampToValueAtTime(210, now + dur * 0.52)
    oscA.frequency.exponentialRampToValueAtTime(128, now + dur)

    oscB.frequency.setValueAtTime(184, now)
    oscB.frequency.exponentialRampToValueAtTime(420, now + dur * 0.52)
    oscB.frequency.exponentialRampToValueAtTime(256, now + dur)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(420, now)
    filter.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.55)
    filter.frequency.exponentialRampToValueAtTime(520, now + dur)
    filter.Q.value = 3.2

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.032, now + 0.12)
    gain.gain.setValueAtTime(0.028, now + dur * 0.72)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

    oscA.connect(filter)
    oscB.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)

    oscA.start(now)
    oscB.start(now)
    oscA.stop(now + dur + 0.04)
    oscB.stop(now + dur + 0.04)
  }

  /** Refined chord when the compiled 3D object or UI materializes */
  public playMorphComplete(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const freqs = [392.0, 587.33, 783.99, 1174.66]

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const offset = idx * 0.035

      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + offset)

      gain.gain.setValueAtTime(0.0001, now + offset)
      gain.gain.linearRampToValueAtTime(0.026 / (idx * 0.35 + 1), now + offset + 0.014)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.42)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.45)
    })
  }

  /** Delicate air-stylus pulse while the ghost demo sketches */
  public playDemoTick(pitchFactor = 1): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(640 + pitchFactor * 360, now)
    osc.frequency.exponentialRampToValueAtTime(520 + pitchFactor * 260, now + 0.022)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.016, now + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.032)
  }

  /** Ultra-subtle UI detent for swatch / mode toggles */
  public playUiTick(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(1420, now)
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.016)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.025, now + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.026)
  }
}

export const audioFx = new AudioFxEngine()
