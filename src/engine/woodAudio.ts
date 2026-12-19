import {
  hapticLight,
  hapticMedium,
  hapticReject,
  hapticSuccess,
} from './haptics';

class WoodAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playWoodTap(
    freq: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0,
    q = 12
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;

    // Resonant hardwood modal ping + short broadband wood transient
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t0 + durationSec);

    // Second woody mode (~2.38x marimba bar partial)
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.38, t0);
    osc2.frequency.exponentialRampToValueAtTime(
      freq * 1.75,
      t0 + durationSec * 0.6
    );

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.32, t0);
    osc2Gain.gain.exponentialRampToValueAtTime(0.001, t0 + durationSec * 0.55);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.45, t0);
    filter.Q.setValueAtTime(q * 0.35, t0);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    osc.start(t0);
    osc2.start(t0);
    osc.stop(t0 + durationSec + 0.02);
    osc2.stop(t0 + durationSec + 0.02);
  }

  public playPickup(): void {
    hapticLight();
    this.playWoodTap(620, 0.055, 0.12, 0, 8);
  }

  public playRotate(): void {
    hapticLight();
    this.playWoodTap(790, 0.045, 0.1, 0, 10);
  }

  public playFlip(delaySec = 0): void {
    if (delaySec === 0) hapticLight();
    this.playWoodTap(540, 0.06, 0.095, delaySec, 7);
    this.playWoodTap(710, 0.045, 0.065, delaySec + 0.045, 9);
  }

  public playSlopeContact(): void {
    this.playWoodTap(410, 0.045, 0.09, 0, 6);
  }

  public playSettleClack(): void {
    hapticMedium();
    // Crisp primary hardwood clack + subtle micro-rebound
    this.playWoodTap(470, 0.085, 0.24, 0, 11);
    this.playWoodTap(685, 0.055, 0.15, 0.018, 12);
  }

  public playRejectKnock(): void {
    hapticReject();
    // Hollow low double-knock on invalid placement
    this.playWoodTap(230, 0.095, 0.2, 0, 6);
    this.playWoodTap(195, 0.11, 0.18, 0.11, 6);
  }

  public playHint(): void {
    hapticLight();
    // Gentle warm two-note wooden chime for hint highlight
    this.playWoodTap(587.33, 0.16, 0.13, 0, 14);
    this.playWoodTap(880.0, 0.22, 0.14, 0.065, 16);
  }

  public playCompletionChord(): void {
    hapticSuccess();
    // Warm pentatonic marimba/woodwind flourish
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      this.playWoodTap(freq, 0.36, 0.18, idx * 0.085, 16);
    });
  }
}

export const woodAudio = new WoodAudioEngine();
