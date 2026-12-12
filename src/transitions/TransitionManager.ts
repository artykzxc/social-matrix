
import { gsap } from 'gsap';

import type {
  QualityProfile,
} from '../types/engine';

// ============================================================================
// CINEMATIC TRANSITION MANAGER
// ============================================================================

export class TransitionManager {
  private overlay: HTMLDivElement | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private profile: QualityProfile = 'balanced';

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {
    this.destroy();

    const overlay = document.createElement('div');

    overlay.className = 'transition-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    document.body.appendChild(overlay);

    this.overlay = overlay;
  }

  setProfile(profile: QualityProfile): void {
    this.profile = profile;
  }

  play(direction: number = 1): void {
    this.stop();

    if (
      !this.overlay ||
      this.motionQuery.matches ||
      this.profile === 'performance'
    ) {
      return;
    }

    const cinematic = this.profile === 'cinematic';

    this.timeline = gsap.timeline();

    this.timeline.fromTo(
      this.overlay,
      {
        opacity: 0,
        xPercent: direction >= 0 ? -35 : 35,
      },
      {
        opacity: cinematic ? 0.35 : 0.18,
        xPercent: 0,
        duration: cinematic ? 0.18 : 0.12,
        ease: 'power2.out',
      },
    );

    this.timeline.to(
      this.overlay,
      {
        opacity: 0,
        xPercent: direction >= 0 ? 35 : -35,
        duration: cinematic ? 0.6 : 0.35,
        ease: 'power3.out',
      },
    );
  }

  stop(): void {
    this.timeline?.kill();
    this.timeline = null;

    if (this.overlay) {
      gsap.set(this.overlay, {
        opacity: 0,
        xPercent: 0,
      });
    }
  }

  destroy(): void {
    this.stop();

    this.overlay?.remove();
    this.overlay = null;
  }
}
