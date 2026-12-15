
import { gsap } from 'gsap';

import {
  MotionDirector,
  type MotionDirection,
} from './director/MotionDirector';

export type MotionProfile = 'cinematic';

type AnimationPreset =
  | 'rise'
  | 'left'
  | 'right'
  | 'scale'
  | 'blur'
  | 'fade'
  | 'reveal'
  | 'assemble'
  | 'activate'
  | 'cinematic';

interface MotionTarget {
  element: HTMLElement;
  preset: AnimationPreset;
  delay: number;
  duration: number;
}

const VISUAL_SELECTOR = [
  '.graphics-panel',
  '.scientific-visual',
  '.lab-viewport',
  '.visual-frame',
  '.finale-stage',
].join(',');

const CARD_SELECTOR = [
  '.scientific-card',
  '.metric-card',
  '.concept-callout',
  '.organization-insight',
  '.academic-credit',
  '.comparison-card',
].join(',');

const TITLE_SELECTOR = [
  '.matrix-title',
  '.scientific-title',
  '.finale-title',
].join(',');

export class GSAPEngine {

  private context: gsap.Context | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private readonly motionQuery =
    window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );

  setProfile(_profile: MotionProfile): void {
    // Permanent cinematic profile.
  }

  // ==========================================================================
  // MOTION PRESETS
  // ==========================================================================

  private getPresets(
    direction: MotionDirection,
  ): Record<AnimationPreset, gsap.TweenVars> {

    return {

      rise: {
        opacity: 0,
        y: direction.distance * 1.25,
        scale: direction.scale,
      },

      left: {
        opacity: 0,
        x: -direction.distance * 1.8,
      },

      right: {
        opacity: 0,
        x: direction.distance * 1.8,
      },

      scale: {
        opacity: 0,
        scale: 0.9,
      },

      blur: {
        opacity: 0,
        y: 12,
        scale: 0.97,
      },

      fade: {
        opacity: 0,
      },

      reveal: {
        opacity: 0,
        clipPath: 'inset(0 100% 0 0)',
        x: -16,
      },

      assemble: {
        opacity: 0,
        y: 24,
        scale: 0.96,
      },

      activate: {
        opacity: 0,
        scale: 0.98,
        y: 10,
      },

      cinematic: {
        opacity: 0,
        scale: 0.92,
        y: 18,
      },
    };
  }

  private readNumber(
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
  ): number {

    if (!value?.trim()) return fallback;

    const number = Number(value);

    if (!Number.isFinite(number)) {
      return fallback;
    }

    return Math.max(
      min,
      Math.min(max, number),
    );
  }

  // ==========================================================================
  // AUTOMATIC CHOREOGRAPHY
  // ==========================================================================

  private resolvePreset(
    element: HTMLElement,
    direction: MotionDirection,
  ): AnimationPreset {

    const explicit = element.dataset.animate;

    const presets = this.getPresets(direction);

    if (
      explicit &&
      Object.prototype.hasOwnProperty.call(
        presets,
        explicit,
      )
    ) {
      return explicit as AnimationPreset;
    }

    if (element.matches(TITLE_SELECTOR)) {

      return direction.name === 'GENESIS'
        ? 'reveal'
        : 'rise';
    }

    if (element.matches(VISUAL_SELECTOR)) {

      return direction.name === 'LABORATORY'
        ? 'activate'
        : 'cinematic';
    }

    if (element.matches(CARD_SELECTOR)) {

      return direction.name === 'STRUCTURE'
        ? 'assemble'
        : 'rise';
    }

    return 'fade';
  }

  private collectTargets(
    slide: HTMLElement,
    direction: MotionDirection,
  ): MotionTarget[] {

    const selector = [
      '[data-animate]',
      TITLE_SELECTOR,
      VISUAL_SELECTOR,
      CARD_SELECTOR,
      '.chapter-label',
      '.scientific-lead',
      '.scientific-divider',
    ].join(',');

    const elements = Array.from(
      slide.querySelectorAll<HTMLElement>(
        selector,
      ),
    );

    const candidates = elements.filter(element => {

      if (
        element.closest(
          '[data-motion-ignore]',
        )
      ) {
        return false;
      }

      return !element.parentElement?.closest(
        '[data-animate], ' + VISUAL_SELECTOR + ',' + CARD_SELECTOR,
      );
    });

    const targets: MotionTarget[] = [];

    candidates.forEach((element, index) => {

      const visual =
        element.matches(VISUAL_SELECTOR);

      const title =
        element.matches(TITLE_SELECTOR);

      const chapter =
        element.matches('.chapter-label');

      let defaultDelay = Math.min(
        index * direction.stagger,
        0.95,
      );

      if (chapter) {
        defaultDelay = 0;
      }

      if (title) {
        defaultDelay = 0.08;
      }

      if (visual) {
        defaultDelay = direction.visualDelay;
      }

      targets.push({

        element,

        preset: this.resolvePreset(
          element,
          direction,
        ),

        delay: this.readNumber(
          element.dataset.delay,
          defaultDelay,
          0,
          5,
        ),

        duration: this.readNumber(
          element.dataset.duration,
          direction.duration,
          0.1,
          3,
        ),
      });
    });

    const existing = new Set(
      targets.map(target => target.element),
    );

    // Cascade groups

    slide.querySelectorAll<HTMLElement>(
      '[data-stagger]',
    ).forEach(group => {

      if (
        group.closest('[data-motion-ignore]')
      ) return;

      const start = this.readNumber(
        group.dataset.delay,
        0.25,
        0,
        5,
      );

      Array.from(group.children).forEach(
        (child, index) => {

          if (!(child instanceof HTMLElement)) {
            return;
          }

          if (
            existing.has(child) ||
            child.hasAttribute('data-animate') ||
            child.closest('[data-motion-ignore]') ||
            targets.some(target =>
              target.element.contains(child),
            )
          ) return;

          targets.push({

            element: child,

            preset: 'rise',

            delay:
              start +
              index * direction.stagger,

            duration:
              direction.duration * 0.85,
          });

          existing.add(child);
        },
      );
    });

    return targets;
  }

  // ==========================================================================
  // TIMELINE ENGINE
  // ==========================================================================

  play(slide: HTMLElement): void {

    this.stop();

    if (this.motionQuery.matches) return;

    const direction =
      MotionDirector.resolve(slide);

    const presets =
      this.getPresets(direction);

    const targets =
      this.collectTargets(slide, direction);

    if (!targets.length) return;

    this.context = gsap.context(() => {

      const timeline = gsap.timeline({

        defaults: {

          duration: direction.duration,

          ease: direction.ease,

          overwrite: 'auto',
        },
      });

      this.timeline = timeline;

      for (const target of targets) {

        const from = {
          ...presets[target.preset],
        };

        const to: gsap.TweenVars = {

          opacity: 1,

          duration: target.duration,
          force3D: true,

          ease: direction.ease,
        };

        if ('x' in from) {
          to.x = 0;
        }

        if ('y' in from) {
          to.y = 0;
        }

        if ('scale' in from) {
          to.scale = 1;
        }

        if ('filter' in from) {
          to.filter = 'blur(0px)';
        }

        if ('clipPath' in from) {
          to.clipPath = 'inset(0 0% 0 0)';
        }

        timeline.fromTo(

          target.element,

          from,

          to,

          target.delay,
        );
      }

      // Restore original inline styles after
      // the entire entrance sequence finishes.

      timeline.eventCallback(
        'onComplete',
        () => {

          if (this.timeline === timeline) {
            this.stop();
          }
        },
      );

    }, slide);
  }

  // ==========================================================================
  // LIFECYCLE
  // ==========================================================================

  pause(): void {

    this.timeline?.pause();
  }

  resume(): void {

    this.timeline?.resume();
  }

  stop(): void {

    const context = this.context;

    this.context = null;

    this.timeline = null;

    context?.revert();
  }

  destroy(): void {

    this.stop();
  }
}
