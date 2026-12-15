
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

    const intensity = chapterChanged
      ? motion.transitionIntensity
      : motion.transitionIntensity * 0.75;

    this.overlay.style.setProperty(

      '--transition-color',

      motion.color,
    );

    this.timeline = gsap.timeline();

    this.timeline.fromTo(

      this.overlay,

      {
        opacity: 0,
      },

      {
        opacity: intensity,
        duration: duration * 0.25,
        ease: 'power2.out',
      },

      0,
    );

    this.timeline.fromTo(

      this.beam,

      {
        xPercent: -115 * sign,
        opacity: 0.8,
      },

      {
        xPercent: 115 * sign,
        opacity: 1,
        duration,
        ease: 'power2.inOut',
      },

      0,
    );

    this.timeline.to(

      this.overlay,

      {
        opacity: 0,
        duration: duration * 0.75,
        ease: 'power3.out',
      },

      duration * 0.25,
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
