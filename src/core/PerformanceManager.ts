
import type {
  QualityProfile,
  QualitySettings,
} from '../types/engine';

export class PerformanceManager {
  private profile: QualityProfile = 'balanced';

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  constructor() {
    const mobile = window.matchMedia(
      '(pointer: coarse)',
    ).matches;

    const lowCPU = navigator.hardwareConcurrency <= 4;

    if (mobile || lowCPU || this.motionQuery.matches) {
      this.profile = 'performance';
    }
  }

  setProfile(profile: QualityProfile): void {
    this.profile = profile;
  }

  getProfile(): QualityProfile {
    return this.profile;
  }

  getSettings(): QualitySettings {
    const profiles = {
      performance: {
        pixelRatio: 1,
        particleCount: 80,
        targetFPS: 30,
      },
      balanced: {
        pixelRatio: 1.5,
        particleCount: 150,
        targetFPS: 60,
      },
      cinematic: {
        pixelRatio: 2,
        particleCount: 280,
        targetFPS: 60,
      },
    };

    const settings = profiles[this.profile];

    return {
      ...settings,
      pixelRatio: Math.min(
        settings.pixelRatio,
        window.devicePixelRatio || 1,
      ),
      reducedMotion: this.motionQuery.matches,
    };
  }
}
