/**
 * Minimal zero-dependency 8-bit Web Audio SFX synthesizer.
 */
export class RetroAudio {
  private ctx: AudioContext | null = null
  private enabled = true
  private lastStepAt = 0

  isEnabled(): boolean {
    return this.enabled
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.playInteract()
    }
    return this.enabled
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null
    if (typeof window === 'undefined') return null
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  playStep(): void {
    const now = performance.now()
    if (now - this.lastStepAt < 230) return
    this.lastStepAt = now
    this.tone(175, 0.04, 'triangle', 0.025)
  }

  playInteract(): void {
    this.tone(523.25, 0.07, 'square', 0.03)
    this.tone(659.25, 0.09, 'square', 0.03, 0.06)
  }

  playChestOpen(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((n, idx) => {
      this.tone(n, 0.14, 'square', 0.035, idx * 0.07)
    })
  }

  playClose(): void {
    this.tone(330, 0.06, 'triangle', 0.03)
  }
}
