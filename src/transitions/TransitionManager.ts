
import { gsap } from 'gsap';

import type {
  QualityProfile,
} from '../types/engine';

export class TransitionManager {
  private overlay: HTMLDivElement | null = null;

  private timeline: gsap.core.Timeline | null = null;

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

  setProfile(_profile: QualityProfile): void {
    // Cinematic mode is permanent.
  }

  play(direction = 1): void {
    this.stop();

    if (
      !this.overlay ||
      this.motionQuery.matches
    ) {
      return;
    }

    this.timeline = gsap.timeline();

    this.timeline.fromTo(
      this.overlay,
      {
        opacity: 0,
        xPercent: direction >= 0 ? -35 : 35,
      },
      {
        opacity: 0.35,
        xPercent: 0,
        duration: 0.18,
        ease: 'power2.out',
      },
    );

    this.timeline.to(
      this.overlay,
      {
        opacity: 0,
        xPercent: direction >= 0 ? 35 : -35,
        duration: 0.6,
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
