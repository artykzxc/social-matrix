
import { gsap } from 'gsap';

import type {
  QualityProfile,
} from '../types/engine';

import {
  MotionDirector,
} from '../animations/director/MotionDirector';

export class TransitionManager {

  private overlay: HTMLDivElement | null = null;

  private beam: HTMLDivElement | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private previousModule = '';

  private readonly motionQuery =
    window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );

  initialize(): void {

    this.destroy();

    const overlay =
      document.createElement('div');

    overlay.className =
      'transition-overlay cinematic-transition';

    overlay.setAttribute(
      'aria-hidden',
      'true',
    );

    const beam =
      document.createElement('div');

    beam.className =
      'cinematic-transition-beam';

    overlay.appendChild(beam);

    document.body.appendChild(overlay);

    this.overlay = overlay;

    this.beam = beam;

    this.previousModule =
      document.querySelector<HTMLElement>(
        '.reveal .slides > section.present',
      )?.dataset.module ?? '';
  }

  setProfile(_profile: QualityProfile): void {
    // Permanent cinematic profile.
  }

  play(direction = 1): void {

    this.stop();

    if (
      !this.overlay ||
      !this.beam ||
      this.motionQuery.matches
    ) return;

    const slide =
      document.querySelector<HTMLElement>(
        '.reveal .slides > section.present',
      );

    if (!slide) return;

    const motion =
      MotionDirector.resolve(slide);

    const module =
      slide.dataset.module ?? '';

    const chapterChanged =
      module !== this.previousModule;

    this.previousModule = module;

    const sign =
      direction >= 0 ? 1 : -1;

    const duration =
      motion.transitionDuration;

    // A soft, chapter-aware highlight rather than a full-screen flash.
    const intensity = Math.min(0.65, motion.transitionIntensity * 1.5)
      * (chapterChanged ? 1 : 0.85);

    const overlay = this.overlay;
    const beam = this.beam;
    overlay.style.setProperty('--transition-color', motion.color);

    // Start and finish fully outside the viewport. Only transform and opacity
    // are animated; the slide itself remains immediately interactive.
    gsap.set(overlay, { opacity: 1 });
    gsap.set(beam, { xPercent: -120 * sign, opacity: 0 });

    const timeline = gsap.timeline({ paused: true });
    this.timeline = timeline;

    timeline.to(beam, {
      xPercent: 120 * sign,
      duration,
      ease: 'sine.inOut',
      force3D: true,
    }, 0);

    timeline.to(beam, {
      opacity: intensity,
      duration: duration * 0.32,
      ease: 'sine.inOut',
    }, 0);

    timeline.to(beam, {
      opacity: 0,
      duration: duration * 0.42,
      ease: 'sine.inOut',
    }, duration * 0.58);

    timeline.eventCallback('onComplete', () => {
      if (this.timeline !== timeline) return;
      gsap.set(overlay, { opacity: 0 });
      this.timeline = null;
    });

    timeline.play();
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

    if (this.beam) {

      gsap.set(this.beam, {

        xPercent: 0,

        opacity: 0,
      });
    }
  }

  destroy(): void {

    this.stop();

    this.overlay?.remove();

    this.overlay = null;

    this.beam = null;

    this.previousModule = '';
  }
}
