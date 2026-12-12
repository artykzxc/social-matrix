
import type {
  QualityProfile,
  QualitySettings,
} from '../types/engine';

// ============================================================================
// SOCIAL MATRIX
// CINEMATIC PERFORMANCE PROFILE
// ============================================================================

export class PerformanceManager {
  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  getProfile(): QualityProfile {
    return 'cinematic';
  }

  getSettings(): QualitySettings {
    return {
      pixelRatio: Math.min(
        window.devicePixelRatio || 1,
        2,
      ),

      particleCount: 280,

      targetFPS: 60,

      reducedMotion: this.motionQuery.matches,
    };
  }
}
